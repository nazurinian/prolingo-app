import { openBookChannel } from './bookChannel.js';
export const BOOK_PLAYBACK_PREFERENCE_PREFIXES = Object.freeze(['prolingo-book-package-playback-v1:', 'prolingo-book-package-playback-v2:']);
const keyFor = (library, { prefix, uid }) => prefix + JSON.stringify([library, uid]);

export const createBookProductionPreferences = (library, journal) => {
  const channel = openBookChannel(library + ':playback-preferences');
  const listeners = new Set();
  let mirror = new Map();
  let revision = 0;
  const reload = async () => {
    const current = ++revision;
    const records = await journal.read(library);
    if (!Array.isArray(records)) throw Error('Book playback checkpoint is missing');
    if (current === revision) mirror = new Map(records.map(row => [keyFor(library, row), row.raw]));
  };
  channel.onmessage = () => {
    void reload().then(() => listeners.forEach(listener => listener())).catch(() => {});
  };
  return {
    reload,
    getItem: key => mirror.get(key) ?? null,
    async write(uid, key, raw) {
      const prefix = BOOK_PLAYBACK_PREFERENCE_PREFIXES.find(candidate => keyFor(library, { prefix: candidate, uid }) === key);
      if (!prefix) throw Error('Book playback write escaped its scoped key');
      await journal.put(library, { uid, prefix, raw });
      ++revision;
      mirror.set(key, raw);
      channel.postMessage(null);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose: () => channel.close()
  };
};
