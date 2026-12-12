import { canonicalJsonStringify } from './textCanonicalFingerprintDomain.js';
import {
  normalizeTextStructuredPlaybackProfile, TEXT_STRUCTURED_RECORDED_COMPATIBILITY_FIELDS
} from './textStructuredAudioPlaybackOrderDomain.js';
import {
  TEXT_AUDIO_CODEC_PROFILE, TEXT_AUDIO_RENDERER_PROFILE_VERSION, TEXT_AUDIO_RENDER_FINGERPRINT_VERSION
} from './textStructuredAudioRenderFingerprintDomain.js';
import {
  TEXT_STRUCTURED_FULL_ARTIFACT_DERIVATION_VERSION, TEXT_STRUCTURED_FULL_ARTIFACT_SCHEMA_VERSION
} from './textStructuredSplitFullDomain.js';

const fields = ['engine', 'voiceId', 'rate', 'pitch', ...TEXT_STRUCTURED_RECORDED_COMPATIBILITY_FIELDS];
export const isBookProfileObject = value => value !== null && typeof value === 'object'
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
export const isBookProfileToken = value => typeof value === 'string' && Boolean(value.trim()) && value.length <= 128;

// A Split RF has no derivation field. Null records that fact in settings without changing the RF descriptor.
export const readBookExactRecordedProfile = (candidate, language) => {
  if (!isBookProfileObject(candidate) || !fields.every(field => Object.hasOwn(candidate, field))
    || !['engine', 'voiceId', 'language', 'rendererVersion', 'codecProfile'].every(field => isBookProfileToken(candidate[field]))
    || !Number.isFinite(candidate.rate) || !Number.isFinite(candidate.pitch)
    || !Number.isSafeInteger(candidate.schemaVersion) || candidate.schemaVersion < 1
    || (candidate.derivationVersion !== null && !isBookProfileToken(candidate.derivationVersion))) return null;
  const profile = Object.fromEntries(fields.map(field => [field, typeof candidate[field] === 'string' ? candidate[field].trim() : candidate[field]]));
  if (language !== undefined && profile.language !== language) return null;
  profile.engine = profile.engine.toLowerCase();
  return profile;
};

export const getBookRecordedProfileFromDescriptor = descriptor =>
  descriptor?.engine === 'edge' ? readBookExactRecordedProfile({ ...descriptor, derivationVersion: descriptor.derivationVersion ?? null }) : null;

export const getBookRecordedProfileKey = profile => {
  const exact = readBookExactRecordedProfile(profile);
  return exact?.engine === 'edge' ? canonicalJsonStringify([
    exact.engine, exact.voiceId, exact.language, exact.rate, exact.pitch, exact.rendererVersion, exact.codecProfile,
    exact.schemaVersion, exact.derivationVersion
  ]) : null;
};

export const validateBookExplicitRecordedProfile = (candidate, language) =>
  isBookProfileObject(candidate) && Object.keys(candidate).every(field => fields.includes(field))
    ? readBookExactRecordedProfile(candidate, language) : null;

export const validateBookRecordedPriority = (candidates, language) => {
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 64) return null;
  const profiles = Array.from(candidates, candidate => validateBookExplicitRecordedProfile(candidate, language));
  const keys = profiles.map(getBookRecordedProfileKey);
  return keys.every(Boolean) && new Set(keys).size === keys.length ? profiles : null;
};

// Omitted legacy compatibility fields expand at request time. Explicit invalid values are retained
// as failures, so the resolver cannot reconstruct a different recording under the same selection.
export const resolveBookRecordedProfile = (candidate, language, representation, preferences, { exact = false } = {}) => {
  const full = representation === 'full';
  const defaults = {
    language, rendererVersion: TEXT_AUDIO_RENDERER_PROFILE_VERSION, codecProfile: TEXT_AUDIO_CODEC_PROFILE,
    schemaVersion: TEXT_AUDIO_RENDER_FINGERPRINT_VERSION,
    derivationVersion: full ? TEXT_STRUCTURED_FULL_ARTIFACT_DERIVATION_VERSION : null
  };
  if (full) defaults.schemaVersion = TEXT_STRUCTURED_FULL_ARTIFACT_SCHEMA_VERSION;
  const hasExactTuple = isBookProfileObject(candidate) && TEXT_STRUCTURED_RECORDED_COMPATIBILITY_FIELDS.every(field => Object.hasOwn(candidate, field));
  const foreignSource = candidate?.source && (typeof candidate.source !== 'string' || candidate.source.trim().toLowerCase() !== 'generated');
  let profile = foreignSource ? null : readBookExactRecordedProfile(candidate);
  if (!profile && !exact && !hasExactTuple && !foreignSource) {
    const legacy = normalizeTextStructuredPlaybackProfile(candidate);
    if (legacy && (!legacy.source || legacy.source === 'generated')) {
      profile = readBookExactRecordedProfile({
        ...defaults, ...legacy, rate: legacy.rate ?? preferences.edgeRate ?? 0, pitch: legacy.pitch ?? preferences.edgePitch ?? 0
      });
    }
  }
  if (!profile) return { profile: null, status: 'invalid-profile' };
  const compatible = profile.engine === 'edge'
    && TEXT_STRUCTURED_RECORDED_COMPATIBILITY_FIELDS.every(field => profile[field] === defaults[field]);
  return { profile, status: compatible ? 'compatible' : 'incompatible-profile' };
};
