import React, { useState } from 'react';
import { bookDemoContent } from '../../../domain/text/bookDemoContent.js';
import { bookDemoCommand } from '../../../domain/text/bookDemos.js';

export default function BookDemos({ session, dispatch, blocked, onCreated, empty = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function create(type) {
    setBusy(true);
    setError('');
    try {
      const expectedRevision = session.getState().revision;
      const result = await dispatch(bookDemoCommand(type, session.getSnapshot().documents), { expectedRevision });
      if (!result?.ok) throw Error(result?.error?.message || 'Could not create demos. Review the library and try again.');
      onCreated(result.result.documentIds[0]);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  const actions = <fieldset disabled={blocked || busy} className="space-y-2 text-xs">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
      {bookDemoContent.map(({ type, title }) => <button type="button" key={type} onClick={() => create(type)}
        className="rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50 dark:bg-slate-800 py-2.5 px-2 flex items-center justify-between sm:block text-left disabled:opacity-50">
        <strong className="block capitalize text-indigo-700 dark:text-indigo-300">{type}</strong>
        <span className="sm:block mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{title}</span>
      </button>)}
    </div>
    <button type="button" className="font-semibold text-indigo-700 dark:text-indigo-300 py-2 px-3 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800 disabled:opacity-45" onClick={() => create('all')}>Create All Demos</button>
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
  </fieldset>;
  return empty ? <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-700">
    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Try a demo Workspace</p>{actions}
  </div> : <details className="max-w-2xl">
    <summary className="text-sm text-indigo-700 dark:text-indigo-300 font-semibold cursor-pointer py-1">Create Demo Workspaces</summary>
    {actions}
  </details>;
}
