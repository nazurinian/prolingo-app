import { BOOK_ROUTE_DB, BOOK_PREFERENCES_DB, BOOK_WRITER_LOCK, isProductionBookLibrary } from './bookProductionNames.js';
import { deriveBookQaAudioStagingName } from './bookQaAudioStagingService.js';

const staging = 'prolingo_audio_staging_v1';
const fail = status => { throw Object.assign(Error('Storage inspection ' + status + '. Refresh to retry.'), { status }); };
const result = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const inventory = async () => {
  if (typeof globalThis.indexedDB?.databases !== 'function') fail('unavailable');
  const list = await indexedDB.databases();
  if (list.some(item => !item.name)) fail('partial');
  return new Map(list.map(item => [item.name, item.version]));
};

// A name list is only a hint. Abort a concurrent first-create and close even
// a late connection after a blocked request. Never call an initializer.
async function inspect(names, name, read) {
  if (!names.has(name)) fail('unavailable');
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    let blocked = false;
    request.onblocked = () => { blocked = true; reject(Object.assign(Error('Storage inspection blocked.'), { status: 'blocked' })); };
    request.onupgradeneeded = () => request.transaction.abort();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => blocked ? request.result.close() : resolve(request.result);
  });
  try {
    if (db.version !== names.get(name)) fail('stale');
    return await read(db);
  } finally { db.close(); }
}

export function classifyRetained(names, state) {
  const remaining = new Set([...names.keys()].filter(name =>
    name.startsWith('prolingo_book_library_') || name.startsWith('prolingo_book_qa_audio_staging_')));
  const counts = { legacy: Number(names.has('prolingo_text_library')), retainedLegacy: Number(Boolean(state?.retainedLegacyLibrary)) };
  for (const [role, library] of Object.entries({ active: state?.active?.library, previous: state?.previous?.library,
    pending: state?.pending?.candidate })) {
    if (library && !isProductionBookLibrary(library)) fail('partial');
    counts[role] = Number(Boolean(library));
    counts[role + 'Library'] = Number(Boolean(library && remaining.delete(library)));
    counts[role + 'Audio'] = Number(Boolean(library && remaining.delete(deriveBookQaAudioStagingName(library))));
  }
  counts.unclassified = remaining.size;
  return counts;
}

// Serialize only our own inspections. A real external writer still wins immediately.
let inspectionTail = Promise.resolve();
export function inspectBookStorage(route, read, signal) {
  const result = inspectionTail.then(() => {
    signal?.throwIfAborted();
    return inspectExclusive(route, read, signal);
  });
  inspectionTail = result.catch(() => {});
  return result;
}

const inspectExclusive = (route, read, signal) =>
  navigator.locks.request(BOOK_WRITER_LOCK, { mode: 'exclusive', ifAvailable: true }, async lock => {
    if (!lock) fail('blocked');
    signal?.throwIfAborted();
    const names = await inventory();
    const journal = () => inspect(names, BOOK_ROUTE_DB, db => result(db.transaction('route').objectStore('route').get('book')));
    if (!names.has(BOOK_ROUTE_DB) && !read) return classifyRetained(names);
    const state = await journal();
    if (state?.version !== 1 || !Number.isSafeInteger(state.revision) || (!state.active && !state.pending)
      || (state.active && (!isProductionBookLibrary(state.active.library) || !Number.isSafeInteger(state.active.generation)))) fail('partial');
    if (!read) return classifyRetained(names, state);
    if (state.pending) fail('blocked');
    if (state.active.library !== route.library || state.active.generation !== route.generation) fail('stale');
    if (names.get(route.library) !== 2 || names.get(BOOK_PREFERENCES_DB) !== 1) fail('unavailable');
    signal?.throwIfAborted();
    const info = await read(state, { read: library => inspect(names, BOOK_PREFERENCES_DB,
      db => result(db.transaction('bookPreferences').objectStore('bookPreferences').get(library))) },
      names.has(deriveBookQaAudioStagingName(route.library)));
    const latest = await journal();
    if (latest?.revision !== state.revision || latest.active?.library !== route.library
      || latest.active?.generation !== route.generation || latest.pending) fail('stale');
    return info;
  });

export async function inspectTableStaging(signal) {
  const names = await inventory();
  const groups = { table: { count: 0, bytes: 0 }, shared: { count: 0, bytes: 0 } };
  if (!names.has(staging)) return { ...groups, sealed: 0 };
  return inspect(names, staging, async db => {
    const stores = ['audioMeta', 'audioBlob', 'batchSessions'];
    const sealed = db.objectStoreNames.contains('bookSourceSeal');
    if (sealed) stores.push('bookSourceSeal');
    const tx = db.transaction(stores, 'readonly');
    const meta = tx.objectStore('audioMeta');
    const [markers, sessions] = await Promise.all([
      sealed ? result(tx.objectStore('bookSourceSeal').count()) : 0,
      result(tx.objectStore('batchSessions').count()),
      new Promise((resolve, reject) => {
        const cursor = tx.objectStore('audioBlob').openCursor();
        cursor.onerror = () => reject(cursor.error);
        cursor.onsuccess = () => {
          if (signal?.aborted) return reject(signal.reason);
          const row = cursor.result;
          if (!row) return resolve();
          const size = row.value?.blob?.size;
          if (!Number.isSafeInteger(size)) return reject({ status: 'partial' });
          const request = meta.get(row.primaryKey);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const group = request.result?.mode === 'table' ? groups.table : groups.shared;
            group.count++;
            group.bytes += size;
            row.continue();
          };
        };
      })
    ]);
    return { ...groups, sealed: markers, sessions };
  });
}
