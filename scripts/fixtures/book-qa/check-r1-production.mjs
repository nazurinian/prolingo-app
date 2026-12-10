async function seedLegacy() {
  const { createMigrationFixture } = await import('/scripts/fixtures/p15-integrated/migration-fixture.js');
  const { createV1BaseStores } = await import('/src/services/persistence/textContentUnitPersistenceService.js');
  const { requestResult, transactionDone } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { buildTextStructuredAudioRenderFingerprint } = await import('/src/domain/text/textStructuredAudioRenderFingerprintDomain.js');
  const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
  const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
  const { buildTextStructuredFullAudioArtifactsMetadata } = await import('/src/domain/text/textStructuredSplitFullDomain.js');
  const { putTextAudioStagingBlob, putTextFullAudioStagingBlob } = await import('/src/services/persistence/textAudioStagingService.js');
  const { putAudioStagingBlob } = await import('/src/services/persistence/audioStagingIndexedDbService.js');
  if (location.origin !== 'http://127.0.0.1:5193' || (await indexedDB.databases()).length) throw Error('R1 requires fresh disposable data');
  const { snapshot, metaRecords, ids } = createMigrationFixture();
  const doc = snapshot.documents.find(row => row.id === ids.documentId);
  const segment = snapshot.segments.find(row => row.id === ids.segmentId);
  const variant = snapshot.audioVariants.find(row => row.segmentId === ids.segmentId);
  snapshot.audioVariants = [variant];
  const blob = new Blob([fixtureToneBytes], { type: 'audio/mpeg' });
  const render = buildTextStructuredAudioRenderFingerprint({ voiceId: variant.voiceId, content: segment.text, language: doc.textLanguage });
  const saved = await putTextAudioStagingBlob({ audioVariantId: variant.id, renderFingerprint: render.renderFingerprint,
    documentId: doc.id, segmentId: segment.id, channel: 'text', engine: 'edge', voiceId: variant.voiceId, filename: 'r1-split.mp3', blob });
  variant.metadata = { ...variant.metadata, stagingId: saved.id, audioRenderFingerprintV1: render.renderFingerprint,
    audioRenderDescriptorV1: render.descriptor };
  const tree = resolveTextLibraryDocumentTree(snapshot, doc.id);
  const card = tree.blocks.find(row => row.id === ids.cardId);
  const [full] = getBookBodyGenerationRequests(tree, card, 'text', {
    full: true, options: { generationRender: { engine: 'edge', voiceId: variant.voiceId, rate: 0, pitch: 0 } }
  });
  const savedFull = await putTextFullAudioStagingBlob({ fullArtifactFingerprint: full.fingerprint,
    documentId: doc.id, blockId: card.id, channel: 'text', engine: 'edge', voiceId: variant.voiceId, filename: 'r1-full.mp3',
    blob, descriptor: full.descriptor });
  const sourceCard = snapshot.blocks.find(row => row.id === card.id);
  sourceCard.metadata = buildTextStructuredFullAudioArtifactsMetadata({ metadata: sourceCard.metadata,
    artifact: { id: full.fingerprint, descriptor: full.descriptor, filename: savedFull.filename, metadata: { stagingId: savedFull.id } } });
  const table = await putAudioStagingBlob({ mode: 'table', mapKey: 'MASTER_0001', vocabId: 'MASTER_0001', engine: 'edge', voiceId: 'fixture', blob });
  const request = indexedDB.open('prolingo_text_library', 1);
  request.onupgradeneeded = () => createV1BaseStores(request.result);
  const db = await requestResult(request);
  try {
    const stores = ['meta', 'documents', 'collections', 'blocks', 'segments', 'audioVariants'];
    const tx = db.transaction(stores, 'readwrite');
    const done = transactionDone(tx);
    for (const name of stores) for (const row of name === 'meta' ? metaRecords : snapshot[name]) tx.objectStore(name).add(row);
    await done;
  } finally { db.close(); }
  localStorage.setItem('prolingo_text_structured_preferences_v1', '{"playbackRepresentationMode":"full"}');
  return { ids, variantId: variant.id, tableId: table.id, title: doc.title };
}

async function rehearseCutover(holdStaging) {
  const { prepareLegacyBookCutover, completeLegacyBookCutover } = await import('/src/services/persistence/bookLegacyCutover.js');
  const { captureLegacyBookSource } = await import('/src/services/persistence/bookLegacySource.js');
  const prepared = await prepareLegacyBookCutover();
  if (prepared.recordings !== 2 || prepared.unresolved.length) {
    throw Error(`Expected exact legacy Split and Full recordings, got ${prepared.recordings}. Unresolved: ${prepared.unresolved.join(', ')}`);
  }
  if (holdStaging) {
    const incompatible = await completeLegacyBookCutover({ archive: prepared.archive, approvedProof: 'unapproved' }).then(() => null, error => error);
    if (!incompatible?.message.includes('approved legacy checkpoint')) throw Error('Cutover accepted a missing approval');
    const { requestResult } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
    const handle = await requestResult(indexedDB.open('prolingo_audio_staging_v1', 1));
    try {
      const failure = await completeLegacyBookCutover({ archive: prepared.archive, approvedProof: prepared.proof }).then(() => null, error => error);
      if (!failure?.message.includes('open legacy Staging writer')) throw Error('Active legacy Staging writer was not fenced');
    } finally { handle.close(); }
    const pending = await captureLegacyBookSource();
    if (!pending.textSealed || pending.audioSealed) throw Error('Expected a safely interrupted transition between fences');
    return { proof: prepared.proof, pending: true };
  }
  const route = await completeLegacyBookCutover({ archive: prepared.archive, approvedProof: prepared.proof });
  const frozen = await captureLegacyBookSource();
  if (!frozen.textSealed || !frozen.audioSealed) throw Error('Legacy sources are not both fenced');
  return { proof: prepared.proof, route };
}

async function inspectProduction(fixture, tableId) {
  const { createBookProductionRuntime } = await import('/src/services/persistence/bookProductionRuntime.js');
  const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
  const { BOOK_ROUTE_DB } = await import('/src/services/persistence/bookProductionNames.js');
  const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
  const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
  const { getAudioStagingBlob, putAudioStagingBlob } = await import('/src/services/persistence/audioStagingIndexedDbService.js');
  const { requestResult } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const retained = await getAudioStagingBlob(tableId);
  assert(retained?.size === fixtureToneBytes.length, 'Table recording was lost');
  const saved = await putAudioStagingBlob({ mode: 'table', mapKey: 'compatible', engine: 'edge', voiceId: 'fixture', blob: retained });
  assert((await getAudioStagingBlob(saved.id))?.size === retained.size, 'Table bridge rejected a compatible write');
  for (const name of ['prolingo_text_library', 'prolingo_audio_staging_v1']) {
    const result = await requestResult(indexedDB.open(name, 1)).then(db => { db.close(); return null; }, error => error);
    assert(result?.name === 'VersionError', 'A stale version-pinned client reopened ' + name);
  }
  const runtime = createBookProductionRuntime();
  const opened = await runtime.open();
  assert(opened.status === 'ready', 'Production Book did not connect');
  const book = opened.connection;
  try {
    const snapshot = book.session.getSnapshot();
    const tree = resolveTextLibraryDocumentTree(snapshot, fixture.ids.documentId);
    const card = tree.blocks.find(row => row.id === fixture.ids.cardId);
    const options = { generationRender: { engine: 'edge', voiceId: 'en-GB-LibbyNeural', rate: 0, pitch: 0 } };
    const [target] = getBookBodyGenerationRequests(tree, card, 'text', {
      segment: card.segments.find(row => row.id === fixture.ids.segmentId),
      options
    });
    const [full] = getBookBodyGenerationRequests(tree, card, 'text', { full: true, options });
    const ready = await book.audio.readRuntime(target, { withUrl: false });
    assert(ready.status === 'ready' && (await book.audio.readRuntime(full, { withUrl: false })).status === 'ready'
      && snapshot.audioVariants.some(row => row.id === fixture.variantId), 'Original V1 recordings or identity failed readback');
    book.session.navigate({ workspaceId: tree.id });
    const edit = await book.session.dispatch({ type: 'document.update', payload: { id: tree.id, title: 'R1 persisted Workspace' } });
    assert(edit.ok, edit.error?.message ?? 'Production Book Text writer failed');
    await book.ordinaryPlayback.dispatch(tree.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
      target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: { voiceURI: 'fixture:sonia', name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' }, rate: 1.2 } });
    const journal = createBookRecoveryRouteJournal(BOOK_ROUTE_DB);
    const active = await journal.read();
    await journal.commit(active.revision, { ...active, pending: { id: 'blocked-in-test' } });
    try {
      const blocked = await book.session.dispatch({ type: 'document.update', payload: { id: tree.id, title: 'Forbidden change' } });
      assert(!blocked.ok && blocked.error.message.includes('recovery is pending'), 'Pending route admitted a Text writer');
      const blockedPreference = await book.ordinaryPlayback.dispatch(tree.uid, { type: 'set-entry', system: 'browser',
        arrangement: 'single', target: { scope: 'all', channel: 'meaning' }, expected: null, value: { rate: 1.3 } })
        .then(() => null, error => error);
      assert(blockedPreference?.message.includes('recovery is pending'), 'Pending route admitted a preference writer');
      const blockedAudio = await book.audio.submit([{ ...target, blob: retained }]).then(() => null, error => error);
      assert(blockedAudio?.message.includes('recovery is pending'), 'Pending route admitted an audio writer');
    } finally {
      const pending = await journal.read();
      await journal.commit(pending.revision, { ...active, pending: null });
    }
    return tree.uid;
  } finally { opened.close(); }
}

export async function checkR1Production({ evaluate, wait, call, origin, fresh }) {
  const run = (fn, ...args) => evaluate(`(${fn.toString()})(${args.map(arg => JSON.stringify(arg)).join(',')})`);
  const clickMode = label => evaluate(`[...document.querySelectorAll('nav[aria-label="Environments"] button')].find(b => b.textContent === ${JSON.stringify(label)}).click()`);
  const openApp = async () => {
    await call('Page.navigate', { url: origin });
    await wait("Boolean(document.querySelector('nav[aria-label=Environments]')) || [...document.querySelectorAll('button')].some(b => b.textContent.includes('Mulai Latihan'))", 'Production entry');
    await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Mulai Latihan'))?.click()");
    await wait("Boolean(document.querySelector('nav[aria-label=Environments]'))", 'Production shell');
  };
  if (fresh) {
    await openApp();
    await clickMode('Book');
    await wait("document.body.innerText.includes('Select or create a Workspace in Data.')", 'Empty Book setup');
    const valid = await evaluate(`(async () => {
      const { BOOK_ROUTE_DB, isProductionBookLibrary } = await import('/src/services/persistence/bookProductionNames.js');
      const { createBookRecoveryRouteJournal } = await import('/src/services/persistence/bookRecoveryRouteJournal.js');
      const { active, pending } = await createBookRecoveryRouteJournal(BOOK_ROUTE_DB).read();
      return !pending && active.generation === 1 && isProductionBookLibrary(active.library) && fixtureV1Opens === 0;
    })()`);
    if (!valid) throw Error('First Book setup was not a fresh canonical V2 route');
    await openApp();
    await clickMode('Book');
    await wait("document.body.innerText.includes('Select or create a Workspace in Data.') && fixtureV1Opens === 0", 'Reopen empty Book');
    console.log(JSON.stringify({ freshBookProvisioned: true, reopened: true, runtimeV1Opens: 0 }));
    return;
  }
  const fixture = await run(seedLegacy);
  await openApp();
  await wait("document.body.innerText.includes('abandon')", 'Existing Table deck');
  await clickMode('Legacy');
  await wait("Boolean(document.querySelector('[data-legacy-placeholder]'))", 'Legacy placeholder');
  await clickMode('Book');
  await wait("Boolean(document.querySelector('[data-book-startup=migration-required]')) && fixtureV1Opens === 0", 'Read-only migration gate');
  const pending = await run(rehearseCutover, true);
  await openApp();
  await clickMode('Book');
  await wait("Boolean(document.querySelector('[data-book-startup=maintenance]'))", 'Interrupted migration startup');
  await clickMode('Table');
  await wait("document.body.innerText.includes('abandon')", 'Table usable during Book maintenance');
  const published = await run(rehearseCutover, false);
  if (published.proof !== pending.proof || published.route.generation !== 1) throw Error('Restart changed the approved input or route');
  const uid = await run(inspectProduction, fixture, fixture.tableId);
  await openApp();
  await clickMode('Book');
  await wait("Boolean(document.querySelector('[data-shared-reader-mode]')) && document.body.innerText.includes('R1 persisted Workspace')", 'Shared Reader after publish');
  const checks = await evaluate(`(() => ({
    qa: Boolean(document.querySelector('[data-book-qa-host], [data-book-qa-indicator], [data-uat-tabs]')),
    classic: [...document.querySelectorAll('button')].some(button => /classic/i.test(button.innerText)),
    v1Opens: fixtureV1Opens
  }))()`);
  if (checks.qa || checks.classic || checks.v1Opens) throw Error('Retired runtime appeared in production');
  const preference = await evaluate(`(async () => {
    const { createBookProductionRuntime } = await import('/src/services/persistence/bookProductionRuntime.js');
    const handle = await createBookProductionRuntime().open();
    try { return handle.connection.ordinaryPlayback.get(${JSON.stringify(uid)}).value.ordinary.browser.single.entries[0].value.rate; }
    finally { handle.close(); }
  })()`);
  if (preference !== 1.2) throw Error('Durable playback preferences did not survive reload');
  await evaluate("[...document.querySelectorAll('button')].find(b => b.innerText === 'Book Data').click()");
  await wait("document.querySelector('[data-book-data-manager]')?.open", 'Production Book Data');
  await evaluate("document.querySelector('[data-book-data-manager]').dispatchEvent(new Event('cancel', { cancelable: true }))");
  await wait("!document.querySelector('[data-book-data-manager]')", 'Book Data close');
  await evaluate(`(() => {
    fixtureSpeechDuration = 10000;
    const play = [...document.querySelectorAll('[data-reader-playback-action=play]')].find(button => !button.disabled && button.offsetWidth);
    if (!play) throw Error('Book playback control not ready');
    play.click();
  })()`);
  await wait("fixtureSpeech.length > 0 && document.querySelector('[data-global-player]')?.dataset.playerPhase === 'playing'", 'Book playback owns the shared player');
  await clickMode('Table');
  await wait("document.querySelector('[data-global-player]')?.dataset.playerPhase === 'idle' && document.body.innerText.includes('abandon')", 'Table transition releases Book playback');
  await clickMode('Book');
  await wait("Boolean(document.querySelector('[data-shared-reader-mode]'))", 'Book reopens after Table');
  await call('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 1, mobile: true });
  await wait("document.querySelector('[data-mobile-appbar-actions]')?.getBoundingClientRect().right <= innerWidth", '360px production menu');
  await clickMode('Table');
  await wait("document.body.innerText.includes('abandon')", 'Table after Book and responsive change');
  console.log(JSON.stringify({ approvedV1Archive: true, restartBetweenFences: true, tableCompatible: true, legacyPlaceholder: true,
    canonicalV2Commit: true, recordings: 2, audioAndVariantIdentity: true, generationFences: 3, durablePreferenceAfterReload: true, playbackReleasedOnEnvironmentChange: true,
    sharedReaderOnly: true, productionBookData: true, mobileWidth: 360, runtimeV1Opens: 0 }));
}
