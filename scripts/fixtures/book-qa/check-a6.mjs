import assert from 'node:assert/strict';

// Browser hooks keep HTMLAudioElement real and emulate OS actions and native speech callbacks.
export function installA6Hooks() {
  const actions = {};
  Object.defineProperty(navigator, 'mediaSession', { value: {
    actions, metadata: null, playbackState: 'none', position: null,
    setActionHandler(name, handler) { actions[name] = handler; },
    setPositionState(value) { this.position = Object.keys(value).length ? { ...value } : null; }
  }});
  window.fixtureAudios = [];
  window.fixtureLastEnded = 0;
  const nativeAudio = window.Audio;
  window.Audio = function (src) {
    const audio = new nativeAudio(src);
    fixtureAudios.push(audio);
    audio.addEventListener('ended', () => { if (!audio.loop) window.fixtureLastEnded = performance.now(); });
    const play = audio.play.bind(audio);
    audio.play = () => {
      if (audio.loop && window.fixtureRejectAnchor) {
        window.fixtureAnchorFailures = (window.fixtureAnchorFailures ?? 0) + 1;
        return Promise.reject(new DOMException('fixture anchor start rejected', 'NotAllowedError'));
      }
      if (!audio.loop && window.fixtureRejectRecording) {
        window.fixtureRejectRecording = false;
        return Promise.reject(new DOMException('fixture media start rejected', 'NotAllowedError'));
      }
      return play();
    };
    return audio;
  };

  const originalSynth = window.speechSynthesis;
  const speech = window.fixtureA6Speech = { utterances: [], cancel: 0, pause: 0, resume: 0, active: null };
  const synth = {
    ...originalSynth,
    speak(utterance) {
      if (speech.active) throw Error('Fixture detected overlapping utterances');
      speech.active = utterance;
      speech.utterances.push({ utterance, at: performance.now(), text: utterance.text, voice: utterance.voice?.voiceURI });
      this.speaking = true;
      utterance.onstart?.();
    },
    cancel() {
      const utterance = speech.active;
      speech.cancel += 1;
      speech.active = null;
      this.speaking = false;
      this.paused = false;
      utterance?.onerror?.({ type: 'error', error: 'interrupted' });
    },
    pause() { speech.pause += 1; this.paused = true; },
    resume() { speech.resume += 1; this.paused = false; }
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  window.fixtureFinishA6Speech = () => {
    const utterance = speech.active;
    if (!utterance) throw Error('Fixture has no utterance to finish');
    speech.active = null;
    synth.speaking = false;
    utterance.onend?.();
  };
}

export async function checkA6({ evaluate, wait, call }) {
  const q = JSON.stringify;
  const player = '[data-global-player]';
  const reader = '[data-text-structured-player]';
  const toolbar = '[data-book-reader-main-toolbar]';
  const dialog = '[role="dialog"][aria-label="Book Player Settings"]';
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector, 4000);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const action = name => evaluate(`(() => {
    const run = navigator.mediaSession.actions[${q(name)}];
    if (typeof run !== 'function') throw Error('Missing MediaSession action ' + ${q(name)});
    run();
    return true;
  })()`);
  const read = (filter, name) => wait(`(() => {
    const p = a6Player().nowPlaying;
    return (${filter}) && p;
  })()`, name, 6000);
  const phase = value => wait(`a6Player().transport.phase === ${q(value)}`, 'transport ' + value, 5000);
  const state = () => evaluate(`(() => {
    const media = navigator.mediaSession, anchor = a6Anchor();
    return { metadata: media.metadata && { title: media.metadata.title, artist: media.metadata.artist, album: media.metadata.album },
      playback: media.playbackState, position: media.position, seek: Boolean(media.actions.seekto),
      anchorPaused: anchor.paused, anchorTime: anchor.currentTime, speech: fixtureA6Speech.utterances.length,
      cancel: fixtureA6Speech.cancel, pause: fixtureA6Speech.pause, resume: fixtureA6Speech.resume };
  })()`);
  const modern = await evaluate(`(() => {
    window.a6Player = () => fixtureProps(${q(player)}, 'readPlayer')();
    window.a6Tree = () => fixtureProps(${q(reader)}, 'documentTree');
    window.a6Anchor = () => fixtureAudios.findLast(audio => audio.loop);
    return Boolean(a6Anchor());
  })()`);
  assert(modern);
  await click('[data-text-main-reader-option="shared"]');
  await click(`${toolbar} [data-shared-reading-language-option="en-id"]`);
  await click('[data-book-open-player-settings]');
  await wait(`Boolean(document.querySelector(${q(dialog)}))`, 'Book Player Settings');
  await evaluate(`(() => {
    const root = document.querySelector(${q(dialog)});
    for (const [name, value] of [['Global sequence', 'text-meaning'], ['Channel Delay', '1000']]) {
      const label = [...root.querySelectorAll('label')].find(node => node.firstChild.textContent.trim() === name);
      setControlValue(label.querySelector('select'), value);
    }
    [...root.querySelectorAll('button')].find(node => node.textContent.trim() === 'Close').click();
    return true;
  })()`);
  const targets = await evaluate(`(async () => {
    const connection = fixtureBook(), workspace = a6Tree(), block = workspace.blocks[0];
    const [first, second, third] = block.units[0].segments;
    const { captureBookBodyPackageProfiles, getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0 };
    const options = { text: { preferences }, meaning: { preferences } };
    const approve = ({ channel, profile }) => ({ identity: fixtureInventory[channel === 'text' ? 0 : 1], method: 'confirmed', providerVoiceId: profile.voiceId });
    const recipe = { name: 'A6 mobile playback', policy: 'auto', ...captureBookBodyPackageProfiles(workspace, options, approve),
      heading: captureBookHeadingPackageProfiles(workspace, options, approve) };
    const packageId = crypto.randomUUID();
    const result = await connection.session.dispatch({ type: 'document.update', payload: {
      id: workspace.id, audioPackage: { workspaceUid: workspace.uid, action: 'create', packageId, recipe }
    } }, { expectedRevision: connection.session.getState().revision });
    if (!result.ok) throw Error(result.error.message);
    const [request] = getBookBodyGenerationRequests(workspace, block, 'text', { segment: first, options: options.text });
    await connection.audio.submit([{ ...request, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) }]);
    await connection.packages.updatePlayback(workspace.uid, { packageId });
    window.a6Inventory = fixtureInventory.slice();
    return { first: first.id, second: second.id, third: third.id, card: block.id, workspace: workspace.title };
  })()`);
  const text = (id, channel = 'text') => `[data-shared-card-segment="${id}"][data-shared-card-channel="${channel}"]`;
  await click('[data-book-interaction] label:nth-of-type(1) input'); // Tap to Play off
  await click(text(targets.first));
  await click('[data-book-selection-from]');
  const first = await read(`p.state === 'playing' && p.segment?.id === ${q(targets.first)} && p.source === 'generated'`, 'package exact recording');
  assert.equal(first.voice, 'en-GB-SoniaNeural');
  assert.equal(first.unit.ordinal, 1);
  await action('pause');
  await phase('paused');
  await wait('Boolean(navigator.mediaSession.position && a6Player().media?.paused && a6Anchor().paused)', 'paused owned seekable recording', 4000);
  const paused = await state();
  assert.match(paused.metadata.title, /P1.*Narrator.*SC1.*SG1/);
  assert(paused.metadata.artist.includes(targets.workspace) && paused.metadata.artist.includes(first.card.title) && paused.metadata.artist.endsWith('EN'));
  assert.match(paused.metadata.album, /Local Audio.*SoniaNeural/);
  assert.equal(paused.playback, 'paused');
  assert(paused.seek);
  assert.equal(await evaluate('a6Anchor().duration'), 30);
  await evaluate('(async () => { window.a6AnchorPcm = await (await fetch(a6Anchor().src)).arrayBuffer(); window.a6NativeTree = a6Tree(); return true; })()');
  assert(Math.abs(paused.position.duration - first.timeline.durationSeconds) < 0.01 && paused.position.duration < 30);
  await click(`${player} [aria-label="Expand player details"]`);
  await wait("Boolean(document.querySelector('[aria-label=\"Seek recording\"]'))", 'in-app owned recording seek');
  await evaluate(`(() => {
    window.a6Recording = a6Player().media;
    window.a6StaleSeek = navigator.mediaSession.actions.seekto;
    navigator.mediaSession.actions.seekto({ seekTime: a6Recording.duration * 0.25 });
    return true;
  })()`);
  await wait('Math.abs(a6Recording.currentTime - a6Recording.duration * 0.25) < 0.04', 'MediaSession seek moves actual audio');
  await evaluate(`(() => {
    const slider = document.querySelector('[aria-label="Seek recording"]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(slider, String(a6Recording.duration * 0.4));
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await wait('Math.abs(a6Recording.currentTime - a6Recording.duration * 0.4) < 0.04', 'in-app seek moves same recording');
  await action('play');
  await phase('playing');
  await evaluate("a6Recording.pause(); true");
  await phase('paused');
  assert((await state()).anchorPaused);
  await evaluate('window.fixtureRejectRecording = true; true');
  await action('play');
  await phase('paused');
  assert((await state()).anchorPaused);
  await action('play');
  await phase('playing');
  const waiting = await read("p.state === 'waiting' && p.waitingForAudio", 'wait between local and TTS');
  assert.equal(waiting.sessionId, first.sessionId);
  const gap = await state();
  assert.deepEqual(gap.metadata, paused.metadata);
  assert.equal(gap.position, null);
  assert.equal(gap.seek, false);
  assert.equal(gap.anchorPaused, false);
  assert.equal(await evaluate("Boolean(document.querySelector('[aria-label=\"Seek recording\"]'))"), false);
  assert(await evaluate(`(() => {
    const before = a6Recording.currentTime;
    a6StaleSeek({ seekTime: 0 });
    return a6Recording.currentTime === before;
  })()`));
  const tts = await read("p.state === 'playing' && p.channel === 'meaning' && p.source === 'tts'", 'package ID fallback');
  assert.equal(tts.sessionId, first.sessionId);
  assert.equal(tts.segment.id, targets.first);
  const spoken = await state();
  assert.match(spoken.metadata.album, /Browser TTS.*Gadis/);
  assert(spoken.metadata.artist.endsWith('ID'));
  assert.equal(spoken.position, null);
  const configuredGap = await evaluate('fixtureA6Speech.utterances.at(-1).at - fixtureLastEnded');
  assert(configuredGap >= 900 && configuredGap < 5000, 'measured gap ' + configuredGap);
  console.log('PASS A6 owned metadata, native pause interruption and failed resume, recording seek, stable wait, measured delay ' + Math.round(configuredGap) + ' ms');

  await click(`${player} [aria-label="Pause playback"]`);
  await phase('paused');
  const desktopPause = await state();
  assert.equal(desktopPause.pause, spoken.pause + 1);
  assert.equal(desktopPause.cancel, spoken.cancel);
  await click(`${player} [aria-label="Resume playback"]`);
  await phase('playing');
  assert.equal((await state()).speech, spoken.speech);
  await action('pause');
  await phase('paused');
  assert.equal((await state()).cancel, desktopPause.cancel + 1);
  assert.deepEqual((await state()).metadata, spoken.metadata);
  assert(await evaluate('fixtureA6Speech.active === null'));
  const replayWait = await evaluate(`(() => {
    const ms = navigator.mediaSession.actions;
    const previous = fixtureA6Speech.utterances.at(-1).utterance;
    ms.play();
    const beforeStart = a6Player().nowPlaying;
    ms.pause(); ms.play();
    previous.onend?.(); previous.onstart?.();
    return { state: beforeStart.state, channel: beforeStart.channel, voice: beforeStart.voice };
  })()`);
  assert.deepEqual(replayWait, { state: 'waiting', channel: 'meaning', voice: tts.voice });
  await wait(`fixtureA6Speech.utterances.length === ${spoken.speech + 1}`, 'one replay after rapid MediaSession action sequence', 4000);
  await evaluate('new Promise(resolve => setTimeout(resolve, 90))');
  assert.equal((await state()).speech, spoken.speech + 1);
  const replay = await read("p.state === 'playing' && p.channel === 'meaning'", 'same ID part after replay');
  assert.equal(replay.segment.id, targets.first);
  assert.equal(replay.sessionId, first.sessionId);
  assert(await evaluate(`(() => {
    const [before, after] = fixtureA6Speech.utterances.slice(-2);
    return before.text === after.text && before.voice === after.voice;
  })()`));
  console.log('PASS A6 desktop native pause and MediaSession cancel/replay without duplicate or stale speech');

  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await wait("document.querySelector('[data-global-player]').classList.contains('fixed') && document.documentElement.clientWidth === 390", 'mobile playback layout');
  const mobile = await state();
  await click(`${player} [aria-label="Pause playback"]`);
  await phase('paused');
  assert.equal((await state()).cancel, mobile.cancel + 1);
  assert((await state()).anchorPaused);
  await click(`${player} [aria-label="Resume playback"]`);
  await wait(`fixtureA6Speech.utterances.length === ${mobile.speech + 1}`, 'mobile UI replays exactly one utterance', 4000);
  const mobileReplay = await read("p.state === 'playing' && p.channel === 'meaning'", 'mobile replay preserves same part');
  assert.equal(mobileReplay.sessionId, first.sessionId);
  assert.equal(mobileReplay.segment.id, targets.first);
  await click(`${player} [aria-label="Pause playback"]`);
  await phase('paused');
  await evaluate("fixtureSetInventory(a6Inventory.slice(0, 1)); true");
  await click(`${player} [aria-label="Resume playback"]`);
  const valid = await read(`p.state === 'playing' && p.segment?.id === ${q(targets.second)} && p.channel === 'text'`, 'unavailable package voice rejected and next permitted EN starts');
  assert.equal(valid.sessionId, first.sessionId);
  assert.equal(await evaluate('fixtureA6Speech.utterances.at(-1).voice'), 'fixture:sonia');
  assert.equal((await state()).speech, mobile.speech + 2);
  await evaluate('fixtureSetInventory(a6Inventory); true');
  await click(`${player} [aria-label="Pause playback"]`);
  await phase('paused');
  await evaluate("window.a6OldPause = navigator.mediaSession.actions.pause; window.a6OldNext = navigator.mediaSession.actions.nexttrack; true");
  await action('nexttrack');
  await phase('paused');
  await action('play');
  const advanced = await read(`p.state === 'playing' && p.segment?.id === ${q(targets.third)} && p.channel === 'text'`, 'owned Next from paused starts next Sentence on Resume');
  assert.equal(advanced.sessionId, first.sessionId);
  await evaluate('a6OldPause(); a6OldNext(); true');
  assert.equal(await evaluate('a6Player().nowPlaying.segment.id'), targets.third);
  assert.equal(await evaluate('a6Player().transport.phase'), 'playing');
  await action('pause');
  await action('previoustrack');
  await action('play');
  const prev = await read(`p.state === 'playing' && p.segment?.id === ${q(targets.second)}`, 'owned Previous from paused');
  assert.equal(prev.sessionId, first.sessionId);
  await action('pause');
  await evaluate("window.a6OldPlay = navigator.mediaSession.actions.play; true");
  await action('stop');
  await phase('idle');
  await evaluate('a6OldPlay(); fixtureA6Speech.utterances.at(-1).utterance.onend?.(); true');
  const stopped = await state();
  assert.equal(stopped.metadata, null);
  assert.equal(stopped.position, null);
  assert.equal(stopped.playback, 'none');
  assert.equal(stopped.anchorPaused, true);
  assert.equal(stopped.anchorTime, 0);
  assert(await evaluate('Object.values(navigator.mediaSession.actions).every(value => value == null)'));
  console.log('PASS A6 390 px mobile cancel and voice revalidation, paused Previous/Next, stale callbacks and Stop cleanup');

  await evaluate('window.fixtureRejectRecording = true; window.fixtureRejectAnchor = true; true');
  await click('[data-book-interaction] label:nth-of-type(1) input');
  await click(text(targets.first));
  const failedStart = await read("p.state === 'playing' && p.channel === 'text' && p.source === 'tts'", 'failed recording never publishes local timing and uses permitted TTS');
  assert.equal(failedStart.segment.id, targets.first);
  assert(await evaluate('fixtureAnchorFailures > 0 && a6Anchor().paused'));
  await evaluate('window.fixtureRejectAnchor = false; true');
  assert.equal((await state()).position, null);
  await action('pause');
  await evaluate('window.a6OldPlay = navigator.mediaSession.actions.play; true');
  await click(text(targets.third, 'meaning'));
  const replacement = await read(`p.state === 'playing' && p.segment?.id === ${q(targets.third)} && p.channel === 'meaning'`, 'new command replaces paused owner');
  assert.notEqual(replacement.sessionId, failedStart.sessionId);
  await evaluate('a6OldPlay(); true');
  assert.equal(await evaluate('a6Player().nowPlaying.segment.id'), targets.third);
  const reachable = await evaluate(`(() => {
    const within = node => {
      const rect = node?.getBoundingClientRect();
      return rect?.height > 0 && rect.left >= 0 && rect.right <= 390 && rect.top >= 0 && rect.bottom <= innerHeight;
    };
    return { width: document.documentElement.scrollWidth,
      pause: within(document.querySelector('[data-global-player] [aria-label="Pause playback"]')),
      details: [...document.querySelectorAll('[data-global-player] button')].some(button => /player details/i.test(button.getAttribute('aria-label') || '') && within(button)) };
  })()`);
  assert.deepEqual(reachable, { width: 390, pause: true, details: true });
  await click('[data-book-open-player-settings]');
  await wait(`Boolean(document.querySelector(${q(dialog)}))`, 'mobile Book Player Settings');
  assert(await evaluate(`document.querySelector(${q(dialog)}).getBoundingClientRect().right <= 390`));
  await evaluate(`[...document.querySelectorAll(${q(dialog + ' button')})].find(button => button.textContent.trim() === 'Close').click(); true`);
  console.log('PASS A6 mobile transport and Book Player Settings reachability');

  await evaluate("window.dispatchEvent(new Event('pagehide')); true");
  await phase('idle');
  assert.equal((await state()).metadata, null);
  assert.equal((await state()).anchorPaused, true);
  assert(await evaluate('Object.values(navigator.mediaSession.actions).every(value => value == null)'));
  console.log('PASS A6 failed start, paused session replacement, stale replay and page exit');


  const precision = await evaluate(`(async () => {
    // Use the application's Vite URLs so the service and fixture share the same private runtime symbol.
    const load = path => import(performance.getEntriesByType('resource')
      .find(entry => new URL(entry.name).pathname === path)?.name ?? path);
    const { bindNowPlayingRuntime, readOwnedNowPlaying } = await load('/src/domain/playback/nowPlayingDomain.js');
    const { executeMediaSessionLifecycleService } = await load('/src/services/playback/mediaSessionLifecycleService.js');
    const tree = a6NativeTree;
    const block = tree.blocks.find(card => card.blockType === 'conversation');
    const unit = block.units[0], segment = unit.segments[0];
    const ref = current => ({ current });
    const context = { sessionId: 72, context: 'text-structured', documentTree: tree, continuousPresentation: true,
      book: { plan: { policy: { sequence: 'text-only' }, cardOrder: [block.id] } } };
    const refs = { playbackContextRef: ref(context), stopSignalRef: ref(false), playbackSessionRef: ref(72), pauseStateRef: ref(false) };
    const handlers = {};
    const mocked = { metadata: null, playbackState: 'none', position: null,
      setActionHandler(name, handler) { handlers[name] = handler; },
      setPositionState(state) { this.position = Object.keys(state).length ? state : null; } };
    let stops = 0;
    const binding = executeMediaSessionLifecycleService({ refs, actionsRef: ref({ stop: () => { stops += 1; } }),
      mediaSession: mocked, Metadata: class { constructor(details) { Object.assign(this, details); } } });
    const publish = (target, data) => {
      bindNowPlayingRuntime(refs, { cardId: block.id, channel: 'text', ...target })(data);
      binding.sync();
      return { title: mocked.metadata.title, album: mocked.metadata.album,
        precision: readOwnedNowPlaying(refs, 'main', { isPlaying: true }).precision,
        speaker: readOwnedNowPlaying(refs, 'main', { isPlaying: true }).speaker?.name || null };
    };
    const ranges = { length: 2, start: index => [0.25, 4][index], end: index => [2, 5][index] };
    const el = Object.assign(new EventTarget(), { seekable: ranges, currentTime: 1, duration: 6, playbackRate: 1 });
    const recorded = { source: 'generated', media: el, voice: 'en-GB-SoniaNeural' };
    const split = publish({ representation: 'split', segmentId: segment.id }, recorded);
    const firstSeek = handlers.seekto;
    firstSeek({ seekTime: 2.5 });
    const clamped = el.currentTime === 2;
    handlers.seekforward({ seekOffset: 3 });
    const forward = el.currentTime === 5;
    handlers.seekbackward({ seekOffset: 1 });
    const backward = el.currentTime === 4;
    el.seekable = { length: 0 };
    el.dispatchEvent(new Event('progress'));
    const disabled = !handlers.seekto && !mocked.position && mocked.metadata.title === split.title;
    el.seekable = ranges;
    el.dispatchEvent(new Event('progress'));
    firstSeek({ seekTime: 0 });
    const staleSeekIgnored = el.currentTime === 4 && Boolean(handlers.seekto);
    const fullUnit = publish({ representation: 'full-unit', unitId: unit.id }, { ...recorded, source: 'unit-composition' });
    const fullCard = publish({ representation: 'full' }, { source: 'full-artifact', media: el,
      profiles: [{ voiceId: 'voice-a' }, { voiceId: 'voice-b' }] });
    const staleStop = handlers.stop;
    binding.dispose();
    staleStop();
    return { split, fullUnit, fullCard, clamped, forward, backward, disabled, staleSeekIgnored, stops,
      disposed: !mocked.metadata && !mocked.position && mocked.playbackState === 'none' && Object.values(handlers).every(value => value == null) };
  })()`);
  assert.equal(precision.split.precision, 'segment');
  assert.match(precision.split.title, /C1.*T1.*SG1/);
  assert(precision.split.speaker && precision.split.title.includes(precision.split.speaker));
  assert.equal(precision.fullUnit.precision, 'unit');
  assert.match(precision.fullUnit.title, /T1.*Full/);
  assert(precision.fullUnit.speaker && !precision.fullUnit.title.includes('SG'));
  assert.equal(precision.fullCard.title, 'C1 · Full');
  assert.equal(precision.fullCard.precision, 'card');
  assert.equal(precision.fullCard.speaker, null);
  assert.match(precision.fullCard.album, /Local.*Multiple recording profiles/);
  assert(precision.clamped && precision.forward && precision.backward && precision.disabled && precision.staleSeekIgnored && precision.disposed);
  assert.equal(precision.stops, 0);
  console.log('PASS A6 native Conversation precision, multi-profile Full Card, unavailable seek ranges and binding disposal');

  const silence = await evaluate(`(async () => {
    const rawAnchor = a6AnchorPcm;
    const wav = new DataView(rawAnchor);
    const anchorMs = 1000 * (wav.getUint32(40, true) / wav.getUint32(28, true));
    const anchorIsSilent = new Uint8Array(rawAnchor, 44).every(value => value === 0);
    const measure = (data, rate) => {
      let peak = 0, first = -1, last = -1;
      for (const sample of data) peak = Math.max(peak, Math.abs(sample));
      for (let i = 0; i < data.length; i++) {
        if (Math.abs(data[i]) <= peak * 0.01) continue;
        if (first === -1) first = i;
        last = i;
      }
      return { lead: Math.round(1000 * first / rate), tail: Math.round(1000 * (data.length - 1 - last) / rate),
        duration: Math.round(1000 * data.length / rate) };
    };
    const context = new AudioContext();
    let actual;
    try {
      const bytes = fixtureToneBytes.slice();
      const decoded = await context.decodeAudioData(bytes.buffer);
      actual = measure(decoded.getChannelData(0), decoded.sampleRate);
    } finally { await context.close(); }
    const rate = 24000, bounded = new Float32Array(rate * 2);
    bounded.fill(0.004, rate / 5, rate * 0.25);
    bounded.fill(0.5, rate * 0.25, rate * 0.7);
    bounded.fill(0.5, rate, rate * 1.6);
    bounded.fill(0.004, rate * 1.6, rate * 1.7);
    const synthetic = measure(bounded, rate);
    const { executeSilentAudioAnchorEffect } = await import('/src/services/audio/audioRuntimeLifecycleService.js');
    const refs = { silentAudioRef: { current: null }, silentWavUrlRef: { current: null } };
    const firstDispose = executeSilentAudioAnchorEffect(refs);
    const oldUrl = refs.silentWavUrlRef.current;
    const secondDispose = executeSilentAudioAnchorEffect(refs);
    const newer = refs.silentAudioRef.current, newUrl = refs.silentWavUrlRef.current;
    firstDispose();
    const intact = refs.silentAudioRef.current === newer && refs.silentWavUrlRef.current === newUrl;
    secondDispose();
    const revoked = await Promise.all([oldUrl, newUrl].map(url => fetch(url).then(() => false, () => true)));
    return { anchorMs, anchorIsSilent, originalFixture: actual, synthetic, intact,
      disposed: refs.silentAudioRef.current === null && refs.silentWavUrlRef.current === null && revoked.every(Boolean) };
  })()`);
  assert.equal(silence.anchorMs, 30000);
  assert(silence.anchorIsSilent && silence.intact && silence.disposed);
  assert(silence.originalFixture.duration > 0 && silence.originalFixture.lead >= 0 && silence.originalFixture.tail >= 0);
  assert.deepEqual(silence.synthetic, { lead: 250, tail: 400, duration: 2000 });
  console.log('PASS A6 anchor PCM and cleanup, bounded silence measurement', JSON.stringify(silence));

}
