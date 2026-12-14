import { tableBusy } from '../services/audio/tableOperation.js';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { readDecks, updateDeck, withTableWriter } from '../services/persistence/tableWriter.js';
import { PROLINGO_DEMO_DECK_NAME, buildProLingoDemoDeckEntry } from '../services/persistence/deckCacheLifecycleService.js';

const withDemo = decks => ({ ...decks, [PROLINGO_DEMO_DECK_NAME]: buildProLingoDemoDeckEntry() });

export function useTableDeckWriter({ enabled, selectedDeckId, currentDeckName, tableContent,
  sourcePack, savedDecks, setSavedDecks, isCsvDirty }) {
  const working = useRef();
  const dirtyDeck = useRef(null);
  const base = useRef();
  useLayoutEffect(() => {
    working.current = { selectedDeckId, currentDeckName, tableContent, sourcePack };
    if (base.current?.name !== selectedDeckId) {
      base.current = { name: selectedDeckId, entry: savedDecks[selectedDeckId] };
    }
  }, [selectedDeckId, currentDeckName, tableContent, sourcePack, savedDecks]);

  useEffect(() => {
    if (!enabled) return;
    const sync = event => {
      if (event.key && event.key !== 'pronunciation_decks') return;
      try { setSavedDecks(withDemo(readDecks())); }
      catch (error) { console.warn(error); }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [enabled, setSavedDecks]);

  useEffect(() => {
    if (!enabled || !selectedDeckId) return;
    try { localStorage.setItem('prolingo_active_deck', selectedDeckId); }
    catch (error) { console.warn(error); }
  }, [enabled, selectedDeckId]);

  const draftRequiresSave = isCsvDirty && (!selectedDeckId || currentDeckName !== selectedDeckId
    || selectedDeckId === PROLINGO_DEMO_DECK_NAME);

  const canLeave = () => !isCsvDirty || (base.current?.name === currentDeckName
    && base.current.entry?.content === tableContent)
    || window.confirm('Leave this working copy? Recent edits may be lost. Cancel to save or export first.');

  function selectDeck(name) {
    if (!name || !canLeave()) return;
    try {
      const latest = withDemo(readDecks());
      if (!Object.hasOwn(latest, name)) throw Error('The selected deck is no longer available.');
      base.current = { name, entry: latest[name] };
      setSavedDecks(latest);
      return latest;
    } catch (error) { window.alert(error.message); }
  }

  async function commitDeck(name, entry, { importing = false, confirmReplace = false } = {}) {
    if (!name?.trim() || name === PROLINGO_DEMO_DECK_NAME) {
      window.alert('Choose a different deck name to save a working copy.');
      return false;
    }
    if (importing && !canLeave()) return false;
    const expected = Object.hasOwn(savedDecks, name) ? savedDecks[name] : undefined;
    if (expected && (importing || name !== selectedDeckId)) {
      if (!(importing || confirmReplace) || !window.confirm('Replace the saved deck "' + name + '"?')) return false;
    }
    try {
      return await withTableWriter(() => {
        if (tableBusy() && (importing || !entry || entry.content !== tableContent)) throw Error('Finish Table audio work first.');
        const current = working.current;
        if (current.tableContent !== tableContent || current.currentDeckName !== currentDeckName
          || current.sourcePack !== sourcePack || current.selectedDeckId !== selectedDeckId) {
          throw Error('The working copy changed during this operation. Review it and try again.');
        }
        const previous = name === base.current.name ? base.current.entry : expected;
        const decks = updateDeck(name, previous, entry);
        base.current = { name, entry };
        setSavedDecks(withDemo(decks));
        return true;
      });
    } catch (error) {
      window.alert('Deck cache update failed. ' + error.message + ' Keep this tab open to export unsaved edits.');
      return false;
    }
  }
  const needsDraftSave = () => {
    const previouslyDirty = dirtyDeck.current === selectedDeckId;
    dirtyDeck.current = isCsvDirty ? selectedDeckId : null;
    return (isCsvDirty || (previouslyDirty && Boolean(tableContent))) && selectedDeckId && selectedDeckId === currentDeckName
      && base.current?.entry?.content !== tableContent;
  };
  return { canLeave, commitDeck, selectDeck, needsDraftSave, draftRequiresSave };
}
