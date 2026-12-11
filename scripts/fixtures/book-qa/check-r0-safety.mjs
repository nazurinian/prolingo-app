import { open, stat } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

async function runSafetyPhase(phase, token) {
  const { createBookRecoveryCoordinator } = await import('/src/services/persistence/bookRecoveryCoordinator.js');
  const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
  const { encodeBookRecoveryArchive, decodeBookRecoveryArchive } = await import('/src/services/persistence/bookRecoveryArchive.js');
  const { captureV2, hydrateBookPreferences, planV2Restore, restoreV2 } = await import('/scripts/fixtures/book-qa/r0-closure-recovery.js');
  const { exactJson, legacyStagingName, proofOf, readStores, readText, requestResult, sealLegacyStaging, sealV1, transactionDone } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { AUDIO_STAGING_DB_VERSION, buildAudioStagingId, initializeAudioStagingV1Stores } = await import('/src/services/persistence/audioStagingIndexedDbService.js');
  const { digestBookAudioBytes } = await import('/src/services/audio/bookQaAudioBytes.js');
  const { openR0Book } = await import('/scripts/fixtures/book-qa/r0-closure.mjs');
  const { createBookRecoveryPreferences } = await import('/src/services/persistence/bookRecoveryPreferences.js');
  const { seedDisposableTextManagementDatabase: seed } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const rejected = async (operation, message) => {
    const error = await operation().then(() => null, reason => reason);
    assert(error && (error.name === message || error.message.includes(message)), `Expected ${message}, got ${error?.message}`);
  };
  const scope = `prolingo_book_d3b_qa_c2_r0_closure_${token}`;
  const source = `${scope}_candidate_original`;
  const candidate = `${scope}_recovery_next`;
  const legacyStaging = legacyStagingName(scope);
  const journal = createBookRecoveryRouteJournal(`${scope}_route`);
  const preferenceJournal = createBookRecoveryPreferences(`${scope}_preferences`);
  const capture = library => captureV2(library, { preferenceJournal });
  const restore = (archive, library, failure) => restoreV2(archive, library, failure, { preferenceJournal });
  const authority = createBookRecoveryCoordinator({ locks: navigator.locks, name: `${scope}_writers`, journal, capture });
  const save = (file, filename) => {
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(file);
    link.click();
  };
  const file = () => document.getElementById('r0-archive').files[0];
  const stage = async (db, mode) => {
    const id = buildAudioStagingId({ mode, mapKey: 'r0-tone', engine: 'edge', voiceId: 'fixture' });
    const tx = db.transaction(['audioMeta', 'audioBlob'], 'readwrite', { durability: 'strict' });
    tx.objectStore('audioMeta').put({ id, mode, mapKey: 'r0-tone', hasBlob: true });
    tx.objectStore('audioBlob').put({ id, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) });
    await transactionDone(tx);
  };
  const update = async (library, title) => {
    const book = await openR0Book(library);
    try {
      const id = book.session.getSnapshot().activeDocumentId;
      const result = await book.session.dispatch({ type: 'document.update', payload: { id, title } });
      assert(result.ok, result.error?.message || 'Book fixture write failed');
    } finally { book.session.dispose(); }
  };
  let evidence;
  if (phase === 'prepare') {
    const { createPersistentBookQaDemo } = await import('/scripts/fixtures/book-qa/persistent-demo.js');
    const { createMigrationFixture } = await import('/scripts/fixtures/p15-integrated/migration-fixture.js');
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const v1 = scope + '_v1';
    const { snapshot, metaRecords } = createMigrationFixture();
    await seed({ dbName: v1, snapshot, metaRecords, createOnly: true });
    const before = await readText(v1);
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const old = await requestResult(frame.contentWindow.indexedDB.open(v1, 1));
    try { await rejected(() => sealV1(scope, proofOf(before.rows), { retireV1Names: true }), 'open V1 writer'); }
    finally { old.close(); }
    assert(!(await readText(v1)).sealed, 'Blocked request later changed the source');
    await sealV1(scope, proofOf(before.rows), { retireV1Names: true });
    await rejected(() => requestResult(frame.contentWindow.indexedDB.open(v1, 1)), 'VersionError');
    const legacyUnversioned = await requestResult(frame.contentWindow.indexedDB.open(v1));
    try { await rejected(async () => legacyUnversioned.transaction('meta', 'readwrite'), 'NotFoundError'); }
    finally { legacyUnversioned.close(); }
    frame.remove();
    assert(proofOf((await readText(v1)).rows) === proofOf(before.rows), 'Archived V1 cells changed');
    const stagingOpen = indexedDB.open(legacyStaging, AUDIO_STAGING_DB_VERSION);
    stagingOpen.onupgradeneeded = () => initializeAudioStagingV1Stores(stagingOpen.result);
    const staging = await requestResult(stagingOpen);
    try { await stage(staging, 'text'); }
    finally { staging.close(); }
    await seed({ dbName: source, snapshot: createPersistentBookQaDemo(), createOnly: true,
      extraMetaRecords: [{ key: 'r0UnknownRecord', value: { exact: 'a\r\nb', future: ['two', 'one'] } }] });
    const original = { library: source, generation: 1 };
    await journal.commit(0, { active: original, pending: null });
    const seeded = await authority.runWrite(original, async library => {
      const book = await openR0Book(library);
      try {
        const state = book.session.getSnapshot();
        const document = resolveTextLibraryDocumentTree(state, state.activeDocumentId);
        book.session.navigate({ workspaceId: document.id });
        const card = document.blocks.find(block => block.blockType === 'paragraph');
        const generationRender = { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 0, pitch: 0 };
        const [split] = getBookBodyGenerationRequests(document, card, 'text', { segment: card.segments[0], options: { generationRender } });
        const [full] = getBookBodyGenerationRequests(document, card, 'text', { full: true, options: { generationRender } });
        await book.audio.submit([split, full].map(entry => ({ ...entry, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) })));
        const profile = getBookRecordedProfileFromDescriptor(split.descriptor);
        const create = book.presetDrafts.open(document.uid);
        let recipe = await book.presetDrafts.publish(book.presetDrafts.replace(create, { ...create.recipe,
          name: 'R0 original preset', narrator: { text: { split: { source: 'recorded', profile } } } }), 'first-save');
        for (const name of ['R0 revised preset', 'R0 exact revision']) {
          const renamed = await book.presetAudio.mutate({ workspaceUid: document.uid, action: 'rename', packageId: recipe.packageId,
            expectedRecipeRevision: recipe.revision, recipe: { name }, expectedRevision: book.session.getState().revision });
          assert(renamed.ok, renamed.error?.message || 'Native preset revision fixture failed');
          recipe = book.packages.list(document.uid).find(row => row.packageId === recipe.packageId);
        }
        await book.ordinaryPlayback.dispatch(document.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
          target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: { voiceURI: 'fixture:missing-on-destination',
            name: 'R0 unavailable voice', lang: 'en-GB' }, rate: 1.2 } });
        await book.presetPlayback.activate(await book.presetPlayback.previewActivation({ scope: { workspaceId: document.id, workspaceUid: document.uid },
          packageContext: { workspaceUid: document.uid, packageId: recipe.packageId, revision: recipe.revision }, channels: ['text'], representations: ['split'] }));
        return { workspaceUid: document.uid, recipeId: recipe.packageId, revision: recipe.revision, entries: [split, full] };
      } finally { book.session.dispose(); }
    });
    const checkpoint = await captureV2(source);
    await preferenceJournal.install(source, checkpoint.preferences);
    assert(checkpoint.rows.documents.length === 4 && seeded.revision === 3 && checkpoint.audio.batchSessions.length === 1, 'Original checkpoint fixture is incomplete');
    // Queue maintenance behind all admitted writer classes. A new write queues behind maintenance and must be refused.
    let release, admitted = 0;
    const hold = new Promise(resolve => { release = resolve; });
    const writers = ['text', 'audio', 'preferences'].map(type => authority.runWrite(original, async () => {
      admitted++;
      await hold;
      return type;
    }));
    while (admitted !== writers.length) await new Promise(resolve => setTimeout(resolve, 1));
    let intentReady = false;
    const starting = authority.begin({ id: 'restore', route: original, candidate, safetyProof: checkpoint.proof,
      expectedCandidateProof: planV2Restore(checkpoint, candidate).proof }).then(() => { intentReady = true; });
    await new Promise(resolve => setTimeout(resolve, 20));
    assert(!intentReady, 'Maintenance bypassed a live writer');
    const late = rejected(() => authority.runWrite(original, () => { throw Error('Unexpected mutation'); }), 'recovery is pending');
    release();
    await Promise.all([...writers, starting, late]);
    // Capture the verified bytes outside the profile before terminating Edge with a pending plan.
    save(await encodeBookRecoveryArchive(checkpoint), 'r0-final-native.zip');
    evidence = { originalRevision: seeded.revision, originalProof: checkpoint.proof, receipts: checkpoint.audio.batchSessions.length,
      counts: [checkpoint.rows.documents.length, checkpoint.rows.blocks.length, checkpoint.rows.segments.length],
      writerClassesDrained: admitted, legacyVersionPin: true, legacyUnversionedStoresRetired: true };
  } else if (phase === 'interrupt') {
    const startup = await authority.readStartup();
    assert(startup.active.library === source && startup.pending?.candidate === candidate, 'Restart lost original route or recovery intent');
    // Recover with Text already fenced and the independently versioned staging source still openable by old clients.
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const oldStage = await requestResult(frame.contentWindow.indexedDB.open(legacyStaging, AUDIO_STAGING_DB_VERSION));
    try { await rejected(() => sealLegacyStaging(scope), 'open legacy staging writer'); }
    finally { oldStage.close(); }
    const afterBlocked = await requestResult(indexedDB.open(legacyStaging));
    assert(afterBlocked.version === AUDIO_STAGING_DB_VERSION, 'Blocked staging upgrade ran after refusal');
    afterBlocked.close();
    await sealLegacyStaging(scope);
    await rejected(() => requestResult(frame.contentWindow.indexedDB.open(legacyStaging, AUDIO_STAGING_DB_VERSION)), 'VersionError');
    frame.remove();
    const compatibleTable = await requestResult(indexedDB.open(legacyStaging, AUDIO_STAGING_DB_VERSION + 1));
    try { await stage(compatibleTable, 'table'); }
    finally { compatibleTable.close(); }
    await rejected(() => authority.publish('restore'), 'does not exist');
    const archive = await decodeBookRecoveryArchive(file());
    await rejected(() => authority.restoreCandidate('restore', library => restore(archive, library, () => {
      throw new DOMException('Injected preference storage quota failure', 'QuotaExceededError');
    })), 'QuotaExceededError');
    assert((await authority.readStartup()).active.library === source, 'Partial candidate changed active route');
    evidence = { pendingSurvivedRestart: true, legacyStagingVersionFence: true, quotaFailurePreservedRoute: true };
  } else if (phase === 'publish') {
    const startup = await authority.readStartup();
    assert(startup.active.library === source && startup.pending?.candidate === candidate, 'Startup exposed interrupted candidate');
    const staging = await requestResult(indexedDB.open(legacyStaging));
    try {
      assert(staging.version === AUDIO_STAGING_DB_VERSION + 1 && staging.objectStoreNames.contains('r0SourceSeal'), 'Staging fence did not survive restart');
      const rows = await readStores(staging, ['audioMeta', 'audioBlob']);
      const expected = await digestBookAudioBytes(fixtureToneBytes);
      assert(exactJson(rows.audioMeta.map(row => row.mode)) === exactJson(['table', 'text']) && rows.audioBlob.length === 2,
        'Legacy Text or Table staging lost its recording');
      for (const { blob } of rows.audioBlob) assert(await digestBookAudioBytes(await blob.arrayBuffer()) === expected, 'Staging fence changed recording bytes');
    } finally { staging.close(); }
    await rejected(() => authority.publish('restore'), 'preference records are incomplete');
    await authority.cancel('restore');
    const archive = await decodeBookRecoveryArchive(file());
    const retry = `${scope}_recovery_retry`;
    await authority.begin({ id: 'retry', route: startup.active, candidate: retry, safetyProof: archive.proof,
      expectedCandidateProof: planV2Restore(archive, retry).proof });
    await authority.restoreCandidate('retry', library => restore(archive, library));
    const active = await authority.publish('retry');
    assert(active.library === retry && active.generation === 2, 'Restart did not publish verified candidate');
    evidence = { exactCandidatePublishedAfterReopen: true, legacyStagingAndTableSurvivedRestart: true };
  } else if (phase === 'finish') {
    const startup = await authority.readStartup();
    assert(!startup.pending && startup.active.generation === 2 && startup.previous.library === source, 'Startup lost committed route');
    assert(exactJson(await authority.publish('retry')) === exactJson(startup.active), 'Publish retry was not idempotent');
    const archive = await decodeBookRecoveryArchive(file());
    const restored = await capture(startup.active.library);
    assert(restored.proof === planV2Restore(archive, startup.active.library).proof, 'Native journal or rows lost on restart');
    await rejected(() => authority.runWrite(startup.previous, update), 'route changed');
    await authority.runWrite(startup.active, library => update(library, 'R0 committed after publication'));
    await rejected(() => authority.rollback({ route: startup.active, safetyProof: restored.proof, previousProof: archive.proof }), 'proof changed');
    const after = await capture(startup.active.library);
    const rolledBack = await authority.rollback({ route: startup.active, safetyProof: after.proof, previousProof: archive.proof });
    assert(rolledBack.library === source && rolledBack.generation === 3 && (await capture(startup.active.library)).proof === after.proof,
      'Rollback discarded newer writes or reused an old writer generation');
    evidence = { committedRouteReopened: true, repeatedPublicationIdempotent: true, staleWriterRejected: true, rollbackRetainedNewerWrites: true };
  } else if (phase === 'cold' || phase === 'owner') {
    const archive = await decodeBookRecoveryArchive(file());
    assert(!(await indexedDB.databases()).some(row => row.name === archive.library), 'Expected a fresh profile without the original library');
    const cold = `${scope}_recovery_cold`;
    const proof = await restore(archive, cold);
    const restored = await capture(cold);
    assert(proof === planV2Restore(archive, cold).proof && restored.proof === proof, 'Native cold recovery proof differs');
    const beforePreference = archive.preferences.filter(row => row.raw !== null);
    assert(exactJson(restored.preferences) === exactJson(archive.preferences), 'Protected preferences changed in cold recovery');
    hydrateBookPreferences(cold, await preferenceJournal.read(cold));
    const book = await openR0Book(cold);
    try {
      const { listBookPortableTargets, collectBookPortableReferences } = await import('/src/domain/text/bookPortableAudioDomain.js');
      const snapshot = book.session.getSnapshot();
      const rows = collectBookPortableReferences(snapshot, listBookPortableTargets(snapshot));
      const playableByWorkspace = new Map();
      let playable = 0;
      for (const { entry, binary, trustedComposition } of rows) {
        if (!binary || entry.descriptor.engine === 'derived' && !trustedComposition) continue;
        const found = await book.audio.readRuntime(entry, { withUrl: false });
        if (found.status === 'ready' && found.binary.digest === binary.digest) {
          playable++;
          const uid = entry.target.documentUid;
          playableByWorkspace.set(uid, (playableByWorkspace.get(uid) ?? 0) + 1);
        }
      }
      const recipes = snapshot.documents.flatMap(doc => book.packages.list(doc.uid));
      assert(phase === 'owner' || recipes.some(recipe => recipe.revision === 3), 'Original preset revision was lost');
      assert(phase === 'owner' || playable === 2, 'Restored runtime did not read both native recordings');
      evidence = { originalDatabaseAbsent: true, workspaces: archive.rows.documents.length, cards: archive.rows.blocks.length,
        sentences: archive.rows.segments.length, recordings: archive.bindings, playable, recipes: recipes.length,
        highestRecipeRevision: Math.max(0, ...recipes.map(row => row.revision)), nativeReceipts: archive.audio.batchSessions.length,
        protectedPreferences: beforePreference.length };
      if (phase === 'owner') {
        const uid = 'WSUID_8c4bcdb1-17cb-42e3-b660-1fafaed92c4f';
        const preset = book.packages.list(uid).find(recipe => recipe.packageId === '5ba7c31e-4cce-46ed-8908-0e41db75ab1d');
        assert(archive.library === 'prolingo_book_d3b_qa_c2_owner_manual' && preset?.revision >= 3,
          'Owner checkpoint does not recover the approved library and its original Aku Laa preset');
        evidence.ownerPresetRevision = preset.revision;
        evidence.ownerWorkspacePlayable = playableByWorkspace.get(uid) ?? 0;
        evidence.committedReceipts = archive.audio.batchSessions.filter(row => row.status === 'committed').length;
      }
    } finally { book.session.dispose(); }
  } else throw Error('Unknown R0 safety phase');
  assert(fixtureCanonicalTouches === 0 && fixtureSynthesisCalls === 0, 'Unexpected canonical writes, deletion or provider calls');
  return evidence;
}

export async function checkR0Safety({ evaluate, wait, call }) {
  const phase = process.env.PROLINGO_R0_SAFETY_PHASE;
  const token = process.env.PROLINGO_R0_SAFETY_TOKEN;
  const archive = process.env.PROLINGO_R0_SAFETY_ARCHIVE;
  if (phase === 'prepare') {
    const { dirname } = await import('node:path');
    await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dirname(archive) });
  } else {
    await evaluate(`(() => {const input = document.createElement('input'); input.id = 'r0-archive'; input.type = 'file'; document.body.append(input); return true;})()`);
    const { root } = await call('DOM.getDocument');
    const { nodeId } = await call('DOM.querySelector', { nodeId: root.nodeId, selector: '#r0-archive' });
    await call('DOM.setFileInputFiles', { nodeId, files: [archive] });
    await wait('document.querySelector("#r0-archive").files.length === 1', 'R0 checkpoint file');
  }
  const evidence = await evaluate(`(${runSafetyPhase.toString()})(${JSON.stringify(phase)}, ${JSON.stringify(token)})`);
  if (phase === 'prepare') {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await stat(archive).then(row => row.size > 0, () => false)) break;
      await delay(100);
    }
    const handle = await open(archive);
    await handle.close();
  }
  console.log(JSON.stringify({ phase, ...evidence }));
}
