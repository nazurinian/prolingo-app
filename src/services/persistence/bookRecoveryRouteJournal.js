const store = 'route';
const key = 'book';

const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** One route record is the publication boundary. Recovery never clears data stores. */
export const createBookRecoveryRouteJournal = (dbName, factory = indexedDB) => {
  const open = () => {
    const request = factory.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    return requestResult(request);
  };
  const readOptional = async () => {
    const db = await open();
    try {
      const state = await requestResult(db.transaction(store).objectStore(store).get(key));
      if (state === undefined) return null;
      if (state?.version !== 1 || !Number.isSafeInteger(state.revision)
        || (!state.active && !state.pending)
        || (state.active && (!state.active.library || !Number.isSafeInteger(state.active.generation)))) {
        throw Error('Invalid Book startup route');
      }
      return state;
    } finally { db.close(); }
  };
  const commit = async (revision, next) => {
    const db = await open();
    try {
      const tx = db.transaction(store, 'readwrite', { durability: 'strict' });
      await new Promise((resolve, reject) => {
        const records = tx.objectStore(store);
        const request = records.get(key);
        let conflict;
        tx.oncomplete = resolve;
        tx.onabort = () => reject(conflict ?? tx.error ?? Error('Book route write aborted'));
        request.onsuccess = () => {
          if ((request.result?.revision ?? 0) !== revision) {
            conflict = Error('Book startup route revision changed');
            tx.abort();
          } else records.put({ ...next, version: 1, revision: revision + 1 }, key);
        };
      });
    } finally { db.close(); }
  };
  const read = async () => {
    const state = await readOptional();
    if (!state) throw Error('No valid Book startup route');
    return state;
  };
  return { read, readOptional, commit };
};
