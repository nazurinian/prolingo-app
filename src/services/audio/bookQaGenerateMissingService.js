import {
  assertBookAudioCompatibleBytes, assertBookAudioProvisionalUnbound, assertBookAudioReferenceCapacity, bookAudioError, readBookAudioBinding
} from '../../domain/text/bookQaAudioDomain.js';
import { getBookBodyGenerationRequests, planBookConversationFullGeneration } from '../../domain/text/bookQaBodyAudioDomain.js';
import { planBookAtomicGeneration, resolveBookAtomicHeading } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { collectBookPortableReferences, listBookPortableTargets } from '../../domain/text/bookPortableAudioDomain.js';
import { BOOK_PORTABLE_KINDS } from '../../domain/text/bookPortableAudioManifestDomain.js';
import { canonicalJsonStringify } from '../../domain/text/textCanonicalFingerprintDomain.js';
import { resolveBookCardHeading, resolveBookMainTitle } from '../../domain/text/textBookHeadingDomain.js';
import { getTextStructuredFullAudioArtifacts } from '../../domain/text/textStructuredSplitFullDomain.js';
import { createBookAudioCoverageVerifier } from './bookQaAudioCoverageService.js';

const channelOrder = ['text', 'meaning'];
const identityFields = ['workspaceId', 'workspaceUid', 'cardId', 'cardUid', 'segmentId', 'segmentUid'];
const validId = value => typeof value === 'string' && value.length > 0;
const validList = (values, allowed) => Array.isArray(values) && values.length > 0
  && new Set(values).size === values.length && values.every(value => allowed.includes(value));
const fail = (code, message) => { throw bookAudioError(code, message); };

export const captureBookGenerateMissing = ({ scope, channels, representations, optionsByChannel }) => {
  if (!scope || Object.keys(scope).some(key => !identityFields.includes(key) || !validId(scope[key]))
    || !validId(scope.workspaceId) || !validId(scope.workspaceUid)
    || Boolean(scope.cardId) !== Boolean(scope.cardUid) || Boolean(scope.segmentId) !== Boolean(scope.segmentUid)
    || (scope.segmentId && !scope.cardId) || !validList(channels, channelOrder)
    || !validList(representations, Object.keys(BOOK_PORTABLE_KINDS))
    || (scope.cardId && representations.includes('main-title'))
    || (scope.segmentId && representations.some(kind => kind !== 'split'))) {
    fail('INVALID_AUDIO_SCOPE', 'Choose an identified Book Workspace, Card or Sentence and its applicable generation targets');
  }
  const selected = channelOrder.filter(channel => channels.includes(channel));
  const options = Object.fromEntries(selected.map(channel => {
    const { preferences = {}, audioSourceMode, globalRate, globalPlaybackOrder, globalRecordedPins } = optionsByChannel?.[channel] ?? {};
    return [channel, { preferences, audioSourceMode, globalRate, globalPlaybackOrder, globalRecordedPins }];
  }));
  return structuredClone({ scope, channels: selected, representations, optionsByChannel: options });
};

const targetSelection = (snapshot, scope) => {
  if (snapshot?.schemaVersion !== 2 || !snapshot.documents.some(doc => doc.id === scope.workspaceId && doc.uid === scope.workspaceUid
    && doc.editorModel === 'structured-v1' && ['paragraph', 'conversation', 'mixed'].includes(doc.documentType))) {
    fail('OUT_OF_SCOPE', 'The captured Book Workspace is unavailable');
  }
  const all = listBookPortableTargets(snapshot, scope.workspaceId);
  const selected = all.filter(target => (!scope.cardId || (target.block?.id === scope.cardId && target.block.uid === scope.cardUid))
    && (!scope.segmentId || (target.segment?.id === scope.segmentId && target.segment.uid === scope.segmentUid)));
  if (!selected.length) fail('OUT_OF_SCOPE', 'The captured Book Card or Sentence is unavailable');
  return selected;
};

const describeTarget = ({ doc, block, segment, native, representation }, channel, options) => {
  if (representation === 'full-conversation') return planBookConversationFullGeneration(doc, block, channel, options);
  const kind = BOOK_PORTABLE_KINDS[representation];
  let hasContent;
  if (kind === 'heading') {
    hasContent = resolveBookAtomicHeading(doc, block, native.slot, channel);
    if (!hasContent) {
      const heading = native.slot === 'mainTitle' ? resolveBookMainTitle(doc) : resolveBookCardHeading(block);
      if (heading.diagnostic && (channel === 'text' || heading.id || heading.diagnostic !== 'BOOK_MAIN_TITLE_REQUIRED')) {
        return { reason: heading.diagnostic };
      }
    }
  } else {
    hasContent = segment ? segment[channel]?.trim() : block.segments.some(item => item[channel]?.trim());
  }
  if (!hasContent) return { reason: 'no-content' };
  const entry = kind === 'heading' ? planBookAtomicGeneration(doc, block, native.slot, channel, options.preferences)
    : getBookBodyGenerationRequests(doc, block, channel, { segment, full: kind === 'full', options })[0];
  return entry ? { entry } : { reason: 'unsupported-generation-profile' };
};

const exactBinding = (snapshot, entry) => {
  try { return readBookAudioBinding(snapshot, entry); }
  catch (error) {
    if (error.code !== 'INVALID_AUDIO_REFERENCES') throw error;
    return { status: 'corrupt' };
  }
};
const describeState = status => status === 'bound' || status === 'conflict' ? 'corrupt'
  : status === 'legacy-unverified' ? 'metadata-only' : status;

export const planBookGenerateMissing = async ({ snapshot, scope, channels, representations, optionsByChannel, read, signal, assertCurrent }) => {
  const selected = targetSelection(snapshot, scope);
  const targets = selected.filter(target => representations.includes(target.representation));
  if (!targets.length) fail('OUT_OF_SCOPE', 'No chosen representation applies to this Book scope');
  const segments = new Map(selected.filter(target => target.segment).map(target => [target.segment.id, target]));
  const { verify } = createBookAudioCoverageVerifier(snapshot, read, signal);
  const physical = new Map(), rows = new Map(), rowsBySlot = new Map(), candidates = new Map();
  const inspect = entry => verify(entry, exactBinding(snapshot, entry));
  const scopedReferences = new Map();
  for (const channel of channels) {
    const needed = new Set(targets);
    for (const target of targets) if (target.representation === 'full-conversation') {
      for (const segment of target.block.segments) if (segment[channel]?.trim()) needed.add(segments.get(segment.id));
    }
    // Only retrieve references for relevant slots. Exact physical ownership is
    // checked independently by the native compatibility guards below.
    try {
      for (const row of collectBookPortableReferences(snapshot, [...needed].filter(Boolean), optionsByChannel[channel].preferences)) {
        if (row.ref.channel !== channel) continue;
        const key = canonicalJsonStringify([row.ref.representation, row.ref.ownerUid, channel]);
        const matching = scopedReferences.get(key) ?? [];
        matching.push(row);
        scopedReferences.set(key, matching);
      }
    } catch (error) {
      if (error.code !== 'INVALID_AUDIO_REFERENCES') throw error;
      // The exact binding reader will still fail closed for a malformed owner.
      // An unreadable inventory cannot attest an alternate.
    }
  }
  const readPhysical = async fingerprint => {
    if (!physical.has(fingerprint)) {
      const asset = await read(fingerprint, undefined, { withOwnership: true });
      physical.set(fingerprint, { status: asset.status, binary: asset.binary, owned: Boolean(asset.metadata) });
    }
    return physical.get(fingerprint);
  };
  const blockRow = (row, reason, status = row.status) => Object.assign(row, { status, action: 'blocked', reason });
  const assessPhysical = async (row, entry, binding, derived = false) => {
    if (binding.status === 'bound' || row.status === 'corrupt' || row.status === 'unverified-composition') {
      return blockRow(row, row.status === 'unverified-composition' ? 'unverified-composition' : 'exact-byte-repair');
    }
    const asset = await readPhysical(entry.fingerprint);
    try {
      if (asset.status === 'ready') {
        assertBookAudioCompatibleBytes(snapshot, entry.fingerprint, asset.binary);
        if (derived) return blockRow(row, 'unverified-composition', 'unverified-composition');
        return Object.assign(row, { action: 'bind-existing' });
      }
      assertBookAudioProvisionalUnbound(snapshot, entry.fingerprint);
    } catch (error) {
      if (error.code === 'INVALID_AUDIO_REFERENCES') return blockRow(row, 'invalid-references', 'corrupt');
      if (!['AUDIO_REPAIR_BYTES_REQUIRED', 'AUDIO_BYTE_CONFLICT'].includes(error.code)) throw error;
      return blockRow(row, 'exact-byte-repair', asset.status === 'metadata-only' ? 'metadata-only' : 'corrupt');
    }
    if (asset.owned || asset.status === 'corrupt') return blockRow(row, 'staged-bytes-unavailable', describeState(asset.status));
    return Object.assign(row, { action: derived ? 'compose' : 'synthesize' });
  };
  const makeRow = async (target, channel, description, requested) => {
    assertCurrent();
    const { entry, reason, inputs } = description;
    const { representation, owner, block, segment } = target;
    const slot = canonicalJsonStringify([representation, owner.uid, channel]);
    const id = canonicalJsonStringify([representation, owner.uid, channel, entry?.fingerprint ?? null]);
    if (rows.has(id)) {
      const existing = rows.get(id);
      existing.requested ||= requested;
      return existing;
    }
    const row = { id, representation, ownerUid: owner.uid, cardId: block?.id ?? null, cardUid: block?.uid ?? null,
      segmentId: segment?.id ?? null, channel, fingerprint: entry?.fingerprint ?? null, request: entry ?? null, requested,
      prerequisiteFor: [], dependencies: [], otherVerifiedFingerprints: [], status: 'missing', action: 'none', reason: reason ?? null };
    rows.set(id, row);
    const siblings = rowsBySlot.get(slot) ?? [];
    siblings.push(row);
    rowsBySlot.set(slot, siblings);
    if (reason !== 'no-content') {
      for (const other of scopedReferences.get(slot) ?? []) {
        if (other.entry.fingerprint !== entry?.fingerprint && ['current', 'other-profile'].includes(other.state)
          && (await inspect(other.entry)) === 'ready') row.otherVerifiedFingerprints.push(other.entry.fingerprint);
      }
    }
    if (!entry) {
      row.status = reason === 'no-content' ? 'no-content' : 'unsupported';
      if (row.status === 'unsupported') row.action = 'blocked';
      return row;
    }
    if (!inputs) {
      const binding = exactBinding(snapshot, entry);
      row.status = describeState(await verify(entry, binding));
      if (row.status === 'other-profile' && !row.otherVerifiedFingerprints.length) row.status = 'stale';
      if (row.status !== 'ready') {
        const expected = describeTarget(target, channel, optionsByChannel[channel]).entry;
        if (expected?.fingerprint !== entry.fingerprint) blockRow(row, 'generation-profile-mismatch');
        else {
          await assessPhysical(row, entry, binding);
          if (row.action !== 'blocked') {
            try { assertBookAudioReferenceCapacity(snapshot, [entry], { bodyOnly: true }); }
            catch (error) {
              if (error.code !== 'AUDIO_REFERENCE_LIMIT') throw error;
              blockRow(row, 'reference-limit');
            }
          }
        }
      }
      candidates.set(id, { entry, row, reuseProof: row.action === 'bind-existing' ? physical.get(entry.fingerprint).binary : null });
      return row;
    }
    const dependencies = [];
    for (const input of inputs) {
      const split = segments.get(input.target.segmentId);
      if (!split) fail('OUT_OF_SCOPE', 'A Conversation Full prerequisite is outside this Book Card');
      const requirement = await makeRow(split, channel, { entry: input }, false);
      requirement.prerequisiteFor.push(id);
      row.dependencies.push(requirement.id);
      dependencies.push(requirement);
    }
    const allReady = dependencies.every(input => input.status === 'ready');
    const binding = exactBinding(snapshot, entry);
    if (allReady) {
      row.status = describeState(await verify(entry, binding));
      if (row.status === 'other-profile' && !row.otherVerifiedFingerprints.length) row.status = 'stale';
    }
    else {
      const exact = getTextStructuredFullAudioArtifacts(block).find(item => item.id === entry.fingerprint);
      row.status = exact ? 'stale' : (row.otherVerifiedFingerprints.length ? 'other-profile' : 'missing');
      if (exact) return blockRow(row, 'existing-composition-inputs-unverified');
    }
    if (row.status !== 'ready') {
      if (dependencies.some(input => input.action === 'blocked')) return blockRow(row, 'blocked-split-prerequisite');
      await assessPhysical(row, entry, binding, true);
    }
    candidates.set(id, { entry, row, inputs });
    return row;
  };
  for (const target of targets) {
    for (const channel of channels) await makeRow(target, channel, describeTarget(target, channel, optionsByChannel[channel]), true);
  }
  assertCurrent();
  const ordered = selected.flatMap(target => channels.flatMap(channel =>
    rowsBySlot.get(canonicalJsonStringify([target.representation, target.owner.uid, channel])) ?? []));
  const actionable = new Set(ordered.filter(row => row.action === 'compose').flatMap(row => row.dependencies));
  for (const row of ordered) {
    if (!row.requested && !actionable.has(row.id) && ['synthesize', 'bind-existing'].includes(row.action)) {
      row.action = 'none';
      row.reason = 'dependent-composition-blocked';
    }
  }
  const edge = ordered.filter(row => ['synthesize', 'bind-existing'].includes(row.action)).map(row => candidates.get(row.id));
  const compositions = ordered.filter(row => row.action === 'compose').map(row => candidates.get(row.id));
  const summary = {
    requested: ordered.filter(row => row.requested).length,
    noContent: ordered.filter(row => row.status === 'no-content').length,
    logicalRequirements: ordered.filter(row => row.status !== 'no-content').length,
    prerequisites: ordered.filter(row => row.prerequisiteFor.length).length,
    alreadyAvailable: ordered.filter(row => row.status === 'ready').length,
    missingExact: ordered.filter(row => ['missing', 'stale', 'other-profile', 'metadata-only', 'corrupt', 'unverified-composition'].includes(row.status)).length,
    otherVerified: ordered.filter(row => row.otherVerifiedFingerprints.length).length,
    edgeBindings: edge.length,
    verifiedPhysicalReuse: edge.filter(({ row }) => row.action === 'bind-existing').length,
    estimatedUniqueEdgeSynthesis: new Set(edge.filter(({ row }) => row.action === 'synthesize').map(({ entry }) => entry.fingerprint)).size,
    compositions: compositions.length,
    blocked: ordered.filter(row => row.action === 'blocked').length,
    skipped: ordered.filter(row => row.reason === 'dependent-composition-blocked').length
  };
  return { rows: ordered, edge, compositions, summary };
};
