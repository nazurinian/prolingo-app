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
