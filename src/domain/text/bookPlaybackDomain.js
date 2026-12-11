import { bookHeadingBoundarySteps } from './bookQaHeadingAudioDomain.js';
import { isBookBodyAudioCard } from './bookQaAudioDomain.js';
import { canonicalJsonStringify } from './textCanonicalFingerprintDomain.js';

const unitAudioSettings = [
  'bookBodyAudioProfilesV1', 'audioPlaybackSyncProfileV1', 'audioPlaybackOrderV1', 'localAudioPlaybackProfileV1',
  'audioVoiceOverrideV1', 'speakerVoiceProfileV2', 'speakerVoiceMapV1', 'speakerRegistryV1',
  'audioDownloadProfileV1'
];

export const getBookUnitSettingsStamp = (snapshot, workspaceId, includeRate = true) => {
  const doc = snapshot?.documents.find(row => row.id === workspaceId);
  if (!doc) return null;
  const keys = includeRate ? [...unitAudioSettings, 'audioPlaybackRateProfileV1'] : unitAudioSettings;
  const settings = row => keys.map(key => row.metadata?.[key]);
  return canonicalJsonStringify([doc.uid, settings(doc), ...['blocks', 'segments'].map(store =>
    snapshot[store].filter(row => row.documentId === workspaceId).map(row => [row.uid, settings(row)]))]);
};
import { resolveBookReading } from './bookReadingPreferencesDomain.js';
import { resolveStructuredTextPlaybackList, resolveStructuredTextPlaybackOrder, resolveStructuredTextPlaybackScopeList } from './textStructuredPlaybackDomain.js';
import {
  resolveStructuredTextPlaybackChannelOrder, resolveStructuredTextPlaybackChannelSteps,
  resolveTextStructuredManualPlaybackProfile
} from './textStructuredPlaybackPreferenceDomain.js';

export const BOOK_TIMING_DEFAULTS = Object.freeze({
  channelDelayMs: 0, segmentDelayMs: 0, unitDelayMs: 200, cardDelayMs: 350,
  mainTitleDelayMs: 750, headingDelayMs: 400, repeatDelayMs: 500
});
const boundaries = ['unit', 'card', 'document'];
const sequences = new Set(['text-only', 'meaning-only', 'text-meaning', 'meaning-text']);
const repeatModes = new Set(['once', 'twice', 'custom', 'loop']);
const count = value => Number.isFinite(Number(value)) ? Math.max(1, Math.min(20, Math.round(Number(value)))) : 3;
const normalizeProfile = (value, fallback = 'inherit-global') => ({
  sequence: sequences.has(value?.sequence) ? value.sequence : fallback,
  repeat: repeatModes.has(value?.repeat) ? value.repeat : 'once',
  count: count(value?.count ?? 3)
});

export const normalizeBookTiming = candidate => Object.fromEntries(Object.entries(BOOK_TIMING_DEFAULTS).map(([key, defaultValue]) => {
  const value = candidate?.[key];
  return [key, value != null && value !== '' && Number.isFinite(Number(value))
    ? Math.min(5000, Math.max(0, Math.round(Number(value) / 50) * 50)) : defaultValue];
}));

export const normalizeBookInteraction = value => ({
  tap: value?.tap !== false,
  continueFromHere: value?.continueFromHere === true,
  follow: value?.follow !== false,
  boundary: boundaries.includes(value?.boundary) ? value.boundary : 'document',
  unit: normalizeProfile(value?.unit),
  from: normalizeProfile(value?.from),
  globalCustom: value?.globalCustom === true,
  globalCount: count(value?.globalCount ?? 3)
});

export const resolveBookTextClick = ({ tap, continueFromHere }) => !tap ? 'select' : continueFromHere ? 'from-here' : 'channel';

const resolvePolicy = (command, preferences, interaction) => {
  const global = preferences.bookReading?.playback ?? preferences.playbackChannelMode ?? 'text-only';
  const manual = kind => {
    const profile = resolveTextStructuredManualPlaybackProfile(preferences, kind);
    return { sequence: profile.playbackChannelMode, repeat: profile.repeatMode, count: profile.repeatCount };
  };
  const profiles = {
    document: { sequence: global, repeat: interaction.globalCustom ? 'custom' : preferences.repeatMode, count: interaction.globalCount },
    segment: manual('segment'), card: manual('card'), unit: interaction.unit, 'from-here': interaction.from
  };
  const profile = profiles[command.scope];
  if (!profile) return null;
  const oneShot = command.channel !== undefined || command.atomicOnly;
  const override = command.channel === 'text' ? 'text-only' : command.channel === 'meaning' ? 'meaning-only' : command.cardChannel ?? command.documentChannel;
  return {
    sequence: command.atomicOnly && sequences.has(command.playbackChannelMode) ? command.playbackChannelMode
      : sequences.has(override) ? override : preferences.bookReading ? global : (profile.sequence === 'inherit-global' ? global : profile.sequence),
    repeat: oneShot ? 'once' : profile.repeat || 'once', count: profile.count,
    order: !oneShot && command.scope === 'document' && preferences.playbackOrderMode === 'shuffle' ? 'shuffle' : 'sequential'
  };
};

export const resolveBookPlaybackIntent = ({ documentTree, preferences, interaction: settings, command, random }) => {
  const interaction = normalizeBookInteraction(settings);
  const { scope, atomicOnly = false } = command;
  if (!documentTree?.uid || (command.workspaceId != null && command.workspaceId !== documentTree.id)
    || (command.workspaceUid != null && command.workspaceUid !== documentTree.uid)
    || (command.channel !== undefined && (scope !== 'segment' || !['text', 'meaning'].includes(command.channel)))
    || (command.documentChannel != null && (scope !== 'document' || !['text-only', 'meaning-only'].includes(command.documentChannel)))
    || (atomicOnly && !['card', 'document'].includes(scope))) return null;
  const reading = preferences.bookReading && resolveBookReading(preferences.bookReading);
  if (!atomicOnly && reading && ((scope === 'segment' && !reading.sentence) || (scope === 'unit' && !reading.unit))) return null;
  const policy = resolvePolicy(command, preferences, interaction);
  if (!policy) return null;
  const target = {
    scope, boundary: scope === 'from-here' ? command.boundary ?? interaction.boundary : null,
    blockId: command.blockId ?? null, unitId: command.unitId ?? null, virtualUnit: command.virtualUnit === true,
    segmentId: command.startSegmentId ?? null, channel: command.channel ?? null, cardChannel: command.cardChannel ?? null,
    ...(command.documentChannel ? { documentChannel: command.documentChannel } : {})
  };
  const originalSegmentId = target.segmentId;
  if (scope === 'from-here' && originalSegmentId && reading && !reading.sentence) {
    const authored = resolveStructuredTextPlaybackList(documentTree);
    const item = authored.find(row => row.id === originalSegmentId);
    if (!item || (reading.level === 'card' && target.boundary === 'unit')) return null;
    target.segmentId = authored.find(row => row.blockId === item.blockId
      && (reading.level === 'card' || row.unitId === item.unitId))?.id ?? originalSegmentId;
  }
  const resolved = resolveStructuredTextPlaybackScopeList({
    documentTree, workspaceId: command.workspaceId, workspaceUid: command.workspaceUid, scope,
    boundary: target.boundary, startSegmentId: target.segmentId, blockId: target.blockId,
    unitId: target.unitId, virtualUnit: target.virtualUnit, allowEmpty: scope === 'document' || scope === 'card'
  });
  if (resolved.startIndex < 0 && !resolved.emptyScope) return null;
  const channels = resolveStructuredTextPlaybackChannelOrder(policy.sequence);
  const entries = [];
  const headings = (block, explicit = false) => bookHeadingBoundarySteps(documentTree, block, channels, { explicit })
    .forEach(heading => entries.push({ kind: 'heading', cardId: heading.blockId, channel: heading.channel, heading }));
  const requestedRepresentation = reading?.representation ?? (preferences.playbackRepresentationMode === 'full' ? 'full' : 'split');
  const skipStartCard = scope === 'from-here' ? resolved.playbackList[0]?.blockId : null;
  const byCard = new Map(documentTree.blocks.map(block => [block.id, []]));
  for (const item of resolved.playbackList) byCard.get(item.blockId)?.push(item);
  const authoredCards = documentTree.blocks.map(block => block.id);
  const cardOrder = scope === 'document'
    ? resolveStructuredTextPlaybackOrder({ list: authoredCards.map(id => ({ id, blockId: id })), orderMode: policy.order, random }).map(card => card.id)
    : scope === 'from-here' && target.boundary === 'document' ? authoredCards.slice(authoredCards.indexOf(skipStartCard))
      : scope === 'card' ? [target.blockId] : [...new Set(resolved.playbackList.map(item => item.blockId))];
  const ordered = cardOrder.flatMap(cardId => byCard.get(cardId) ?? []);
  const fullCounts = new Map(), unitCounts = new Map();
  for (const item of resolved.fullList) {
    fullCounts.set(item.blockId, (fullCounts.get(item.blockId) ?? 0) + 1);
    if (item.unitId) unitCounts.set(item.unitId, (unitCounts.get(item.unitId) ?? 0) + 1);
  }
  const split = (cardId, items, byChannel = false, fallback = false) => {
    const step = (item, { content, channel }) => entries.push({ kind: 'split', cardId, channel, item, content,
      ...(fallback ? { unitFallback: true, unitId: item.unitId } : {}) });
    if (byChannel) {
      for (const channel of channels) for (const item of items) {
        const content = String(item[channel] ?? '').trim();
        if (content) step(item, { channel, content });
      }
    } else {
      for (const item of items) for (const channelStep of resolveStructuredTextPlaybackChannelSteps(item, policy.sequence)) step(item, channelStep);
    }
  };
  const byUnit = items => {
    const groups = new Map();
    for (const item of items) {
      if (!groups.has(item.unitId)) groups.set(item.unitId, []);
      groups.get(item.unitId).push(item);
    }
    return groups.values();
  };
  if (scope === 'document') headings(null, atomicOnly);
  if (atomicOnly && scope === 'card') headings(documentTree.blocks.find(block => block.id === target.blockId), true);
  if (!atomicOnly) {
    for (const cardId of cardOrder) {
      const block = documentTree.blocks.find(row => row.id === cardId);
      const items = byCard.get(cardId);
      if (scope === 'document' || scope === 'card' || (scope === 'from-here' && cardId !== skipStartCard)) headings(block);
      const full = requestedRepresentation === 'full' && reading?.level !== 'unit' && items.length
        && ['document', 'card', 'from-here'].includes(scope)
        && items.length === fullCounts.get(cardId)
        && !(scope === 'from-here' && target.boundary === 'unit');
      if (full) {
        for (const channel of channels) {
          if (items.some(item => String(item[channel] ?? '').trim())) entries.push({ kind: 'full', cardId, channel, items, block });
        }
      } else if (requestedRepresentation === 'full' && (reading?.level === 'unit' || !reading && ['unit', 'from-here'].includes(scope)) && isBookBodyAudioCard(block)) {
        for (const selected of byUnit(items)) {
          const unitId = selected[0].unitId;
          const unit = block.units?.find(candidate => candidate.id === unitId && candidate.uid);
          if (!unit || selected.length !== unitCounts.get(unitId)) {
            split(cardId, selected, Boolean(reading), Boolean(reading));
            continue;
          }
          for (const channel of channels) {
            if (selected.some(item => String(item[channel] ?? '').trim())) {
              entries.push({ kind: 'full-unit', cardId, unitId, channel, items: selected, block, unit });
            }
          }
        }
      } else if (reading?.level === 'unit') {
        for (const group of byUnit(items)) split(cardId, group, true);
      } else split(cardId, items, reading?.level === 'card');
    }
  }
  if (!entries.length) return null;
  const repeatLimit = policy.repeat === 'loop' ? Infinity : policy.repeat === 'custom' ? policy.count : policy.repeat === 'twice' ? 2 : 1;
  return Object.freeze({
    entries: Object.freeze(entries.map(entry => Object.freeze(entry))),
    ordered: Object.freeze(ordered), cardOrder: Object.freeze(cardOrder),
    scope: atomicOnly ? 'heading' : scope, target: atomicOnly ? null : Object.freeze({ ...target, segmentId: originalSegmentId }), policy: Object.freeze(policy), repeatLimit,
    requestedRepresentation, playbackLevel: reading?.level, configuredPlayback: reading?.playback, timing: Object.freeze(normalizeBookTiming(preferences)), workspaceId: documentTree.id, workspaceUid: documentTree.uid
  });
};

export const bookStepIdentity = step => {
  if (step.kind === 'heading') return `heading:${step.heading.slot}:${step.cardId ?? ''}`;
  if (step.kind === 'full') return `full:${step.cardId}`;
  if (step.kind === 'full-unit') return `full-unit:${step.cardId}:${step.unitId}`;
  return `split:${step.item.id}`;
};

export const bookNavigationGroup = (step, level) => {
  if (level === 'card' && step.cardId) return 'card:' + step.cardId;
  if (step.kind === 'heading' || !level || level === 'sentence') return bookStepIdentity(step);
  return 'unit:' + step.cardId + ':' + (step.unitId ?? step.item?.unitId ?? '');
};

export const resolveBookStepDelay = (previous, next, timing, repeat = false, level = null) => {
  if (!previous || !next) return 0;
  if (repeat) return timing.repeatDelayMs;
  if (bookStepIdentity(previous) === bookStepIdentity(next)
    || level && previous.channel !== next.channel && bookNavigationGroup(previous, level) === bookNavigationGroup(next, level)) return timing.channelDelayMs;
  if (previous.kind === 'heading') return previous.heading.slot === 'mainTitle' ? timing.mainTitleDelayMs : timing.headingDelayMs;
  if (previous.cardId !== next.cardId) return timing.cardDelayMs;
  if (previous.unitFallback && (next.kind === 'full-unit' || next.unitFallback)
    && previous.unitId === next.unitId && previous.channel !== next.channel) return timing.channelDelayMs;
  if ((previous.unitId ?? previous.item?.unitId) !== (next.unitId ?? next.item?.unitId)) return timing.unitDelayMs;
  return timing.segmentDelayMs;
};

// Content revision deliberately ignores Collection position and byte-availability
// churn. Playback rechecks the live proof independently before each local start.
export const getBookContentStamp = (snapshot, workspaceId) => {
  const doc = snapshot?.documents.find(row => row.id === workspaceId);
  if (!doc) return null;
  const select = (store, fields) => (snapshot[store] ?? []).filter(row => row.documentId === workspaceId)
    .map(row => fields.map(field => row[field]));
  return JSON.stringify([
    doc.uid, doc.title, doc.textLanguage, doc.meaningLanguage, doc.metadata?.bookMainTitleV1, doc.metadata?.bookHeadingReadV1,
    select('blocks', ['id', 'uid', 'order', 'blockType', 'title']),
    snapshot.blocks.filter(row => row.documentId === workspaceId).map(row => row.metadata?.bookHeadingV1 ?? null),
    select('contentUnits', ['id', 'uid', 'blockId', 'order', 'speakerId', 'speaker']),
    select('segments', ['id', 'uid', 'blockId', 'unitId', 'order', 'text', 'meaning', 'joinAfter'])
  ]);
};
const playbackIssueMessages = {
  'policy-skip': 'The missing-audio policy skipped this selection.',
  'unpaired': 'The Package has no matching recording or paired Browser voice.',
  'ambiguous': 'More than one Browser voice matches the saved choice.',
  'voice-unavailable': 'The saved Browser voice is unavailable on this device.',
  'voice-inventory-timeout': 'The browser did not load its voice list in time.',
  'missing': 'No eligible audio source is available.',
  'other-profile': 'The stored recording belongs to a different profile.',
  'legacy-unverified': 'The stored recording has no verified byte proof.',
  'metadata-only': 'The recording reference has no stored audio bytes.',
  'corrupt': 'The recording could not be verified.',
  'reconciliation-required': 'An audio receipt needs reconciliation.',
  'busy': 'Another audio operation is still running.',
  'stale': 'The saved playback source has changed.',
  'media-error': 'The browser could not play the recording.',
  'speech-error': 'Browser speech could not play this selection.',
  'speech-timeout': 'Browser speech stopped responding.',
  'speech-unsupported': 'Browser speech is unavailable on this device.',
  'read-failed': 'The recording could not be read.'
};

export const presentBookPlaybackOutcome = outcome => {
  if (!outcome || outcome.status === 'completed') return null;
  if (outcome.status === 'continuing') return 'Skipping unavailable audio…';
  if (outcome.status === 'override-unavailable') return 'Temporary voice unavailable. Using the preset’s permitted audio.';
  if (outcome.status === 'rejected') return 'Playback could not start from this selection.';
  if (outcome.status === 'stale') return 'Playback stopped because the Book or its audio settings changed.';
  const channel = outcome.issue?.channel === 'text' ? 'EN' : outcome.issue?.channel === 'meaning' ? 'ID' : null;
  const reason = playbackIssueMessages[outcome.issue?.reason] ?? 'No eligible audio source is available.';
  if (!outcome.hasControlCenter) {
    const lead = outcome.status === 'partial' ? 'Some audio did not play.' : outcome.status === 'failed' ? 'Playback failed.' : 'No audio played.';
    return [lead, channel && `(${channel})`, reason].filter(Boolean).join(' ');
  }
  const lead = outcome.status === 'partial' ? (outcome.trailingSkips ? 'Playback ended. Unavailable audio at the end was skipped.' : 'Playback ended. Some audio did not play.')
    : outcome.status === 'failed' ? 'Playback failed.' : outcome.status === 'single-unavailable' ? 'Audio not available.' : 'No playable audio available.';
  const guidance = ['single-unavailable', 'zero-start', 'skipped'].includes(outcome.status)
    ? 'Download audio, configure a voice, or apply a temporary override when using a preset.' : '';
  return [lead, channel && `(${channel})`, outcome.issue?.reason !== 'missing' && reason, guidance].filter(Boolean).join(' ');
};
