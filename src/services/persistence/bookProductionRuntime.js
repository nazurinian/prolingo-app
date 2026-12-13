import { requireBookRoute } from './bookReadAuthority.js';
import { classifyLegacyBookSource, hasLegacySource } from './bookLegacySource.js';
import { openBookChannel } from './bookChannel.js';
import { backfillTextContentUnits } from '../../domain/text/textContentUnitDomain.js';
import { connectProductionBook } from '../bookQaSessionService.js';
import { createProductionBookStore } from './textDataManagementPersistenceService.js';
import { createBookRecoveryCoordinator } from './bookRecoveryCoordinator.js';
import { createBookRecoveryRouteJournal } from './bookRecoveryRouteJournal.js';
import { createBookRecoveryPreferences } from './bookRecoveryPreferences.js';
import { createBookProductionPreferences } from './bookProductionPreferences.js';
import { createBookDatabaseManagement } from './bookDatabaseManagement.js';
import { readBookCheckpoint } from './bookRecoveryStorage.js';
import { verifyAudio } from './bookRecoveryVerification.js';
import { BOOK_PREFERENCES_DB, BOOK_ROUTE_DB, BOOK_WRITER_LOCK, isProductionBookLibrary, newProductionBookLibrary } from './bookProductionNames.js';

const blank = () => backfillTextContentUnits({ schemaVersion: 1, initialized: true,
  activeDocumentId: null, counters: {}, collections: [], documents: [], blocks: [], segments: [], audioVariants: [] }).snapshot;

export const createBookProductionRuntime = () => {
  const locks = navigator.locks;
  const journal = createBookRecoveryRouteJournal(BOOK_ROUTE_DB);
  const preferences = createBookRecoveryPreferences(BOOK_PREFERENCES_DB);
  const capture = async library => {
    const checkpoint = await readBookCheckpoint(library, preferences);
    await verifyAudio(library, checkpoint.rows, checkpoint.audio);
    return checkpoint;
  };
  const authority = createBookRecoveryCoordinator({ locks, name: BOOK_WRITER_LOCK, journal, capture });
  const provision = () => locks.request(BOOK_WRITER_LOCK, async () => {
    let state = await journal.readOptional();
    if (state?.active || (state?.pending && state.pending.kind !== 'initial-library')) return state;
    if (await hasLegacySource()) return null;
    if (!state) {
      const pending = { kind: 'initial-library', candidate: newProductionBookLibrary() };
      await journal.commit(0, { active: null, pending });
      state = await journal.read();
    }
    const library = state.pending.candidate;
    const store = createProductionBookStore(library);
    const loaded = await store.loadState().catch(error => {
      if (error.databaseMissing) return store.initialize({ snapshot: blank() });
      throw error;
    });
    if (loaded.snapshot.documents.length || loaded.snapshot.collections.length) throw Error('Pending Book setup has unexpected content');
    if (!(await preferences.read(library))) await preferences.install(library, []);
    if (await hasLegacySource()) return null;
    await journal.commit(state.revision, { active: { library, generation: 1 }, pending: null });
    return journal.read();
  });

  return {
    async open({ onStale } = {}) {
      const existing = await journal.readOptional();
      const state = existing?.pending?.kind === 'book-database-restore' ? await authority.keepCurrentAfterInterrupt()
        : existing?.active || existing?.pending?.kind === 'legacy-cutover' ? existing : await provision();
      if (!state) return { status: await classifyLegacyBookSource() };
      if (state.pending) return { status: 'maintenance' };
      const route = state.active;
      if (!isProductionBookLibrary(route?.library) || route.generation < 1) throw Error('Book startup route cannot be verified');
      const store = createProductionBookStore(route.library);
      const storage = createBookProductionPreferences(route.library, preferences);
      let connection;
      const updates = openBookChannel(route.library + ':content');
      let changed = false;
      updates.onmessage = () => {
        changed = true;
        connection?.invalidateSource();
        onStale?.();
      };
      try {
        await storage.reload();
        const adapter = store.connect(run => authority.runWrite(route, run));
        // Profile checks can already be inside a preference writer. Recursively
        // acquiring its shared lock could deadlock behind an exclusive restore.
        // Reads publish no writes. Validate their generation at completion.
        adapter.readCurrent = async () => {
          const loaded = await store.loadState();
          const state = await journal.read();
          try { requireBookRoute(state, route); }
          catch (error) {
            if (!changed) {
              changed = true;
              connection?.invalidateSource();
            }
            onStale?.(error);
            throw error;
          }
          return loaded;
        };
        adapter.reportReadFailure = () => onStale?.({ code: 'REFRESH_REQUIRED',
          message: 'Book storage could not be verified. Review your drafts and refresh the library.' });
        adapter.publishChange = () => updates.postMessage(null);
        connection = connectProductionBook(adapter, await store.loadState(), storage);
        await connection.refresh({ recoverAudio: true });
        const latest = await authority.readStartup();
        if (latest.pending || latest.active?.generation !== route.generation || latest.active?.library !== route.library) {
          throw Error('Book storage changed during startup. Reload to connect to the current library.');
        }
        if (changed) connection.invalidateSource();
        return { status: 'ready', connection, databaseManagement: createBookDatabaseManagement({ route, authority, capture, preferences }),
          close() { updates.close(); connection.session.dispose(); storage.dispose(); } };
      } catch (error) {
        updates.close();
        connection?.session.dispose();
        storage.dispose();
        throw error;
      }
    }
  };
};
