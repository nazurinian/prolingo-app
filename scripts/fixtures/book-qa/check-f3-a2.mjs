import assert from 'node:assert/strict';

export async function checkBookPlaybackOwnership({ evaluate, wait }) {
  const q = JSON.stringify;
  const reader = '[data-text-structured-player]';
  const toolbar = '[data-book-reader-main-toolbar]';
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector, 5000);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const playing = id => wait(`(() => {
    const p = f3Player().nowPlaying;
    return p.state === 'playing' && p.workspace?.id === ${q(id)} && p;
  })()`, 'playing Book ' + id, 6000);
  const idle = () => wait("f3Player().transport.phase === 'idle'", 'transport idle', 5000);
  const playEn = () => click('[data-shared-workspace-play-channel="text"]');
  const transport = label => click(`[data-global-player] [aria-label="${label}"]`);
  await evaluate(`window.f3Reader = prop => fixtureProps(${q(reader)}, prop);
    window.f3Player = () => fixtureProps('[data-global-player]', 'readPlayer')(); true`);
  await click('[data-text-main-reader-option="shared"]');
  await click(`${toolbar} [data-shared-reading-language-option="en-id"]`);
  await click('[data-shared-full-presentation-option="clear"]');
  const books = await evaluate(`(async () => {
    const b = fixtureBook();
    const owner = f3Reader('documentTree');
    const other = b.session.getSnapshot().documents.find(doc => doc.documentType === 'paragraph' && doc.uid !== owner.uid);
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { captureBookBodyPackageProfiles, getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0 };
    const options = { text: { preferences }, meaning: { preferences } };
    const approve = ({ channel, profile }) => ({ identity: fixtureInventory[channel === 'text' ? 0 : 1],
      method: 'confirmed', providerVoiceId: profile.voiceId });
    const save = async (doc, id, command, connection = b) => {
      const result = await connection.session.dispatch({ type: 'document.update', payload: { id: doc.id,
        audioPackage: { workspaceUid: doc.uid, packageId: id, ...command }
      } }, { expectedRevision: connection.session.getState().revision });
      if (!result.ok) throw Error(result.error.message);
    };
    const seed = async doc => {
      const packageId = crypto.randomUUID();
      const recipe = { name: 'F3 owner ' + doc.id, policy: 'auto', ...captureBookBodyPackageProfiles(doc, options, approve),
        heading: captureBookHeadingPackageProfiles(doc, options, approve) };
      await save(doc, packageId, { action: 'create', recipe });
      return { doc, packageId, recipe };
    };
    const a = await seed(owner);
    b.session.navigate({ workspaceId: other.id });
    const beta = await seed(resolveTextLibraryDocumentTree(b.session.getSnapshot(), other.id));
    b.session.navigate({ workspaceId: owner.id });
    const card = owner.blocks[0], unit = card.units[0];
    await b.audio.submit(unit.segments.map(segment => ({
      ...getBookBodyGenerationRequests(owner, card, 'text', { segment, options: options.text })[0],
      blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' })
    })));
    await b.packages.updatePlayback(owner.uid, { packageId: a.packageId });
    window.f3BookA = a;
    window.f3BookB = beta;
    window.f3EditRecipe = async () => {
      const { createBookQaConnection } = await import('/src/services/bookQaSessionService.js');
      const { createTextDataManagementPersistenceAdapter } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
      const adapter = createTextDataManagementPersistenceAdapter({ dbName: b.dbName, boundary: 'disposable',
        permissions: ['catalog', 'content', 'transfer'], bookAuthoring: true });
      const editing = createBookQaConnection(adapter, await adapter.loadState(),
        { library: b.dbName, origin: location.origin, optIn: true });
      try {
        editing.session.navigate({ workspaceId: a.doc.id });
        await save(a.doc, a.packageId, { action: 'update', expectedRecipeRevision: 1,
          recipe: { ...a.recipe, name: 'Renamed while another Book is visible' } }, editing);
      } finally { editing.session.dispose(); }
      await b.refresh();
    };
    return { a: owner.id, b: other.id, unit: { workspaceId: owner.id, workspaceUid: owner.uid,
      blockId: card.id, unitId: unit.id } };
  })()`);
  const browse = async id => {
    await click(`[data-book-qa-workspace-item="${id}"]`);
    await wait(`f3Reader('documentTree')?.id === ${q(id)}`, 'browsing Book ' + id, 5000);
  };

  await playEn();
  const a = await playing(books.a);
  await evaluate('window.f3PriorSpeech = fixtureA6Speech.active; true');
  await browse(books.b);
  assert.equal((await playing(books.a)).sessionId, a.sessionId);
  await evaluate('fixtureBook().packages.updatePlayback(f3BookB.doc.uid, { packageId: f3BookB.packageId })');
  assert.equal((await playing(books.a)).sessionId, a.sessionId);
  await transport('Pause playback');
  await wait("f3Player().transport.phase === 'paused'", 'pause while browsing');
  await browse(books.a);
  assert.equal(await evaluate('f3Player().nowPlaying.sessionId'), a.sessionId);
  assert.equal(await evaluate('f3Player().transport.phase'), 'paused');
  await transport('Resume playback');
  assert.equal((await playing(books.a)).sessionId, a.sessionId);
  await browse(books.b);
  await playEn();
  const replacement = await playing(books.b);
  assert.notEqual(replacement.sessionId, a.sessionId);
  await evaluate("f3PriorSpeech.onend?.(); f3PriorSpeech.onerror?.({ type: 'error', error: 'interrupted' }); true");
  assert.equal((await playing(books.b)).sessionId, replacement.sessionId);
  await transport('Stop playback');
  await idle();

  await browse(books.a);
  await playEn();
  await playing(books.a);
  await browse(books.b);
  await evaluate('f3EditRecipe()');
  await idle();
  await browse(books.a);
  await playEn();
  await playing(books.a);
  await browse(books.b);
  await evaluate("fixtureBook().packages.updatePlayback(f3BookA.doc.uid, { source: 'tts-only' })");
  await idle();
  await evaluate("fixtureBook().packages.updatePlayback(f3BookA.doc.uid, { source: 'local' })");
  console.log('PASS F3-A2 browse, pause and return, replacement, stale speech, and hidden owner recipe/source invalidation');

  await browse(books.a);
  await click('[data-book-open-player-settings]');
  await evaluate(`(() => {
    const dialog = document.querySelector('[aria-label="Book Player Settings"]');
    for (const [label, value] of [['Requested audio representation', 'full'], ['Global sequence', 'text-only']]) {
      const control = [...dialog.querySelectorAll('label')].find(node => node.firstChild.textContent.trim() === label);
      setControlValue(control.querySelector('select'), value);
    }
    [...dialog.querySelectorAll('button')].find(node => node.textContent.trim() === 'Close').click();
    return true;
  })()`);
  await evaluate(`(() => {
    const audio = fixtureBook().audio;
    const prepare = audio.prepareFullUnit;
    window.f3UnitGate = null;
    audio.prepareFullUnit = async request => {
      const gate = window.f3UnitGate = { request };
      await new Promise(resolve => { gate.release = resolve; });
      const result = await prepare(request);
      gate.result = result.status;
      return result;
    };
    return true;
  })()`);
  const startUnit = () => evaluate(`f3Reader('onPlayUnit')(${q(books.unit)}); true`);
  await startUnit();
  await wait("Boolean(f3UnitGate?.release)", 'Unit preparation held');
  await browse(books.b);
  assert.equal(await evaluate('f3UnitGate.request.signal.aborted'), false);
  assert.equal(await evaluate('f3UnitGate.request.isCurrent()'), true);
  await evaluate('f3UnitGate.release(); true');
  const local = await playing(books.a);
  assert.equal(local.source, 'unit-composition');
  await idle();

  await browse(books.a);
  await evaluate('window.f3UnitGate = null; true');
  await startUnit();
  await wait("Boolean(f3UnitGate?.release)", 'next Unit preparation held');
  await browse(books.b);
  await playEn();
  const newer = await playing(books.b);
  assert.equal(await evaluate('f3UnitGate.request.signal.aborted'), true);
  await evaluate('f3UnitGate.release(); true');
  await wait("f3UnitGate.result === 'discarded'", 'late Unit preparation discarded');
  assert.equal((await playing(books.b)).sessionId, newer.sessionId);
  await evaluate('fixtureBook().session.dispose(); true');
  await idle();
  console.log('PASS F3-A2 in-flight Full Unit survives browse, replacement discards pending work, and disposal stops the owner');
}
