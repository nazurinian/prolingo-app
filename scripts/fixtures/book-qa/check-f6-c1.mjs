import assert from 'node:assert/strict';

export async function checkBookOrdinaryPlayback({ evaluate, wait, call }) {
  const inspect = '[data-text-structured-player]';
  const click = async selector => {
    const target = JSON.stringify(selector);
    await wait(`Boolean(document.querySelector(${target}) && !document.querySelector(${target}).disabled)`, selector);
    await evaluate(`document.querySelector(${target}).click(); true`);
  };
  await evaluate(`window.c1Book = fixtureProps('${inspect}', 'documentTree');
    window.c1Uid = c1Book.uid;
    window.c1StorageKey = 'prolingo-book-package-playback-v1:' + JSON.stringify([fixtureBook().dbName, c1Uid]);
    window.c1Read = () => fixtureBook().ordinaryPlayback.get(c1Uid).value.ordinary;
    window.c1Write = command => fixtureBook().ordinaryPlayback.dispatch(c1Uid, command);
    window.c1Entry = (system, arrangement, channel, value, extra = {}, expected = null) => ({
      type: 'set-entry', system, arrangement, target: { scope: 'all', channel, ...extra }, expected, value
    });
    window.c1Voice = index => ({ voice: fixtureInventory[index], rate: index ? 0.9 : 1.15 });
    true`);
  assert.equal(await evaluate('c1Read()'), undefined, 'untouched library has legacy authority');
  await evaluate("window.c1Sibling = open(location.href, 'prolingo-f6-c1'); true");
  try {
    await wait(`Boolean(c1Sibling?.document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]'))`, 'C1 second tab opt-in');
    await evaluate(`c1Sibling.document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]').click(); true`);
    const load = `[...c1Sibling.document.querySelectorAll('button')].find(b => b.textContent.includes('Load / Connect existing') && !b.disabled)`;
    await wait(`Boolean(${load})`, 'C1 second tab can connect');
    await evaluate(`(${load}).click(); true`);
    await wait("Boolean(c1Sibling.document.querySelector('[data-book-qa-indicator]'))", 'second tab connected');
    await evaluate(`c1Sibling.fixtureProps = c1Sibling.Function('return (' + fixtureProps.toString() + ')')();
      c1Sibling.fixtureBook = c1Sibling.Function("return fixtureProps('[data-book-qa-indicator]', 'bookQaConnection')"); true`);
    const queued = await evaluate(`(async () => {
      c1Sibling.fixtureBook().ordinaryPlayback.get(c1Uid);
      let release;
      let acquired;
      const holding = new Promise(resolve => { acquired = resolve; });
      const blocker = navigator.locks.request(c1StorageKey, async () => {
        await new Promise(resolve => { release = resolve; acquired(); });
      });
      await holding;
      const first = c1Write(c1Entry('browser', 'single', 'text', c1Voice(0)));
      const second = c1Sibling.fixtureBook().ordinaryPlayback.dispatch(c1Uid, c1Entry('browser', 'combination', 'meaning', c1Voice(1)));
      const packageField = fixtureBook().packages.updatePlayback(c1Uid, current => ({
        rates: [...current.rates, { scope: 'global', channel: 'text', rate: 1.3 }]
      }));
      let pending = 0;
      for (let attempt = 0; attempt < 60; attempt++) {
        pending = (await navigator.locks.query()).pending.filter(lock => lock.name === c1StorageKey).length;
        if (pending === 3) break;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      release();
      await Promise.all([blocker, first, second, packageField]);
      const conflict = await c1Sibling.fixtureBook().ordinaryPlayback.dispatch(c1Uid,
        c1Entry('browser', 'single', 'text', { ...c1Voice(0), rate: 1.2 })).catch(error => error.code);
      const protectedKey = c1StorageKey.replace('-v1:', '-v2:');
      return { pending, conflict, saved: JSON.parse(localStorage.getItem(protectedKey)).preferences };
    })()`);
    assert.equal(queued.pending, 3);
    assert.equal(queued.conflict, 'STALE_BOOK_ORDINARY_AUDIO');
    assert.equal(queued.saved.ordinary.browser.single.entries[0].value.rate, 1.15);
    assert.equal(queued.saved.ordinary.browser.combination.entries[0].value.rate, 0.9);
    assert.equal(queued.saved.rates[0].rate, 1.3);
    await wait('c1Sibling.fixtureBook().ordinaryPlayback.get(c1Uid).value.ordinary.browser.single.entries.length === 1', 'storage event');
  } finally {
    await evaluate('c1Sibling.close(); true');
  }

  const settings = await evaluate(`(async () => {
    const b = fixtureBook();
    const { getBookBodyGenerationRequests, getBookSplitPlaybackRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { readBookOrdinaryRuntime, resolveBookOrdinaryLive } = await import('/src/domain/text/bookQaOrdinaryPlaybackDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const { summarizeActiveWorkspaceSplitCoverage } = await import('/src/components/text/book/bookQaAudioUiUtils.js');
    const { buildTextStructuredRuntimeAudioKey } = await import('/src/domain/text/textStructuredAudioRuntimeDomain.js');
    const card = c1Book.blocks.find(value => value.blockType === 'paragraph');
    const [sentence, alternateSentence, missingSentence, badSentence] = card.segments;
    const generate = (segment, voiceId) => getBookBodyGenerationRequests(c1Book, card, 'text',
      { segment, options: { preferences: {}, ...(voiceId ? { generationRender: { engine: 'edge', voiceId, rate: 0, pitch: 0 } } : {}) } })[0];
    const expected = generate(sentence);
    const alternate = generate(alternateSentence, 'en-GB-RyanNeural');
    const audioBytes = new Blob(Array(35).fill(fixtureToneBytes), { type: 'audio/mpeg' });
    await b.audio.submit([{ ...expected, blob: audioBytes }, { ...alternate, blob: audioBytes }]);
    const packages = JSON.stringify(b.packages.list(c1Uid));
    await c1Write(c1Entry('browser', 'combination', 'text', { ...c1Voice(0), rate: 1.25 }));
    await c1Write({ type: 'select-arrangement', system: 'browser', arrangement: 'combination', expected: 'single' });
    const split = { representation: 'split' };
    await c1Write(c1Entry('local', 'single', 'text', getBookRecordedProfileFromDescriptor(expected.descriptor), split));
    await c1Write(c1Entry('local', 'combination', 'text', getBookRecordedProfileFromDescriptor(alternate.descriptor), split));
    await c1Write({ type: 'set-fallback', system: 'local', arrangement: 'single', expected: false, value: true });
    await c1Write({ type: 'select-system', expected: { system: null, packageId: null, source: 'local' }, value: 'local' });
    const runtime = readBookOrdinaryRuntime(c1Read());
    const request = getBookSplitPlaybackRequests(c1Book, card, sentence, 'text', { ordinaryPlayback: runtime })[0];
    const localFallback = resolveBookOrdinaryLive(runtime, c1Book, card, missingSentence, 'text', 'split', fixtureInventory, true);
    const unavailable = resolveBookOrdinaryLive(runtime, c1Book, card, missingSentence, 'text', 'split', fixtureInventory.slice(1), true);
    const resolveHeading = () => resolveBookOrdinaryLive(readBookOrdinaryRuntime(c1Read()),
      c1Book, null, null, 'text', 'heading', fixtureInventory, true).status;
    const blankBefore = resolveHeading();
    await c1Write({ type: 'set-unassigned', system: 'local', arrangement: 'single', expected: false, value: true });
    const blankAfter = resolveHeading();
    const coverage = summarizeActiveWorkspaceSplitCoverage({ blocks: [{ ...card, segments: [sentence, alternateSentence, missingSentence, badSentence]
      .map(value => ({ ...value, meaning: '' })) }] }, Object.fromEntries(
      [[sentence, 'ready'], [alternateSentence, 'other-profile'], [missingSentence, 'missing'], [badSentence, 'corrupt']]
        .map(([segment, status]) => [buildTextStructuredRuntimeAudioKey(segment.id, 'text'), { status }])));
    return { digest: (await b.audio.readRuntime(request)).binary.digest, sameRequest: expected.fingerprint === request.fingerprint,
      sameGeneration: expected.fingerprint === generate(sentence).fingerprint,
      samePackages: packages === JSON.stringify(b.packages.list(c1Uid)), localFallback: localFallback.rate, unavailable: unavailable.status,
      blankBefore, blankAfter, coverage, selected: c1Read().browser.selected,
      localArrangements: Object.values(c1Read().local).filter(value => value.entries).map(value => value.entries.length) };
  })()`);
  assert(settings.digest);
  assert.equal(settings.sameRequest, true);
  assert.equal(settings.sameGeneration, true);
  assert.equal(settings.samePackages, true);
  assert.equal(settings.localFallback, 1.15, 'Local Single uses ordinary Single even while Combination is selected for live');
  assert.equal(settings.unavailable, 'unavailable');
  assert.deepEqual([settings.blankBefore, settings.blankAfter], ['unassigned', 'available']);
  assert.equal(settings.selected, 'combination');
  assert.deepEqual(settings.localArrangements, [1, 1]);
  assert.deepEqual(settings.coverage, { total: 4, ready: 1, verifying: 0, missing: 1, otherProfile: 1, attention: 1, unverified: 0, hasEntries: true });

  await call('Page.reload');
  await wait("Boolean(document.querySelector('input[aria-label=\"Opt in to isolated Book QA storage\"]'))", 'reload opt-in');
  await evaluate("document.querySelector('input[aria-label=\"Opt in to isolated Book QA storage\"]').click(); true");
  const load = "[...document.querySelectorAll('button')].find(b => b.textContent.includes('Load / Connect existing') && !b.disabled)";
  await wait(`Boolean(${load})`, 'can reconnect after refresh');
  await evaluate(`(${load}).click(); true`);
  await wait('fixtureBook()?.ordinaryPlayback', 'reconnected after refresh');
  const afterRefresh = await evaluate(`(() => {
    const book = fixtureProps('${inspect}', 'documentTree');
    window.c1Uid = book.uid;
    return fixtureBook().ordinaryPlayback.get(book.uid).value.ordinary;
  })()`);
  assert.equal(afterRefresh.system, 'local');
  assert.equal(afterRefresh.browser.selected, 'combination');
  assert.equal(afterRefresh.browser.single.entries[0].value.rate, 1.15);
  assert.equal(afterRefresh.browser.combination.entries.length, 2);
  assert.equal(afterRefresh.local.single.entries.length, 1);
  assert.equal(afterRefresh.local.combination.entries.length, 1);

  await click('[data-book-qa-open-studio="library"]');
  await click('[data-book-qa-lib-subview-btn="recordings"]');
  await wait("document.querySelector('[data-book-qa-lib-stat=\"split-other-profile\"]')?.textContent.includes('1 more')",
    'alternate recording shown outside repair bucket', 7000);
  assert.equal(await evaluate("document.querySelector('[data-book-qa-lib-stat=\"split-attention\"]').textContent"), '0');
  await click('[data-book-qa-studio-tab="workspace"]');
  await click('[data-book-qa-ws-generate-default]');
  assert.match(await evaluate("document.querySelector('[data-book-qa-generate-origin-badge]').textContent"), /Explicit recording settings/u);
  await click('[data-book-qa-generate-close]');
  await click('[data-book-qa-studio-close]');

  // Attempt an owned playback through the normal Reader UI and observe actual source evidence.
  await click('[data-text-main-reader-option="shared"]');
  await click('[data-book-reader-main-toolbar] [data-shared-reading-language-option="en-id"]');
  await click('[data-shared-full-presentation-option="clear"]');
  await click('[data-shared-workspace-play-channel="text"]');
  await wait(`(() => {
    const state = fixtureProps('[data-global-player]', 'readPlayer')?.().nowPlaying;
    return state?.source === 'generated' && state.voice?.includes('Sonia');
  })()`, 'ordinary exact local recording entered the transport', 8000);
  await wait('fixtureSpeech.some(item => item.voice === fixtureInventory[0].voiceURI && item.rate === 1.15)', 'ordinary Single fallback actually speaks');
  console.log('PASS F6-C1 cross-tab lock and conflict, preserved generation and recipes, exact local identity, scoped fallback, verified coverage classes, browser refresh and Reader playback');
}
