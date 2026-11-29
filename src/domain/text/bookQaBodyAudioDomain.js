import { buildTextStructuredAudioDownloadProfileMetadata, resolveTextStructuredEffectiveDownloadVoice } from './textStructuredAudioDownloadProfileDomain.js';
import { buildTextStructuredAudioRenderFingerprint } from './textStructuredAudioRenderFingerprintDomain.js';
import { buildTextStructuredVoiceOverrideMetadata, resolveTextStructuredConversationSyncedVoiceProfile } from './textStructuredVoiceAssignmentDomain.js';
import { buildTextStructuredSpeakerVoiceProfileV2Metadata, getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry, resolveTextStructuredConversationMasterSpeaker } from './textStructuredSpeakerIdentityDomain.js';
import { buildTextStructuredPlaybackRateProfileMetadata, resolveTextStructuredEffectivePlaybackRate, resolveTextStructuredEffectivePlaybackRateProfile } from './textStructuredPlaybackRateProfileDomain.js';
import { buildTextStructuredLocalAudioProfileMetadata, getTextStructuredLocalAudioProfile } from './textStructuredLocalAudioProfileDomain.js';
import { getTextStructuredAudioSyncProfile } from './textStructuredAudioSyncProfileDomain.js';
import { normalizeTextStructuredSpeakerKey } from './textStructuredAudioIdentityDomain.js';
import { resolveTextStructuredEffectivePlaybackOrder, TEXT_STRUCTURED_AUDIO_PLAYBACK_ORDER_KEY } from './textStructuredAudioPlaybackOrderDomain.js';
import { buildTextStructuredFullArtifactIdentity, buildTextStructuredFullRepresentation } from './textStructuredSplitFullDomain.js';
import { TEXT_STRUCTURED_SPEAKER_VOICE_METADATA_KEY } from './textStructuredSpeakerVoiceProfileDomain.js';
import { isBookBodyAudioCard } from './bookQaAudioDomain.js';
import { BOOK_BODY_PROFILES, BOOK_BODY_CHANNELS, bookAudioLanguage, getBookCardScopeProfile, getBookWorkspaceScopeProfile, getBookScopedPriority } from './bookQaAudioOverrideDomain.js';
import { resolveBookRecordedProfile } from './bookQaRecordedProfileDomain.js';

export { BOOK_BODY_PROFILES, BOOK_BODY_CHANNELS, updateBookBodyProfileMetadata } from './bookQaAudioOverrideDomain.js';
const own = (value, key) => Object.hasOwn(value ?? {}, key);

// Layer Book profiles over accepted native resolvers without altering legacy metadata.
export const projectBookBodyAudioDocument = (document, kind) => {
  const profiles = document?.metadata?.[BOOK_BODY_PROFILES];
  if (!profiles) return document;
  let metadata = document.metadata;
  const scopes = kind === 'paragraph' ? [[null, profiles.paragraph]] :
    getTextStructuredSpeakerRegistry(document).map(speaker => [speaker, profiles.speakers?.[speaker.id]]);
  for (const [speaker, channels] of scopes) {
    for (const channel of BOOK_BODY_CHANNELS) {
      const profile = channels?.[channel];
      if (!profile) continue;
      const scope = speaker ? { speakerId: speaker.id } : {};
      // Clear the corresponding legacy label alias when a typed Speaker setting has been saved.
      const clearLegacy = builder => {
        if (speaker) metadata = builder({ metadata, channel, speaker: speaker.label, voiceId: null, voiceName: null, rate: null });
      };
      if (own(profile, 'browserVoice')) {
        if (speaker) {
          metadata = buildTextStructuredSpeakerVoiceProfileV2Metadata({ metadata, speakerId: speaker.id, channel, voiceName: profile.browserVoice });
          const key = TEXT_STRUCTURED_SPEAKER_VOICE_METADATA_KEY;
          const byChannel = metadata[key]?.[channel];
          if (byChannel) {
            const normalized = speaker.label.trim().toLowerCase().replace(/\s+/g, ' ');
            const { [normalized]: _old, ...rest } = byChannel;
            metadata = { ...metadata, [key]: { ...metadata[key], [channel]: rest } };
          }
        } else metadata = buildTextStructuredVoiceOverrideMetadata({ metadata, channel, voiceName: profile.browserVoice });
      }
      if (own(profile, 'edgeVoice')) {
        clearLegacy(buildTextStructuredAudioDownloadProfileMetadata);
        metadata = buildTextStructuredAudioDownloadProfileMetadata({ metadata, channel, ...scope, voiceId: profile.edgeVoice });
      }
      if (own(profile, 'localVoice')) {
        clearLegacy(buildTextStructuredLocalAudioProfileMetadata);
        metadata = buildTextStructuredLocalAudioProfileMetadata({ metadata, channel, ...scope, voiceId: profile.localVoice });
      }
      if (own(profile, 'playbackRate')) {
        clearLegacy(buildTextStructuredPlaybackRateProfileMetadata);
        metadata = buildTextStructuredPlaybackRateProfileMetadata({ metadata, channel, ...scope, rate: profile.playbackRate });
      }
    }
  }
  return { ...document, metadata };
};

const targetFor = (document, block, segment) => ({
  documentId: document.id, documentUid: document.uid, cardId: block.id, cardUid: block.uid,
  ...(segment ? { segmentId: segment.id, segmentUid: segment.uid } : {})
});
const edgeProfile = (document, block, segment, channel, preferences) => ({
  engine: 'edge',
  voiceId: resolveTextStructuredEffectiveDownloadVoice({ documentTree: document, block, segment, channel, preferences }).voiceId,
  rate: preferences.edgeRate ?? 0, pitch: preferences.edgePitch ?? 0
});
const splitRequest = (document, block, segment, channel, profile, preferences) => {
  if (!segment?.[channel]?.trim() || profile.engine !== 'edge' || !profile.voiceId) return null;
  const render = buildTextStructuredAudioRenderFingerprint({ ...profile, channel, content: segment[channel], language: bookAudioLanguage(document, channel),
    rate: profile.rate ?? preferences.edgeRate, pitch: profile.pitch ?? preferences.edgePitch });
  return { kind: 'split', target: targetFor(document, block, segment), fingerprint: render.renderFingerprint, descriptor: render.descriptor };
};
const fullRequest = (document, block, channel, profile, preferences) => {
  if (!profile.voiceId || profile.engine !== 'edge' || !buildTextStructuredFullRepresentation({ block, channel }).content) return null;
  const render = buildTextStructuredFullArtifactIdentity({ ...profile, block, channel, language: bookAudioLanguage(document, channel),
    rate: profile.rate ?? preferences.edgeRate, pitch: profile.pitch ?? preferences.edgePitch });
  return { kind: 'full', target: targetFor(document, block), fingerprint: render.fullArtifactFingerprint, descriptor: render.descriptor };
};
const pinAt = (scope, voiceId, source, legacyOnly = false) => {
  if (!legacyOnly && own(scope, 'localProfile') && scope.localProfile !== null) return { candidate: scope.localProfile, source, exact: true };
  return voiceId ? { candidate: { voiceId }, source, exact: false } : null;
};
const findBookPin = (document, block, segment, channel, globalPin) => {
  const card = getTextStructuredLocalAudioProfile(block);
  const workspace = getTextStructuredLocalAudioProfile(document);
  const kind = block.blockType;
  const bySpeaker = (target, native, read, source, legacyOnly) => {
    const id = getTextStructuredSegmentSpeakerId(target);
    const label = normalizeTextStructuredSpeakerKey(target?.speaker);
    if (!id && !label) return null;
    return pinAt(id ? read(id) : null, (id && native.speakerIds[channel][id]) || (label && native.speakers[channel][label]), source, legacyOnly);
  };
  const cardSpeaker = (target, legacyOnly) => bySpeaker(target, card, id => getBookCardScopeProfile(block, channel, id), 'card-speaker-pin', legacyOnly);
  const workspaceSpeaker = (target, legacyOnly) => bySpeaker(target, workspace, id => getBookWorkspaceScopeProfile(document, kind, channel, id), 'workspace-speaker-pin', legacyOnly);
  const cardPin = legacyOnly => pinAt(getBookCardScopeProfile(block, channel), card.channels[channel], 'card-pin', legacyOnly);
  const workspacePin = legacyOnly => pinAt(kind === 'paragraph' ? getBookWorkspaceScopeProfile(document, kind, channel) : null, workspace.channels[channel],
    kind === 'paragraph' ? 'workspace-narrator-pin' : 'document-pin-legacy', legacyOnly);
  const direct = cardSpeaker(segment) ?? cardPin() ?? workspaceSpeaker(segment) ?? workspacePin();
  if (direct?.exact) return direct;
  const master = getTextStructuredAudioSyncProfile(document).voice[channel]
    ? resolveTextStructuredConversationMasterSpeaker({ documentTree: document, block }) : null;
  if (master) {
    // Native voice sync includes legacy voice-only local pins. Exact recorded pins
    // remain independently authored and never become Speaker 1's recording profile.
    const pin = cardSpeaker(master.segment, true) ?? workspaceSpeaker(master.segment, true) ?? cardPin(true) ?? workspacePin(true);
    if (pin) return { ...pin, underlyingSource: pin.source, source: 'sync-speaker-1-pin' };
  } else if (direct) return direct;
  return globalPin !== undefined && globalPin !== null ? { candidate: globalPin, source: 'global-pin', exact: true } : null;
};

const resolveRecordedPreferences = (owner, block, segment, channel, options, representation) => {
  const { preferences = {}, audioSourceMode = 'local-first', globalPlaybackOrder, globalRecordedPins } = options;
  const language = bookAudioLanguage(owner, channel);
  const target = representation === 'full' && block.blockType === 'paragraph' ? null : segment;
  const resolve = (candidate, exact = false) => resolveBookRecordedProfile(candidate, language, representation, preferences, { exact });
  const pin = findBookPin(owner, block, target, channel, globalRecordedPins?.[channel]);
  const speakerId = getTextStructuredSegmentSpeakerId(target);
  const scopedOrders = [
    [speakerId ? getBookCardScopeProfile(block, channel, speakerId) : null, 'card-speaker-order'],
    [getBookCardScopeProfile(block, channel), 'card-order'],
    [null, 'card-order', block?.metadata?.[TEXT_STRUCTURED_AUDIO_PLAYBACK_ORDER_KEY]?.channels?.[channel]],
    [getBookWorkspaceScopeProfile(owner, block.blockType, channel, speakerId),
      block.blockType === 'paragraph' ? 'workspace-narrator-order' : 'workspace-speaker-order']
  ];
  const chosen = scopedOrders.map(([scope, source, legacy]) => ({ profiles: getBookScopedPriority(scope) ?? legacy, source }))
    .find(item => Array.isArray(item.profiles) && item.profiles.length);
  const fallback = edgeProfile(owner, block, target, channel, preferences);
  const suppressLegacyOrder = block.blockType === 'paragraph'
    && getBookScopedPriority(getBookWorkspaceScopeProfile(owner, 'paragraph', channel)) === null;
  const order = chosen ? { ...chosen, explicit: true } : resolveTextStructuredEffectivePlaybackOrder({
    documentTree: suppressLegacyOrder ? null : owner, channel, globalProfiles: globalPlaybackOrder?.channels?.[channel], fallbackProfiles: [fallback]
  });
  const playbackPin = pin ? { ...resolve(pin.candidate, pin.exact), source: pin.source, underlyingSource: pin.underlyingSource, exact: pin.exact } : null;
  const priority = { source: order.source, explicit: order.explicit, entries: Array.from(order.profiles, profile => resolve(profile)) };
  const selected = audioSourceMode === 'tts-only' ? []
    : audioSourceMode === 'custom-local' ? (playbackPin ? [playbackPin] : []) : priority.entries;
  return { mode: audioSourceMode, pin: playbackPin, priority, selected };
};

export const resolveBookBodyRecordedPreferences = (document, block, segment, channel, options = {}, representation = 'split') =>
  resolveRecordedPreferences(projectBookBodyAudioDocument(document, block.blockType), block, segment, channel, options, representation);

const orderedProfiles = (owner, block, segment, channel, options, representation) =>
  resolveRecordedPreferences(owner, block, segment, channel, options, representation).selected
    .filter(entry => entry.status === 'compatible').map(entry => entry.profile);

export const resolveBookBodyEffectiveAudio = (document, block, segment, channel, options = {}, representation = 'split') => {
  const owner = projectBookBodyAudioDocument(document, block.blockType);
  const preferences = options.preferences ?? {};
  const target = representation === 'full' && block.blockType === 'paragraph' ? null : segment;
  const context = { documentTree: owner, block, segment: target, channel };
  return {
    browserVoice: resolveTextStructuredConversationSyncedVoiceProfile({ ...context, defaultVoiceName: options.browserVoiceName,
      representationMode: representation, ignoreSegmentOverride: representation === 'full' }),
    generationTarget: { ...edgeProfile(owner, block, target, channel, preferences),
      source: resolveTextStructuredEffectiveDownloadVoice({ ...context, preferences }).source },
    listeningSpeed: resolveTextStructuredEffectivePlaybackRateProfile({ ...context, globalRate: options.globalRate, respectConversationSync: true }),
    recorded: resolveRecordedPreferences(owner, block, segment, channel, options, representation)
  };
};

export const getBookSplitPlaybackRequests = (document, block, segment, channel, options = {}) =>
  isBookBodyAudioCard(block) ? splitPlaybackRequests(projectBookBodyAudioDocument(document, block.blockType), block, segment, channel, options) : [];

const splitPlaybackRequests = (owner, block, segment, channel, options) =>
  orderedProfiles(owner, block, segment, channel, options, 'split').map(profile =>
    splitRequest(owner, block, segment, channel, profile, options.preferences ?? {})).filter(Boolean);

const buildConversationFullRequest = (owner, block, channel, options) => {
  const audible = block.segments.filter(segment => segment[channel]?.trim());
  if (!audible.length) return { entry: null, inputs: [], reason: 'no-content' };
  const inputs = [];
  for (const segment of audible) {
    const input = splitPlaybackRequests(owner, block, segment, channel, options)[0];
    const playbackRate = resolveTextStructuredEffectivePlaybackRate({
      documentTree: owner, block, segment, channel, globalRate: options.globalRate, respectConversationSync: true
    });
    if (playbackRate !== 1 || !input) return { entry: null, inputs: [], reason: playbackRate !== 1 ? 'unsupported-composition-rate' : 'no-compatible-playback-profile' };
    inputs.push(input);
  }
  const composition = inputs.map(input => ({ renderFingerprint: input.fingerprint, playbackRate: 1 }));
  const render = buildTextStructuredFullArtifactIdentity({ block, channel, composition });
  return { inputs, entry: { kind: 'full', target: targetFor(owner, block), fingerprint: render.fullArtifactFingerprint, descriptor: render.descriptor } };
};

export const getBookConversationFullRequest = (document, block, channel, options = {}) =>
  buildConversationFullRequest(projectBookBodyAudioDocument(document, block.blockType), block, channel, options).entry;

export const planBookConversationFullGeneration = (document, block, channel, options) =>
  buildConversationFullRequest(projectBookBodyAudioDocument(document, block.blockType), block, channel, {
    ...options, audioSourceMode: options.audioSourceMode === 'tts-only' ? 'local-first' : options.audioSourceMode
  });

export const getBookFullPlaybackRequests = (document, block, channel, options = {}) => {
  if (!isBookBodyAudioCard(block)) return [];
  if (block.blockType === 'conversation') return [getBookConversationFullRequest(document, block, channel, options)].filter(Boolean);
  return orderedProfiles(projectBookBodyAudioDocument(document, block.blockType), block, null, channel, options, 'full').map(profile =>
    fullRequest(document, block, channel, profile, options.preferences ?? {})).filter(Boolean);
};

export const getBookBodyGenerationRequests = (document, block, channel, { segment = null, full = false, options }) => {
  if (!isBookBodyAudioCard(block)) return [];
  if (full && block.blockType === 'conversation') {
    return [planBookConversationFullGeneration(document, block, channel, options).entry].filter(Boolean);
  }
  const owner = projectBookBodyAudioDocument(document, block.blockType);
  if (full) {
    const request = fullRequest(owner, block, channel, edgeProfile(owner, block, null, channel, options.preferences), options.preferences);
    return request ? [request] : [];
  }
  return (segment ? [segment] : block.segments).map(item =>
    splitRequest(owner, block, item, channel, edgeProfile(owner, block, item, channel, options.preferences), options.preferences)).filter(Boolean);
};
