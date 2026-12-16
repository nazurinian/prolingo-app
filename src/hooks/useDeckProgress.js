import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { DECK_PROGRESS_KEY } from '../domain/progress/storageSafetyDomain.js';
import { emptyProgress, readDeckProgress, writeDeckProgress } from '../services/progress/deckProgress.js';

export const DeckProgress = createContext(null);
const empty = emptyProgress();

export function useDeckProgress(enabled, name, decks) {
  const [state, sync] = useState(null);
  // Capture the ID when opening the deck. A storage event can replace its name or reuse it.
  const [id, activate] = useState('');
  const row = state?.byDeckId[id] ?? empty;
  useEffect(() => {
    if (!enabled) return;
    function refresh(event) {
      if (event.key && event.key !== DECK_PROGRESS_KEY) return;
      try { sync(readDeckProgress(localStorage)); }
      catch { sync(null); }
    }
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [enabled]);
  const update = useCallback(async (change, expected) => {
    if (!enabled || !id) throw Error('Open a deck to update progress.');
    sync(await writeDeckProgress(localStorage, id, change, expected));
  }, [enabled, id]);
  const setters = useMemo(() => {
    const set = field => value => update(current => ({
      ...current, [field]: typeof value === 'function' ? value(current[field]) : value
    })).catch(error => window.alert('Progress could not be saved. ' + error.message));
    return { setMasteryByVocabId: set('masteryByVocabId'), setActivityByVocabId: set('activityByVocabId'),
      setStudyQueue: set('queue') };
  }, [update]);
  const marker = () => ({ id, name, raw: JSON.stringify(state), entry: JSON.stringify(decks[name]) });
  return { ...row, ...setters, state, id, name, decks, sync, activate, marker, update };
}
