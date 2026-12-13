const leases = new Map();

export function retainRecordingUrl(url) {
  const entry = leases.get(url);
  if (!entry) return () => {};
  entry.users++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry.users--;
    entry.trim();
  };
}

export function createRecordingUrls() {
  const entries = new Map();
  let bytes = 0;
  function remove(id, entry) {
    URL.revokeObjectURL(entry.url);
    leases.delete(entry.url);
    entries.delete(id);
    bytes -= entry.bytes;
  }
  function trim() {
    for (const [id, entry] of entries) {
      if (entries.size <= 1 || (entries.size <= 16 && bytes <= 32 * 1024 * 1024)) break;
      if (!entry.users && id !== newest) remove(id, entry);
    }
  }
  let newest;
  return {
    get(id, blob) {
      newest = id;
      let entry = entries.get(id);
      if (entry) entries.delete(id);
      else {
        entry = { url: URL.createObjectURL(blob), bytes: blob.size, users: 0, trim };
        leases.set(entry.url, entry);
        bytes += entry.bytes;
      }
      entries.set(id, entry);
      trim();
      return entry.url;
    },
    dispose() {
      for (const [id, entry] of entries) remove(id, entry);
    }
  };
}
