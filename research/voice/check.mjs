import assert from 'node:assert/strict';
import { candidates } from './catalog.mjs';
import { openLedger } from './ledger.mjs';
import { makeQueue } from './queue.mjs';
import { londonPlan } from './london.mjs';
import { inspectPcmWav, wavFromPcm } from './audio.mjs';
import { exportEvidence, importEvidence } from './evidence.mjs';
import { comparisonRows } from './ui/statistics.js';

assert.deepEqual(candidates.slice(0, 35).map(row => Number(row.id)), Array.from({ length: 35 }, (_, index) => index + 1));
for (const language of ['en', 'id']) {
  assert.equal(londonPlan({ scope: 'all', language, representation: 'split' }).length, 37);
  assert.equal(londonPlan({ scope: 'all', language, representation: 'unit' }).length, 11);
}
const ledger = openLedger(':memory:');
const reopened = openLedger(':memory:');
const queue = makeQueue(ledger, () => ({ reason: null }));
const options = { configs: ['kokoro-webgpu-fp32'], scope: 'quick', language: 'en', representation: 'split' };
assert.equal(queue.plan(options).filter(row => row.state === 'queued').length, 4);
assert.equal(makeQueue(ledger, () => ({ reason: 'Disk assets missing' })).plan(options)
  .filter(row => row.state === 'unsupported').length, 4);
assert.equal(queue.plan({ ...options, language: 'id' }).filter(row => row.state === 'unsupported').length, 4);
const run = queue.create(options);
const task = queue.next();
assert.equal(queue.next(), null);
queue.interrupt(true);
assert.equal(ledger.list('attempt').at(-1).state, 'interrupted');
assert.throws(() => queue.claimed(task.id, task.lease), /lease ended/);
queue.control(run.id, 'resume');
const next = queue.next();
assert.equal(next.id, task.id);
assert.equal(next.attempt, 2);
const sentinelPcm = Buffer.alloc(8);
sentinelPcm.writeInt16LE(900, 2);
const wav = wavFromPcm(sentinelPcm, 24000);
const validate = async bytes => {
  const { pcm: _pcm, ...metrics } = inspectPcmWav(bytes);
  return metrics;
};
assert.throws(() => inspectPcmWav(wav.subarray(0, 45)), /truncated/i);
const published = queue.publish(next.id, next.lease, wav, await validate(wav));
assert.equal(published.state, 'valid');
assert.equal(queue.plan(options)[0].state, 'cached');
assert.equal(queue.plan({ ...options, mode: 'regenerate' })[0].state, 'queued');
assert.equal(queue.plan({ ...options, voices: { 'kokoro-webgpu-fp32': { Narrator: 'bf_isabella' } } })[0].state, 'queued');
queue.control(run.id, 'cancel');
assert.equal(queue.summarize(run).counts.cancelled, 3);
const clip = ledger.get('clip', published.clip);
ledger.event('judgment', { model: clip.identity.config, language: 'en', value: 'pass', quality: 4, clip: clip.id });
const archive = Buffer.from(await (await exportEvidence(ledger, run.id)).arrayBuffer());
const imported = await importEvidence(reopened, archive, validate);
assert.equal(imported.audio, 1);
assert.equal(reopened.list('judgment')[0].imported, true);
assert.deepEqual(reopened.original(clip.digest), wav);
assert.equal((await importEvidence(reopened, archive, validate)).added, 0);
assert.equal((await importEvidence(ledger, archive, validate)).conflict, 0);
const corrupt = Buffer.from(archive);
corrupt[100] ^= 1;
await assert.rejects(importEvidence(reopened, corrupt, validate));
assert.equal(makeQueue(reopened, () => ({})).next(), null);
const model = { id: 'sample', host: 'native', runtime: 'CPU', voices: [['voice','Voice','en']] };
const unqualified = comparisonRows({ configurations: [model], clips: [], attempts: [], runs: [], judgments: [], dispositions: [], installations: [] },
  'en', 'local', 'split', { speed: 2 }, 'speed')[0];
assert.equal(unqualified.score, null);
assert.equal(unqualified.speed, null);
ledger.close();
reopened.close();
console.log('PASS: catalog, 96 London targets, queue leases/restart, cancellation, cache identity, PCM, scoped ZIP round trip, archive review provenance and unknown rankings.');
