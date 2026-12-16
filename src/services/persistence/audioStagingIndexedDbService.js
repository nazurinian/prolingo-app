import { withTableWriter, readDecks } from './tableWriter.js';
import { sharedContent, projectPriorReceipts } from '../../domain/audio/tableCompatibility.js';
import { parseTableRecords } from '../../utils/csvUtils.js';
import { digest } from './tableLibrary.js';
import { tableOperation } from '../audio/tableOperation.js';
const DB_NAME = 'prolingo_audio_staging_v1';
const DB_VERSION = 1;
const META_STORE = 'audioMeta';
const BLOB_STORE = 'audioBlob';
const BATCH_STORE = 'batchSessions';
const HOT_CACHE_LIMIT = 12;

const clean = value => String(value ?? '').trim();
const lower = value => clean(value).toLowerCase();
const upper = value => clean(value).toUpperCase();
const safeMode = value => clean(value) || 'table';

const resolveScopeToken = ({ mode = 'table', vocabId = null, bookId = null } = {}) => {
  if (safeMode(mode) !== 'table') return 'unscoped';
  const vocab = upper(vocabId);
  if (vocab) return `vocab:${vocab}`;
  const book = upper(bookId);
  if (book) return `book:${book}`;
  return 'unscoped';
};

export const AUDIO_STAGING_DB_NAME = DB_NAME;
export const AUDIO_STAGING_DB_VERSION = DB_VERSION;
export const AUDIO_STAGING_CUTOVER_VERSION = 2;
export const AUDIO_STAGING_CUTOVER_STORE = 'bookSourceSeal';

export const buildAudioStagingId = ({ mode = 'table', mapKey, engine, voiceId, vocabId = null, bookId = null }) => [
  safeMode(mode),
  resolveScopeToken({ mode, vocabId, bookId }),
  clean(mapKey),
  lower(engine) || 'unknown-engine',
  lower(voiceId) || 'unknown-voice'
].join('|');

export const initializeAudioStagingV1Stores = db => {
  if (!db.objectStoreNames.contains(META_STORE)) {
    const meta = db.createObjectStore(META_STORE, { keyPath: 'id' });
    meta.createIndex('mode', 'mode', { unique: false });
    meta.createIndex('mapKey', 'mapKey', { unique: false });
    meta.createIndex('batchSessionId', 'batchSessionId', { unique: false });
    meta.createIndex('hasBlob', 'hasBlob', { unique: false });
  }
  if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE, { keyPath: 'id' });
  if (!db.objectStoreNames.contains(BATCH_STORE)) {
    const batch = db.createObjectStore(BATCH_STORE, { keyPath: 'id' });
    batch.createIndex('mode', 'mode', { unique: false });
    batch.createIndex('createdAt', 'createdAt', { unique: false });
  }
};

const openDb = () => new Promise((resolve, reject) => {
  if (typeof indexedDB === 'undefined') {
    reject(new Error('IndexedDB is not available.'));
    return;
  }
  const request = indexedDB.open(DB_NAME, DB_VERSION);
  request.onupgradeneeded = () => initializeAudioStagingV1Stores(request.result);
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => {
    if (request.error?.name !== 'VersionError') {
      reject(request.error || new Error('Failed to open Audio Staging database.'));
      return;
    }
    // Activation upgrades the pinned old clients out of shared Staging. Table
    // keeps the same database, rows and indexes under the explicit new marker.
    const compatible = indexedDB.open(DB_NAME);
    compatible.onupgradeneeded = () => compatible.transaction.abort();
    compatible.onerror = () => reject(compatible.error);
    compatible.onsuccess = () => {
      const db = compatible.result;
      if (db.version === AUDIO_STAGING_CUTOVER_VERSION
          && [META_STORE, BLOB_STORE, BATCH_STORE, AUDIO_STAGING_CUTOVER_STORE].every(name => db.objectStoreNames.contains(name))) {
        resolve(db);
      } else {
        db.close();
        reject(Error('Unrecognized Audio Staging version'));
      }
    };
  };
});

const waitRequest = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('IndexedDB request failed.'));
});

const waitTransaction = tx => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
  tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
});

export const putAudioStagingBlob = async ({
  mode = 'table', mapKey, part = null, engine = null, voiceId = null, filename = null,
  mimeType = null, blob, stableId = null, vocabId = null, displayId = null, bookId = null,
  batchSessionId = null, metadata = null
}) => {
  if (!(blob instanceof Blob)) throw new Error('Audio Staging requires a Blob.');
  const address = buildAudioStagingId({ mode, mapKey, engine, voiceId, vocabId, bookId });
  // Immutable Table publication. Existing rows and Text RF addressing stay untouched.
  const publication = mode === 'table' ? crypto.randomUUID() : null;
  const id = publication ? address + '|' + publication : address;
  // Hash outside the transaction. Book and pre-publication records keep their original contract.
  const binarySha256 = publication ? await digest(await blob.arrayBuffer()) : null;
  const now = Date.now();
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite');
    const metaStore = tx.objectStore(META_STORE);
    const blobStore = tx.objectStore(BLOB_STORE);
    const previous = await waitRequest(metaStore.get(id));
    const record = {
      ...(previous || {}),
      id,
      mode: safeMode(mode),
      mapKey: clean(mapKey),
      part: part || previous?.part || null,
      engine: engine || previous?.engine || null,
      voiceId: voiceId || previous?.voiceId || null,
      filename: filename || previous?.filename || null,
      mimeType: mimeType || blob.type || previous?.mimeType || null,
      size: Number(blob.size || 0),
      stableId: stableId || previous?.stableId || null,
      vocabId: vocabId || previous?.vocabId || null,
      displayId: Number.isFinite(Number(displayId)) ? Number(displayId) : (previous?.displayId ?? null),
      bookId: bookId || previous?.bookId || null,
      batchSessionId: batchSessionId || previous?.batchSessionId || null,
      hasBlob: true,
      status: 'staged',
      createdAt: previous?.createdAt || now,
      updatedAt: now,
      metadata: { ...(previous?.metadata || {}), ...(metadata || {}) }
    };
    if (publication) {
      record.publication = publication;
      record.binarySha256 = binarySha256;
      metaStore.add(record);
      blobStore.add({ id, blob });
    } else {
      metaStore.put(record);
      blobStore.put({ id, blob });
    }
    await waitTransaction(tx);
    return record;
  } finally {
    db.close();
  }
};

export const listAudioStagingMetadata = async ({ mode = null, includeReleased = true } = {}) => {
  const db = await openDb();
  try {
    const tx = db.transaction(META_STORE, 'readonly');
    const store = tx.objectStore(META_STORE);
    // When a mode is known, use the existing IndexedDB mode index instead of
    // materialising every Table + Text staging metadata record in memory.
    const rows = await waitRequest(mode ? store.index('mode').getAll(safeMode(mode)) : store.getAll());
    return (rows || [])
      .filter(row => includeReleased || row?.hasBlob)
      .sort((a, b) => Number(a?.createdAt || 0) - Number(b?.createdAt || 0));
  } finally {
    db.close();
  }
};

export const getAudioStagingMetadata = async id => {
  const db = await openDb();
  try {
    return await waitRequest(db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(id));
  } finally {
    db.close();
  }
};

export const getAudioStagingBlob = async id => {
  const db = await openDb();
  try {
    const row = await waitRequest(db.transaction(BLOB_STORE, 'readonly').objectStore(BLOB_STORE).get(id));
    return row?.blob || null;
  } finally {
    db.close();
  }
};

export const patchAudioStagingMetadata = async (id, patch = {}) => {
  const db = await openDb();
  try {
    const tx = db.transaction(META_STORE, 'readwrite');
    const store = tx.objectStore(META_STORE);
    const previous = await waitRequest(store.get(id));
    if (!previous) {
      await waitTransaction(tx);
      return null;
    }
    const next = { ...previous, ...patch, updatedAt: Date.now(), metadata: { ...(previous.metadata || {}), ...(patch.metadata || {}) } };
    store.put(next);
    await waitTransaction(tx);
    return next;
  } finally {
    db.close();
  }
};

export const markAudioStagingExported = async (ids, { kind = 'zip', sessionId = null, filename = null } = {}) => {
  const list = [...new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean))];
  if (!list.length) return [];
  const db = await openDb();
  const now = Date.now();
  const updated = [];
  try {
    const tx = db.transaction(META_STORE, 'readwrite');
    const store = tx.objectStore(META_STORE);
    for (const id of list) {
      const previous = await waitRequest(store.get(id));
      if (!previous) continue;
      const exportKey = kind === 'mp3' ? 'mp3ExportedAt' : 'zipExportedAt';
      const next = {
        ...previous,
        [exportKey]: now,
        lastExportKind: kind,
        lastExportFilename: filename || previous.lastExportFilename || null,
        lastExportSessionId: sessionId || previous.lastExportSessionId || null,
        updatedAt: now
      };
      store.put(next);
      updated.push(next);
    }
    await waitTransaction(tx);
    return updated;
  } finally {
    db.close();
  }
};

/** Read raw metadata + blob rows for rollback snapshotting before overwrite. */
export const getAudioStagingSnapshotBySpec = async spec => {
  const id = buildAudioStagingId(spec || {});
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE], 'readonly');
    const [meta, blobRow] = await Promise.all([
      waitRequest(tx.objectStore(META_STORE).get(id)),
      waitRequest(tx.objectStore(BLOB_STORE).get(id))
    ]);
    await waitTransaction(tx);
    return { id, meta: meta || null, blobRow: blobRow || null };
  } finally {
    db.close();
  }
};

/** Delete staging metadata and binary blobs for the given record IDs (e.g. failed import rollback). */
export const deleteAudioStagingRecordsByIds = async ids => {
  const list = [...new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean))];
  if (!list.length) return 0;
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite');
    const metaStore = tx.objectStore(META_STORE);
    const blobStore = tx.objectStore(BLOB_STORE);
    for (const id of list) {
      metaStore.delete(id);
      blobStore.delete(id);
    }
    await waitTransaction(tx);
    clearAudioStagingRuntimeCacheForIds(list);
    return list.length;
  } finally {
    db.close();
  }
};

/** Restore previously snapshotted staging metadata + binary blob rows on rollback. */
export const restoreAudioStagingSnapshotRecords = async snapshots => {
  const list = (Array.isArray(snapshots) ? snapshots : []).filter(item => item?.id);
  if (!list.length) return 0;
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite');
    const metaStore = tx.objectStore(META_STORE);
    const blobStore = tx.objectStore(BLOB_STORE);
    for (const entry of list) {
      if (!entry.meta) {
        metaStore.delete(entry.id);
        blobStore.delete(entry.id);
        continue;
      }
      metaStore.put(entry.meta);
      if (entry.blobRow) blobStore.put(entry.blobRow);
      else blobStore.delete(entry.id);
    }
    await waitTransaction(tx);
    clearAudioStagingRuntimeCacheForIds(list.map(entry => entry.id));
    return list.length;
  } finally {
    db.close();
  }
};

const objectUrlCache = new Map();
const peers = typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('prolingo-table-released') : null;
const observers = new Set();
export function observeTableRelease(listener) {
  observers.add(listener);
  return () => observers.delete(listener);
}
function invalidate(ids) {
  clearAudioStagingRuntimeCacheForIds(ids);
  for (const listener of observers) listener(new Set(ids));
}
if (peers) peers.onmessage = async ({ data }) => {
  if (!Array.isArray(data)) return;
  // Treat messages as hints. Never revoke a still-live publication.
  const ids = data.filter(id => typeof id === 'string' && id.startsWith('table|'));
  const missing = await withTableStores(async (meta, blobs) => {
    const keys = await Promise.all(ids.map(id => waitRequest(blobs.getKey(id))));
    return ids.filter((id, i) => !keys[i]);
  });
  if (missing.length) invalidate(missing);
};
export const sharedStagingUsage = () => ({ count: objectUrlCache.size, capacity: { entries: HOT_CACHE_LIMIT } });
const touchCache = id => {
  const entry = objectUrlCache.get(id);
  if (!entry) return;
  objectUrlCache.delete(id);
  objectUrlCache.set(id, entry);
};
const trimCache = () => {
  while (objectUrlCache.size > HOT_CACHE_LIMIT) {
    const [id, entry] = objectUrlCache.entries().next().value || [];
    if (!id) break;
    try { URL.revokeObjectURL(entry.url); } catch { /* noop */ }
    objectUrlCache.delete(id);
  }
};

export const getAudioStagingObjectUrl = async stagingRecordOrId => {
  const id = typeof stagingRecordOrId === 'string' ? stagingRecordOrId : stagingRecordOrId?.id;
  if (!id) return null;
  const blob = objectUrlCache.has(id) ? null : await getAudioStagingBlob(id);
  // The last asynchronous step before cache publication also checks warm hits.
  if (id.startsWith('table|') && !(await hasStagedBinary(id))) {
    invalidate([id]);
    return null;
  }
  const cached = objectUrlCache.get(id);
  if (cached?.url) {
    touchCache(id);
    return cached.url;
  }
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(id, { url, createdAt: Date.now() });
  trimCache();
  return url;
};

export const clearAudioStagingRuntimeCache = () => {
  objectUrlCache.forEach(entry => {
    try { if (entry?.url) URL.revokeObjectURL(entry.url); } catch { /* noop */ }
  });
  objectUrlCache.clear();
};

// Scoped cache release keeps Table/Text runtime ownership isolated while both
// modes share the same binary staging database and bounded ObjectURL cache.
export const clearAudioStagingRuntimeCacheForMode = (mode = 'table') => {
  const prefix = `${safeMode(mode)}|`;
  [...objectUrlCache.entries()].forEach(([id, entry]) => {
    if (!String(id || '').startsWith(prefix)) return;
    try { if (entry?.url) URL.revokeObjectURL(entry.url); } catch { /* noop */ }
    objectUrlCache.delete(id);
  });
};

export const clearAudioStagingRuntimeCacheForIds = ids => {
  [...new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean))].forEach(id => {
    const entry = objectUrlCache.get(id);
    if (entry?.url) {
      try { URL.revokeObjectURL(entry.url); } catch { /* noop */ }
    }
    objectUrlCache.delete(id);
  });
};

async function withTableStores(read) {
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE], 'readonly');
    return await read(tx.objectStore(META_STORE), tx.objectStore(BLOB_STORE));
  } finally { db.close(); }
}

export function currentTableSelection(rows) {
  return withTableStores(async (meta, blobs) => {
    const matches = await Promise.all(rows.map(async row => {
      const current = await waitRequest(meta.get(row.id));
      return current?.mode === 'table' && current.hasBlob && JSON.stringify(current) === JSON.stringify(row)
        && Boolean(await waitRequest(blobs.getKey(row.id)));
    }));
    return matches.every(Boolean);
  });
}

// Only this entry point can override historical (settled) references.
// Capture the reviewed metadata before waiting for either lock.
export function releaseReviewedTableAudio(rows) {
  const reviewed = new Map(rows.map(row => [row.id, JSON.stringify(row)]));
  return tableOperation(() => release([...reviewed.keys()], {
    reviewed, reason: 'reviewed-table-release'
  }), { release: true });
}

export async function releaseAudioStagingBlobs(ids, { reason, tableOwner } = {}) {
  if (tableOwner === undefined) return release(ids,{reason});
  // Read both saved and draft rows under the Table lock. Keep ordinary
  // single-owner releases available, but never release a shared slot here.
  return withTableWriter(async ()=>{
    const decks = readDecks();
    const sharedKeys = sharedContent(decks,parseTableRecords);
    const targets = new Set(Array.isArray(ids) ? ids : [ids]);
    const rows = (await listAudioStagingMetadata({mode:'table',includeReleased:false})).filter(r=>targets.has(r.id));
    const protectedIds = new Set(projectPriorReceipts(rows,decks,parseTableRecords)
      .filter(r=>sharedKeys.has(r.metadata?.content)).map(r=>r.id));
    return release([...targets].filter(id=>!protectedIds.has(id)),{reason,tableOwner});
  });
}
async function release(ids, { reason = 'manual-release', tableOwner, reviewed }) {
  const list = [...new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean))];
  if (!list.length) return 0;
  const db = await openDb();
  const removed = [];
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE, BATCH_STORE], 'readwrite');
    const metaStore = tx.objectStore(META_STORE);
    const blobStore = tx.objectStore(BLOB_STORE);
    const sessions = !reviewed && tableOwner === undefined ? [] : await waitRequest(tx.objectStore(BATCH_STORE).getAll());
    const active = sessions.filter(s => s.status?.startsWith('running') || s.status === 'interrupted');
    const activeOwners = new Set(active.map(s => s.id));
    const protectedIds = new Set(active
      .flatMap(s => [...(s.audioIds || []), ...(s.outcomes || []).map(outcome => outcome.id)]));
    const shared = new Set(sessions.filter(s => s.id !== tableOwner).flatMap(s => s.audioIds || []));
    for (const id of list) {
      const previous = await waitRequest(metaStore.get(id));
      if (!previous?.hasBlob) continue;
      if (reviewed) {
        if (activeOwners.has(previous.batchSessionId) || previous.mode !== 'table' || !id.startsWith('table|') || protectedIds.has(id)
          || reviewed.get(id) !== JSON.stringify(previous)
          || (previous.publication && !id.endsWith('|' + previous.publication))
          || !(await waitRequest(blobStore.getKey(id)))) continue;
      } else if (previous.mode === 'table') {
        if (tableOwner === undefined || previous.batchSessionId !== tableOwner || !previous.publication
          || !id.endsWith('|' + previous.publication) || !previous.metadata?.render || shared.has(id)) continue;
      } else if (tableOwner !== undefined) continue;
      blobStore.delete(id);
      metaStore.put({ ...previous, hasBlob: false, status: 'released', releaseReason: reason, releasedAt: Date.now(), updatedAt: Date.now() });
      removed.push(id);
    }
    await waitTransaction(tx);
    if (removed.length && (reviewed || tableOwner !== undefined)) {
      invalidate(removed);
      peers?.postMessage(removed);
    } else clearAudioStagingRuntimeCacheForIds(removed);
    return removed.length;
  } finally {
    db.close();
  }
};

export const clearAudioStagingForMode = async (mode = 'table', { clearHistory = false } = {}) => {
  // Table publication deletion always requires a specific owner and the media lock.
  if (safeMode(mode) === 'table') return { status: 'protected', released: 0, deletedMetadata: 0 };
  const rows = await listAudioStagingMetadata({ mode, includeReleased: true });
  if (!rows.length) return { released: 0, deletedMetadata: 0 };
  const ids = rows.map(row => row.id);
  if (!clearHistory) return { released: await releaseAudioStagingBlobs(ids, { reason: 'clear-mode-staging' }), deletedMetadata: 0 };
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE, BLOB_STORE], 'readwrite');
    const metaStore = tx.objectStore(META_STORE);
    const blobStore = tx.objectStore(BLOB_STORE);
    ids.forEach(id => { metaStore.delete(id); blobStore.delete(id); });
    await waitTransaction(tx);
    clearAudioStagingRuntimeCacheForIds(ids);
    clearAudioStagingRuntimeCacheForMode(mode);
    return { released: ids.length, deletedMetadata: ids.length };
  } finally {
    db.close();
  }
};

export const saveAudioBatchSession = async session => {
  if (!session?.id) throw new Error('Batch Session requires an id.');
  const db = await openDb();
  try {
    const tx = db.transaction(BATCH_STORE, 'readwrite');
    const store = tx.objectStore(BATCH_STORE);
    const previous = await waitRequest(store.get(session.id));
    const now = Date.now();
    const next = {
      ...(previous || {}),
      ...session,
      mode: session.mode || previous?.mode || 'table',
      createdAt: previous?.createdAt || session.createdAt || now,
      updatedAt: now
    };
    store.put(next);
    await waitTransaction(tx);
    return next;
  } finally {
    db.close();
  }
};

export const listAudioBatchSessions = async ({ mode = null } = {}) => {
  const db = await openDb();
  try {
    const rows = await waitRequest(db.transaction(BATCH_STORE, 'readonly').objectStore(BATCH_STORE).getAll());
    return (rows || [])
      .filter(row => !mode || row?.mode === mode)
      .sort((a, b) => Number(b?.createdAt || 0) - Number(a?.createdAt || 0));
  } finally {
    db.close();
  }
};

export const deleteAudioBatchSession = async id => {
  const db = await openDb();
  try {
    const tx = db.transaction(BATCH_STORE, 'readwrite');
    tx.objectStore(BATCH_STORE).delete(id);
    await waitTransaction(tx);
    return true;
  } finally {
    db.close();
  }
};

export const getAudioOriginStorageEstimate = async () => {
  try {
    if (!navigator?.storage?.estimate) return null;
    const estimate = await navigator.storage.estimate();
    const usage = Number(estimate?.usage || 0);
    const quota = Number(estimate?.quota || 0);
    return { usage, quota, available: Math.max(0, quota - usage), ratio: quota > 0 ? usage / quota : 0 };
  } catch {
    return null;
  }
};

export const requestPersistentAudioStorage = async () => {
  try {
    if (!navigator?.storage?.persist) return false;
    return Boolean(await navigator.storage.persist());
  } catch {
    return false;
  }
};

export async function hasStagedBinary(id) {
  const db = await openDb();
  try {
    return Boolean(await waitRequest(db.transaction(BLOB_STORE).objectStore(BLOB_STORE).getKey(id)));
  } finally { db.close(); }
}

// A matching slot is never a publication receipt. Only this job's immutable records
// can fill gaps between successful commits and the last outcome checkpoint.
export async function recoverInterruptedAudioBatchSessions({ mode = 'table' } = {}) {
  const result = await tableOperation(async () => {
    const sessions = await listAudioBatchSessions({ mode });
    const unfinished = sessions.filter(s => s.status?.startsWith('running') || s.status === 'interrupted');
    if (!unfinished.length || mode !== 'table') return sessions;
    const receipts = new Map();
    for (const row of await listAudioStagingMetadata({ mode, includeReleased: false })) {
      if (row.batchSessionId && row.publication && row.metadata?.render)
        receipts.set(row.batchSessionId + ':' + row.metadata.render, row);
    }
    for (const session of unfinished) {
      if (session.outcomes) {
        session.requestedSpecs.forEach((spec, i) => {
          const row = receipts.get(session.id + ':' + spec.render);
          if (row) session.outcomes[i] = { state: 'generated', id: row.id };
          else if (session.outcomes[i]?.state === 'inFlight') session.outcomes[i] = { state: 'cancelled' };
        });
        session.audioIds = session.outcomes.map(row => row.id).filter(Boolean);
        session.generatedCount = session.outcomes.filter(row => row.state === 'generated').length;
        session.stagedCount = session.audioIds.length;
      }
      session.status = 'interrupted-recovered';
      session.recoveredAt = Date.now();
      await saveAudioBatchSession(session);
    }
    return sessions;
  });
  return Array.isArray(result) ? result : listAudioBatchSessions({ mode });
}

export const clearAudioStagingExportHistoryForMode = async (mode = 'table') => {
  const rows = await listAudioStagingMetadata({ mode, includeReleased: true });
  if (!rows.length) return 0;
  const db = await openDb();
  let cleared = 0;
  try {
    const tx = db.transaction(META_STORE, 'readwrite');
    const store = tx.objectStore(META_STORE);
  for (const snapshot of rows) {
    // A peer may have released the binary since enumeration. Never restore stale metadata.
    const row = await waitRequest(store.get(snapshot.id));
    if (!(row?.mp3ExportedAt || row?.zipExportedAt || row?.lastExportKind || row?.lastExportFilename || row?.lastExportSessionId)) continue;
      const next = { ...row };
      delete next.mp3ExportedAt;
      delete next.zipExportedAt;
      delete next.lastExportKind;
      delete next.lastExportFilename;
      delete next.lastExportSessionId;
      next.updatedAt = Date.now();
      store.put(next);
      cleared += 1;
    }
    await waitTransaction(tx);
    return cleared;
  } finally {
    db.close();
  }
};

// Restore only missing Table publications. Never replace an existing key
// (including a Text key), upgrade the database, or change the Book seal.
export async function importTableStaging(rows, sessions, binaries) {
  if (!rows.length && !sessions.length) return;
  const db = await openDb();
  try {
    const tx = db.transaction([META_STORE,BLOB_STORE,BATCH_STORE], 'readwrite');
    const done = waitTransaction(tx);
    try {
      for (const { record, digest } of rows) {
        if (record.mode !== 'table' || !record.id.startsWith('table|')) throw Error('Invalid Table staging scope.');
        tx.objectStore(META_STORE).add(record);
        if (record.hasBlob) tx.objectStore(BLOB_STORE).add({ id:record.id, blob:binaries.get(digest) });
      }
      for (const session of sessions) {
        if (session.mode !== 'table') throw Error('Invalid batch scope.');
        tx.objectStore(BATCH_STORE).add(session);
      }
    } catch (error) {
      tx.abort();
      await done.catch(() => {});
      throw error;
    }
    await done;
  } finally { db.close(); }
}
