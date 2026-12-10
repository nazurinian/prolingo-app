import { TEXT_LIBRARY_STORES, TEXT_LIBRARY_V2_STORES } from '../../../src/constants/textDatabaseConstants.js';
import { exactRecoveryJson as exactJson, bookRecoveryProof as proofOf } from '../../../src/domain/text/bookRecoveryIntegrityDomain.js';
import { AUDIO_STAGING_DB_VERSION } from '../../../src/services/persistence/audioStagingIndexedDbService.js';
export { exactJson, proofOf };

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
const archivedStoreName = name => 'r0Archive_' + name;
export const readText = async name => {
  const db = await openExisting(requireLibrary(name));
  if (!db) throw Error('R0 source or destination does not exist');
  try {
    const sealed = db.objectStoreNames.contains(sealStore);
    const version = sealed ? 1 : db.version;
    const names = version === 1 ? v1Stores : v2Stores;
    const archived = sealed && db.objectStoreNames.contains(archivedStoreName('meta'));
    const physicalNames = archived ? names.map(archivedStoreName) : names;
    const expectedStores = [...physicalNames, ...(sealed ? [sealStore] : [])].sort();
    if (![1, 2].includes(version) || (sealed && db.version !== 2)
      || exactJson([...db.objectStoreNames].sort()) !== exactJson(expectedStores)) throw Error('Unrecognized R0 Text storage layout');
    const stored = await readStores(db, physicalNames);
    return { version, sealed, rows: Object.fromEntries(names.map((store, i) => [store, stored[physicalNames[i]]])) };
  } finally { db.close(); }
};

// A blocked open request cannot be cancelled until its upgrade event. Abort that late event explicitly.
const sealVersion = (name, version, label, verify) => new Promise((resolve, reject) => {
  const request = indexedDB.open(name, version + 1);
  let failure, upgraded = false;
  request.onblocked = () => {
    failure = Error(`R0 source still has an open ${label} writer`);
    reject(failure);
  };
  request.onupgradeneeded = async event => {
    const tx = request.transaction;
    try {
      if (failure || event.oldVersion !== version) throw failure ?? Error(`R0 seal requires an existing ${label} source`);
      if (verify) await verify(tx);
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

export const sealV1 = (scope, expectedProof, { retireV1Names = false } = {}) => sealVersion(
  requireScope(scope) + '_v1', 1, 'V1', async tx => {
    const rows = await readStoresFromTransaction(tx, v1Stores);
    if (proofOf(rows) !== expectedProof) throw Error('R0 V1 source changed before sealing');
    if (retireV1Names) for (const name of v1Stores) tx.objectStore(name).name = archivedStoreName(name);
  });

// All existing shared Staging app opens pin the old version. The compatible Table host can still use
// its existing stores and indexes at the next version. Book recovery never writes to this source.
export const legacyStagingName = scope => requireScope(scope) + '_legacy_staging';
export const sealLegacyStaging = scope => sealVersion(legacyStagingName(scope), AUDIO_STAGING_DB_VERSION, 'legacy staging');
