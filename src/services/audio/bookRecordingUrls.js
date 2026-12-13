// A prepared result owns its verified Blob. It can materialize a URL at
// consumption even if a previous idle URL was trimmed during lookahead.
export function createRecordingUrls({ entries = 16, bytes = 32 * 1024 ** 2 } = {}) {
  const live = new Map();
  const resident = new Set();
  let size = 0, disposed = false, epoch = 0, hits = 0, misses = 0, evictions = 0;

  function retire(row) {
    if (live.get(row.id) === row) live.delete(row.id);
    if (!row.users && resident.delete(row)) {
      URL.revokeObjectURL(row.url);
      size -= row.bytes;
      evictions++;
    }
  }
  function trim(except) {
    for (const row of live.values()) {
      if (size <= bytes && live.size <= entries) break;
      if (!row.users && row !== except) retire(row);
    }
  }
  function materialize(id, blob) {
    if (disposed) return null;
    let row = live.get(id);
    if (row) { hits++; live.delete(id); }
    else {
      misses++;
      row = { id, bytes: blob.size, url: URL.createObjectURL(blob), users: 0 };
      resident.add(row);
      size += row.bytes;
    }
    live.set(id, row);
    trim(row);
    return row;
  }
  function invalidate() {
    epoch++;
    for (const row of live.values()) retire(row);
  }
  return {
    prepare(id, blob) {
      const preparedAt = epoch;
      return () => {
        if (preparedAt !== epoch) return null;
        const row = materialize(id, blob);
        if (!row) return null;
        row.users++;
        let released = false;
        return { url: row.url, release() {
          if (released) return;
          released = true;
          row.users--;
          if (live.get(id) !== row) retire(row);
          trim();
        } };
      };
    },
    // Compatibility for disposable QA probes requesting a raw URL.
    get: (id, blob) => materialize(id, blob)?.url,
    planIdle() {
      const candidates = [...live.values()].filter(row => !row.users);
      return {
        count: candidates.length, bytes: candidates.reduce((n, row) => n + row.bytes, 0),
        blocked: resident.size - candidates.length,
        release() {
          let released = 0, bytes = 0, leased = 0, replaced = 0;
          for (const row of candidates) {
            if (disposed || live.get(row.id) !== row) { replaced++; continue; }
            if (row.users) { leased++; continue; }
            retire(row);
            bytes += row.bytes;
            released++;
          }
          return { released, bytes, skipped: { leased, replaced } };
        }
      };
    },
    invalidate,
    dispose() { disposed = true; invalidate(); },
    usage() {
      let leases = 0, leasedBytes = 0, retiredBytes = 0;
      for (const row of resident) {
        leases += row.users;
        if (row.users) leasedBytes += row.bytes;
        if (live.get(row.id) !== row) retiredBytes += row.bytes;
      }
      return { entries: resident.size, bytes: size, capacity: { entries, bytes }, leases, leasedBytes,
        retiredBytes, reclaimableBytes: size - leasedBytes, hits, misses, evictions };
    }
  };
}
