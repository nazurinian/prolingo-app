const store = 'bookPreferences';

const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

/** Durable checkpoint preference authority. Storage mirrors are hydrated by the host. */
export const createBookRecoveryPreferences = (dbName, factory = indexedDB) => {
  const open = () => {
    const request = factory.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    return requestResult(request);
  };
  const write = async (library, apply) => {
    const db = await open();
    try {
      const tx = db.transaction(store, 'readwrite', { durability: 'strict' });
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error ?? Error('Book preference checkpoint aborted'));
        const records = tx.objectStore(store);
        const request = records.get(library);
        request.onsuccess = () => {
          if (!apply(records, request.result)) tx.abort();
        };
      });
    } finally { db.close(); }
  };
  return {
    async read(library) {
      const db = await open();
      try { return await requestResult(db.transaction(store).objectStore(store).get(library)); }
      finally { db.close(); }
    },
    install(library, records) {
      return write(library, store => store.add(records, library));
    },
    put(library, row) {
      return write(library, (store, existing) => existing && store.put([
        ...existing.filter(({ uid, prefix }) => uid !== row.uid || prefix !== row.prefix), row
      ], library));
    }
  };
};
