/** A rejected blocked upgrade must abort if its versionchange event arrives later. */
export const installBookSourceFence = ({ name, version, label, apply }) => new Promise((resolve, reject) => {
  const request = indexedDB.open(name, version + 1);
  let failure;
  let upgraded = false;
  request.onblocked = () => {
    failure = Error(`Book source still has an open ${label} writer`);
    reject(failure);
  };
  request.onupgradeneeded = async event => {
    const tx = request.transaction;
    try {
      if (failure) throw failure;
      await apply(request.result, tx, event.oldVersion);
      upgraded = true;
    } catch (error) {
      failure = error;
      try { tx.abort(); } catch { /* The transaction has already aborted. */ }
    }
  };
  request.onerror = () => reject(failure ?? request.error);
  request.onsuccess = () => {
    request.result.close();
    if (upgraded) resolve();
    else reject(Error(`Book ${label} source changed before its fence`));
  };
});
