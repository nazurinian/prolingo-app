import { useCallback, useEffect, useState } from 'react';
import App from '../../../App.jsx';
import BookQaSidebar from '../book/BookQaSidebar.jsx';
import BookQaMobileDrawer from '../book/BookQaMobileDrawer.jsx';
import BookQaQuickAudioPopover from '../book/BookQaQuickAudioPopover.jsx';
import BookQaAudioStudio from '../book/BookQaAudioStudio.jsx';
import BookQaDataManager from './BookQaDataManager.jsx';
import { createBookProductionRuntime } from '../../../services/persistence/bookProductionRuntime.js';

export default function BookProductionHost() {
  const [startup, setStartup] = useState({ status: 'opening' });
  const [dataOpen, setDataOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  useEffect(() => {
    let epoch = 0;
    let owned;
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
        owned = loaded;
        setStartup(loaded);
      } catch {
        if (requested === epoch) setStartup({ status: 'error' });
      }
    };
    const onPageShow = event => {
      if (!event.persisted) return;
      setStartup({ status: 'opening' });
      setDataOpen(false);
      void open();
    };
    window.addEventListener('pagehide', close);
    window.addEventListener('pageshow', onPageShow);
    void open();
    return () => {
      close();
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
      onRefresh={refresh} refreshing={refreshing} />}
  </>;
}
