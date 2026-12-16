// Share the same origin lock with reset and progress restore. A synchronous
// localStorage read/write pair alone does not serialize separate documents.
export const transferMarker = 'prolingo_table_transfer_pending';
export async function withTableWriter(operation, { recovery = false } = {}) {
  if (!globalThis.navigator?.locks?.request) {
    throw Error('This browser cannot safely coordinate Table writes. Use a secure browser context with Web Locks.');
  }
  return navigator.locks.request('prolingo-table-writer', () => {
    if (!recovery && globalThis.localStorage?.getItem(transferMarker))
      throw Error('Interrupted Table recovery. Reload before writing.');
    return operation();
  });
}

export function readDecks() {
  const decks = JSON.parse(localStorage.getItem('pronunciation_decks') ?? '{}');
  if (!decks || typeof decks !== 'object' || Array.isArray(decks)) throw Error('The saved deck index is invalid.');
  return decks;
}

export function updateDeck(name, expected, entry) {
  const decks = readDecks();
  const stored = Object.hasOwn(decks, name) ? decks[name] : undefined;
  if (JSON.stringify(stored) !== JSON.stringify(expected)) {
    throw Error('This deck changed in another tab. Reload the deck or save your copy under a different name.');
  }
  const next = { ...decks, [name]: entry };
  if (entry === undefined) delete next[name];
  localStorage.setItem('pronunciation_decks', JSON.stringify(next));
  return next;
}
