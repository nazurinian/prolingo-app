import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const probeUrl = '/docs/milestones/book/F4/persistence-probe.js';
const origin = 'http://127.0.0.1:5173';
const temp = await mkdtemp(join(tmpdir(), 'prolingo-f4-browser-'));
const profile = join(temp, 'edge');
const fixtureName = suffix => `prolingo_text_library_d3b_qa_f4_${suffix}`;
const q = JSON.stringify;
const tone = (await readFile(join(root, 'scripts/fixtures/a1b-1a/tone-440.mp3'))).toString('base64');
const ownerProbe = await readFile(new URL('./inspect-book-qa-readonly.js', import.meta.url), 'utf8');
const historical = {};
const historyRoot = process.argv.slice(2).find(arg => !arg.startsWith('--'));
let legacyWriter;
if (historyRoot) {
  const source = await readFile(new URL('./persistence-probe.js', import.meta.url), 'utf8');
  const donor = source.slice(0, source.indexOf('export async function inspect'));
  for (const rev of ['a5a11da', '339f36e']) {
    const result = await build({
      stdin: { contents: donor, resolveDir: root, sourcefile: 'f4-historical-writer.js' },
      plugins: [{
        name: 'historical-source',
        setup(plugin) {
          plugin.onResolve({ filter: /^\.\.\/\.\.\/\.\.\/\.\.\// }, args => ({
            path: resolve(historyRoot, rev, args.path.slice('../../../../'.length))
          }));
        }
      }],
      bundle: true, format: 'iife', globalName: 'f4Historical', write: false, logLevel: 'error'
    });
    historical[rev] = result.outputFiles[0].text;
  }
  const legacyProbe = resolve(historyRoot, 'd89fd1f/scripts/fixtures/a1b-1a/audio-browser-probe.js');
  const legacy = await build({
    stdin: { contents: (await readFile(legacyProbe, 'utf8')) + '\nexport { itemFor };',
      resolveDir: dirname(legacyProbe), sourcefile: 'f4-early-audio-writer.js' },
    bundle: true, format: 'iife', globalName: 'f4Legacy', write: false, logLevel: 'error'
  });
  legacyWriter = legacy.outputFiles[0].text;
}

const edge = process.env.P15_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const poll = async (read, label, timeout = 15000) => {
  const until = Date.now() + timeout;
  for (;;) {
    const result = await read();
    if (result) return result;
    if (Date.now() >= until) throw Error('Timed out waiting for ' + label);
    await delay(60);
  }
};

let browser, socket;
async function shutdownBrowser() {
  if (!browser) return;
  const exited = once(browser, 'exit');
  if (socket?.readyState === WebSocket.OPEN) socket.send(q({ id: 0, method: 'Browser.close' }));
  const graceful = browser.exitCode !== null || await Promise.race([exited.then(() => true), delay(5000, false)]);
  if (!graceful) { browser.kill(); await exited; }
  socket?.close();
  browser = null;
  assert(graceful, 'Expected a clean Edge shutdown');
}

async function launchBrowser() {
  browser = spawn(edge, [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--no-first-run', '--no-default-browser-check',
    '--disable-popup-blocking', '--autoplay-policy=no-user-gesture-required',
    '--remote-debugging-port=0', '--window-size=1440,900', '--user-data-dir=' + profile, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' });
  const target = await poll(async () => {
    try {
      const port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\s+/u)[0];
      return (await fetch(`http://127.0.0.1:${port}/json/list`).then(res => res.json()))
        .find(item => item.type === 'page' && item.url === 'about:blank');
    } catch { return null; }
  }, 'the isolated Edge process');
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', fail, { once: true });
  });
  let seq = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const reply = JSON.parse(data);
    pending.get(reply.id)?.(reply);
    pending.delete(reply.id);
  });
  const call = async (method, params = {}) => {
    const reply = await new Promise(done => {
      const id = ++seq;
      pending.set(id, done);
      socket.send(q({ id, method, params }));
    });
    if (reply.error) throw Error(reply.error.message);
    return reply.result;
  };
  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  };
  const wait = (expression, label, timeout) => poll(() => evaluate(expression), label, timeout);
  await call('Page.enable');
  const install = `if (!window.f4Props) (${installPageObservers})();`;
  await call('Page.addScriptToEvaluateOnNewDocument', { source: install });
  const navigate = async name => {
    await call('Page.navigate', { url: origin + '/?qa=book-qa&db=' + name });
    await wait(`new URLSearchParams(location.search).get('db') === ${q(name)}
      && Boolean(document.querySelector('[data-book-qa-host="disconnected"]'))`, 'the Book QA gate');
    await evaluate(install);
  };
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const connect = async (name, workspaceId) => {
    await navigate(name);
    await click('input[aria-label="Opt in to isolated Book QA storage"]');
    await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Load / Connect')).click()`);
    await wait("Boolean(f4Props('[data-book-qa-indicator]', 'bookQaConnection'))", 'the mounted Book connection');
    await evaluate(`f4Book().session.navigate({ workspaceId: ${q(workspaceId)} })`);
    await wait(`f4Reader('documentTree')?.id === ${q(workspaceId)}`, 'the target Workspace');
  };
  return { call, evaluate, wait, connect, navigate, click,
    probe: (name, ...args) => evaluate(`import(${q(probeUrl)}).then(m => m[${q(name)}](...${q(args)}))`)
  };
}

function installPageObservers() {
  window.f4Props = (selector, prop) => {
    const node = document.querySelector(selector);
    if (!node) return;
    let fiber = node[Object.keys(node).find(key => key.startsWith('__reactFiber$'))];
    if (fiber?.alternate) {
      let root = fiber;
      while (root.return) root = root.return;
      if (root.stateNode?.current !== root) fiber = fiber.alternate;
    }
    for (; fiber; fiber = fiber.return) if (fiber.memoizedProps?.[prop] !== undefined) return fiber.memoizedProps[prop];
  };
  window.f4Book = () => window.f4Props('[data-book-qa-indicator]', 'bookQaConnection');
  window.f4Reader = prop => window.f4Props('[data-text-structured-player]', prop);
  window.f4Player = () => window.f4Props('[data-global-player]', 'readPlayer')?.();
  window.f4Events = [];
  const seen = new WeakSet();
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.loop && this.src.startsWith('blob:')) {
      window.f4Events.push(['media', 'play']);
      if (!seen.has(this)) {
        seen.add(this);
        for (const name of ['playing', 'ended', 'error', 'pause']) this.addEventListener(name, () => window.f4Events.push(['media', name]));
      }
    }
    return play.call(this);
  };
  const synth = window.speechSynthesis;
  const speak = synth.speak.bind(synth);
  synth.speak = utterance => {
    window.f4Events.push(['speech', 'speak']);
    for (const name of ['start', 'end', 'error']) utterance.addEventListener(name, event =>
      window.f4Events.push(['speech', name, ...(event.error ? [event.error] : [])]));
    return speak(utterance);
  };
  addEventListener('unhandledrejection', event => window.f4Events.push(['rejection', event.reason?.code || event.reason?.message]));
}

const results = [];
const report = (label, record) => {
  console.log(label, q(record));
  results.push(record);
};
const verifyWrite = (value, label) => {
  assert.equal(value.results[0].status, 'committed', label + ' ' + q(value.results));
  assert.equal(value.loadedFingerprint, true, label);
  assert.equal(value.requested.length, 10, label);
};

const checkPlayback = async (page, value, { scope = 'segment', channel = 'text', stop = false, silent = false, both = false } = {}) => {
  const { evaluate, wait } = page;
  const props = await evaluate(`(() => {
    const doc = f4Reader('documentTree');
    const block = doc.blocks[0];
    return { fields: ['onPlaySegment', 'onPlaySegmentChannel', 'onPlayCard', 'onPlaybackPreferencesChange'].filter(key => typeof f4Reader(key) === 'function'),
      block: block.id, segment: block.segments[0].id };
  })()`);
  await evaluate('f4Events.length = 0');
  const action = both ? `f4Reader('onPlayCard')(${q(props.block)})` : scope === 'card'
    ? `f4Reader('onPlayCard')(${q(props.block)}, { playbackChannelMode: ${q(channel + '-only')} })`
    : `f4Reader('onPlaySegmentChannel')(${q(props.segment)}, ${q(channel)})`;
  const accepted = await evaluate(action).catch(error => { throw Error(q(props) + ' ' + error.message); });
  if (!silent) {
    await wait("f4Events.some(entry => entry[1] === 'playing' || entry[1] === 'speak')", 'a local or speech start', 8000);
    if (stop) await page.click('[data-global-player] [aria-label="Stop playback"]');
  } else await delay(550);
  await wait("f4Player()?.transport.phase === 'idle'", 'idle transport', 12000);
  const events = await evaluate('f4Events');
  assert.equal(events.some(entry => entry[0] === 'rejection'), false, q(events));
  const outcome = await evaluate(`({ value: f4Player()?.bookOutcome,
    message: document.querySelector('[data-book-playback-outcome]')?.textContent || null })`);
  return { workspaceId: value.workspaceId, accepted, events, outcome };
};

const verifyMedia = (observed, event) => assert(observed.events.some(([kind, type]) =>
  kind === 'media' && type === event), q(observed));

process.env.VITE_ENABLE_TEXT_UAT = 'true';
const server = await createServer({ root, cacheDir: join(temp, 'vite-cache'), mode: 'text-uat',
  server: { host: '127.0.0.1', port: 5173, strictPort: true, hmr: false },
  plugins: [{ name: 'f4-no-live-provider', configureServer(vite) {
    vite.middlewares.use((req, res, next) => {
      if (req.url === '/__book_audio_440.mp3') {
        res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
        res.end(Buffer.from(tone, 'base64'));
        return;
      }
      if (!req.url?.startsWith('/api/')) return next();
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end('{"error":"F4 fixture does not use a live provider"}');
    });
  } }]
});
try {
  await server.listen();
  let page = await launchBrowser();
  const seeded = {};
  await page.navigate(fixtureName('current'));
  report('browser', { ...(await page.call('Browser.getVersion')), webLocks: await page.evaluate("typeof navigator.locks?.request === 'function'") });
  seeded.current = await page.probe('write', fixtureName('current'), tone);
  verifyWrite(seeded.current, 'current write');
  const aborted = await page.probe('abortContentWrite', fixtureName('current'), seeded.current.workspaceId);
  assert(aborted.code && aborted.unchanged);
  report('current content abort', aborted);
  const failedInit = await page.probe('abortInitialize', fixtureName('aborted_init'));
  assert.deepEqual(failedInit, { initialized: 'AbortError', opened: 'UNINITIALIZED',
    retried: 'ok', protectedExisting: 'EXISTING_DB_PROTECTED' });
  report('initialization data transaction abort', failedInit);
  let legacyEntries;
  if (legacyWriter) {
    await page.evaluate(legacyWriter);
    legacyEntries = await page.evaluate(`(async () => {
      const name = ${q(fixtureName('legacy'))};
      await f4Legacy.seedAudioLibrary(name);
      const book = await f4Legacy.openAudioPeer(name);
      try {
        const commit = await f4Legacy.startAudioCompetition(book);
        if (commit.status !== 'committed') throw Error(JSON.stringify(commit));
        const snapshot = book.session.getSnapshot();
        return [f4Legacy.itemFor(snapshot, 0), f4Legacy.itemFor(snapshot, 0, { kind: 'full' }),
          f4Legacy.itemFor(snapshot, 0, { rate: 32 })];
      } finally { book.session.dispose(); }
    })()`);
  }
  let historicalBoundary;
  for (const [rev, code] of Object.entries(historical)) {
    await page.evaluate(code);
    seeded[rev] = await page.evaluate(`f4Historical.write(${q(fixtureName(rev))}, ${q(tone)})`);
    verifyWrite(seeded[rev], rev);
    if (rev === 'a5a11da') {
      const value = await page.evaluate(`f4Historical.write(${q(fixtureName('old_boundary'))}, ${q(tone)}, { highWater: 999998 })`);
      assert.equal(value.results[1].code, 'INVALID_AUDIO_RECEIPT');
      report(rev + ' ID ordering receipt', value.results);
      historicalBoundary = value;
    }
  }
  const noRecordingForMeaning = await page.probe('write', fixtureName('partial'), tone, { nativeDefaults: true });
  assert.equal(noRecordingForMeaning.results[0].status, 'committed');
  const ownerShape = await page.probe('write', fixtureName('owner_shape'), tone, { missingPrimary: true });
  verifyWrite(ownerShape, 'owner-shaped Library');
  const inventory = await page.wait("speechSynthesis.getVoices().find(voice => /^en[-_]/i.test(voice.lang) && voice.localService) ? speechSynthesis.getVoices().filter(voice => /^en[-_]/i.test(voice.lang) && voice.localService).map(({ lang, name, voiceURI }) => ({ lang, name, voiceURI }))[0] : null", 'a local English native voice');
  const paired = await page.probe('write', fixtureName('paired'), tone, { missingPrimary: true, browser: { text: inventory } });
  const edgeCase = await page.probe('write', fixtureName('id_boundary'), tone, { highWater: 999998 });
  assert.equal(edgeCase.results[0].status, 'committed');
  assert.equal(edgeCase.results[1].status, 'committed');
  assert(edgeCase.loadedFingerprint);
  report('ID ordering receipt', edgeCase.results);
  await shutdownBrowser();
  page = await launchBrowser();
  if (legacyEntries) {
    await page.navigate(fixtureName('legacy'));
    const legacy = await page.probe('inspectLegacy', fixtureName('legacy'), legacyEntries);
    assert.deepEqual(legacy, {
      bindings: ['legacy-unverified', 'metadata-only', 'bound'], playback: ['legacy-unverified', 'metadata-only', 'ready']
    });
    report('d89fd1f metadata-only and committed audio reopened', legacy);
  }
  for (const [name, value] of Object.entries(seeded)) {
    await page.connect(fixtureName(name), value.workspaceId);
    const evidence = await page.probe('inspect', fixtureName(name), value);
    assert.equal(evidence.title, 'F4 persisted Workspace');
    assert.equal(evidence.profile.edgeVoice, 'en-GB-SoniaNeural');
    assert.deepEqual(evidence.recipe, [{ name: 'F4 saved revision 2', revision: 2, policy: 'auto' }]);
    assert.equal(evidence.playback.value.packageId, value.packageId);
    assert.deepEqual(evidence.playback.value.rates, [{ scope: 'global', channel: 'text', rate: 1.1 }]);
    assert(evidence.sidecar && evidence.jobs.every(job => job.status === 'committed' && job.marker));
    assert(evidence.bindings.every(binding => binding.status === 'bound' && binding.metadataMatches));
    report(name + ' reopened state', evidence);
    const split = value.requested.find(entry => entry.kind === 'split');
    const readOnly = await page.evaluate(`${ownerProbe}(${q({
      library: fixtureName(name), workspaceId: value.workspaceId, targetId: split.target.segmentId, kind: 'split', channel: 'text'
    })})`);
    assert.equal(readOnly.matchingBlobs, 1);
    assert.equal(readOnly.bindingsWithUnresolvedJob, 0);
    report(name + ' redacted storage probe', readOnly);
    const observed = await checkPlayback(page, value, { stop: true });
    verifyMedia(observed, 'playing');
    report(name + ' native Package Split', observed);
    await page.evaluate("f4Reader('onPlaybackRepresentationModeChange')('full')");
    await page.wait("f4Reader('playbackRepresentationMode') === 'full'", 'Full Card preference');
    const full = await checkPlayback(page, value, { scope: 'card', channel: 'meaning' });
    verifyMedia(full, 'ended');
    assert.equal(full.events.filter(([kind, type]) => kind === 'media' && type === 'play').length, 1);
    report(name + ' native Package Full Card', full);
    const resolver = await page.probe('checkResolver', fixtureName(name), value);
    assert(resolver.matchedProfile && resolver.playable && resolver.runtime.every(status => status === 'ready'), q(resolver));
    report(name + ' runtime readback', resolver);
  }
  const retained = await page.probe('inspect', fixtureName('id_boundary'), edgeCase);
  assert.deepEqual(retained.variantIds, ['TXTAUDIO_1000000', 'TXTAUDIO_999999']);
  assert(retained.bindings.every(binding => binding.status === 'bound' && binding.metadataMatches));
  report('ID ordering reopened state', retained);
  for (const [name, value] of [['id_boundary', edgeCase], ['old_boundary', historicalBoundary]]) {
    if (!value) continue;
    const runtime = await page.probe('checkResolver', fixtureName(name), value, true);
    const recovered = await page.probe('inspect', fixtureName(name), value);
    assert(runtime.runtime.every(state => state === 'ready') && recovered.jobs.every(job => job.status === 'committed' && job.marker));
    report(name + ' journal reconciliation', { runtime: runtime.runtime, jobs: recovered.jobs });
  }
  await page.connect(fixtureName('partial'), noRecordingForMeaning.workspaceId);
  const packageSkip = await checkPlayback(page, noRecordingForMeaning, { channel: 'meaning', silent: true });
  assert.deepEqual(packageSkip.events, []);
  assert.equal(packageSkip.outcome.value.status, 'zero-start');
  assert.match(packageSkip.outcome.message, /no matching recording or paired Browser voice/i);
  report('same durable library Package Auto', packageSkip);
  await page.evaluate(`f4Book().packages.updatePlayback(${q(noRecordingForMeaning.workspaceUid)}, { packageId: null })`);
  const native = await checkPlayback(page, noRecordingForMeaning, { channel: 'meaning' });
  assert(native.events.some(([kind, type]) => kind === 'speech' && type === 'speak'));
  report('same durable library Standard native speech', native);
  const standardLocal = await checkPlayback(page, noRecordingForMeaning);
  verifyMedia(standardLocal, 'ended');
  report('same durable library Standard local', standardLocal);
  await page.evaluate("f4Reader('onPlaybackRepresentationModeChange')('full')");
  await page.wait("f4Reader('playbackRepresentationMode') === 'full'", 'Full Card preference');
  const standardFull = await checkPlayback(page, noRecordingForMeaning, { scope: 'card' });
  verifyMedia(standardFull, 'ended');
  report('same durable library Standard Full Card', standardFull);
  const languageChange = await page.probe('changeLanguage', fixtureName('partial'), noRecordingForMeaning);
  assert.deepEqual(languageChange, { rejection: 'INCOMPATIBLE_PACKAGE_LANGUAGE', language: 'en',
    selectionBefore: true, storedRecipes: 1, readableRecipes: 1, activeAfterRejection: true, activeOnReopen: true,
    preferencesPreserved: true, originalBinding: 'bound', packageDeleted: true, languageAfterDelete: 'fr', variantRowsPreserved: true });
  report('guarded language change and retained recipe', languageChange);
  const missing = await page.probe('dropFixtureBlob', fixtureName('id_boundary'), edgeCase.requested[0]);
  assert.deepEqual(missing, { binding: 'bound', coverage: 'metadata-only', runtime: 'metadata-only' });
  report('simulated missing Blob', missing);
  const entry = seeded.current.requested.find(item => item.kind === 'split');
  const noLocks = await page.probe('checkAudioWithNoLocks', fixtureName('current'), entry);
  assert.deepEqual(noLocks, { binding: 'bound', coverage: 'ready', selected: true, writeCode: 'AUDIO_LOCK_UNAVAILABLE', unchanged: true });
  report('cold exact recording with Web Locks disabled', noLocks);
  const isolation = await page.probe('verifyJournalIsolation', fixtureName('current'), entry);
  assert.deepEqual(isolation, { stale: 'stale', before: 'ready', after: 'ready', problem: 'AUDIO_RECONCILIATION_REQUIRED',
    untouched: 'committed-unaccepted', writeCode: 'AUDIO_RECONCILIATION_REQUIRED', exported: true });
  report('unrelated unresolved journal isolation', isolation);
  const stalled = await page.probe('checkSpeechWithoutTerminalEvent');
  assert.deepEqual(stalled, { submitted: 1, pendingWhilePaused: true, cancelled: 1, error: 'speech-terminal-timeout' });
  report('speech callback fault', stalled);
  await page.connect(fixtureName('owner_shape'), ownerShape.workspaceId);
  const ana = await checkPlayback(page, ownerShape, { silent: true });
  assert.equal(ana.outcome.value.status, 'zero-start');
  assert.equal(ana.outcome.value.issue.reason, 'unpaired');
  report('Ana-style zero-start with durable status', ana);
  const gadis = await checkPlayback(page, ownerShape, { channel: 'meaning' });
  verifyMedia(gadis, 'ended');
  assert.equal(gadis.outcome.value.status, 'completed');
  report('Gadis-style exact ID with no pairing', gadis);
  await page.evaluate("f4Reader('onPlaybackFeelChange')({ manualCardPlaybackChannelMode: 'text-meaning' })");
  await page.wait("f4Reader('playbackPreferences').manualCardPlaybackChannelMode === 'text-meaning'", 'bilingual Card sequence');
  const bilingual = await checkPlayback(page, ownerShape, { scope: 'card', both: true });
  assert.equal(bilingual.outcome.value.status, 'partial');
  assert(bilingual.outcome.value.startedCount > 0 && bilingual.outcome.value.missedCount > 0);
  report('partial bilingual Card', bilingual);
  await page.evaluate(`f4Book().packages.updatePlayback(${q(ownerShape.workspaceUid)}, { policy: 'skip' })`);
  const skipped = await checkPlayback(page, ownerShape, { silent: true });
  assert.deepEqual(skipped.events, []);
  assert.equal(skipped.outcome.value.status, 'skipped');
  report('intentional Skip Missing outcome', skipped);
  await page.evaluate(`f4Book().packages.updatePlayback(${q(ownerShape.workspaceUid)}, { policy: null })`);
  await page.evaluate(`import(${q(probeUrl)}).then(m => m.installOrderedAlternatives(f4Book(), ${q(ownerShape.workspaceId)}))`);
  const alt = await checkPlayback(page, ownerShape);
  verifyMedia(alt, 'ended');
  assert.equal(alt.outcome.value.status, 'completed');
  report('ordered alternatives skip unavailable Ryan and use Sonia', alt);
  await page.connect(fixtureName('paired'), paired.workspaceId);
  await page.evaluate(`(() => {
    const native = speechSynthesis.getVoices.bind(speechSynthesis);
    speechSynthesis.getVoices = () => [];
    setTimeout(() => {
      speechSynthesis.getVoices = native;
      speechSynthesis.dispatchEvent(new Event('voiceschanged'));
    }, 450);
  })()`);
  const delayedSpeech = await checkPlayback(page, paired);
  assert(delayedSpeech.events.some(([kind, type]) => kind === 'speech' && type === 'end'));
  assert.equal(delayedSpeech.outcome.value.status, 'completed');
  report('delayed inventory with native paired speech', delayedSpeech);
  console.log('F4 investigation observations:', results.length, 'profile:', profile);
  const regressions = process.argv.includes('--browser-regressions')
    ? [['--f3-a1'], ['--f3-a2'], ['--f3-c-drafts-preview'], ['--a6'], []]
    : process.argv.includes('--transfer-regression') ? [['--a5-d'], []] : [];
  if (regressions.length) {
    await shutdownBrowser();
    for (const flags of regressions) {
      const child = spawn(process.execPath, ['scripts/fixtures/book-qa/check-a41-c2-browser.mjs', ...flags], {
        cwd: root, windowsHide: true, stdio: 'inherit', env: { ...process.env, PROLINGO_QA_ORIGIN: origin }
      });
      const [code] = await once(child, 'exit');
      assert.equal(code, 0, `Browser regression failed ${flags[0] ?? 'C2'}`);
    }
  }
} finally {
  try { await shutdownBrowser(); }
  finally { await server.close(); }
}
