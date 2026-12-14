import { verifyBookCompletion } from './persistence/bookReadAuthority.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import {
  freezeTextManagementView, getTextManagementBookSetting, resolveTextManagementSelection, selectTextDataManagementState,
  TextDataManagementError, validateTextManagementSnapshot
} from '../domain/text/textDataManagementDomain.js';
import { createTextDataManagementSession } from './textDataManagementSession.js';
import { isBookQaDestructiveCommand, isBookQaNativeCommand, isBookQaWorkspace } from '../domain/text/bookQaCapabilities.js';
import { createBookJsonExport } from '../domain/text/bookQaTransferDomain.js';
import { createBookQaAudioSession } from './bookQaAudioSessionService.js';
import { createBookQaPackagePlaybackPreferences } from './persistence/bookQaPackagePlaybackPreferences.js';
import { hasCompatibleBookAudioPackages, readBookAudioPackages } from '../domain/text/bookQaAudioPackageDomain.js';
import { readBookOrdinaryRuntime, readBookPlaybackSystem } from '../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { describeBookPresetNavigation } from './bookQaPresetNavigationService.js';
import { resolveTextLibraryDocumentTree } from '../domain/text/textLibraryDomain.js';
import { createBookQaPresetDrafts } from './bookQaPresetDraftService.js';
import { createBookQaPresetPlayback } from './bookQaPresetPlaybackService.js';
import { createBookQaPresetDownloads } from './bookQaPresetDownloadService.js';
import { isBookPresetIntentLibrary } from './persistence/textContentUnitPersistenceService.js';
import { isProductionBookLibrary } from './persistence/bookProductionNames.js';

const origins = new Set(['https://text-uat.prolingo.web.id']);
for (const host of ['localhost', '127.0.0.1', '[::1]']) {
  for (const port of [4173, 5173]) origins.add(`http://${host}:${port}`);
}

export const isBookQaOrigin = origin => origins.has(origin);

const access = { boundary: 'disposable', permissions: ['catalog', 'content'], bookAuthoring: true };
const failure = (code, message) => new TextDataManagementError(code, message);

const reconcileSelection = (snapshot, previous) => {
  if (!previous) {
    const first = snapshot.documents.find(isBookQaWorkspace);
    return first ? { workspaceId: first.id } : { collectionId: null };
  }
  const workspace = snapshot.documents.find(item => item.id === previous.workspaceId && isBookQaWorkspace(item));
  if (workspace) {
    const selection = { workspaceId: workspace.id };
    for (const [field, records] of [
      ['segmentId', snapshot.segments], ['unitId', snapshot.contentUnits], ['cardId', snapshot.blocks]
    ]) {
      if (records.some(item => item.id === previous[field] && item.documentId === workspace.id)) {
        return resolveTextManagementSelection(snapshot, { ...selection, [field]: previous[field] });
      }
    }
    return selection;
  }
  if (snapshot.collections.some(item => item.id === previous.collectionId)) {
    return { collectionId: previous.collectionId };
  }
  return previous.collectionId === null ? { collectionId: null } : {};
};

// loadState validates the persisted sidecars and metadata in the same read as
// the snapshot. Validate the exact projection before invoking P15 replacement.
const prepareSource = (loaded, previous) => {
  const { snapshot: candidate, sourceAttachments, externalImports, metaRecords } = loaded;
  if (candidate?.schemaVersion !== 2) {
    throw failure('SCHEMA_UNSUPPORTED', 'Book QA accepts complete disposable v2 libraries only.');
  }
  const snapshot = validateTextManagementSnapshot(candidate);
  const selection = reconcileSelection(snapshot, previous);
  if (![sourceAttachments, externalImports, metaRecords].every(Array.isArray)) {
    throw failure('INVALID_SIDECARS', 'The Book QA read did not provide complete validated sidecars.');
  }
  const sidecars = structuredClone({ sourceAttachments, externalImports, metaRecords });
  selectTextDataManagementState(snapshot, { selection, ...sidecars, ...access });
  return { snapshot, selection, ...sidecars };
};

const connectBook = (adapter, loaded, { authorized, production = false, preferenceStorage } = {}) => {
  let writers = 0;
  const runWrite = async run => {
    writers++;
    try { return await (adapter.runWrite ? adapter.runWrite(run) : run()); }
    finally { writers--; }
  };
  const presetIntent = production || isBookPresetIntentLibrary(adapter.dbName);
  const canTransfer = authorized && adapter.permissions?.includes('transfer');
  const active = production && loaded.snapshot?.documents?.find(doc => doc.id === loaded.snapshot.activeDocumentId && isBookQaWorkspace(doc));
  const session = createTextDataManagementSession({ ...prepareSource(loaded, active ? { workspaceId: active.id } : undefined), ...access,
    permissions: canTransfer ? [...access.permissions, 'transfer'] : access.permissions, execute: adapter.execute });
  let needsRefresh = false;
  let journalIssue = null;
  let refreshing = false;
  const replace = source => {
    const before = session.getState();
    const { snapshot, ...options } = prepareSource(source, before.view?.selection);
    session.replaceSource(snapshot, options);
    const replaced = session.getState();
    if (replaced.error || replaced.revision !== before.revision + 1 || !replaced.view) {
      throw failure('REFRESH_REPLACE_FAILED', replaced.error?.message || 'Book QA session replacement failed.');
    }
  };
  const audio = authorized ? createBookQaAudioSession({
      library: adapter.dbName,
      runWrite, createAudioCommitter: adapter.createAudioCommitter, presetIntent,
      loadState: adapter.loadState,
      readCurrent: adapter.readCurrent,
      getSnapshot: session.getSnapshot,
      getMetaRecords: session.getMetaRecords,
      getRevision: () => session.getState().revision,
      isDestinationCurrent: scope => session.getState().view?.selection.workspaceId === scope.workspaceId
        && session.getSnapshot()?.documents.some(document => document.id === scope.workspaceId && document.uid === scope.workspaceUid),
      createPackage(scope, audioPackage, revision) {
        if (session.getState().revision !== revision || session.getState().view?.selection.workspaceId !== scope.workspaceId) {
          throw failure('STALE_RESULT', 'The selected Workspace changed before package creation');
        }
        return session.dispatch({ type: 'document.update', payload: { id: scope.workspaceId,
          audioPackage: { ...audioPackage, workspaceUid: scope.workspaceUid } } });
      },
      publish: source => {
        replace(source);
        adapter.publishChange?.();
      },
      blockWrites: () => {
        if (!needsRefresh) adapter.reportReadFailure?.();
        needsRefresh = true;
      },
      assertReadable: () => {
        if (refreshing) throw failure('AUDIO_BUSY', 'The Book QA library is refreshing.');
        if (needsRefresh) throw failure('REFRESH_REQUIRED', 'Refresh the connected Book QA library before reading new audio.');
      },
      assertWritable: () => {
        if (needsRefresh || refreshing) throw failure('REFRESH_REQUIRED', 'Refresh the connected Book QA library before writing.');
        if (journalIssue) throw failure('AUDIO_RECONCILIATION_REQUIRED', 'An audio receipt requires reconciliation before writing.');
        if (session.getState().pending) throw failure('AUDIO_BUSY', 'Wait for the pending Text command.');
      }
    }) : null;
  let unitSnapshot = session.getSnapshot();
  const workspaceByUid = uid => session.getSnapshot()?.documents.find(document => document.uid === uid && isBookQaWorkspace(document));
  const packagePlayback = authorized ? createBookQaPackagePlaybackPreferences({
    library: adapter.dbName, getWorkspace: workspaceByUid,
    allowBrowserSpeed: presetIntent, durableStorage: preferenceStorage, runWrite,
    storage: preferenceStorage ? () => preferenceStorage : undefined,
    storageEvents: preferenceStorage ? null : undefined,
    verifyLocalPlayback: presetIntent ? async (workspace, ordinary, signal, prepared) => {
      const snapshot = session.getSnapshot();
      const current = () => !signal?.aborted && session.getSnapshot() === snapshot
        && session.getState().view?.selection?.workspaceId === workspace.id;
      if (prepared?.snapshot === snapshot && prepared.config === canonicalJsonStringify(ordinary)
          && prepared.revision === session.getState().revision && prepared.coverage === audio.getCoverageRevision()) {
        const result = await audio.readRuntime(prepared.witness, { withUrl: false });
        if (result.status === 'ready' && current() && prepared.coverage === audio.getCoverageRevision()
            && (prepared.witness.descriptor.engine !== 'derived' || result.trustedComposition)) return;
        throw failure('STALE_RESULT', 'Local recording changed. Select Local again.');
      }
      const arrangement = ordinary?.local.selected;
      const bank = arrangement && ordinary.local[arrangement];
      const options = bank ? { ordinaryPlayback: readBookOrdinaryRuntime({ ...ordinary, system: 'local' }), audioSourceMode: 'custom-local' } : {};
      const result = await audio.verifyProfileCatalog({ scope: { workspaceId: workspace.id, workspaceUid: workspace.uid, includeHeadings: true },
        optionsByChannel: { text: options, meaning: options }, expectedRevision: session.getState().revision,
        signal, isCurrent: current, firstPlayable: Boolean(bank?.entries.length) });
      if (result.witness) return { witness: result.witness, snapshot, revision: result.revision,
        coverage: result.coverageRevision, config: canonicalJsonStringify(ordinary) };
      const repair = result.slots.some(slot => slot.stored.some(row => !['ready', 'other-profile', 'missing'].includes(row.status)));
      const reason = result.profiles.length ? 'select' : repair ? 'repair' : 'download';
      const message = reason === 'select' ? 'Select a verified recording for the current arrangement.' : reason === 'repair'
        ? 'Verify or restore your recordings before selecting Local Audio.' : 'Download or import a recording to use Local Audio.';
      throw Object.assign(failure('BOOK_LOCAL_CONFIGURATION_REQUIRED', message), { reason });
    } : undefined,
    getWorkspaceTree: uid => resolveTextLibraryDocumentTree(session.getSnapshot(), workspaceByUid(uid)?.id),
    getDurableWorkspaceTree: async uid => {
      const { snapshot } = await adapter.loadState();
      const document = snapshot?.documents.find(item => item.uid === uid && isBookQaWorkspace(item));
      return document ? resolveTextLibraryDocumentTree(snapshot, document.id) : null;
    },
    getDurableWorkspace: async uid => (await adapter.loadState()).snapshot?.documents.find(
      document => document.uid === uid && isBookQaWorkspace(document))
  }) : null;
  const protectPlaybackPreferences = () => packagePlayback && Promise.all(
    session.getSnapshot().documents.filter(isBookQaWorkspace).map(document => packagePlayback.protectExisting(document.uid)));
  if (audio) session.subscribe(() => {
    const next = session.getSnapshot();
    if (next !== unitSnapshot) {
      unitSnapshot = next;
      audio.cancelPendingUnitComposition();
      packagePlayback.refresh();
    }
  });
  const presetDrafts = authorized && presetIntent ? createBookQaPresetDrafts({
    library: adapter.dbName, getWorkspace: workspaceByUid, getState: session.getState,
    dispatch: (...args) => connection.session.dispatch(...args)
  }) : null;
  const presetPlayback = presetDrafts ? createBookQaPresetPlayback({
    getSnapshot: session.getSnapshot, getDurableSnapshot: adapter.readCurrent ?? adapter.loadState, audio, preferences: packagePlayback
  }) : null;
  const presetDownloads = presetDrafts ? createBookQaPresetDownloads({
    audio, drafts: presetDrafts, getSnapshot: session.getSnapshot, getDurableSnapshot: adapter.readCurrent ?? adapter.loadState
  }) : null;
  let sourceEpoch = 0;
  const connection = {
    get pendingWrites() { return Boolean(writers || presetDrafts?.publishing || audio?.pending || session.getState().pending); },
    get requiresRefresh() { return needsRefresh; },
    invalidateSource() {
      sourceEpoch++;
      needsRefresh = true;
      audio?.invalidateCoverage();
    },
    dbName: adapter.dbName,
    production,
    protectPlaybackPreferences,
    ...(presetDrafts ? { presetDrafts } : {}),
    ...(presetPlayback ? { presetPlayback } : {}),
    ...(presetDownloads ? { presetDownloads } : {}),
    ...(presetDrafts ? { presetAudio: {
      read(workspaceUid) {
        const workspace = workspaceByUid(workspaceUid);
        if (!workspace) throw failure('OUT_OF_SCOPE', 'Select a current Book.');
        const { value, warning, fresh, lastPresetRevision } = packagePlayback.get(workspaceUid);
        const system = readBookPlaybackSystem(value, fresh);
        return freezeTextManagementView({ workspaceUid, system, warning, banks: value.ordinary ?? null,
          lastPresetId: value.packageId, lastPresetRevision,
          recipeStatus: hasCompatibleBookAudioPackages(workspace) ? 'supported' : 'unsupported',
          presets: presetDrafts.list(workspaceUid).map(row => ({ ...row, active: system === 'preset' && value.packageId === row.recipe.packageId })) });
      },
      describeNavigation: request => describeBookPresetNavigation(session.getSnapshot(), request),
      resetConfiguration: packagePlayback.resetConfiguration,
      mutate({ workspaceUid, action, packageId, expectedRecipeRevision, recipe, expectedRevision, confirmed }) {
        const workspace = workspaceByUid(workspaceUid);
        if (!workspace || !['rename', 'duplicate', 'delete'].includes(action)) {
          throw failure('INVALID_PRESET_COMMAND', 'Select a current preset to rename, duplicate or delete.');
        }
        return connection.session.dispatch({ type: 'document.update', payload: { id: workspace.id,
          audioPackage: { workspaceUid, action, packageId, expectedRecipeRevision, ...(recipe === undefined ? {} : { recipe }) }
        } }, { expectedRevision, confirmed });
      },
      verifyCatalog: audio.verifyProfileCatalog,
      async verifyInventory(request) {
        const scope = structuredClone(request.scope ?? {});
        const catalog = await audio.verifyProfileCatalog({ ...request, scope: { ...scope, includeHeadings: true, includeComposition: true } });
        const byChannel = Object.fromEntries((scope.channels ?? ['text', 'meaning']).map(channel => {
          const slots = catalog.slots.filter(slot => slot.channel === channel);
          const profiles = catalog.profiles.flatMap(profile => {
            const readySlots = profile.readySlots.filter(slot => slot.channel === channel);
            return readySlots.length ? [{ ...profile, readySlots }] : [];
          });
          return [channel, { slots, profiles,
            missing: slots.filter(slot => ['missing', 'other-profile'].includes(slot.generation?.status)),
            storedFull: slots.filter(slot => slot.representation.startsWith('full-') && slot.stored.some(recording => recording.status === 'ready')),
            compositions: slots.filter(slot => slot.composition) }];
        }));
        return freezeTextManagementView({ ...catalog, byChannel });
      },
      verifyFullUnitEligibility: audio.verifyFullUnitEligibility
    } } : {}),
    ...(packagePlayback ? { ordinaryPlayback: {
      get: packagePlayback.get,
      subscribe: packagePlayback.subscribe,
      dispatch: packagePlayback.updateOrdinary
    } } : {}),
    ...(packagePlayback ? { packages: {
      list: uid => readBookAudioPackages(workspaceByUid(uid)),
      getPlayback: packagePlayback.get,
      updatePlayback: packagePlayback.update,
      updateReading: packagePlayback.updateReading,
      resumeLocalAndActivate: packagePlayback.resumeLocalAndActivate,
      reconcilePlayback: packagePlayback.reconcile,
      previewAdoption: audio.previewPackageAdoption,
      confirmAdoption: audio.confirmPackageAdoption,
      ...(canTransfer ? { exportPortable: audio.exportPackagePortable, previewPortableImport: audio.previewPackagePortable,
        confirmPortableImport: audio.confirmPackagePortable } : {}),
      verifyCoverage({ packageId, recipeRevision, scope, optionsByChannel, isCurrent, ...request }) {
        const document = workspaceByUid(scope?.workspaceUid);
        const recipe = readBookAudioPackages(document).find(value => value.packageId === packageId && value.revision === recipeRevision);
        if (!recipe || scope.workspaceId !== document.id) throw failure('OUT_OF_SCOPE', 'Choose a current package in the scoped Workspace');
        const playbackStamp = packagePlayback.get(document.uid);
        const currentPlayback = playbackStamp.value;
        const packageContext = { workspaceUid: document.uid, packageId, revision: recipeRevision,
          playback: currentPlayback.packageId === packageId ? currentPlayback : null };
        const options = Object.fromEntries((scope.channels ?? ['text', 'meaning']).map(channel => [channel, {
          ...optionsByChannel?.[channel], packageContext
        }]));
        return audio.verifyProfileCatalog({ ...request, scope, optionsByChannel: options,
          isCurrent: () => packagePlayback.get(document.uid) === playbackStamp && isCurrent?.() === true });
      },
      subscribePlayback: packagePlayback.subscribe
    } } : {}),
    ...(audio ? { audio: { name: audio.name, usage: audio.usage, planIdleRecordings: audio.planIdleRecordings, get pending() { return audio.pending; }, whenIdle: audio.whenIdle,
      submit: audio.submit, readRuntime: audio.readRuntime, getPlaybackReadStamp: audio.getPlaybackReadStamp, generate: audio.generate, generateSequence: audio.generateSequence, repair: audio.repair,
      previewGenerateMissing: audio.previewGenerateMissing, executeGenerateMissing: audio.executeGenerateMissing,
      previewGenerationBatch: audio.previewGenerationBatch, executeGenerationBatch: audio.executeGenerationBatch,
      exportNormal: audio.exportNormal, exportPortable: audio.exportPortable, importPortable: audio.importPortable, verifyCoverage: audio.verifyCoverage,
      verifyProfileCatalog: audio.verifyProfileCatalog, readCoverage: audio.readCoverage, verifyRead: audio.verifyRead,
      prepareFullUnit: audio.prepareFullUnit, verifyFullUnitEligibility: audio.verifyFullUnitEligibility,
      getCoverageRevision: audio.getCoverageRevision, subscribeCoverage: audio.subscribeCoverage } } : {}),
    session: {
      getState: session.getState,
      getSnapshot: session.getSnapshot,
      subscribe: session.subscribe,
      navigate: session.navigate,
      setDraft: session.setDraft,
      getDraft: session.getDraft,
      clearDraft: session.clearDraft,
      async exportCurrentBookJson(scope) {
        const captured = session.getSnapshot();
        const revision = session.getState().revision;
        if (adapter.readCurrent) {
          const durable = await adapter.readCurrent();
          if (session.getState().revision !== revision || durable.snapshotFingerprint !== canonicalJsonStringify(captured)) {
            throw failure('STALE_RESULT', 'Book changed. Refresh and review your selection before exporting.');
          }
        }
        return connection.session.exportBookJson(scope);
      },
      exportBookJson(scope) {
        if (!canTransfer) throw failure('PERMISSION_DENIED', 'Connect an authorized Book QA library to export.');
        if (needsRefresh || refreshing || session.getState().pending) throw failure('REFRESH_REQUIRED', 'Finish the pending operation and refresh if needed before exporting.');
        return createBookJsonExport(session.getSnapshot(), session.getState().view.selection, scope);
      },
      dispose() { presetPlayback?.dispose(); packagePlayback?.dispose(); audio?.dispose(); session.dispose(); },
      async dispatch(command, { confirmed = false, expectedRevision } = {}) {
        if (!isBookQaNativeCommand(command)) {
          return { ok: false, error: { code: 'CAPABILITY_UNAVAILABLE', message: 'This command is unavailable in Book QA.' } };
        }
        if (needsRefresh || refreshing) {
          return { ok: false, error: { code: 'REFRESH_REQUIRED', message: 'Refresh the connected Book QA library before writing.' } };
        }
        if (journalIssue) return { ok: false, error: { code: 'AUDIO_RECONCILIATION_REQUIRED', message: 'An audio receipt requires reconciliation before writing.' } };
        if (audio?.pending) return { ok: false, error: { code: 'AUDIO_BUSY', message: 'Wait for the active audio operation.' } };
        if (isBookQaDestructiveCommand(command) && !confirmed) {
          return { ok: false, error: { code: 'CONFIRMATION_REQUIRED', message: 'Confirm the destructive action in Book Data.' } };
        }
        const setting = getTextManagementBookSetting(command);
        const body = setting === 'bodyAudioProfile' ? command.payload.bodyAudioProfile : null;
        const revisedBody = body?.reset === true || Object.hasOwn(body?.values ?? {}, 'localProfile') || Object.hasOwn(body?.values ?? {}, 'playbackPriority');
        if ((revisedBody || ['cardAudioProfile', 'segmentAudioProfile', 'speakerSync', 'audioPackage'].includes(setting))
          && (!authorized || !Number.isSafeInteger(expectedRevision))) {
          return { ok: false, error: { code: authorized ? 'INVALID_COMMAND' : 'PERMISSION_DENIED',
            message: 'An authorized connection and captured revision are required for this audio setting.' } };
        }
        if (expectedRevision !== undefined && expectedRevision !== session.getState().revision) {
          return { ok: false, error: { code: 'STALE_RESULT', message: 'The library or selection changed. Review the action again.' } };
        }
        let result;
        try { result = await runWrite(() => session.dispatch(command)); }
        catch (error) { return { ok: false, error: { code: error.code ?? 'BOOK_WRITE_BLOCKED', message: error.message } }; }
        if (result.ok) adapter.publishChange?.();
        if (result.error?.reloadRequired) needsRefresh = true;
        const edit = setting === 'audioPackage' && command.payload.audioPackage;
        if (result.ok && presetPlayback && ['delete', 'update'].includes(edit?.action)) {
          presetPlayback.clearOverride({ ...edit, revision: edit.expectedRecipeRevision });
          try { await packagePlayback.clearUnavailable(edit.workspaceUid, edit.packageId); }
          catch (error) { return { ...result, warning: error.message }; }
        }
        return result;
      }
    },
    async refresh({ recoverAudio = false, beforeRemoval } = {}) {
      if (production && adapter.readCurrent && needsRefresh) await adapter.readCurrent();
      const before = session.getState();
      if (refreshing || before.pending || before.disposed || audio?.pending) {
        throw failure('REFRESH_BUSY', 'Wait for the active Book QA operation before refreshing.');
      }
      const epoch = sourceEpoch;
      refreshing = true;
      let published = false;
      try {
        let loaded;
        if (audio && (audio.touched || recoverAudio)) {
          try { loaded = await audio.recover(); }
          catch (error) { loaded = { ...await adapter.loadState(), journalIssue: error }; }
        } else loaded = await adapter.loadState();
        const check = () => {
          const current = session.getState();
          if (epoch !== sourceEpoch || current.pending || current.disposed || current.revision !== before.revision) {
            throw failure('REFRESH_STALE', 'The Book QA selection changed during Refresh. Retry Refresh.');
          }
        };
        if (beforeRemoval) {
          const retained = new Set(loaded.snapshot.documents.map(book => book.uid));
          const removed = new Set(session.getSnapshot().documents.map(book => book.uid).filter(uid => !retained.has(uid)));
          if (removed.size && !beforeRemoval(removed)) throw failure('REFRESH_CANCELLED', 'Refresh cancelled. Review removed Workspace drafts first.');
        }
        if (adapter.readCurrent) await verifyBookCompletion(adapter.readCurrent, loaded.snapshotFingerprint, check);
        check();
        replace(loaded);
        needsRefresh = false;
        journalIssue = loaded.journalIssue ?? null;
        published = true;
        audio?.invalidateCoverage();
        await protectPlaybackPreferences();
        if (journalIssue) throw journalIssue;
      } catch (error) {
        if (!published) needsRefresh = true;
        throw error;
      } finally {
        refreshing = false;
      }
    }
  };
  return connection;
};

export const createBookQaConnection = (adapter, loaded, authorization = null) => connectBook(adapter, loaded, {
  authorized: authorization?.optIn === true && authorization.origin === globalThis.location?.origin
    && isBookQaOrigin(authorization.origin) && adapter.dbName === authorization.library && loaded.dbVersion === 2
});

export const connectProductionBook = (adapter, loaded, preferenceStorage) => {
  if (!isProductionBookLibrary(adapter.dbName) || loaded.dbVersion !== 2 || typeof adapter.runWrite !== 'function'
    || typeof adapter.createAudioCommitter !== 'function' || !preferenceStorage) {
    throw failure('INVALID_BOOK_CONNECTION', 'Book requires a routed V2 store and durable playback preferences.');
  }
  return connectBook(adapter, loaded, { production: true, authorized: true, preferenceStorage });
};
