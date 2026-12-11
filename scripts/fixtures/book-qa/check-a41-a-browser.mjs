import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Run against the isolated Vite text-uat dev server on port 5173.
const profile = await mkdtemp(join(tmpdir(), 'prolingo-a41-a-'));
const browser = spawn(process.env.P15_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', [
  '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', '--autoplay-policy=no-user-gesture-required',
  '--user-data-dir=' + profile, 'about:blank'
], { windowsHide: true, stdio: 'ignore' });
const origin = 'http://127.0.0.1:5173';
const sharedGeneration = process.argv.includes('--b');
const portablePackageTransfer = process.argv.includes('--c1');
const library = portablePackageTransfer ? 'prolingo_text_library_d3b_qa_a41_c1_fixture'
  : sharedGeneration ? 'prolingo_text_library_d3b_qa_a41_b_fixture' : 'prolingo_text_library_d3b_qa_a41_a_fixture';
const targetUrl = origin + '/?qa=book-qa&db=' + library;
let socket;
const poll = async (read, label, ms = 20000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const result = await read();
    if (result) return result;
    await delay(75);
  }
  throw new Error('Timed out: ' + label);
};

async function checkHf1(evaluate, wait, bytes) {
  const fixture = await evaluate(`(async () => {
    const connection = fixtureBook();
    const body = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const heading = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const { getTextStructuredSegmentSpeakerId } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const doc = resolveTextLibraryDocumentTree(connection.session.getSnapshot(), connection.session.getState().view.selection.workspaceId);
    const card = doc.blocks.find(block => block.blockType === 'paragraph' && block.units.some(unit => unit.segments.filter(segment => segment.text?.trim()).length >= 2));
    const unit = card.units.find(unit => unit.segments.filter(segment => segment.text?.trim()).length >= 2);
    const options = { preferences: { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -20 } };
    const channels = { text: options, meaning: options };
    const voice = fixtureInventory[0];
    const approved = ({ channel, profile }) => channel === 'text' ? {
      identity: voice, method: 'confirmed', providerVoiceId: profile.voiceId
    } : undefined;
    const recipe = { name: 'HF1', policy: ['auto', 'alternative-local', 'skip'], ...body.captureBookBodyPackageProfiles(doc, channels, approved),
      heading: heading.captureBookHeadingPackageProfiles(doc, channels) };
    recipe.exceptions = [];
    recipe.heading.text.heading = { mode: 'follow-narrator' };
    const primary = recipe.narrator.text.split;
    primary.alternatives = [{ ...primary.profile, rate: 10 }];
    const packageId = crypto.randomUUID();
    const receipt = await connection.session.dispatch({ type: 'document.update', payload: { id: doc.id, audioPackage: {
      action: 'create', workspaceUid: doc.uid, packageId, recipe
    } } }, { expectedRevision: connection.session.getState().revision });
    if (!receipt.ok) throw new Error(receipt.error.message);
    const saved = resolveTextLibraryDocumentTree(connection.session.getSnapshot(), doc.id);
    const packageContext = { packageId, workspaceUid: doc.uid, revision: 1 };
    const slots = unit.segments.filter(segment => segment.text?.trim());
    const entries = slots.map((segment, index) => body.getBookSplitPlaybackRequests(saved, card, segment, 'text', { ...options, packageContext })[index === 0 ? 0 : 1]);
    const blob = new Blob([Uint8Array.fromBase64(${JSON.stringify(bytes)})], { type: 'audio/mpeg' });
    await connection.audio.submit(entries.map(entry => ({ ...entry, blob })));
    const title = heading.planBookAtomicPlayback(saved, null, 'mainTitle', 'text', { ...options, packageContext })[0];
    const scene = doc.blocks.find(block => block.blockType === 'conversation');
    const speakerId = scene.segments.map(getTextStructuredSegmentSpeakerId).find(Boolean);
    const speaker = { scope: 'speaker', speakerId, channel: 'text' };
    const setPlayback = async patch => (await connection.packages.updatePlayback(doc.uid, patch)).value;
    const scoped = await setPlayback({ packageId, policies: [{ ...speaker, policy: 'custom-tts' }], tts: [{ ...speaker, rate: 1.3 }] });
    let headingLocked = false;
    try { await setPlayback({ tts: [...scoped.tts, { scope: 'heading', channel: 'text', rate: 1.1 }] }); }
    catch (error) { headingLocked = /locked/u.test(error.message); }
    const prepare = connection.audio.prepareFullUnit;
    connection.audio.prepareFullUnit = async (...args) => {
      const result = await prepare(...args);
      window.fixtureHf1UnitReason = result.reason;
      return result;
    };
    return { scope: { blockId: card.id, unitId: unit.id }, uid: doc.uid, missingText: slots[1].text, titleRate: title.descriptor.rate,
      titleVoice: title.descriptor.voiceId, speakerRate: scoped.tts[0].rate, headingLocked };
  })()`);
  assert.equal(fixture.titleRate, -20);
  assert.equal(fixture.titleVoice, 'en-GB-SoniaNeural');
  console.log('PASS HF1 RF02 native typed save resolves a linked Main Title from the package Narrator');
  assert.equal(fixture.speakerRate, 1.3);
  assert(fixture.headingLocked);
  console.log('PASS HF1 RF03 connection allows Custom TTS for one Speaker and keeps Heading locked');
  await evaluate("fixtureReader('onPlaybackRepresentationModeChange')('full'); true");
  await wait("fixtureReader('playbackRepresentationMode') === 'full'", 'Full playback selected');
  await evaluate(`fixtureReader('onPlayUnit')(${JSON.stringify(fixture.scope)}); true`);
  await wait("window.fixtureHf1UnitReason === 'higher-priority-tts'", 'Full Unit deferred to Split');
  await wait(`fixtureSpeech.some(item => item.text.trim() === ${JSON.stringify(fixture.missingText.trim())})`, 'missing Sentence spoken through Split');
  await wait("fixturePlayer().transport.phase === 'idle'", 'Split playback finished');
  await evaluate(`fixtureBook().packages.updatePlayback(${JSON.stringify(fixture.uid)}, { policy: 'alternative-local' })`);
  await evaluate(`fixtureReader('onPlayUnit')(${JSON.stringify(fixture.scope)}); true`);
  await wait("fixturePlayer().nowPlaying.source === 'unit-composition'", 'authorized local alternatives compose');
  console.log('PASS HF1 RF01 Learn uses Split with TTS first and composes a Full Unit when alternatives come first');
}

try {
  const port = await poll(async () => {
    try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\s+/u)[0]; }
    catch { return null; }
  }, 'Edge DevTools');
  const targets = await fetch('http://127.0.0.1:' + port + '/json/list').then(response => response.json());
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let sequence = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const reply = JSON.parse(data);
    const complete = pending.get(reply.id);
    if (complete) { pending.delete(reply.id); complete(reply); }
  });
  const call = async (method, params = {}) => {
    const id = ++sequence;
    const reply = await new Promise(resolve => { pending.set(id, resolve); socket.send(JSON.stringify({ id, method, params })); });
    if (reply.error) throw new Error(reply.error.message);
    return reply.result;
  };
  const evaluate = async expression => {
    const reply = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
    return reply.result.value;
  };
  const wait = (expression, label) => poll(() => evaluate(expression), label);
  await call('Page.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.fixtureProps = (selector, prop) => {
      const node = document.querySelector(selector);
      let fiber = node?.[Object.keys(node).find(key => key.startsWith('__reactFiber$'))];
      if (fiber?.alternate) {
        let root = fiber;
        while (root.return) root = root.return;
        if (root.stateNode?.current !== root) fiber = fiber.alternate;
      }
      while (fiber && !Object.hasOwn(fiber.memoizedProps ?? {}, prop)) fiber = fiber.return;
      return fiber?.memoizedProps?.[prop];
    };
    window.fixtureBook = () => fixtureProps('[data-book-qa-indicator]', 'bookQaConnection');
    window.fixturePlayer = () => fixtureProps('[data-global-player]', 'readPlayer')();
    window.fixtureReader = prop => fixtureProps('[data-text-structured-player]', prop);
    window.fixtureNativeSpeech = window.speechSynthesis;
    window.fixtureSpeech = [];
    window.fixtureInventory = [{ voiceURI: 'fixture:sonia', name: 'Fixture Sonia', lang: 'en-GB' }];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      speaking: false, paused: false, pending: false, getVoices: () => window.fixtureInventory,
      speak(utterance) {
        window.fixtureSpeech.push({ voice: utterance.voice?.voiceURI ?? null, rate: utterance.rate, text: utterance.text });
        utterance.onstart?.();
        setTimeout(() => utterance.onend?.(), 120);
      },
      cancel() {}, pause() {}, resume() {}
    } });
  ` });
  const connect = async label => {
    await call('Page.navigate', { url: targetUrl });
    await wait("Boolean(document.querySelector('input[aria-label=\"Opt in to isolated Book QA storage\"]'))", 'Book QA opt-in');
    await evaluate(`(() => {
      const input = document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]');
      if (!input.checked) input.click();
      return true;
    })()`);
    await wait(`[...document.querySelectorAll('button')].some(button => button.textContent.trim() === ${JSON.stringify(label)} && !button.disabled)`, label);
    await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)}).click()`);
    await wait("Boolean(window.fixtureBook?.()?.packages && document.querySelector('[data-text-structured-player]'))", 'connected Book workspace');
  };
  await connect('Initialize A2 demo library');
  const bytes = (await readFile(new URL('../a1b-1a/tone-440.mp3', import.meta.url))).toString('base64');
  if (portablePackageTransfer) {
    const checks = await evaluate(`(async () => (await import('/scripts/fixtures/book-qa/a41-c1-browser-probe.js'))
      .checkPortablePackageTransfer(fixtureBook(), ${JSON.stringify(bytes)}))()`);
    for (const label of checks) console.log('PASS C1', label);
  } else if (sharedGeneration) {
    const checks = await evaluate(`(async () => (await import('/scripts/fixtures/book-qa/a41-b-browser-probe.js'))
      .checkSharedGeneration(fixtureBook(), ${JSON.stringify(bytes)}))()`);
    for (const label of checks) console.log('PASS B', label);
  } else if (process.argv.includes('--hf1')) await checkHf1(evaluate, wait, bytes);
  else {
  const receipt = await evaluate(`(async () => {
    const b = fixtureBook();
    const body = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const heading = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const before = b.session.getSnapshot();
    const doc = resolveTextLibraryDocumentTree(before, b.session.getState().view.selection.workspaceId);
    const paragraph = doc.blocks.find(block => block.blockType === 'paragraph');
    const conversation = doc.blocks.find(block => block.blockType === 'conversation');
    const options = { preferences: { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -20, edgePitch: 0 } };
    const channels = { text: options, meaning: options };
    const syntheticVoice = { voiceURI: 'fixture:sonia', name: 'Fixture Sonia', lang: 'en-GB' };
    const mapping = ({ channel, profile }) => channel === 'text' ? { identity: syntheticVoice, method: 'confirmed', providerVoiceId: profile.voiceId } : undefined;
    const recipe = { name: 'Fixture package', policy: 'auto', ...body.captureBookBodyPackageProfiles(doc, channels, mapping),
      heading: heading.captureBookHeadingPackageProfiles(doc, channels, mapping) };
    const narrator = recipe.narrator.text.split;
    narrator.alternatives = [{ ...narrator.profile, rate: 10 }];
    const packageId = crypto.randomUUID(), copy = crypto.randomUUID();
    const dispatch = (values, expectedRevision = b.session.getState().revision) => b.session.dispatch({
      type: 'document.update', payload: { id: doc.id, audioPackage: { workspaceUid: doc.uid, packageId, ...values } }
    }, { expectedRevision });
    const revision = b.session.getState().revision;
    const created = await dispatch({ action: 'create', recipe }, revision);
    const staleText = await dispatch({ action: 'update', recipe, expectedRecipeRevision: 1 }, revision);
    const staleRecipe = await dispatch({ action: 'update', recipe, expectedRecipeRevision: 2 });
    const duplicate = await dispatch({ action: 'duplicate', expectedRecipeRevision: 1, recipe: { packageId: copy, name: 'Inspection copy' } });
    b.packages.list(doc.uid).find(item => item.packageId === copy);
    const inspectedWithoutActivation = b.packages.getPlayback(doc.uid).value.packageId === null;
    const edited = await dispatch({ action: 'update', expectedRecipeRevision: 1, recipe });
    const deleted = await dispatch({ action: 'delete', packageId: copy, expectedRecipeRevision: 1 });
    const sameOwners = JSON.stringify(before.segments.map(row => [row.id, row.uid])) === JSON.stringify(b.session.getSnapshot().segments.map(row => [row.id, row.uid]));
    const context = { workspaceUid: doc.uid, packageId, revision: 2 };
    const saved = resolveTextLibraryDocumentTree(b.session.getSnapshot(), doc.id);
    const split = body.getBookBodyGenerationRequests(saved, paragraph, 'text', { segment: paragraph.segments[0], options: { ...options, packageContext: context } })[0];
    const inputs = body.getBookBodyGenerationRequests(saved, conversation, 'text', { options: { ...options, packageContext: context } });
    const alternatives = body.getBookSplitPlaybackRequests(saved, paragraph, paragraph.segments[1], 'text', {
      ...options, packageContext: { ...context, playback: { policy: 'alternative-local' } }
    });
    const blob = new Blob([Uint8Array.fromBase64(${JSON.stringify(bytes)})], { type: 'audio/mpeg' });
    await b.audio.submit([split, alternatives[1], ...inputs].map(entry => ({ ...entry, blob })));
    const full = body.getBookConversationFullRequest(saved, conversation, 'text', { ...options, packageContext: context });
    await b.audio.generate([full]);
    await b.packages.updatePlayback(doc.uid, { packageId, rates: [{ scope: 'global', channel: 'text', rate: 1.2 }] });
    await b.packages.updatePlayback(doc.uid, { source: 'tts-only' });
    let locked = false;
    try { await b.packages.updatePlayback(doc.uid, { packageId: null }); } catch { locked = true; }
    await b.packages.updatePlayback(doc.uid, { source: 'local' });
    return { created: created.ok, staleText: staleText.error?.code, staleRecipe: staleRecipe.error?.code,
      duplicate: duplicate.ok, edited: edited.ok, deleted: deleted.ok, sameOwners, inspectedWithoutActivation, locked,
      workspaceId: doc.id, workspaceUid: doc.uid, cardId: paragraph.id, cardUid: paragraph.uid, sceneId: conversation.id,
      first: paragraph.segments[0].id, missing: paragraph.segments[1].id, full: full.fingerprint, packageId, syntheticVoice };
  })()`);
  assert(receipt.created && receipt.duplicate && receipt.edited && receipt.deleted && receipt.sameOwners);
  assert.equal(receipt.staleText, 'STALE_RESULT');
  assert.equal(receipt.staleRecipe, 'STALE_AUDIO_PACKAGE');
  console.log('PASS A01 native CRUD, stale Text/recipe revisions and native identity preservation');
  assert(receipt.inspectedWithoutActivation && receipt.locked);
  await connect('Load / Connect existing v2 library');
  const durable = await evaluate(`(() => {
    const b = fixtureBook(), uid = ${JSON.stringify(receipt.workspaceUid)};
    return { list: b.packages.list(uid), playback: b.packages.getPlayback(uid).value };
  })()`);
  assert.equal(durable.list.length, 1);
  assert.equal(durable.list[0].revision, 2);
  assert.equal(durable.playback.packageId, receipt.packageId);
  assert.equal(durable.playback.rates[0].rate, 1.2);
  console.log('PASS A02 package and device-local selection survive actual reload, mode lock retains selection');

  const coverage = await evaluate(`(async () => {
    const b = fixtureBook(), data = ${JSON.stringify(receipt)};
    const result = await b.packages.verifyCoverage({
      packageId: data.packageId, recipeRevision: 2,
      expectedRevision: b.session.getState().revision, isCurrent: () => true,
      scope: { workspaceId: data.workspaceId, workspaceUid: data.workspaceUid, channels: ['text'] }
    });
    return result.slots.map(slot => ({ representation: slot.representation, exact: slot.generation,
      preferred: slot.preferred, blocker: slot.generationBlocker }));
  })()`);
  assert(coverage.some(slot => slot.representation === 'full-conversation' && slot.exact.status === 'ready' && slot.exact.fingerprint === receipt.full));
  assert(coverage.some(slot => slot.representation === 'main-title' && slot.exact && !slot.blocker));
  assert(coverage.some(slot => slot.representation === 'split' && slot.exact?.status === 'ready'));
  console.log('PASS A03 verified package-specific Split and Full coverage and Main Title target');

  await evaluate(`fixtureReader('onPlaybackRepresentationModeChange')('full'); true`);
  await wait("fixtureReader('playbackRepresentationMode') === 'full'", 'Full mode');
  await evaluate(`fixtureReader('onPlayCard')(${JSON.stringify(receipt.sceneId)}, { playbackChannelMode: 'text-only' }); true`);
  await wait(`fixturePlayer().nowPlaying.source === 'full-artifact' && fixturePlayer().nowPlaying.rate === 1.2`, 'exact Conversation Full at 1.2×');
  assert.equal(await evaluate('fixturePlayer().nowPlaying.actualRepresentation'), 'full');
  assert(await evaluate("fixturePlayer().nowPlaying.recordingProfiles.every(profile => profile.rate === -20)"));
  await evaluate("document.querySelector('[data-global-player] button[aria-label=\"Stop playback\"]').click()");
  await wait("fixturePlayer().transport.phase === 'idle'", 'stop Full Card');

  const nativeVoice = await evaluate(`(async () => {
    const b = fixtureBook(), data = ${JSON.stringify(receipt)};
    const React = (await import('/node_modules/.vite/deps/react.js')).default;
    const { createRoot } = (await import('/node_modules/.vite/deps/react-dom_client.js')).default;
    const Picker = (await import('/src/components/text/book/BookQaExactProfilePicker.jsx')).default;
    const native = fixtureNativeSpeech.getVoices()[0];
    const uncloneable = native || { name: 'Fixture uncloneable voice', callback() {} };
    let nativeUncloneable = false;
    try { structuredClone(uncloneable); } catch (error) { nativeUncloneable = error.name === 'DataCloneError'; }
    if (!nativeUncloneable) throw new Error('Fixture voice must exercise DataCloneError boundary');
    const real = b.audio.verifyProfileCatalog;
    let count = 0;
    b.audio.verifyProfileCatalog = async request => {
      const call = ++count;
      structuredClone(request.optionsByChannel);
      const result = await real(request);
      if (call === 1) {
        await new Promise(resolve => { window.fixtureReleaseCatalog = resolve; });
        return { ...result, profiles: [] };
      }
      return result;
    };
    const mount = document.createElement('div');
    document.body.append(mount);
    const root = createRoot(mount);
    window.fixtureRenderPicker = (open, rate) => root.render(React.createElement(Picker, {
      open, connection: b, scopeLabel: 'fixture', channel: 'text', workspace: { id: data.workspaceId, uid: data.workspaceUid },
      catalogScope: { workspaceId: data.workspaceId, workspaceUid: data.workspaceUid, cardId: data.cardId, cardUid: data.cardUid, channels: ['text'] },
      optionsFor: () => ({ browserVoices: [uncloneable], preferences: { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeRate: rate } }),
      onClose() {}
    }));
    fixtureRenderPicker(true, -20);
    return native ? { name: native.name } : null;
  })()`);
  await wait("typeof fixtureReleaseCatalog === 'function'", 'first picker catalog response held');
  await evaluate('fixtureRenderPicker(true, -19)');
  await wait("Boolean(document.querySelector('[data-book-qa-picker-profile-rate=\"-20\"]'))", 'replacement picker catalog');
  await evaluate('fixtureReleaseCatalog()');
  await delay(100);
  assert(await evaluate("Boolean(document.querySelector('[data-book-qa-picker-profile-rate=\"-20\"]')) && !document.querySelector('[data-book-qa-picker-error]')"));
  await evaluate('fixtureRenderPicker(false, 0)');
  console.log('PASS A06 picker serialization and stale-result fence, voice source:', nativeVoice?.name ?? 'synthetic uncloneable stand-in (no native voice)');

  const playMissing = () => evaluate(`fixtureReader('onPlaySegment')(${JSON.stringify(receipt.missing)}, 'text'); true`);
  const idle = () => wait("fixturePlayer().transport.phase === 'idle'", 'playback returns to idle');
  const baseline = await evaluate('fixtureSpeech.length');
  await playMissing();
  await wait(`fixtureSpeech.length === ${baseline + 1}`, 'exact same-voice TTS');
  const auto = await evaluate('fixtureSpeech.at(-1)');
  assert.equal(auto.voice, receipt.syntheticVoice.voiceURI);
  assert.equal(auto.rate, 0.96);
  await idle();
  await evaluate(`(() => { fixtureInventory = [{ ...fixtureInventory[0], voiceURI: 'fixture:wrong' }]; return true; })()`);
  await playMissing();
  await idle();
  assert.equal(await evaluate('fixtureSpeech.length'), baseline + 1);
  await evaluate(`(async () => {
    const b = fixtureBook(), data = ${JSON.stringify(receipt)};
    await b.packages.updatePlayback(data.workspaceUid, { policy: 'custom-tts',
      tts: [{ scope: 'global', channel: 'text', voice: fixtureInventory[0], rate: 1.4 }] });
    return true;
  })()`);
  await playMissing();
  await wait(`fixtureSpeech.length === ${baseline + 2}`, 'Custom TTS');
  assert.equal(await evaluate('fixtureSpeech.at(-1).rate'), 1.4);
  await idle();
  await evaluate(`fixtureBook().packages.updatePlayback(${JSON.stringify(receipt.workspaceUid)}, { policy: ['auto', 'alternative-local', 'skip'] })`);
  await playMissing();
  await wait("fixturePlayer().nowPlaying.source === 'generated' && fixturePlayer().nowPlaying.recordingProfiles?.[0].rate === 10",
    'verified alternative after unavailable Auto voice');
  assert.equal(await evaluate('fixturePlayer().nowPlaying.rate'), 1.2);
  await idle();
  await evaluate(`fixtureBook().packages.updatePlayback(${JSON.stringify(receipt.workspaceUid)}, { policy: 'skip' })`);
  await playMissing();
  await idle();
  assert.equal(await evaluate('fixtureSpeech.length'), baseline + 2);
  await evaluate(`(async () => {
    const b = fixtureBook(), data = ${JSON.stringify(receipt)}, packageId = crypto.randomUUID();
    const result = await b.session.dispatch({ type: 'document.update', payload: { id: data.workspaceId, audioPackage: {
      action: 'create', workspaceUid: data.workspaceUid, packageId, recipe: {
        name: 'All skipped fixture', policy: 'skip', narrator: {}, heading: {}, speakers: [], exceptions: []
      }
    }}}, { expectedRevision: b.session.getState().revision });
    if (!result.ok) throw new Error(result.error.message);
    await b.packages.updatePlayback(data.workspaceUid, { packageId });
    fixtureReader('onPlaybackFeelChange')({ repeatMode: 'loop' });
    return true;
  })()`);
  await wait("fixtureReader('playbackPreferences')?.repeatMode === 'loop'", 'repeat mode set');
  await evaluate("fixtureReader('onPlayDocument')(); true");
  await delay(200);
  await idle();
  assert.equal(await evaluate('fixtureSpeech.length'), baseline + 2);
  await evaluate(`fixtureBook().packages.updatePlayback(${JSON.stringify(receipt.workspaceUid)}, { packageId: ${JSON.stringify(receipt.packageId)} })`);
  console.log('PASS A04 simulated Auto and Custom speech rates, unavailable no substitution, direct Skip and all-skipped repeat');

  await evaluate(`(() => {
    const b = fixtureBook(), read = b.audio.readRuntime;
    b.audio.readRuntime = async (...args) => {
      const result = await read(...args);
      await new Promise(resolve => { window.fixtureReleasePlayback = resolve; });
      return result;
    };
    fixtureReader('onPlaySegment')(${JSON.stringify(receipt.first)}, 'text');
    return true;
  })()`);
  await wait("typeof fixtureReleasePlayback === 'function'", 'old package read held');
  await evaluate(`fixtureBook().packages.updatePlayback(${JSON.stringify(receipt.workspaceUid)}, { packageId: null })`);
  await wait("fixturePlayer().transport.phase === 'idle'", 'package selection invalidates playback');
  await evaluate('fixtureReleasePlayback()');
  await delay(100);
  assert.equal(await evaluate('fixturePlayer().nowPlaying.precision'), 'none');
  await evaluate(`(async () => {
    const b = fixtureBook(), data = ${JSON.stringify(receipt)};
    await b.packages.updatePlayback(data.workspaceUid, { packageId: data.packageId });
    window.fixtureReleasePlayback = null;
    return true;
  })()`);
  await evaluate(`fixtureReader('onPlaySegment')(${JSON.stringify(receipt.first)}, 'text'); true`);
  await wait("typeof fixtureReleasePlayback === 'function'", 'pre-save recording read held');
  const saved = await evaluate(`(async () => {
    const b = fixtureBook(), data = ${JSON.stringify(receipt)};
    const { packageId, workspaceUid, revision, ...recipe } = b.packages.list(data.workspaceUid).find(row => row.packageId === data.packageId);
    return (await b.session.dispatch({ type: 'document.update', payload: { id: data.workspaceId, audioPackage: {
      action: 'update', packageId, workspaceUid, expectedRecipeRevision: revision, recipe: { ...recipe, name: 'Saved during playback' }
    } } }, { expectedRevision: b.session.getState().revision })).ok;
  })()`);
  assert(saved);
  await idle();
  await evaluate('fixtureReleasePlayback()');
  await delay(100);
  assert.equal(await evaluate('fixturePlayer().nowPlaying.precision'), 'none');
  console.log('PASS A05 exact Full Card at 1.2× and stale in-flight preparation discarded after package switch and save');
  }
} finally {
  socket?.close();
  browser.kill();
}
