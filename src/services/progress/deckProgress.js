import { readProgressPair, requireProgressStorage } from './progressBackupService.js';
import { resolveProgressRestore, PROGRESS_BACKUP_FORMAT, parseProgressBackupPayload } from '../../domain/progress/progressBackupDomain.js';
import { normalizeMasteryStateMap, normalizeMasteryVocabId } from '../../domain/progress/masteryStateDomain.js';
import { normalizeStudyActivityMap } from '../../domain/progress/studyTrackingDomain.js';
import { DECK_CACHE_STORAGE_KEY, DECK_PROGRESS_KEY } from '../../domain/progress/storageSafetyDomain.js';
import { withTableWriter } from '../persistence/tableWriter.js';

export const emptyProgress = () => ({ masteryByVocabId: {}, activityByVocabId: {}, queue: [] });
const fields = ['masteryByVocabId', 'activityByVocabId'];
const object = x => x && typeof x === 'object' && !Array.isArray(x);
const equal = (a, b) => a === b || (object(a) && object(b) &&
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => Object.hasOwn(b, k) && equal(a[k], b[k])));
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const invalid = () => { throw Error('Unreadable Table data. Keep browser storage intact for recovery.'); };
const failed = new WeakSet();
export const progressIds = row => [...new Set([...fields.flatMap(f => Object.keys(row[f])), ...row.queue])];
function validateRow(row) {
  if (!object(row) || !equal(row.masteryByVocabId, normalizeMasteryStateMap(row.masteryByVocabId))
    || !equal(row.activityByVocabId, normalizeStudyActivityMap(row.activityByVocabId))
    || !Array.isArray(row.queue) || new Set(row.queue).size !== row.queue.length
    || row.queue.some(id => !id || normalizeMasteryVocabId(id) !== id)) invalid();
  return row;
}
export function validateProgress(value) {
  if (value?.schemaVersion !== 2 || !object(value.byDeckId)) invalid();
  validateRow(value.unassigned);
  for (const [id, row] of Object.entries(value.byDeckId)) {
    if (!uuid.test(id) || typeof row?.name !== 'string') invalid();
    validateRow(row);
  }
  return value;
}
export function readDeckProgress(storage) {
  requireProgressStorage(storage);
  return validateProgress(JSON.parse(storage.getItem(DECK_PROGRESS_KEY)));
}
function persist(storage, value) {
  const raw = JSON.stringify(validateProgress(value));
  storage.setItem(DECK_PROGRESS_KEY, raw);
  if (storage.getItem(DECK_PROGRESS_KEY) !== raw) throw Error('Could not verify progress. Reload before continuing.');
  return value;
}

// Only call inside the Table lock. Identity assignment is restartable. A failure
// after this first write leaves the original V1 pair and the assigned IDs intact.
export function initializeDecks(storage, parseRecords) {
  const decks = JSON.parse(storage.getItem(DECK_CACHE_STORAGE_KEY) ?? '{}');
  if (!object(decks)) invalid();
  const migrate = storage.getItem(DECK_PROGRESS_KEY) === null;
  const previous = migrate ? readProgressPair(storage) : readDeckProgress(storage);
  const owners = new Map(), ids = new Set();
  let changed = false;
  for (const [name, raw] of Object.entries(decks)) {
    const entry = typeof raw === 'string' ? { content: raw } : raw;
    if (!name.trim() || typeof entry?.content !== 'string' ||
        (Object.hasOwn(entry, 'baselineContent') && typeof entry.baselineContent !== 'string')) invalid();
    if (!Object.hasOwn(entry, 'deckId')) {
      decks[name] = entry;
      entry.deckId = crypto.randomUUID();
      changed = true;
    }
    if (!uuid.test(entry.deckId) || ids.has(entry.deckId)) invalid();
    ids.add(entry.deckId);
    if (!migrate) continue;
    for (const content of new Set([entry.content, entry.baselineContent])) {
      if (!content) continue;
      const seen = new Set();
      for (const row of parseRecords(content)) {
        const key = normalizeMasteryVocabId(row.vocabId);
        if (!key || (!Object.hasOwn(previous.masteryByVocabId, key) && !Object.hasOwn(previous.activityByVocabId, key))) continue;
        const unique = !seen.has(key) && (!owners.has(key) || owners.get(key)?.id === entry.deckId);
        owners.set(key, unique ? { id: entry.deckId, name } : null);
        seen.add(key);
      }
    }
  }
  if (changed) {
    const raw = JSON.stringify(decks);
    storage.setItem(DECK_CACHE_STORAGE_KEY, raw);
    if (storage.getItem(DECK_CACHE_STORAGE_KEY) !== raw) invalid();
  }
  if (!migrate) return previous;
  const next = { schemaVersion: 2, byDeckId: {}, unassigned: emptyProgress() };
  for (const field of fields) {
    for (const [key, value] of Object.entries(previous[field])) {
      const owner = owners.get(key);
      const target = owner ? (next.byDeckId[owner.id] ??= { ...emptyProgress(), name: owner.name }) : next.unassigned;
      target[field][key] = value;
    }
  }
  return persist(storage, next);
}

export function writeDeckProgress(storage, id, change, expected) {
  return withTableWriter(() => {
    const state = readDeckProgress(storage);
    const decks = JSON.parse(storage.getItem(DECK_CACHE_STORAGE_KEY) ?? '{}');
    const matches = Object.keys(decks).filter(name => decks[name]?.deckId === id);
    if (!id || matches.length !== 1) throw Error('This deck is no longer available. Reopen a saved deck.');
    const name = matches[0];
    const row = state.byDeckId[id] ?? emptyProgress();
    if (expected && (expected.id !== id || expected.name !== name || expected.raw !== JSON.stringify(state)
      || expected.entry !== JSON.stringify(decks[name]))) throw Error('Deck or progress changed. Review again.');
    state.byDeckId[id] = { ...change(row, state), name };
    return persist(storage, state);
  }).catch(error => { failed.add(storage); throw error; });
}

// Capture display names before removing the only index that still knows
// about a rename. Failure leaves the deck in place for a safe retry.
export function rememberDeckNames(storage, decks) {
  const state = readDeckProgress(storage);
  let changed = false;
  for (const [name, entry] of Object.entries(decks)) {
    const row = state.byDeckId[entry.deckId];
    if (row && row.name !== name) {
      row.name = name;
      changed = true;
    }
  }
  if (changed) persist(storage, state);
  return state;
}

export function captureDeckProgress(storage, appVersion) {
  return withTableWriter(() => {
    const state = readDeckProgress(storage);
    if (failed.delete(storage)) throw Error('A prior progress change failed. Review saved progress before exporting again.');
    const decks = JSON.parse(storage.getItem(DECK_CACHE_STORAGE_KEY) ?? '{}');
    for (const [name, entry] of Object.entries(decks)) {
      if (state.byDeckId[entry.deckId]) state.byDeckId[entry.deckId].name = name;
    }
    const exportedAt = new Date().toISOString();
    return { content: JSON.stringify({ format: PROGRESS_BACKUP_FORMAT, exportedAt, appVersion, ...state }, null, 2),
      filename: 'ProLingo_Progress_Backup_' + exportedAt.replace(/[:.]/g, '-') + '.json' };
  });
}

export function parseDeckBackup(raw) {
  const input = JSON.parse(raw);
  if (input?.format !== PROGRESS_BACKUP_FORMAT) invalid();
  if (input.schemaVersion === 2) return validateProgress(input);
  if (parseProgressBackupPayload(input).status !== 'ok') invalid();
  return { schemaVersion: 1, byDeckId: {}, unassigned: validateRow({
    masteryByVocabId: input.masteryByVocabId, activityByVocabId: input.activityByVocabId, queue: []
  }) };
}

export function subset(row, ids) {
  const result = { queue: row.queue.filter(key => ids.has(key)) };
  for (const field of fields) result[field] = Object.fromEntries(Object.entries(row[field]).filter(([key]) => ids.has(key)));
  return result;
}

export function restoreRow(row, incoming, mode = 'merge', includeQueue = true) {
  const { masteryByVocabId, activityByVocabId } = resolveProgressRestore({
    currentMasteryByVocabId: row.masteryByVocabId, currentActivityByVocabId: row.activityByVocabId, backup: incoming, mode
  });
  const queue = !includeQueue ? row.queue : mode === 'replace' ? incoming.queue : [...new Set([...row.queue, ...incoming.queue])];
  return { masteryByVocabId, activityByVocabId, queue };
}
