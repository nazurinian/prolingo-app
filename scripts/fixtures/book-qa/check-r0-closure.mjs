async function runCutover() {
  const { createR0Closure, openR0Book } = await import('/scripts/fixtures/book-qa/r0-closure.mjs');
  const { exactJson, readText, requestResult, transactionDone } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { createMigrationFixture } = await import('/scripts/fixtures/p15-integrated/migration-fixture.js');
  const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
  const { buildTextStructuredAudioRenderFingerprint } = await import('/src/domain/text/textStructuredAudioRenderFingerprintDomain.js');
  const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
  const { buildBookAtomicAudioRequest } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
  const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
  const { getAudioStagingBlob, getAudioStagingMetadata } = await import('/src/services/persistence/audioStagingIndexedDbService.js');
  const { putTextAudioStagingBlob } = await import('/src/services/persistence/textAudioStagingService.js');
  const { restoreDisposableTextManagementDatabaseBackup: restore, exportDisposableTextManagementDatabaseBackup: backup,
    seedDisposableTextManagementDatabase: seed } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const assert = (ok, label) => { if (!ok) throw Error(label); };
  const rejects = async (fn, expected) => {
    const error = await fn().then(() => null, reason => reason);
    assert(error && (error.name === expected || error.message.includes(expected)), `Expected ${expected}, got ${error?.message}`);
  };
  const setMeta = async (library, value) => {
    const db = await requestResult(indexedDB.open(library));
    try {
      const tx = db.transaction('meta', 'readwrite');
      const done = transactionDone(tx);
      tx.objectStore('meta').put({ key: 'r0Sidecar', value, updatedAt: 20000 });
      await done;
    } finally { db.close(); }
  };
  const scope = 'prolingo_book_d3b_qa_c2_r0_closure_' + Date.now();
  const v1 = scope + '_v1';
  const getLegacyAudio = async id => ({ metadata: await getAudioStagingMetadata(id), blob: await getAudioStagingBlob(id) });
  const legacySettings = { prolingo_text_structured_preferences_v1: '{"playbackRepresentationMode":"full"}' };
  const closure = createR0Closure(scope, { getLegacyAudio, legacySettings });
  const f = createMigrationFixture();
  const blob = new Blob([fixtureToneBytes], { type: 'audio/mpeg' });
  const variant = f.snapshot.audioVariants.find(value => value.segmentId === f.ids.segmentId);
  const doc = f.snapshot.documents.find(value => value.id === f.ids.documentId);
  const segment = f.snapshot.segments.find(value => value.id === variant.segmentId);
  const render = buildTextStructuredAudioRenderFingerprint({ voiceId: variant.voiceId, content: segment.text, language: doc.textLanguage });
  const audio = await putTextAudioStagingBlob({ audioVariantId: variant.id, renderFingerprint: render.renderFingerprint,
    documentId: doc.id, segmentId: segment.id, channel: 'text', engine: 'edge', voiceId: variant.voiceId, filename: 'closure-v1.mp3', blob });
  const variants = f.snapshot.audioVariants.map(value => value.id === variant.id ? { ...variant, filename: audio.filename,
    metadata: { ...variant.metadata, stagingId: audio.id, audioRenderFingerprintV1: render.renderFingerprint,
      audioRenderDescriptorV1: render.descriptor } } : value);
  const backupSource = scope + '_fixture_export';
  await seed({ dbName: backupSource, snapshot: { ...f.snapshot, audioVariants: variants }, metaRecords: f.metaRecords, createOnly: true });
  const exportedV1 = await backup({ dbName: backupSource });
  await restore({ dbName: v1, backup: exportedV1 });
  await setMeta(v1, 'first\r\nsecond');
  const before = await readText(v1);

  const frame = document.createElement('iframe');
  document.body.append(frame);
  const oldTab = await requestResult(frame.contentWindow.indexedDB.open(v1, 1));
  await rejects(() => closure.prepare(), 'open V1 writer');
  assert(await closure.route() === null && oldTab.version === 1, 'Blocked fence published or upgraded');
  const oldWrite = oldTab.transaction('meta', 'readwrite');
  const oldWriteDone = transactionDone(oldWrite);
  oldWrite.objectStore('meta').put({ key: 'r0Sidecar', value: 'first\nsecond', updatedAt: 20000 });
  await oldWriteDone;
  oldTab.close();
  assert(!(await readText(v1)).sealed, 'Cancelled blocked request performed a late upgrade');
  await rejects(() => closure.prepare(), 'source changed before sealing');
  await setMeta(v1, 'first\r\nsecond');
  await closure.prepare();
  await rejects(() => requestResult(frame.contentWindow.indexedDB.open(v1, 1)), 'VersionError');
  frame.remove();
  const sealed = await readText(v1);
  assert(sealed.sealed && exactJson(sealed.rows) === exactJson(before.rows), 'Native seal changed V1 records');

  await rejects(() => closure.build('quota', { afterText: () => { throw new DOMException('Fixture storage quota', 'QuotaExceededError'); } }), 'QuotaExceededError');
  await rejects(() => closure.publish(), 'No unpublished verified');
  const interrupted = await readText(scope + '_candidate_quota');
  const stale = await closure.build('stale');
  await setMeta(stale, 'first\nsecond');
  await rejects(() => closure.publish(), 'checkpoint is stale');
  assert(await closure.route() === null, 'Sidecar drift published');
  const candidate = await closure.build('verified');
  const built = await readText(candidate);
  assert(exactJson(interrupted.rows.contentUnits) === exactJson(built.rows.contentUnits), 'Retry changed allocated V2 identities');
  const driftedReader = createR0Closure(scope, { getLegacyAudio: async id => {
    const record = await getLegacyAudio(id);
    return { ...record, blob: new Blob([record.blob, 'changed'], { type: record.blob.type }) };
  } });
  await rejects(() => driftedReader.publish(), 'V1 staging changed');
  await closure.publish();

  // Create V2-only writes after publication. The recovery must retain them when the route moves.
  const book = await openR0Book(candidate);
  let expected;
  try {
    book.session.navigate({ workspaceId: doc.id });
    const write = await book.session.dispatch({ type: 'document.update', payload: { id: doc.id,
      title: 'Written after cutover', mainTitle: { mode: 'custom', en: 'R0 title', id: 'Judul R0' } } });
    assert(write.ok, write.error?.message || 'Post-cutover edit failed');
    const tree = resolveTextLibraryDocumentTree(book.session.getSnapshot(), doc.id);
    const card = tree.blocks.find(row => row.id === f.ids.cardId);
    const renderOptions = { engine: 'edge', voiceId: 'en-GB-LibbyNeural', rate: 0, pitch: 0 };
    const [split] = getBookBodyGenerationRequests(tree, card, 'text', {
      segment: card.segments.find(row => row.id === segment.id), options: { generationRender: renderOptions }
    });
    const [full] = getBookBodyGenerationRequests(tree, card, 'text', { full: true, options: { generationRender: renderOptions } });
    const title = buildBookAtomicAudioRequest(tree, null, 'mainTitle', 'text', renderOptions);
    assert(split.fingerprint === render.renderFingerprint && full && title, 'Fixture must exercise Split, Full and Main Title');
    await book.audio.submit([{ ...full, blob }]);
    await book.audio.generate([title]);
    const profile = getBookRecordedProfileFromDescriptor(split.descriptor);
    await book.ordinaryPlayback.dispatch(tree.uid, { type: 'set-entry', system: 'local', arrangement: 'single',
      target: { scope: 'all', channel: 'text', representation: 'split' }, expected: null, value: profile });
    await book.ordinaryPlayback.dispatch(tree.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
      target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: fixtureInventory[0], rate: 1.4 } });
    const draft = book.presetDrafts.open(tree.uid);
    const recipe = await book.presetDrafts.publish(book.presetDrafts.replace(draft, { ...draft.recipe, name: 'R0 archived preset',
      narrator: { text: { split: { source: 'recorded', profile } } } }), 'first-save');
    await book.presetPlayback.activate(await book.presetPlayback.previewActivation({ scope: { workspaceId: tree.id, workspaceUid: tree.uid },
      packageContext: { workspaceUid: tree.uid, packageId: recipe.packageId, revision: recipe.revision }, channels: ['text'], representations: ['split'] }));
    await closure.checkpoint();
    const update = await book.session.dispatch({ type: 'document.update', payload: { id: doc.id, title: 'Latest committed V2 edit' } });
    assert(update.ok, 'Latest V2 edit failed');
    await rejects(() => closure.recover('oldcheckpoint'), 'checkpoint is stale');
    expected = { uid: tree.uid, recipe, entries: [split, full, title], prefs: book.ordinaryPlayback.get(tree.uid).value };
    assert(expected.prefs.packageId === recipe.packageId, 'Fixture lacks a remembered preset');
    await closure.checkpoint();
  } finally { book.session.dispose(); }
  // Change a Blob without changing length or MIME type, so only the byte digest can expose it.
  const journal = await requestResult(indexedDB.open(scope + '_ledger', 1));
  try {
    const tx = journal.transaction('checkpoint', 'readwrite');
    const done = transactionDone(tx);
    const store = tx.objectStore('checkpoint');
    const state = await requestResult(store.get('current'));
    const item = state.checkpoint.audio.audioBlob[0];
    item.blob = new Blob([new Uint8Array(item.blob.size)], { type: item.blob.type });
    store.put(state, 'current');
    await done;
  } finally { journal.close(); }
  await rejects(() => closure.recover('corrupt'), 'byte proof failed');
  await closure.checkpoint();
  await rejects(() => closure.recover('interrupted', { beforePreferences: () => { throw Error('Fixture interrupted before preferences'); } }), 'Fixture interrupted');
  assert((await closure.route()).library === candidate, 'Incomplete combined recovery changed route');
  const evidence = { v1Fence: 'blocked old handle, refused version 1 after seal', sidecar: 'line-ending-only change refused',
    audioDrift: 'refused', corruptedRecoveryBytes: 'refused', quota: 'route stayed unpublished',
    interruptedRecovery: 'original cutover route retained', retryIds: 'exact' };
  assert(fixtureCanonicalTouches === 0 && fixtureSynthesisCalls === 1, 'Expected only the intercepted heading synthesis');
  evidence.interceptedSynthesisCalls = fixtureSynthesisCalls;
  return { scope, candidate, expected, evidence };
}

async function resumeAfterReload(run) {
  const { createR0Closure, openR0Book } = await import('/scripts/fixtures/book-qa/r0-closure.mjs');
  const { restoreV2 } = await import('/scripts/fixtures/book-qa/r0-closure-recovery.js');
  const { exactJson, proofOf, readText, requestResult } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { deriveBookQaAudioStagingName } = await import('/src/services/persistence/bookQaAudioStagingService.js');
  const closure = createR0Closure(run.scope, {});
  const result = await closure.recover('verified');
  const book = await openR0Book(result.library);
  try {
    const { uid, recipe, entries, prefs } = run.expected;
    const text = await readText(result.library);
    const durable = text.rows.documents.find(doc => doc.uid === uid);
    const found = await Promise.all(entries.map(entry => book.audio.readRuntime(entry, { withUrl: false })));
    const archivedPreset = book.packages.list(uid).find(value => value.packageId === recipe.packageId);
    const settled = exactJson(archivedPreset) === exactJson(recipe) && exactJson(book.ordinaryPlayback.get(uid).value) === exactJson(prefs);
    const revalidated = book.presetAudio.read(uid).lastPresetRevision === null;
    if (durable.title !== 'Latest committed V2 edit' || result.generation !== 2 || found.some(value => value.status !== 'ready')
      || !settled || !revalidated || fixtureCanonicalTouches !== 0 || fixtureSynthesisCalls !== 0) throw Error('Combined recovery lost data, bytes or preferences');
    const journal = await requestResult(indexedDB.open(run.scope + '_ledger', 1));
    let archived;
    try { archived = await requestResult(journal.transaction('checkpoint').objectStore('checkpoint').get('current')); }
    finally { journal.close(); }
    const selectedV1Settings = archived.prepared.legacySettings;
    if (selectedV1Settings.proof !== proofOf(selectedV1Settings.records)
      || !selectedV1Settings.records.prolingo_text_structured_preferences_v1) throw Error('V1 settings archive missing');
    const priorOpen = indexedDB.open;
    const inaccessible = new Set([run.candidate, deriveBookQaAudioStagingName(run.candidate)]);
    indexedDB.open = function (name, ...args) {
      if (inaccessible.has(name)) throw Error('Fixture source is unavailable during backup-only recovery');
      return priorOpen.call(this, name, ...args);
    };
    let coldProof;
    try { coldProof = await restoreV2(archived.checkpoint, run.scope + '_recovery_cold'); }
    finally { indexedDB.open = priorOpen; }
    if (!coldProof) throw Error('Backup-only recovery did not verify');
    return { ...run.evidence, reloadRecovery: { verifiedRecordings: found.length, latestV2EditRetained: true,
      recipeAndDevicePreferencesExact: true, rememberedPresetRequiresRuntimeRevalidation: true, generation: result.generation },
    archivedV1Preferences: true, backupOnlyRecoveryWithSourceUnavailable: true,
    canonicalAccessOrDeletes: fixtureCanonicalTouches, synthesisCalls: fixtureSynthesisCalls };
  } finally { book.session.dispose(); }
}

export async function checkR0Closure({ evaluate, wait, call }) {
  const run = await evaluate(`(${runCutover.toString()})()`);
  await call('Page.reload');
  await wait('document.readyState === "complete" && Boolean(window.fixtureToneBytes)', 'reopened disposable origin');
  const evidence = await evaluate(`(${resumeAfterReload.toString()})(${JSON.stringify(run)})`);
  console.log(JSON.stringify(evidence, null, 2));
  console.log('PASS R0 closure: writer fence, exact cutover proof, interrupted recovery, post-cutover V2 data and audio');
}
