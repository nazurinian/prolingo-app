// ProLingo v5.12.4A — Browser storage inspection/reset boundary.
// Granular actions intentionally avoid broad origin-wide reset operations.

import {
  CSV_METADATA_STORAGE_PREFIX, classifyProLingoStorageKey,
  DECK_CACHE_STORAGE_KEY,
  resolveLocalStorageSnapshot
} from '../../domain/progress/storageSafetyDomain.js';
import { clearMasteryStateStorage } from '../progress/masteryPersistenceService.js';
import { clearStudyTrackingStorage } from '../progress/studyTrackingPersistenceService.js';

// Only read explicitly owned values. Unknown keys and secrets never enter a snapshot.
const additional = new Set(['prolingo_audio_download_history_v1', 'prolingo_text_identity_v1']);
const secret = new Set(['gemini_api_key', 'prolingo_gemini_byok_key_v1']);
const scan = storage => {
  const entries = [];
  let incomplete = false;
  try {
    const length = storage.length;
    if (!Number.isSafeInteger(length) || typeof storage.key !== 'function') throw Error();
    for (let i = 0; i < length; i++) {
      const key = storage.key(i);
      if (key == null) { incomplete = true; continue; }
      const category = classifyProLingoStorageKey(key);
      if (category === 'otherOrigin' || secret.has(key) || (category === 'otherProLingo' && !additional.has(key))) continue;
      const value = storage.getItem(key);
      if (value === null) incomplete = true;
      else entries.push({ key, value });
    }
    return { status: incomplete || length !== storage.length ? 'partial' : 'ok', entries };
  } catch {
    return { status: entries.length ? 'partial' : 'storage_unavailable', entries };
  }
};

export const readStorageEntries = storage => scan(storage).entries;

export const inspectProLingoStorage = ({ storage } = {}) => {
  const { status, entries } = scan(storage);
  const snapshot = resolveLocalStorageSnapshot({ entries });
  if (status !== 'ok') snapshot.safety = null;
  return { status, snapshot };
};

export const estimateBrowserOriginStorage = async ({ navigatorObject } = {}) => {
  const estimate = navigatorObject?.storage?.estimate;
  if (typeof estimate !== 'function') return { status: 'unsupported', usage: null, quota: null };
  try {
    const result = await estimate.call(navigatorObject.storage);
    return {
      status: 'ok',
      usage: Number.isFinite(result?.usage) ? result.usage : null,
      quota: Number.isFinite(result?.quota) ? result.quota : null
    };
  } catch (error) {
    return { status: 'error', error, usage: null, quota: null };
  }
};

export const clearDatasetCacheStorage = ({ storage } = {}) => {
  if (!storage || typeof storage.removeItem !== 'function') {
    return { status: 'storage_unavailable', cleared: false, key: DECK_CACHE_STORAGE_KEY };
  }
  try {
    storage.removeItem(DECK_CACHE_STORAGE_KEY);
    return { status: 'ok', cleared: true, key: DECK_CACHE_STORAGE_KEY };
  } catch (error) {
    return { status: 'storage_error', cleared: false, key: DECK_CACHE_STORAGE_KEY, error };
  }
};

export const clearCsvMetadataStorage = ({ storage } = {}) => {
  if (!storage || typeof storage.removeItem !== 'function') {
    return { status: 'storage_unavailable', cleared: false, removedKeys: [] };
  }
  const { status, entries } = scan(storage);
  if (status !== 'ok') return { status, cleared: false, removedKeys: [] };
  const keys = entries
    .map(entry => entry.key)
    .filter(key => key.startsWith(CSV_METADATA_STORAGE_PREFIX));
  try {
    keys.forEach(key => storage.removeItem(key));
    return { status: 'ok', cleared: true, removedKeys: keys };
  } catch (error) {
    return { status: 'storage_error', cleared: false, removedKeys: [], error };
  }
};

export const clearMasteryProgressStorage = ({ storage } = {}) =>
  clearMasteryStateStorage({ storage });

export const clearStudyActivityStorage = ({ storage } = {}) =>
  clearStudyTrackingStorage({ storage });
