import { rememberDeckNames } from '../services/progress/deckProgress.js';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { tableBusy } from '../services/audio/tableOperation.js';
import { readDecks, updateDeck, withTableWriter } from '../services/persistence/tableWriter.js';
import { getTableChangeSummary, parseTableRecords } from '../utils/csvUtils';
import { resolveExportSourceMetadata } from '../domain/dataset/exportSourceMetadataDomain';

export function freeDeckName(decks, label) {
  let name = label;
  for (let n = 2; Object.hasOwn(decks, name); n++) name = label + ' ' + n;
  return name;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const stale = () => { throw Error('Deck changed. Review your working copy before continuing.'); };

export function useTableDeckWriter({ enabled, selectedDeckId: selected, tableContent, csvBaselineContent,
  sourcePack, savedDecks, setSavedDecks, sequenceHighWater, manualIdHighWater, importedRowCount,
  setLastDraftAutoSaveAt, activate, requestImportName, syncProgress }) {
  const base = useRef({});
  const current = useRef();
  // A render epoch includes the baseline, so a queued timer cannot undo a successful Save.
  const view = { selected, tableContent, csvBaselineContent, sourcePack, sequenceHighWater, manualIdHighWater, importedRowCount };
  useLayoutEffect(() => {
    current.current = view;
    if (base.current.name !== selected) base.current = { name: selected, entry: savedDecks[selected] };
  }, [selected, tableContent, csvBaselineContent, sourcePack, sequenceHighWater, manualIdHighWater, importedRowCount]);
  const fresh = () => current.current && Object.keys(view).every(k => current.current[k] === view[k])
    && base.current.name === selected;

  useEffect(() => {
    if (!enabled) return;
    const sync = event => {
      if (event.key && event.key !== 'pronunciation_decks') return;
      try { setSavedDecks(readDecks()); } catch (error) { console.warn(error); }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [enabled, setSavedDecks]);
  useEffect(() => {
    if (!enabled || !selected) return;
    try { localStorage.setItem('prolingo_active_deck', selected); } catch (error) { console.warn(error); }
  }, [enabled, selected]);

  function adopt(name, decks) {
    const entry = decks[name];
    base.current = { name, entry };
    activate(entry?.deckId ?? '');
    setSavedDecks(decks);
  }

  function alreadyStored(entry) {
    // Undo can restore identical text while the allocated NO and USR counters have advanced.
    return entry && entry.content === tableContent &&
      (entry.meta == null || ((entry.meta.maxAssignedNo ?? sequenceHighWater) >= sequenceHighWater &&
        (entry.meta.maxManualId ?? manualIdHighWater) >= manualIdHighWater));
  }

  function flush() {
    if (!selected) {
      if (tableContent && !window.confirm('Leave the recovered working copy? Cancel and use Duplicate Deck to keep it.'))
        throw Error('The recovered copy is still open.');
      return;
    }
    const { entry } = base.current;
    if (!entry?.deckId) stale();
    if (alreadyStored(entry)) return;
    if (entry.baselineContent !== undefined && entry.baselineContent !== csvBaselineContent) stale();
    const draft = { ...entry, content: tableContent, baselineContent: csvBaselineContent, sources: sourcePack,
      meta: resolveExportSourceMetadata(parseTableRecords(tableContent), sequenceHighWater, manualIdHighWater, importedRowCount) };
    const decks = updateDeck(selected, entry, draft);
    base.current.entry = draft;
    setSavedDecks(decks);
    setLastDraftAutoSaveAt(Date.now());
  }
  async function run(action, { draft = false, leave = false } = {}) {
    if (!enabled) return false;
    try {
      return await withTableWriter(() => {
        if (!fresh()) return draft ? false : stale();
        if (!draft && tableBusy()) throw Error('Finish Table audio work first.');
        if (leave) flush();
        return action();
      });
    } catch (error) {
      window.alert('Deck update failed. ' + error.message + ' Keep this tab open to protect unsaved edits.');
      return false;
    }
  }
  useEffect(() => {
    setLastDraftAutoSaveAt(null);
    if (!enabled || !selected || alreadyStored(base.current.entry)) return;
    const timer = setTimeout(() => run(flush, { draft: true }), 700);
    return () => clearTimeout(timer);
  }, [enabled, selected, tableContent, csvBaselineContent, sourcePack, sequenceHighWater, manualIdHighWater, importedRowCount]);

  const canLeave = () => run(() => true, { leave: true });
  const selectDeck = name => run(() => {
    const latest = readDecks();
    if (!Object.hasOwn(latest, name) || !latest[name]?.deckId || typeof latest[name].content !== 'string') stale();
    adopt(name, latest);
    return latest;
  }, { leave: true });

  async function commitDeck(label, entry, { importing = false } = {}) {
    let name = label?.trim();
    if (!name) return false;
    if (importing && Object.hasOwn(savedDecks, name)) {
      name = await requestImportName(name, freeDeckName(savedDecks, name));
      if (!name) return false;
    }
    const expected = Object.hasOwn(savedDecks, name) ? savedDecks[name] : undefined;
    if (importing && expected) {
      const before = name === selected ? tableContent : expected.content;
      const diff = getTableChangeSummary(before, entry.content);
      const words = new Map(parseTableRecords(before).map(r=>[r.vocabId,r.word]));
      const changedWords = parseTableRecords(entry.content).filter(r=>words.has(r.vocabId) && words.get(r.vocabId)!==r.word);
      const warning = changedWords.length ? '\n'+changedWords.length+' existing IDs now have different words. ' +
        'Use a new deck for unrelated material.\n'+changedWords.slice(0,3).map(r=>r.vocabId+' · '+words.get(r.vocabId)+' → '+r.word).join('\n')+'\n' : '';
      if (!window.confirm('Replace “' + name + '” including its draft and undo history?\n' +
        diff.added + ' added, ' + diff.modified + ' changed, ' + diff.deleted + ' removed.\n' +
        warning + 'Progress and queue stay with matching vocabulary IDs. This cannot be undone.')) return false;
    }
    return run(() => {
      const previous = name === selected ? base.current.entry : expected;
      if (!importing && (!previous?.deckId || selected !== name)) stale();
      if (entry) {
        entry.deckId = previous?.deckId ?? crypto.randomUUID();
        for (const field of ['maxAssignedNo', 'maxManualId']) {
          entry.meta[field] = Math.max(entry.meta[field], previous?.meta?.[field] || 0);
        }
      }
      if (!entry) syncProgress(rememberDeckNames(localStorage, readDecks()));
      const decks = updateDeck(name, previous, entry && { ...previous, ...entry });
      adopt(entry ? name : '', decks);
      return name;
    }, { leave: importing });
  }

  function manageDeck(label, template, { autoName = false, duplicate = false } = {}) {
    return run(() => {
      let decks = readDecks();
      // A stale tab may still rescue its edits into a new identity. Never overwrite the peer's deck.
      if (duplicate && selected && same(decks[selected], base.current.entry)) {
        flush();
        decks = readDecks();
      }
      const name = autoName ? freeDeckName(decks, label) : label.trim();
      if (!name || Object.hasOwn(decks, name)) throw Error('Choose an unused deck name.');
      if (!template && (!selected || !same(decks[selected], base.current.entry))) stale();
      const entry = template ? { ...template, deckId: crypto.randomUUID() } : decks[selected];
      const next = { ...decks, [name]: entry };
      if (!template) delete next[selected];
      localStorage.setItem('pronunciation_decks', JSON.stringify(next));
      adopt(name, next);
      return { name, next };
    }, { leave: !duplicate });
  }
  return { manageDeck, canLeave, commitDeck, selectDeck };
}
