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

const formatBackupError = raw => {
  const detail = String(raw || '').trim();
  if (/end-of-central-directory|zip|archive|corrupt|invalid signature/i.test(detail)) {
    return {
      summary: 'This file is not a valid ProLingo Book backup ZIP. Choose an unmodified backup ZIP exported from Backup & Restore.',
      detail
    };
  }
  return { summary: detail || 'The Book database operation failed.', detail: '' };
};

const ScopedFeedback = ({ feedback }) => {
  if (!feedback) return null;
  return (
    <div
      role={feedback.error ? 'alert' : 'status'}
      className={`rounded-lg border px-3 py-2 text-xs ${
        feedback.error
          ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800/80 dark:bg-red-950/40 dark:text-red-200'
          : 'border-emerald-300/80 bg-emerald-50/80 text-emerald-900 dark:border-emerald-800/80 dark:bg-emerald-950/35 dark:text-emerald-200'
      }`}
    >
      <p className="font-medium">{feedback.message}</p>
      {feedback.detail && feedback.detail !== feedback.message && (
        <details className="mt-1 text-[11px] opacity-85">
          <summary className="cursor-pointer font-semibold">Technical detail</summary>
          <p className="mt-1 break-words font-mono">{feedback.detail}</p>
        </details>
      )}
    </div>
  );
};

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
  const pendingLabel = working && <p role="status" className="text-sm font-medium text-indigo-700 dark:text-indigo-300">{working}</p>;
  const run = async (scope, label, task) => {
    if (blocked || inFlight.current) return;
    inFlight.current = true;
    onBusy(true);
    setWorking(label);
    setStatus(null);
    try { await task(); }
    catch (error) {
      const formatted = formatBackupError(error?.message);
      setStatus({ scope, error: true, message: formatted.summary, detail: formatted.detail });
    }
    finally {
      inFlight.current = false;
      onBusy(false);
      setWorking('');
    }
  };
  const exportFile = (preferences, isSafety) => run(isSafety ? 'restore' : 'backup', 'Verifying and preparing the Book backup.', async () => {
    download(await management.exportBackup({ includePreferences: preferences }));
    if (isSafety) {
      setSafety(null);
      if (safetyPicker.current) safetyPicker.current.value = '';
    }
    setStatus({
      scope: isSafety ? 'restore' : 'backup',
      message: isSafety
        ? 'Download requested. Choose the saved current-library backup below to verify it.'
        : 'Download requested. Keep the ZIP file for recovery.'
    });
  });
  const selectRestore = event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setIncoming(null);
    void run('restore', 'Validating the selected Book backup.', async () => {
      setIncoming({ mode: 'restore', review: await management.inspectRestore(file) });
    });
  };
  const selectPrevious = () => {
    setIncoming(null);
    void run('restore', 'Checking the previous Book library.', async () => {
      const review = await management.inspectPrevious();
      if (!review) return setStatus({ scope: 'restore', message: 'There is no previous Book library on this device.' });
      setIncoming({ mode: 'rollback', review });
    });
  };
  const verifySafety = event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setSafety(null);
    void run('restore', 'Checking the saved backup against the current Book library.', async () => {
      await management.verifySafetyFile(file);
      setSafety(file);
      setStatus({ scope: 'restore', message: 'The saved backup matches the current Book library.' });
    });
  };
  const publish = () => {
    setConfirm(false);
    void run('restore', 'Verifying and switching the active Book library.', async () => {
      if (!beforeReplace()) throw Error('Library switch cancelled or blocked. Finish active work and review unsaved drafts before switching libraries.');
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
  const backupFeedback = status?.scope === 'backup' ? status : null;
  const restoreFeedback = status?.scope === 'restore' ? status : null;

  return <section className="space-y-4" data-book-database-management aria-label="Full Database Backup & Restore">
    <div className="space-y-1">
      <h3 className="text-base font-bold text-slate-900 dark:text-white">Full Database Backup &amp; Restore</h3>
      <p className="text-sm text-slate-600 dark:text-slate-300">Save or replace the entire Book library, including its presets and recorded audio. Table and Legacy stay outside the backup.</p>
    </div>
    {pendingLabel}
    <div className="grid gap-3 lg:grid-cols-2">
      <div className={panel}>
        <h4 className="font-semibold text-slate-900 dark:text-white">Back up Book</h4>
        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
          <input type="checkbox" checked={includePreferences} disabled={busy} onChange={event => setIncludePreferences(event.target.checked)} />
          Include saved Book playback preferences
        </label>
        <p className="text-xs text-slate-600 dark:text-slate-300">Browser voices are checked again on the device that restores the backup.</p>
        <button className={button} type="button" disabled={busy} onClick={() => void exportFile(includePreferences, false)}>Download Book backup</button>
        <ScopedFeedback feedback={backupFeedback} />
      </div>
      <div className={panel}>
        <h4 className="font-semibold text-slate-900 dark:text-white">Restore Book</h4>
        <label className="block space-y-1 text-sm text-slate-700 dark:text-slate-200">
          <span>Choose a full Book backup ZIP</span>
          <input className={input} type="file" accept=".zip,application/zip" disabled={busy} onChange={selectRestore} />
        </label>
        <button className={button} type="button" disabled={busy} onClick={selectPrevious}>Review previous library</button>
        <ScopedFeedback feedback={restoreFeedback} />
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
