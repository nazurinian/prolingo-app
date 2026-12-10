import { sha256Hex } from './textCanonicalFingerprintDomain.js';

// Recovery proofs preserve line endings and array order and reject non-JSON records.
const exactValue = value => {
  if (value === null || ['string', 'boolean'].includes(typeof value)) return value;
  if (typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0)) return value;
  if (Array.isArray(value)) return Array.from(value, exactValue);
  if (Object.getPrototypeOf(value ?? Object.create(null)) === Object.prototype) {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, exactValue(value[key])]));
  }
  throw Error('Book recovery requires losslessly representable JSON records');
};

export const exactRecoveryJson = value => JSON.stringify(exactValue(value));
export const bookRecoveryProof = value => sha256Hex(exactRecoveryJson(value));

// Digest values in audioMeta must also be checked independently against the Blob bytes.
export const bookCheckpointProof = (rows, preferences, audio) => bookRecoveryProof({ rows, preferences,
  metadata: audio.audioMeta, jobs: audio.batchSessions, blobs: audio.audioBlob.map(({ id, blob }) => ({ id, bytes: blob.size, type: blob.type })) });
