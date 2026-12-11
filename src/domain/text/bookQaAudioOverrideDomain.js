import { TEXT_STRUCTURED_AUDIO_PLAYBACK_ORDER_KEY } from './textStructuredAudioPlaybackOrderDomain.js';
import { TEXT_STRUCTURED_AUDIO_DOWNLOAD_PROFILE_KEY } from './textStructuredAudioDownloadProfileDomain.js';
import { TEXT_STRUCTURED_LOCAL_AUDIO_PROFILE_KEY } from './textStructuredLocalAudioProfileDomain.js';
import { TEXT_STRUCTURED_PLAYBACK_RATE_PROFILE_KEY } from './textStructuredPlaybackRateProfileDomain.js';
import { TEXT_STRUCTURED_SPEAKER_VOICE_METADATA_KEY } from './textStructuredSpeakerVoiceProfileDomain.js';
import { TEXT_STRUCTURED_VOICE_OVERRIDE_METADATA_KEY } from './textStructuredVoiceAssignmentDomain.js';
import { TEXT_STRUCTURED_SPEAKER_VOICE_PROFILE_V2_KEY, getTextStructuredSpeakerRegistry } from './textStructuredSpeakerIdentityDomain.js';
import { buildTextStructuredAudioSyncProfileMetadata, getTextStructuredAudioSyncProfile } from './textStructuredAudioSyncProfileDomain.js';
import { normalizeTextStructuredSpeakerKey } from './textStructuredAudioIdentityDomain.js';
import { isBookBodyAudioCard } from './bookQaAudioDomain.js';
import { isBookProfileObject, isBookProfileToken, validateBookExplicitRecordedProfile, validateBookRecordedPriority } from './bookQaRecordedProfileDomain.js';

export const BOOK_BODY_PROFILES = 'bookBodyAudioProfilesV1';
export const BOOK_BODY_CHANNELS = Object.freeze(['text', 'meaning']);
const orderKey = TEXT_STRUCTURED_AUDIO_PLAYBACK_ORDER_KEY;
const own = (value, key) => Object.hasOwn(value ?? {}, key);
const fail = (message, code = 'INVALID_BOOK_AUDIO_PROFILE') => { throw Object.assign(new Error(message), { code }); };
const allowed = (object, keys) => isBookProfileObject(object) && Object.keys(object).every(key => keys.includes(key));
const nativeKeys = {
  browserVoice: TEXT_STRUCTURED_VOICE_OVERRIDE_METADATA_KEY, edgeVoice: TEXT_STRUCTURED_AUDIO_DOWNLOAD_PROFILE_KEY,
  localVoice: TEXT_STRUCTURED_LOCAL_AUDIO_PROFILE_KEY, playbackRate: TEXT_STRUCTURED_PLAYBACK_RATE_PROFILE_KEY
};
const sentenceFields = ['browserVoice', 'edgeVoice'];
const cardFields = [...sentenceFields, 'localProfile', 'playbackPriority', 'playbackRate'];
const workspaceFields = [...cardFields, 'localVoice'];
export const bookAudioLanguage = (document, channel) =>
  String((channel === 'meaning' ? document?.meaningLanguage : document?.textLanguage) ?? '').trim() || (channel === 'meaning' ? 'id' : 'en');

const getPath = (record, path) => path.reduce((value, key) => own(value, key) ? value[key] : undefined, record);
const setPath = (record, [key, ...path], value) => {
  if (value === undefined && !own(record, key)) return record;
  const next = { ...record };
  const updated = path.length ? setPath(own(next, key) ? next[key] : undefined, path, value) : value;
  if (updated !== undefined && !(path.length && isBookProfileObject(updated) && !Object.keys(updated).length)) return { ...next, [key]: updated };
  delete next[key];
  return next;
};
const scopedOrder = (metadata, path, channel) => getPath(metadata, [...path, channel, orderKey]);
const nativeOrder = (metadata, channel) => getPath(metadata, [orderKey, 'channels', channel]);
const clearNativeOrder = (metadata, channel) => {
  const next = setPath(metadata, [orderKey, 'channels', channel], undefined);
  const settings = next?.[orderKey];
  if (settings && !BOOK_BODY_CHANNELS.some(key => Array.isArray(nativeOrder(next, key)) && nativeOrder(next, key).length)
    && typeof settings.ttsOnly !== 'boolean' && Object.keys(settings).every(key => ['channels', 'version', 'ttsOnly'].includes(key))
    && Object.keys(settings.channels ?? {}).every(key => BOOK_BODY_CHANNELS.includes(key))) return setPath(next, [orderKey], undefined);
  return next;
};

const nativePaths = (field, channel, speaker, workspace) => {
  const key = nativeKeys[field];
  if (!speaker) return [[key, 'channels', channel], ...(field === 'edgeVoice' ? [[key, 'modes', channel]] : [])];
  const label = normalizeTextStructuredSpeakerKey(speaker.label);
  if (workspace && field === 'browserVoice') return [
    [TEXT_STRUCTURED_SPEAKER_VOICE_PROFILE_V2_KEY, channel, speaker.id], [TEXT_STRUCTURED_SPEAKER_VOICE_METADATA_KEY, channel, label]
  ];
  return [[key, 'speakerIds', channel, speaker.id], [key, 'speakers', channel, label]];
};
const updateNative = (metadata, field, channel, speaker, value, workspace = false) => {
  const [primary, extra] = nativePaths(field, channel, speaker, workspace);
  const next = setPath(metadata, primary, value ?? undefined);
  return extra ? setPath(next, extra, field === 'edgeVoice' && !speaker && value != null ? 'custom' : undefined) : next;
};
const nativeDirty = (metadata, field, channel, speaker, workspace = false) => nativePaths(field, channel, speaker, workspace)
  .some(path => {
    const value = getPath(metadata, path);
    if (path.includes('modes')) return value === 'follow-player' || value === 'custom';
    if (field === 'playbackRate') return value != null && value !== '' && Number.isFinite(Number(value));
    return typeof value === 'string' && Boolean(value.trim());
  });

const validateValues = (values, fields, document, channel) => {
  if (!allowed(values, fields) || !Object.keys(values).length) fail('Provide applicable audio fields or use reset');
  return Object.fromEntries(Object.entries(values).map(([field, value]) => {
    if (value === null) return [field, null];
    const exact = candidate => validateBookExplicitRecordedProfile(candidate, bookAudioLanguage(document, channel));
    if (field === 'localProfile') {
      const profile = exact(value);
      if (!profile) fail('Provide the complete recorded profile for this channel');
      return [field, profile];
    }
    if (field === 'playbackPriority') {
      const profiles = validateBookRecordedPriority(value, bookAudioLanguage(document, channel));
      if (!profiles) fail('Priority requires 1–64 distinct exact Edge profiles for this channel, or null to inherit');
      return [field, profiles];
    }
    if (field === 'playbackRate') {
      if (!Number.isFinite(value) || value < 0.5 || value > 2 || !Number.isInteger(value * 10)) fail('Listening Speed must be 0.5–2.0 in steps of 0.1');
      return [field, value];
    }
    if (!isBookProfileToken(value)) fail('Provide a voice identifier of 1–128 characters');
    return [field, value.trim()];
  }));
};

const resetValues = fields => Object.fromEntries(fields.map(field => [field, null]));
const validateChange = (change, fields, document, permitted) => {
  if (!allowed(change, permitted) || !BOOK_BODY_CHANNELS.includes(change.channel)
    || (own(change, 'reset') && change.reset !== true) || (own(change, 'reset') === own(change, 'values'))) fail('Choose a channel and provide values or reset');
  return change.reset ? resetValues(fields) : validateValues(change.values, fields, document, change.channel);
};
const writeScoped = (metadata, path, channel, field, value) =>
  setPath(metadata, [...path, channel, field === 'playbackPriority' ? orderKey : field], value ?? undefined);
const requireSpeaker = (document, speakerId, code = 'OUT_OF_SCOPE') => {
  const speaker = getTextStructuredSpeakerRegistry(document).find(item => item.id === speakerId);
  if (!speaker) fail('Speaker must be registered in this Workspace', code);
  return speaker;
};
const cardPath = speaker => speaker ? [BOOK_BODY_PROFILES, 'speakers', speaker.id] : [BOOK_BODY_PROFILES, 'card'];
const workspacePath = speaker => speaker ? [BOOK_BODY_PROFILES, 'speakers', speaker.id] : [BOOK_BODY_PROFILES, 'paragraph'];

export const updateBookBodyProfileMetadata = (document, patch) => {
  if (!allowed(patch, ['workspaceUid', 'kind', 'speakerId', 'channel', 'values', 'reset'])
    || !['paragraph', 'conversation'].includes(patch.kind) || ![patch.kind, 'mixed'].includes(document.documentType)
    || (patch.kind === 'paragraph' && own(patch, 'speakerId'))) fail('Invalid Workspace audio profile target');
  if (document.uid !== patch.workspaceUid) fail('Workspace identity changed', 'OUT_OF_SCOPE');
  const speaker = patch.kind === 'conversation' ? requireSpeaker(document, patch.speakerId, 'INVALID_BOOK_AUDIO_PROFILE') : null;
  const values = validateChange(patch, workspaceFields, document, Object.keys(patch));
  const { channel } = patch;
  const path = workspacePath(speaker);
  let metadata = document.metadata;
  for (const [field, value] of Object.entries(values)) {
    if (field === 'localProfile' && value === null) {
      metadata = writeScoped(metadata, path, channel, 'localVoice', null);
      if (nativeDirty(metadata, 'localVoice', channel, speaker, true)) {
        if (!speaker && document.documentType === 'mixed') metadata = setPath(metadata, [...path, channel, 'localVoice'], null);
        else metadata = updateNative(metadata, 'localVoice', channel, speaker, null, true);
      }
    }
    if (field === 'playbackPriority' && value === null && !speaker) {
      if (document.documentType === 'mixed' && hasOrder(nativeOrder(metadata, channel))) {
        metadata = setPath(metadata, [...path, channel, orderKey], null);
        continue;
      }
      metadata = clearNativeOrder(metadata, channel);
    }
    // Mixed-era document channel defaults also serve Conversation. A Narrator clear
    // must mask that shared legacy value in Paragraph without removing it from Conversation.
    if (field in nativeKeys && value === null && nativeDirty(metadata, field, channel, speaker, true)) {
      if (!speaker && document.documentType === 'mixed') {
        metadata = setPath(metadata, [...path, channel, field], null);
        continue;
      }
      metadata = updateNative(metadata, field, channel, speaker, null, true);
    }
    metadata = writeScoped(metadata, path, channel, field, value);
  }
  return metadata;
};

const validateChanges = (changes, limit) => {
  if (!Array.isArray(changes) || !changes.length || changes.length > limit) fail('Provide a non-empty set of scoped changes');
};
export const updateBookCardAudioMetadata = (document, block, payload) => {
  if (!allowed(payload, ['workspaceUid', 'cardUid', 'changes']) || !isBookBodyAudioCard(block)) fail('Choose an authored Body Card');
  if (document.uid !== payload.workspaceUid || block.uid !== payload.cardUid) fail('Card identity changed', 'OUT_OF_SCOPE');
  validateChanges(payload.changes, 128);
  const seen = new Set();
  let metadata = block.metadata;
  for (const change of payload.changes) {
    const values = validateChange(change, cardFields, document, ['channel', 'speakerId', 'values', 'reset']);
    if (own(change, 'speakerId') && block.blockType !== 'conversation') fail('Paragraph Cards have no Speakers', 'OUT_OF_SCOPE');
    const speaker = own(change, 'speakerId') ? requireSpeaker(document, change.speakerId) : null;
    const { channel } = change;
    const key = JSON.stringify([speaker?.id, channel]);
    if (seen.has(key)) fail('Only one change per Card or Card-Speaker channel is allowed');
    seen.add(key);
    for (const [field, value] of Object.entries(values)) {
      if (field === 'localProfile' || field === 'playbackPriority') {
        metadata = writeScoped(metadata, cardPath(speaker), channel, field, value);
        if (value === null && field === 'localProfile') metadata = updateNative(metadata, 'localVoice', channel, speaker, null);
        if (value === null && field === 'playbackPriority' && !speaker) metadata = clearNativeOrder(metadata, channel);
      } else metadata = updateNative(metadata, field, channel, speaker, value);
    }
  }
  return metadata;
};

export const updateBookSegmentAudioMetadata = (document, block, segment, payload) => {
  if (!allowed(payload, ['workspaceUid', 'cardUid', 'segmentUid', 'unitUid', 'changes']) || !isBookBodyAudioCard(block)) fail('Choose an authored Body Sentence');
  if (document.uid !== payload.workspaceUid || block.uid !== payload.cardUid || segment.uid !== payload.segmentUid
    || !block.units.some(unit => unit.id === segment.unitId && unit.uid === payload.unitUid)) fail('Sentence identity or Unit changed', 'OUT_OF_SCOPE');
  validateChanges(payload.changes, 2);
  const seen = new Set();
  let metadata = segment.metadata;
  for (const change of payload.changes) {
    const values = validateChange(change, sentenceFields, document, ['channel', 'values', 'reset']);
    if (seen.has(change.channel)) fail('Only one change per Sentence channel is allowed');
    seen.add(change.channel);
    for (const [field, value] of Object.entries(values)) metadata = updateNative(metadata, field, change.channel, null, value);
  }
  return metadata;
};

export const updateBookSpeakerSyncMetadata = (document, payload) => {
  if (!allowed(payload, ['workspaceUid', 'changes']) || !['mixed', 'conversation'].includes(document.documentType)) fail('Speaker Sync requires Conversation');
  if (document.uid !== payload.workspaceUid) fail('Workspace identity changed', 'OUT_OF_SCOPE');
  validateChanges(payload.changes, 4);
  const seen = new Set();
  let metadata = document.metadata;
  for (const change of payload.changes) {
    if (!allowed(change, ['kind', 'channel', 'enabled']) || !['voice', 'rate'].includes(change.kind)
      || !BOOK_BODY_CHANNELS.includes(change.channel) || typeof change.enabled !== 'boolean') fail('Invalid Speaker Sync setting');
    const key = change.kind + ':' + change.channel;
    if (seen.has(key)) fail('Only one change per synchronization flag is allowed');
    seen.add(key);
    metadata = buildTextStructuredAudioSyncProfileMetadata({ metadata, ...change });
  }
  return metadata;
};

export const getBookCardScopeProfile = (block, channel, speakerId) =>
  getPath(block?.metadata, [...cardPath(speakerId ? { id: speakerId } : null), channel]);
export const getBookWorkspaceScopeProfile = (document, kind, channel, speakerId) =>
  kind === 'paragraph' || speakerId ? getPath(document?.metadata, [...workspacePath(kind === 'paragraph' ? null : { id: speakerId }), channel]) : null;
export const getBookScopedPriority = profile => profile?.[orderKey];

const hasPin = profile => own(profile, 'localProfile') && profile.localProfile !== null;
const hasOrder = order => Array.isArray(order) && order.length > 0;
export const isBookCardOwnAudioDirty = (block, { channel, speakerId, document } = {}) => {
  if (!isBookBodyAudioCard(block)) return false;
  const speaker = speakerId ? getTextStructuredSpeakerRegistry(document).find(item => item.id === speakerId) : null;
  if (speakerId && (!speaker || block.blockType !== 'conversation')) return false;
  return BOOK_BODY_CHANNELS.filter(key => !channel || channel === key).some(key =>
    Object.keys(nativeKeys).some(field => nativeDirty(block.metadata, field, key, speaker))
    || hasPin(getBookCardScopeProfile(block, key, speakerId)) || hasOrder(scopedOrder(block.metadata, cardPath(speaker), key))
    || (!speaker && hasOrder(nativeOrder(block.metadata, key))));
};
export const isBookSegmentAudioDirty = (segment, { channel } = {}) =>
  BOOK_BODY_CHANNELS.filter(key => !channel || channel === key).some(key =>
    sentenceFields.some(field => nativeDirty(segment?.metadata, field, key, null)));
export const isBookWorkspaceAudioDirty = (document, { kind, channel, speakerId } = {}) => {
  const speaker = kind === 'conversation' ? getTextStructuredSpeakerRegistry(document).find(item => item.id === speakerId) : null;
  if (!document || !['paragraph', 'conversation'].includes(kind) || ![kind, 'mixed'].includes(document.documentType)
    || (kind === 'conversation' && !speaker)) return false;
  return BOOK_BODY_CHANNELS.filter(key => !channel || channel === key).some(key => {
    const profile = getBookWorkspaceScopeProfile(document, kind, key, speakerId);
    const order = getBookScopedPriority(profile);
    return hasPin(profile) || hasOrder(order) || (!speaker && order === undefined && hasOrder(nativeOrder(document.metadata, key))) || Object.keys(nativeKeys).some(field =>
      own(profile, field) ? profile[field] != null : nativeDirty(document.metadata, field, key, speaker, true));
  });
};
export const isBookSpeakerSyncDirty = (document, { kind, channel } = {}) => {
  const profile = getTextStructuredAudioSyncProfile(document);
  return ['voice', 'rate'].filter(key => !kind || kind === key).some(key =>
    BOOK_BODY_CHANNELS.some(value => (!channel || value === channel) && profile[key][value]));
};
