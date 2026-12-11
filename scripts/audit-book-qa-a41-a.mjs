import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { createLegacyTextMigrationPlan, resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { applyTextDataManagementCommand } from '../src/domain/text/textDataManagementDomain.js';
import { BOOK_AUDIO_PACKAGES, readBookAudioPackages, readBookPackageBrowserVoice, resolveBookPackageSlot } from '../src/domain/text/bookQaAudioPackageDomain.js';
import { captureBookBodyPackageProfiles, getBookBodyGenerationRequests, getBookConversationFullRequest,
  getBookSplitPlaybackRequests, resolveBookFullCardMediaRate } from '../src/domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles, planBookAtomicGeneration, planBookAtomicPlayback } from '../src/domain/text/bookQaHeadingAudioDomain.js';
import { getTextStructuredSegmentSpeakerId } from '../src/domain/text/textStructuredSpeakerIdentityDomain.js';
import { applyBookQaAudioOperation } from '../src/domain/text/bookQaAudioDomain.js';
import { prepareBookFullPlayback } from '../src/services/audio/bookQaBodyAudioService.js';
import { selectBookUnitRuntimeInputs } from '../src/services/audio/bookQaUnitPlaybackService.js';
import { createBookQaPackagePlaybackPreferences } from '../src/services/persistence/bookQaPackagePlaybackPreferences.js';
import { createBookJsonExport, inspectBookJson } from '../src/domain/text/bookQaTransferDomain.js';

const fixture = createJourneyToLondonFixture();
const tree = (snapshot = fixture.snapshot) => resolveTextLibraryDocumentTree(snapshot, fixture.ids.documentId);
const doc = tree();
const [card, scene] = doc.blocks;
const first = card.segments[0];
const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -20, edgePitch: 0 };
const options = { preferences, audioSourceMode: 'local-first', globalRate: 1 };
const channels = { text: options, meaning: options };
const id = '5e2407ef-60b0-4141-9d2e-c8a297bf4be0';
const duplicateId = '99533cbd-9a72-46cb-a453-a0e8d2eb507c';
const identity = { voiceURI: 'device:sonia', name: 'Sonia', lang: 'en-GB' };
const mapping = ({ channel, profile }) => channel === 'text' ? {
  identity, method: 'confirmed', providerVoiceId: profile.voiceId
} : undefined;
const draft = () => ({ name: '  London  ', policy: 'auto', ...captureBookBodyPackageProfiles(doc, channels, mapping),
  heading: captureBookHeadingPackageProfiles(doc, channels, mapping) });
const command = (action, props = {}) => ({ type: 'document.update', payload: { id: doc.id,
  audioPackage: { action, packageId: id, workspaceUid: doc.uid, ...props } } });
const access = { selection: { workspaceId: doc.id }, permissions: ['catalog', 'content'], boundary: 'disposable', bookAuthoring: true };
const apply = (action, props, snapshot = fixture.snapshot) => applyTextDataManagementCommand(snapshot, command(action, props), access).snapshot;
const created = recipe => apply('create', { recipe: recipe ?? draft() });
const selected = (playback = {}) => ({ ...options, packageContext: { workspaceUid: doc.uid, packageId: id, revision: 1, playback } });

test('A01 native package CRUD, exact shape, bounds, stale revisions and protected JSON boundary', () => {
  const snapshot = created(), saved = tree(snapshot);
  assert.equal(readBookAudioPackages(saved)[0].name, 'London');
  assert.deepEqual(saved.blocks, doc.blocks);
  const { [BOOK_AUDIO_PACKAGES]: packages, ...previous } = saved.metadata;
  assert.equal(packages.schemaVersion, 1);
  assert.deepEqual(previous, doc.metadata);
  assert.equal(readBookAudioPackages(tree(structuredClone(snapshot)))[0].revision, 1);
  const duplicate = apply('duplicate', { expectedRecipeRevision: 1, recipe: { packageId: duplicateId, name: 'Copy' } }, snapshot);
  const edit = apply('update', { expectedRecipeRevision: 1, recipe: { ...draft(), name: 'Revised' } }, duplicate);
  assert.deepEqual(readBookAudioPackages(tree(edit)).map(row => [row.name, row.revision]), [['Revised', 2], ['Copy', 1]]);
  assert.throws(() => apply('delete', { expectedRecipeRevision: 1 }, edit), { code: 'STALE_AUDIO_PACKAGE' });
  assert.deepEqual(readBookAudioPackages(tree(apply('delete', { expectedRecipeRevision: 2 }, edit))).map(row => row.packageId), [duplicateId]);
  assert.throws(() => apply('create', { recipe: draft(), workspaceUid: 'elsewhere' }), { code: 'OUT_OF_SCOPE' });
  assert.throws(() => created({ ...draft(), name: 'a'.repeat(129) }), { code: 'INVALID_AUDIO_PACKAGE' });
  assert.throws(() => created({ ...draft(), exceptions: Array(257).fill({}) }), { code: 'INVALID_AUDIO_PACKAGE' });
  assert.throws(() => applyTextDataManagementCommand(fixture.snapshot, command('create', { recipe: draft() }), { ...access, bookAuthoring: false }),
    { code: 'INVALID_COMMAND' });
  const canonical = createLegacyTextMigrationPlan({ items: [], highWater: 0 });
  assert.equal(canonical.schemaVersion, 1);
  assert.throws(() => applyTextDataManagementCommand(canonical, command('create', { recipe: draft() }), { ...access, bookAuthoring: false }),
    { code: 'INVALID_COMMAND' });
  const pack = createBookJsonExport(snapshot, access.selection, 'workspace');
  assert.equal(pack.documents[0].metadata[BOOK_AUDIO_PACKAGES], undefined);
  assert.equal(inspectBookJson({ ...pack, documents: [{ ...pack.documents[0], metadata: saved.metadata }] }).packs[0]
    .documents[0].metadata[BOOK_AUDIO_PACKAGES], undefined);
});

test('A02 workspace-local active selection, mode locks, reload and package-free request regression', async () => {
  let workspace = tree(created());
  const stored = new Map();
  const store = { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) };
  const locks = { request: async (_key, _options, run) => run() };
  const open = (library = 'qa-a', storage = () => store) => createBookQaPackagePlaybackPreferences({
    library, storage, locks, getWorkspace: uid => workspace.uid === uid ? workspace : null
  });
  const state = open();
  const rates = [{ channel: 'text', scope: 'narrator', rate: 1.2 }];
  assert.equal(state.get(doc.uid).value.packageId, null);
  await state.update(doc.uid, { packageId: id, rates });
  const epoch = state.get(doc.uid).epoch;
  await state.update(doc.uid, { source: 'tts-only' });
  await assert.rejects(() => state.update(doc.uid, { packageId: null }), /locked/u);
  await assert.rejects(() => state.update(doc.uid, { rates: [] }), /locked/u);
  await state.update(doc.uid, { source: 'local' });
  assert(state.get(doc.uid).epoch > epoch);
  assert.deepEqual(open().get(doc.uid).value.rates, rates);
  assert.equal(open('qa-b').get(doc.uid).value.packageId, null);
  assert.equal(open().get('other-workspace').value.packageId, null);
  assert.match((await open('qa-memory', () => { throw new Error('Unavailable'); }).update(doc.uid, { packageId: id })).warning, /memory/u);
  workspace = doc;
  assert.equal(state.reconcile(doc.uid).value.packageId, null);
  assert.deepEqual(getBookSplitPlaybackRequests(doc, card, first, 'text', { ...options, audioSourceMode: 'custom-local' }), []);
});

test('A03 role, heading, Card and Sentence precedence with unassigned and generation blockers', () => {
  const recipe = draft(), { profile } = recipe.narrator.text.split;
  const owner = { cardId: card.id, cardUid: card.uid, channel: 'text', representation: 'split' };
  const unit = card.units.find(unit => unit.id === first.unitId);
  recipe.exceptions.push({ ...owner, assignment: { profile: { ...profile, pitch: 3 } } },
    { ...owner, unitId: unit.id, unitUid: unit.uid, segmentId: first.id, segmentUid: first.uid, assignment: { profile: { ...profile, pitch: 9 } } });
  recipe.heading.text.heading = { profile: { ...profile, voiceId: 'en-GB-RyanNeural' } };
  const saved = tree(created(recipe)), [paragraph, conversation] = saved.blocks;
  const slot = (block, segment, representation = 'split') => resolveBookPackageSlot(saved, block, segment, 'text', representation, selected());
  assert.equal(slot(paragraph, paragraph.segments[0]).profile.pitch, 9);
  assert.equal(slot(paragraph, paragraph.segments[1]).profile.pitch, 3);
  assert.equal(slot(paragraph, null, 'full').profile.pitch, 0);
  const headingDoc = { ...saved, metadata: { ...saved.metadata, bookMainTitleV1: { mode: 'workspace-name' } } };
  assert.equal(planBookAtomicPlayback(headingDoc, null, 'mainTitle', 'text', selected())[0]?.descriptor.voiceId, 'en-GB-RyanNeural');
  assert.equal(slot(conversation, { ...conversation.segments[0], metadata: {} }).blocker, 'unassigned');
  const blockedOptions = { ...selected(), preferences: { edgeVoices: [{ id: profile.voiceId, available: false }] } };
  const blocked = resolveBookPackageSlot(saved, paragraph, paragraph.segments[0], 'text', 'split', blockedOptions);
  assert(blocked.exactProfile && blocked.local.length && !blocked.generationProfile);
  assert.equal(blocked.blocker, 'unreproducible-profile');
  const wrong = structuredClone(recipe);
  wrong.exceptions[0].cardUid = 'forged';
  assert.throws(() => created(wrong), { code: 'INVALID_AUDIO_PACKAGE' });
  wrong.exceptions[0].cardUid = card.uid;
  wrong.exceptions[0].assignment.profile.language = 'id';
  assert.throws(() => created(wrong), { code: 'INVALID_AUDIO_PACKAGE' });
});

test('A04 strict voice inventory, independent scoped speed and explicit alternatives', () => {
  const recipe = draft();
  const assignment = recipe.narrator.text.split;
  assignment.alternatives = [{ ...assignment.profile, rate: 0 }, { ...assignment.profile, rate: 15 }];
  const saved = tree(created(recipe)), paragraph = saved.blocks[0];
  const playback = {
    rates: [{ channel: 'text', scope: 'narrator', rate: 1.2 }],
    tts: [{ channel: 'text', scope: 'global', voice: identity, rate: 1.4 }],
    policy: ['auto', 'alternative-local', 'custom-tts', 'skip']
  };
  const slot = resolveBookPackageSlot(saved, paragraph, paragraph.segments[0], 'text', 'split', selected(playback));
  assert.equal(slot.rate, 1.2);
  assert.equal(slot.autoRate, 0.96);
  assert.equal(slot.customTts.rate, 1.4);
  assert.deepEqual(slot.local.map(candidate => candidate.profile.rate), [-20, 0, 15]);
  assert.equal(readBookPackageBrowserVoice(slot.browser, [], {}).status, 'checking');
  assert.equal(readBookPackageBrowserVoice(slot.browser, [], { loaded: true }).status, 'unavailable');
  assert.equal(readBookPackageBrowserVoice(slot.browser, [{ ...identity, voiceURI: 'other' }], { loaded: true }).voice, null);
  assert.equal(readBookPackageBrowserVoice(slot.browser, [identity], { loaded: true }).voice, identity);
  const tts = resolveBookPackageSlot(saved, paragraph, paragraph.segments[0], 'text', 'split', selected({ ...playback, source: 'tts-only' }));
  assert.deepEqual(tts.local, []);
  assert.deepEqual(tts.policy, ['custom-tts', 'skip']);
  const scoped = resolveBookPackageSlot(saved, paragraph, paragraph.segments[0], 'text', 'split', selected({
    ...playback, policies: [{ scope: 'narrator', channel: 'text', policy: 'skip' }]
  }));
  assert.deepEqual(scoped.policy, ['skip']);
  assert.equal(scoped.controls.browserControls, false);
});

test('A05 native Full Card identity is independent of live speed and Unit uniform-speed guard remains', async () => {
  const snapshot = created(), saved = tree(snapshot), conversation = saved.blocks.find(row => row.blockType === 'conversation');
  const local = selected({ rates: [{ channel: 'text', scope: 'global', rate: 1.2 }] });
  const defaultRequest = getBookConversationFullRequest(saved, conversation, 'text', selected());
  const request = getBookConversationFullRequest(saved, conversation, 'text', local);
  assert.deepEqual(request, defaultRequest);
  assert(request.descriptor.composition.every(row => row.playbackRate === 1));
  const splits = getBookBodyGenerationRequests(saved, conversation, 'text', { options: local });
  assert(splits.every(row => row.descriptor.rate === -20));
  const bytes = await readFile(new URL('./fixtures/a1b-1a/tone-440.mp3', import.meta.url));
  const binary = { format: 'mp3', sampleRate: 24000, bytes: bytes.length, digest: createHash('sha256').update(bytes).digest('hex') };
  const splitSnapshot = applyBookQaAudioOperation(snapshot, splits.map(entry => ({ ...entry, binary })), 40).snapshot;
  const fullBinary = { ...binary, format: 'wav', sampleRate: 48000 };
  const committed = applyBookQaAudioOperation(splitSnapshot, [{ ...request, binary: fullBinary, trustedComposition: true }], 41).snapshot;
  const result = await prepareBookFullPlayback({ snapshot: committed, document: saved, block: conversation, channel: 'text',
    options: local, fallback: { steps: [] }, audio: { readRuntime: async () => ({ status: 'ready', binary: fullBinary }) }, stillCurrent: () => true });
  assert.equal(result.steps[0].runtimeFull.rate, 1.2);
  assert.equal(result.steps[0].runtimeFull.request.fingerprint, request.fingerprint);
  assert.equal(resolveBookFullCardMediaRate(saved, conversation, 'text', { ...options, globalRate: 1.2 }), 1.2);
  const unit = saved.blocks[0].units.find(row => row.segments.length > 1);
  const segment = unit.segments[0];
  const rates = [{ channel: 'text', scope: 'sentence', rate: 1.3, cardId: card.id, cardUid: card.uid, unitId: unit.id, unitUid: unit.uid,
    segmentId: segment.id, segmentUid: segment.uid }];
  const unequal = await selectBookUnitRuntimeInputs({ snapshot, doc: saved, block: saved.blocks[0], unit, channel: 'text',
    options: selected({ rates }), assertCurrent() {} });
  assert.equal(unequal.status, 'unequal-speed');
});

test('HF1 RF01 Full Unit preserves exact priority and defers alternatives behind TTS', async () => {
  const recipe = draft();
  const assignment = recipe.narrator.text.split;
  assignment.alternatives = [{ ...assignment.profile, rate: 10 }];
  const snapshot = created(recipe), saved = tree(snapshot), paragraph = saved.blocks[0];
  const unit = paragraph.units.find(row => row.segments.length >= 2);
  const localFirst = selected({ policy: ['alternative-local', 'auto', 'skip'] });
  const inputs = unit.segments.map(segment => getBookSplitPlaybackRequests(saved, paragraph, segment, 'text', localFirst));
  const blob = new Blob([await readFile(new URL('./fixtures/a1b-1a/tone-440.mp3', import.meta.url))], { type: 'audio/mpeg' });
  const binary = { format: 'mp3', sampleRate: 24000, bytes: blob.size,
    digest: createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex') };
  const bind = entries => applyBookQaAudioOperation(snapshot, entries.map(entry => ({ ...entry, binary })), 40).snapshot;
  const partial = bind([...inputs.slice(0, -1).map(entries => entries[0]), inputs.at(-1)[1]]);
  const exact = bind(inputs.flat());
  const select = (snapshot, options, reads = []) => selectBookUnitRuntimeInputs({ snapshot, doc: saved, block: paragraph, unit,
    channel: 'text', options, assertCurrent() {}, read: async request => { reads.push(request.fingerprint); return { status: 'ready', blob }; } });
  for (const speech of ['auto', 'custom-tts']) {
    const speechFirst = selected({ policy: [speech, 'alternative-local', 'skip'] });
    const reads = [];
    const deferred = await select(partial, speechFirst, reads);
    assert.deepEqual(deferred, { status: 'unavailable-recording', segmentId: unit.segments.at(-1).id, reason: 'higher-priority-tts' });
    assert(!reads.includes(inputs.at(-1)[1].fingerprint));
    const allExact = await select(exact, speechFirst);
    assert.equal(allExact.status, 'eligible');
    assert.deepEqual(allExact.inputs.map(input => input.fingerprint), inputs.map(entries => entries[0].fingerprint));
  }
  const alternateFirst = await select(partial, localFirst);
  assert.equal(alternateFirst.status, 'eligible');
  assert.equal(alternateFirst.inputs.at(-1).fingerprint, inputs.at(-1)[1].fingerprint);
});

test('HF1 RF02 persisted per-channel Heading link uses only saved Narrator and native Heading identity', () => {
  const recipe = draft();
  recipe.narrator.text.full = { profile: { ...recipe.narrator.text.full.profile, voiceId: 'en-GB-RyanNeural', rate: 12, pitch: 4 } };
  delete recipe.narrator.text.split;
  recipe.heading.text.heading = { mode: 'follow-narrator', policy: 'skip' };
  const raw = tree(structuredClone(created(recipe)));
  const saved = { ...raw, metadata: { ...raw.metadata, bookMainTitleV1: { mode: 'workspace-name' } } };
  const current = selected();
  assert.deepEqual(readBookAudioPackages(saved)[0].heading.text.heading, recipe.heading.text.heading);
  const heading = resolveBookPackageSlot(saved, null, null, 'text', 'heading', current);
  assert.deepEqual(heading.policy, ['skip']);
  assert.deepEqual(heading.exactProfile, { ...recipe.narrator.text.full.profile,
    schemaVersion: recipe.heading.meaning.heading.profile.schemaVersion, derivationVersion: null });
  assert.equal(resolveBookPackageSlot(saved, null, null, 'meaning', 'heading', current).profile.voiceId, preferences.edgeMeaningVoiceId);
  const request = planBookAtomicGeneration(saved, null, 'mainTitle', 'text', { ...preferences, edgeRate: 40 }, current);
  assert.equal(request.descriptor.rate, 12);
  assert.equal(request.descriptor.voiceId, 'en-GB-RyanNeural');
  assert.deepEqual(planBookAtomicPlayback(saved, null, 'mainTitle', 'text', current), [request]);
  const missing = structuredClone(recipe);
  delete missing.narrator.text;
  const updated = apply('update', { expectedRecipeRevision: 1, recipe: missing }, created(recipe));
  const newer = tree(updated);
  const unresolved = resolveBookPackageSlot(newer, null, null, 'text', 'heading',
    { ...current, packageContext: { ...current.packageContext, revision: 2 } });
  assert.equal(unresolved.blocker, 'unassigned');
  assert.deepEqual(unresolved.local, []);
  assert.throws(() => created({ ...recipe, heading: { text: { heading: { ...recipe.heading.text.heading, workspaceUid: 'other' } } } }),
    { code: 'INVALID_AUDIO_PACKAGE' });
});

test('HF1 RF03 scoped locks reject additions, edits and removals while retaining inactive settings', async () => {
  const saved = tree(created()), conversation = saved.blocks.find(block => block.id === scene.id);
  const [speakerA, speakerB] = [...new Set(conversation.segments.map(getTextStructuredSegmentSpeakerId))];
  const settings = createBookQaPackagePlaybackPreferences({ library: 'qa-hf1', getWorkspace: () => saved, storage: () => null });
  const narrator = { scope: 'narrator', channel: 'text', rate: 1.3 };
  const speaker = { scope: 'speaker', speakerId: speakerA, channel: 'text', rate: 1.2 };
  const rates = [{ scope: 'global', channel: 'text', rate: 1.4 }];
  const set = async patch => (await settings.update(doc.uid, patch)).value;
  await set({ packageId: id, source: 'local', rates, policy: 'custom-tts', tts: [narrator] });
  const policies = [{ scope: 'speaker', speakerId: speakerA, channel: 'text', policy: 'custom-tts' }];
  await set({ policy: null, policies, tts: [narrator] });
  assert.deepEqual((await set({ tts: [narrator, speaker] })).tts, [narrator, speaker]);
  const locked = value => assert.rejects(() => set({ tts: [narrator, speaker, value] }), /locked/u);
  await locked({ scope: 'heading', channel: 'text', rate: 1.1 });
  await locked({ scope: 'global', channel: 'text', rate: 1.1 });
  await locked({ ...speaker, speakerId: speakerB });
  await locked({ ...speaker, channel: 'meaning' });
  await locked({ scope: 'card', cardId: conversation.id, cardUid: conversation.uid, channel: 'text', rate: 1.1 });
  await assert.rejects(() => set({ tts: [speaker] }), /locked/u);
  await assert.rejects(() => set({ tts: [{ ...narrator, rate: 1.5 }, speaker] }), /locked/u);
  assert.deepEqual((await set({ source: 'tts-only', packageId: id, tts: [narrator, speaker], rates })).rates, rates);
  assert.deepEqual((await set({ source: 'local' })).tts, [narrator, speaker]);
  const sentence = conversation.segments.find(segment => getTextStructuredSegmentSpeakerId(segment) === speakerA);
  const unit = conversation.units.find(unit => unit.id === sentence.unitId);
  assert.equal((await set({ tts: [narrator, speaker, { scope: 'sentence', cardId: conversation.id, cardUid: conversation.uid,
    unitId: unit.id, unitUid: unit.uid, segmentId: sentence.id, segmentUid: sentence.uid, channel: 'text', rate: 1.1 }] })).tts.length, 3);
});
