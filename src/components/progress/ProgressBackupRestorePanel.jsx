import React, { useContext, useState } from 'react';
import { APP_VERSION } from '../../constants/appMetadata.js';
import { DeckProgress } from '../../hooks/useDeckProgress.js';
import { captureDeckProgress, parseDeckBackup, progressIds, subset, restoreRow } from '../../services/progress/deckProgress.js';
import { triggerProgressBackupDownload } from '../../services/progress/progressBackupService.js';

const control = 'block w-full min-h-8 rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 p-1.5 font-semibold disabled:opacity-45';
const describe = row => Object.keys(row.masteryByVocabId).length + ' Mastery · ' +
  Object.keys(row.activityByVocabId).length + ' tracked · ' + row.queue.length + ' queued';

export default function ProgressBackupRestorePanel({ currentVocabIds, onStorageRefresh }) {
  const progress = useContext(DeckProgress);
  const { state, name, id, decks } = progress;
  const [file, setFile] = useState(null);
  const [source, select] = useState('');
  const [picked, pick] = useState([]);
  const [preview, review] = useState(null);
  const [message, report] = useState('');
  const [busy, wait] = useState(false);
  if (!state) return <p>Progress storage unavailable.</p>;
  const live = new Set(Object.values(decks).map(entry => entry.deckId));
  const bank = file || state;
  const options = Object.entries(bank.byDeckId).filter(([key, entry]) => file || (!live.has(key) && progressIds(entry).length));
  if (progressIds(bank.unassigned).length) options.unshift(['legacy', bank.unassigned]);
  const row = options.find(([key]) => key === source)?.[1];
  const vocab = new Set(currentVocabIds);
  const ids = row ? progressIds(row) : [];
  const matches = ids.filter(key => vocab.has(key));
  const fromLegacy = source === 'legacy';
  const selected = new Set(picked.filter(key => matches.includes(key)));
  const incoming = row && (fromLegacy ? subset(row, selected) : row);
  const includeQueue = !fromLegacy && bank.schemaVersion === 2;
  function reset(key = '') { select(key); pick([]); review(null); report(''); }
  async function attempt(operation) {
    wait(true);
    try { await operation(); } catch (error) { report(error.message); review(null); }
    finally { wait(false); }
  }
  async function download() {
    const backup = await captureDeckProgress(localStorage, APP_VERSION);
    const result = triggerProgressBackupDownload({ ...backup, documentObject: document, urlObject: URL });
    report(result.downloaded ? 'Progress download requested.' : 'Download failed.');
  }
  function prepare(mode) {
    review({ mode, marker: progress.marker(), incoming, source, selected, includeQueue, file,
      result: restoreRow(progress, incoming, mode, includeQueue) });
  }
  async function apply() {
    if (preview.marker.id !== id || preview.marker.name !== name ||
        (preview.source === 'legacy' && [...preview.selected].some(key => !vocab.has(key))))
      throw Error('Deck changed. Review again.');
    await progress.update((target, next) => {
      if (!preview.file && preview.source === 'legacy') {
        const remaining = progressIds(next.unassigned).filter(k => !preview.selected.has(k));
        next.unassigned = subset(next.unassigned, new Set(remaining));
      }
      return restoreRow(target, preview.incoming, preview.mode, preview.includeQueue);
    }, preview.marker);
    reset();
    report('Progress updated for ' + name + '.');
    onStorageRefresh();
  }
  return <fieldset disabled={busy} className="min-w-0 space-y-2 text-[11px] break-words text-slate-700 dark:text-slate-200">
    <h4 className="font-bold">Progress Backup &amp; Restore</h4>
    <p>Back up all decks, queues and unassigned progress. Export cards separately as CSV.</p>
    <button type="button" className={control} onClick={() => attempt(download)}>Export Progress JSON</button>
    <label className="block">Restore progress from JSON
      <input type="file" accept=".json,application/json" className="w-full mt-1" onChange={e => {
        const input = e.target.files[0];
        e.target.value = '';
        if (!input) return;
        reset(); setFile(null);
        attempt(async () => setFile(parseDeckBackup(await input.text())));
      }}/>
    </label>
    {file && <button className={control} onClick={() => { reset(); setFile(null); }}>Close backup</button>}
    {(file || options.length > 0) && <>
      <h4 className="font-bold">{file ? 'Backup contents' : 'Review Legacy Progress'}</h4>
      <p>{id ? 'Destination · ' + name : 'Open a destination deck first.'}</p>
      <select className={control} aria-label="Progress source" value={source} onChange={e => reset(e.target.value)}>
        <option value="">Choose progress to review</option>
        {options.map(([key, entry]) => <option key={key} value={key}>{key === 'legacy' ? 'Unassigned' : entry.name + ' · ' + key.slice(0, 8)} ({progressIds(entry).length})</option>)}
      </select>
      {row && <>
        <p>{describe(row)}. {matches.length} matching · {ids.length - matches.length} outside this deck.</p>
        {fromLegacy ? <>
          <p>Choose matching IDs to {file ? 'import' : 'move'}. Other IDs stay unassigned.</p>
          <button type="button" className={control} onClick={() => { pick(matches); review(null); }}>Select matching IDs</button>
          <div className="max-h-40 overflow-auto">{ids.map(key => <label key={key} className="block py-1">
            <input type="checkbox" disabled={!vocab.has(key)} checked={selected.has(key)} onChange={e => {
              pick(e.target.checked ? [...picked, key] : picked.filter(k => k !== key)); review(null);
            }}/> {key} · {row.masteryByVocabId[key] || 'NEW'} · {row.activityByVocabId[key]?.studyCount || 0} events
          </label>)}</div>
        </> : <p>Includes unmatched IDs for recovery if those cards return. The source stays intact.</p>}
        <button className={control} disabled={!id || (fromLegacy && !selected.size)} onClick={() => prepare('merge')}>Preview merge</button>
        {file && !fromLegacy && <button className={control} disabled={!id} onClick={() => prepare('replace')}>Preview replacement</button>}
      </>}
      {preview && <div className="space-y-2 rounded-md bg-amber-50 dark:bg-amber-950/30 p-2">
        <p>{preview.mode === 'merge' ? 'Keep higher mastery and study counts. Combine date ranges.' : 'Replace all mastery, tracking and queue for this deck.'}</p>
        <p>{preview.marker.name} · {describe(preview.result)}</p>
        <button className={control} onClick={() => attempt(apply)}>Confirm {preview.mode}</button>
        <button className={control} onClick={() => review(null)}>Cancel</button>
      </div>}
    </>}
    <p role="status">{message}</p>
  </fieldset>;
}
