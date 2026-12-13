import { countReadyProofs } from '../../../hooks/useBookQaBodyCoverage.js';
import { countInventories } from '../../../hooks/useBookQaPlaybackReadiness.js';
import { storageMonitor } from '../../../services/persistence/storageMonitor.js';
import { prepareDeparture } from '../../../services/navigation/departure.js';
import { useWorkOwner } from '../../../hooks/useWorkOwner.js';
import { openBookChannel, bookWindowId } from '../../../services/persistence/bookChannel.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import App from '../../../App.jsx';
import BookQaSidebar from '../book/BookQaSidebar.jsx';
import BookQaMobileDrawer from '../book/BookQaMobileDrawer.jsx';
import BookQaQuickAudioPopover from '../book/BookQaQuickAudioPopover.jsx';
import BookQaAudioStudio from '../book/BookQaAudioStudio.jsx';
import BookQaDataManager from './BookQaDataManager.jsx';
import { createBookProductionRuntime } from '../../../services/persistence/bookProductionRuntime.js';
import { BOOK_ROUTE_CHANNEL } from '../../../services/persistence/bookProductionNames.js';

export default function BookProductionHost() {
  const [requested, setRequested] = useState(false);
  const requestBook = useCallback(() => setRequested(true), []);
  const [routeChanged, setRouteChanged] = useState(false);
  const reconnect = useRef(null);
  const [startup, setStartup] = useState({ status: 'opening' });
  const [dataOpen, setDataOpen] = useState(false);
  const [dataInitialTab, setDataInitialTab] = useState('library');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [databaseNotice, setDatabaseNotice] = useState('');
  const [noticePaused, setNoticePaused] = useState(false);

  useEffect(() => {
    if (!databaseNotice || noticePaused) return undefined;
    const timer = window.setTimeout(() => setDatabaseNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [databaseNotice, noticePaused]);
  useEffect(() => {
    if (!requested) return;
    let epoch = 0;
    let owned;
    const channel = openBookChannel(BOOK_ROUTE_CHANNEL);
    const close = () => {
      ++epoch;
      owned?.close();
      owned = null;
    };
    const open = async () => {
      const requested = ++epoch;
      try {
        const loaded = await createBookProductionRuntime().open({
          onStale: issue => {
            if (requested !== epoch) return;
            if (issue?.code === 'ROUTE_CHANGED') setRouteChanged(true);
            setError(issue ?? { code: 'REFRESH_REQUIRED', message: 'Book changed in another tab. Review drafts and refresh the library.' });
          }
        });
        if (requested !== epoch) {
          loaded.close?.();
          return;
        }
        owned?.close?.();
        owned = loaded;
        setStartup(loaded);
      } catch {
        if (requested === epoch) {
          owned?.close?.();
          owned = null;
          setStartup({ status: 'error' });
        }
      }
    };
    reconnect.current = () => {
      close();
      setStartup({ status: 'opening' });
      setDataOpen(false);
      setRouteChanged(false);
      setError(null);
      void open();
    };
    channel.onmessage = event => {
      if (bookWindowId && event.data?.sender === bookWindowId) return;
      owned?.connection?.invalidateSource();
      setRouteChanged(true);
      setError({ code: 'ROUTE_CHANGED', message: 'The active Book library changed. Copy any drafts, then reconnect.' });
    };
    const onPageShow = event => {
      if (event.persisted && owned?.connection) {
        owned.connection.invalidateSource();
        setError({ code: 'SOURCE_CHANGED', message: 'Book resumed. Review drafts and refresh the library before playing or exporting.' });
      }
    };
    window.addEventListener('pageshow', onPageShow);
    void open();
    return () => {
      close();
      channel.close();
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [requested]);
  const connection = startup.connection;
  useEffect(() => storageMonitor.bindBook(startup, () => ({
    inventories: countInventories(connection?.presetAudio), proofs: countReadyProofs(connection?.audio)
  })), [startup, connection]);
  useEffect(() => {
    const stale = () => ['book', 'table', 'origin'].forEach(storageMonitor.invalidate);
    window.addEventListener('pageshow', stale);
    window.addEventListener('storage', stale);
    document.addEventListener('visibilitychange', stale);
    return () => {
      window.removeEventListener('pageshow', stale);
      window.removeEventListener('storage', stale);
      document.removeEventListener('visibilitychange', stale);
    };
  }, []);
  useWorkOwner(reason => {
    if (!connection || !['library', 'reconnect'].includes(reason)) return;
    const drafts = connection.presetDrafts?.dirtyCount ?? 0;
    return { busy: connection.pendingWrites || refreshing, token: connection,
      question: drafts ? 'Discard ' + drafts + ' unsaved preset draft(s) across this library and end the session?' : null };
  });
  const refresh = useCallback(async () => {
    if (!connection) return;
    if (routeChanged) {
      if (!window.confirm('Reconnect to the new library? Copy unsaved drafts first. Reconnecting ends this Book session.')) return;
      if (!prepareDeparture('reconnect')?.()) throw Error('Reconnect cancelled or blocked by active work.');
      reconnect.current();
      return;
    }
    setRefreshing(true);
    setError(null);
    try { await connection.refresh({ recoverAudio: true, beforeRemoval: removed => prepareDeparture({ removed })?.() }); }
    catch (issue) {
      setError({ code: issue.code ?? 'BOOK_REFRESH_FAILED', message: issue.message });
      throw issue;
    } finally { setRefreshing(false); }
  }, [connection, routeChanged]);
  return <>
    <App productionBook requestBook={requestBook} bookStartupStatus={startup.status}
      bookQaConnection={connection} BookQaSidebarComponent={BookQaSidebar} BookQaMobileDrawerComponent={BookQaMobileDrawer}
      BookQaQuickAudioPopoverComponent={BookQaQuickAudioPopover} BookQaAudioStudioComponent={BookQaAudioStudio}
      onBookQaRefresh={refresh} onOpenBookQaData={(initialTab = 'library') => {
        if (!prepareDeparture('replace-studio')?.()) return;
        setDataInitialTab(typeof initialTab === 'string' ? initialTab : 'library');
        setDataOpen(true);
      }}
      bookQaRefreshing={refreshing} bookQaRefreshError={error}
    />
    {dataOpen && connection && <BookQaDataManager connection={connection} initialTab={dataInitialTab} onClose={() => setDataOpen(false)}
      onRefresh={refresh} refreshing={refreshing} databaseManagement={startup.databaseManagement}
      peerWarning={error?.message}
      onDatabasePublished={message => { setDatabaseNotice(message); reconnect.current(); }} />}
    {databaseNotice && <div role="status" data-book-database-notice="true"
      onMouseEnter={() => setNoticePaused(true)} onMouseLeave={() => setNoticePaused(false)}
      onFocus={() => setNoticePaused(true)} onBlur={() => setNoticePaused(false)}
      className="fixed bottom-24 left-3 right-3 z-[60] mx-auto flex max-w-sm items-center justify-between gap-3 rounded-xl border border-emerald-300/90 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-lg dark:border-emerald-700/80 dark:bg-slate-900 dark:text-slate-100">
      <span className="min-w-0 flex-1">{databaseNotice}</span>
      <button type="button" className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700" onClick={() => setDatabaseNotice('')}>Dismiss</button>
    </div>}
  </>;
}
