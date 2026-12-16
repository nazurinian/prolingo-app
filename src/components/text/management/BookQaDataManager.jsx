import BookDemos from './BookDemos.jsx';
import { useWorkOwner } from '../../../hooks/useWorkOwner.js';
import { prepareDeparture } from '../../../services/navigation/departure.js';
import { useNavigationLayer, useUnloadGuard } from '../../../services/navigation/appNavigation.js';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { isBookQaDestructiveCommand } from '../../../domain/text/bookQaCapabilities.js';
import { BOOK_JSON_MAX_BYTES, inspectBookJson } from '../../../domain/text/bookQaTransferDomain.js';
import DataManagementLibraryExplorer from './DataManagementLibraryExplorer.jsx';
import DataManagementWorkspaceInspector from './DataManagementWorkspaceInspector.jsx';
import DataManagementStructuredEditor from './DataManagementStructuredEditor.jsx';
import BookConfirmationDialog from '../book/BookConfirmationDialog.jsx';
import BookDataInformation from './BookDataInformation.jsx';
import BookDatabaseManagementPanel from './BookDatabaseManagementPanel.jsx';
import { DM_CONTROL_BTN, DM_INPUT_CLASS, resolveBookEditorPath } from './dataManagementUiUtils.js';

const button = DM_CONTROL_BTN + ' border-slate-300 dark:border-slate-700';
const tabs = [
  ['library', 'Library'],
  ['workspace', 'Workspace & Speakers'],
  ['cards', 'Cards, Units & Sentences'],
  ['json', 'JSON Transfer']
];
const destructiveTitles = {
  'collection.delete': 'Delete Collection?', 'document.delete': 'Delete Workspace?',
  'block.delete': 'Delete Card?', 'contentUnit.delete': 'Delete Unit?', 'segment.delete': 'Delete Sentence?',
  'contentUnit.merge': 'Merge Units?', 'paragraphSegments.merge': 'Merge Sentences?',
  'conversationSegments.merge': 'Merge Sentences?', 'speaker.remove': 'Remove Speaker?'
};

const saveJson = (data, scope) => {
  const serialized = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  if (serialized.size > BOOK_JSON_MAX_BYTES) throw Error('Export exceeds 16 MiB. Export smaller scopes separately.');
  const url = URL.createObjectURL(serialized);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'PL_BOOK_' + scope.toUpperCase() + '_' + data.exportedAt.replace(/[:.]/g, '-') + '.json';
  try { link.click(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
};

const pluralize = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

function BookJsonTransfer({ session, selection, catalog, dispatch, blocked, onImportStateChange }) {
  const fileToken = useRef(0);
  const [reading, setReading] = useState(null);
  const [preview, setPreview] = useState(null);
  const [destination, setDestination] = useState('root');
  const [name, setName] = useState('');
  const [status, setStatus] = useState(null);
  useEffect(() => () => { fileToken.current++; }, []);
  useLayoutEffect(() => {
    // A file can finish reading or its destination can change during traversal.
    onImportStateChange?.(reading || preview ? Symbol() : null);
    return () => onImportStateChange?.(null);
  }, [reading, preview, destination, name, onImportStateChange]);

  const resetPreview = () => {
    fileToken.current++;
    setPreview(null);
    setReading(null);
    setStatus(null);
  };
  const readFile = async event => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    resetPreview();
    const token = fileToken.current;
    const revision = session.getState().revision;
    setReading(token);
    try {
      if (file.size > BOOK_JSON_MAX_BYTES) throw Error('JSON must be 16 MiB or smaller.');
      const candidate = JSON.parse(await file.text());
      if (token !== fileToken.current) return;
      const { scope, workspaceCount, collectionCount } = inspectBookJson(candidate);
      setDestination(['collection', 'library'].includes(scope) ? 'preserve' : 'root');
      setName('');
      setPreview({ candidate, revision, scope, workspaceCount, collectionCount, filename: file.name });
    } catch (error) {
      if (token === fileToken.current) setStatus({ error: true, message: error.message });
    } finally {
      if (token === fileToken.current) setReading(null);
    }
  };
  const importCopy = async event => {
    event.preventDefault();
    if (blocked || !preview || preview.revision !== session.getState().revision) return;
    const target = destination === 'new' ? { kind: 'new', name } : ['root', 'preserve'].includes(destination)
      ? { kind: destination } : { kind: 'existing', collectionId: destination };
    const result = await dispatch({ type: 'bookPack.import', payload: { candidate: preview.candidate, destination: target } },
      { expectedRevision: preview.revision });
    if (result.ok) {
      const { documentIds, collectionIds } = result.result;
      resetPreview();
      setStatus({ message: `Imported ${pluralize(documentIds.length, 'Workspace copy', 'Workspace copies')} and ${pluralize(collectionIds.length, 'new Collection')}.` });
    }
  };
  const exportJson = async scope => {
    try {
      saveJson(await session.exportCurrentBookJson(scope), scope);
      setStatus({ message: 'JSON download started. Export recording bytes separately with Portable Audio.' });
    } catch (error) {
      setStatus({ error: true, message: error.message });
    }
  };
  const canPreserve = preview && ['collection', 'library'].includes(preview.scope);
  const stale = preview && preview.revision !== session.getState().revision;

  return <section className="space-y-4" aria-label="Book JSON Transfer">
    <p className="text-sm text-slate-600 dark:text-slate-300">JSON files export authored content, identities and recording reference metadata without audio bytes. Use <strong>Audio Import &amp; Export → Portable Audio</strong> for recordings, or <strong>Backup &amp; Restore</strong> for exact full-library recovery.</p>
    <div className="flex flex-wrap gap-2">
      {[['workspace', 'Workspace', !selection.workspaceId], ['collection', 'Custom Collection', !selection.collectionId],
        ['root', 'Root', false], ['library', 'Full Library', false]].map(([scope, label, unavailable]) =>
        <button key={scope} type="button" className={button} disabled={blocked || unavailable}
          title={unavailable ? 'Select a ' + label + ' in Library first.' : undefined}
          onClick={() => exportJson(scope)}>Export {label} JSON</button>)}
    </div>
    <form className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700" onSubmit={importCopy}>
      <p className="text-sm text-slate-600 dark:text-slate-300">Import adds new copies with fresh local identities and source lineage. Existing Workspaces stay in place. Attach, sync and replace restore are unavailable here.</p>
      <label className="block max-w-lg space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100">
        <span>{preview ? 'Choose a different Book JSON file' : 'Choose Book JSON'}</span>
        <input type="file" accept=".json,application/json" onChange={readFile} disabled={blocked}
          className={DM_INPUT_CLASS + ' block w-full min-w-0 file:mr-3 file:rounded-md file:border-0 file:bg-slate-200 file:px-2.5 file:py-1.5 file:text-slate-800 dark:file:bg-slate-700 dark:file:text-slate-100'} />
      </label>
      {reading && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Reading the file…</p>}
      {preview && <div className="max-w-lg space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-indigo-800/80 dark:bg-indigo-950/30">
        <p data-book-json-preview className="break-all text-sm font-semibold text-slate-900 dark:text-white">
          Reviewed file: {preview.filename} · {pluralize(preview.workspaceCount, 'Workspace')} · {pluralize(preview.collectionCount, 'Collection')}
        </p>
        <label className="block text-sm font-semibold text-slate-800 dark:text-slate-100">Import destination
          <select className={DM_INPUT_CLASS + ' mt-1 w-full'} value={destination} disabled={blocked}
            onChange={event => setDestination(event.target.value)}>
            {canPreserve && <option value="preserve">{preview.scope === 'library' ? 'Preserve Root and Custom Collections' : 'Preserve as a new Collection'}</option>}
            {preview.scope !== 'library' && preview.workspaceCount > 0 && <>
              <option value="root">Root — Default Collection</option>
              <option value="new">Create New Collection</option>
              {catalog.collections.map(collection => <option key={collection.id} value={collection.id}>{collection.title} ({collection.id})</option>)}
            </>}
          </select>
        </label>
        {destination === 'new' && <label className="block text-sm font-semibold text-slate-800 dark:text-slate-100">New destination Collection name
          <input required maxLength={160} value={name} onChange={event => setName(event.target.value)} disabled={blocked}
            className={DM_INPUT_CLASS + ' mt-1 w-full'} />
        </label>}
        {preview.scope === 'collection' && destination !== 'preserve' && <p className="text-xs text-slate-600 dark:text-slate-300">Only the Workspaces will be copied into this destination.</p>}
        {stale && <p role="status" className="text-xs font-medium text-amber-800 dark:text-amber-200">The library changed. Choose the file again to review the latest destination.</p>}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="submit" className={DM_CONTROL_BTN + ' border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700'} disabled={blocked || stale || (!preview.workspaceCount && !canPreserve)}>Import as new copy</button>
          <button type="button" className={button} disabled={blocked} onClick={resetPreview}>Cancel import</button>
        </div>
      </div>}
      {reading && !preview && <button type="button" className={button} disabled={blocked} onClick={resetPreview}>Cancel import</button>}
    </form>
    {status && <p role={status.error ? 'alert' : 'status'} className={`text-sm font-medium ${status.error ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}>{status.message}</p>}
  </section>;
}

const isPointerOutsideRect = (event, rect) => (
  event.clientX < rect.left
  || event.clientX > rect.right
  || event.clientY < rect.top
  || event.clientY > rect.bottom
);

export default function BookQaDataManager({ connection, initialTab = 'library', onClose, onRefresh, refreshing, databaseManagement, onDatabasePublished, peerWarning }) {
  const { session } = connection;
  const dialog = useRef(null);
  const openerRef = useRef(null);
  const pointerDownBackdropRef = useRef(false);
  const trackedDraftKeysRef = useRef(new Map());
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const [tab, setTab] = useState(() => (
    ['library', 'cards', 'json', 'backup', 'information'].includes(initialTab) ? initialTab : 'library'
  ));
  const [query, setQuery] = useState('');
  const [actionError, setActionError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [closeGuard, setCloseGuard] = useState(false);
  const [importToken, setImportToken] = useState(null);
  const jsonImportActive = Boolean(importToken);
  // Draft edits publish a new immutable state without advancing command revision.
  const departureToken = useMemo(() => Symbol(), [state, importToken]);
  const [databaseBusy, setDatabaseBusy] = useState(false);
  const blocked = state.pending || refreshing || databaseBusy;
  useUnloadGuard(Boolean(blocked || jsonImportActive || state.draftCount));
  const availableTabs = databaseManagement ? [...tabs, ['backup', 'Backup & Restore'], ['information', 'Information']] : tabs;
  const { view } = state;
  const reloadRequired = actionError?.reloadRequired || state.error?.reloadRequired;

  useEffect(() => {
    const node = dialog.current;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node.showModal();
    return () => {
      node.close();
      const opener = openerRef.current;
      if (opener?.isConnected) {
        requestAnimationFrame(() => {
          try { opener.focus({ preventScroll: true }); } catch { /* ignore */ }
        });
      }
    };
  }, []);

  const hasUnsavedWork = () => {
    if (jsonImportActive) return true;
    for (const [id, key] of trackedDraftKeysRef.current.entries()) {
      try {
        if (session.getDraft(key) !== undefined) return true;
        trackedDraftKeysRef.current.delete(id);
      } catch {
        trackedDraftKeysRef.current.delete(id);
      }
    }
    return false;
  };

  useWorkOwner(reason => {
    if (reason === 'reconnect') return { busy: blocked, question: hasUnsavedWork() ? 'Discard unsaved Book Data and import work on reconnect?' : null };
    if (reason !== 'environment') return;
    return { busy: blocked || Boolean(confirm || closeGuard), token: departureToken,
      question: hasUnsavedWork() ? 'Discard unsaved Book Data changes and leave?' : null,
      commit: () => {
        for (const key of trackedDraftKeysRef.current.values()) session.clearDraft(key);
        onClose();
      } };
  });
  const requestClose = (origin = 'button') => {
    if (blocked) return;
    if (confirm) {
      if (origin === 'escape') setConfirm(null);
      return;
    }
    if (closeGuard) {
      if (origin === 'escape') setCloseGuard(false);
      return;
    }
    if (hasUnsavedWork()) {
      setCloseGuard(true);
      return;
    }
    onClose();
  };

  useNavigationLayer(true, () => requestClose('escape'), 'data');

  const trackedSetDraft = (key, value) => {
    session.setDraft(key, value);
    trackedDraftKeysRef.current.set(JSON.stringify(key), key);
  };
  const trackedClearDraft = key => {
    trackedDraftKeysRef.current.delete(JSON.stringify(key));
    session.clearDraft(key);
  };

  const execute = async (command, options) => {
    setActionError(null);
    if (['document.delete', 'collection.delete'].includes(command.type) && !prepareDeparture({ deleting: command.payload.id })?.()) {
      return { ok: false };
    }
    const result = await session.dispatch(command, options);
    if (!result.ok) setActionError(result.error);
    if (result.ok && command.type === 'document.create') session.navigate({ workspaceId: result.result.id });
    if (result.ok && command.type === 'bookPack.import' && result.result.documentIds.length) {
      session.navigate({ workspaceId: result.result.documentIds[0] });
    }
    return result;
  };
  const dispatch = (command, options = {}) => {
    if (isBookQaDestructiveCommand(command)) {
      setConfirm({ command, revision: state.revision });
      return Promise.resolve({ ok: false });
    }
    return execute(command, options);
  };
  const navigate = selection => {
    if (blocked || confirm) return false;
    if (!reloadRequired) setActionError(null);
    return session.navigate(selection);
  };
  const refresh = async () => {
    if (hasUnsavedWork() && !window.confirm('Refreshing may invalidate pending edits or your import preview. Copy any work you need before continuing. Refresh now?')) return;
    try {
      await onRefresh();
      setActionError(null);
    } catch (error) {
      setActionError({ code: error.code, message: error.message, reloadRequired: true });
    }
  };
  const shared = { view, isPending: blocked || Boolean(confirm) || reloadRequired, onNavigate: navigate, onDispatch: dispatch,
    getDraft: session.getDraft, setDraft: trackedSetDraft, clearDraft: trackedClearDraft, book: true };
  const { catalog, selection } = view;
  const { unit, cardIndex, unitIndex, sentenceIndex } = resolveBookEditorPath(view.workspace?.presentation?.cards, selection);
  const parentPath = [view.workspace?.document.title,
    cardIndex >= 0 && `Card ${cardIndex + 1}`,
    unitIndex >= 0 && `${unit.kind === 'turn' ? 'Turn' : 'Section'} ${unitIndex + 1}`,
    sentenceIndex >= 0 && `Sentence ${sentenceIndex + 1}`
  ].filter(Boolean).join(' / ');
  const searchTerm = query.trim().toLowerCase();
  const matches = searchTerm ? [
    ...catalog.rootDocuments.map(doc => ({ doc, group: 'Root' })),
    ...catalog.collections.flatMap(collection => collection.documents.map(doc => ({ doc, group: collection.title })))
  ].filter(({ doc }) => doc.title.toLowerCase().includes(searchTerm)) : [];
  const shownError = actionError || state.error;
  return <dialog ref={dialog} aria-labelledby="book-data-title" data-book-data-manager
    onCancel={event => {
      // File inputs emit a separate bubbling cancel event when their picker is dismissed.
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      requestClose('escape');
    }}
    onPointerDown={event => {
      const node = dialog.current;
      pointerDownBackdropRef.current = Boolean(
        node
        && event.target === node
        && isPointerOutsideRect(event, node.getBoundingClientRect())
      );
    }}
    onClick={event => {
      const startedOutside = pointerDownBackdropRef.current;
      pointerDownBackdropRef.current = false;
      const node = dialog.current;
      if (!startedOutside || !node || event.target !== node) return;
      if (event.clientX === 0 && event.clientY === 0) return;
      if (isPointerOutsideRect(event, node.getBoundingClientRect())) {
        requestClose('backdrop');
      }
    }}
    className="prolingo-modal-dialog max-h-[92dvh] w-[min(96vw,72rem)] max-w-none overflow-auto overscroll-contain custom-scrollbar [scrollbar-gutter:stable] rounded-2xl border border-slate-300 dark:border-slate-600/90 bg-slate-50 dark:bg-slate-900 p-0 text-slate-900 dark:text-slate-100 shadow-2xl ring-1 ring-slate-900/10 dark:ring-white/10">
    <header className="sticky top-0 z-20 space-y-2 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 sm:p-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="book-data-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Book Data</h2>
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          <button type="button" className={button} disabled={blocked || Boolean(confirm)} onClick={refresh}>Refresh library</button>
          <button type="button" className={button} disabled={blocked} onClick={() => requestClose('button')}>Back to Reader</button>
        </div>
      </div>
      <nav aria-label="Book Data sections" className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 -mx-0.5 px-0.5 py-0.5">
        {availableTabs.map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id}
          className={`${DM_CONTROL_BTN} shrink-0 whitespace-nowrap ${
            tab === id
              ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/75 dark:text-indigo-100'
              : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-600'
          }`}
          disabled={blocked || Boolean(confirm)} onClick={() => setTab(id)}>{label}</button>)}
      </nav>
      {view.workspace && <p className="truncate sm:whitespace-normal sm:break-words text-xs font-semibold text-slate-600 dark:text-slate-300" title={tab === 'cards' ? parentPath : view.workspace.document.title} data-book-data-parent={tab === 'cards' ? '' : undefined}>
        {tab === 'cards' ? parentPath : view.workspace.document.title}
      </p>}
      {peerWarning && <p role="alert">{peerWarning}</p>}
      {shownError && <p role="alert" data-book-data-error={shownError.code}
        className="text-sm text-red-700 dark:text-red-300">{shownError.code} · {shownError.message}{reloadRequired && ' Refresh the library before retrying.'}</p>}
    </header>
    <div className="p-4 sm:p-5">
      {tab === 'library' && <div className="space-y-5">
        <BookDemos session={session} dispatch={dispatch} blocked={blocked || Boolean(confirm) || reloadRequired || hasUnsavedWork()}
          onCreated={() => setQuery('')} />
        <label className="flex max-w-xl flex-col gap-2 text-sm font-semibold sm:flex-row sm:items-center sm:gap-4">
          <span className="shrink-0">Search Workspace names</span>
          <input type="search" value={query} className={DM_INPUT_CLASS + ' min-w-0 flex-1'}
            disabled={blocked || Boolean(confirm)} onChange={event => setQuery(event.target.value)} />
        </label>
        {searchTerm ? <ul className="space-y-1">
          {matches.map(({ doc, group }) => <li key={doc.id}>
            <button type="button" className={button} disabled={blocked}
              onClick={() => { if (navigate({ workspaceId: doc.id })) { setQuery(''); setTab('workspace'); } }}>{doc.title} · {group}</button>
          </li>)}
          {!matches.length && <li className="text-sm">No matching Workspaces.</li>}
        </ul> : <DataManagementLibraryExplorer {...shared} />}
      </div>}
      {tab === 'workspace' && <>
        <DataManagementWorkspaceInspector {...shared} />
        {view.workspace && <p className="mt-2 text-sm">Use Title and Heading audio in the Reader to set the independent Show and Read policies.</p>}
      </>}
      {tab === 'cards' && (view.workspace ? <DataManagementStructuredEditor key={selection.workspaceId} {...shared} snapshot={session.getSnapshot()} />
        : <p className="text-sm">Select a Workspace in Library to edit its Cards.</p>)}
      <div hidden={tab !== 'json'}><BookJsonTransfer session={session} selection={selection} catalog={catalog}
        dispatch={dispatch} blocked={shared.isPending} onImportStateChange={setImportToken} /></div>
      {tab === 'information' && databaseManagement && <BookDataInformation management={databaseManagement} />}
      {tab === 'backup' && databaseManagement && <BookDatabaseManagementPanel management={databaseManagement}
        blocked={Boolean(state.pending || refreshing || confirm)} onBusy={setDatabaseBusy}
        beforeReplace={() => !hasUnsavedWork() && prepareDeparture('library')?.()} onPublished={onDatabasePublished} />}
    </div>
    {closeGuard && <BookConfirmationDialog
      title="Unsaved Book Data changes"
      confirmLabel="Discard & Close"
      onCancel={() => setCloseGuard(false)}
      onConfirm={() => {
        for (const key of trackedDraftKeysRef.current.values()) {
          try { session.clearDraft(key); } catch { /* ignore */ }
        }
        trackedDraftKeysRef.current.clear();
        setCloseGuard(false);
        onClose();
      }}
    >
      You have unsaved Book Data edits or an active JSON import preview. Closing now will discard them.
    </BookConfirmationDialog>}
    {confirm && <BookConfirmationDialog destructive title={destructiveTitles[confirm.command.type] ?? 'Confirm library change?'}
      confirmLabel="Confirm change" onCancel={() => setConfirm(null)} onConfirm={() => {
        const { command, revision } = confirm;
        setConfirm(null);
        if (!blocked) void execute(command, { confirmed: true, expectedRevision: revision });
      }}>
      Apply this change to {confirm.command.payload?.id ?? view.workspace?.document.title ?? 'the selected items'}?
      Authored content and its audio references may be removed.
    </BookConfirmationDialog>}
  </dialog>;
}
