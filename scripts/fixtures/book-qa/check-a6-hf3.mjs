import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { Server } from 'node:http';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { MsEdgeTTS } from 'msedge-tts';
import { createJourneyToLondonFixture } from '../uat4/journey-to-london.js';
import { applyBookQaAudioOperation, readBookAudioBinding } from '../../../src/domain/text/bookQaAudioDomain.js';
import { getBookBodyGenerationRequests } from '../../../src/domain/text/bookQaBodyAudioDomain.js';
import { canonicalJsonStringify } from '../../../src/domain/text/textCanonicalFingerprintDomain.js';
import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { digestBookAudioBytes } from '../../../src/services/audio/bookQaAudioBytes.js';

const audioBytes = await readFile(new URL('../a1b-1a/tone-440.mp3', import.meta.url));
// Three whole MP3 frames. A valid-looking prefix can still be incomplete synthesis.
const prefix = audioBytes.subarray(0, 288);
const voice = 'en-GB-SoniaNeural';
const truncation = () => new Error('Stream closed before the synthesis completed (no turn.end received). The audio is likely truncated.');

test('A6-HF3 Edge synthesis keeps transport failure out of audio storage', { timeout: 15000 }, async t => {
  let server, upstream;
  const listen = Server.prototype.listen;
  const bind = t.mock.method(Server.prototype, 'listen', function () {
    server = this;
    return listen.call(this, 0, '127.0.0.1');
  });
  t.mock.method(MsEdgeTTS.prototype, 'setMetadata', async () => {});
  t.mock.method(MsEdgeTTS.prototype, 'toStream', text => {
    const stream = upstream = new PassThrough();
    setImmediate(() => {
      if (text === 'complete') stream.end(audioBytes);
      else if (text === 'fail before headers') stream.destroy(truncation());
      else stream.write(prefix);
    });
    return { audioStream: stream };
  });
  try {
    await import('../../../server.js');
  } finally {
    bind.mock.restore();
  }
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  if (!server.listening) await once(server, 'listening');
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/tts';
  const request = (text, signal = AbortSignal.timeout(5000)) => fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice }), signal
  });

  await t.test('successful synthesis returns the complete MP3', async () => {
    const response = await request('complete');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'audio/mpeg');
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), audioBytes);
  });

  await t.test('failure before headers returns the structured HTTP 500', async () => {
    const response = await request('fail before headers');
    assert.equal(response.status, 500);
    assert.match(response.headers.get('content-type'), /^application\/json/);
    const result = await response.json();
    assert.equal(result.code, 'EDGE_TTS_UPSTREAM_ERROR');
    assert.equal(result.details, truncation().message);
  });

  await t.test('one delivered chunk followed by a failure rejects the HTTP body read', async () => {
    const response = await request('fail after headers');
    assert.equal(response.status, 200);
    const reader = response.body.getReader();
    const first = await reader.read();
    assert.equal(first.done, false);
    assert.deepEqual(Buffer.from(first.value), prefix);
    upstream.destroy(truncation());
    await assert.rejects(reader.read(), TypeError);
  });

  await t.test('failed Book generation for a new profile cannot stage or replace a valid recording', async sub => {
    const fixture = createJourneyToLondonFixture();
    const workspace = resolveTextLibraryDocumentTree(fixture.snapshot, fixture.ids.documentId);
    const card = workspace.blocks.find(block => block.blockType === 'paragraph');
    const entry = edgeRate => getBookBodyGenerationRequests(workspace, card, 'text', {
      segment: card.segments[0], options: { preferences: { edgeTextVoiceId: voice, edgeRate } }
    })[0];
    const existing = entry(0), pending = entry(10);
    assert.notEqual(existing.fingerprint, pending.fingerprint);
    const binary = { format: 'mp3', sampleRate: 24000, bytes: audioBytes.length, digest: await digestBookAudioBytes(audioBytes) };
    const snapshot = applyBookQaAudioOperation(fixture.snapshot, [{ ...existing, binary }]).snapshot;
    const snapshotFingerprint = canonicalJsonStringify(snapshot);
    const recording = new Blob([audioBytes], { type: 'audio/mpeg' });
    const stage = sub.mock.fn(() => assert.fail('Failed synthesis reached staging'));
    const commit = sub.mock.fn(() => assert.fail('Failed synthesis reached commit'));
    const publish = sub.mock.fn(() => assert.fail('Failed synthesis published a snapshot'));
    sub.mock.module('../../../src/services/persistence/bookQaAudioStagingService.js', {
      namedExports: { createBookQaAudioStaging: () => ({
        name: 'rf11-fixture', listJobs: async () => [], stage,
        read: async key => key === existing.fingerprint
          ? { status: 'ready', id: 'existing-fixture-audio', binary, blob: recording } : { status: 'missing' }
      }) }
    });
    const persistence = await import('../../../src/services/persistence/textDataManagementPersistenceService.js');
    sub.mock.module('../../../src/services/persistence/textDataManagementPersistenceService.js', {
      namedExports: { ...persistence, createDisposableBookAudioCommitter: () => commit }
    });
    sub.mock.getter(navigator, 'locks', () => ({
      request: async (_name, _options, run) => run()
    }));
    const fetchHttp = fetch;
    const client = sub.mock.method(globalThis, 'fetch', async (url, options) => {
      assert.equal(url, '/api/tts');
      const response = await fetchHttp(endpoint, options);
      const stream = upstream;
      setImmediate(() => stream.destroy(truncation()));
      return response;
    });
    const { createBookQaAudioSession } = await import('../../../src/services/bookQaAudioSessionService.js');
    const session = createBookQaAudioSession({
      library: 'prolingo_text_library_d3b_qa_rf11_fixture',
      loadState: async () => ({ snapshot, snapshotFingerprint, metaRecords: [] }),
      getSnapshot: () => snapshot, getRevision: () => 1,
      publish, blockWrites: () => assert.fail('Failed synthesis fenced the library'),
      assertWritable() {}, assertReadable() {}
    });
    sub.after(() => session.dispose());

    await assert.rejects(session.generate([pending]), TypeError);
    assert.equal(client.mock.callCount(), 3, 'Existing generation retry limit');
    for (const spy of [stage, commit, publish]) assert.equal(spy.mock.callCount(), 0);
    assert.equal(canonicalJsonStringify(snapshot), snapshotFingerprint);
    assert.equal(readBookAudioBinding(snapshot, pending).status, 'other-profile');
    assert.deepEqual((await session.readRuntime(existing, { withUrl: false })).binary, binary);
    assert.deepEqual(Buffer.from(await recording.arrayBuffer()), audioBytes);
  });

  await t.test('client abort detaches and drains upstream safely', async sub => {
    const controller = new AbortController();
    const closed = new Promise(resolve => server.once('request', (_req, res) => res.once('close', resolve)));
    const response = await request('cancel after headers', AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]));
    const reader = response.body.getReader();
    assert.deepEqual(Buffer.from((await reader.read()).value), prefix);
    const stream = upstream;
    const unpipe = sub.mock.method(stream, 'unpipe');
    controller.abort();
    await assert.rejects(reader.read(), { name: 'AbortError' });
    await closed;
    assert(unpipe.mock.callCount() > 0);
    assert.equal(stream.destroyed, false);
    assert.equal(stream.readableFlowing, true);
    const ended = once(stream, 'end', { signal: AbortSignal.timeout(3000) });
    stream.end(audioBytes.subarray(prefix.length));
    await ended;
    assert.deepEqual(Buffer.from(await (await request('complete')).arrayBuffer()), audioBytes);
  });
});
