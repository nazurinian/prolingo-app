import { useRef, useState } from 'react';
import { triggerBrowserDownload } from '../../../utils/audioUtils.js';
import BookConfirmationDialog from '../book/BookConfirmationDialog.jsx';
import { DM_CONTROL_BTN, DM_INPUT_CLASS } from './dataManagementUiUtils.js';

const button = DM_CONTROL_BTN + ' border-slate-300 dark:border-slate-700';
const panel = 'min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800';
const input = DM_INPUT_CLASS + ' block w-full min-w-0';

const download = ({ file, filename }) => {
  const url = URL.createObjectURL(file);
  triggerBrowserDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};

const Summary = ({ review }) => <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
  {[['Workspaces', review.workspaces], ['Cards', review.cards], ['Sentences', review.sentences], ['Recordings', review.recordings]].map(([label, count]) =>
    <div key={label} className="rounded-md bg-slate-100 px-2 py-1.5 dark:bg-slate-900">
      <dt>{label}</dt><dd className="font-semibold tabular-nums">{count}</dd>
    </div>)}
</dl>;

export default function BookDatabaseManagementPanel({ management, blocked, onBusy, beforeReplace, onPublished }) {
  const [includePreferences, setIncludePreferences] = useState(true);
  const [incoming, setIncoming] = useState(null);
  const [safety, setSafety] = useState(null);
  const [status, setStatus] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [working, setWorking] = useState('');
  const inFlight = useRef(false);
  const safetyPicker = useRef(null);
  const busy = blocked || Boolean(working);
  const pendingLabel = working && <p role="status" className="text-sm">{working}</p>;
  const run = async (label, task) => {
    if (blocked || inFlight.current) return;
    inFlight.current = true;
    onBusy(true);
    setWorking(label);
    setStatus(null);
    try { await task(); }
    catch (error) { setStatus({ error: true, message: error.message || 'The Book database operation failed.' }); }
    finally {
      inFlight.current = false;
      onBusy(false);
      setWorking('');
    }
  };
  const exportFile = (preferences, isSafety) => run('Verifying and preparing the Book backup.', async () => {
    download(await management.exportBackup({ includePreferences: preferences }));
    if (isSafety) {
      setSafety(null);
      if (safetyPicker.current) safetyPicker.current.value = '';
    }
    setStatus({ message: isSafety
      ? 'Download requested. Choose the saved current-library backup below to verify it.'
      : 'Download requested. Keep the ZIP file for recovery.' });
  });
  const selectRestore = event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setIncoming(null);
    void run('Validating the selected Book backup.', async () => {
      setIncoming({ mode: 'restore', review: await management.inspectRestore(file) });
    });
  };
  const selectPrevious = () => {
    setIncoming(null);
    void run('Checking the previous Book library.', async () => {
      const review = await management.inspectPrevious();
      if (!review) return setStatus({ message: 'There is no previous Book library on this device.' });
      setIncoming({ mode: 'rollback', review });
    });
  };
  const verifySafety = event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setSafety(null);
    void run('Checking the saved backup against the current Book library.', async () => {
      await management.verifySafetyFile(file);
      setSafety(file);
      setStatus({ message: 'The saved backup matches the current Book library.' });
    });
  };
  const publish = () => {
    setConfirm(false);
    void run('Verifying and switching the active Book library.', async () => {
      if (!beforeReplace()) throw Error('Finish or discard your unsaved Book Data changes before switching libraries.');
      // Confirmed operations consume the approved file. A rejected proof must be selected again.
      setSafety(null);
      const { mode, review } = incoming;
      if (mode === 'restore') await management.restore(review, safety);
      else await management.rollback(review, safety);
      onPublished(mode === 'restore' ? 'Book backup restored.' : 'Previous Book library reopened.');
    });
  };
  const rollback = incoming?.mode === 'rollback';
  const confirmLabel = rollback ? 'Switch to previous library' : 'Restore and replace Book library';

  return <section className="space-y-4" data-book-database-management aria-label="Full Database Backup & Restore">
    <div className="space-y-1">
      <h3 className="text-base font-bold">Full Database Backup &amp; Restore</h3>
      <p className="text-sm text-slate-600 dark:text-slate-300">Save or replace the entire Book library, including its presets and recorded audio. Table and Legacy stay outside the backup.</p>
    </div>
    {pendingLabel}
    {status && <p className={status.error ? 'text-sm text-red-700 dark:text-red-300' : 'text-sm text-slate-700 dark:text-slate-200'}
      role={status.error ? 'alert' : 'status'}>{status.message}</p>}
    <div className="grid gap-3 lg:grid-cols-2">
      <div className={panel}>
        <h4 className="font-semibold">Back up Book</h4>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={includePreferences} disabled={busy} onChange={event => setIncludePreferences(event.target.checked)} />
          Include saved Book playback preferences
        </label>
        <p className="text-xs text-slate-600 dark:text-slate-300">Browser voices are checked again on the device that restores the backup.</p>
        <button className={button} type="button" disabled={busy} onClick={() => void exportFile(includePreferences, false)}>Download Book backup</button>
      </div>
      <div className={panel}>
        <h4 className="font-semibold">Restore Book</h4>
        <label className="block space-y-1 text-sm">
          <span>Choose a full Book backup ZIP</span>
          <input className={input} type="file" accept=".zip,application/zip" disabled={busy} onChange={selectRestore} />
        </label>
        <button className={button} type="button" disabled={busy} onClick={selectPrevious}>Review previous library</button>
        {incoming && <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700">
          <h5 className="break-all text-sm font-semibold">{rollback ? 'Previous Book library' : incoming.review.filename}</h5>
          <Summary review={incoming.review} />
          {!rollback && <p className="text-xs">Saved Book playback preference records included: {incoming.review.preferences}.</p>}
          <p className="text-sm">Save and verify a backup of the current library before switching. Finish any unsaved edits in other Book tabs first.</p>
          <button className={button} type="button" disabled={busy} onClick={() => void exportFile(true, true)}>Download current-library backup</button>
          <label className="block space-y-1 text-sm">
            <span>Verify saved current-library backup</span>
            <input ref={safetyPicker} className={input} type="file" accept=".zip,application/zip" disabled={busy} onChange={verifySafety} />
          </label>
          {safety && <p className="break-all text-xs">Verified current-library backup: {safety.name}</p>}
          <button className={button} type="button" disabled={busy || !safety} onClick={() => setConfirm(true)}>{confirmLabel}</button>
        </div>}
      </div>
    </div>
    {confirm && <BookConfirmationDialog destructive title={rollback ? 'Switch to the previous Book library?' : 'Replace the current Book library?'}
      confirmLabel={confirmLabel} onCancel={() => setConfirm(false)} onConfirm={publish}>
      The current library stays available for recovery. Open Book tabs will reconnect, and unsaved edits can be lost.
    </BookConfirmationDialog>}
  </section>;
}
