import { buildTextStructuredAudioDownloadProfileMetadata, resolveTextStructuredEffectiveDownloadVoice } from './textStructuredAudioDownloadProfileDomain.js';
import { buildTextStructuredAudioRenderFingerprint } from './textStructuredAudioRenderFingerprintDomain.js';
import { buildTextStructuredVoiceOverrideMetadata, resolveTextStructuredConversationSyncedVoiceProfile } from './textStructuredVoiceAssignmentDomain.js';
import { buildTextStructuredSegmentSpeakerIdentityMetadata, buildTextStructuredSpeakerVoiceProfileV2Metadata, getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry, resolveTextStructuredConversationMasterSpeaker } from './textStructuredSpeakerIdentityDomain.js';
import { buildTextStructuredPlaybackRateProfileMetadata, resolveTextStructuredEffectivePlaybackRateProfile } from './textStructuredPlaybackRateProfileDomain.js';
import { buildTextStructuredLocalAudioProfileMetadata, getTextStructuredLocalAudioProfile } from './textStructuredLocalAudioProfileDomain.js';
import { getTextStructuredAudioSyncProfile } from './textStructuredAudioSyncProfileDomain.js';
import { normalizeTextStructuredSpeakerKey } from './textStructuredAudioIdentityDomain.js';
import { resolveTextStructuredEffectivePlaybackOrder, TEXT_STRUCTURED_AUDIO_PLAYBACK_ORDER_KEY } from './textStructuredAudioPlaybackOrderDomain.js';
import { buildTextStructuredFullArtifactIdentity, buildTextStructuredFullRepresentation } from './textStructuredSplitFullDomain.js';
import { TEXT_STRUCTURED_SPEAKER_VOICE_METADATA_KEY } from './textStructuredSpeakerVoiceProfileDomain.js';
import { isBookBodyAudioCard } from './bookQaAudioDomain.js';
import { BOOK_BODY_PROFILES, BOOK_BODY_CHANNELS, bookAudioLanguage, getBookCardScopeProfile, getBookWorkspaceScopeProfile, getBookScopedPriority } from './bookQaAudioOverrideDomain.js';
import { getBookRecordedProfileKey, resolveBookRecordedProfile } from './bookQaRecordedProfileDomain.js';
import { readBookOrdinaryRecorded } from './bookQaOrdinaryPlaybackDomain.js';
import { getBookPackageContext, resolveBookPackageSlot, resolveBookPackageLocalRate, readBookScopedLocalRate } from './bookQaAudioPackageDomain.js';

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
  const scoped = resolveBookPackageSlot(owner, block, segment, channel, representation, options);
  if (scoped) return { mode: scoped.mode, pin: null, priority: { source: scoped.origin, explicit: true, entries: scoped.local }, selected: scoped.local };
  if (options.ordinaryPlayback) {
    const ordinary = options.ordinaryPlayback;
    const pin = readBookOrdinaryRecorded(ordinary, owner, block, segment, channel, representation);
    const entries = pin ? [pin] : [];
    const source = `ordinary-${ordinary.arrangement}`;
    return { mode: ordinary.system === 'browser' ? 'tts-only' : 'custom-local',
      pin, priority: { source, explicit: true, entries }, selected: entries };
  }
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
  const scoped = resolveBookPackageSlot(document, block, target, channel, representation, options);
  return {
    browserVoice: resolveTextStructuredConversationSyncedVoiceProfile({ ...context, defaultVoiceName: options.browserVoiceName,
      representationMode: representation, ignoreSegmentOverride: representation === 'full' }),
    generationTarget: scoped ? { ...scoped.profile, source: scoped.origin, blocker: scoped.blocker }
      : { ...edgeProfile(owner, block, target, channel, preferences), source: resolveTextStructuredEffectiveDownloadVoice({ ...context, preferences }).source },
    listeningSpeed: scoped ? { rate: scoped.rate, source: scoped.origin }
      : resolveTextStructuredEffectivePlaybackRateProfile({ ...context, globalRate: options.globalRate, respectConversationSync: true }),
    recorded: resolveRecordedPreferences(owner, block, segment, channel, options, representation)
  };
};

export const getBookSplitPlaybackRequests = (document, block, segment, channel, options = {}) =>
  isBookBodyAudioCard(block) ? splitPlaybackRequests(projectBookBodyAudioDocument(document, block.blockType), block, segment, channel, options) : [];

const splitPlaybackRequests = (owner, block, segment, channel, options) =>
  orderedProfiles(owner, block, segment, channel, options, 'split').map(profile =>
    splitRequest(owner, block, segment, channel, profile, options.preferences ?? {})).filter(Boolean);

export const resolveBookOrdinaryListeningRate = (document, block, segment, channel, representation, options) => {
  const role = representation === 'heading' ? 'heading' : block?.blockType === 'paragraph' ? 'narrator' : 'speaker';
  const { ordinaryListening, globalRate } = options;
  const exact = readBookScopedLocalRate(ordinaryListening, block, segment, channel, role, getTextStructuredSegmentSpeakerId(segment), false);
  if (exact !== null) return exact;
  const listeningDefault = readBookScopedLocalRate(ordinaryListening, null, null, channel, 'global', null);
  if (representation === 'heading') return listeningDefault ?? globalRate;
  const effective = resolveTextStructuredEffectivePlaybackRateProfile({
    documentTree: projectBookBodyAudioDocument(document, block.blockType), block, segment, channel,
    globalRate, respectConversationSync: options.respectConversationSync ?? block.blockType === 'conversation'
  });
  return (effective.underlyingSource ?? effective.source) === 'global' && listeningDefault !== null ? listeningDefault : effective.rate;
};

export const resolveBookFullCardMediaRate = (document, block, channel, options) => {
  const context = getBookPackageContext(document, options);
  if (block.blockType !== 'conversation') return context ? resolveBookPackageSlot(document, block, null, channel, 'full', options).rate
    : options.ordinaryListening ? resolveBookOrdinaryListeningRate(document, block, null, channel, 'full', options) : null;
  const rates = new Set(block.segments.filter(segment => segment[channel]?.trim()).map(segment => context
    ? resolveBookPackageLocalRate(context.playback, block, segment, channel, 'speaker', getTextStructuredSegmentSpeakerId(segment))
    : resolveBookOrdinaryListeningRate(document, block, segment, channel, 'split', options)));
  return rates.size === 1 ? [...rates][0] : null;
};

const buildConversationFullRequest = (owner, block, channel, options, generation = false) => {
  const audible = block.segments.filter(segment => segment[channel]?.trim());
  if (!audible.length) return { entry: null, inputs: [], reason: 'no-content' };
  const inputs = [];
  for (const [index, segment] of audible.entries()) {
    const scoped = resolveBookPackageSlot(owner, block, segment, channel, 'split', options);
    if (scoped && !generation && scoped.mode === 'tts-only') return { entry: null, inputs: [], reason: 'source-disabled' };
    const target = options.generationInputs?.[index] ?? options.generationRender;
    const input = target
      ? splitRequest(owner, block, segment, channel, target, {})
      : scoped
      ? (scoped.exactProfile ? splitRequest(owner, block, segment, channel, scoped.exactProfile, {}) : null)
      : splitPlaybackRequests(owner, block, segment, channel, options)[0];
    if (!input) return { entry: null, inputs: [], reason: scoped?.blocker ?? 'no-compatible-playback-profile' };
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
  }, true);

export const getBookFullPlaybackRequests = (document, block, channel, options = {}) => {
  if (!isBookBodyAudioCard(block)) return [];
  if (block.blockType === 'conversation') return [getBookConversationFullRequest(document, block, channel, options)].filter(Boolean);
  const scoped = resolveBookPackageSlot(document, block, null, channel, 'full', options);
  const profiles = scoped
    // If speech precedes alternatives, defer the missing chain to authored Split.
    // Whole-card speech would discard sentence-specific voice authority.
    ? scoped.local.slice(0, scoped.versioned || scoped.policy[0] === 'alternative-local' ? undefined : 1)
      .filter(value => value.status === 'compatible').map(value => value.profile)
    : orderedProfiles(projectBookBodyAudioDocument(document, block.blockType), block, null, channel, options, 'full');
  return profiles.map(profile =>
    fullRequest(document, block, channel, profile, options.preferences ?? {})).filter(Boolean);
};

export const getBookBodyGenerationRequests = (document, block, channel, { segment = null, full = false, options, coverage = false }) => {
  if (!isBookBodyAudioCard(block)) return [];
  if (full && block.blockType === 'conversation') {
    return [planBookConversationFullGeneration(document, block, channel, options).entry].filter(Boolean);
  }
  const owner = projectBookBodyAudioDocument(document, block.blockType);
  const preferences = options.preferences ?? {};
  const target = (item, representation) => {
    if (options.generationRender) return options.generationRender;
    const scoped = resolveBookPackageSlot(owner, block, item, channel, representation, options);
    return scoped ? (coverage ? scoped.exactProfile : scoped.generationProfile) : edgeProfile(owner, block, item, channel, preferences);
  };
  if (full) {
    const profile = target(null, 'full');
    const request = profile && fullRequest(owner, block, channel, profile, preferences);
    return request ? [request] : [];
  }
  return (segment ? [segment] : block.segments).map(item => {
    const profile = target(item, 'split');
    return profile && splitRequest(owner, block, item, channel, profile, preferences);
  }).filter(Boolean);
};

export const captureBookBodyPackageProfiles = (document, optionsByChannel, approvedMapping = () => undefined) => {
  const narrator = {}, exceptions = [];
  const owners = Object.fromEntries(['paragraph', 'conversation'].map(kind => [kind, projectBookBodyAudioDocument(document, kind)]));
  const assignment = (block, segment, channel, representation) => {
    const preferences = optionsByChannel[channel]?.preferences ?? {};
    const owner = owners[block.blockType];
    const target = resolveTextStructuredEffectiveDownloadVoice({ documentTree: owner, block, segment, channel, preferences });
    const profile = resolveBookRecordedProfile({ engine: 'edge', voiceId: target.voiceId,
      rate: preferences.edgeRate ?? 0, pitch: preferences.edgePitch ?? 0 },
      bookAudioLanguage(document, channel), representation, preferences).profile;
    const browser = approvedMapping({ block, segment, channel, representation, profile });
    if (target.presetMode === 'follow-player' && (!target.matchedPlaybackVoice
      || browser?.method !== 'confirmed' || browser.providerVoiceId !== profile.voiceId || browser.identity?.name !== target.playbackVoiceName)) {
      throw Object.assign(new Error('Confirm the concrete Browser-to-Edge pairing or choose an explicit Edge recording target.'),
        { code: 'UNCONFIRMED_PACKAGE_VOICE' });
    }
    return browser ? { profile, browser } : { profile };
  };
  const differs = (value, parent) => getBookRecordedProfileKey(value.profile) !== getBookRecordedProfileKey(parent?.profile)
    || JSON.stringify(value.browser ?? null) !== JSON.stringify(parent?.browser ?? null);
  for (const channel of BOOK_BODY_CHANNELS) if (document.documentType !== 'conversation') {
    narrator[channel] = Object.fromEntries(['split', 'full'].map(slot => [slot, assignment({ blockType: 'paragraph' }, null, channel, slot)]));
  }
  const speakers = getTextStructuredSpeakerRegistry(document).map(speaker => {
    const segment = { speaker: speaker.label, metadata: buildTextStructuredSegmentSpeakerIdentityMetadata({}, speaker.id) };
    const channels = Object.fromEntries(BOOK_BODY_CHANNELS.map(channel =>
      [channel, { split: assignment({ blockType: 'conversation' }, segment, channel, 'split') }]));
    return { speakerId: speaker.id, channels };
  });
  for (const block of document.blocks.filter(isBookBodyAudioCard)) {
    const card = { cardId: block.id, cardUid: block.uid };
    for (const channel of BOOK_BODY_CHANNELS) {
      let cardSplit;
      const bySpeaker = new Map();
      if (block.blockType === 'paragraph') for (const representation of ['split', 'full']) {
        const value = assignment(block, null, channel, representation);
        if (representation === 'split') cardSplit = value;
        if (differs(value, narrator[channel][representation])) exceptions.push({ ...card, channel, representation, assignment: value });
      }
      for (const segment of block.segments) {
        const unit = block.units?.find(value => value.id === segment.unitId);
        const speakerId = getTextStructuredSegmentSpeakerId(segment);
        const speaker = speakers.find(value => value.speakerId === speakerId);
        if (block.blockType === 'conversation' && speaker && !bySpeaker.has(speakerId)) {
          const target = { speaker: segment.speaker, metadata: buildTextStructuredSegmentSpeakerIdentityMetadata({}, speakerId) };
          const value = assignment(block, target, channel, 'split');
          bySpeaker.set(speakerId, value);
          if (differs(value, speaker.channels[channel].split)) {
            exceptions.push({ ...card, speakerId, channel, representation: 'split', assignment: value });
          }
        }
        const inherited = cardSplit ?? bySpeaker.get(speakerId);
        if (!unit || !inherited || !segment[channel]?.trim()) continue;
        const value = assignment(block, segment, channel, 'split');
        if (differs(value, inherited)) exceptions.push({ ...card, unitId: unit.id, unitUid: unit.uid, segmentId: segment.id,
          segmentUid: segment.uid, channel, representation: 'split', assignment: value });
      }
    }
  }
  return { narrator, speakers, exceptions };
};
