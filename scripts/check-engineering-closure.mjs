import assert from 'node:assert/strict';
import { captureProgressBackup, persistPreparedProgressRestore, readProgressPair, noteProgressFailure } from '../src/services/progress/progressBackupService.js';
import { withTableWriter } from '../src/services/persistence/tableWriter.js';
import { MASTERY_STORAGE_KEY } from '../src/services/progress/masteryPersistenceService.js';

let tail = Promise.resolve();
const locks = { request(name, operation) {
  assert.equal(name, 'prolingo-table-writer');
  const result = tail.then(operation);
  tail = result.catch(() => {});
  return result;
} };
Object.defineProperty(globalThis.navigator, 'locks', { value: locks, configurable: true });
function memory() {
  const data = new Map();
  return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) };
}
{
  const storage = memory();
  const pair = { masteryByVocabId: { T1: 'MASTERED' }, activityByVocabId: { OTHER: { studyCount: 2, firstStudiedAt: 1, lastStudiedAt: 3 } } };
  const stale = readProgressPair(storage);
  const save = withTableWriter(() => persistPreparedProgressRestore({ storage, ...pair }));
  const exported = JSON.parse((await captureProgressBackup(storage, 'test')).content);
  assert.ok((await save).saved);
  assert.notDeepEqual(stale, readProgressPair(storage));
  for (const key in pair) assert.deepEqual(exported[key], pair[key]);
  noteProgressFailure(storage);
  await assert.rejects(captureProgressBackup(storage), /prior progress/);
  await assert.rejects(captureProgressBackup(null));
  for (const raw of ['', '{', '{"schemaVersion":1,"masteryByVocabId":{"A":"bad"}}']) {
    storage.setItem(MASTERY_STORAGE_KEY, raw);
    await assert.rejects(captureProgressBackup(storage));
  }
  for (const broken of [false, true]) {
    const db = memory();
    db.setItem(MASTERY_STORAGE_KEY, 'original');
    let writes = 0;
    const write = db.setItem;
    db.setItem = (...args) => {
      if (++writes === 2 || (broken && writes > 2)) throw Error('quota');
      write(...args);
    };
    const result = persistPreparedProgressRestore({ storage: db, ...pair });
    assert.equal(result.rolledBack, !broken);
    if (broken) await assert.rejects(captureProgressBackup(db), /recovery/);
    else assert.equal(db.getItem(MASTERY_STORAGE_KEY), 'original');
  }
  console.log('C1a checkpoint, queue, validation and rollback passed');
}

import { readDeliveryHistory, updateDeliveryHistory, AUDIO_DOWNLOAD_HISTORY_KEY } from '../src/services/persistence/audioDownloadHistoryService.js';
{
  const storage = memory();
  const deliver = (mapKey, mode = 'table') => updateDeliveryHistory(storage, { type: 'record', records: [{ mapKey, mode }] });
  await Promise.all([deliver('a'), deliver('b'), deliver('c', 'text')]);
  assert.equal(Object.keys(readDeliveryHistory(storage)).length, 3);
  await Promise.all([updateDeliveryHistory(storage, { type: 'clear-table' }), deliver('d')]);
  assert.deepEqual(Object.keys(readDeliveryHistory(storage)), ['text:c', 'table:d']);
  storage.setItem(AUDIO_DOWNLOAD_HISTORY_KEY, '{');
  await assert.rejects(deliver('e'));
  assert.equal(storage.getItem(AUDIO_DOWNLOAD_HISTORY_KEY), '{');
  console.log('C1b concurrent delivery and scoped reset passed');
}

import { verifyBookCompletion, requireBookRoute } from '../src/services/persistence/bookReadAuthority.js';
import { executeStructuredTextRuntimeAudioPlaybackService as play } from '../src/services/playback/textStructuredAudioRuntimeService.js';
{
  const route = { library: 'A', generation: 1 };
  let active = route, pending = null, snapshotFingerprint = 'S', current = true;
  const verify = () => verifyBookCompletion(async () => {
    requireBookRoute({ active, pending }, route);
    return { snapshotFingerprint };
  }, 'S', () => { if (!current) throw Error('superseded'); });
  await verify();
  for (const change of [() => { snapshotFingerprint = 'T'; }, () => { active = { ...route, generation: 2 }; },
    () => { pending = {}; }, () => { current = false; }]) {
    active = route; pending = null; current = true; snapshotFingerprint = 'S';
    await verify();
    const result = await play({ url: 'mock', verifyStart: verify, waitWhilePaused: change,
      playbackSessionRef: { current: 1 }, stopSignalRef: { current: false } });
    assert.equal(result.status, 'stale');
  }
  console.log('C2 final observation after pause, route change, pending restore and cancellation passed');
}

import { createRecordingUrls } from '../src/services/audio/bookRecordingUrls.js';
{
  const pool = createRecordingUrls({ entries: 2, bytes: 4 });
  const prepare = (n, text = 'xx') => pool.prepare(n, new Blob([text]));
  const next = prepare('next');
  const main = prepare('main')(), sample = prepare('main')();
  assert.equal(main.url, sample.url);
  for (let i = 0; i < 5; i++) prepare(i)().release();
  assert.equal(pool.usage().leases, 2);
  assert.equal(pool.usage().entries, 2);
  const pending = next();
  pool.invalidate();
  assert.equal(next(), null);
  main.release(); main.release();
  assert.equal(pool.usage().leases, 2);
  assert.equal(await (await fetch(sample.url)).text(), 'xx');
  pending.release();
  const large = prepare('large', 'oversize')();
  large.release();
  assert.equal(pool.usage().bytes, 2);
  pool.dispose();
  assert.equal(await (await fetch(sample.url)).text(), 'xx');
  sample.release();
  assert.equal(pool.usage().bytes, 0);
  await assert.rejects(fetch(sample.url));
  console.log('C3 leased, deferred, over-budget, invalidated and disposed resources passed');
}

import { registerWork, prepareDeparture } from '../src/services/navigation/departure.js';
{
  let stops = 0, busy = true, revision = 1;
  const removePlayer = registerWork(() => ({ question: 'stop', commit: () => stops++ }));
  const removeTransfer = registerWork(() => ({ busy, token: revision, question: 'files' }));
  assert.equal(prepareDeparture('environment', () => assert.fail('busy must veto first')), null);
  busy = false;
  assert.equal(prepareDeparture('environment', q => q !== 'files'), null);
  const stale = prepareDeparture('environment', () => true);
  revision++;
  assert.equal(stale(), false);
  assert.equal(stops, 0);
  const commit = prepareDeparture('environment', () => true);
  assert.ok(commit());
  assert.equal(commit(), false);
  assert.equal(stops, 1);
  removeTransfer(); removePlayer();
  console.log('C4 coordinated busy, cancellation, stale consent and exactly-once commit passed');
}

import { createNavigationAdapter, resolvePath } from '../src/services/navigation/navigationPath.js';
function fixture() {
  const events = new EventTarget();
  const rows = [{ prolingo: { epoch: 'old', index: 5, mode: 'text', path: ['old'] } }];
  let i = 0, mode = 'table', nodes = [], fault, warnings = 0, closes = 0, veto = false;
  function step(delta) {
    if (rows[i + delta]) {
      i += delta;
      if (fault !== 'silent') events.dispatchEvent(new Event('popstate'));
    }
  }
  events.history = {
    get state() { return rows[i]; },
    pushState(s) { if (fault === 'write') throw Error('blocked'); rows.splice(++i, Infinity, s); },
    replaceState(s) { rows[i] = s; },
    go(d) {
      if (fault === 'throw') throw Error('inactive');
      if (fault !== 'drop') step(d);
    }
  };
  const api = createNavigationAdapter({
    browser: events, timeout: 5, warn: () => warnings++,
    read: () => ({ nodes, mode }), dismiss() { closes++; if (!veto) nodes.pop(); },
    reopen(kind, scope, id) { nodes.push({ kind, id }); return true; },
    navigate(next) { if (veto) return false; return () => { mode = next; nodes = []; return true; }; }
  });
  api.sync();
  assert.equal(rows[0].prolingo.path.length, 0);
  return { api, rows, step, add(kind) { nodes.push({ kind, id: crypto.randomUUID() }); api.sync(); },
    close() { nodes.pop(); api.sync(); }, fault: value => { fault = value; }, veto: b => { veto = b; },
    foreign() { rows[i] = null; events.dispatchEvent(new Event('popstate')); },
    info: () => [i, nodes.length, closes, warnings] };
}
{
  const values = ['naming', 'preset', 'studio', 'sidebar'].map(kind => ({ kind }));
  assert.deepEqual(resolvePath(values).map(n => n.kind), ['sidebar', 'studio', 'preset', 'naming']);
  const f = fixture();
  f.add('sidebar'); f.add('studio');
  for (let i = 0; i < 100; i++) f.api.sync();
  assert.equal(f.rows.length, 3);
  f.veto(true); f.step(-1); assert.deepEqual(f.info(), [2,2,1,0]);
  f.veto(false); f.step(-2); assert.deepEqual(f.info(), [1,1,2,0]);
  f.step(1); assert.deepEqual(f.info(), [2,2,2,0]);
  f.add('confirmation'); f.step(-1); f.step(1);
  assert.equal(f.info()[1], 2);
  f.api.dispose();
  for (const failure of ['throw','drop','foreign','write']) {
    const trial = fixture();
    trial.add('sidebar');
    trial.fault(failure);
    if (failure === 'foreign') trial.foreign();
    else if (failure === 'write') trial.add('data');
    else trial.close();
    await new Promise(r => setTimeout(r, 12));
    assert.equal(trial.info()[3], 1);
    assert.equal(trial.api.visit(() => true), true);
    trial.api.dispose();
  }
  const silent = fixture();
  silent.add('sidebar'); silent.fault('silent');
  let silentCommit = false;
  silent.api.visit(() => { silentCommit = true; });
  await new Promise(r => setTimeout(r, 12));
  assert.equal(silentCommit, false);
  silent.api.dispose();
  const late = fixture();
  late.add('sidebar'); late.fault('drop');
  let committed = false;
  late.api.visit(() => { committed = true; });
  await new Promise(r => setTimeout(r, 12));
  late.step(-1);
  assert.equal(committed, false);
  late.api.dispose();
  console.log('C5 path order, reload, veto, jump, forward, timeout, late, thrown and foreign navigation passed');
}

import { createStorageMonitor } from '../src/services/persistence/storageMonitor.js';
import { classifyRetained } from '../src/services/persistence/storageInspection.js';
import { inspectProLingoStorage } from '../src/services/persistence/storageSafetyService.js';
{
  const keys = ['other', 'gemini_api_key', 'prolingo:startup-preferences:v1', 'pronunciation_decks'];
  const accessed = [];
  const storage = { length: keys.length, key: i => keys[i], getItem(k) {
    accessed.push(k);
    if (k === keys[3]) throw Error('sensitive');
    return 'private';
  } };
  const inspected = inspectProLingoStorage({ storage });
  assert.equal(inspected.status, 'partial');
  assert.equal(inspected.snapshot.safety, null);
  assert.equal(inspected.snapshot.categories.preferences.keyCount, 1);
  assert.deepEqual(accessed, keys.slice(2));
  assert.equal(inspectProLingoStorage({ storage: { get length() { throw Error(); } } }).status, 'storage_unavailable');
  let finish;
  const monitor = createStorageMonitor({ storage: () => storage, estimate: async () => ({ status: 'unsupported', usage: null, quota: null }),
    staging: () => new Promise(resolve => { finish = resolve; }) });
  const summary = monitor.refresh('table');
  assert.equal(monitor.refresh('table'), summary);
  const snapshot = await summary;
  assert.ok(Object.isFrozen(snapshot.rows[0]));
  assert.equal(snapshot.status, 'partial');
  assert.equal(snapshot.rows[0].bytes, null);
  assert.doesNotMatch(JSON.stringify(snapshot), /private|sensitive|pronunciation_decks/);
  assert.equal((await monitor.refresh('origin')).originEstimate.usage, null);
  const scan = monitor.refresh('table', { detail: 'active-checkpoint' });
  await Promise.resolve();
  monitor.invalidate('table');
  finish({});
  assert.equal((await scan).status, 'stale');
  assert.equal(monitor.getSnapshot('table').status, 'stale');
  assert.equal((await monitor.refresh('book', { signal: AbortSignal.abort() })).status, 'cancelled');
  const library = 'prolingo_book_library_v2_' + crypto.randomUUID();
  const counts = classifyRetained(new Map([[library, 2], ['prolingo_book_library_v2_unknown', 2]]), { active: { library } });
  assert.equal(counts.activeLibrary, 1);
  assert.equal(counts.unclassified, 1);
  assert.equal(counts.activeAudio, 0);
  console.log('C8a partial, denied, no credentials, stale scan, unknown size and retained classification passed');
}

{
  const pool = createRecordingUrls();
  const prepare = pool.prepare('x', new Blob(['12']));
  prepare().release();
  pool.prepare('y', new Blob(['abc']))().release();
  const monitor = createStorageMonitor({ storage: () => assert.fail('no storage during trim') });
  const owner = { session: { subscribe() {} }, audio: { subscribeCoverage() {}, planIdleRecordings: pool.planIdle,
    usage: () => ({ recordings: pool.usage() }) } };
  const unbind = monitor.bindBook({ connection: owner });
  const fresh = await monitor.refresh('book');
  const plan = monitor.planTrim('book', ['recordings', 'units', 'user data'], fresh.epoch);
  assert.equal(plan.blocked.protectedIds, 2);
  assert.equal(plan.reclaimableBytes, 5);
  const active = prepare();
  const report = await monitor.trimIdle(plan);
  assert.deepEqual([report.released, report.bytes, report.skipped.leased], [1, 3, 1]);
  assert.equal(await (await fetch(active.url)).text(), '12');
  assert.equal((await monitor.trimIdle(plan)).status, 'invalid');
  active.release();
  const stale = monitor.planTrim('book', ['recordings'], report.snapshot.epoch);
  unbind();
  assert.equal((await monitor.trimIdle(stale)).status, 'stale');
  assert.equal(pool.usage().entries, 1);
  pool.dispose();
  console.log('C8b one-use plan, protected IDs, acquired after plan, stale connection and no storage passed');
}

import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { createTextDataManagementSession } from '../src/services/textDataManagementSession.js';
{
  const { snapshot, ids } = createJourneyToLondonFixture();
  const session = createTextDataManagementSession({ snapshot, selection: { workspaceId: ids.documentId } });
  const first = session.getState();
  for (const segment of snapshot.segments.slice(0, 12)) {
    assert.ok(session.navigate({ workspaceId: ids.documentId, segmentId: segment.id }));
    assert.equal(session.getState().view.workspace, first.view.workspace);
    assert.equal(session.getState().view.selection.segmentId, segment.id);
  }
  assert.equal(session.getState().revision, first.revision + 12);
  assert.equal(first.view.selection.segmentId, undefined);
  assert.equal(session.navigate({ workspaceId: ids.documentId, segmentId: 'missing' }), false);
  session.navigate({});
  assert.equal(session.getState().view.workspace, null);
  session.dispose();
  console.log('C9 immutable same-workspace projection reuse, revision, bad selection and catalog return passed');
}

import { createBookUnitCompositionCache } from '../src/services/audio/bookQaUnitCompositionCache.js';
import { inspectBookStorage, inspectTableStaging } from '../src/services/persistence/storageInspection.js';
{
  const cache = createBookUnitCompositionCache();
  const prepared = await cache.prepare('one', 8, () => new Blob(['unit']));
  const cached = await cache.prepare('one', 8, () => assert.fail('unnecessary rebuild'));
  const lease = prepared.acquire();
  cache.invalidate();
  assert.equal(cached.acquire(), null);
  assert.equal(cache.usage().retiredBytes, 4);
  assert.equal(cache.usage().leasedBytes, 4);
  lease.release();
  assert.equal(cache.usage().entries, 0);

  let opens = 0;
  globalThis.indexedDB = { databases: async () => [], open() { opens++; throw Error(); } };
  Object.defineProperty(navigator, 'locks', { value: {
    request(name, options, work) { assert.equal(options.ifAvailable, true); return work({}); }
  }, configurable: true });
  assert.equal((await inspectTableStaging()).table.count, 0);
  assert.equal((await inspectBookStorage()).active, 0);
  await assert.rejects(inspectBookStorage({}, () => assert.fail('no route')), { status: 'unavailable' });
  assert.equal(opens, 0);
  delete globalThis.indexedDB;
  Object.defineProperty(navigator, 'locks', { value: locks, configurable: true });
  console.log('C10 Unit lease accounting and zero opens for absent stores passed');
}
