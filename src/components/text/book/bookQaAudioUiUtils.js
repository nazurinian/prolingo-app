import {
  BOOK_BODY_CHANNELS,
  BOOK_BODY_PROFILES,
  getBookWorkspaceScopeProfile,
  getBookScopedPriority,
  isBookCardOwnAudioDirty,
  isBookWorkspaceAudioDirty
} from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { resolveBookBodyEffectiveAudio } from '../../../domain/text/bookQaBodyAudioDomain.js';
import { getBookRecordedProfileKey } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import {
  buildTextStructuredSegmentSpeakerIdentityMetadata,
  getTextStructuredSpeakerRegistry
} from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { getTextStructuredAudioSyncProfile } from '../../../domain/text/textStructuredAudioSyncProfileDomain.js';
import { getTextStructuredPlaybackRateProfile } from '../../../domain/text/textStructuredPlaybackRateProfileDomain.js';
import { getTextStructuredLocalAudioProfile } from '../../../domain/text/textStructuredLocalAudioProfileDomain.js';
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
    return { code, reloadRequired: false, message: 'Verification was cancelled.' };
  }
  if (code === 'OUT_OF_SCOPE') {
    return { code, reloadRequired: true, message: 'Target Workspace or Speaker changed. Refresh or reselect before retrying.' };
  }
  if (/closed|disposed/i.test(code) || /closed|disposed/i.test(message)) {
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
  const metadata = documentTree.metadata || {};

  const nativeBrowser = isSpeaker
    ? metadata.speakerVoiceProfilesV2?.[channel]?.[speakerId] ?? null
    : metadata.voiceOverridesV1?.channels?.[channel] ?? null;
  const nativeEdge = isSpeaker
    ? metadata.audioDownloadProfileV1?.speakerIds?.[channel]?.[speakerId] ?? null
    : metadata.audioDownloadProfileV1?.channels?.[channel] ?? null;
  const nativeRate = isSpeaker
    ? metadata.playbackRateProfileV1?.speakerIds?.[channel]?.[speakerId] ?? null
    : metadata.playbackRateProfileV1?.channels?.[channel] ?? null;
  const nativeLocalVoice = isSpeaker
    ? metadata.localAudioProfileV1?.speakerIds?.[channel]?.[speakerId] ?? null
    : metadata.localAudioProfileV1?.channels?.[channel] ?? null;
  const nativeOrder = !isSpeaker ? metadata.audioPlaybackOrderV1?.channels?.[channel] ?? null : null;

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

