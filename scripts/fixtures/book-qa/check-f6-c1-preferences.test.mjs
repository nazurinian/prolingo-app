import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyBookOrdinaryPlaybackCommand, readBookOrdinaryRuntime, resolveBookOrdinaryLive
} from '../../../src/domain/text/bookQaOrdinaryPlaybackDomain.js';
import { createBookQaPackagePlaybackPreferences } from '../../../src/services/persistence/bookQaPackagePlaybackPreferences.js';

const book = { uid: 'book-a', textLanguage: 'en', meaningLanguage: 'id' };
const sonia = { voiceURI: 'fixture:sonia', name: 'Sonia', lang: 'en-GB' };
const hazel = { voiceURI: 'fixture:hazel', name: 'Hazel', lang: 'en-GB' };
const row = (voice, representation) => ({ scope: 'all', channel: 'text', representation, value: { voice } });
const replace = (expected, value) => ({
  type: 'replace-single-channel', system: 'browser', arrangement: 'single', channel: 'text', expected, value
});

test('Single Voice changes both representations atomically and preserves exact unavailable identity', () => {
  const original = [row(sonia, 'split'), row(sonia, 'full')];
  const first = applyBookOrdinaryPlaybackCommand(undefined, replace([], original), book);
  assert.equal(readBookOrdinaryRuntime(first), null);
  assert.throws(() => applyBookOrdinaryPlaybackCommand(first, replace(original, [row(sonia, 'split'), row(hazel, 'full')]), book), /Invalid ordinary/u);
  const options = applyBookOrdinaryPlaybackCommand(first, replace(original, [row(hazel, 'split'), row(hazel, 'full')]), book);
  assert.throws(() => applyBookOrdinaryPlaybackCommand(options, replace(original, []), book), { code: 'STALE_BOOK_ORDINARY_AUDIO' });
  const active = applyBookOrdinaryPlaybackCommand(options, { type: 'select-system', expected: null, value: 'browser' }, book);
  const resolve = (representation, inventory) =>
    resolveBookOrdinaryLive(readBookOrdinaryRuntime(active), book, { blockType: 'paragraph' }, null, 'text', representation, inventory, true);
  assert.equal(resolve('full', [hazel]).voice, hazel);
  assert.deepEqual(resolve('split', [sonia]), { status: 'unavailable', voice: null, identity: hazel, rate: undefined, pitch: undefined });
});

test('Memory-only mode is disclosed and cannot update durable or unrelated book settings', async () => {
  let writes = 0;
  const books = new Map([[book.uid, book], ['book-b', { ...book, uid: 'book-b' }]]);
  const create = () => createBookQaPackagePlaybackPreferences({
    library: 'disposable-unit-fixture', locks: null, getWorkspace: uid => books.get(uid), storageEvents: null,
    storage: () => ({ getItem: () => null, setItem: () => { writes++; } })
  });
  const service = create();
  const fresh = create();
  try {
    const patch = replace([], [row(sonia, 'split')]);
    const result = await service.updateOrdinary(book.uid, patch);
    assert.match(result.warning, /memory only/u);
    assert.equal(writes, 0);
    assert.equal(result.value.ordinary.browser.single.entries.length, 1);
    assert.equal(service.get('book-b').value.ordinary, undefined);
    assert.equal(fresh.get(book.uid).value.ordinary, undefined);
    await assert.rejects(service.updateOrdinary('wrong-owner', patch), /Book is unavailable/u);
  } finally {
    service.dispose();
    fresh.dispose();
  }
});
