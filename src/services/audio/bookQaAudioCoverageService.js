import { BOOK_AUDIO_MAX_BYTES, bookAudioError, readBookAudioBinding } from '../../domain/text/bookQaAudioDomain.js';
import {
  BOOK_BODY_CHANNELS, getBookBodyGenerationRequests, getBookFullPlaybackRequests, getBookSplitPlaybackRequests,
  planBookConversationFullGeneration, resolveBookBodyEffectiveAudio, resolveBookFullCardMediaRate
} from '../../domain/text/bookQaBodyAudioDomain.js';
import { planBookAtomicGeneration, planBookAtomicPlayback, resolveBookAtomicHeading } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { getBookPackageContext, resolveBookPackageSlot } from '../../domain/text/bookQaAudioPackageDomain.js';
import { getBookRecordedProfileFromDescriptor, getBookRecordedProfileKey } from '../../domain/text/bookQaRecordedProfileDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { collectBookPortableReferences, listBookPortableRequirements, listBookPortableTargets } from '../../domain/text/bookPortableAudioDomain.js';
import { canonicalJsonStringify } from '../../domain/text/textCanonicalFingerprintDomain.js';
import { readBoundBookAudioBytes } from './bookQaBodyAudioService.js';
import { bookListeningProfileKey, findBookUnitCompositionInputs } from './bookNormalAudioService.js';

const slotKey = ({ representation, ownerUid, channel }) => canonicalJsonStringify([representation, ownerUid, channel]);
const splitSlot = (ownerUid, channel) => slotKey({ representation: 'split', ownerUid, channel });
const checkCancelled = signal => {
  if (signal?.aborted) throw bookAudioError('AUDIO_CANCELLED', 'Audio verification cancelled');
};

export const createBookAudioCoverageVerifier = (snapshot, read, signal) => {
  const reads = new Map();
  const verifyBytes = async (fingerprint, binary) => {
    checkCancelled(signal);
    const key = canonicalJsonStringify([fingerprint, binary]);
    if (reads.has(key)) return reads.get(key);
    const result = await read(fingerprint, binary);
    checkCancelled(signal);
    const status = result.status === 'ready' && canonicalJsonStringify(result.binary) !== canonicalJsonStringify(binary) ? 'conflict' : result.status;
    const verified = { status };
    reads.set(key, verified);
    return verified;
  };
  const verify = async (entry, binding) => {
    if (binding.status !== 'bound') return binding.status;
    if (entry.descriptor.engine === 'derived' && !binding.trustedComposition) return 'unverified-composition';
    return (await readBoundBookAudioBytes(snapshot, entry, binding, verifyBytes)).status;
  };
  return { verify, verifyBytes };
};

const groupCoverageReferences = (snapshot, targets, preferences) => {
  const rowsBySlot = new Map();
  for (const row of collectBookPortableReferences(snapshot, targets, preferences)) {
    const key = slotKey(row.ref);
    const rows = rowsBySlot.get(key) ?? [];
    rows.push(row);
    rowsBySlot.set(key, rows);
  }
  return rowsBySlot;
};

export const verifyBookAudioCoverage = async ({ snapshot, workspaceId = null, cardId = null, preferences, read, signal }) => {
  const targets = listBookPortableTargets(snapshot, workspaceId).filter(target => cardId === null || target.block?.id === cardId);
  if (cardId !== null && (!workspaceId || !targets.length)) throw bookAudioError('INVALID_PORTABLE_SCOPE', 'Choose a Book Card in the selected Workspace');
  const requirements = listBookPortableRequirements(targets, preferences);
  const rowsBySlot = groupCoverageReferences(snapshot, targets, preferences);
  const { verify, verifyBytes } = createBookAudioCoverageVerifier(snapshot, read, signal);

  const groups = new Map(), profiles = new Map();
  const addStatus = (representation, channel, status, otherReady = 0, otherDiagnostics = {}) => {
    const key = representation + '|' + channel;
    const group = groups.get(key) ?? { representation, channel, expected: 0, statuses: {}, otherReady: 0, otherDiagnostics: {} };
    group.expected++;
    group.statuses[status] = (group.statuses[status] ?? 0) + 1;
    group.otherReady += otherReady;
    for (const [diagnostic, count] of Object.entries(otherDiagnostics)) {
      group.otherDiagnostics[diagnostic] = (group.otherDiagnostics[diagnostic] ?? 0) + count;
    }
    groups.set(key, group);
  };
  const addProfile = (descriptor, ref, state) => {
    const key = bookListeningProfileKey(descriptor);
    if (!key) return;
    const profile = profiles.get(key) ?? { key, descriptor, channels: [], representations: [], current: 0, alternate: 0 };
    if (!profile.channels.includes(ref.channel)) profile.channels.push(ref.channel);
    if (!profile.representations.includes(ref.representation)) profile.representations.push(ref.representation);
    profile[state === 'current' ? 'current' : 'alternate']++;
    profiles.set(key, profile);
  };

  for (const { entry, ref, status: requirementStatus } of requirements) {
    checkCancelled(signal);
    const rows = rowsBySlot.get(slotKey(ref)) ?? [];
    let status = requirementStatus;
    if (entry) {
      const binding = readBookAudioBinding(snapshot, entry);
      // A derived requirement can depend on Split inputs even before any Full
      // artifact exists. Classify that empty Full slot separately from its inputs.
      status = binding.status === 'stale' && entry.descriptor.engine === 'derived' && !rows.length
        ? 'missing' : await verify(entry, binding);
      if (status === 'ready') addProfile(entry.descriptor, ref, 'current');
    }
    let otherReady = 0;
    const otherDiagnostics = {};
    for (const row of rows) {
      if (row.state !== 'other-profile') continue;
      const alternate = await verify(row.entry, readBookAudioBinding(snapshot, row.entry));
      if (alternate === 'ready') {
        otherReady++;
        addProfile(row.entry.descriptor, row.ref, row.state);
      } else otherDiagnostics[alternate] = (otherDiagnostics[alternate] ?? 0) + 1;
    }
    addStatus(ref.representation, ref.channel, status, otherReady, otherDiagnostics);
  }

  const currentSplit = (uid, channel) => rowsBySlot.get(splitSlot(uid, channel))?.find(row => row.state === 'current');
  for (const { doc, block, representation } of targets) {
    if (!representation.startsWith('full-')) continue;
    for (const unit of block.units) for (const channel of BOOK_BODY_CHANNELS) {
      const { status } = await findBookUnitCompositionInputs({
        doc, block, unit, channel, currentSplit, readExact: async (fingerprint, binary) => ({
          status: (await verifyBytes(fingerprint, binary)).status, result: {}
        }), signal
      });
      if (status !== 'no-content') addStatus(unit.kind === 'turn' ? 'turn-composition' : 'section-composition', channel, status);
    }
  }
  checkCancelled(signal);
  return { groups: [...groups.values()], profiles: [...profiles.values()].sort((left, right) => left.key.localeCompare(right.key)) };
};

const outOfScope = () => { throw bookAudioError('OUT_OF_SCOPE', 'Choose a matching Book Workspace, Body Card, Speaker or Sentence'); };
export const verifyBookRecordedProfileCatalog = async ({ snapshot, scope, optionsByChannel, read, signal, firstPlayable }) => {
  const { workspaceId, workspaceUid, cardId, cardUid, segmentId, segmentUid, kind, speakerId,
    channels = BOOK_BODY_CHANNELS, includeHeadings = false, includeComposition = false } = scope ?? {};
  if (snapshot?.schemaVersion !== 2 || !snapshot.documents.some(item => item.id === workspaceId && item.uid === workspaceUid
    && item.editorModel === 'structured-v1' && ['mixed', 'paragraph', 'conversation'].includes(item.documentType))
    || Boolean(cardId) !== Boolean(cardUid) || Boolean(segmentId) !== Boolean(segmentUid)
    || (segmentId && !cardId) || (kind !== undefined && !['paragraph', 'conversation'].includes(kind))
    || (kind === 'paragraph' && speakerId) || !Array.isArray(channels) || !channels.length
    || new Set(channels).size !== channels.length || channels.some(channel => !BOOK_BODY_CHANNELS.includes(channel))) outOfScope();
  const all = listBookPortableTargets(snapshot, workspaceId);
  const doc = all[0]?.doc;
  if (doc?.uid !== workspaceUid) outOfScope();
  const card = cardId ? doc.blocks.find(block => block.id === cardId && block.uid === cardUid) : null;
  if (cardId && (!card || !all.some(target => target.block?.id === cardId)
    || (kind && card.blockType !== kind) || (speakerId && card.blockType !== 'conversation'))) outOfScope();
  const sentence = segmentId ? card.segments.find(segment => segment.id === segmentId && segment.uid === segmentUid) : null;
  if (segmentId && (!sentence || (speakerId && getTextStructuredSegmentSpeakerId(sentence) !== speakerId))) outOfScope();
  if (speakerId && !getTextStructuredSpeakerRegistry(doc).some(speaker => speaker.id === speakerId)) outOfScope();
  const targets = all.filter(target => (!card || target.block?.id === card.id) && (!sentence || target.segment?.id === sentence.id)
    && (!kind || target.block?.blockType === kind) && (!speakerId || getTextStructuredSegmentSpeakerId(target.segment) === speakerId));
  const { verify } = createBookAudioCoverageVerifier(snapshot, read, signal);
  const slots = [], inventory = new Map();
  for (const channel of channels) {
    const options = optionsByChannel?.[channel] ?? {};
    const context = getBookPackageContext(doc, options);
    const channelTargets = targets.filter(target => target.representation === 'split' || target.representation.startsWith('full-')
      || ((context || includeHeadings) && !kind && !speakerId && !sentence));
    const rowsBySlot = groupCoverageReferences(snapshot, channelTargets, options.preferences);
    for (const { block, segment, owner, representation, native } of channelTargets) {
      checkCancelled(signal);
      const full = representation.startsWith('full-');
      const heading = !full && representation !== 'split';
      const slot = heading ? 'heading' : full ? 'full' : 'split';
      const policy = representation === 'full-conversation' ? null : resolveBookPackageSlot(doc, block, segment, channel, slot, options);
      const generation = heading ? planBookAtomicGeneration(doc, block, native.slot, channel, options.preferences ?? {}, options, true)
        : getBookBodyGenerationRequests(doc, block, channel, { segment, full, options, coverage: true })[0];
      const hasContent = heading ? resolveBookAtomicHeading(doc, block, native.slot, channel)
        : segment ? segment[channel]?.trim() : block.segments.some(item => item[channel]?.trim());
      const hasStored = includeHeadings && rowsBySlot.has(slotKey({ representation, ownerUid: owner.uid, channel }));
      if (!generation && !(hasContent && (context || representation === 'full-conversation')) && !hasStored) continue;
      const liveComposition = representation === 'full-conversation' && context?.recipe.recipeVersion === 2
        && !generation && block.segments.some(item => item[channel]?.trim()
          && resolveBookPackageSlot(doc, block, item, channel, 'split', options).primarySource === 'live');
      const rateConflict = context && representation === 'full-conversation' && resolveBookFullCardMediaRate(doc, block, channel, options) === null;
      const requests = heading ? planBookAtomicPlayback(doc, block, native.slot, channel, options)
        : full ? getBookFullPlaybackRequests(doc, block, channel, options) : getBookSplitPlaybackRequests(doc, block, segment, channel, options);
      const effective = heading ? policy : representation === 'full-conversation' ? null : resolveBookBodyEffectiveAudio(doc, block, segment, channel, options, slot);
      const observed = new Map();
      const describe = async entry => {
        if (observed.has(entry.fingerprint)) return observed.get(entry.fingerprint);
        let status;
        let bytes;
        try {
          const binding = readBookAudioBinding(snapshot, entry);
          status = await verify(entry, binding);
          if (status === 'ready') bytes = binding.binary.bytes;
        }
        catch (error) {
          checkCancelled(signal);
          if (error.code !== 'INVALID_AUDIO_REFERENCES') throw error;
          status = 'corrupt';
        }
        const result = { fingerprint: entry.fingerprint, profile: getBookRecordedProfileFromDescriptor(entry.descriptor), status, bytes };
        observed.set(entry.fingerprint, result);
        return result;
      };
      const allowed = [];
      for (const request of requests) {
        const proof = await describe(request);
        if (firstPlayable && !rateConflict && proof.status === 'ready') {
          return { workspaceId, workspaceUid, witness: request, slots: [], profiles: [] };
        }
        allowed.push(proof);
      }
      const current = generation ? await describe(generation) : null;
      let composition;
      if (includeComposition && representation === 'full-conversation') {
        const plan = planBookConversationFullGeneration(doc, block, channel, options);
        const inputs = [];
        let bytes = 0;
        for (const entry of plan.inputs) {
          const recording = await describe(entry);
          inputs.push({ ...recording, owner: entry.target });
          if (recording.status === 'ready') bytes += readBookAudioBinding(snapshot, entry).binary.bytes;
        }
        composition = { inputs, status: liveComposition ? 'live-primary' : !plan.entry ? plan.reason
          : inputs.some(input => input.status !== 'ready') ? 'missing-inputs'
            : bytes > BOOK_AUDIO_MAX_BYTES ? 'resource-limit' : 'verified-inputs' };
      }
      const stored = [];
      const rows = rowsBySlot.get(slotKey({ representation, ownerUid: owner.uid, channel })) ?? [];
      for (const row of rows) {
        if (!['current', 'other-profile'].includes(row.state)) {
          stored.push({ fingerprint: row.ref.fingerprint, profile: getBookRecordedProfileFromDescriptor(row.entry.descriptor), status: row.state });
          continue;
        }
        const recording = await describe(row.entry);
        stored.push(recording);
        const key = getBookRecordedProfileKey(recording.profile);
        if (recording.status !== 'ready' || !key) continue;
        const profile = inventory.get(key) ?? { key, profile: recording.profile, readySlots: [] };
        profile.readySlots.push({ ownerUid: owner.uid, channel, representation });
        inventory.set(key, profile);
      }
      // An incompatible first entry retains its place in the learner's preference.
      // A lower-ranked verified recording is an alternate, even if it is played first.
      const first = policy?.local[0] ?? effective?.recorded?.selected[0];
      const preferred = first && first.status !== 'compatible' ? { profile: first.profile, status: first.status } : allowed[0] ?? null;
      const permittedAlternates = allowed.slice(first && first.status !== 'compatible' ? 0 : 1);
      slots.push({
        cardId: block?.id ?? null, cardUid: block?.uid ?? null, segmentId: segment?.id ?? null, ownerUid: owner.uid,
        target: native, ...(composition ? { composition } : {}),
        speakerId: getTextStructuredSegmentSpeakerId(segment), channel, representation, effective, generation: current,
        ...(context ? { generationBlocker: policy?.blocker
          ?? (generation ? null : liveComposition ? 'live-primary' : 'unavailable-prerequisites') } : {}),
        preferred, permittedAlternates, stored,
        representationStatus: !rateConflict && allowed.some(recording => recording.status === 'ready') ? 'ready'
          : ((context ? context.playback?.source : options.audioSourceMode) === 'tts-only' ? 'tts-only' : full ? 'fallback' : 'unavailable')
      });
    }
  }
  checkCancelled(signal);
  return { workspaceId, workspaceUid, slots, profiles: [...inventory.values()].sort((left, right) => left.key.localeCompare(right.key)) };
};
