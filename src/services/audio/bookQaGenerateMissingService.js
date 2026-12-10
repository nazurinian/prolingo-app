import {
  assertBookAudioCompatibleBytes, assertBookAudioProvisionalUnbound, assertBookAudioReferenceCapacity, BOOK_AUDIO_MAX_BYTES, bookAudioError, readBookAudioBinding
} from '../../domain/text/bookQaAudioDomain.js';
import { getBookBodyGenerationRequests, planBookConversationFullGeneration } from '../../domain/text/bookQaBodyAudioDomain.js';
import { buildBookAtomicAudioRequest, planBookAtomicGeneration, resolveBookAtomicHeading } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { bookAudioLanguage } from '../../domain/text/bookQaAudioOverrideDomain.js';
import { collectBookPortableReferences, listBookPortableTargets } from '../../domain/text/bookPortableAudioDomain.js';
import { BOOK_PORTABLE_KINDS } from '../../domain/text/bookPortableAudioManifestDomain.js';
import { canonicalJsonStringify } from '../../domain/text/textCanonicalFingerprintDomain.js';
import { resolveBookCardHeading, resolveBookMainTitle } from '../../domain/text/textBookHeadingDomain.js';
import { getTextStructuredFullAudioArtifacts } from '../../domain/text/textStructuredSplitFullDomain.js';
import { createBookAudioCoverageVerifier } from './bookQaAudioCoverageService.js';
import { bookPresetIncludesDownloadTarget, getBookPackageContext, isBookAudioPackageId, readBookPackageBrowserVoice, resolveBookPackageSlot } from '../../domain/text/bookQaAudioPackageDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { isEdgeVoiceUnavailable } from '../../constants/voiceConstants.js';
import { getBookRecordedProfileFromDescriptor, getBookRecordedProfileKey, resolveBookRecordedProfile } from '../../domain/text/bookQaRecordedProfileDomain.js';

const channelOrder = ['text', 'meaning'];
export const BOOK_HOLDER_MAX_ROWS = 16384;
const ownerFields = ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid', 'role', 'speakerId', 'heading'];
const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 128 && value.trim() === value;
const plain = value => value && Object.getPrototypeOf(value) === Object.prototype;
const pair = (value, key) => Object.hasOwn(value, key + 'Id') === Object.hasOwn(value, key + 'Uid');
const validOwner = owner => Object.entries(owner).every(([key, value]) => ownerFields.includes(key) && validId(value))
  && ['card', 'unit', 'segment'].every(key => pair(owner, key))
  && (!owner.unitId || owner.cardId) && (!owner.segmentId || owner.cardId)
  && (owner.role === undefined || ['narrator', 'speaker', 'heading'].includes(owner.role))
  && (Boolean(owner.speakerId) === (owner.role === 'speaker'))
  && (!owner.role || !owner.unitId && !owner.segmentId)
  && (owner.heading === undefined || owner.heading === 'main-title' && !owner.cardId && !owner.role);
const validList = (values, allowed) => Array.isArray(values) && values.length > 0
  && new Set(values).size === values.length && Array.from(values).every(value => allowed.includes(value));
const fail = (code, message) => { throw bookAudioError(code, message); };

const validCustomRender = value => plain(value) && Object.keys(value).every(key => ['voiceId', 'rate', 'pitch'].includes(key))
  && validId(value.voiceId) && Number.isInteger(value.rate) && Math.abs(value.rate) <= 50
  && Number.isInteger(value.pitch) && Math.abs(value.pitch) <= 20;

export const captureBookGenerateMissing = ({ scope, channels, representations, optionsByChannel, packageContext, customProfilesByChannel, exactRequirement }) => {
  const { workspaceId, workspaceUid, selected: items, ...owner } = scope ?? {};
  if (!plain(scope) || !validId(workspaceId) || !validId(workspaceUid) || !validOwner(owner)
    || !validList(channels, channelOrder) || !validList(representations, Object.keys(BOOK_PORTABLE_KINDS))
    || (items !== undefined && (Object.keys(owner).length || !Array.isArray(items) || !items.length || items.length > 256
      || Array.from(items).some(item => {
        if (!plain(item)) return true;
        const { representations: selectedReps, channels: selectedChannels, ...identity } = item;
        return !Object.keys(identity).length || !validOwner(identity)
          || (selectedReps !== undefined && !validList(selectedReps, representations ?? []))
          || (selectedChannels !== undefined && !validList(selectedChannels, channels ?? []));
      })))
    || (scope.cardId && representations.includes('main-title'))
    || ((scope.unitId || scope.segmentId || scope.role === 'speaker') && representations.some(kind => kind !== 'split'))) {
    fail('INVALID_AUDIO_SCOPE', 'Choose identified Book owners and their applicable native generation targets');
  }
  if (packageContext !== undefined && (!plain(packageContext)
    || Object.keys(packageContext).some(key => !['workspaceUid', 'packageId', 'revision'].includes(key))
    || packageContext.workspaceUid !== workspaceUid || !isBookAudioPackageId(packageContext.packageId)
    || !Number.isSafeInteger(packageContext.revision) || packageContext.revision < 1)) fail('INVALID_AUDIO_PACKAGE', 'Choose a captured package in this Workspace');
  if (customProfilesByChannel !== undefined && (!plain(customProfilesByChannel)
    || Object.keys(customProfilesByChannel).length !== channels.length
    || !channels.every(channel => validCustomRender(customProfilesByChannel[channel])))) fail('INVALID_AUDIO_PROFILE', 'Capture an explicit Edge voice, rate and pitch for each selected channel');
  if (exactRequirement !== undefined && (!plain(exactRequirement) || channels.length !== 1 || representations.length !== 1
    || customProfilesByChannel || packageContext || Object.keys(exactRequirement).length !== 1
    || !Object.hasOwn(exactRequirement, representations[0] === 'full-conversation' ? 'inputs' : 'profile'))) {
    fail('INVALID_AUDIO_PROFILE', 'Capture one exact channel and representation for each recording requirement.');
  }
  const selected = channelOrder.filter(channel => channels.includes(channel));
  const options = Object.fromEntries(selected.map(channel => {
    const source = optionsByChannel?.[channel] ?? {};
    if (Object.hasOwn(source, 'packageContext')) fail('INVALID_AUDIO_PACKAGE', 'Provide the package identity at the generation request boundary');
    const { preferences = {}, audioSourceMode, globalRate, globalPlaybackOrder, globalRecordedPins } = source;
    if (packageContext || customProfilesByChannel || exactRequirement) {
      const edgeVoices = (Array.isArray(preferences.edgeVoices) ? preferences.edgeVoices : [])
        .map(({ id, available, unavailable }) => ({ id, available, unavailable }));
      return [channel, { preferences: { edgeVoices }, ...(packageContext ? { packageContext } : {}),
        ...(customProfilesByChannel ? { generationRender: { engine: 'edge', ...customProfilesByChannel[channel] } } : {}),
        ...(exactRequirement ? { exactRequirement } : {}) }];
    }
    return [channel, { preferences, audioSourceMode, globalRate, globalPlaybackOrder, globalRecordedPins }];
  }));
  return structuredClone({ scope, channels: selected, representations, optionsByChannel: options,
    packageContext, customProfilesByChannel, exactRequirement });
};

export const assertBookGenerationPackage = (snapshot, { scope, packageContext }) => {
  const doc = snapshot?.schemaVersion === 2 && snapshot.documents.find(doc => doc.id === scope.workspaceId && doc.uid === scope.workspaceUid
    && doc.editorModel === 'structured-v1' && ['paragraph', 'conversation', 'mixed'].includes(doc.documentType));
  if (!doc) {
    fail('OUT_OF_SCOPE', 'The captured Book Workspace is unavailable');
  }
  if (packageContext && !getBookPackageContext(doc, { packageContext })) fail('STALE_AUDIO_PACKAGE', 'The captured package is unavailable or its revision changed');
};

export const selectBookAudioTargets = (snapshot, scope, representations, channels) => {
  const all = listBookPortableTargets(snapshot, scope.workspaceId);
  const byCard = scope.selected?.length > 1 ? Map.groupBy(all, target => target.block?.uid ?? null) : null;
  const bySegment = byCard ? new Map(all.filter(target => target.segment).map(target => [target.segment.uid, target])) : null;
  const speakers = scope.speakerId || scope.selected?.some(owner => owner.speakerId)
    ? new Set(getTextStructuredSpeakerRegistry(all[0]?.doc).map(value => value.id)) : null;
  const union = new Map();
  for (const owner of scope.selected ?? [scope]) {
    if (owner.speakerId && !speakers.has(owner.speakerId)) {
      fail('OUT_OF_SCOPE', 'The selected Speaker is not registered in this Workspace');
    }
    const candidates = !byCard ? all : owner.segmentUid ? [bySegment.get(owner.segmentUid)].filter(Boolean)
      : owner.cardUid || owner.heading ? byCard.get(owner.cardUid ?? null) ?? [] : all;
    const matches = candidates.filter(({ block, segment, representation }) =>
      (!owner.cardId || block?.id === owner.cardId && block.uid === owner.cardUid)
      && (!owner.heading || representation === owner.heading)
      && (!owner.unitId || segment?.unitId === owner.unitId && block.units.some(unit => unit.id === owner.unitId && unit.uid === owner.unitUid))
      && (!owner.segmentId || segment?.id === owner.segmentId && segment.uid === owner.segmentUid)
      && (owner.role !== 'narrator' || block?.blockType === 'paragraph' && ['split', 'full-paragraph'].includes(representation))
      && (owner.role !== 'heading' || representation === 'paragraph-heading' || representation === 'scene-heading')
      && (owner.role !== 'speaker' || getTextStructuredSegmentSpeakerId(segment) === owner.speakerId));
    const applicable = matches.filter(target => (owner.representations ?? representations).includes(target.representation));
    if (!applicable.length) fail('OUT_OF_SCOPE', 'A selected owner has no applicable native generation target');
    for (const target of applicable) {
      if (!union.has(target)) union.set(target, new Set());
      for (const channel of owner.channels ?? channels) union.get(target).add(channel);
    }
  }
  return { all, targets: all.filter(target => union.has(target)), union };
};

const exactProfile = (candidate, doc, channel, precision) => {
  const language = channel === 'text' ? doc.textLanguage : doc.meaningLanguage;
  if (!plain(candidate) || !validCustomRender({ voiceId: candidate.voiceId, rate: candidate.rate, pitch: candidate.pitch })) {
    fail('INVALID_AUDIO_PROFILE', 'Choose an exact supported recording profile.');
  }
  const { profile, status } = resolveBookRecordedProfile(candidate, language, precision, {}, { exact: true });
  if (status !== 'compatible' || canonicalJsonStringify(candidate) !== canonicalJsonStringify(profile)) {
    fail('INVALID_AUDIO_PROFILE', 'The exact recording variant does not match this language or representation.');
  }
  return profile;
};

export const validateBookExactRequirement = (row, channel, requirement) => {
  const { doc, block, representation, segment } = row;
  if (Object.hasOwn(requirement, 'profile')) {
    return exactProfile(requirement.profile, doc, channel, representation === 'full-paragraph' ? 'full' : 'split');
  }
  if (!Array.isArray(requirement.inputs) || requirement.inputs.length === 0 || requirement.inputs.length > 256) {
    fail('INVALID_AUDIO_PROFILE', 'Capture the ordered Split inputs of one Full Conversation Card.');
  }
  if (representation === 'split') {
    const input = requirement.inputs.find(input => input.segmentId === segment.id && input.segmentUid === segment.uid);
    return exactProfile(input?.profile, doc, channel, 'split');
  }
  const audible = block.segments.filter(segment => segment[channel]?.trim());
  if (audible.length !== requirement.inputs.length || audible.some((segment, index) => {
    const input = requirement.inputs[index];
    return !plain(input) || Object.keys(input).length !== 3 || input.segmentId !== segment.id || input.segmentUid !== segment.uid;
  })) fail('STALE_AUDIO_PLAN', 'The ordered Conversation inputs changed. Review the Card again.');
  return audible.map((segment, index) => exactProfile(requirement.inputs[index].profile, doc, channel, 'split'));
};

const renderBlocker = (render, catalog = []) => render && (isEdgeVoiceUnavailable(render.voiceId, catalog)
  || catalog.length && !catalog.some(voice => voice.id === render.voiceId)) ? 'unreproducible-profile' : null;

const describeTarget = (row, channel, options) => {
  const { doc, block, segment, native, representation } = row;
  if (representation === 'full-conversation') {
    if (options.exactRequirement) {
      const profiles = validateBookExactRequirement(row, channel, options.exactRequirement);
      return planBookConversationFullGeneration(doc, block, channel, { ...options, generationInputs: profiles });
    }
    const plan = planBookConversationFullGeneration(doc, block, channel, options);
    if (plan.entry || options.generationRender || getBookPackageContext(doc, options)?.recipe.recipeVersion !== 2) return plan;
    const audible = block.segments.filter(item => item[channel]?.trim());
    const hasLive = audible.some(item => resolveBookPackageSlot(doc, block, item, channel, 'split', options).primarySource === 'live');
    if (!hasLive) return plan;
    return { reason: 'live-primary', independentInputs: audible.flatMap(segment =>
      getBookBodyGenerationRequests(doc, block, channel, { segment, options, coverage: true })) };
  }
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
  if (options.exactRequirement) {
    options = { ...options, generationRender: validateBookExactRequirement(row, channel, options.exactRequirement) };
  }
  const slot = options.packageContext && !options.generationRender ? resolveBookPackageSlot(doc, block, segment, channel, kind, options) : null;
  const entry = kind === 'heading' ? (options.generationRender
    ? buildBookAtomicAudioRequest(doc, block, native.slot, channel, options.generationRender)
    : planBookAtomicGeneration(doc, block, native.slot, channel, options.preferences, options, true))
    : getBookBodyGenerationRequests(doc, block, channel, { segment, full: kind === 'full', options, coverage: true })[0];
  const render = options.generationRender;
  const catalog = options.preferences.edgeVoices;
  const blocker = slot?.blocker ?? renderBlocker(render, catalog);
  const primary = slot?.primarySource ?? (slot?.profile ? 'recorded' : 'unassigned');
  return entry ? { entry, blocker, primary, slot } : { reason: blocker ?? 'unsupported-generation-profile', primary, slot };
};

export const bookDownloadSlotKey = (representation, ownerUid, channel) => JSON.stringify([representation, ownerUid, channel]);
export const indexBookDownloadInventory = inventory => inventory && ({
  slots: new Map(inventory.slots.map(slot => [bookDownloadSlotKey(slot.representation, slot.ownerUid, slot.channel),
    new Map(slot.stored.map(recording => [recording.fingerprint, recording]))])),
  reusable: new Set(inventory.slots.flatMap(slot => slot.stored.filter(row => row.status === 'ready').map(row => row.fingerprint)))
});

// Same native requirements as generation planning. The connection's verified
// inventory supplies every proof here. Review will repeat the durable checks.
export const projectBookPresetDownloadRequirements = ({ targets, inventoryIndex, edgeVoices, browserVoices, recipe }) => {
  const packageContext = { workspaceUid: recipe.workspaceUid, packageId: recipe.packageId, revision: recipe.revision };
  const options = { packageContext, preferences: { edgeVoices } };
  const rows = [], types = new Set();
  const lookup = (representation, uid, channel, entry) => inventoryIndex?.slots.get(bookDownloadSlotKey(representation, uid, channel))?.get(entry.fingerprint);
  const getStatus = (proof, entry, blocker) => {
    if (proof?.status === 'ready') return 'ready';
    if (proof && !['other-profile', 'missing', 'out-of-scope'].includes(proof.status)) return 'repair';
    if (!inventoryIndex) return 'checking';
    return blocker && !inventoryIndex.reusable.has(entry.fingerprint) ? 'unavailable' : 'missing';
  };
  const split = new Map();
  for (const target of targets) {
    const { representation, owner, native } = target;
    for (const channel of channelOrder) {
      const { entry, blocker, reason, primary, inputs, slot } = describeTarget(target, channel, options);
      const { doc, block, segment } = target;
      const heading = native.slot ? resolveBookAtomicHeading(doc, block, native.slot, channel) : null;
      if (reason === 'no-content' || (native.slot && !heading)) continue;
      const turns = representation === 'full-conversation' ? block.segments.filter(segment => segment[channel]?.trim())
        .map(segment => resolveBookPackageSlot(doc, block, segment, channel, 'split', options)) : [];
      const sources = turns.map(turn => turn.primarySource ?? (turn.profile ? 'recorded' : 'unassigned'));
      const source = turns.length
        ? sources.includes('live') ? 'live' : sources.every(kind => kind === 'recorded') ? 'recorded' : 'unassigned'
        : primary ?? (entry ? 'recorded' : 'unassigned');
      if (source !== 'unassigned') types.add(source);
      const proof = entry ? lookup(representation, owner.uid, channel, entry) : null;
      const slots = slot ? [slot] : turns;
      const voices = [...new Set(slots.flatMap(item => [item.profile?.voiceId, item.live?.identity.name].filter(Boolean)))];
      const unavailableLive = browserVoices ? slots.some(item => item.live && readBookPackageBrowserVoice(item.live.identity, browserVoices,
        { loaded: true, language: bookAudioLanguage(doc, channel) }).status !== 'available') : false;
      const row = { ownerUid: owner.uid, representation, channel, fingerprint: entry?.fingerprint ?? null,
        owner: representation === 'main-title' ? { heading: 'main-title' } : { cardId: native.cardId, cardUid: native.cardUid,
          ...(native.segmentId ? { segmentId: native.segmentId, segmentUid: native.segmentUid } : {}) },
        status: source === 'live' ? 'live' : source === 'unassigned' ? 'unassigned'
          : entry ? getStatus(proof, entry, blocker) : 'unavailable',
        recorded: source === 'recorded', source, voices, unavailableLive,
        content: heading?.content ?? segment?.[channel]?.trim() ?? block?.title ?? doc.title,
        location: segment ? [block.title, segment.speaker].filter(Boolean).join(' · ') : null,
        detail: turns.length ? `${turns.length} ordered sentences${sources.includes('unassigned') ? ' · includes unassigned sentences' : ''}` : null,
        reason: source === 'live' ? (turns.length ? 'live-composition' : 'live-primary')
          : source === 'unassigned' ? 'unassigned' : reason || blocker || null };
      if (entry && row.status === 'missing' && inventoryIndex?.reusable.has(entry.fingerprint)) row.reason = 'reusable';
      if (representation === 'split' && entry) split.set(bookDownloadSlotKey('split', owner.uid, channel), { status: row.status, bytes: proof?.bytes });
      const included = bookPresetIncludesDownloadTarget(recipe, target, channel);
      row.inDownloadScope = included;
      if (inputs?.length && entry) {
        // Full is enumerated before its native Split sentences, so resolve its
        // prerequisite readiness after the shared exact Split pass below.
        rows.push({ row, inputs, proof, included });
      } else rows.push({ row, included });
    }
  }
  const compositionRows = rows.map(({ row, inputs, proof }) => {
    if (inputs) {
      const parts = inputs.map(input => split.get(bookDownloadSlotKey('split', input.target.segmentUid, row.channel)));
      if (parts.some(part => part?.status === 'repair') || (proof?.status === 'ready' && parts.some(part => part?.status !== 'ready'))) row.status = 'repair';
      else if (parts.some(part => !part || part.status === 'unavailable')
        || parts.reduce((bytes, part) => bytes + (part?.bytes ?? 0), 0) > BOOK_AUDIO_MAX_BYTES) {
        row.status = 'unavailable';
        row.reason = 'composition-blocked';
      } else if (row.status === 'missing') row.reason = parts.every(part => part?.status === 'ready') ? 'composable' : 'composition-missing-inputs';
    }
    return row;
  });
  return { sourceType: types.size > 1 ? 'mixed' : types.values().next().value ?? 'empty', compositionRows,
    rows: compositionRows.filter((_, index) => rows[index].included) };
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

export const summarizeBookDownloadPlans = plans => {
  const rows = new Map();
  const actionable = new Map();
  for (const plan of plans) {
    for (const row of plan.rows) {
      const id = row.request ? canonicalJsonStringify(row.request) : row.id;
      if (!rows.has(id) || row.status === 'ready') rows.set(id, row);
    }
    for (const { entry, row } of [...plan.edge, ...plan.compositions]) {
      actionable.set(canonicalJsonStringify(entry), row);
    }
  }
  const logical = [...rows.values()].filter(row => !['live-primary', 'no-content'].includes(row.status));
  const actions = [...actionable.values()];
  return {
    logicalRequirements: logical.length,
    ready: logical.filter(row => row.status === 'ready').length,
    reusable: actions.filter(row => row.action === 'bind-existing').length,
    missing: logical.filter(row => row.request && row.status !== 'ready').length,
    uniqueNewSynthesis: new Set(actions.filter(row => row.action === 'synthesize').map(row => row.fingerprint)).size,
    composable: actions.filter(row => row.action === 'compose').length,
    blocked: logical.filter(row => row.action === 'blocked' && (!row.request || !actionable.has(canonicalJsonStringify(row.request)))).length,
    liveOmitted: [...rows.values()].filter(row => row.status === 'live-primary').length
  };
};

export const planBookGenerateMissing = async ({ snapshot, scope, channels, representations, optionsByChannel, packageContext, read, signal,
  assertCurrent, consumeRow }) => {
  assertBookGenerationPackage(snapshot, { scope, packageContext });
  const { all, targets, union } = selectBookAudioTargets(snapshot, scope, representations, channels);
  const requestedFor = (target, channel) => union.get(target).has(channel) && (optionsByChannel[channel].generationRender
    || bookPresetIncludesDownloadTarget(getBookPackageContext(target.doc, optionsByChannel[channel])?.recipe, target, channel));
  const segments = new Map(all.filter(target => target.segment).map(target => [target.segment.id, target]));
  const { verify } = createBookAudioCoverageVerifier(snapshot, read, signal);
  const physical = new Map(), rows = new Map(), rowsBySlot = new Map(), candidates = new Map();
  const inspect = entry => verify(entry, exactBinding(snapshot, entry));
  const scopedReferences = new Map();
  for (const channel of channels) {
    const requestedTargets = targets.filter(target => requestedFor(target, channel));
    const needed = new Set(requestedTargets);
    for (const target of requestedTargets) if (target.representation === 'full-conversation') {
      for (const segment of target.block.segments) if (segment[channel]?.trim()) needed.add(segments.get(segment.id));
    }
    // Only retrieve references for relevant slots. Exact physical ownership is
    // checked independently by the native compatibility guards below.
    try {
      for (const row of collectBookPortableReferences(snapshot, [...needed].filter(Boolean), optionsByChannel[channel].preferences)) {
        if (row.ref.channel !== channel) continue;
        const key = bookDownloadSlotKey(row.ref.representation, row.ref.ownerUid, channel);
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
  const verifiedComposition = async (entry, binary) => {
    for (const card of snapshot.blocks) {
      if (card.blockType !== 'conversation' || card.id === entry.target.cardId
        || !getTextStructuredFullAudioArtifacts(card).some(item => item.id === entry.fingerprint)) continue;
      const doc = snapshot.documents.find(doc => doc.id === card.documentId);
      const other = { ...entry, target: { documentId: doc.id, documentUid: doc.uid, cardId: card.id, cardUid: card.uid } };
      const binding = exactBinding(snapshot, other);
      if (binding.trustedComposition && canonicalJsonStringify(binding.binary) === canonicalJsonStringify(binary)
        && await verify(other, binding) === 'ready') return true;
    }
    return false;
  };
  const assessPhysical = async (row, entry, binding, derived = false, blocker = null) => {
    if (binding.status === 'bound' || row.status === 'corrupt' || row.status === 'unverified-composition') {
      return blockRow(row, row.status === 'unverified-composition' ? 'unverified-composition' : 'exact-byte-repair');
    }
    const asset = await readPhysical(entry.fingerprint);
    try {
      if (asset.status === 'ready') {
        assertBookAudioCompatibleBytes(snapshot, entry.fingerprint, asset.binary);
        if (derived && !await verifiedComposition(entry, asset.binary)) {
          return blockRow(row, 'unverified-composition', 'unverified-composition');
        }
        return Object.assign(row, { action: 'bind-existing' });
      }
      assertBookAudioProvisionalUnbound(snapshot, entry.fingerprint);
    } catch (error) {
      if (error.code === 'INVALID_AUDIO_REFERENCES') return blockRow(row, 'invalid-references', 'corrupt');
      if (!['AUDIO_REPAIR_BYTES_REQUIRED', 'AUDIO_BYTE_CONFLICT'].includes(error.code)) throw error;
      return blockRow(row, 'exact-byte-repair', asset.status === 'metadata-only' ? 'metadata-only' : 'corrupt');
    }
    if (asset.owned || asset.status === 'corrupt') return blockRow(row, 'staged-bytes-unavailable', describeState(asset.status));
    if (blocker) return blockRow(row, blocker);
    return Object.assign(row, { action: derived ? 'compose' : 'synthesize' });
  };
  const makeRow = async (target, channel, description, requested) => {
    assertCurrent();
    const { entry, reason, inputs, blocker, independentInputs } = description;
    const { representation, owner, block, segment } = target;
    const slot = bookDownloadSlotKey(representation, owner.uid, channel);
    const id = canonicalJsonStringify([representation, owner.uid, channel, entry?.fingerprint ?? null]);
    if (rows.has(id)) {
      const existing = rows.get(id);
      existing.requested ||= requested;
      return existing;
    }
    consumeRow?.();
    const row = { id, representation, ownerUid: owner.uid, cardId: block?.id ?? null, cardUid: block?.uid ?? null,
      segmentId: segment?.id ?? null, channel, fingerprint: entry?.fingerprint ?? null, request: entry ?? null, requested,
      prerequisiteFor: [], dependencies: [], otherVerifiedFingerprints: [], status: 'missing', action: 'none', reason: reason ?? null };
    const options = optionsByChannel[channel];
    if (options.generationRender && options.packageContext) {
      const { entry: exact, reason: exactReason } = describeTarget(target, channel, { ...options, generationRender: undefined });
      row.recordingIntent = exact?.fingerprint && exact.fingerprint === entry?.fingerprint ? 'package-exact' : 'alternative';
      if (row.recordingIntent === 'alternative') {
        row.packageExact = exact ? { fingerprint: exact.fingerprint, status: await inspect(exact) } : { status: exactReason ?? 'unassigned' };
      }
    }
    rows.set(id, row);
    const siblings = rowsBySlot.get(slot) ?? [];
    siblings.push(row);
    rowsBySlot.set(slot, siblings);
    if (!['no-content', 'live-primary'].includes(reason)) {
      for (const other of scopedReferences.get(slot) ?? []) {
        if (other.entry.fingerprint !== entry?.fingerprint && ['current', 'other-profile'].includes(other.state)
          && (await inspect(other.entry)) === 'ready') row.otherVerifiedFingerprints.push(other.entry.fingerprint);
      }
    }
    if (!entry) {
      row.status = ['no-content', 'unassigned', 'live-primary'].includes(reason) ? reason : 'unsupported';
      if (!['no-content', 'live-primary'].includes(row.status)) row.action = 'blocked';
      for (const input of independentInputs ?? []) {
        await makeRow(segments.get(input.target.segmentId), channel, { entry: input }, true);
      }
      return row;
    }
    if (!inputs) {
      const binding = exactBinding(snapshot, entry);
      row.status = describeState(await verify(entry, binding));
      if (row.status === 'other-profile' && !row.otherVerifiedFingerprints.length) row.status = 'stale';
      if (row.status !== 'ready') {
        const expected = describeTarget(target, channel, options);
        if (expected.entry?.fingerprint !== entry.fingerprint) blockRow(row, 'generation-profile-mismatch');
        else {
          await assessPhysical(row, entry, binding, false, blocker ?? expected.blocker);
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
    candidates.set(id, { entry, row, inputs, ...(row.action === 'bind-existing' ? { reuseProof: physical.get(entry.fingerprint).binary } : {}) });
    return row;
  };
  for (const target of targets) {
    for (const channel of channels) if (requestedFor(target, channel)) {
      await makeRow(target, channel, describeTarget(target, channel, optionsByChannel[channel]), true);
    }
  }
  assertCurrent();
  const ordered = all.flatMap(target => channels.flatMap(channel =>
    rowsBySlot.get(bookDownloadSlotKey(target.representation, target.owner.uid, channel)) ?? []));
  const actionable = new Set(ordered.filter(row => row.action === 'compose' || row.action === 'bind-existing').flatMap(row => row.dependencies));
  for (const row of ordered) {
    if (!row.requested && !actionable.has(row.id) && ['synthesize', 'bind-existing'].includes(row.action)) {
      row.action = 'none';
      row.reason = 'dependent-composition-blocked';
    }
  }
  const edge = ordered.filter(row => !row.dependencies.length && ['synthesize', 'bind-existing'].includes(row.action)).map(row => candidates.get(row.id));
  const compositions = ordered.filter(row => row.action === 'compose' || row.action === 'bind-existing' && row.dependencies.length)
    .map(row => candidates.get(row.id));
  const summary = {
    requested: ordered.filter(row => row.requested).length,
    noContent: ordered.filter(row => row.status === 'no-content').length,
    logicalRequirements: ordered.filter(row => !['no-content', 'live-primary'].includes(row.status)).length,
    liveOmitted: ordered.filter(row => row.status === 'live-primary').length,
    prerequisites: ordered.filter(row => row.prerequisiteFor.length).length,
    alreadyAvailable: ordered.filter(row => row.status === 'ready').length,
    missingExact: ordered.filter(row => ['missing', 'stale', 'other-profile', 'metadata-only', 'corrupt', 'unverified-composition']
      .includes(describeState(row.packageExact?.status ?? row.status))).length,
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

export const planBookPackageAdoption = async ({ snapshot, scope, channels, representations, read, signal, assertCurrent }) => {
  assertBookGenerationPackage(snapshot, { scope });
  const { targets, union } = selectBookAudioTargets(snapshot, scope, representations, channels);
  const byOwner = new Map(targets.map(target => [canonicalJsonStringify([target.representation, target.owner.uid]), target]));
  const suggestions = new Map();
  const { verify } = createBookAudioCoverageVerifier(snapshot, read, signal);
  for (const { ref, entry, state } of collectBookPortableReferences(snapshot, targets)) {
    assertCurrent();
    if (!channels.includes(ref.channel) || !['current', 'other-profile'].includes(state)) continue;
    const target = byOwner.get(canonicalJsonStringify([ref.representation, ref.ownerUid]));
    if (!union.get(target)?.has(ref.channel)) continue;
    const profile = getBookRecordedProfileFromDescriptor(entry.descriptor);
    if (!profile) continue;
    const representation = entry.kind;
    const language = ref.channel === 'text' ? target.doc.textLanguage : target.doc.meaningLanguage;
    if (resolveBookRecordedProfile(profile, language, representation === 'full' ? 'full' : 'split', {}, { exact: true }).status !== 'compatible') continue;
    const role = representation === 'heading' ? 'heading' : target.block.blockType === 'paragraph' ? 'narrator' : 'speaker';
    const speakerId = role === 'speaker' ? getTextStructuredSegmentSpeakerId(target.segment) : null;
    if (role === 'speaker' && !getTextStructuredSpeakerRegistry(target.doc).some(value => value.id === speakerId)) continue;
    const binding = exactBinding(snapshot, entry);
    if (await verify(entry, binding) !== 'ready') continue;
    const slot = canonicalJsonStringify([role, speakerId, ref.channel, representation]);
    const id = canonicalJsonStringify([slot, getBookRecordedProfileKey(profile)]);
    const suggestion = suggestions.get(id) ?? { id, slot, role, speakerId, channel: ref.channel, representation, profile, evidence: [] };
    suggestion.evidence.push({ ownerUid: ref.ownerUid, fingerprint: entry.fingerprint, binary: binding.binary });
    suggestions.set(id, suggestion);
  }
  return [...suggestions.values()];
};
