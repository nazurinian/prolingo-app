import { useCallback, useEffect, useState } from 'react';
import App from '../../../App.jsx';
import BookQaSidebar from '../book/BookQaSidebar.jsx';
import BookQaMobileDrawer from '../book/BookQaMobileDrawer.jsx';
import BookQaQuickAudioPopover from '../book/BookQaQuickAudioPopover.jsx';
import BookQaAudioStudio from '../book/BookQaAudioStudio.jsx';
import BookQaDataManager from './BookQaDataManager.jsx';
import { createBookProductionRuntime } from '../../../services/persistence/bookProductionRuntime.js';
import { BOOK_ROUTE_CHANNEL } from '../../../services/persistence/bookProductionNames.js';

export default function BookProductionHost() {
  const [startup, setStartup] = useState({ status: 'opening' });
  const [dataOpen, setDataOpen] = useState(false);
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
    let epoch = 0;
    let owned;
    const channel = new BroadcastChannel(BOOK_ROUTE_CHANNEL);
    const close = () => {
      ++epoch;
      owned?.close();
      owned = null;
    };
    const open = async () => {
      const requested = ++epoch;
      try {
        const loaded = await createBookProductionRuntime().open();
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
    const onPageShow = event => {
      if (!event.persisted) return;
      setStartup({ status: 'opening' });
      setDataOpen(false);
      void open();
    };
    channel.onmessage = () => {
      close();
      setStartup({ status: 'opening' });
      setDataOpen(false);
      setError(null);
      void open();
    };
    window.addEventListener('pagehide', close);
    window.addEventListener('pageshow', onPageShow);
    void open();
    return () => {
      close();
      channel.close();
      window.removeEventListener('pagehide', close);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);
  const connection = startup.connection;
  const refresh = useCallback(async () => {
    if (!connection) return;
    setRefreshing(true);
    setError(null);
    try { await connection.refresh({ recoverAudio: true }); }
    catch (issue) {
      setError({ code: issue.code ?? 'BOOK_REFRESH_FAILED', message: issue.message });
      throw issue;
    } finally { setRefreshing(false); }
  }, [connection]);
  return <>
    <App productionBook bookStartupStatus={startup.status}
      bookQaConnection={connection} BookQaSidebarComponent={BookQaSidebar} BookQaMobileDrawerComponent={BookQaMobileDrawer}
      BookQaQuickAudioPopoverComponent={BookQaQuickAudioPopover} BookQaAudioStudioComponent={BookQaAudioStudio}
      onBookQaRefresh={refresh} onOpenBookQaData={() => setDataOpen(true)}
      bookQaRefreshing={refreshing} bookQaRefreshError={error}
    />
    {dataOpen && connection && <BookQaDataManager connection={connection} onClose={() => setDataOpen(false)}
      onRefresh={refresh} refreshing={refreshing} databaseManagement={startup.databaseManagement}
      onDatabasePublished={setDatabaseNotice} />}
    {databaseNotice && <div role="status" data-book-database-notice="true"
      onMouseEnter={() => setNoticePaused(true)} onMouseLeave={() => setNoticePaused(false)}
      onFocus={() => setNoticePaused(true)} onBlur={() => setNoticePaused(false)}
      className="fixed bottom-24 left-3 right-3 z-[60] mx-auto flex max-w-sm items-center justify-between gap-3 rounded-xl border border-emerald-300/90 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-lg dark:border-emerald-700/80 dark:bg-slate-900 dark:text-slate-100">
      <span className="min-w-0 flex-1">{databaseNotice}</span>
      <button type="button" className="shrink-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700" onClick={() => setDatabaseNotice('')}>Dismiss</button>
    </div>}
  </>;
}
