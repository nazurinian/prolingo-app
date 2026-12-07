import { useEffect, useState } from 'react';
import { canonicalJsonStringify } from '../../../domain/text/textCanonicalFingerprintDomain.js';
import {
  BOOK_BODY_CHANNELS,
  BOOK_BODY_PROFILES,
  bookAudioLanguage,
  getBookCardScopeProfile,
  getBookWorkspaceScopeProfile,
  getBookScopedPriority,
  isBookCardOwnAudioDirty,
  isBookSegmentAudioDirty,
  isBookWorkspaceAudioDirty
} from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { resolveBookBodyEffectiveAudio } from '../../../domain/text/bookQaBodyAudioDomain.js';
import { getBookRecordedProfileKey, resolveBookRecordedProfile } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import { isEdgeVoiceUnavailable } from '../../../constants/voiceConstants.js';
import {
  buildTextStructuredSegmentSpeakerIdentityMetadata,
  getTextStructuredSpeakerRegistry,
  getTextStructuredSpeakerVoiceProfileV2
} from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { getTextStructuredAudioSyncProfile } from '../../../domain/text/textStructuredAudioSyncProfileDomain.js';
import { getTextStructuredPlaybackRateProfile } from '../../../domain/text/textStructuredPlaybackRateProfileDomain.js';
import { getTextStructuredLocalAudioProfile } from '../../../domain/text/textStructuredLocalAudioProfileDomain.js';
import { getTextStructuredVoiceOverrideProfile } from '../../../domain/text/textStructuredVoiceAssignmentDomain.js';
import { getTextStructuredAudioDownloadProfile } from '../../../domain/text/textStructuredAudioDownloadProfileDomain.js';
import { getTextStructuredAudioPlaybackOrder } from '../../../domain/text/textStructuredAudioPlaybackOrderDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../../../domain/text/textStructuredAudioRuntimeDomain.js';
import { TEXT_STRUCTURED_AUDIO_SOURCE_MODES } from '../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import {
  TEXT_AUDIO_CODEC_PROFILE,
  TEXT_AUDIO_RENDERER_PROFILE_VERSION,
  TEXT_AUDIO_RENDER_FINGERPRINT_VERSION
} from '../../../domain/text/textStructuredAudioRenderFingerprintDomain.js';

export const BOOK_QA_SOURCE_OPTIONS = Object.freeze([
  { value: TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST, label: 'Local First', shortLabel: 'Local First' },
  { value: TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL, label: 'Custom Local', shortLabel: 'Custom Local' },
  { value: TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY, label: 'Browser TTS Only', shortLabel: 'TTS Only' }
]);

export const formatBookChannelLabel = channel => (channel === 'meaning' ? 'ID' : 'EN');

export const formatBookChannelFullLabel = channel => (channel === 'meaning' ? 'Indonesian (ID)' : 'English (EN)');

export const formatBookSourceLabel = mode => (
  BOOK_QA_SOURCE_OPTIONS.find(option => option.value === mode)?.label || 'Local First'
);

export const formatBookSpeed = rate => {
  const num = Number(rate);
  if (!Number.isFinite(num)) return '1.0×';
  return `${num.toFixed(1)}×`;
};

export const formatSignedPercent = value => {
  const num = Number(value) || 0;
  return num > 0 ? `+${num}%` : `${num}%`;
};

export const formatSignedHz = value => {
  const num = Number(value) || 0;
  return num > 0 ? `+${num} Hz` : `${num} Hz`;
};

export const formatEdgeVoiceFriendlyName = (voiceId, edgeVoices = []) => {
  const trimmed = String(voiceId || '').trim();
  if (!trimmed) return 'Not set';
  const match = (edgeVoices || []).find(voice => voice?.id === trimmed || voice?.ShortName === trimmed);
  if (match?.name) {
    const locale = match.locale ? ` (${match.locale})` : '';
    return `${match.name}${locale}`;
  }
  const parts = trimmed.split('-');
  if (parts.length >= 3) {
    const rawName = parts.slice(2).join('-').replace(/Neural$/i, '');
    return `${rawName} (${parts[0]}-${parts[1]})`;
  }
  return trimmed;
};

export const formatRecordedProfileSummary = (profile, edgeVoices = []) => {
  if (!profile) return 'None';
  const voice = formatEdgeVoiceFriendlyName(profile.voiceId, edgeVoices);
  const rate = Number(profile.rate) || 0;
  const pitch = Number(profile.pitch) || 0;
  const renderNote = rate === 0 && pitch === 0
    ? 'Default render'
    : `${formatSignedPercent(rate)} / ${formatSignedHz(pitch)}`;
  const technicalDiffs = [];
  if (profile.rendererVersion && profile.rendererVersion !== TEXT_AUDIO_RENDERER_PROFILE_VERSION) {
    technicalDiffs.push(profile.rendererVersion);
  }
  if (profile.codecProfile && profile.codecProfile !== TEXT_AUDIO_CODEC_PROFILE) {
    technicalDiffs.push(profile.codecProfile);
  }
  if (profile.schemaVersion && profile.schemaVersion !== TEXT_AUDIO_RENDER_FINGERPRINT_VERSION && profile.derivationVersion == null) {
    technicalDiffs.push(`v${profile.schemaVersion}`);
  }
  if (profile.derivationVersion) {
    technicalDiffs.push(profile.derivationVersion);
  }
  return [voice, renderNote, ...technicalDiffs].join(' · ');
};

export const formatRecordedProfileTechnicalTuple = profile => {
  if (!profile) return '';
  return [
    `engine: ${profile.engine}`,
    `voiceId: ${profile.voiceId}`,
    `lang: ${profile.language}`,
    `rate: ${formatSignedPercent(profile.rate)}`,
    `pitch: ${formatSignedHz(profile.pitch)}`,
    `renderer: ${profile.rendererVersion}`,
    `codec: ${profile.codecProfile}`,
    `schema: v${profile.schemaVersion}`,
    `derivation: ${profile.derivationVersion ?? 'split'}`
  ].join(' · ');
};

export const formatOriginLabel = source => {
  const map = {
    global: 'Global default',
    'global-pin': 'Global pin',
    'global-order': 'Global priority',
    default: 'Default',
    fallback: 'Follows recording voice',
    'workspace-narrator-pin': 'Narrator pin',
    'workspace-narrator-order': 'Narrator priority',
    'workspace-speaker-pin': 'Speaker pin',
    'workspace-speaker-order': 'Speaker priority',
    'card-pin': 'Card pin',
    'card-order': 'Card priority',
    'card-speaker-pin': 'Card speaker pin',
    'card-speaker-order': 'Card speaker priority',
    'sync-speaker-1-pin': 'Synced from Speaker 1',
    'conversation-sync-speaker-1': 'Synced from Speaker 1',
    'document-pin-legacy': 'Workspace legacy pin',
    'document-override': 'Workspace override',
    'speaker-override': 'Speaker override',
    'card-override': 'Card override',
    'segment-override': 'Sentence override',
    'document-download-profile': 'Workspace recording voice',
    'speaker-download-profile': 'Speaker recording voice',
    'card-download-profile': 'Card recording voice',
    'segment-download-profile': 'Sentence recording voice'
  };
  return map[source] || (source ? String(source).replace(/-/g, ' ') : 'Inherited');
};

export const formatBookQaError = error => {
  if (!error) return null;
  const code = error?.code || '';
  const message = error?.message || String(error);
  if (code === 'STALE_RESULT') {
    return { code, reloadRequired: true, message: 'Library changed in another update. Refresh before saving again.' };
  }
  if (code === 'REFRESH_REQUIRED') {
    return { code, reloadRequired: true, message: 'Refresh the isolated Book QA library to reconcile authoritative state.' };
  }
  if (code === 'AUDIO_BUSY') {
    return { code, reloadRequired: false, message: 'Another audio operation is in progress. Wait for it to finish and try again.' };
  }
  if (code === 'AUDIO_CANCELLED') {
    return { code, reloadRequired: false, message: 'Audio operation was cancelled. Any already-committed recordings were preserved.' };
  }
  if (code === 'AUDIO_PLAN_STALE') {
    return { code, reloadRequired: false, stalePlan: true, message: 'Library state or audio coverage changed after this preview was created. Preview again before generating.' };
  }
  if (code === 'AUDIO_PREREQUISITE_UNAVAILABLE') {
    return { code, reloadRequired: false, message: 'Required Split sentence recordings were unavailable for Full composition. Preview again to inspect missing prerequisites.' };
  }
  if (code === 'AUDIO_LOCK_UNAVAILABLE') {
    return { code, reloadRequired: false, message: 'Audio storage lock is currently held by another tab or operation. Wait a moment and try again.' };
  }
  if (code === 'INVALID_AUDIO_PLAN' || code === 'INVALID_AUDIO_SCOPE') {
    return { code, reloadRequired: false, message: message || 'This audio preview or scope is no longer valid. Preview again.' };
  }
  if (code === 'OUT_OF_SCOPE') {
    return { code, reloadRequired: true, message: 'Target Workspace or Speaker changed. Refresh or reselect before retrying.' };
  }
  if (code === 'AUDIO_CONNECTION_CLOSED' || /closed|disposed/i.test(code) || /closed|disposed/i.test(message)) {
    return { code: code || 'SESSION_CLOSED', reloadRequired: true, message: 'Session is no longer active. Reconnect or refresh.' };
  }
  return { code, reloadRequired: Boolean(error?.reloadRequired), message };
};

/**
 * Summarizes verified Split readiness strictly for the active Workspace using the
 * single authoritative useBookQaBodyCoverage projection (never scans inactive Workspaces).
 */
export const summarizeActiveWorkspaceSplitCoverage = (documentTree, coverageMap) => {
  if (!documentTree) return { total: 0, ready: 0, verifying: 0, missing: 0, attention: 0, hasEntries: false };
  const blocks = Array.isArray(documentTree.blocks) ? documentTree.blocks : [];
  let total = 0;
  let ready = 0;
  let verifying = 0;
  let missing = 0;
  let attention = 0;
  for (const block of blocks) {
    if (!['paragraph', 'conversation'].includes(block?.blockType)) continue;
    for (const segment of block.segments || []) {
      for (const channel of BOOK_BODY_CHANNELS) {
        if (!String(segment?.[channel] || '').trim()) continue;
        total += 1;
        const key = buildTextStructuredRuntimeAudioKey(segment.id, channel);
        const status = coverageMap?.[key]?.status || 'missing';
        if (status === 'ready') ready += 1;
        else if (status === 'verifying') verifying += 1;
        else if (status === 'missing') missing += 1;
        else attention += 1;
      }
    }
  }
  return { total, ready, verifying, missing, attention, hasEntries: total > 0 };
};

export const countWorkspaceAuthoredItems = (documentId, snapshot) => {
  if (!documentId || !snapshot) return { cards: 0, sentences: 0 };
  const cards = (snapshot.blocks || []).filter(block => block.documentId === documentId).length;
  const sentences = (snapshot.segments || []).filter(segment => segment.documentId === documentId).length;
  return { cards, sentences };
};

const own = (object, key) => Object.hasOwn(object ?? {}, key);

/**
 * Inspects explicit Workspace Narrator, Speaker, Speaker Sync, and Card overrides on
 * the active Workspace so Quick Audio presents truthful scope and override disclosures.
 */
export const collectActiveWorkspaceAudioOverrides = (documentTree, { globalTextRate = 1, globalMeaningRate = 1, globalPins = null } = {}) => {
  const speedOverrides = [];
  const pinScopes = [];
  if (!documentTree) return { speedOverrides, pinScopes, hasAnySpeedOverride: false, hasAnyActivePin: false };

  const rateProfile = getTextStructuredPlaybackRateProfile(documentTree);
  const localProfile = getTextStructuredLocalAudioProfile(documentTree);
  const syncProfile = getTextStructuredAudioSyncProfile(documentTree);
  const speakers = getTextStructuredSpeakerRegistry(documentTree);
  const canHaveNarrator = ['paragraph', 'mixed'].includes(documentTree.documentType);
  const canHaveSpeakers = ['conversation', 'mixed'].includes(documentTree.documentType);

  if (globalPins?.text) pinScopes.push('Global EN');
  if (globalPins?.meaning) pinScopes.push('Global ID');

  if (canHaveNarrator) {
    for (const channel of BOOK_BODY_CHANNELS) {
      const scoped = getBookWorkspaceScopeProfile(documentTree, 'paragraph', channel);
      const explicitRate = own(scoped, 'playbackRate')
        ? scoped.playbackRate
        : rateProfile.channels?.[channel] ?? null;
      if (explicitRate != null) {
        speedOverrides.push({
          scope: 'narrator',
          label: `Narrator ${formatBookChannelLabel(channel)}`,
          rate: explicitRate,
          matchesGlobal: explicitRate === (channel === 'meaning' ? globalMeaningRate : globalTextRate)
        });
      }
      if ((own(scoped, 'localProfile') && scoped.localProfile != null) || (own(scoped, 'localVoice') ? scoped.localVoice : localProfile.channels?.[channel])) {
        pinScopes.push(`Narrator ${formatBookChannelLabel(channel)}`);
      }
    }
  }

  if (canHaveSpeakers) {
    for (const speaker of speakers) {
      for (const channel of BOOK_BODY_CHANNELS) {
        const scoped = getBookWorkspaceScopeProfile(documentTree, 'conversation', channel, speaker.id);
        const explicitRate = own(scoped, 'playbackRate')
          ? scoped.playbackRate
          : (rateProfile.speakerIds?.[channel]?.[speaker.id] ?? null);
        if (explicitRate != null) {
          speedOverrides.push({
            scope: 'speaker',
            speakerId: speaker.id,
            label: `${speaker.label} ${formatBookChannelLabel(channel)}`,
            rate: explicitRate,
            matchesGlobal: explicitRate === (channel === 'meaning' ? globalMeaningRate : globalTextRate)
          });
        }
        if ((own(scoped, 'localProfile') && scoped.localProfile != null) || (own(scoped, 'localVoice') ? scoped.localVoice : localProfile.speakerIds?.[channel]?.[speaker.id])) {
          pinScopes.push(`${speaker.label} ${formatBookChannelLabel(channel)}`);
        }
      }
    }
    for (const channel of BOOK_BODY_CHANNELS) {
      if (syncProfile.rate?.[channel]) {
        speedOverrides.push({
          scope: 'sync',
          label: `Speed Sync ${formatBookChannelLabel(channel)}`,
          rate: null,
          matchesGlobal: false
        });
      }
    }
  }

  let cardSpeedCount = 0;
  let cardPinCount = 0;
  for (const block of documentTree.blocks || []) {
    if (!['paragraph', 'conversation'].includes(block?.blockType)) continue;
    const cardRates = getTextStructuredPlaybackRateProfile(block);
    const hasCardRate = BOOK_BODY_CHANNELS.some(ch => cardRates.channels?.[ch] != null || Object.keys(cardRates.speakerIds?.[ch] || {}).length > 0);
    if (hasCardRate) cardSpeedCount += 1;
    const cardLocal = getTextStructuredLocalAudioProfile(block);
    const cardScopedProfiles = block?.metadata?.[BOOK_BODY_PROFILES];
    const hasCardPin = BOOK_BODY_CHANNELS.some(ch => (
      cardScopedProfiles?.card?.[ch]?.localProfile != null
      || Boolean(cardLocal.channels?.[ch])
      || Object.values(cardScopedProfiles?.speakers || {}).some(sp => sp?.[ch]?.localProfile != null)
      || Object.keys(cardLocal.speakerIds?.[ch] || {}).length > 0
    ));
    if (hasCardPin) cardPinCount += 1;
  }
  if (cardSpeedCount > 0) {
    speedOverrides.push({
      scope: 'card',
      label: `${cardSpeedCount} Card${cardSpeedCount === 1 ? '' : 's'}`,
      rate: null,
      matchesGlobal: false
    });
  }
  if (cardPinCount > 0) {
    pinScopes.push(`${cardPinCount} Card${cardPinCount === 1 ? '' : 's'}`);
  }

  return {
    speedOverrides,
    pinScopes,
    hasAnySpeedOverride: speedOverrides.length > 0,
    hasAnyActivePin: pinScopes.length > 0
  };
};

/**
 * Reads explicit vs inherited Workspace-level Narrator or Speaker fields cleanly,
 * preserving explicit-equal-to-parent overrides (S2).
 */
export const readWorkspaceProfileState = (documentTree, { kind, channel, speakerId = null, optionsFor = null }) => {
  if (!documentTree) return null;
  const scoped = getBookWorkspaceScopeProfile(documentTree, kind, channel, speakerId);
  const isSpeaker = kind === 'conversation' && Boolean(speakerId);

  const voiceProfile = getTextStructuredVoiceOverrideProfile(documentTree);
  const speakerVoiceV2 = getTextStructuredSpeakerVoiceProfileV2(documentTree);
  const downloadProfile = getTextStructuredAudioDownloadProfile(documentTree);
  const rateProfile = getTextStructuredPlaybackRateProfile(documentTree);
  const localProfile = getTextStructuredLocalAudioProfile(documentTree);
  const orderProfile = getTextStructuredAudioPlaybackOrder(documentTree);

  const nativeBrowser = isSpeaker
    ? speakerVoiceV2?.[channel]?.[speakerId] ?? voiceProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : voiceProfile.channels?.[channel] ?? null;
  const nativeEdge = isSpeaker
    ? downloadProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : downloadProfile.channels?.[channel] ?? null;
  const nativeRate = isSpeaker
    ? rateProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : rateProfile.channels?.[channel] ?? null;
  const nativeLocalVoice = isSpeaker
    ? localProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : localProfile.channels?.[channel] ?? null;
  const nativeOrder = !isSpeaker ? orderProfile.channels?.[channel] ?? null : null;

  const explicitBrowserVoice = own(scoped, 'browserVoice') ? scoped.browserVoice : nativeBrowser;
  const explicitEdgeVoice = own(scoped, 'edgeVoice') ? scoped.edgeVoice : nativeEdge;
  const explicitRate = own(scoped, 'playbackRate') ? scoped.playbackRate : (nativeRate != null ? Number(nativeRate) : null);
  const explicitLocalProfile = own(scoped, 'localProfile') ? scoped.localProfile : null;
  const explicitLegacyLocalVoice = own(scoped, 'localVoice') ? scoped.localVoice : nativeLocalVoice;
  const scopedPriority = getBookScopedPriority(scoped);
  const explicitPriority = scopedPriority !== undefined
    ? (Array.isArray(scopedPriority) && scopedPriority.length ? scopedPriority : null)
    : (!isSpeaker && Array.isArray(nativeOrder) && nativeOrder.length ? nativeOrder : null);

  const speakerRecord = isSpeaker
    ? getTextStructuredSpeakerRegistry(documentTree).find(item => item.id === speakerId)
    : null;
  const syntheticSegment = isSpeaker
    ? {
      id: '__preview_seg__',
      speaker: speakerRecord?.label || '',
      metadata: buildTextStructuredSegmentSpeakerIdentityMetadata({}, speakerId)
    }
    : { id: '__preview_seg__', metadata: {} };
  const syntheticBlock = {
    id: '__preview_block__',
    blockType: kind,
    metadata: {},
    segments: [syntheticSegment]
  };
  const options = typeof optionsFor === 'function' ? optionsFor(channel) : {};
  const effective = resolveBookBodyEffectiveAudio(documentTree, syntheticBlock, syntheticSegment, channel, options, 'split');

  return {
    dirty: isBookWorkspaceAudioDirty(documentTree, { kind, channel, speakerId }),
    explicit: {
      browserVoice: explicitBrowserVoice ?? null,
      edgeVoice: explicitEdgeVoice ?? null,
      playbackRate: explicitRate ?? null,
      localProfile: explicitLocalProfile ?? null,
      localVoice: explicitLegacyLocalVoice ?? null,
      playbackPriority: explicitPriority ?? null
    },
    effective
  };
};

export const countWorkspaceCardOverrides = documentTree => {
  if (!documentTree) return 0;
  return (documentTree.blocks || []).filter(block => isBookCardOwnAudioDirty(block, { document: documentTree })).length;
};

export const profileKeysMatch = (a, b) => {
  const ka = getBookRecordedProfileKey(a);
  const kb = getBookRecordedProfileKey(b);
  return Boolean(ka && kb && ka === kb);
};

const connectionIdMap = new WeakMap();
let nextConnectionToken = 1;
export const getConnectionToken = connection => {
  if (!connection || typeof connection !== 'object') return 'none';
  let token = connectionIdMap.get(connection);
  if (!token) {
    token = `conn-${nextConnectionToken++}`;
    connectionIdMap.set(connection, token);
  }
  return token;
};

/**
 * Extracts a pure, deterministic, serializable snapshot of channel options
 * (excluding Browser SpeechSynthesisVoice DOM objects) for stable semantic request keys.
 */
export const extractSerializableAudioChannelOptions = options => {
  const prefs = options?.preferences || {};
  return {
    audioSourceMode: options?.audioSourceMode ?? TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST,
    globalRate: options?.globalRate ?? 1,
    globalPlaybackOrder: options?.globalPlaybackOrder ?? null,
    globalRecordedPins: options?.globalRecordedPins ?? null,
    browserVoiceName: options?.browserVoiceName ?? null,
    preferences: {
      edgeTextVoiceId: prefs.edgeTextVoiceId ?? null,
      edgeMeaningVoiceId: prefs.edgeMeaningVoiceId ?? null,
      edgeRate: prefs.edgeRate ?? 0,
      edgePitch: prefs.edgePitch ?? 0,
      edgeVoices: Array.isArray(prefs.edgeVoices) ? prefs.edgeVoices.map(({ id, label, available, unavailable }) => ({
        id, label, ...(available !== undefined ? { available } : {}),
        ...(unavailable !== undefined ? { unavailable } : {})
      })) : null,
      playbackTextVoiceName: prefs.playbackTextVoiceName ?? null,
      playbackMeaningVoiceName: prefs.playbackMeaningVoiceName ?? null
    }
  };
};

/**
 * PA-RF02: Complete, stable semantic request key for verifyProfileCatalog.
 * Captures connection identity, full owner scope (Workspace/Card/Unit/Sentence/Speaker/kind/channels),
 * serializable channel options, authoritative Text revision, coverage revision, and reload nonce.
 */
export const buildBookCatalogRequestKey = ({
  connection,
  scope,
  channels = ['text'],
  optionsByChannel = {},
  unitPackageContext = null,
  revision = null,
  coverageRevision = 0,
  reloadNonce = 0
}) => {
  if (!connection || !scope?.workspaceId || !scope?.workspaceUid) return null;
  const normalizedChannels = [...channels];
  const serializedOptions = Object.fromEntries(
    normalizedChannels.map(ch => [ch, extractSerializableAudioChannelOptions(optionsByChannel[ch])])
  );
  return canonicalJsonStringify({
    connectionToken: getConnectionToken(connection),
    dbName: connection.dbName ?? null,
    audioName: connection.audio?.name ?? null,
    ...(unitPackageContext ? { unitPackageContext } : {}),
    scope: {
      workspaceId: scope.workspaceId,
      workspaceUid: scope.workspaceUid,
      cardId: scope.cardId ?? null,
      cardUid: scope.cardUid ?? null,
      unitId: scope.unitId ?? null,
      unitUid: scope.unitUid ?? null,
      segmentId: scope.segmentId ?? null,
      segmentUid: scope.segmentUid ?? null,
      kind: scope.kind ?? null,
      speakerId: scope.speakerId ?? null,
      channels: normalizedChannels
    },
    optionsByChannel: serializedOptions,
    revision,
    coverageRevision,
    reloadNonce
  });
};

/**
 * PA-RF01: Summarizes the authoritative Core1 catalog projection for a channel without
 * inventing playback candidates from saved pins/priorities. Accurately distinguishes:
 * - Local First (priority order), Custom Local (applicable pin only), TTS Only (disabled)
 * - Uniform effective selection vs mixed aggregate scopes where Cards/Speakers differ.
 */
export const summarizeBookCatalogPolicy = (catalog, channel, audioSourceMode = TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST) => {
  const slots = (catalog?.slots || []).filter(slot => slot.channel === channel);
  const splitSlots = slots.filter(slot => slot.representation === 'split');
  const fullSlots = slots.filter(slot => String(slot.representation || '').startsWith('full'));
  const targetSlots = splitSlots.length > 0 ? splitSlots : slots;

  const isTtsOnly = audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY;
  const isCustomLocal = audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL;

  const preferredMap = new Map();
  let preferredMissingCount = 0;
  const alternateMap = new Map();
  const generationMap = new Map();
  const effectivePinMap = new Map();
  const effectivePriorityOrigins = new Set();

  for (const slot of targetSlots) {
    if (slot.generation?.profile) {
      const gKey = getBookRecordedProfileKey(slot.generation.profile) || slot.generation.fingerprint || 'gen';
      const existing = generationMap.get(gKey) || { profile: slot.generation.profile, count: 0, readyCount: 0, statuses: {} };
      existing.count += 1;
      if (slot.generation.status === 'ready') existing.readyCount += 1;
      existing.statuses[slot.generation.status] = (existing.statuses[slot.generation.status] || 0) + 1;
      generationMap.set(gKey, existing);
    }

    const effRecorded = slot.effective?.recorded;
    if (effRecorded?.pin?.profile) {
      const pinKey = `${getBookRecordedProfileKey(effRecorded.pin.profile) || 'legacy'}:${effRecorded.pin.source || ''}`;
      const existing = effectivePinMap.get(pinKey) || {
        profile: effRecorded.pin.profile,
        source: effRecorded.pin.source,
        exact: Boolean(effRecorded.pin.exact),
        status: effRecorded.pin.status,
        count: 0
      };
      existing.count += 1;
      effectivePinMap.set(pinKey, existing);
    }
    if (effRecorded?.priority?.source) {
      effectivePriorityOrigins.add(effRecorded.priority.source);
    }

    if (slot.preferred?.profile) {
      const pKey = getBookRecordedProfileKey(slot.preferred.profile) || slot.preferred.fingerprint || 'pref';
      const existing = preferredMap.get(pKey) || {
        profile: slot.preferred.profile,
        count: 0,
        readyCount: 0,
        statuses: {}
      };
      existing.count += 1;
      if (slot.preferred.status === 'ready') existing.readyCount += 1;
      existing.statuses[slot.preferred.status] = (existing.statuses[slot.preferred.status] || 0) + 1;
      preferredMap.set(pKey, existing);
    } else {
      preferredMissingCount += 1;
    }

    for (const alt of slot.permittedAlternates || []) {
      if (!alt?.profile) continue;
      const aKey = getBookRecordedProfileKey(alt.profile) || alt.fingerprint || 'alt';
      const existing = alternateMap.get(aKey) || {
        profile: alt.profile,
        count: 0,
        readyCount: 0,
        statuses: {}
      };
      existing.count += 1;
      if (alt.status === 'ready') existing.readyCount += 1;
      existing.statuses[alt.status] = (existing.statuses[alt.status] || 0) + 1;
      alternateMap.set(aKey, existing);
    }
  }

  const preferredGroups = [...preferredMap.values()];
  const alternateGroups = [...alternateMap.values()];
  const generationGroups = [...generationMap.values()];
  const effectivePinGroups = [...effectivePinMap.values()];

  const preferredState = isTtsOnly
    ? 'disabled-tts-only'
    : targetSlots.length === 0
      ? 'empty'
      : preferredGroups.length === 0
        ? 'none-active'
        : (preferredGroups.length === 1 && preferredMissingCount === 0)
          ? 'uniform'
          : 'mixed';

  const alternativesState = isTtsOnly
    ? 'disabled-tts-only'
    : isCustomLocal
      ? 'disabled-custom-local'
      : alternateGroups.length === 0
        ? 'none'
        : (alternateGroups.length === 1 && alternateGroups[0].count === targetSlots.length)
          ? 'uniform'
          : 'mixed';

  return {
    sourceMode: audioSourceMode,
    slotCount: targetSlots.length,
    splitTotal: splitSlots.length,
    fullTotal: fullSlots.length,
    generation: {
      mixed: generationGroups.length > 1,
      groups: generationGroups
    },
    effectivePins: {
      mixed: effectivePinGroups.length > 1,
      groups: effectivePinGroups
    },
    effectivePriorityOrigins: [...effectivePriorityOrigins],
    preferred: {
      state: preferredState,
      missingCount: preferredMissingCount,
      groups: preferredGroups
    },
    permittedAlternates: {
      state: alternativesState,
      groups: alternateGroups
    }
  };
};

/**
 * Reads explicit vs inherited Card-level (or Conversation Card-Speaker) fields cleanly,
 * preserving explicit-equal-to-parent overrides (S2) and using Core1 native precedence.
 */
export const readCardProfileState = (documentTree, block, { channel, speakerId = null, optionsFor = null }) => {
  if (!documentTree || !block) return null;
  const isSpeaker = block.blockType === 'conversation' && Boolean(speakerId);
  const scoped = getBookCardScopeProfile(block, channel, isSpeaker ? speakerId : null);

  const voiceProfile = getTextStructuredVoiceOverrideProfile(block);
  const downloadProfile = getTextStructuredAudioDownloadProfile(block);
  const rateProfile = getTextStructuredPlaybackRateProfile(block);
  const localProfile = getTextStructuredLocalAudioProfile(block);
  const orderProfile = getTextStructuredAudioPlaybackOrder(block);

  const nativeBrowser = isSpeaker
    ? voiceProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : voiceProfile.channels?.[channel] ?? null;
  const nativeEdge = isSpeaker
    ? downloadProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : downloadProfile.channels?.[channel] ?? null;
  const nativeRate = isSpeaker
    ? rateProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : rateProfile.channels?.[channel] ?? null;
  const nativeLocalVoice = isSpeaker
    ? localProfile.speakerIds?.[channel]?.[speakerId] ?? null
    : localProfile.channels?.[channel] ?? null;
  const nativeOrder = !isSpeaker ? orderProfile.channels?.[channel] ?? null : null;

  const explicitLocalProfile = own(scoped, 'localProfile') ? scoped.localProfile : null;
  const scopedPriority = getBookScopedPriority(scoped);
  const explicitPriority = scopedPriority !== undefined
    ? (Array.isArray(scopedPriority) && scopedPriority.length ? scopedPriority : null)
    : (!isSpeaker && Array.isArray(nativeOrder) && nativeOrder.length ? nativeOrder : null);

  const speakerRecord = isSpeaker
    ? getTextStructuredSpeakerRegistry(documentTree).find(item => item.id === speakerId)
    : null;
  const syntheticSegment = isSpeaker
    ? {
      id: '__card_preview_seg__',
      speaker: speakerRecord?.label || '',
      metadata: buildTextStructuredSegmentSpeakerIdentityMetadata({}, speakerId)
    }
    : { id: '__card_preview_seg__', metadata: {} };
  const options = typeof optionsFor === 'function' ? optionsFor(channel) : {};
  const effective = resolveBookBodyEffectiveAudio(documentTree, block, syntheticSegment, channel, options, 'split');

  return {
    dirty: isBookCardOwnAudioDirty(block, { channel, document: documentTree, ...(isSpeaker ? { speakerId } : {}) }),
    explicit: {
      browserVoice: nativeBrowser ?? null,
      edgeVoice: nativeEdge ?? null,
      playbackRate: nativeRate != null ? Number(nativeRate) : null,
      localProfile: explicitLocalProfile ?? null,
      localVoice: nativeLocalVoice ?? null,
      playbackPriority: explicitPriority ?? null
    },
    effective
  };
};

/**
 * Reads explicit vs inherited Sentence-level fields (strictly Browser TTS voice + Edge voice).
 */
export const readSentenceProfileState = (documentTree, block, segment, { channel, optionsFor = null }) => {
  if (!documentTree || !block || !segment) return null;
  const voiceProfile = getTextStructuredVoiceOverrideProfile(segment);
  const downloadProfile = getTextStructuredAudioDownloadProfile(segment);
  const explicitBrowserVoice = voiceProfile.channels?.[channel] ?? null;
  const explicitEdgeVoice = downloadProfile.channels?.[channel] ?? null;
  const options = typeof optionsFor === 'function' ? optionsFor(channel) : {};
  const effective = resolveBookBodyEffectiveAudio(documentTree, block, segment, channel, options, 'split');
  return {
    dirty: isBookSegmentAudioDirty(segment, { channel }),
    explicit: {
      browserVoice: explicitBrowserVoice ?? null,
      edgeVoice: explicitEdgeVoice ?? null
    },
    effective
  };
};

/* ============================================================================
 * A4.1-C2 Package Playback, Device Voice Inventory & Scoped Preference Helpers
 * (Pure UI presentation/command-builder helpers; all authority remains in core)
 * ============================================================================ */

export const BOOK_PACKAGE_PLAYBACK_MODES = Object.freeze([
  {
    key: 'local-auto',
    label: 'Local + Auto',
    shortLabel: 'Auto',
    source: 'local',
    policy: 'auto',
    description: 'Verified exact recordings first; matched same-voice Browser TTS with aligned rate, otherwise Skip.'
  },
  {
    key: 'local-custom-tts',
    label: 'Local + Custom TTS',
    shortLabel: 'Custom TTS',
    source: 'local',
    policy: 'custom-tts',
    description: 'Verified exact recordings first; missing uses your independent scoped Browser TTS voice and rate.'
  },
  {
    key: 'local-alternative',
    label: 'Local + Alternative Local',
    shortLabel: 'Alt Local',
    source: 'local',
    policy: 'alternative-local',
    description: 'Verified exact recordings first; ordered permitted local alternatives, otherwise Skip.'
  },
  {
    key: 'local-skip',
    label: 'Local + Skip',
    shortLabel: 'Skip',
    source: 'local',
    policy: 'skip',
    description: 'Verified exact recordings only; missing items are skipped cleanly.'
  },
  {
    key: 'tts-only',
    label: 'Browser TTS Only',
    shortLabel: 'TTS Only',
    source: 'tts-only',
    policy: null,
    description: 'Ignore package playback (selection & local speed locked/retained); speak all items with Browser TTS.'
  }
]);

export const getPackagePlaybackModeKey = (playback, recipe = null) => {
  if (playback?.source === 'tts-only') return 'tts-only';
  const effectivePolicy = playback?.policy ?? recipe?.policy ?? 'auto';
  if (Array.isArray(effectivePolicy)) return 'advanced';
  if (effectivePolicy === 'custom-tts') return 'local-custom-tts';
  if (effectivePolicy === 'alternative-local') return 'local-alternative';
  if (effectivePolicy === 'skip') return 'local-skip';
  return 'local-auto';
};

export const formatPackagePolicyLabel = policy => {
  if (Array.isArray(policy)) {
    return policy.map(step => formatPackagePolicyLabel(step)).join(' → ');
  }
  const map = {
    auto: 'Auto (Matched TTS)',
    'custom-tts': 'Custom Browser TTS',
    'alternative-local': 'Alternative Local',
    skip: 'Skip Missing'
  };
  return map[policy] || String(policy || 'Auto');
};

/**
 * Reads actual device SpeechSynthesis voice inventory and loaded state.
 * Matches readBookPackageBrowserVoice semantics: loaded=false & empty => 'checking'.
 */
export const readDeviceBrowserVoiceInventory = (loaded = false) => {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (typeof synth?.getVoices !== 'function' || typeof synth.speak !== 'function'
    || typeof window.SpeechSynthesisUtterance !== 'function') return { voices: [], loaded: true, supported: false };
  try {
    const voices = Array.from(synth.getVoices() || []);
    return { voices, loaded: loaded || voices.length > 0, supported: true };
  } catch {
    return { voices: [], loaded: true, supported: false };
  }
};

export const useDeviceBrowserVoiceInventory = () => {
  const [state, setState] = useState(() => readDeviceBrowserVoiceInventory());

  useEffect(() => {
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    if (!synth || typeof synth.getVoices !== 'function') return undefined;
    const sync = (markLoaded = false) => {
      setState(prev => readDeviceBrowserVoiceInventory(markLoaded || prev.loaded));
    };
    const handleVoicesChanged = () => sync(true);
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', handleVoicesChanged);
    }
    sync(false);
    return () => {
      if (typeof synth.removeEventListener === 'function') {
        synth.removeEventListener('voiceschanged', handleVoicesChanged);
      }
    };
  }, []);

  return state;
};

export const toPlainBrowserIdentity = voice => {
  if (!voice) return null;
  const voiceURI = String(voice.voiceURI || '').trim();
  const name = String(voice.name || '').trim();
  const lang = String(voice.lang || '').trim();
  if (!voiceURI || !name || !lang) return null;
  return { voiceURI, name, lang };
};

export const browserIdentityKey = identity => (
  identity ? `${identity.voiceURI}||${identity.name}||${String(identity.lang || '').toLowerCase().replaceAll('_', '-')}` : ''
);

export const filterBrowserVoicesForChannel = (inventory = [], language = 'en-US') => {
  const base = String(language || 'en').split(/[-_]/)[0].toLowerCase();
  return (inventory || []).filter(voice => {
    const voiceLang = String(voice?.lang || '').split(/[-_]/)[0].toLowerCase();
    return Boolean(voice?.voiceURI && voice?.name && voice?.lang && voiceLang === base);
  });
};

const extractVoicePersonToken = value => {
  const text = String(value || '').trim();
  if (!text) return '';
  const neural = text.match(/(?:^|[-_])([A-Za-z]+)Neural(?:$|\b)/i);
  if (neural?.[1]) return neural[1].toLowerCase();
  const microsoft = text.match(/Microsoft\s+([A-Za-z]+)\s+(?:Online|Desktop|Natural)/i);
  if (microsoft?.[1]) return microsoft[1].toLowerCase();
  const parenthetical = text.match(/^([A-Za-z]+)\s*\(/);
  if (parenthetical?.[1]) return parenthetical[1].toLowerCase();
  return text.toLowerCase().split(/[^a-z]+/).filter(Boolean)[0] || '';
};

/**
 * Suggests a concrete Browser-to-Edge voice pairing for explicit user confirmation.
 * Never returns a silent default when no verified provider match exists.
 */
export const matchBrowserVoiceToEdge = (browserVoice, channel = 'text', edgeVoices = []) => {
  const identity = toPlainBrowserIdentity(browserVoice);
  if (!identity) return { matched: false, voiceId: null, identity: null, reason: 'No available browser voice selected' };
  const langPrefix = channel === 'meaning' ? 'id' : 'en';
  const voiceLangPrefix = identity.lang.split(/[-_]/)[0].toLowerCase();
  if (voiceLangPrefix !== langPrefix) {
    return { matched: false, voiceId: null, identity, reason: `Voice locale (${identity.lang}) does not match channel (${langPrefix})` };
  }
  const activeEdges = (Array.isArray(edgeVoices) ? edgeVoices : [])
    .filter(v => v?.id && String(v.id).toLowerCase().startsWith(`${langPrefix}-`) && !isEdgeVoiceUnavailable(v, edgeVoices));
  const exact = activeEdges.filter(v => String(v.id).toLowerCase() === identity.name.toLowerCase() || String(v.id).toLowerCase() === identity.voiceURI.toLowerCase());
  if (exact.length === 1) return { matched: true, voiceId: exact[0].id, identity, reason: null };
  const token = extractVoicePersonToken(identity.name) || extractVoicePersonToken(identity.voiceURI);
  const byToken = token
    ? activeEdges.filter(v => {
      const idLower = String(v.id).toLowerCase();
      const labelLower = String(v.label || v.name || '').toLowerCase();
      return idLower.includes(`-${token}neural`) || labelLower === token || labelLower.startsWith(`${token} `);
    })
    : [];
  if (!exact.length && byToken.length === 1) return { matched: true, voiceId: byToken[0].id, identity, reason: null };
  return { matched: false, voiceId: null, identity, reason: 'No unique Edge suggestion. Select an Edge voice explicitly.' };
};

const normalizeLocaleTag = value => String(value || '').trim().toLowerCase().replaceAll('_', '-');

/**
 * Strictly matches an Edge voice ID (e.g. en-GB-SoniaNeural) to an actually installed
 * Browser SpeechSynthesisVoice on this device. Never guesses on ambiguous candidates
 * or falls back silently to an OS default voice.
 */
export const matchEdgeVoiceToBrowser = (edgeVoiceId, channel = 'text', deviceInventory = null) => {
  const trimmed = String(edgeVoiceId || '').trim();
  if (!trimmed) return { matched: false, checking: false, identity: null, reason: 'No Edge voice assigned' };
  const voices = Array.isArray(deviceInventory) ? deviceInventory : (deviceInventory?.voices || []);
  const loaded = Array.isArray(deviceInventory) ? voices.length > 0 : Boolean(deviceInventory?.loaded);
  if (!loaded) {
    return { matched: false, checking: true, identity: null, reason: 'Checking installed browser voices…' };
  }
  const edgeParts = trimmed.split('-');
  const langPrefix = (edgeParts[0] || (channel === 'meaning' ? 'id' : 'en')).toLowerCase();
  const edgeLocale = edgeParts.length >= 2 ? normalizeLocaleTag(`${edgeParts[0]}-${edgeParts[1]}`) : langPrefix;
  const pool = filterBrowserVoicesForChannel(voices, langPrefix);
  if (!pool.length) {
    return { matched: false, checking: false, identity: null, reason: `No installed ${langPrefix.toUpperCase()} browser voices found on this device.` };
  }

  const lowerId = trimmed.toLowerCase();
  const exact = pool.filter(v => String(v.voiceURI || '').toLowerCase() === lowerId || String(v.name || '').toLowerCase() === lowerId);
  if (exact.length === 1) {
    return { matched: true, checking: false, identity: toPlainBrowserIdentity(exact[0]), providerVoiceId: trimmed, method: 'confirmed', reason: null };
  }

  const token = extractVoicePersonToken(trimmed);
  if (!token) {
    return { matched: false, checking: false, identity: null, reason: 'No unique browser voice match available.' };
  }
  const byToken = pool.filter(v => {
    const nameToken = extractVoicePersonToken(v.name);
    const uriToken = extractVoicePersonToken(v.voiceURI);
    return nameToken === token || uriToken === token;
  });
  if (!byToken.length) {
    return { matched: false, checking: false, identity: null, reason: `No installed browser voice matching "${token}".` };
  }
  const sameLocale = byToken.filter(v => normalizeLocaleTag(v.lang) === edgeLocale);
  const candidates = sameLocale.length > 0 ? sameLocale : byToken;
  if (candidates.length === 1) {
    return { matched: true, checking: false, identity: toPlainBrowserIdentity(candidates[0]), providerVoiceId: trimmed, method: 'confirmed', reason: null };
  }
  const naturalOnline = candidates.filter(v => /\bOnline\b/i.test(v.name) && /\bNatural\b/i.test(v.name));
  if (naturalOnline.length === 1) {
    return { matched: true, checking: false, identity: toPlainBrowserIdentity(naturalOnline[0]), providerVoiceId: trimmed, method: 'confirmed', reason: null };
  }
  return { matched: false, checking: false, identity: null, reason: `Multiple installed voices match "${token}"; choose explicitly.` };
};

/**
 * Computes confirmed Browser-voice pairings for all Edge role assignments in a package recipe
 * against the actual installed device voice inventory (never silently falls back to OS default).
 */
export const applyAutoMatchBrowserPairings = (recipe, deviceInventory, { onlyUnpaired = false } = {}) => {
  if (!recipe) {
    return { recipe: null, matchedCount: 0, alreadyPairedCount: 0, unmatchedCount: 0, totalSlots: 0, details: [] };
  }
  const next = structuredClone(recipe);
  let matchedCount = 0;
  let alreadyPairedCount = 0;
  let unmatchedCount = 0;
  let totalSlots = 0;
  const details = [];

  const processAssignment = (assignment, channel, label) => {
    if (!assignment || assignment.mode === 'follow-narrator' || !assignment.profile?.voiceId) return;
    totalSlots += 1;
    if (onlyUnpaired && assignment.browser?.identity && assignment.browser.providerVoiceId === assignment.profile.voiceId) {
      alreadyPairedCount += 1;
      details.push({ label, channel, edgeVoiceId: assignment.profile.voiceId, browserName: assignment.browser.identity.name, status: 'kept' });
      return;
    }
    const res = matchEdgeVoiceToBrowser(assignment.profile.voiceId, channel, deviceInventory);
    if (res.matched && res.identity) {
      assignment.browser = {
        identity: res.identity,
        method: 'confirmed',
        providerVoiceId: assignment.profile.voiceId
      };
      matchedCount += 1;
      details.push({ label, channel, edgeVoiceId: assignment.profile.voiceId, browserName: res.identity.name, status: 'matched' });
    } else {
      unmatchedCount += 1;
      details.push({ label, channel, edgeVoiceId: assignment.profile.voiceId, browserName: null, status: 'unmatched', reason: res.reason });
    }
  };

  for (const ch of BOOK_BODY_CHANNELS) {
    processAssignment(next.heading?.[ch]?.heading, ch, 'Title & Headings');
    processAssignment(next.narrator?.[ch]?.split, ch, 'Narrator (Split)');
    processAssignment(next.narrator?.[ch]?.full, ch, 'Narrator (Full)');
  }
  for (const sp of next.speakers || []) {
    for (const ch of BOOK_BODY_CHANNELS) {
      processAssignment(sp?.channels?.[ch]?.split, ch, `Speaker ${sp.speakerId}`);
    }
  }
  for (const ex of next.exceptions || []) {
    processAssignment(ex?.assignment, ex?.channel || 'text', 'Card Exception');
  }

  return { recipe: next, matchedCount, alreadyPairedCount, unmatchedCount, totalSlots, details };
};

export const buildExactPackageProfile = (document, channel, representation, { voiceId, rate = 0, pitch = 0 } = {}, preferences = {}) => {
  const trimmed = String(voiceId || '').trim();
  if (!trimmed) return null;
  const language = bookAudioLanguage(document, channel);
  const rep = representation === 'full' ? 'full' : 'split';
  const resolved = resolveBookRecordedProfile(
    { engine: 'edge', voiceId: trimmed, rate: Math.trunc(Number(rate) || 0), pitch: Math.trunc(Number(pitch) || 0) },
    language,
    rep,
    preferences
  );
  return resolved?.status === 'compatible' ? resolved.profile : null;
};

const SCOPED_PREF_FIELDS = Object.freeze({
  global: [],
  heading: [],
  narrator: [],
  speaker: ['speakerId'],
  card: ['cardId', 'cardUid'],
  sentence: ['cardId', 'cardUid', 'unitId', 'unitUid', 'segmentId', 'segmentUid']
});

export const buildScopedPrefKey = entry => {
  const keys = SCOPED_PREF_FIELDS[entry?.scope] || [];
  return JSON.stringify([entry?.scope, entry?.channel, ...keys.map(k => entry?.[k] ?? null)]);
};

export const findScopedPrefEntry = (list = [], matcher) => {
  const targetKey = buildScopedPrefKey(matcher);
  return (list || []).find(item => buildScopedPrefKey(item) === targetKey) || null;
};

export const upsertScopedPrefEntry = (list = [], nextEntry) => {
  const targetKey = buildScopedPrefKey(nextEntry);
  const filtered = (list || []).filter(item => buildScopedPrefKey(item) !== targetKey);
  return [...filtered, nextEntry];
};

export const removeScopedPrefEntry = (list = [], matcher) => {
  const targetKey = buildScopedPrefKey(matcher);
  return (list || []).filter(item => buildScopedPrefKey(item) !== targetKey);
};

export const auditionBrowserSpeech = ({ text, voice, rate = 1 }) => {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  if (!synth || typeof synth.speak !== 'function' || typeof window.SpeechSynthesisUtterance !== 'function' || !voice) {
    return false;
  }
  try {
    synth.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = Math.min(2, Math.max(0.5, Number(rate) || 1));
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
};
