import { emptyCatalog } from '../../domain/audio/tableCompatibility.js';

let database;
function open() {
  if (!database) database = new Promise((resolve,reject) => {
    const request = indexedDB.open('prolingo_table_library', 1);
    request.onupgradeneeded = () => {
      for (const store of ['binary','state']) request.result.createObjectStore(store);
    };
    request.onerror = () => { database = null; reject(request.error); };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); database = null; };
      resolve(db);
    };
  });
  return database;
}

export async function transaction(name, mode, run) {
  const db = await open();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(name, mode);
    let result;
    tx.onabort = () => reject(tx.error || Error('Library changed. Review again.'));
    tx.oncomplete = () => resolve(result?.());
    try { result = run(tx.objectStore(name), tx); }
    catch (e) { tx.abort(); reject(e); }
  });
}
export function readState(key) {
  return transaction('state','readonly',store => {
    const request = store.get(key);
    return () => request.result;
  });
}
export async function readCatalog() {
  const catalog = await readState('catalog') ?? emptyCatalog();
  if (catalog.version !== 1) throw Error('Unknown Table library version.');
  return catalog;
}
export function publishCatalog(catalog, revision, restored = false) {
  return transaction('state','readwrite',(store,tx) => {
    const r = store.get('catalog');
    r.onsuccess = () => {
      if ((r.result?.revision ?? 0) !== revision) return tx.abort();
      store.put(catalog,'catalog');
      if (restored) store.delete('pending');
    };
  });
}
export async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), b => b.toString(16).padStart(2,'0')).join('');
}
export function readBytes(keys) {
  return transaction('binary','readonly',store => {
    const requests = keys.map(k => store.get(k));
    return () => requests.map(r => r.result);
  });
}
export function saveBytes(entries) {
  return transaction('binary','readwrite',store => {
    for (const [key,bytes] of entries) store.put(bytes,key);
  });
}
// Only unpublished bytes are collectible. Ingest and recovery use the same
// exclusive library lock. No user files or staging publications are touched.
export async function discardUnpublished() {
  const used = new Set((await readCatalog()).recordings.map(r => r.digest));
  await transaction('binary','readwrite',store => {
    const r = store.getAllKeys();
    r.onsuccess = () => { for (const k of r.result) if (!used.has(k)) store.delete(k); };
  });
}
export const libraryLock = run => navigator.locks.request('prolingo-table-library', { ifAvailable:true }, lock => {
  if (!lock) throw Error('Another Table transfer is running.');
  return run();
});

const urls = new Map();
export function clearLibraryUrls() {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
}
export async function libraryBlob(rec) {
  const [b] = await readBytes([rec.digest]);
  if (!b || await digest(b) !== rec.digest) throw Error('Recording missing or damaged. Restore Audio Data.');
  return new Blob([b],{type:rec.mime});
}
export async function libraryUrl(rec) {
  if (!urls.has(rec.digest)) {
    const blob = await libraryBlob(rec);
    if (!urls.has(rec.digest)) urls.set(rec.digest, URL.createObjectURL(blob));
    while (urls.size > 12) {
      const first = urls.keys().next().value;
      URL.revokeObjectURL(urls.get(first));
      urls.delete(first);
    }
  }
  return urls.get(rec.digest);
}
