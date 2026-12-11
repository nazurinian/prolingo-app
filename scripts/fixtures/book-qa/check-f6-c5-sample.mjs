import assert from 'node:assert/strict';

export async function checkSampleOwnership({ evaluate, wait }) {
  const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); true`);
  const player = "fixtureProps('[data-global-player]', 'readPlayer')()";
  const sample = '[data-c4-sample-btn^="available-text-"]';
  const resume = '[data-c4-resume-reader-btn]';
  const stop = '[data-c4-sample-banner-stop]';
  const reader = '[data-text-structured-player]';
  const studio = '[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]';
  const openStudio = async () => {
    await click(studio);
    await click('[data-b7-area-tab="download"]');
    await wait("Boolean(document.querySelector('[data-hf4-voice-group]'))", 'verified voice group');
    await evaluate("document.querySelectorAll('[data-hf4-voice-group] > button[aria-expanded=false]').forEach(button => button.click()); true");
  };
  const close = '[data-book-qa-studio-close]';
  const getPhase = phase => wait(`${player}.transport.phase === ${JSON.stringify(phase)}`, 'Reader ' + phase);
  const sampleState = phase => wait(`Array.from(document.querySelectorAll('${sample}')).some(item => item.dataset.c4SampleState === '${phase}')`, 'sample ' + phase);
  const profileKeys = await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('${reader}', 'documentTree');
    const card = doc.blocks.find(card => card.blockType === 'paragraph');
    const segment = card.segments[0];
    window.c5Book = { uid: doc.uid, id: doc.id, cardId: card.id, segmentId: segment.id };
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileKey, getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const requests = [0, 5].map(pitch => getBookBodyGenerationRequests(doc, card, 'text', { segment,
      options: { generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 0, pitch } } })[0]);
    const full = getBookBodyGenerationRequests(doc, card, 'text', { full: true,
      options: { generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 0, pitch: 0 } } })[0];
    const clip = new Blob(Array(30).fill(fixtureToneBytes), { type: 'audio/mpeg' });
    await b.audio.submit([...requests, full].map(entry => ({ ...entry, blob: clip })));
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
      target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: fixtureInventory[0] } });
    if (b.presetAudio.read(doc.uid).system !== 'browser') throw Error('Browser bank should remain selected on a fresh Book');
    window.c5Reads = [];
    window.c5Media = [];
    window.c5Phases = [];
    const realRead = b.audio.readRuntime;
    b.audio.readRuntime = async (entry, options) => {
      const result = await realRead(entry, options);
      if (options?.withUrl) c5Reads.push({ fingerprint: entry.fingerprint, url: result.url });
      if (window.c5HoldRead && options?.withUrl) {
        window.c5HoldRead = false;
        await new Promise(resolve => { window.c5ReleaseRead = resolve; });
      }
      return result;
    };
    const NativeAudio = window.Audio;
    window.Audio = function(src) {
      const audio = new NativeAudio(src);
      audio.__c5Sample = new Error().stack.includes('playSample');
      c5Media.push(audio);
      const realPlay = audio.play.bind(audio);
      audio.play = () => {
        if (audio.__c5Sample && window.c5HoldPlay) {
          window.c5HoldPlay = false;
          return new Promise((resolve, reject) => { window.c5PendingPlay = { audio, resolve, reject }; });
        }
        if (audio.__c5Sample && window.c5RejectPlay) {
          window.c5RejectPlay = false;
          return Promise.reject(new DOMException('Fixture rejected play', 'NotAllowedError'));
        }
        return realPlay();
      };
      return audio;
    };
    window.Audio.prototype = NativeAudio.prototype;
    const synth = speechSynthesis;
    synth.speak = utterance => { synth.speaking = true; synth.paused = false; c5Phases.push('speak'); utterance.onstart?.(); };
    synth.pause = () => { synth.paused = true; c5Phases.push('pause'); };
    synth.resume = () => { synth.paused = false; c5Phases.push('resume'); };
    synth.cancel = () => { synth.speaking = false; synth.paused = false; };
    window.c5Start = () => fixtureProps('${reader}', 'onPlaySegmentChannel')(segment.id, 'text');
    window.c5Transport = label => document.querySelector('[data-global-player] button[aria-label="' + label + '"]')?.click();
    window.c5NativeMedia = () => c5Media.filter(audio => audio.getAttribute('src') && !audio.paused);
    return [...requests, full].map(request => [getBookRecordedProfileKey(getBookRecordedProfileFromDescriptor(request.descriptor)), request.fingerprint]);
  })()`);
  await openStudio();
  await wait(`document.querySelectorAll('${sample}').length >= 2`, 'two exact pitch-variant samples');
  const choose = async index => {
    const key = JSON.stringify(profileKeys[index][0]);
    const clicked = await evaluate(`Array.from(document.querySelectorAll('${sample}')).some(node => {
      let fiber = node[Object.keys(node).find(key => key.startsWith('__reactFiber$'))];
      while (fiber && fiber.memoizedProps?.profileKey !== ${key}) fiber = fiber.return;
      if (!fiber) return false;
      node.click();
      return true;
    })`);
    assert(clicked, 'sample button for exact recording profile ' + key);
  };
  await evaluate(`(() => {
    const timer = window.setTimeout;
    window.setTimeout = (callback, delay, ...args) => {
      if (delay === 120) {
        window.setTimeout = timer;
        window.c5ReleaseTransition = () => callback(...args);
        return 0;
      }
      return timer.call(window, callback, delay, ...args);
    };
    c5Start();
    return true;
  })()`);
  await wait('Boolean(window.c5ReleaseTransition)', 'Reader owns deferred handoff');
  await choose(0);
  // Await the sample read/media start before releasing the Reader handoff on
  // the unfixed path. With the guard the sample never reaches media.play().
  const attempted = await wait(`c5Reads.length || document.querySelector('[data-c4-sample-status-bar]')?.getAttribute('role') === 'alert'`, 'pending-handoff audition settled');
  assert(attempted);
  if (await evaluate('c5Reads.length')) await sampleState('playing');
  await evaluate('c5ReleaseTransition(); true');
  await getPhase('playing');
  const pendingOverlap = await evaluate('speechSynthesis.speaking && !speechSynthesis.paused && c5NativeMedia().some(a => a.__c5Sample)');
  assert.equal(pendingOverlap, false, 'pending Reader handoff must never start speech over a playing sample');

  await choose(0);
  await sampleState('playing');
  await getPhase('paused');
  assert.equal(await evaluate('speechSynthesis.paused && c5NativeMedia().filter(a => a.__c5Sample).length === 1'), true);
  const firstRead = await evaluate('c5Reads.at(-1).fingerprint');
  assert.equal(firstRead, profileKeys[0][1]);
  await choose(1);
  await wait(`c5Reads.length >= 2 && c5Reads.at(-1).fingerprint !== ${JSON.stringify(firstRead)}`, 'different exact render fingerprint');
  await sampleState('playing');
  await click(resume);
  await getPhase('playing');
  assert.equal(await evaluate('!speechSynthesis.paused && !c5NativeMedia().some(a => a.__c5Sample)'), true);
  await evaluate('c5Transport("Pause playback"); true');
  await getPhase('paused');
  await choose(0);
  await sampleState('playing');
  assert.equal(await evaluate(`!!document.querySelector('${resume}')`), false, 'already-paused Reader is not owned by audition');
  await evaluate('c5Transport("Resume playback"); true');
  await getPhase('playing');
  assert.equal(await evaluate('!c5NativeMedia().some(a => a.__c5Sample)'), true);
  await choose(0);
  await sampleState('playing');
  await getPhase('paused');
  const staleResume = await evaluate(`(() => {
    window.c5StaleResume = document.querySelector('${resume}');
    return Boolean(c5StaleResume);
  })()`);
  assert(staleResume);
  await evaluate('c5Transport("Stop playback"); true');
  await getPhase('idle');
  assert.equal(await evaluate(`!speechSynthesis.speaking && !c5NativeMedia().length && !document.querySelector('${resume}')`), true);
  await evaluate('c5StaleResume.click(); true');
  await getPhase('idle');

  await choose(0);
  await sampleState('playing');
  await evaluate('c5Transport("Start playback"); true');
  await getPhase('playing');
  assert.equal(await evaluate('!c5NativeMedia().some(a => a.__c5Sample)'), true);
  await evaluate('c5Transport("Stop playback"); true');
  await getPhase('idle');

  const alert = () => wait("document.querySelector('[data-c4-sample-status-bar]')?.getAttribute('role') === 'alert'", 'sample error');
  await evaluate('window.c5HoldRead = true; true');
  await choose(0);
  await wait('Boolean(window.c5ReleaseRead)', 'sample waiting on verified read');
  await choose(1);
  await sampleState('playing');
  const last = await evaluate('c5NativeMedia().find(a => a.__c5Sample)?.getAttribute("src")');
  await evaluate('c5ReleaseRead(); true');
  assert.equal(await evaluate('c5NativeMedia().find(a => a.__c5Sample)?.getAttribute("src")'), last);
  await click(stop);

  await evaluate('window.c5HoldRead = true; window.c5ReleaseRead = null; true');
  await choose(0);
  await wait('Boolean(window.c5ReleaseRead)', 'loading sample can be stopped');
  await click(stop);
  await evaluate('c5ReleaseRead(); true');
  assert.equal(await evaluate('!c5NativeMedia().some(a => a.__c5Sample)'), true);

  await evaluate('window.c5HoldPlay = true; true');
  await choose(0);
  await wait('Boolean(window.c5PendingPlay)', 'sample play promise held');
  await evaluate('c5PendingPlay.audio.dispatchEvent(new Event("error")); true');
  await alert();
  await evaluate('c5PendingPlay.resolve(); true');
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.equal(await evaluate("document.querySelector('[data-c4-sample-status-bar]')?.getAttribute('role')"), 'alert',
    'settled play promise cannot revive a failed sample');
  await evaluate('window.c5RejectPlay = true; true');
  await choose(0);
  await alert();
  assert.equal(await evaluate('c5Media.filter(a => a.__c5Sample).every(a => a.paused && !a.hasAttribute("src"))'), true);

  await choose(0);
  await sampleState('playing');
  await evaluate('c5NativeMedia().find(a => a.__c5Sample).dispatchEvent(new Event("ended")); true');
  await wait("!document.querySelector('[data-c4-sample-status-bar]')", 'natural completion clears sample state');
  await choose(0);
  await sampleState('playing');
  await click('[data-b7-area-tab="tts"]');
  assert.equal(await evaluate('!c5NativeMedia().some(a => a.__c5Sample)'), true);
  await click('[data-b7-area-tab="download"]');
  await wait(`Boolean(document.querySelector('${sample}'))`, 'return to sample');
  await choose(0);
  await sampleState('playing');
  await click(close);
  assert.equal(await evaluate('!c5NativeMedia().some(a => a.__c5Sample)'), true);

  for (const [index, source, representation] of [[0, 'generated', 'split'], [2, 'full-artifact', 'full']]) {
    await openStudio();
    await wait(`Boolean(document.querySelector('${sample}'))`, 'recording inventory reopened');
    await click('[data-b7-area-tab="player"]');
    await wait(`Boolean(document.querySelector('[data-b7-expand-system="local"]'))`, 'Player Settings opened');
    if (await evaluate(`document.querySelector('[data-b7-expand-system="local"]').getAttribute('aria-expanded') !== 'true'`)) {
      await click('[data-b7-expand-system="local"]');
    }
    const localSelect = 'select[aria-label="Local Single English (EN)"]';
    await wait(`Boolean(document.querySelector('${localSelect}'))`, 'Local Single profile selection');
    await evaluate(`setControlValue(document.querySelector('${localSelect}'), ${JSON.stringify(profileKeys[index][0])}); true`);
    await wait(`fixtureBook().ordinaryPlayback.get(c5Book.uid).value.ordinary.local.single.entries.some(row =>
      row.channel === 'text' && row.representation === '${representation}')`, 'exact Local Audio profile saved by UI');
    if (await evaluate('fixtureBook().presetAudio.read(c5Book.uid).system !== "local"')) await click('[data-b7-activate-system="local"]');
    await wait('fixtureBook().presetAudio.read(c5Book.uid).system === "local"', 'Local Audio activated by UI');
    await click(close);
    await evaluate(`fixtureProps('${reader}', 'onPlaybackRepresentationModeChange')('${representation}'); true`);
    await wait(`fixtureProps('${reader}', 'playbackRepresentationMode') === '${representation}'`, 'Reader representation applied');
    await evaluate(index === 0 ? 'c5Start(); true' : `fixtureProps('${reader}', 'onPlayCard')(c5Book.cardId, { playbackChannelMode: 'text-only' }); true`);
    await wait(`${player}.nowPlaying.source === '${source}' && c5NativeMedia().some(a => !a.__c5Sample)`, 'Reader playing ' + representation);
    await wait('c5NativeMedia().some(a => !a.__c5Sample && a.currentTime > 0.15)', 'Reader recording position advances');
    const runtime = await evaluate(`(() => {
      window.c5LocalMedia = c5NativeMedia().find(a => !a.__c5Sample);
      const player = ${player};
      return { session: player.nowPlaying.sessionId, source: player.nowPlaying.source,
        representation: player.nowPlaying.actualRepresentation, position: c5LocalMedia.currentTime };
    })()`);
    await openStudio();
    await wait(`Boolean(document.querySelector('${sample}'))`, 'sample available during recorded Reader playback');
    await choose(1);
    await sampleState('playing');
    await getPhase('paused');
    const paused = await evaluate(`(() => {
      const player = ${player};
      return { paused: c5LocalMedia.paused, source: player.nowPlaying.source, session: player.nowPlaying.sessionId,
        sameRepresentation: player.nowPlaying.actualRepresentation, samples: c5NativeMedia().filter(a => a.__c5Sample).length };
    })()`);
    assert.deepEqual(paused, { paused: true, source: runtime.source, session: runtime.session,
      sameRepresentation: runtime.representation, samples: 1 });
    const position = await evaluate('c5LocalMedia.currentTime');
    assert(position >= runtime.position, 'audition preserves recorded Reader position');
    await new Promise(resolve => setTimeout(resolve, 150));
    assert.equal(await evaluate('c5LocalMedia.currentTime'), position, 'Reader recording does not advance while audition plays');
    await click(resume);
    await getPhase('playing');
    await wait(`!c5LocalMedia.paused && c5LocalMedia.currentTime > ${position} && !c5NativeMedia().some(a => a.__c5Sample)`,
      'original media resumes from the captured position');
    await evaluate('c5Transport("Stop playback"); true');
    await getPhase('idle');
    await click(close);
  }
  await openStudio();
  await wait(`Boolean(document.querySelector('${sample}'))`, 'sample before disposal');
  await choose(0);
  await sampleState('playing');
  await evaluate(`(() => {
    const session = fixtureBook().session;
    const other = Array.from(document.querySelectorAll('[data-book-qa-workspace-item]'))
      .find(row => row.dataset.bookQaWorkspaceItem !== c5Book.id);
    if (!other) throw new Error('Fixture needs a second Book');
    session.navigate({ workspaceId: other.dataset.bookQaWorkspaceItem });
    return true;
  })()`);
  await wait(`fixtureProps('${reader}', 'documentTree')?.id !== c5Book.id && !c5NativeMedia().some(a => a.__c5Sample)`,
    'changing Book detaches sample');
  await evaluate('fixtureBook().session.navigate({ workspaceId: c5Book.id }); true');
  await wait(`fixtureProps('${reader}', 'documentTree')?.id === c5Book.id`, 'original Book restored');
  if (await evaluate(`!document.querySelector('${close}')`)) await openStudio();
  await wait(`Boolean(document.querySelector('${sample}'))`, 'sample before disposal');
  await choose(0);
  await sampleState('playing');
  await evaluate('fixtureBook().session.dispose(); true');
  await wait('!c5NativeMedia().some(a => a.__c5Sample)', 'disposing Book connection detaches sample');
  assert.equal(await evaluate('fixtureSynthesisCalls'), 0);
  console.log('PASS C5 exact sample identity, Browser TTS/Local Split/stored Full ownership, stale callbacks, loading Stop and Book/connection disposal');
}
