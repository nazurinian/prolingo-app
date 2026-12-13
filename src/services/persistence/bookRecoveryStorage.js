import { TEXT_LIBRARY_META_KEYS } from '../../constants/textDatabaseConstants.js';
import { readBookAudioPackages } from '../../domain/text/bookQaAudioPackageDomain.js';
import { isBookQaWorkspace } from '../../domain/text/bookQaCapabilities.js';
import { bookCheckpointProof, exactRecoveryJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';
import { collectBookPortableReferences, listBookPortableTargets } from '../../domain/text/bookPortableAudioDomain.js';
import { connectProductionBook } from '../bookQaSessionService.js';
import { initializeAudioStagingV1Stores } from './audioStagingIndexedDbService.js';
import { BOOK_PLAYBACK_PREFERENCE_PREFIXES, createBookProductionPreferences } from './bookProductionPreferences.js';
import { deriveBookQaAudioStagingName } from './bookQaAudioStagingService.js';
import { listBookRecordingBindings, rekeyBookCheckpoint, verifyPreferences, verifyAudio } from './bookRecoveryVerification.js';
import { createProductionBookStore, validateBookRecoveryRows } from './textDataManagementPersistenceService.js';

const stores = ['audioMeta', 'audioBlob', 'batchSessions'];
const assert = (condition, message) => { if (!condition) throw Error(message); };
const result = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

const readAudio = async (library, required = false) => {
  const open = indexedDB.open(deriveBookQaAudioStagingName(library));
  let absent = false;
  open.onupgradeneeded = () => {
    absent = true;
    open.transaction.abort();
  };
  let db;
  try { db = await result(open); }
  catch (error) {
    if (absent && !required) return { audioMeta: [], audioBlob: [], batchSessions: [] };
    throw error;
  }
  try {
    assert(db.version === 1 && db.objectStoreNames.length === stores.length, 'Unexpected Book audio stores');
    const tx = db.transaction(stores, 'readonly');
    return Object.fromEntries(await Promise.all(stores.map(async name => [name, await result(tx.objectStore(name).getAll())])));
  } finally { db.close(); }
};

const preferencesFor = (documents, records = []) => {
  const saved = new Map(records.map(({ prefix, uid, raw }) => [JSON.stringify([prefix, uid]), raw]));
  return documents.filter(isBookQaWorkspace)
    .flatMap(({ uid }) => BOOK_PLAYBACK_PREFERENCE_PREFIXES.map(prefix => ({
      prefix, uid, raw: saved.get(JSON.stringify([prefix, uid])) ?? null
    })));
};

const assemble = (library, rows, preferences, audio) => ({
  library, rows, preferences, audio, proof: bookCheckpointProof(rows, preferences, audio)
});

// Called under the production route's exclusive lock.
export const readBookCheckpoint = async (library, journal) => {
  const [rows, saved, audio] = await Promise.all([createProductionBookStore(library).readRecoveryRows(), journal.read(library), readAudio(library)]);
  assert(Array.isArray(saved), 'Book preference checkpoint is missing');
  return assemble(library, rows, preferencesFor(rows.documents, saved), audio);
};

const scopeToBook = (rows, audio) => {
  const documents = rows.documents.filter(isBookQaWorkspace);
  const legacy = rows.documents.filter(row => row.editorModel === 'legacy-line-v1');
  assert(documents.length + legacy.length === rows.documents.length, 'Unsupported Workspace type in the recovery source');
  const legacyIds = new Set(legacy.map(row => row.id));
  const bookIds = new Set(documents.map(row => row.id));
  const blocks = rows.blocks.filter(row => bookIds.has(row.documentId));
  const segments = rows.segments.filter(row => bookIds.has(row.documentId));
  const segmentIds = new Set(segments.map(row => row.id));
  for (const { entries } of audio.batchSessions) {
    assert(Array.isArray(entries) && entries.every(entry => !legacyIds.has(entry.target?.documentId)), 'A Book receipt refers to Legacy content');
  }
  const { LEGACY_MIGRATION, ACTIVE_DOCUMENT_ID, SOURCE_ATTACHMENTS, EXTERNAL_SOURCE_IMPORTS } = TEXT_LIBRARY_META_KEYS;
  const meta = rows.meta.filter(row => row.key !== LEGACY_MIGRATION).map(row => {
    if (row.key === ACTIVE_DOCUMENT_ID && legacyIds.has(row.value)) return { ...row, value: null };
    if (row.key === EXTERNAL_SOURCE_IMPORTS && legacy.length) {
      return { ...row, value: row.value.filter(item => !legacyIds.has(item.documentId)) };
    }
    if (row.key === SOURCE_ATTACHMENTS && legacy.length) {
      return { ...row, value: row.value.filter(item => {
        const targets = Object.values(item.idMap?.documents ?? {});
        const includesLegacy = targets.some(id => legacyIds.has(id));
        assert(!includesLegacy || targets.every(id => legacyIds.has(id)), 'A transfer attachment spans Book and Legacy');
        return !includesLegacy;
      }) };
    }
    return row;
  });
  return { ...rows, meta, documents, blocks, segments, contentUnits: rows.contentUnits.filter(row => bookIds.has(row.documentId)),
    audioVariants: rows.audioVariants.filter(row => segmentIds.has(row.segmentId)) };
};

export const readBookLibraryInformation = async (state, journal, hasAudio) => {
  const library = state.active.library;
  const [unscoped, saved, audio] = await Promise.all([
    createProductionBookStore(library).readRecoveryRows(), journal.read(library),
    hasAudio !== false ? readAudio(library, hasAudio) : { audioMeta: [], audioBlob: [], batchSessions: [] }
  ]);
  assert(Array.isArray(saved), 'Book preference records are unavailable');
  const rows = scopeToBook(unscoped, audio);
  const preferences = preferencesFor(rows.documents, saved).filter(row => row.raw !== null);
  return {
    workspaces: rows.documents.length,
    cards: rows.blocks.length,
    units: rows.contentUnits.length,
    sentences: rows.segments.length,
    bindings: listBookRecordingBindings(rows).length,
    presets: rows.documents.reduce((count, row) => count + readBookAudioPackages(row).length, 0),
    preferences: preferences.length,
    recordings: audio.audioBlob.length,
    audioBytes: audio.audioBlob.reduce((bytes, row) => bytes + row.blob.size, 0),
    recordBytes: new Blob([JSON.stringify({ rows, preferences, audioMeta: audio.audioMeta, batchSessions: audio.batchSessions })]).size,
    previous: Boolean(state.previous),
    retainedLegacy: Boolean(state.retainedLegacyLibrary || unscoped.documents.some(row => row.editorModel === 'legacy-line-v1'))
  };
};

export const bookArchiveFromCheckpoint = (checkpoint, { includePreferences = true } = {}) => {
  const { library, preferences, audio } = checkpoint;
  const rows = scopeToBook(checkpoint.rows, audio);
  const scopedPreferences = preferencesFor(rows.documents, includePreferences ? preferences : []);
  return { ...assemble(library, rows, scopedPreferences, audio), preferencesIncluded: includePreferences };
};

export const inspectBookCheckpoint = async checkpoint => {
  const { library, rows, preferences, audio, proof, preferencesIncluded } = checkpoint;
  deriveBookQaAudioStagingName(library);
  const { snapshot } = validateBookRecoveryRows(rows);
  assert(exactRecoveryJson(scopeToBook(rows, audio)) === exactRecoveryJson(rows), 'Full Book backup cannot contain Legacy records');
  assert(proof === bookCheckpointProof(rows, preferences, audio), 'Book checkpoint integrity differs');
  assert(preferencesIncluded !== false || preferences.every(row => row.raw === null), 'Unexpected settings in a backup without preferences');
  verifyPreferences(library, rows, preferences);
  const bindings = await verifyAudio(library, rows, audio);
  return { workspaces: snapshot.documents.length, cards: snapshot.blocks.length, sentences: snapshot.segments.length,
    recordings: bindings, preferences: preferences.filter(row => row.raw !== null).length };
};

const restoreAudio = async (library, audio) => {
  if (stores.every(name => !audio[name].length)) return;
  const open = indexedDB.open(deriveBookQaAudioStagingName(library), 1);
  let created = false;
  open.onupgradeneeded = event => {
    if (event.oldVersion !== 0) {
      open.transaction.abort();
      return;
    }
    created = true;
    initializeAudioStagingV1Stores(open.result);
  };
  const db = await result(open);
  try {
    assert(created, 'Book audio candidate already exists');
    const tx = db.transaction(stores, 'readwrite', { durability: 'strict' });
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error ?? Error('Book audio recovery write aborted'));
      for (const name of stores) for (const row of audio[name]) tx.objectStore(name).add(row);
    });
  } finally { db.close(); }
};

export const planBookCheckpointRestore = rekeyBookCheckpoint;

export const stageBookCheckpoint = async (checkpoint, library, journal, plan) => {
  const { rows, audio, proof } = plan;
  const store = createProductionBookStore(library);
  await store.initializeRecoveryRows(rows);
  await restoreAudio(library, audio);
  await journal.install(library, checkpoint.preferences);
  const restored = await readBookCheckpoint(library, journal);
  assert(restored.proof === proof, 'Restored Book candidate differs from the approved checkpoint');
  await inspectBookCheckpoint(restored);
  const storage = createBookProductionPreferences(library, journal);
  let book;
  try {
    await storage.reload();
    book = connectProductionBook(store.connect(() => { throw Error('Candidate is read-only during verification'); }), await store.loadState(), storage);
    const snapshot = book.session.getSnapshot();
    const refs = collectBookPortableReferences(snapshot, listBookPortableTargets(snapshot));
    for (const { entry, binary, state, trustedComposition } of refs) {
      if (!binary || !['current', 'other-profile'].includes(state) || (entry.descriptor.engine === 'derived' && !trustedComposition)) continue;
      const playback = await book.audio.readRuntime(entry, { withUrl: false });
      assert(playback.status === 'ready' && playback.binary.digest === binary.digest, 'A verified recording is unavailable through the Book reader');
    }
  } finally {
    book?.session.dispose();
    storage.dispose();
  }
  return proof;
};
