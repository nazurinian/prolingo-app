async function seedLegacy(withoutNative = false) {
  const { createMigrationFixture } = await import('/scripts/fixtures/p15-integrated/migration-fixture.js');
  const { createV1BaseStores } = await import('/src/services/persistence/textContentUnitPersistenceService.js');
  const { requestResult, transactionDone } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { buildTextStructuredAudioRenderFingerprint } = await import('/src/domain/text/textStructuredAudioRenderFingerprintDomain.js');
  const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
  const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
  const { buildTextStructuredFullAudioArtifactsMetadata } = await import('/src/domain/text/textStructuredSplitFullDomain.js');
  const { putTextAudioStagingBlob, putTextFullAudioStagingBlob } = await import('/src/services/persistence/textAudioStagingService.js');
  const { putAudioStagingBlob, buildAudioStagingId } = await import('/src/services/persistence/audioStagingIndexedDbService.js');
  if (location.origin !== 'http://127.0.0.1:5193' || (await indexedDB.databases()).length) throw Error('R1 requires fresh disposable data');
  const { snapshot, metaRecords, ids } = createMigrationFixture();
  const doc = snapshot.documents.find(row => row.id === ids.documentId);
  const segment = snapshot.segments.find(row => row.id === ids.segmentId);
  const variant = snapshot.audioVariants.find(row => row.segmentId === ids.segmentId);
  snapshot.audioVariants = [variant];
  const blob = new Blob([fixtureToneBytes], { type: 'audio/mpeg' });
  const render = buildTextStructuredAudioRenderFingerprint({ voiceId: variant.voiceId, content: segment.text, language: doc.textLanguage });
  const absent = (mapKey, filename) => ({ id: buildAudioStagingId({ mode: 'text', mapKey, engine: 'edge', voiceId: variant.voiceId }), filename });
  const saved = withoutNative ? absent(render.renderFingerprint, 'r1-split.mp3') : await putTextAudioStagingBlob({ audioVariantId: variant.id, renderFingerprint: render.renderFingerprint,
    documentId: doc.id, segmentId: segment.id, channel: 'text', engine: 'edge', voiceId: variant.voiceId, filename: 'r1-split.mp3', blob });
  variant.metadata = { ...variant.metadata, stagingId: saved.id, audioRenderFingerprintV1: render.renderFingerprint,
    audioRenderDescriptorV1: render.descriptor };
  const tree = resolveTextLibraryDocumentTree(snapshot, doc.id);
  const card = tree.blocks.find(row => row.id === ids.cardId);
  const [full] = getBookBodyGenerationRequests(tree, card, 'text', {
    full: true, options: { generationRender: { engine: 'edge', voiceId: variant.voiceId, rate: 0, pitch: 0 } }
  });
  const savedFull = withoutNative ? absent(full.fingerprint, 'r1-full.mp3') : await putTextFullAudioStagingBlob({ fullArtifactFingerprint: full.fingerprint,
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
  return { ids, variantId: variant.id, tableId: table.id, title: doc.title,
    ...(withoutNative ? { doc, segment, card: sourceCard, variant, split: render, full } : {}) };
}

async function verifyLegacyOnly(inV1 = false) {
  const { createTextIdentityStateFromContent } = await import('/src/domain/text/textIdentityDomain.js');
  const { prepareLegacyBookCutover, completeLegacyBookCutover } = await import('/src/services/persistence/bookLegacyCutover.js');
  const { createBookProductionRuntime } = await import('/src/services/persistence/bookProductionRuntime.js');
  const { decodeBookRecoveryArchive } = await import('/src/services/persistence/bookRecoveryArchive.js');
  const { requestResult, transactionDone } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const key = 'prolingo_text_identity_v1';
  const original = createTextIdentityStateFromContent('First Legacy line.\r\nSecond Legacy line.\r\nThird Legacy line.', 17);
  const raw = JSON.stringify(original);
  if (inV1) {
    const { createLegacyTextMigrationPlan } = await import('/src/domain/text/textLibraryDomain.js');
    const { createV1BaseStores } = await import('/src/services/persistence/textContentUnitPersistenceService.js');
    const { TEXT_LIBRARY_STORES } = await import('/src/constants/textDatabaseConstants.js');
    const source = createLegacyTextMigrationPlan(original, 4000);
    const meta = { schemaVersion: 1, initialized: true, activeDocumentId: source.activeDocumentId,
      idCounters: source.counters, legacyMigration: source.migration };
    const request = indexedDB.open('prolingo_text_library', 1);
    request.onupgradeneeded = () => createV1BaseStores(request.result);
    const db = await requestResult(request);
    try {
      const stores = Object.values(TEXT_LIBRARY_STORES);
      const tx = db.transaction(stores, 'readwrite');
      const done = transactionDone(tx);
      for (const name of stores) {
        const rows = name === 'meta' ? Object.entries(meta).map(([key, value]) => ({ key, value, updatedAt: 4000 })) : source[name];
        for (const row of rows) tx.objectStore(name).add(row);
      }
      await done;
    } finally { db.close(); }
  } else {
    localStorage.setItem(key, JSON.stringify({ ...original, items: [original.items[0], original.items[0]] }));
    const invalid = await prepareLegacyBookCutover().then(() => null, error => error);
    if (!invalid?.message.includes('Legacy identity requires compatibility review')) throw Error('Malformed Legacy identity was accepted');
    localStorage.setItem(key, raw);
  }
  const runtime = createBookProductionRuntime();
  if ((await runtime.open()).status !== 'migration-required') throw Error('Legacy-only profile bypassed the approval gate');
  const portable = await prepareLegacyBookCutover();
  const decoded = await decodeBookRecoveryArchive(portable.archive, { physicalVersion: 1 });
  if (decoded.preferences.find(row => row[0] === key)?.[1] !== (inV1 ? null : raw)
    || Boolean(decoded.rows.legacyOnly) === inV1) {
    throw Error('Legacy-only checkpoint did not preserve exact identity');
  }
  const version = (await indexedDB.databases()).find(row => row.name === 'prolingo_text_library')?.version;
  if (version !== (inV1 ? 1 : undefined)) throw Error('Read-only preparation wrote the V1 database');
  await completeLegacyBookCutover({ archive: portable.archive, approvedProof: portable.proof });
  const result = await runtime.open();
  if (result.status !== 'ready') throw Error('Legacy-only recovery did not create a Book route');
  try {
    const snapshot = result.connection.session.getSnapshot();
    if (snapshot.documents.length !== 1 || snapshot.documents[0].editorModel !== 'legacy-line-v1'
      || snapshot.blocks.map(row => row.id).join() !== original.items.map(row => row.id).join()
      || snapshot.segments.map(row => row.text).join() !== original.items.map(row => row.text).join()
      || result.connection.session.getState().view.selection.workspaceId || localStorage.getItem(key) !== (inV1 ? null : raw)) {
      throw Error('Legacy-only cutover changed identities or opened Legacy as a Book Workspace');
    }
    const stale = await requestResult(indexedDB.open('prolingo_text_library', 1)).then(db => { db.close(); return null; }, error => error);
    if (stale?.name !== 'VersionError') throw Error('An old client could create the retired V1 database');
    return { source: inV1 ? 'V1 Legacy-only IndexedDB' : 'Legacy-only localStorage', exactOriginalRecord: true,
      preservedLineIds: snapshot.blocks.length, malformedRejected: !inV1 };
  } finally { result.close(); }
}

async function verifyPortableSupplement(fixture) {
  const { prepareLegacyBookCutover, completeLegacyBookCutover } = await import('/src/services/persistence/bookLegacyCutover.js');
  const { buildProLingoTextAudioManifest, TEXT_AUDIO_MANIFEST_FILENAME } = await import('/src/domain/text/textAudioManifestDomain.js');
  const { buildTextAudioIndexCsv, TEXT_AUDIO_INDEX_FILENAME } = await import('/src/domain/text/textAudioIndexDomain.js');
  const { buildCanonicalTextFullArtifactFilename, buildCanonicalTextRenderAudioFilename } = await import('/src/domain/text/textFilenameDomain.js');
  const { buildStoredZipBlob } = await import('/src/services/audio/browserZipService.js');
  const { createBookProductionRuntime } = await import('/src/services/persistence/bookProductionRuntime.js');
  const { captureLegacyBookSource } = await import('/src/services/persistence/bookLegacySource.js');
  const { doc, card, segment, variant, full, split } = fixture;
  const blob = new Blob([fixtureToneBytes], { type: 'audio/mpeg' });
  const portable = badOwner => {
    const owner = { documentId: doc.id, documentUid: doc.uid, cardId: card.id, cardUid: card.uid, channel: 'text', voiceId: variant.voiceId };
    const renderName = { engine: 'edge', voiceId: variant.voiceId };
    const entries = [{
      representation: 'split', identity: split.renderFingerprint, render: split.descriptor, size: blob.size,
      filename: buildCanonicalTextRenderAudioFilename({ ...renderName, renderFingerprint: split.renderFingerprint }),
      references: [{ ...owner, segmentId: segment.id, segmentUid: segment.uid, audioVariantId: badOwner ? 'TXTAUDIO_999999' : variant.id }]
    }, {
      representation: 'full', identity: full.fingerprint, render: full.descriptor, size: blob.size,
      filename: buildCanonicalTextFullArtifactFilename({ ...renderName, fullArtifactFingerprint: full.fingerprint }),
      references: [owner]
    }];
    const manifest = buildProLingoTextAudioManifest({ entries });
    return buildStoredZipBlob([
      { filename: TEXT_AUDIO_MANIFEST_FILENAME, blob: new Blob([JSON.stringify(manifest)], { type: 'application/json' }) },
      { filename: TEXT_AUDIO_INDEX_FILENAME, blob: new Blob([buildTextAudioIndexCsv(manifest)], { type: 'text/csv' }) },
      ...entries.map(({ filename }) => ({ filename, blob }))
    ]);
  };
  const absent = await prepareLegacyBookCutover();
  const wrong = await prepareLegacyBookCutover({ portableFiles: [await portable(true)] });
  if (absent.unresolved.length !== 2 || wrong.unresolved.length !== 1 || wrong.portableRecovered !== 1) {
    throw Error('Unproven recording owner passed preflight');
  }
  const declined = await completeLegacyBookCutover({ archive: wrong.archive, approvedProof: wrong.proof }).then(() => null, error => error);
  if (!declined?.message.includes('Unresolved legacy recordings') || (await captureLegacyBookSource()).textSealed) {
    throw Error('Unproven audio reached the V1 source fence');
  }
  const accepted = await prepareLegacyBookCutover({ portableFiles: [await portable(false)] });
  if (accepted.unresolved.length || accepted.portableRecovered !== 2) throw Error('Exact V1 Portable evidence did not settle recording inventory');
  await completeLegacyBookCutover({ archive: accepted.archive, approvedProof: accepted.proof });
  const opened = await createBookProductionRuntime().open();
  if (opened.status !== 'ready') throw Error('Supplemented V2 candidate did not reopen');
  try {
    const [splitReady, fullReady] = await Promise.all([
      opened.connection.audio.readRuntime({ kind: 'split', fingerprint: split.renderFingerprint, descriptor: split.descriptor,
        target: { documentId: doc.id, documentUid: doc.uid, cardId: card.id, cardUid: card.uid, segmentId: segment.id, segmentUid: segment.uid } },
      { withUrl: false }),
      opened.connection.audio.readRuntime(full, { withUrl: false })
    ]);
    if (splitReady.status !== 'ready' || fullReady.status !== 'ready' || (await captureLegacyBookSource()).audio.audioBlob.length) {
      throw Error('Supplemented Book audio failed readback or wrote back to the old audio source');
    }
    return { unmatchedOwnerRejected: true, portableSplitAndFullReady: 2, oldTextStagingBytes: 0 };
  } finally { opened.close(); }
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

export async function checkR1Production({ evaluate, wait, call, origin, fresh, readiness }) {
  const run = (fn, ...args) => evaluate(`(${fn.toString()})(${args.map(arg => JSON.stringify(arg)).join(',')})`);
  const clickMode = label => evaluate(`[...document.querySelectorAll('nav[aria-label="Environments"] button')].find(b => b.textContent === ${JSON.stringify(label)}).click()`);
  const openApp = async () => {
    await call('Page.navigate', { url: origin });
    await wait("Boolean(document.querySelector('nav[aria-label=Environments]')) || [...document.querySelectorAll('button')].some(b => b.textContent.includes('Mulai Latihan'))", 'Production entry');
    await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.includes('Mulai Latihan'))?.click()");
    await wait("Boolean(document.querySelector('nav[aria-label=Environments]'))", 'Production shell');
  };
  if (['--r1-preflight-legacy', '--r1-preflight-legacy-db'].includes(readiness)) {
    console.log(JSON.stringify(await run(verifyLegacyOnly, readiness === '--r1-preflight-legacy-db')));
    return;
  }
  if (readiness === '--r1-preflight-portable') {
    console.log(JSON.stringify(await run(verifyPortableSupplement, await run(seedLegacy, true))));
    return;
  }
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
