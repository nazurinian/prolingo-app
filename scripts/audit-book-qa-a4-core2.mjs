import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { resolveBookPlaybackIntent, bookStepIdentity, resolveBookStepDelay, BOOK_TIMING_DEFAULTS } from '../src/domain/text/bookPlaybackDomain.js';
import { getBookBodyGenerationRequests } from '../src/domain/text/bookQaBodyAudioDomain.js';
import { applyBookQaAudioOperation } from '../src/domain/text/bookQaAudioDomain.js';
import { applyTextDataManagementCommand } from '../src/domain/text/textDataManagementDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../src/domain/text/bookQaRecordedProfileDomain.js';
import { planBookAtomicGeneration, planBookAtomicPlayback } from '../src/domain/text/bookQaHeadingAudioDomain.js';
import { bookUnitRuntimeCacheKey, selectBookUnitRuntimeInputs, verifyBookUnitListeningZipEligibility } from '../src/services/audio/bookQaUnitPlaybackService.js';
import { createBookUnitCompositionCache } from '../src/services/audio/bookQaUnitCompositionCache.js';
import { executeStructuredTextPlaybackSessionService, readBookTransportTarget } from '../src/services/playback/textStructuredPlaybackSessionService.js';

const fixture = createJourneyToLondonFixture();
const loadTree = snapshot => resolveTextLibraryDocumentTree(snapshot, fixture.ids.documentId);
const doc = loadTree(fixture.snapshot);
const [paragraph, scene] = doc.blocks;
const [unit, secondUnit] = paragraph.units;
const firstSentence = unit.segments[0], secondSentence = unit.segments[1];
const options = { audioSourceMode: 'local-first', globalRate: 1, preferences: {
  edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0
} };
const plan = (command, sequence = 'text-meaning', representation = 'full', interaction = {}, tree = doc) =>
  resolveBookPlaybackIntent({ documentTree: tree, command, interaction, preferences: { playbackChannelMode: sequence, playbackRepresentationMode: representation } });
const entries = planned => planned.entries.filter(item => item.kind !== 'heading');
const unitCommand = { scope: 'unit', blockId: paragraph.id, unitId: unit.id };
const from = (start, boundary) => ({ scope: 'from-here', startSegmentId: start.id, boundary });
const render = (segment, extra = {}, channel = 'text') => getBookBodyGenerationRequests(doc, paragraph, channel, {
  segment, options: { preferences: { ...options.preferences, ...extra } }
})[0];

test('Full planning uses complete authored Units or Cards and keeps partial, one-shot and Split scopes bounded', () => {
  for (const [sequence, ordered] of [['text-only', ['text']], ['meaning-only', ['meaning']],
    ['text-meaning', ['text', 'meaning']], ['meaning-text', ['meaning', 'text']]]) {
    const full = entries(plan(unitCommand, sequence));
    assert.deepEqual(full.map(row => row.channel), ordered);
    assert(full.every(row => row.kind === 'full-unit' && row.unit.uid === unit.uid));
    assert(entries(plan(unitCommand, sequence, 'split')).every(row => row.kind === 'split' && row.item.unitId === unit.id));
  }
  assert(entries(plan({ scope: 'unit', blockId: scene.id, unitId: scene.units[0].id })).every(row => row.unit.kind === 'turn'));
  assert(entries(plan(from(firstSentence, 'card'))).every(row => row.kind === 'full' && row.cardId === paragraph.id));
  assert(entries(plan(from(firstSentence, 'unit'))).every(row => row.kind === 'full-unit' && row.unitId === unit.id));
  const partial = entries(plan(from(secondSentence, 'document')));
  assert.equal(partial[0].item.id, secondSentence.id);
  assert(partial.some(row => row.kind === 'full-unit' && row.unitId === secondUnit.id));
  assert(partial.some(row => row.kind === 'full' && row.cardId === scene.id));
  assert(!entries(plan(from(secondSentence, 'unit'))).some(row => row.kind !== 'split' || row.item.unitId !== unit.id));
  assert(entries(plan(from(secondUnit.segments[0], 'card'))).every(row => row.kind === 'full-unit' && row.unitId === secondUnit.id));
  const single = plan({ scope: 'segment', startSegmentId: firstSentence.id, channel: 'meaning' }, 'text-only');
  assert.deepEqual(entries(single).map(row => [row.kind, row.item.id, row.channel]), [['split', firstSentence.id, 'meaning']]);
  assert.equal(single.repeatLimit, 1);
  const blank = structuredClone(doc);
  for (const row of blank.blocks[0].segments.filter(row => row.unitId === unit.id)) row.meaning = '';
  assert.deepEqual(entries(plan(unitCommand, 'meaning-text', 'full', {}, blank)).map(row => row.channel), ['text']);
});

test('Heading source modes require the Global pin for Custom Local', () => {
  const base = planBookAtomicGeneration(doc, null, 'mainTitle', 'text', options.preferences);
  const headingDoc = base ? doc : { ...doc, metadata: { ...doc.metadata, bookMainTitleV1: { mode: 'workspace-name' } } };
  const pinned = planBookAtomicGeneration(headingDoc, null, 'mainTitle', 'text', options.preferences);
  const pin = getBookRecordedProfileFromDescriptor(pinned.descriptor);
  const priority = { channels: { text: [{ ...pin, rate: 20 }] } };
  const requests = (mode, globalRecordedPins) => planBookAtomicPlayback(headingDoc, null, 'mainTitle', 'text', {
    ...options, audioSourceMode: mode, globalPlaybackOrder: priority, globalRecordedPins
  });
  assert.equal(requests('local-first')[0].descriptor.rate, 20);
  assert.deepEqual(requests('custom-local'), []);
  assert.equal(requests('custom-local', { text: pin })[0].fingerprint, pinned.fingerprint);
  assert.deepEqual(requests('tts-only', { text: pin }), []);
});

const fixtureBlob = new Blob([await readFile(new URL('./fixtures/a1b-1a/tone-440.mp3', import.meta.url))], { type: 'audio/mpeg' });
const digest = createHash('sha256').update(Buffer.from(await fixtureBlob.arrayBuffer())).digest('hex');
const binary = { format: 'mp3', sampleRate: 24000, bytes: fixtureBlob.size, digest };
const defaults = unit.segments.map(row => render(row));
const variants = [{ edgeRate: 20 }, { edgePitch: 10 }, { edgeTextVoiceId: 'en-US-AnaNeural' }].map(extra => render(firstSentence, extra));
const committed = applyBookQaAudioOperation(fixture.snapshot, [...defaults, ...variants].map(entry => ({ ...entry, binary })), 40).snapshot;
const choose = (records = committed, settings = options, extra = {}) => {
  const tree = loadTree(records), block = tree.blocks[0];
  return selectBookUnitRuntimeInputs({ snapshot: records, doc: tree, block, unit: block.units[0], channel: 'text', options: settings,
    assertCurrent() {}, read: async () => ({ status: 'ready', blob: fixtureBlob }), ...extra });
};
const setting = (values, snapshot = committed) => applyTextDataManagementCommand(snapshot, {
  type: 'block.update', payload: { id: paragraph.id, cardAudioProfile: { workspaceUid: doc.uid, cardUid: paragraph.uid,
    changes: [{ channel: 'text', values }] } }
}, { bookAuthoring: true, boundary: 'disposable', permissions: ['content'], selection: { workspaceId: doc.id } }).snapshot;

test('Runtime input selection uses exact priorities, byte failures and strict pin with no unrelated substitution', async () => {
  const profile = entry => getBookRecordedProfileFromDescriptor(entry.descriptor);
  const [fast, pitched, ana] = variants;
  for (const entry of [fast, pitched, ana]) {
    const source = setting({ playbackPriority: [profile(entry), profile(defaults[0])] });
    const outcome = await choose(source);
    assert.equal(outcome.status, 'eligible');
    assert.equal(outcome.inputs[0].fingerprint, entry.fingerprint);
    assert(outcome.inputs.every(row => row.binary.digest === digest));
    assert.equal(outcome.profiles.length, 2);
    const corrupt = await choose(source, options, { read: async request => request.fingerprint === entry.fingerprint
      ? { status: 'corrupt' } : { status: 'ready', blob: fixtureBlob } });
    assert.equal(corrupt.inputs[0].fingerprint, defaults[0].fingerprint);
  }
  const pinned = setting({ localProfile: profile(ana) });
  const missing = await choose(pinned, { ...options, audioSourceMode: 'custom-local' });
  assert.equal(missing.status, 'unavailable-recording');
  assert.equal(missing.segmentId, secondSentence.id);
  const incompatible = setting({ localProfile: { ...profile(ana), schemaVersion: 99 } });
  assert.equal((await choose(incompatible, { ...options, audioSourceMode: 'custom-local' })).status, 'incompatible-recording');
  assert.equal((await choose(pinned, { ...options, audioSourceMode: 'tts-only' }, { read() { assert.fail('Unexpected byte read'); } })).status, 'source-disabled');
});

test('Uniform rate never enters cache identity and ZIP still rejects stored non-1× speed', async () => {
  const keys = [];
  for (const rate of [1, 0.9, 1.2]) {
    const stored = rate === 1 ? committed : setting({ playbackRate: rate });
    const result = await choose(stored);
    assert.equal(result.rate, rate);
    assert.deepEqual(stored.audioVariants, committed.audioVariants);
    keys.push(bookUnitRuntimeCacheKey({ doc, block: paragraph, unit, channel: 'text', inputs: result.inputs }));
    const tree = loadTree(stored);
    const zip = await verifyBookUnitListeningZipEligibility({ snapshot: stored, doc: tree, block: tree.blocks[0], unit: tree.blocks[0].units[0],
      channel: 'text', options, read: async () => ({ status: 'ready' }) });
    assert.equal(zip.status, rate === 1 ? 'eligible' : 'unsupported-unit-rate');
  }
  assert.equal(new Set(keys).size, 1);
  assert.equal((await choose(committed, options, { resolveRate: ({ segment }) => segment.id === firstSentence.id ? 0.9 : 1.2 })).status, 'unequal-speed');
  assert.equal((await choose(committed, options, { inspectDuration: async () => 61 })).status, 'resource-limit');
});

test('Runtime cache bounds reservations and holds active leases through eviction, invalidation and disposal', async () => {
  const revoked = [];
  let count = 0;
  const cache = createBookUnitCompositionCache({ limits: { bytes: 16, entries: 2 },
    createUrl: () => 'url-' + ++count, revokeUrl: url => revoked.push(url) });
  const build = bytes => async () => new Blob([new Uint8Array(bytes)]);
  const a = await cache.prepare('a', 8, build(8));
  const lease = a.acquire();
  assert.equal((await cache.prepare('a', 8, () => assert.fail('Cache hit decoded again'))).status, 'ready');
  assert.equal((await cache.prepare('b', 8, build(8))).status, 'ready');
  assert.equal((await cache.prepare('c', 8, build(8))).status, 'ready');
  assert.equal(cache.usage().entries, 2);
  assert.deepEqual(revoked, []);
  assert.equal((await cache.prepare('oversize', 17, build(17))).status, 'resource-limit');
  cache.invalidate();
  assert.equal(cache.usage().bytes, 8);
  assert.deepEqual(revoked, []);
  assert.equal(a.acquire(), null);
  cache.dispose();
  assert.deepEqual(revoked, []);
  lease.release();
  lease.release();
  assert.deepEqual(revoked, [lease.url]);
  assert.equal(cache.usage().bytes, 0);
});

test('Cache limits entries independently, rejects concurrent builds and cleans failures and cancellation', async () => {
  const cache = createBookUnitCompositionCache({ limits: { bytes: 32, entries: 1 }, createUrl: () => 'one', revokeUrl() {} });
  let finish;
  const running = cache.prepare('in-flight', 10, () => new Promise(resolve => { finish = resolve; }));
  assert.equal(cache.usage().reservedBytes, 10);
  assert.equal((await cache.prepare('overlap', 4, () => assert.fail())).status, 'resource-limit');
  cache.cancelPending();
  finish(new Blob(['old']));
  assert.equal((await running).status, 'discarded');
  assert.equal(cache.usage().bytes, 0);
  assert.equal((await cache.prepare('failed', 8, () => { throw new Error('Decoder rejected'); })).status, 'composition-failed');
  const lease = (await cache.prepare('a', 8, async () => new Blob(['one']))).acquire();
  assert.equal((await cache.prepare('b', 8, async () => new Blob(['two']))).status, 'resource-limit');
  lease.release();
  assert.equal((await cache.prepare('b', 8, async () => new Blob(['two']))).status, 'ready');
});

const execute = (planned, playFullUnit, start = null, usePlanTiming = false) => {
  let execution, view = {};
  const played = [], cursor = { current: null }, token = { current: 1 }, stopped = { current: false };
  const actual = () => {
    cursor.current.acceptStarted();
    const { pass, step } = cursor.current.book.cursor;
    played.push([pass, step.kind, step.channel, step.item?.id ?? null]);
  };
  const stop = () => { stopped.current = true; token.current++; cursor.current.book.unitWork?.controller.abort(); };
  const noop = () => {};
  executeStructuredTextPlaybackSessionService({
    documentTree: doc, bookPlan: usePlanTiming ? planned
      : { ...planned, timing: Object.fromEntries(Object.keys(BOOK_TIMING_DEFAULTS).map(key => [key, 0])) },
    bookContentStamp: 'ready', readBookContentStamp: () => 'ready', bookStart: start,
    safePlayTransition: (run, owner) => { cursor.current = owner; execution = run(); },
    playbackContextRef: cursor, playbackSessionRef: token, stopSignalRef: stopped, pauseStateRef: { current: false }, silentAudioRef: {},
    waitWhilePaused: noop, readUnitView: () => view,
    setIsPlaying: noop, setIsPaused: noop, setPlayingContext: noop, setPlayingIndex: noop, setCurrentIndex: noop, setSpeakingPart: noop,
    playFullUnit: (step, guards) => playFullUnit(step, guards, actual), playStructuredChannel: actual, forceStopAll: stop
  });
  return { execution, played, cursor, stop, changeView: () => { view = {}; }, supersede: () => { token.current++; } };
};

test('Transport preserves Unit repeat and retained Step, and expands fallback once to actual bounded Sentences', async () => {
  const planned = plan(unitCommand, 'text-meaning', 'full', { unit: { repeat: 'twice' } });
  const book = { plan: planned, expanded: new Map(), cursor: { pass: 0, index: 0, step: planned.entries[0] } };
  assert.equal(readBookTransportTarget(book, 'prev'), null);
  assert.equal(readBookTransportTarget(book, 'next').pass, 1);
  book.cursor.pass = 1;
  assert.equal(readBookTransportTarget(book, 'next'), null);
  const active = execute(planned, async (step, _, actual) => { actual(); return { status: 'played' }; },
    { pass: 1, index: 1, step: planned.entries[1] });
  await active.execution;
  assert.deepEqual(active.played, [[1, 'full-unit', 'meaning', null]]);
  const fallback = execute(planned, async (step, _, actual) => {
    if (step.channel === 'text') return { status: 'fallback' };
    actual(); return { status: 'played' };
  });
  await fallback.execution;
  assert.deepEqual(fallback.played.filter(row => row[0] === 0).map(row => row.slice(1)),
    [...unit.segments.map(row => ['split', 'text', row.id]), ['full-unit', 'meaning', null]]);
  const resumed = execute(planned, async (step, _, actual) => { actual(); return { status: 'played' }; },
    { pass: 1, index: 0, step: { kind: 'split', item: secondSentence, channel: 'text' } });
  await resumed.execution;
  assert.deepEqual(resumed.played[0], [1, 'split', 'text', secondSentence.id]);
});

test('Stop, superseding token and changed view prevent late composition fallback', async () => {
  const planned = plan(unitCommand, 'text-only');
  for (const change of ['stop', 'supersede', 'changeView']) {
    let finish, awaiting;
    const began = new Promise(resolve => { awaiting = resolve; });
    const running = execute(planned, async (_step, guards) => {
      awaiting(guards);
      return new Promise(resolve => { finish = resolve; });
    });
    const guards = await began;
    running[change]();
    assert.equal(guards.isCurrent(), false);
    if (change === 'stop') assert(guards.signal.aborted);
    finish({ status: 'fallback' });
    await running.execution;
    assert.deepEqual(running.played, []);
  }
});

test('Seven-edge timing retains Unit, Card, channel and repeat precedence for mixed representations', () => {
  const [en, id] = entries(plan(unitCommand));
  const next = entries(plan({ scope: 'unit', blockId: paragraph.id, unitId: secondUnit.id }))[0];
  const timing = BOOK_TIMING_DEFAULTS;
  const fallback = { ...en, kind: 'split', unitFallback: true, item: firstSentence };
  assert.equal(bookStepIdentity(en), bookStepIdentity(id));
  assert.equal(resolveBookStepDelay(en, id, timing), timing.channelDelayMs);
  assert.equal(resolveBookStepDelay(fallback, id, timing), timing.channelDelayMs);
  assert.equal(resolveBookStepDelay(en, next, timing), timing.unitDelayMs);
  assert.equal(resolveBookStepDelay(en, { ...fallback, item: secondUnit.segments[0], unitId: secondUnit.id }, timing), timing.unitDelayMs);
  assert.equal(resolveBookStepDelay(en, { kind: 'full', cardId: scene.id }, timing), timing.cardDelayMs);
  assert.equal(resolveBookStepDelay({ kind: 'full', cardId: scene.id }, en, timing), timing.cardDelayMs);
  assert.equal(resolveBookStepDelay(en, en, timing, true), timing.repeatDelayMs);
});

test('Actual executor consumes the planned channel edge once when Full Unit expands to Split', async ({ mock }) => {
  const planned = plan(unitCommand, 'text-meaning', 'full', { unit: { repeat: 'twice' } });
  const timing = { ...planned.timing, channelDelayMs: 150, segmentDelayMs: 50 };
  const waits = [];
  const timer = mock.method(globalThis, 'setTimeout', (finish, delay) => { waits.push(delay); queueMicrotask(finish); });
  try {
    const run = execute({ ...planned, timing }, async (step, _guards, actual) => {
      if (step.channel === 'meaning') return { status: 'fallback' };
      actual();
      return { status: 'played' };
    }, null, true);
    await run.execution;
    const count = unit.segments.filter(item => item.meaning.trim()).length;
    assert.equal(waits.reduce((sum, delay) => sum + delay, 0), 2 * (150 + (count - 1) * 50) + timing.repeatDelayMs);
    assert.equal(run.played.filter(([, kind]) => kind === 'full-unit').length, 2);
  } finally { timer.mock.restore(); }
});
