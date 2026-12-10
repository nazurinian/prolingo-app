import assert from 'node:assert/strict';

export async function checkPlaybackSystemAlignment({ evaluate, wait, call, legacy }) {
  const click = async selector => {
    const query = `document.querySelector(${JSON.stringify(selector)})`;
    await wait(`Boolean(${query} && !${query}.disabled)`, selector);
    await evaluate(`${query}.click(); true`);
  };
  const quick = '[data-book-qa-quick-audio-trigger="desktop"]';
  const quickPanel = '[data-book-qa-quick-audio-popover]';
  const quickScope = `${quickPanel} [data-d1-quick-system]`;
  const closeQuick = `${quickPanel} button[aria-label="Close Quick Audio"]`;
  if (legacy) {
    assert.ok(await evaluate("Boolean(document.querySelector('[aria-label=\"Book workspace tools\"] [data-book-qa-open-studio=library]'))"));
    assert.match(await evaluate("document.querySelector('[data-book-audio-authority-badge]').textContent"), /(?:Local First|Custom Local|TTS Only)/iu);
  }
  if (!await evaluate(`Boolean(document.querySelector('${quick}'))`)) await click('[aria-label="Collapse sidebar"]');
  if (legacy) {
    await click(quick);
    await wait(`Boolean(document.querySelector('${quickPanel} [data-book-qa-quick-package-switcher]'))`, 'legacy package controls');
    assert.equal(await evaluate(`Boolean(document.querySelector('${quickScope}'))`), false);
    assert.equal(await evaluate('Boolean(fixtureBook().presetAudio)'), false);
    console.log('PASS D10 legacy Quick Audio retains source and package controls');
    return;
  }

  const seed = await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const card = doc.blocks.find(block => block.blockType === 'paragraph' && block.segments.filter(s => s.text?.trim() && s.meaning?.trim()).length >= 2);
    const [first, second] = card.segments.filter(s => s.text?.trim() && s.meaning?.trim());
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const body = (channel, segment, full = false) => getBookBodyGenerationRequests(doc, card, channel, { segment, full,
      options: { generationRender: { engine: 'edge', voiceId: channel === 'text' ? 'en-GB-SoniaNeural' : 'id-ID-GadisNeural', rate: 0, pitch: 0 } } })[0];
    const split = body('text', first);
    const full = body('meaning', null, true);
    const blob = new Blob(Array(30).fill(fixtureToneBytes), { type: 'audio/mpeg' });
    await b.audio.submit([{ ...split, blob }, { ...full, blob }]);
    const profile = getBookRecordedProfileFromDescriptor(split.descriptor);
    const fullProfile = getBookRecordedProfileFromDescriptor(full.descriptor);
    const put = (system, arrangement, target, value) => b.ordinaryPlayback.dispatch(doc.uid, {
      type: 'set-entry', system, arrangement, target, expected: null, value
    });
    await put('browser', 'single', { scope: 'all', channel: 'text' }, { voice: fixtureInventory[0] });
    await put('browser', 'single', { scope: 'all', channel: 'meaning' }, { voice: fixtureInventory[1], rate: 0.85 });
    await put('browser', 'combination', { scope: 'narrator', channel: 'text', representation: 'split' }, { voice: fixtureInventory[0] });
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-fallback', system: 'local', arrangement: 'single', expected: false, value: true });
    await put('local', 'single', { scope: 'all', channel: 'text', representation: 'split' }, profile);
    await put('local', 'single', { scope: 'all', channel: 'meaning', representation: 'full' }, fullProfile);
    const legacyId = crypto.randomUUID();
    const legacy = await b.session.dispatch({ type: 'document.update', payload: { id: doc.id, audioPackage: {
      action: 'create', workspaceUid: doc.uid, packageId: legacyId, recipe: { name: 'D1 Historical', policy: 'skip', heading: {},
        narrator: { text: { split: { profile } } }, speakers: [], exceptions: [] } }
    } }, { expectedRevision: b.session.getState().revision });
    if (!legacy.ok) throw new Error(legacy.error.message);
    const livePrimary = { source: 'live', live: { identity: fixtureInventory[0], rate: 1.12 } };
    const save = async recipe => {
      const draft = b.presetDrafts.open(doc.uid);
      return b.presetDrafts.publish(b.presetDrafts.replace(draft, { ...draft.recipe, ...recipe }), 'first-save');
    };
    const live = await save({ name: 'D1 Live', arrangement: 'single', narrator: { text: { split: livePrimary } } });
    const mixed = await save({ name: 'D1 Mixed', narrator: { text: { split: { source: 'recorded', profile } },
      meaning: { split: { source: 'live', live: { identity: fixtureInventory[1], rate: 1.15 } } } } });
    const empty = await save({ name: 'D1 Empty' });
    b.presetDrafts.open(doc.uid);
    window.d1 = { uid: doc.uid, card: card.id, first: first.id, second: second.id, split, full, live, mixed };
    window.d1Playing = [];
    const native = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      if (this.src && !this.muted) d1Playing.push(this);
      return native.call(this);
    };
    return { uid: doc.uid, legacy: legacyId, live: live.packageId, mixed: mixed.packageId, empty: empty.packageId };
  })()`);
  const read = 'fixtureBook().ordinaryPlayback.get(d1.uid).value';
  const system = 'fixtureBook().presetAudio.read(d1.uid).system';
  const speed = value => `${quickPanel} [data-d1-speed-system="${value}"]`;
  const set = (selector, value) => evaluate(`setControlValue(document.querySelector(${JSON.stringify(selector)}), ${JSON.stringify(value)}); true`);
  const phase = "fixtureProps('[data-global-player]', 'readPlayer')().transport.phase";
  const stop = async () => {
    if (await evaluate(`${phase} !== 'idle'`)) await click('[data-global-player] [aria-label="Stop playback"]');
    await wait(`${phase} === 'idle'`, 'playback stopped');
  };
  const start = (segment, channel) => evaluate(`fixtureSpeech.length = 0; d1Playing.length = 0; fixtureSpeechDuration = 15000;
    fixtureProps('[data-text-structured-player]', 'onPlaySegmentChannel')(d1.${segment}, '${channel}'); true`);
  const hear = (rate, label) => wait(`fixtureSpeech.some(row => row.rate === ${rate})`, label);
  const recorded = async (rate, label) => {
    try { await wait(`d1Playing.some(media => !media.paused && media.playbackRate === ${rate})`, label, 8000); }
    catch (error) {
      const evidence = await evaluate(`({ rates: d1Playing.map(media => [media.playbackRate, media.currentTime, media.paused]),
        player: fixtureProps('[data-global-player]', 'readPlayer')()?.nowPlaying, speech: fixtureSpeech, prefs: ${read}.rates })`);
      throw new Error(`${error.message}\n${JSON.stringify(evidence)}`, { cause: error });
    }
  };

  await click(quick);
  await wait(`document.querySelector('${quickScope}')?.dataset.d1QuickSystem === 'browser'`, 'fresh Browser TTS without migration');
  assert.equal(await evaluate(`Boolean(document.querySelector('${quickPanel} [data-book-qa-quick-package-switcher]'))`), false);
  await click(`${quickPanel} [data-d1-quick-choose="browser"]`);
  await wait(`${system} === 'browser'`, 'Quick selects Browser');
  await click(`${speed('browser')} input[type="checkbox"]`);
  await wait(`${read}.ordinary.browser.speed?.linked === false`, 'Browser defaults unlinked');
  await set(`${speed('browser')} [data-d1-speed-value="text"]`, 1.35);
  await wait(`${read}.ordinary.browser.speed.text === 1.35`, 'Quick commits EN default');
  await click(`${speed('browser')} [data-d1-speed-channel="meaning"]`);
  await set(`${speed('browser')} [data-d1-speed-value="meaning"]`, 1.6);
  await wait(`${read}.ordinary.browser.speed.meaning === 1.6`, 'Quick commits independent ID default');
  await evaluate(`(() => {
    const key = 'prolingo-book-package-playback-v2:' + JSON.stringify([fixtureBook().dbName, d1.uid]);
    const realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function(address, value) {
      if (address === key) throw new Error('Fixture write failure');
      return realSet.call(this, address, value);
    };
    window.d1RestoreStorage = () => { Storage.prototype.setItem = realSet; };
    return true;
  })()`);
  await set(`${speed('browser')} [data-d1-speed-value="meaning"]`, 1.9);
  await wait(`Boolean(document.querySelector('${speed('browser')} [role=alert]'))`, 'failed protected write is visible');
  await wait(`document.querySelector('${speed('browser')} [data-d1-speed-value="meaning"]').value === '1.6'`, 'failed write restores saved slider');
  await evaluate('d1RestoreStorage(); true');

  await evaluate("window.d1Sibling = open(location.href, 'prolingo-f6-d1'); true");
  try {
    const optIn = `d1Sibling.document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]')`;
    const loadOther = "Array.from(d1Sibling.document.querySelectorAll('button')).find(button => button.textContent.includes('Load / Connect existing') && !button.disabled)";
    await wait(`Boolean(d1Sibling && ${optIn})`, 'second tab opt-in');
    await evaluate(`if (!${optIn}.checked) ${optIn}.click(); true`);
    await wait(`Boolean(${loadOther})`, 'second tab can reconnect');
    await evaluate(`(${loadOther}).click(); true`);
    await wait("Boolean(d1Sibling.document.querySelector('[data-book-qa-indicator]'))", 'second tab connected');
    await evaluate(`d1Sibling.fixtureProps = d1Sibling.Function('return (' + fixtureProps.toString() + ')')(); true`);
    const siblingService = "d1Sibling.fixtureProps('[data-book-qa-indicator]', 'bookQaConnection').ordinaryPlayback";
    assert.equal(await evaluate(`${siblingService}.get(d1.uid).value.ordinary.browser.speed.meaning`), 1.6);
    await set(`${speed('browser')} [data-d1-speed-value="meaning"]`, 1.55);
    await wait(`${siblingService}.get(d1.uid).value.ordinary.browser.speed.meaning === 1.55`, 'real storage event in second tab');
    const rejected = await evaluate(`${siblingService}.dispatch(d1.uid, { type: 'set-browser-speed',
      expected: { text: 1.35, meaning: 1.6, linked: false }, value: { text: 1.5, meaning: 1.6, linked: false } }).then(() => 'unexpected', e => e.code)`);
    assert.equal(rejected, 'STALE_BOOK_ORDINARY_AUDIO');
  } finally {
    await evaluate('d1Sibling.close(); true');
  }
  await click(closeQuick);
  await start('first', 'text');
  await hear(1.35, 'ordinary Single inherits durable EN rate');
  await stop();
  await start('first', 'meaning');
  await hear(0.85, 'explicit ID voice rate wins');
  await stop();
  await evaluate(`fixtureBook().ordinaryPlayback.dispatch(d1.uid, { type: 'select-arrangement', system: 'browser', arrangement: 'combination', expected: 'single' })`);
  await start('first', 'text');
  await hear(1.35, 'ordinary Combination inherits durable rate');
  await stop();

  await click('[data-book-qa-collapsed-studio-trigger="desktop"]');
  await wait(`document.querySelector('[data-b7-expand-system="browser"]')?.getAttribute('aria-expanded') === 'true'`, 'active Browser is expanded');
  assert.equal(await evaluate('document.querySelector(\'[data-b7-player-area] [data-d1-speed-system="browser"] input[type=range]\').value'), '1.35');
  await click('[data-b7-activate-system="local"]');
  await wait(`${system} === 'local'`, 'Player Settings selects Local');
  await wait(`document.querySelector('[data-b7-expand-system="local"]')?.getAttribute('aria-expanded') === 'true'`, 'active Local is expanded');
  const playerLocal = '[data-b7-player-area] [data-d1-speed-system="local"]';
  await set(`${playerLocal} [data-d1-speed-value="text"]`, 1.4);
  await wait(`${read}.rates.some(row => row.channel === 'text' && row.rate === 1.4)`, 'Player Settings writes EN listening rate');
  await click(`${playerLocal} [data-d1-speed-channel="meaning"]`);
  await set(`${playerLocal} [data-d1-speed-value="meaning"]`, 1.65);
  await wait(`${read}.rates.some(row => row.channel === 'meaning' && row.rate === 1.65)`, 'Player Settings writes independent ID listening rate');
  await click('[data-book-qa-studio-close]');
  await start('first', 'text');
  await recorded(1.4, 'native ordinary Local Split EN');
  const setRecorded = value => evaluate(`fixtureBook().packages.updatePlayback(d1.uid, current => ({
    rates: current.rates.map(row => row.channel === 'text' && row.scope === 'global' ? { ...row, rate: ${value} } : row)
  }))`);
  await setRecorded(1.45);
  assert.equal(await evaluate('d1Playing.some(media => !media.paused && media.playbackRate === 1.4)'), true,
    'changing listening speed preserves the captured recording owner and rate');
  await stop();
  await start('first', 'text');
  await recorded(1.45, 'next ordinary Local Split picks up updated rate');
  await stop();
  await setRecorded(1.4);
  await start('second', 'text');
  await hear(1.35, 'ordinary Local fallback inherits Browser rate');
  await stop();
  await evaluate(`fixtureProps('[data-text-structured-player]', 'onPlaybackRepresentationModeChange')('full'); true`);
  await wait(`fixtureProps('[data-text-structured-player]', 'playbackRepresentationMode') === 'full'`, 'Reader Full selected');
  await evaluate(`d1Playing.length = 0; fixtureProps('[data-text-structured-player]', 'onPlayCard')(d1.card, { playbackChannelMode: 'meaning-only' }); true`);
  await recorded(1.65, 'native ordinary Local Full ID');
  await stop();
  await evaluate(`fixtureBook().packages.updatePlayback(d1.uid, current => ({ rates: [...current.rates,
    { scope: 'card', cardId: d1.full.target.cardId, cardUid: d1.full.target.cardUid, channel: 'meaning', rate: 1.25 }] }))`);
  await evaluate(`d1Playing.length = 0; fixtureProps('[data-text-structured-player]', 'onPlayCard')(d1.card, { playbackChannelMode: 'meaning-only' }); true`);
  await recorded(1.25, 'scoped recorded override wins on native Full playback');
  await stop();
  await evaluate(`fixtureBook().packages.updatePlayback(d1.uid, current => ({ rates: current.rates.filter(row => row.scope !== 'card') }))`);
  await evaluate(`fixtureProps('[data-text-structured-player]', 'onPlaybackRepresentationModeChange')('split'); true`);

  await click(quick);
  assert.equal(await evaluate(`document.querySelector('${speed('local')} input[type=range]').value`), '1.4');
  await click(`${quickPanel} [data-d1-quick-choose="preset"]`);
  const picker = `${quickPanel} [aria-label="Quick Audio Preset"]`;
  assert.equal(await evaluate(`document.querySelector('${picker}').value`), '');
  assert.equal(await evaluate(`Array.from(document.querySelector('${picker}').options).some(option => option.value === ${JSON.stringify(seed.empty)})`), false);
  await set(picker, seed.legacy);
  const review = `${quickPanel} [data-d1-preset-review]`;
  await wait(`Boolean(document.querySelector('${review}'))`, 'V1 revision-pinned review');
  assert.equal(await evaluate(system), 'local');
  await evaluate(`Array.from(document.querySelectorAll('${review} button')).find(item => item.textContent === 'Cancel').click(); true`);
  assert.equal(await evaluate(system), 'local');
  const activate = async packageId => {
    if (!await evaluate(`Boolean(document.querySelector('${picker}'))`)) await click(`${quickPanel} [data-d1-quick-choose="preset"]`);
    await set(picker, packageId);
    await wait(`document.querySelector('${review} button:last-child')?.disabled === false`, 'playable reviewed preset');
    await click(`${review} button:last-child`);
    await wait(`${system} === 'preset' && ${read}.packageId === ${JSON.stringify(packageId)}`, 'explicit preset activation');
  };
  await activate(seed.legacy);
  await click(closeQuick);
  await start('first', 'text');
  await recorded(1.4, 'V1 preset uses same recorded listening rate');
  await stop();
  await click(quick);
  await activate(seed.mixed);
  assert.equal(await evaluate(`Boolean(document.querySelector('${speed('preset')} input[type=range]'))`), true);
  await click(closeQuick);
  await start('first', 'text');
  await recorded(1.4, 'V2 Mixed recorded path uses shared rate');
  await stop();
  await start('first', 'meaning');
  await hear(1.15, 'V2 Mixed live path keeps authored rate');
  await stop();
  await click(quick);
  await activate(seed.live);
  assert.equal(await evaluate(`Boolean(document.querySelector('${speed('preset')} input[type=range]'))`), false);
  await click(closeQuick);
  await start('first', 'text');
  await hear(1.12, 'V2 Live-only retains authored rate');
  await stop();
  assert.equal(await evaluate(`fixtureBook().audio.readRuntime(d1.split, { withUrl: false }).then(value => value.status)`), 'ready');
  assert.equal(await evaluate(`fixtureBook().audio.readRuntime(d1.full, { withUrl: false }).then(value => value.status)`), 'ready');
  assert.equal(await evaluate('fixtureSynthesisCalls'), 0);
  await call('Page.reload');
  const optIn = "document.querySelector('input[aria-label=\"Opt in to isolated Book QA storage\"]')";
  await wait(`Boolean(${optIn})`, 'refresh opt-in');
  await evaluate(`if (!${optIn}.checked) ${optIn}.click(); true`);
  const loadAfterRefresh = "Array.from(document.querySelectorAll('button')).find(button => button.textContent.includes('Load / Connect existing') && !button.disabled)";
  await wait(`Boolean(${loadAfterRefresh})`, 'refresh can reconnect');
  await evaluate(`(${loadAfterRefresh}).click(); true`);
  await wait('Boolean(fixtureBook()?.ordinaryPlayback)', 'reconnected after refresh');
  const reloaded = await evaluate(`fixtureBook().ordinaryPlayback.get(${JSON.stringify(seed.uid)}).value`);
  assert.deepEqual(reloaded.ordinary.browser.speed, { text: 1.35, meaning: 1.55, linked: false });
  assert.equal(reloaded.packageId, seed.live);
  assert.deepEqual(reloaded.rates.map(row => row.rate).sort(), [1.4, 1.65]);
  console.log('PASS D10/D11 Quick and Player CAS, V1/V2 reviews, stored EN/ID rates, actual live and recorded playback, authored fallback and speed isolation');
}
