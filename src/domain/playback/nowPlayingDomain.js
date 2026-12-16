import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../text/textStructuredSpeakerIdentityDomain.js';

// A media element may already be emptied when its settlement callback runs.
const recordingSamples = new WeakMap();
const RUNTIME = Symbol('owned playback evidence');
const STRUCTURED = 'text-structured';
const IDLE = Object.freeze({
  owner: null, domain: null, sessionId: null, state: 'idle', precision: 'none',
  workspace: null, card: null, unit: null, segment: null, speaker: null, item: null,
  channel: null, savedRepresentation: null, requestedRepresentation: null, commandRepresentation: null,
  actualRepresentation: null, representationFallback: null, boundary: null,
  source: null, provider: null, voice: null, rate: null, scope: null, queue: null, timeline: null, commandTarget: null
});

const ownedContext = ({ playbackContextRef, playbackSessionRef, stopSignalRef }, sessionId) => {
  const context = playbackContextRef?.current;
  return sessionId != null && context?.sessionId === sessionId
    && playbackSessionRef?.current === sessionId && !stopSignalRef?.current ? context : null;
};

/**
 * Bind an existing execution call to the current owner. The evidence lives on
 * that owner's existing context. No new session, queue or playback cursor.
 * Execution boundaries report actual starts and settlements. Book retains
 * the last started target between steps without carrying forward live media.
 */
export const captureLastStartedClock = (owner, media) => {
  if (!owner?.lastStarted?.presentation || !media) return;
  const liveClock = readNowPlayingMediaTimeline(media);
  const clock = liveClock?.elapsedSeconds != null ? liveClock : recordingSamples.get(media);
  if (clock?.elapsedSeconds != null) {
    owner.lastStarted.presentation.lastClock = { ...clock, seekable: false };
  }
};

export const bindNowPlayingRuntime = (refs, target, sessionId = refs.playbackSessionRef.current, onStart) => {
  const context = ownedContext(refs, sessionId);
  if (!context) return undefined;
  const observation = { target, runtime: null };
  context[RUNTIME] = observation;
  return runtime => {
    const current = ownedContext(refs, sessionId);
    if (current?.[RUNTIME] !== observation || observation.runtime === runtime) return;
    const previous = observation.runtime;
    // A seek or buffer recovery can fire playing again on the same source.
    if (runtime?.media && previous?.media === runtime.media && previous.source === runtime.source
      && previous.provider === runtime.provider && previous.voice === runtime.voice) return;
    if (!runtime && previous?.media && current.lastStarted?.presentation) {
      // A historical clock is display-only, never a seekable timeline.
      captureLastStartedClock(current, previous.media);
    }
    observation.runtime = runtime;
    if (runtime && current.continuousPresentation) {
      const { media, ...source } = runtime;
      current.lastStarted = { target, source: { ...source, rate: media?.playbackRate ?? source.rate } };
    }
    if (runtime && !previous) onStart?.(current);
    // Keep one atomic display sample. Never retain media or timeline authority.
    if (runtime && current.continuousPresentation && (current.book || ['master', 'study'].includes(current.context))) {
      const sample = readOwnedNowPlaying(refs, 'main', { isPlaying: true });
      current.lastStarted.presentation = { ...sample, timeline: null };
      if (runtime.media && sample.timeline?.elapsedSeconds != null) {
        current.lastStarted.presentation.lastClock = recordingSamples.get(runtime.media);
      }
    }
    refs.onChange?.();
  };
};

export const playerEvidence = (owner, live, paused) => {
  const sample = owner?.lastStarted?.presentation;
  if (sample && live.source && live.source !== 'tts' && live.timeline?.elapsedSeconds == null && !live.betweenSources) {
    return { ...live, lastClock: sample.lastClock };
  }
  if (!sample || (live.source && !live.waitingForAudio && live.state !== 'waiting' && !live.betweenSources)) return live;
  return { ...sample, state: paused ? 'paused' : 'waiting', waitingForAudio: true, betweenSources: true };
};

const value = input => typeof input === 'string' && input.trim() ? input : null;
const indexed = (list, index) => index >= 0 ? { ordinal: index + 1, total: list.length } : {};
const identity = record => ({ id: record.id, uid: record.uid ?? null, title: value(record.title) });

const resolveSpeakerName = (registry, speakerId, fallbackName) => {
  const registered = speakerId && registry.find(item => item.id === speakerId);
  return value(registered?.label) || value(fallbackName);
};

const readConversationCardSpeakers = (tree, block) => {
  const registry = getTextStructuredSpeakerRegistry(tree);
  const units = block.units || [];
  const entries = units.length ? units : (block.segments || []);
  const seen = new Map();
  let hasUnassigned = false;
  for (const entry of entries) {
    const speakerId = entry.speakerId || getTextStructuredSegmentSpeakerId(entry) || null;
    const speakerName = resolveSpeakerName(registry, speakerId, entry.speaker);
    if (speakerId || speakerName) {
      const key = speakerId || speakerName.toLowerCase();
      if (!seen.has(key)) seen.set(key, { id: speakerId, name: speakerName });
    } else {
      hasUnassigned = true;
    }
  }
  const speakers = [...seen.values()];
  if (speakers.length === 1 && !hasUnassigned) {
    return { speaker: Object.freeze({ id: speakers[0].id ?? null, name: speakers[0].name }), multiSpeaker: false };
  }
  return { speaker: null, multiSpeaker: speakers.length > 1 || (speakers.length === 1 && hasUnassigned) };
};

const readStructuredIdentity = (tree, target) => {
  if (!tree) return {};
  const workspace = Object.freeze({ ...identity(tree), collectionId: tree.collectionId ?? null, documentType: tree.documentType ?? null });
  const heading = target?.heading;
  if (heading?.slot === 'mainTitle') return { workspace, heading, precision: 'heading' };
  const blocks = tree.blocks || [];
  const index = blocks.findIndex(card => card.id === target?.cardId);
  if (index < 0) return { workspace };
  const block = blocks[index];
  const card = Object.freeze({ ...identity(block), ...indexed(blocks, index), kind: block.blockType ?? null,
    kindOrdinal: blocks.slice(0, index + 1).filter(candidate => candidate.blockType === block.blockType).length });
  if (heading) return { workspace, card, heading, precision: 'heading' };
  // Full artifacts/utterances carry no sentence timing in the audited paths.
  if (target.representation === 'full') {
    if (block.blockType === 'conversation') {
      const { speaker, multiSpeaker } = readConversationCardSpeakers(tree, block);
      return { workspace, card, precision: 'card', speaker, ...(multiSpeaker ? { multiSpeaker: true } : {}) };
    }
    return { workspace, card, precision: 'card' };
  }
  if (target.representation === 'full-unit') {
    const units = block.units || [];
    const unitIndex = units.findIndex(unit => unit.id === target.unitId);
    const unit = units[unitIndex];
    if (!unit) return { workspace, card };
    const registry = getTextStructuredSpeakerRegistry(tree);
    const speaker = unit.speakerId && registry.find(item => item.id === unit.speakerId);
    const speakerName = value(speaker?.label) || value(unit.speaker);
    return { workspace, card, precision: 'unit',
      unit: Object.freeze({ ...identity(unit), ...indexed(units, unitIndex), kind: unit.kind ?? null }),
      speaker: speaker || speakerName
        ? Object.freeze({ id: speaker?.id ?? unit.speakerId ?? null, uid: speaker?.uid ?? null, name: speakerName })
        : null };
  }
  const segments = block.segments || [];
  const segment = segments.find(candidate => candidate.id === target.segmentId);
  if (!segment) return { workspace, card };
  const units = block.units || [];
  const unitIndex = segment.unitId ? units.findIndex(candidate => candidate.id === segment.unitId) : -1;
  const unit = units[unitIndex];
  const siblings = unit ? (unit.segments || segments.filter(candidate => candidate.unitId === unit.id)) : segments;
  const speakerId = unit?.speakerId || getTextStructuredSegmentSpeakerId(segment);
  const speakerName = resolveSpeakerName(getTextStructuredSpeakerRegistry(tree), speakerId, value(unit?.speaker) || value(segment.speaker));
  return {
    workspace, card, precision: 'segment',
    unit: unit ? Object.freeze({ ...identity(unit), ...indexed(units, unitIndex), kind: unit.kind ?? null }) : null,
    segment: Object.freeze({
      id: segment.id, uid: segment.uid ?? null,
      ...indexed(siblings, siblings.findIndex(candidate => candidate.id === segment.id)),
      text: value(segment.text), meaning: value(segment.meaning)
    }),
    speaker: speakerId || speakerName ? Object.freeze({ id: speakerId ?? null, name: speakerName }) : null
  };
};

export const readBookTargetIdentity = (tree, step) => readStructuredIdentity(tree, {
  cardId: step.cardId, unitId: step.unitId, segmentId: step.item?.id, heading: step.heading, representation: step.kind
});

const readQueue = (context, target) => {
  const cardOrder = context.book && target.representation === 'full' ? context.book.plan.cardOrder : context.nowPlayingCardOrder;
  if (Array.isArray(cardOrder)) {
    const index = cardOrder.indexOf(target.cardId);
    return index >= 0 ? Object.freeze({ kind: 'card', ...indexed(cardOrder, index) }) : null;
  }
  const list = context.orderedList;
  if (!Array.isArray(list)) return null;
  const isStructured = context.context === STRUCTURED;
  const id = isStructured ? target.segmentId : target.item?.id;
  if (id == null) return null;
  const index = Number.isInteger(target.queueIndex) ? target.queueIndex : list.findIndex(item => item.id === id);
  return list[index]?.id === id
    ? Object.freeze({ kind: isStructured ? 'segment' : 'item', ...indexed(list, index) })
    : null;
};

const tableChannel = part => {
  if (part === 'word' || part === 'sentence' || /_en$/u.test(part ?? '')) return 'text';
  if (part === 'meaning' || /_idn$/u.test(part ?? '')) return 'meaning';
  return null;
};

const readItem = (item, part, domain, playedText) => item ? Object.freeze({
  id: item.id ?? null,
  vocabId: domain === 'table' ? item.vocabId ?? null : null,
  // The authored label may be non-numeric. Never derive it from queue position.
  displayNumber: item.displayId ?? null,
  title: value(domain === 'table' ? item.word : item.text),
  part: value(part),
  playedText: value(playedText)
}) : null;

const readSeekableRanges = (media, duration) => {
  const ranges = media.seekable;
  const bounded = [];
  for (let index = 0; index < (ranges?.length ?? 0); index++) {
    const lower = ranges.start(index);
    const upper = ranges.end(index);
    if (!Number.isFinite(lower) || !Number.isFinite(upper)) continue;
    const start = Math.max(0, lower);
    const end = Math.min(duration, upper);
    if (start < end) bounded.push({ start, end });
  }
  return bounded;
};

export const readNowPlayingMediaTimeline = media => {
  if (!media || !Number.isFinite(media.duration) || media.duration <= 0) return null;
  const rawElapsed = media.ended ? media.duration : media.currentTime;
  const elapsed = Number.isFinite(rawElapsed) && rawElapsed >= 0
    ? Math.min(media.duration, rawElapsed)
    : null;
  const sample = Object.freeze({
    elapsedSeconds: elapsed,
    durationSeconds: media.duration,
    seekable: media.seekable ? media.seekable.length > 0 : null
  });
  if (sample.elapsedSeconds != null) recordingSamples.set(media, { ...sample, seekable: false });
  return sample;
};

/** Only the observed source can publish media progress. The keepalive is never bound here. */
export const readOwnedNowPlayingMedia = refs =>
  ownedContext(refs, refs.playbackSessionRef.current)?.[RUNTIME]?.runtime?.media ?? null;

export const seekOwnedNowPlayingMedia = (refs, media, requested, { fast = false } = {}) => {
  if (!media || readOwnedNowPlayingMedia(refs) !== media || !Number.isFinite(requested)) return false;
  const duration = media.duration;
  if (!Number.isFinite(duration) || duration <= 0) return false;
  let closest = null;
  for (const { start, end } of readSeekableRanges(media, duration)) {
    const position = Math.max(start, Math.min(end, requested));
    if (closest === null || Math.abs(position - requested) < Math.abs(closest - requested)) closest = position;
  }
  if (closest === null) return false;
  try {
    if (fast && typeof media.fastSeek === 'function') media.fastSeek(closest);
    else media.currentTime = closest;
    return true;
  } catch {
    return false;
  }
};

/**
 * Read at consumption time. Attachment/browse state is not an input, and
 * timing is sampled from the observed media element, never a scheduled timer.
 */
export const readOwnedNowPlaying = (refs, owner, { isPlaying = false, current = true } = {}) => {
  if (!current) return IDLE;
  const sessionId = refs.playbackSessionRef.current;
  const context = ownedContext(refs, sessionId);
  const evidence = context?.[RUNTIME];
  const runtime = evidence?.runtime;
  if (!context || !runtime && (context.kind === 'independent' || !isPlaying)) return IDLE;
  const domain = context.context === STRUCTURED ? 'structured-text'
    : context.context === 'text' ? 'legacy-text'
    : ['master', 'study'].includes(context.context) ? 'table' : null;
  if (!domain) return IDLE;
  const retained = context.continuousPresentation ? context.lastStarted : null;
  const target = runtime ? evidence.target : retained?.target ?? null;
  const source = runtime ?? retained?.source;
  const structure = domain === 'structured-text' ? readStructuredIdentity(context.documentTree, target) : {};
  const item = readItem(target?.item, target?.part, domain, target?.playedText);
  const rate = runtime?.media?.playbackRate ?? source?.rate;
  const structured = domain === 'structured-text';
  const currentStep = context.book?.cursor?.step;
  const temporarySplit = currentStep?.kind === 'split' && !currentStep.runtime && !currentStep.unitFallback;
  const commandRepresentation = structured && !target?.heading
    ? (temporarySplit || target && context.temporarySplitCardIds?.includes(target.cardId) ? 'split' : context.playbackRepresentationMode ?? null)
    : null;
  const actualRepresentation = target?.representation ?? null;
  return Object.freeze({
    ...IDLE, owner, domain, sessionId: context.presentationSessionId ?? sessionId,
    state: refs.pauseStateRef?.current ? 'paused' : context.continuousPresentation && !runtime ? 'waiting' : 'playing',
    continuousPresentation: Boolean(context.continuousPresentation), betweenSources: Boolean(retained && !runtime),
    ...(context.book ? { waitingForAudio: !runtime && !context.pending, playbackPolicy: context.book.plan.policy } : {}),
    precision: item ? (domain === 'table' ? 'word' : 'item') : 'none',
    ...structure, item,
    channel: domain === 'structured-text' ? target?.channel ?? null : domain === 'table' ? tableChannel(target?.part) : null,
    savedRepresentation: structured && !target?.heading ? context.savedPlaybackRepresentationMode ?? null : null,
    requestedRepresentation: structured && !target?.heading ? context.requestedRepresentation ?? context.playbackRepresentationMode ?? null : null,
    commandRepresentation,
    actualRepresentation,
    representationFallback: commandRepresentation && actualRepresentation
      ? commandRepresentation === 'full' && actualRepresentation === 'split' : null,
    boundary: context.boundary ?? null,
    source: source?.source ?? null, provider: source?.provider ?? null, voice: source?.voice ?? null,
    ...(context.book && source?.voiceLocale ? { voiceLocale: source.voiceLocale } : {}),
    ...(source?.profiles ? { recordingProfiles: Object.freeze(source.profiles.map(profile => Object.freeze({ ...profile }))) } : {}),
    ...(source?.requestedVoice ? { requestedVoice: source.requestedVoice } : {}),
    fallbackReason: source?.fallbackReason ?? null,
    rate: Number.isFinite(rate) && rate > 0 ? rate : null,
    scope: context.scope ?? (context.kind === 'independent' ? 'item' : 'queue'),
    ...(context.book ? { repeatPass: context.repeatPass, repeatCount: context.repeatCount,
      ...(context.book.plan.playbackLevel ? { playbackLevel: context.book.plan.playbackLevel } : {}) } : {}),
    commandTarget: structured ? context.commandTarget ?? null : null,
    queue: target && !target.heading ? readQueue(context, target) : null,
    timeline: readNowPlayingMediaTimeline(runtime?.media)
  });
};

/** Command ownership remains stable while the audible target moves through its queue. */
export const matchesStructuredPlaybackControl = (playback, target) => {
  const command = playback?.commandTarget;
  if (!command || !['playing', 'paused', 'waiting'].includes(playback.state) || command.scope !== target.scope) return false;
  if (command.scope === 'segment') return command.segmentId === target.segmentId && command.channel === (target.channel ?? null);
  if (command.scope === 'unit') {
    return command.blockId === target.blockId && (command.virtualUnit
      ? target.virtualUnit === true && target.unitId == null
      : !target.virtualUnit && Boolean(command.unitId && command.unitId === target.unitId));
  }
  if (command.scope === 'card') return command.blockId === target.blockId && command.cardChannel === (target.cardChannel ?? null);
  if (command.scope === 'from-here') return command.segmentId === target.segmentId && command.boundary === target.boundary;
  return command.scope === 'document' && (command.documentChannel ?? null) === (target.documentChannel ?? null);
};
