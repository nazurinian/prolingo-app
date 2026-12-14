import { tableBusy } from '../services/audio/tableOperation.js';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { readDecks, updateDeck, withTableWriter } from '../services/persistence/tableWriter.js';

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
      try { setSavedDecks(readDecks()); }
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

  const draftRequiresSave = isCsvDirty && (!selectedDeckId || currentDeckName !== selectedDeckId);

  const canLeave = () => !isCsvDirty || (base.current?.name === currentDeckName
    && base.current.entry?.content === tableContent)
    || window.confirm('Leave this working copy? Recent edits may be lost. Cancel to save or export first.');

  function selectDeck(name) {
    if (!name || tableBusy() || !canLeave()) return;
    try {
      const latest = readDecks();
      if (!Object.hasOwn(latest, name)) throw Error('The selected deck is no longer available.');
      if (typeof latest[name] !== 'string' && typeof latest[name]?.content !== 'string')
        throw Error('Unreadable deck. Keep browser data intact for recovery.');
      base.current = { name, entry: latest[name] };
      setSavedDecks(latest);
      return latest;
    } catch (error) { window.alert(error.message); }
  }

  async function commitDeck(name, entry, { importing = false, confirmReplace = false } = {}) {
    if (!name?.trim()) {
      window.alert('Choose a different deck name to save a working copy.');
      return false;
    }
    if (importing && !canLeave()) return false;
    const expected = Object.hasOwn(savedDecks, name) ? savedDecks[name] : undefined;
    if (expected !== undefined && (importing || name !== selectedDeckId)) {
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
        setSavedDecks(decks);
        return true;
      });
    } catch (error) {
      window.alert('Deck cache update failed. ' + error.message + ' Keep this tab open to export unsaved edits.');
      return false;
    }
  }
  // Create and rename publish the entire index once. Never replace a peer's entry.
  async function manageDeck(label, template) {
    if (!enabled || tableBusy() || !label?.trim() || !canLeave()) return;
    try {
      return await withTableWriter(() => {
        if (tableBusy() || working.current.tableContent !== tableContent ||
            working.current.selectedDeckId !== selectedDeckId || working.current.sourcePack !== sourcePack)
          throw Error('Working copy changed. Try again.');
        const decks = readDecks();
        let name = label.trim();
        if (template) {
          for (let i = 2; Object.hasOwn(decks, name); i++) name = label + ' ' + i;
        } else {
          if (!selectedDeckId || Object.hasOwn(decks, name)) throw Error('Choose an unused deck name.');
          if (!Object.hasOwn(decks, selectedDeckId) || base.current.name !== selectedDeckId ||
              JSON.stringify(decks[selectedDeckId]) !== JSON.stringify(base.current.entry))
            throw Error('Deck changed. Reload before renaming.');
        }
        const entry = template ?? decks[selectedDeckId];
        const next = { ...decks, [name]: entry };
        if (!template) delete next[selectedDeckId];
        localStorage.setItem('pronunciation_decks', JSON.stringify(next));
        base.current = { name, entry };
        setSavedDecks(next);
        return { name, next };
      });
    } catch (error) { window.alert(error.message); }
  }
  const needsDraftSave = () => {
    const previouslyDirty = dirtyDeck.current === selectedDeckId;
    dirtyDeck.current = isCsvDirty ? selectedDeckId : null;
    return (isCsvDirty || (previouslyDirty && Boolean(tableContent))) && selectedDeckId && selectedDeckId === currentDeckName
      && base.current?.entry?.content !== tableContent;
  };
  return { manageDeck, canLeave, commitDeck, selectDeck, needsDraftSave, draftRequiresSave };
}
