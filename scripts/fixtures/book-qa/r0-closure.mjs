import { createBookQaConnection } from '../../../src/services/bookQaSessionService.js';
import { createTextDataManagementPersistenceAdapter, seedDisposableTextManagementDatabase } from '../../../src/services/persistence/textDataManagementPersistenceService.js';
import { TEXT_MAIN_READER_PREFERENCE_KEY } from '../../../src/services/persistence/textMainReaderPreferenceService.js';
import { TEXT_STRUCTURED_PREFERENCE_STORAGE_KEY } from '../../../src/services/persistence/textStructuredPreferenceService.js';
import { TEXT_STRUCTURED_AUDIO_GENERATION_PREFERENCE_KEY } from '../../../src/services/persistence/textStructuredAudioGenerationPreferenceService.js';
import { captureV2, checkLegacy, prepareV1, readSealedV1, restoreV2, writeLedger } from './r0-closure-recovery.js';
import { proofOf, requireLibrary, requireScope, requestResult } from './r0-closure-storage.js';

const legacySettingKeys = new Set([TEXT_MAIN_READER_PREFERENCE_KEY, TEXT_STRUCTURED_PREFERENCE_STORAGE_KEY,
  TEXT_STRUCTURED_AUDIO_GENERATION_PREFERENCE_KEY]);

const captureLegacySettings = settings => {
  const result = Object.fromEntries(Object.entries(settings));
  for (const [key, raw] of Object.entries(result)) {
    if (!legacySettingKeys.has(key) || typeof raw !== 'string' || JSON.parse(raw) === null) throw Error('Invalid selected V1 preference record');
  }
  return { records: result, proof: proofOf(result) };
};

const requireId = id => {
  if (typeof id !== 'string' || !/^[a-z0-9]+$/u.test(id)) throw Error('Invalid R0 candidate ID');
  return id;
};

export const openR0Book = async library => {
  const adapter = createTextDataManagementPersistenceAdapter({ dbName: requireLibrary(library), version: 2,
    boundary: 'disposable', permissions: ['catalog', 'content', 'transfer'], bookAuthoring: true });
  const book = createBookQaConnection(adapter, await adapter.loadState(), { library, origin: location.origin, optIn: true });
  try { await book.protectPlaybackPreferences(); return book; }
  catch (error) { book.session.dispose(); throw error; }
};

/** Disposable coordinator. The application has no reader for this rehearsal-only routing ledger. */
export const createR0Closure = (scope, { getLegacyAudio, legacySettings = {} }) => {
  requireScope(scope);
  const name = scope + '_ledger';
  const withLedger = fn => navigator.locks.request(name, async () => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('checkpoint');
    const db = await requestResult(request);
    try {
      const tx = db.transaction('checkpoint', 'readonly');
      const state = await requestResult(tx.objectStore('checkpoint').get('current')) ?? { version: 1, route: null };
      if (state.version !== 1) throw Error('Incompatible R0 ledger');
      return await fn(state, value => writeLedger(db, value));
    } finally { db.close(); }
  });

  const captureUnchanged = async (library, expected) => {
    const captured = await captureV2(library);
    if (captured.proof !== expected) throw Error('Book recovery checkpoint is stale');
    return captured;
  };

  return {
    prepare: () => withLedger(async (state, save) => {
      if (state.route) throw Error('The R0 source already published a candidate');
      const captured = captureLegacySettings(legacySettings);
      const prepared = state.prepared ?? { ...await prepareV1(scope + '_v1', getLegacyAudio), legacySettings: captured };
      if (prepared.legacySettings.proof !== captured.proof) throw Error('Selected V1 preferences changed after capture');
      // Save the exact archive and allocated UIDs before requesting the native V1 writer fence.
      if (!state.prepared) await save({ ...state, prepared });
      await readSealedV1(scope, prepared);
      await checkLegacy(prepared.legacy, getLegacyAudio);
      return prepared.sourceProof;
    }),
    build: (id, { afterText } = {}) => withLedger(async (state, save) => {
      if (!state.prepared || state.route) throw Error('Prepare the R0 V1 source before building a candidate');
      await readSealedV1(scope, state.prepared);
      await checkLegacy(state.prepared.legacy, getLegacyAudio);
      const library = scope + '_candidate_' + requireId(id);
      const { snapshot, metaRecords } = state.prepared.plan;
      await seedDisposableTextManagementDatabase({ dbName: library, snapshot, metaRecords, createOnly: true });
      await afterText?.();
      const book = await openR0Book(library);
      try {
        for (const { entry, blob, digest } of state.prepared.legacy) {
          await book.audio.submit([{ ...entry, blob }]);
          const found = await book.audio.readRuntime(entry, { withUrl: false });
          if (found.status !== 'ready' || found.binary.digest !== digest) throw Error('V1 recording readback failed');
        }
      } finally { book.session.dispose(); }
      const { proof } = await captureV2(library);
      await save({ ...state, candidate: { library, proof } });
      return library;
    }),
    publish: () => withLedger(async (state, save) => {
      if (!state.candidate || state.route) throw Error('No unpublished verified R0 candidate');
      await readSealedV1(scope, state.prepared);
      await checkLegacy(state.prepared.legacy, getLegacyAudio);
      const checkpoint = await captureUnchanged(state.candidate.library, state.candidate.proof);
      const route = { library: checkpoint.library, generation: 1 };
      await save({ ...state, checkpoint, route });
      return route;
    }),
    checkpoint: () => withLedger(async (state, save) => {
      if (!state.route) throw Error('No R0 route to capture');
      const checkpoint = await captureV2(state.route.library);
      await save({ ...state, checkpoint });
      return checkpoint.proof;
    }),
    recover: (id, { beforePreferences } = {}) => withLedger(async (state, save) => {
      if (!state.route || state.checkpoint?.library !== state.route.library) throw Error('No current combined R0 recovery checkpoint');
      await captureUnchanged(state.route.library, state.checkpoint.proof);
      const library = scope + '_recovery_' + requireId(id);
      const proof = await restoreV2(state.checkpoint, library, beforePreferences);
      await captureUnchanged(state.route.library, state.checkpoint.proof);
      const route = { library, generation: state.route.generation + 1, proof };
      await save({ ...state, route });
      return route;
    }),
    route: () => withLedger(state => state.route)
  };
};
