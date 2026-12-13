import { TEXT_IDENTITY_SCHEMA_VERSION } from '../../domain/text/textIdentityDomain.js';
import { TEXT_LIBRARY_DB_NAME, TEXT_LIBRARY_DB_VERSION, TEXT_LIBRARY_SCHEMA_VERSION, TEXT_LIBRARY_META_KEYS, TEXT_LIBRARY_STORES } from '../../constants/textDatabaseConstants.js';
import { bookRecoveryProof, exactRecoveryJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';
import { digestBookAudioBytes } from '../audio/bookQaAudioBytes.js';
import { PORTABLE_ZIP_LIMITS } from '../audio/textStructuredAudioZipArchiveService.js';
import { AUDIO_STAGING_DB_NAME, AUDIO_STAGING_DB_VERSION, AUDIO_STAGING_CUTOVER_STORE, initializeAudioStagingV1Stores } from './audioStagingIndexedDbService.js';
import { installBookSourceFence } from './bookSourceFence.js';
import { TEXT_IDENTITY_STORAGE_KEY } from './textIdentityPersistenceService.js';
import { TEXT_MAIN_READER_PREFERENCE_KEY } from './textMainReaderPreferenceService.js';
import { TEXT_STRUCTURED_PREFERENCE_STORAGE_KEY } from './textStructuredPreferenceService.js';
import { TEXT_STRUCTURED_AUDIO_GENERATION_PREFERENCE_KEY } from './textStructuredAudioGenerationPreferenceService.js';

const stores = Object.values(TEXT_LIBRARY_STORES);
const marker = 'bookSourceSeal';
const legacyOnlyMarker = 'legacyIdentitySourceSeal';
const archive = name => 'bookArchive_' + name;
const audioStores = ['audioMeta', 'audioBlob', 'batchSessions'];
const legacyKeys = [TEXT_IDENTITY_STORAGE_KEY, TEXT_MAIN_READER_PREFERENCE_KEY,
  TEXT_STRUCTURED_PREFERENCE_STORAGE_KEY, TEXT_STRUCTURED_AUDIO_GENERATION_PREFERENCE_KEY];
const assert = (condition, message) => { if (!condition) throw Error(message); };
const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const openExisting = async name => {
  const request = indexedDB.open(name);
  let absent = false;
  request.onupgradeneeded = () => {
    absent = true;
    request.transaction.abort();
  };
  try { return await requestResult(request); }
  catch (error) { if (absent) return null; throw error; }
};
const readRows = (tx, keys, physical = key => key) => Promise.all(keys.map(async key =>
  [key, await requestResult(tx.objectStore(physical(key)).getAll())])).then(Object.fromEntries);
// Probe the Text namespace only. A Table-only Staging database is normal.
// Keys and counts suffice here. Never materialize audio or create a store.
export async function hasLegacySource() {
  if (typeof indexedDB.databases !== 'function') throw Error('This browser cannot verify Book storage before setup.');
  if (localStorage.getItem(TEXT_IDENTITY_STORAGE_KEY) !== null) return true;
  const names = new Set((await indexedDB.databases()).map(row => row.name));
  if (names.has(TEXT_LIBRARY_DB_NAME)) return true;
  if (!names.has(AUDIO_STAGING_DB_NAME)) return false;
  const db = await openExisting(AUDIO_STAGING_DB_NAME);
  try {
    if (!db || db.version !== AUDIO_STAGING_DB_VERSION) return true;
    const tx = db.transaction(audioStores);
    const counts = await Promise.all([
      requestResult(tx.objectStore('audioMeta').index('mode').count('text')),
      requestResult(tx.objectStore('audioBlob').count(IDBKeyRange.bound('text|', 'text|\uffff'))),
      requestResult(tx.objectStore('batchSessions').index('mode').count('text'))
    ]);
    return counts.some(Boolean);
  } finally { db?.close(); }
}

// Classification grants no write authority. Inspect only existing V1 metadata.
export async function classifyLegacyBookSource() {
  let db;
  try {
    const identity = localStorage.getItem(TEXT_IDENTITY_STORAGE_KEY);
    const exists = (await indexedDB.databases()).some(row => row.name === TEXT_LIBRARY_DB_NAME);
    if (!exists) {
      if (identity === null) return 'source-review';
      const parsed = JSON.parse(identity);
      return parsed?.schemaVersion === TEXT_IDENTITY_SCHEMA_VERSION && Array.isArray(parsed.items)
        && typeof parsed.rawContent === 'string' && Number.isSafeInteger(parsed.highWater) && parsed.highWater >= 0
        ? 'migration-required' : 'source-review';
    }
    db = await openExisting(TEXT_LIBRARY_DB_NAME);
    if (!db || db.version !== TEXT_LIBRARY_DB_VERSION || db.objectStoreNames.length !== stores.length
      || !stores.every(key => db.objectStoreNames.contains(key))) {
      return 'source-review';
    }
    const meta = db.transaction('meta').objectStore('meta');
    const { SCHEMA_VERSION, INITIALIZED, ACTIVE_DOCUMENT_ID, ID_COUNTERS } = TEXT_LIBRARY_META_KEYS;
    const [schema, initialized, active, counters] = await Promise.all(
      [SCHEMA_VERSION, INITIALIZED, ACTIVE_DOCUMENT_ID, ID_COUNTERS].map(key => requestResult(meta.get(key))));
    return schema?.value === TEXT_LIBRARY_SCHEMA_VERSION && initialized?.value === true && active
      && counters?.value && typeof counters.value === 'object' && !Array.isArray(counters.value)
      ? 'migration-required' : 'source-review';
  } catch { return 'source-review'; }
  finally { db?.close(); }
}

const readText = async () => {
  const db = await openExisting(TEXT_LIBRARY_DB_NAME);
  if (!db) return { sealed: false, rows: { legacyOnly: true } };
  try {
    if (db.version === TEXT_LIBRARY_DB_VERSION + 1 && db.objectStoreNames.length === 1
      && db.objectStoreNames.contains(legacyOnlyMarker)) return { sealed: true, rows: { legacyOnly: true } };
    const sealed = db.version === TEXT_LIBRARY_DB_VERSION + 1 && db.objectStoreNames.contains(marker);
    const expected = sealed ? [...stores.map(archive), marker] : stores;
    assert((sealed || db.version === TEXT_LIBRARY_DB_VERSION)
      && exactRecoveryJson([...db.objectStoreNames].sort()) === exactRecoveryJson([...expected].sort()), 'Unexpected legacy Text storage layout');
    const names = sealed ? stores.map(archive) : stores;
    return { sealed, rows: await readRows(db.transaction(names), stores, sealed ? archive : undefined) };
  } finally { db.close(); }
};
const readAudio = async () => {
  const db = await openExisting(AUDIO_STAGING_DB_NAME);
  if (!db) return { sealed: false, audio: { audioMeta: [], audioBlob: [], batchSessions: [] } };
  try {
    const sealed = db.version === AUDIO_STAGING_DB_VERSION + 1 && db.objectStoreNames.contains(AUDIO_STAGING_CUTOVER_STORE);
    assert(sealed || db.version === AUDIO_STAGING_DB_VERSION, 'Unexpected shared Staging version');
    const tx = db.transaction(audioStores);
    const [audioMeta, audioBlob, batchSessions] = await Promise.all([
      requestResult(tx.objectStore('audioMeta').index('mode').getAll('text')),
      requestResult(tx.objectStore('audioBlob').getAll(IDBKeyRange.bound('text|', 'text|\uffff'))),
      requestResult(tx.objectStore('batchSessions').index('mode').getAll('text'))
    ]);
    return { sealed, audio: { audioMeta, audioBlob, batchSessions } };
  } finally { db.close(); }
};
export const digestLegacyBookAudio = async rows => {
  const { bytes, entry, entries } = PORTABLE_ZIP_LIMITS;
  assert(rows.length < entries && rows.every(({ blob }) => blob instanceof Blob && blob.size <= entry)
    && rows.reduce((sum, { blob }) => sum + blob.size, 0) <= bytes, 'Legacy recordings exceed the tested checkpoint bounds');
  const digests = [];
  for (const { id, blob } of rows) digests.push([id, await digestBookAudioBytes(await blob.arrayBuffer())]);
  return digests;
};

export const captureLegacyBookSource = async () => {
  const text = await readText();
  const preferences = legacyKeys.map(key => [key, localStorage.getItem(key)]);
  assert(!text.rows.legacyOnly || preferences[0][1] !== null, 'No V1 Text or Legacy identity source exists');
  const { sealed: audioSealed, audio } = await readAudio();
  const digests = await digestLegacyBookAudio(audio.audioBlob);
  assert(bookRecoveryProof((await readText()).rows) === bookRecoveryProof(text.rows)
    && preferences.every(([key, raw]) => localStorage.getItem(key) === raw), 'Legacy Text or settings changed during capture');
  return { rows: { ...text.rows, digests }, preferences, audio, textSealed: text.sealed, audioSealed };
};

export const fenceLegacyBookSource = async (checkpoint, verify) => {
  const { digests, ...legacyRows } = checkpoint.rows;
  const expectedText = bookRecoveryProof(legacyRows);
  const text = await readText();
  if (!text.sealed) await installBookSourceFence({
    name: TEXT_LIBRARY_DB_NAME, version: TEXT_LIBRARY_DB_VERSION, label: 'V1 Text',
    async apply(db, tx, oldVersion) {
      if (legacyRows.legacyOnly && oldVersion === 0) {
        db.createObjectStore(legacyOnlyMarker);
        return;
      }
      assert(oldVersion === TEXT_LIBRARY_DB_VERSION && bookRecoveryProof(await readRows(tx, stores)) === expectedText,
        'Legacy Text changed before sealing');
      for (const name of stores) tx.objectStore(name).name = archive(name);
      db.createObjectStore(marker);
    }
  });
  await verify();
  const staging = await readAudio();
  if (!staging.sealed) await installBookSourceFence({
    name: AUDIO_STAGING_DB_NAME, version: AUDIO_STAGING_DB_VERSION, label: 'legacy Staging',
    apply(db, _tx, oldVersion) {
      assert(oldVersion === AUDIO_STAGING_DB_VERSION || (oldVersion === 0 && !digests.length
        && !checkpoint.audio.audioMeta.length && !checkpoint.audio.batchSessions.length), 'Legacy Staging changed before sealing');
      if (oldVersion === 0) initializeAudioStagingV1Stores(db);
      db.createObjectStore(AUDIO_STAGING_CUTOVER_STORE);
    }
  });
  const sealed = await verify();
  assert(sealed.textSealed && sealed.audioSealed, 'Legacy Book fences have not settled');
};
