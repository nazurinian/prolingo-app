import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { createBookQaPackagePlaybackPreferences as current } from '../../../src/services/persistence/bookQaPackagePlaybackPreferences.js';

const servicePath = 'src/services/persistence/bookQaPackagePlaybackPreferences.js';
const moduleUrl = new URL(`../../../${servicePath}`, import.meta.url);
const preC1 = 'b3a94d82bbcdf4f1e0eaa2b01a49c822b790ee86';
const c1 = 'c5c018f6127162ed1059eebd7c40ca2f2cb3edb4';
const loadPinned = async sha => {
  // Load the real historical service. Its relative domain imports are unchanged
  // for these commits and resolve to the corresponding workspace modules.
  const source = execFileSync('git', ['show', `${sha}:${servicePath}`], {
    cwd: new URL('../../../', import.meta.url), encoding: 'utf8'
  }).replace(/from '(\.\.?\/[^']+)'/g, (_, relative) => `from '${new URL(relative, moduleUrl).href}'`);
  return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).createBookQaPackagePlaybackPreferences;
};
const old = await loadPinned(preC1);
const acceptedC1 = await loadPinned(c1);
const library = 'disposable-mixed-version-fixture';
const uid = 'workspace-a';
const otherUid = 'workspace-b';
const packageId = '8e10123a-15c9-47c8-9bb1-1b69a352670e';
const recipe = { packageId, revision: 1, name: 'Fixture Package', workspaceUid: uid,
  narrator: {}, heading: {}, speakers: [], exceptions: [], policy: 'custom-tts' };
const workspace = { uid, textLanguage: 'en', meaningLanguage: 'id',
  metadata: { bookAudioPackagesV1: { schemaVersion: 1, packages: [recipe] } } };
const voice = { voiceURI: 'fixture:sonia', name: 'Sonia', lang: 'en-GB' };
const entry = (channel = 'text', value = { voice }) => ({ type: 'set-entry', system: 'browser', arrangement: 'single',
  target: { scope: 'all', channel }, expected: null, value });
const rate = (channel, value) => ({ scope: 'global', channel, rate: value });
const key = (version, book = uid) => `prolingo-book-package-playback-v${version}:` + JSON.stringify([library, book]);

function fixture() {
  const records = new Map();
  const clients = [];
  const queues = new Map();
  const locks = {
    request(name, options, task) {
      const next = (queues.get(name) ?? Promise.resolve()).then(() => {
        options.signal?.throwIfAborted();
        return task();
      });
      queues.set(name, next.catch(() => {}));
      return next;
    }
  };
  const faults = { write: null };
  const create = (factory = current, usingLocks = locks, allowBrowserSpeed = false) => {
    const events = new EventTarget();
    const storage = () => ({
      getItem: address => records.get(address) ?? null,
      setItem(address, value) {
        if (address === faults.write) throw new Error('Fixture storage rejected the write');
        const oldValue = records.get(address) ?? null;
        if (oldValue === value) return;
        records.set(address, value);
        for (const client of clients) if (client.events !== events) {
          queueMicrotask(() => client.events.dispatchEvent(Object.assign(new Event('storage'), { key: address, oldValue, newValue: value })));
        }
      }
    });
    const service = factory({ library, allowBrowserSpeed, locks: usingLocks, storage, storageEvents: events,
      getWorkspace: id => id === uid ? workspace : id === otherUid ? { uid: id, textLanguage: 'en' } : null });
    clients.push({ service, events });
    return service;
  };
  return { create, records, faults, read: address => JSON.parse(records.get(address)), locks,
    dispose() { for (const { service } of clients) service.dispose(); } };
}

const seed = async (service, id = uid) => service.update(id, {
  ...(id === uid ? { packageId, tts: [{ scope: 'narrator', channel: 'text', voice }],
    policies: [{ scope: 'global', channel: 'text', policy: 'custom-tts' }] } : {}),
  rates: [rate('text', 1.4)]
});

test('D11 opts in under the same lock, preserves rollback and fences pinned HF1 and legacy writers', async t => {
  const f = fixture();
  t.after(f.dispose);
  const hf1 = await loadPinned('89f16f8ad188ffd574a4d486eb0d38f2afbe8e65');
  const older = f.create(hf1);
  const legacy = f.create(old);
  const newer = f.create(current, f.locks, true);
  const sibling = f.create(current, f.locks, true);
  const speed = (expected, text, meaning, linked = false) => ({ type: 'set-browser-speed', expected, value: { text, meaning, linked } });
  await seed(legacy);
  await older.updateOrdinary(uid, entry('text', { voice, rate: 0.8 }));
  const original = f.read(key(2));
  older.get(uid);
  sibling.get(uid);
  f.faults.write = key(2);
  await assert.rejects(newer.updateOrdinary(uid, speed(null, 1.2, 1.1)), { code: 'BOOK_AUDIO_PREFERENCE_WRITE_FAILED' });
  assert.deepEqual(f.read(key(2)), original);
  f.faults.write = null;

  await newer.updateOrdinary(uid, speed(null, 1.2, 1.1));
  const first = f.read(key(2));
  assert.deepEqual(first.rollback, original);
  assert.equal(first.schemaVersion, 3);
  assert.deepEqual(sibling.get(uid).value, first.preferences);
  assert.deepEqual(f.create(current, f.locks, true).get(uid).value, first.preferences);
  const lockless = f.create(current, null, true);
  assert.match(lockless.get(uid).warning, /read-only without Web Locks/u);
  await assert.rejects(lockless.updateOrdinary(uid, speed(first.preferences.ordinary.browser.speed, 1.5, 1.5, true)),
    { code: 'BOOK_AUDIO_PREFERENCES_UNAVAILABLE' });
  assert.match(older.get(uid).warning, /could not be read/u);
  const coldOlder = f.create(hf1);
  await assert.rejects(coldOlder.update(uid, { policy: 'skip' }), { code: 'BOOK_AUDIO_PREFERENCES_UNAVAILABLE' });
  await assert.rejects(older.updateOrdinary(uid, entry()), { code: 'BOOK_AUDIO_PREFERENCES_UNAVAILABLE' });
  await legacy.update(uid, { rates: [rate('text', 0.5)] });
  assert.deepEqual(f.read(key(2)), first);

  const expected = first.preferences.ordinary.browser.speed;
  const edits = await Promise.allSettled([newer.updateOrdinary(uid, speed(expected, 1.3, 1.3, true)),
    sibling.updateOrdinary(uid, speed(expected, 1.2, 1.5))]);
  assert.equal(edits[0].status, 'fulfilled');
  assert.equal(edits[1].reason.code, 'STALE_BOOK_ORDINARY_AUDIO');
  await sibling.update(uid, value => ({ rates: [...value.rates, rate('meaning', 1.6)] }));
  const committed = f.read(key(2));
  assert.deepEqual(committed.rollback, original);
  assert.deepEqual(committed.preferences.ordinary.browser.speed, { text: 1.3, meaning: 1.3, linked: true });
  assert.deepEqual(committed.preferences.ordinary.browser.single, original.preferences.ordinary.browser.single);
  assert.deepEqual(committed.preferences.rates, [rate('text', 1.4), rate('meaning', 1.6)]);
  f.faults.write = key(2);
  await assert.rejects(newer.updateOrdinary(uid, speed(committed.preferences.ordinary.browser.speed, 1.8, 1.3)), { code: 'BOOK_AUDIO_PREFERENCE_WRITE_FAILED' });
  assert.deepEqual(f.read(key(2)), committed);
  await assert.rejects(f.create().updateOrdinary(otherUid, speed(null, 1.5, 1.5, true)), { code: 'OUT_OF_SCOPE' });
  assert.equal(f.records.has(key(2, otherUid)), false);
});

test('pinned pre-C1 writer reproduces C1 loss under the shared lock', async t => {
  const f = fixture();
  t.after(f.dispose);
  const legacy = f.create(old);
  const before = f.create(acceptedC1);
  await seed(legacy);
  await before.updateOrdinary(uid, entry());
  assert.equal(f.read(key(1)).ordinary.browser.single.entries[0].value.voice.voiceURI, voice.voiceURI);
  assert.equal(f.read(key(1)).packageId, packageId);
  assert.match(legacy.reconcile(uid).warning, /Invalid saved/u);
  await legacy.update(uid, previous => ({ rates: [...previous.rates, rate('meaning', 1.1)] }));
  assert.equal(f.read(key(1)).ordinary, undefined);
  assert.equal(f.read(key(1)).packageId, null);
  assert.deepEqual(f.read(key(1)).rates, [rate('meaning', 1.1)]);
});

test('enrollment copies the latest legacy package settings, and both older writers are isolated afterwards', async t => {
  const f = fixture();
  t.after(f.dispose);
  const legacy = f.create(old);
  const unpatched = f.create(acceptedC1);
  const upgraded = f.create();
  const sibling = f.create();
  await seed(legacy);
  await seed(legacy, otherUid);
  const unrelated = f.records.get(key(1, otherUid));
  assert.equal(upgraded.get(uid).value.rates[0].rate, 1.4);
  await upgraded.protectExisting(otherUid);
  assert.equal(f.records.get(key(1, otherUid)), unrelated);
  assert.equal(f.records.has(key(2, otherUid)), false);

  // The upgraded tab already read V1. Enrollment still takes the latest
  // legacy preferences under the shared lock, including a concurrent write.
  await legacy.update(uid, { rates: [rate('text', 1.6)], policy: 'alternative-local' });
  const enrollmentSource = f.records.get(key(1));
  sibling.get(uid);
  await upgraded.updateOrdinary(uid, entry());
  const enrolled = f.read(key(2));
  assert.equal(enrolled.schemaVersion, 2);
  assert.equal(enrolled.preferences.packageId, packageId);
  assert.equal(enrolled.preferences.policy, 'alternative-local');
  assert.deepEqual(enrolled.preferences.rates, [rate('text', 1.6)]);
  assert.equal(f.records.get(key(1)), enrollmentSource);
  assert.equal(sibling.get(uid).value.ordinary.browser.single.entries.length, 1);
  assert.equal(legacy.reconcile(uid).warning, null);

  await legacy.update(uid, { packageId: null, rates: [rate('text', 0.7)], policy: 'skip' });
  await unpatched.updateOrdinary(uid, entry('text', { voice, rate: 0.8 }));
  assert.equal(f.read(key(1)).ordinary.browser.single.entries[0].value.rate, 0.8);
  assert.deepEqual(f.read(key(2)), enrolled);

  // Subsequent package writes on the current app use the protected snapshot.
  await sibling.update(uid, value => ({ rates: [...value.rates, rate('meaning', 1.2)] }));
  const reloaded = f.create().get(uid).value;
  assert.equal(reloaded.packageId, packageId);
  assert.deepEqual(reloaded.rates, [rate('text', 1.6), rate('meaning', 1.2)]);
  assert.deepEqual(reloaded.tts, enrolled.preferences.tts);
  assert.deepEqual(reloaded.policies, enrolled.preferences.policies);
  assert.deepEqual(reloaded.ordinary, enrolled.preferences.ordinary);
  assert.deepEqual(upgraded.get(uid).value, reloaded);
  assert.equal(f.records.get(key(1, otherUid)), unrelated);

  const results = await Promise.allSettled([
    sibling.updateOrdinary(uid, entry('text', { voice, rate: 1.1, pitch: 1 })),
    upgraded.updateOrdinary(uid, entry('text', { voice, rate: 1.2, pitch: 1 }))
  ]);
  assert(results.every(result => result.status === 'rejected' && result.reason.code === 'STALE_BOOK_ORDINARY_AUDIO'));
  const expected = enrolled.preferences.ordinary.browser.single.entries[0].value;
  const competing = await Promise.allSettled([
    sibling.updateOrdinary(uid, { ...entry('text', { voice, rate: 1.1 }), expected }),
    upgraded.updateOrdinary(uid, { ...entry('text', { voice, rate: 1.2 }), expected })
  ]);
  assert.equal(competing.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(competing.find(result => result.status === 'rejected').reason.code, 'STALE_BOOK_ORDINARY_AUDIO');
});

test('seals an existing C1 record without importing a plain V1 write that queued first', async t => {
  const f = fixture();
  t.after(f.dispose);
  const legacy = f.create(old);
  const before = f.create(acceptedC1);
  await seed(before);
  await before.updateOrdinary(uid, entry());
  const original = f.read(key(1));
  const upgraded = f.create();
  const earlier = legacy.update(uid, { rates: [rate('meaning', 1.2)] });
  const protect = upgraded.protectExisting(uid);
  await Promise.all([earlier, protect]);
  assert.deepEqual(f.read(key(2)).preferences, original);
  assert.equal(f.read(key(1)).ordinary, undefined);
  assert.deepEqual(f.read(key(1)).rates, [rate('meaning', 1.2)]);
  assert.deepEqual(f.create().get(uid).value, original);
});

test('failed enrollment and protected writes preserve previously valid bytes', async t => {
  const f = fixture();
  t.after(f.dispose);
  const before = f.create(acceptedC1);
  const upgraded = f.create();
  await seed(before);
  const legacy = f.records.get(key(1));
  f.faults.write = key(2);
  await assert.rejects(upgraded.updateOrdinary(uid, entry()), { code: 'BOOK_AUDIO_PREFERENCE_WRITE_FAILED' });
  assert.equal(f.records.get(key(1)), legacy);
  assert.equal(f.records.has(key(2)), false);
  assert.equal(upgraded.reconcile(uid).value.ordinary, undefined);

  await before.updateOrdinary(uid, entry());
  const c1Raw = f.records.get(key(1));
  await upgraded.protectExisting(uid);
  assert.equal(f.records.get(key(1)), c1Raw);
  assert.equal(f.records.has(key(2)), false);
  assert.match(upgraded.get(uid).warning, /could not be protected/u);
  assert.equal(upgraded.get(uid).value.ordinary.browser.single.entries.length, 1);

  f.faults.write = null;
  await upgraded.protectExisting(uid);
  const good = f.records.get(key(2));
  assert.deepEqual(f.read(key(2)).preferences, JSON.parse(c1Raw));
  f.faults.write = key(2);
  await assert.rejects(upgraded.update(uid, { policy: 'skip' }), { code: 'BOOK_AUDIO_PREFERENCE_WRITE_FAILED' });
  assert.equal(f.records.get(key(2)), good);
  assert.equal(f.records.get(key(1)), c1Raw);
});

test('an invalid protected record and a lockless protected session both fail closed', async t => {
  const f = fixture();
  t.after(f.dispose);
  const legacy = f.create(old);
  const upgraded = f.create();
  await seed(legacy);
  await upgraded.updateOrdinary(uid, entry());
  const withoutLock = f.create(current, null);
  assert.match(withoutLock.get(uid).warning, /read-only without Web Locks/u);
  await assert.rejects(withoutLock.update(uid, { policy: 'skip' }), { code: 'BOOK_AUDIO_PREFERENCES_UNAVAILABLE' });
  assert.equal(withoutLock.get(uid).value.packageId, packageId);
  const goodLegacy = f.records.get(key(1));
  const unsupported = '{"schemaVersion":3,"preferences":{}}';
  f.records.set(key(2), unsupported);
  const reopened = f.create();
  assert.match(reopened.get(uid).warning, /could not be read/u);
  assert.equal(reopened.get(uid).value.packageId, null);
  await assert.rejects(reopened.update(uid, { policy: 'skip' }), { code: 'BOOK_AUDIO_PREFERENCES_UNAVAILABLE' });
  assert.equal(f.records.get(key(1)), goodLegacy);
  assert.equal(f.records.get(key(2)), unsupported);
  assert.equal(upgraded.reconcile(uid).value.packageId, packageId);
});
