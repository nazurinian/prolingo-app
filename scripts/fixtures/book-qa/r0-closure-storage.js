import { TEXT_LIBRARY_STORES, TEXT_LIBRARY_V2_STORES } from '../../../src/constants/textDatabaseConstants.js';
import { sha256Hex } from '../../../src/domain/text/textCanonicalFingerprintDomain.js';

const scopePattern = /^prolingo_book_d3b_qa_c2_r0_closure_[a-z0-9]+$/u;
const libraryPattern = /^prolingo_book_d3b_qa_c2_r0_closure_[a-z0-9]+_(?:v1|(?:candidate|recovery)_[a-z0-9]+)$/u;
const sealStore = 'r0SourceSeal';

export const requireScope = scope => {
  if (typeof scope !== 'string' || !scopePattern.test(scope)) throw Error('Invalid R0 disposable scope');
  return scope;
};

export const requireLibrary = library => {
  if (typeof library !== 'string' || !libraryPattern.test(library)) throw Error('Invalid R0 disposable library');
  return library;
};

export const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export const transactionDone = tx => new Promise((resolve, reject) => {
  tx.oncomplete = resolve;
  tx.onabort = () => reject(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));
});

// Unlike text/render normalization, this proof preserves line endings, all keys and array order.
const exactValue = value => {
  if (value === null || ['string', 'boolean'].includes(typeof value)) return value;
  if (typeof value === 'number' && Number.isFinite(value) && !Object.is(value, -0)) return value;
  if (Array.isArray(value)) return Array.from(value, exactValue);
  if (Object.getPrototypeOf(value ?? Object.create(null)) === Object.prototype) {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, exactValue(value[key])]));
  }
  throw Error('R0 proof requires losslessly representable JSON records');
};

export const exactJson = value => JSON.stringify(exactValue(value));
export const proofOf = value => sha256Hex(exactJson(value));

export const openExisting = async name => {
  const request = indexedDB.open(name);
  let missing = false;
  request.onupgradeneeded = () => { missing = true; request.transaction.abort(); };
  try { return await requestResult(request); }
  catch (error) { if (missing) return null; throw error; }
};

const readStoresFromTransaction = async (tx, names) => Object.fromEntries(await Promise.all(
  names.map(async name => [name, await requestResult(tx.objectStore(name).getAll())])
));

export const readStores = async (db, names) => {
  const tx = db.transaction(names, 'readonly');
  const done = transactionDone(tx);
  done.catch(() => {});
  const rows = await readStoresFromTransaction(tx, names);
  await done;
  return rows;
};

const v1Stores = Object.values(TEXT_LIBRARY_STORES);
const v2Stores = Object.values(TEXT_LIBRARY_V2_STORES);
export const readText = async name => {
  const db = await openExisting(requireLibrary(name));
  if (!db) throw Error('R0 source or destination does not exist');
  try {
    const sealed = db.objectStoreNames.contains(sealStore);
    const version = sealed ? 1 : db.version;
    const names = version === 1 ? v1Stores : v2Stores;
    const expectedStores = [...names, ...(sealed ? [sealStore] : [])].sort();
    if (![1, 2].includes(version) || (sealed && db.version !== 2)
      || exactJson([...db.objectStoreNames].sort()) !== exactJson(expectedStores)) throw Error('Unrecognized R0 Text storage layout');
    return { version, sealed, rows: await readStores(db, names) };
  } finally { db.close(); }
};

// A blocked open request cannot be cancelled until its upgrade event. Abort that late event explicitly.
export const sealV1 = (scope, expectedProof) => new Promise((resolve, reject) => {
  const request = indexedDB.open(requireScope(scope) + '_v1', 2);
  let failure, upgraded = false;
  request.onblocked = () => {
    failure = Error('R0 source still has an open V1 writer');
    reject(failure);
  };
  request.onupgradeneeded = async event => {
    const tx = request.transaction;
    try {
      if (failure || event.oldVersion !== 1) throw failure ?? Error('R0 seal requires an existing V1 source');
      const rows = await readStoresFromTransaction(tx, v1Stores);
      if (proofOf(rows) !== expectedProof) throw Error('R0 V1 source changed before sealing');
      request.result.createObjectStore(sealStore);
      upgraded = true;
    } catch (error) {
      failure = error;
      try { tx.abort(); } catch { /* The versionchange may already be aborted. */ }
    }
  };
  request.onerror = () => reject(failure ?? request.error);
  request.onsuccess = () => {
    request.result.close();
    if (upgraded) resolve();
    else reject(Error('R0 source has an existing seal or incompatible version'));
  };
});
