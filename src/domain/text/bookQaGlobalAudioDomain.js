import { BOOK_BODY_CHANNELS } from './bookQaAudioOverrideDomain.js';
import { isBookProfileObject, isBookProfileToken, validateBookExplicitRecordedProfile, validateBookRecordedPriority } from './bookQaRecordedProfileDomain.js';
import { buildTextStructuredGlobalAudioPlaybackOrderPreference, getTextStructuredGlobalAudioPlaybackOrder } from './textStructuredAudioPlaybackOrderDomain.js';
import { normalizeTextStructuredAudioGenerationPreferences, TEXT_STRUCTURED_GENERATION_DEFAULTS } from './textStructuredAudioGenerationDomain.js';
import {
  DEFAULT_TEXT_STRUCTURED_PREFERENCES, normalizeTextStructuredPreferences, TEXT_STRUCTURED_AUDIO_SOURCE_MODES
} from './textStructuredPlaybackPreferenceDomain.js';

const shared = ['source', 'render'];
const channelFields = {
  browserVoice: { text: 'browserTextVoiceName', meaning: 'browserMeaningVoiceName' },
  playbackRate: { text: 'browserTextRate', meaning: 'browserMeaningRate' },
  edgeVoice: { text: 'edgeTextVoiceId', meaning: 'edgeMeaningVoiceId' }
};
const fields = [...shared, ...Object.keys(channelFields), 'localProfile', 'playbackPriority'];
const sourceModes = Object.values(TEXT_STRUCTURED_AUDIO_SOURCE_MODES);
const fail = message => { throw Object.assign(new Error(message), { code: 'INVALID_BOOK_AUDIO_PROFILE' }); };
const defaultFor = key => DEFAULT_TEXT_STRUCTURED_PREFERENCES[key] ?? TEXT_STRUCTURED_GENERATION_DEFAULTS[key] ?? null;

export const isBookGlobalAudioDirty = ({ playback, generation }, { field, channel } = {}) => {
  const prefs = normalizeTextStructuredPreferences(playback);
  const edge = normalizeTextStructuredAudioGenerationPreferences(generation);
  return fields.filter(key => !field || key === field).some(key => {
    if (key === 'source') return prefs.audioSourceMode !== defaultFor('audioSourceMode');
    if (key === 'render') return edge.edgeRate !== defaultFor('edgeRate') || edge.edgePitch !== defaultFor('edgePitch');
    return BOOK_BODY_CHANNELS.filter(value => !channel || channel === value).some(value => {
      if (key === 'localProfile') return prefs.bookRecordedPins?.[value] != null;
      if (key === 'playbackPriority') return getTextStructuredGlobalAudioPlaybackOrder(prefs).channels[value].length > 0;
      const name = channelFields[key][value];
      return (key === 'edgeVoice' ? edge[name] : prefs[name]) !== defaultFor(name);
    });
  });
};

// This operates on the existing in-memory App preferences. Callers publish the returned
// pair through the existing setters for Book QA only.
export const applyBookGlobalAudioChange = ({ playback, generation }, change) => {
  if (!isBookProfileObject(change) || Object.keys(change).some(key => !['field', 'channel', 'reset', 'value'].includes(key))) fail('Invalid Global audio change');
  const { field, channel, value, reset } = change;
  const common = shared.includes(field);
  if (!fields.includes(field) || (common ? channel !== undefined : channel !== undefined && !BOOK_BODY_CHANNELS.includes(channel))
    || (reset !== undefined && reset !== true) || (reset ? Object.hasOwn(change, 'value') : !Object.hasOwn(change, 'value'))
    || (!common && !reset && !channel)) fail('Choose an applicable Global setting and value or reset');
  let prefs = normalizeTextStructuredPreferences(playback);
  const edge = normalizeTextStructuredAudioGenerationPreferences(generation);
  if (field === 'source') {
    if (!reset && !sourceModes.includes(value)) fail('Invalid Global audio source');
    prefs.audioSourceMode = reset ? defaultFor('audioSourceMode') : value;
  } else if (field === 'render') {
    if (!reset && (!isBookProfileObject(value) || Object.keys(value).some(key => !['rate', 'pitch'].includes(key))
      || !Number.isFinite(value.rate) || !Number.isFinite(value.pitch))) fail('Provide finite render rate and pitch');
    edge.edgeRate = reset ? defaultFor('edgeRate') : value.rate;
    edge.edgePitch = reset ? defaultFor('edgePitch') : value.pitch;
  } else {
    for (const selected of channel ? [channel] : BOOK_BODY_CHANNELS) {
      if (field === 'playbackPriority') {
        const priority = reset ? [] : validateBookRecordedPriority(value);
        if (!priority) fail('Provide distinct exact Edge profiles');
        prefs = buildTextStructuredGlobalAudioPlaybackOrderPreference({ preferences: prefs, channel: selected, profiles: priority });
      } else if (field === 'localProfile') {
        const profile = reset ? null : validateBookExplicitRecordedProfile(value);
        if (!profile && !reset) fail('Provide the complete recorded profile');
        const pins = { ...prefs.bookRecordedPins };
        if (reset) delete pins[selected]; else pins[selected] = profile;
        if (Object.keys(pins).length) prefs.bookRecordedPins = pins; else delete prefs.bookRecordedPins;
      } else {
        const key = channelFields[field][selected];
        if (!reset && (field === 'playbackRate'
          ? !Number.isFinite(value) || value < 0.5 || value > 2 || !Number.isInteger(value * 10)
          : !isBookProfileToken(value))) fail('Invalid Global voice or Listening Speed');
        const next = reset ? defaultFor(key) : typeof value === 'string' ? value.trim() : value;
        if (field === 'edgeVoice') edge[key] = next;
        else {
          if (field === 'playbackRate' && channel && prefs[key] !== next) prefs.browserRatesLinked = false;
          prefs[key] = next;
        }
      }
    }
    if (field === 'playbackRate' && reset && !channel) prefs.browserRatesLinked = DEFAULT_TEXT_STRUCTURED_PREFERENCES.browserRatesLinked;
  }
  return { playback: normalizeTextStructuredPreferences(prefs), generation: normalizeTextStructuredAudioGenerationPreferences(edge) };
};
