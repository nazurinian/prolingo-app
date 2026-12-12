import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPersistentBookQaDemo } from './fixtures/book-qa/persistent-demo.js';
import { applyBookQaAudioOperation } from '../src/domain/text/bookQaAudioDomain.js';
import { getBookBodyGenerationRequests } from '../src/domain/text/bookQaBodyAudioDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../src/domain/text/bookQaRecordedProfileDomain.js';
import { applyTextLibraryCommand } from '../src/domain/text/textLibraryCommandDomain.js';
import { resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { captureBookGenerateMissing, planBookGenerateMissing } from '../src/services/audio/bookQaGenerateMissingService.js';

const snapshot = createPersistentBookQaDemo();
const tree = predicate => resolveTextLibraryDocumentTree(snapshot, snapshot.documents.find(predicate).id);
const mixed = tree(doc => doc.documentType === 'mixed' && doc.id === snapshot.activeDocumentId);
const paragraph = tree(doc => doc.documentType === 'paragraph');
const scene = tree(doc => doc.documentType === 'conversation');
const stress = tree(doc => doc.title.startsWith('Stress'));
const all = ['split', 'full-paragraph', 'full-conversation', 'main-title', 'paragraph-heading', 'scene-heading'];
const options = { audioSourceMode: 'local-first', globalRate: 1, preferences: {
  edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0
} };
const binary = { format: 'mp3', bytes: 720, sampleRate: 24000, digest: 'a'.repeat(64) };
const wave = { format: 'wav', bytes: 720, sampleRate: 48000, digest: 'b'.repeat(64) };
const absent = async () => ({ status: 'metadata-only' });
const scopeOf = (doc, block, segment) => ({ workspaceId: doc.id, workspaceUid: doc.uid,
  ...(block && { cardId: block.id, cardUid: block.uid }), ...(segment && { segmentId: segment.id, segmentUid: segment.uid }) });
const plan = async ({ doc = mixed, block, segment, scope = scopeOf(doc, block, segment), source = snapshot,
  channels = ['text', 'meaning'], representations = ['split'], overrides = {}, read = absent } = {}) =>
  planBookGenerateMissing({ ...captureBookGenerateMissing({ scope, channels, representations,
    optionsByChannel: Object.fromEntries(channels.map(channel => [channel, { ...options, ...overrides }])) }),
  snapshot: source, read, assertCurrent() {} });
const rowFor = (preview, representation, channel) => preview.rows.find(row => row.representation === representation && row.channel === channel);
const inputOf = (doc, block, segment, preferences = options.preferences) =>
  getBookBodyGenerationRequests(doc, block, 'text', { segment, options: { preferences } })[0];
const save = (source, entries, proof = binary, trustedComposition = false) =>
  applyBookQaAudioOperation(source, entries.map(entry => ({ ...entry, binary: proof, trustedComposition })), 17).snapshot;
const physical = (entries, status = 'ready', proof = binary) => {
  const keys = new Set(entries.map(entry => entry.fingerprint));
  return async fingerprint => keys.has(fingerprint) ? { status, binary: proof, metadata: { exists: true } } : absent();
};

test('Mixed, Paragraph, Conversation and Stress Workspace selections cover only applicable native targets', async () => {
  for (const [doc, included, excluded] of [[mixed, all, []], [paragraph, ['split', 'full-paragraph', 'main-title', 'paragraph-heading'], ['scene-heading', 'full-conversation']],
    [scene, ['split', 'full-conversation', 'main-title', 'scene-heading'], ['paragraph-heading', 'full-paragraph']], [stress, all, []]]) {
    const result = await plan({ doc, representations: all });
    assert(included.every(kind => result.rows.some(row => row.representation === kind)), doc.title);
    assert(excluded.every(kind => result.rows.every(row => row.representation !== kind)), doc.title);
    assert(result.rows.filter(row => row.request).every(row => row.request.target.documentUid === doc.uid));
    assert.equal(result.rows.length, new Set(result.rows.map(row => row.id)).size);
    assert.equal(result.summary.logicalRequirements + result.summary.noContent, result.rows.length);
  }
});

test('Card, Sentence and Heading selections restrict owner identities and blank optional ID channels', async () => {
  const block = paragraph.blocks.at(-1), segment = block.segments.at(-1);
  const heading = await plan({ doc: paragraph, block, representations: ['paragraph-heading'], channels: ['meaning', 'text'] });
  assert.deepEqual(heading.rows.map(row => [row.ownerUid, row.channel, row.status]), [[block.uid, 'text', 'missing'], [block.uid, 'meaning', 'no-content']]);
  assert.equal(heading.summary.missingExact, 1);
  const sentence = await plan({ doc: paragraph, block, segment, channels: ['meaning'] });
  assert.equal(sentence.rows[0].status, 'no-content');
  assert.equal(sentence.summary.missingExact, 0);
  assert.equal(sentence.summary.logicalRequirements, 0);
  const title = await plan({ doc: stress, channels: ['text', 'meaning'], representations: ['main-title'] });
  assert.deepEqual(title.rows.map(row => [row.ownerUid, row.status]), [[stress.uid, 'missing'], [stress.uid, 'no-content']]);
  const unsaved = structuredClone(snapshot);
  delete unsaved.documents.find(record => record.id === stress.id).metadata.bookMainTitleV1;
  const requiringTitle = await plan({ doc: stress, source: unsaved, representations: ['main-title'] });
  assert.deepEqual(requiringTitle.rows.map(row => [row.status, row.reason]), [
    ['unsupported', 'BOOK_MAIN_TITLE_REQUIRED'], ['no-content', 'no-content']
  ]);
});

test('Full-only and combined Conversation planning disclose each exact prerequisite in authored channel order', async () => {
  const block = scene.blocks[0];
  const full = await plan({ doc: scene, block, representations: ['full-conversation'] });
  const combined = await plan({ doc: scene, block, representations: ['split', 'full-conversation'] });
  assert.equal(full.summary.requested, 2);
  assert.equal(full.summary.compositions, 2);
  assert.equal(full.summary.prerequisites, block.segments.length * 2);
  assert.deepEqual(full.edge.map(item => item.entry), combined.edge.map(item => item.entry));
  for (const channel of ['text', 'meaning']) {
    const row = rowFor(full, 'full-conversation', channel);
    const inputs = row.dependencies.map(id => full.rows.find(item => item.id === id));
    assert.deepEqual(inputs.map(item => item.segmentId), block.segments.filter(item => item[channel]).map(item => item.id));
    assert(inputs.every(item => item.channel === channel && !item.requested));
    assert.deepEqual(row.request.descriptor.composition.map(item => item.renderFingerprint), inputs.map(item => item.fingerprint));
  }
  const solo = await plan({ doc: paragraph, block: paragraph.blocks[0], channels: ['meaning'], representations: ['full-paragraph'] });
  assert.deepEqual([solo.edge.length, solo.summary.prerequisites, solo.compositions.length], [1, 0, 0]);
  assert.equal(solo.edge[0].entry.descriptor.channel, 'meaning');
});

test('Physical synthesis deduplicates repeated RFs without deduplicating logical owners', async () => {
  const block = paragraph.blocks[0], first = block.segments[0];
  const extra = applyTextLibraryCommand(snapshot, { type: 'segment.create',
    payload: { blockId: block.id, unitId: first.unitId, text: first.text, meaning: first.meaning } }, 18).snapshot;
  const base = await plan({ doc: paragraph, block, source: extra, channels: ['text'] });
  const duplicates = base.edge.filter(({ entry }) => entry.fingerprint === inputOf(paragraph, block, first).fingerprint);
  assert.equal(duplicates.length, 2);
  assert.equal(base.summary.edgeBindings, base.summary.estimatedUniqueEdgeSynthesis + 1);
  assert.notEqual(duplicates[0].row.ownerUid, duplicates[1].row.ownerUid);
  const reused = await plan({ doc: paragraph, block, source: save(extra, [duplicates[0].entry]), channels: ['text'], read: physical([duplicates[0].entry]) });
  assert.equal(reused.summary.alreadyAvailable, 1);
  assert.equal(reused.summary.verifiedPhysicalReuse, 1);
  assert.equal(reused.edge.find(({ entry }) => entry.fingerprint === duplicates[0].entry.fingerprint).row.action, 'bind-existing');
  const protectedAsset = await plan({ doc: paragraph, block, source: save(extra, [duplicates[0].entry]), channels: ['text'] });
  assert(protectedAsset.rows.filter(row => row.fingerprint === duplicates[0].entry.fingerprint).every(row => row.reason === 'exact-byte-repair'));
});

test('Verified alternates remain distinct from the exact target. Committed missing or corrupt bytes require exact repair', async () => {
  const block = paragraph.blocks[0], segment = block.segments[0];
  const current = inputOf(paragraph, block, segment), alternate = inputOf(paragraph, block, segment, { ...options.preferences, edgePitch: 13 });
  const query = { doc: paragraph, block, segment, channels: ['text'] };
  const other = await plan({ ...query, source: save(snapshot, [alternate]), read: physical([alternate]) });
  assert.deepEqual([other.rows[0].status, other.rows[0].action, other.rows[0].otherVerifiedFingerprints], ['other-profile', 'synthesize', [alternate.fingerprint]]);
  for (const status of ['ready', 'metadata-only', 'corrupt']) {
    const result = await plan({ ...query, source: save(snapshot, [current]), read: physical([current], status) });
    assert.equal(result.rows[0].status, status);
    assert.equal(result.rows[0].action, status === 'ready' ? 'none' : 'blocked');
    assert.equal(result.summary.estimatedUniqueEdgeSynthesis, 0);
  }
  const revised = applyTextLibraryCommand(save(snapshot, [current]), { type: 'segment.update', payload: { id: segment.id, text: 'A different line.' } }, 19).snapshot;
  const stale = await plan({ ...query, source: revised, read: physical([current]) });
  assert.equal(stale.rows[0].status, 'stale');
  assert.equal(stale.rows[0].action, 'synthesize');
  assert.deepEqual(stale.rows[0].otherVerifiedFingerprints, []);
});

test('Off-target pins and priorities are blocked unless the exact input bindings verify', async () => {
  const block = scene.blocks[0];
  const pin = { ...getBookRecordedProfileFromDescriptor(inputOf(scene, block, block.segments[0]).descriptor), rate: 14 };
  const query = { doc: scene, block, channels: ['text'], representations: ['full-conversation'] };
  for (const overrides of [{ audioSourceMode: 'custom-local', globalRecordedPins: { text: pin } },
    { globalPlaybackOrder: { channels: { text: [pin] } } }]) {
    const blocked = await plan({ ...query, overrides });
    assert.equal(blocked.edge.length, 0);
    assert.equal(blocked.compositions.length, 0);
    assert.equal(blocked.rows[0].reason, 'blocked-split-prerequisite');
    const exact = blocked.rows.filter(row => row.prerequisiteFor.length).map(row => row.request);
    assert(blocked.rows.filter(row => row.prerequisiteFor.length).every(row => row.reason === 'generation-profile-mismatch'));
    const allowed = await plan({ ...query, overrides, source: save(snapshot, exact), read: physical(exact) });
    assert.equal(allowed.edge.length, 0);
    assert.equal(allowed.compositions.length, 1);
    assert.equal(allowed.summary.alreadyAvailable, exact.length);
  }
  const baseline = await plan(query);
  const rate = await plan({ ...query, overrides: { globalRate: 0.9 } });
  assert.equal(rate.rows[0].fingerprint, baseline.rows[0].fingerprint);
  assert.equal(rate.rows[0].action, 'compose');
  assert(rate.rows[0].request.descriptor.composition.every(input => input.playbackRate === 1));
});

test('Trusted composition requires its own verified bytes and independently verified ordered inputs', async () => {
  const query = { doc: scene, block: scene.blocks[0], representations: ['full-conversation'], channels: ['text'] };
  const empty = await plan(query);
  const entries = empty.edge.map(item => item.entry), full = empty.compositions[0].entry;
  const withInputs = save(snapshot, entries);
  const read = async fingerprint => ({ status: 'ready', binary: fingerprint === full.fingerprint ? wave : binary });
  const trusted = save(withInputs, [full], wave, true);
  assert.equal((await plan({ ...query, source: trusted, read })).rows[0].status, 'ready');
  const rate = await plan({ ...query, source: trusted, read, overrides: { globalRate: 0.9 } });
  assert.equal(rate.rows[0].fingerprint, full.fingerprint);
  assert.equal(rate.rows[0].status, 'ready');
  assert.equal(rate.compositions.length, 0);
  assert.equal((await plan({ ...query, source: save(withInputs, [full], wave), read })).rows[0].reason, 'unverified-composition');
  const broken = await plan({ ...query, source: trusted,
    read: fingerprint => fingerprint === entries[0].fingerprint ? absent() : read(fingerprint) });
  assert.equal(broken.rows[0].action, 'blocked');
  assert.equal(broken.compositions.length, 0);
});

test('Rejects Library-wide, runtime Unit, wrong scope identity and mismatched representation requests', async () => {
  await assert.rejects(plan({ scope: { library: true } }), { code: 'INVALID_AUDIO_SCOPE' });
  await assert.rejects(plan({ representations: ['full-unit'] }), { code: 'INVALID_AUDIO_SCOPE' });
  await assert.rejects(plan({ channels: ['text', 'text'] }), { code: 'INVALID_AUDIO_SCOPE' });
  await assert.rejects(plan({ scope: { ...scopeOf(paragraph, paragraph.blocks[0]), cardUid: 'different' } }), { code: 'OUT_OF_SCOPE' });
  await assert.rejects(plan({ doc: scene, block: scene.blocks[0], segment: scene.blocks[0].segments[0],
    representations: ['full-conversation'] }), { code: 'INVALID_AUDIO_SCOPE' });
  await assert.rejects(plan({ doc: paragraph, block: paragraph.blocks[0], representations: ['scene-heading'] }), { code: 'OUT_OF_SCOPE' });
});
