export const BOOK_UNIT_CACHE_LIMITS = Object.freeze({ entries: 8, bytes: 32 * 1024 ** 2 });

export const createBookUnitCompositionCache = ({ limits = BOOK_UNIT_CACHE_LIMITS,
  createUrl = blob => URL.createObjectURL(blob), revokeUrl = url => URL.revokeObjectURL(url) } = {}) => {
  const entries = new Map();
  const resident = new Set(); // Retired, leased entries still count against both limits.
  let hits = 0, misses = 0, evictions = 0;
  let bytes = 0, disposed = false, job = null;

  const retire = entry => {
    if (entries.get(entry.key) === entry) entries.delete(entry.key);
    if (!entry.leases && resident.delete(entry)) {
      bytes -= entry.size;
      evictions++;
      if (entry.url) revokeUrl(entry.url);
    }
  };
  const clear = () => {
    job?.controller.abort();
    for (const entry of entries.values()) retire(entry);
  };
  const handle = entry => ({
    status: 'ready',
    acquire() {
      if (disposed || entries.get(entry.key) !== entry) return null;
      entry.url ??= createUrl(entry.blob);
      entry.leases++;
      entries.delete(entry.key);
      entries.set(entry.key, entry);
      let released = false;
      return { url: entry.url, release() {
        if (released) return;
        released = true;
        entry.leases--;
        if (!entry.leases && entry.url) {
          revokeUrl(entry.url);
          entry.url = null;
        }
        if (entries.get(entry.key) !== entry) retire(entry);
      } };
    }
  });
  const fits = budget => resident.size < limits.entries && bytes + budget <= limits.bytes;
  return {
    async prepare(key, budget, build, signal) {
      if (disposed || signal?.aborted) return { status: 'discarded' };
      const hit = entries.get(key);
      if (hit) { hits++; return handle(hit); }
      misses++;
      if (job || budget > limits.bytes) return { status: 'resource-limit' };
      for (const entry of entries.values()) {
        if (fits(budget)) break;
        if (!entry.leases) retire(entry);
      }
      if (!fits(budget)) return { status: 'resource-limit' };
      const controller = new AbortController();
      const combined = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
      job = { controller, budget };
      try {
        const blob = await build(combined);
        if (combined.aborted || disposed) return { status: 'discarded' };
        if (!(blob instanceof Blob) || !blob.size || blob.size > budget) return { status: 'resource-limit' };
        const entry = { key, blob, size: blob.size, url: null, leases: 0 };
        entries.set(key, entry);
        resident.add(entry);
        bytes += entry.size;
        return handle(entry);
      } catch (error) {
        if (combined.aborted || disposed) return { status: 'discarded' };
        return { status: error.code === 'UNIT_RESOURCE_LIMIT' ? 'resource-limit' : 'composition-failed' };
      } finally { job = null; }
    },
    cancelPending() { job?.controller.abort(); },
    invalidate: clear,
    dispose() { disposed = true; clear(); },
    usage() {
      let leases = 0, leasedBytes = 0, retiredBytes = 0;
      for (const entry of resident) {
        leases += entry.leases;
        if (entry.leases) leasedBytes += entry.size;
        if (entries.get(entry.key) !== entry) retiredBytes += entry.size;
      }
      return { entries: resident.size, bytes, capacity: { ...limits }, hits, misses, evictions, leases,
        leasedBytes, retiredBytes, inFlight: Boolean(job), reservedBytes: job?.budget ?? 0 };
    }
  };
};
