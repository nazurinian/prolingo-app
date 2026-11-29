import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { applyTextDataManagementCommand } from '../src/domain/text/textDataManagementDomain.js';
import { resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { buildTextStructuredAudioPlaybackOrderMetadata, normalizeTextStructuredPlaybackProfiles } from '../src/domain/text/textStructuredAudioPlaybackOrderDomain.js';
import { buildTextStructuredVoiceOverrideMetadata } from '../src/domain/text/textStructuredVoiceAssignmentDomain.js';
import { buildTextStructuredAudioDownloadProfileMetadata } from '../src/domain/text/textStructuredAudioDownloadProfileDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../src/domain/text/bookQaRecordedProfileDomain.js';
import { getBookBodyGenerationRequests, getBookFullPlaybackRequests, getBookSplitPlaybackRequests, resolveBookBodyEffectiveAudio, resolveBookBodyRecordedPreferences } from '../src/domain/text/bookQaBodyAudioDomain.js';
import { isBookCardOwnAudioDirty, isBookSegmentAudioDirty, isBookSpeakerSyncDirty, isBookWorkspaceAudioDirty } from '../src/domain/text/bookQaAudioOverrideDomain.js';
import { applyBookGlobalAudioChange, isBookGlobalAudioDirty } from '../src/domain/text/bookQaGlobalAudioDomain.js';
import { planBookAtomicPlayback } from '../src/domain/text/bookQaHeadingAudioDomain.js';

const fixture = createJourneyToLondonFixture();
const tree = source => resolveTextLibraryDocumentTree(source, fixture.ids.documentId);
const workspace = tree(fixture.snapshot);
const paragraph = workspace.blocks.find(block => block.blockType === 'paragraph');
const conversation = workspace.blocks.find(block => block.blockType === 'conversation');
const sentence = paragraph.segments[0];
const unit = paragraph.units.find(item => item.id === sentence.unitId);
const ana = 'en-US-AnaNeural';
const sonia = 'en-GB-SoniaNeural';
const preferences = { edgeTextVoiceId: sonia, edgeRate: 0, edgePitch: 0 };
const options = { audioSourceMode: 'local-first', preferences, globalRate: 1 };
const access = { bookAuthoring: true, boundary: 'disposable', permissions: ['content', 'catalog'], selection: { workspaceId: workspace.id } };
const run = (command, snapshot = fixture.snapshot, scoped = access) => applyTextDataManagementCommand(snapshot, command, scoped).snapshot;
const patch = (kind, values, channel = 'text', speakerId) => ({ type: 'document.update', payload: { id: workspace.id, bodyAudioProfile: {
  workspaceUid: workspace.uid, kind, channel, values, ...(speakerId ? { speakerId } : {})
} } });
const cardCommand = (block, changes, cardUid = block.uid) => ({ type: 'block.update', payload: { id: block.id, cardAudioProfile: { workspaceUid: workspace.uid, cardUid, changes } } });
const sentenceCommand = (changes, unitUid = unit.uid) => ({ type: 'segment.update', payload: { id: sentence.id, segmentAudioProfile: { workspaceUid: workspace.uid,
  cardUid: paragraph.uid, segmentUid: sentence.uid, unitUid, changes } } });
const syncCommand = changes => ({ type: 'document.update', payload: { id: workspace.id, speakerSync: { workspaceUid: workspace.uid, changes } } });
const from = (source, block = paragraph) => {
  const doc = tree(source);
  const card = doc.blocks.find(item => item.id === block.id);
  return { doc, card, segment: card.segments[0] };
};
const generated = (settings, full = false) => getBookBodyGenerationRequests(workspace, paragraph, 'text', {
  full, segment: full ? null : sentence, options: { preferences: { ...preferences, ...settings } }
})[0];
const entries = [{}, { edgeRate: 20 }, { edgePitch: 10 }, { edgeTextVoiceId: ana }].map(value => generated(value));
const profiles = entries.map(entry => getBookRecordedProfileFromDescriptor(entry.descriptor));
const split = (source, opts = options, channel = 'text') => {
  const { doc, card, segment } = from(source);
  return getBookSplitPlaybackRequests(doc, card, segment, channel, opts);
};

test('exact tuple and RF distinguish Sonia rate, pitch, Ana, and unsupported compatibility versions', () => {
  assert.equal(new Set(entries.map(entry => entry.fingerprint)).size, 4);
  const wrong = [
    { ...profiles[1], rendererVersion: 'renderer-v-next' }, { ...profiles[1], codecProfile: 'codec-v-next' },
    { ...profiles[1], schemaVersion: 2 }, { ...profiles[1], derivationVersion: 'derivation-v-next' }
  ];
  const normalized = normalizeTextStructuredPlaybackProfiles([profiles[1], ...wrong]);
  assert.equal(normalized.length, 5);
  assert.equal(new Set(normalized.map(item => item.id)).size, 5);
  const p = run(cardCommand(paragraph, [{ channel: 'text', values: { playbackPriority: [...wrong, ...profiles] } }]));
  const { doc, card, segment } = from(p);
  const resolved = resolveBookBodyRecordedPreferences(doc, card, segment, 'text', options);
  assert.deepEqual(resolved.priority.entries.slice(0, 4).map(item => item.status), wrong.map(() => 'incompatible-profile'));
  assert.deepEqual(split(p).map(item => item.fingerprint), entries.map(item => item.fingerprint));
  const { engine: _engine, ...malformed } = profiles[1];
  const normalizedMalformed = normalizeTextStructuredPlaybackProfiles([malformed]);
  assert.equal(normalizedMalformed.length, 1);
  const onlyMalformed = { ...options, globalPlaybackOrder: { channels: { text: normalizedMalformed } } };
  assert.deepEqual(split(fixture.snapshot, onlyMalformed), []);
});

test('legacy priority expands only omitted fields and explicit preference stays independent of Edge target', () => {
  const metadata = buildTextStructuredAudioPlaybackOrderMetadata({ channel: 'text', profiles: [{ voiceId: sonia, rate: 20, pitch: 0 }, sonia] });
  const source = { ...fixture.snapshot, blocks: fixture.snapshot.blocks.map(block => block.id === paragraph.id ? { ...block, metadata: { ...block.metadata, ...metadata } } : block) };
  assert.deepEqual(split(source).map(item => item.fingerprint), [entries[1].fingerprint, entries[0].fingerprint]);
  const saved = run(cardCommand(paragraph, [{ channel: 'text', values: { playbackPriority: [profiles[1], profiles[0]], localProfile: profiles[3] } }]), source);
  const changed = { ...options, preferences: { edgeTextVoiceId: 'en-GB-RyanNeural', edgeRate: 17, edgePitch: -7 } };
  assert.deepEqual(split(saved, changed).map(item => item.fingerprint), [entries[1].fingerprint, entries[0].fingerprint]);
  assert.equal(split(saved, { ...changed, audioSourceMode: 'custom-local' })[0].fingerprint, entries[3].fingerprint);
  assert.deepEqual(split(saved, { ...changed, audioSourceMode: 'tts-only' }), []);
  assert.equal(split(saved, changed, 'meaning')[0].descriptor.voiceId, 'id-ID-GadisNeural');
});

test('exact Workspace pin wins over a coexisting string and fails closed when malformed or incompatible', () => {
  let source = run(patch('paragraph', { localVoice: sonia }));
  source = run(patch('paragraph', { localProfile: profiles[3] }), source);
  const stored = tree(source).metadata.bookBodyAudioProfilesV1.paragraph.text;
  assert.equal(stored.localVoice, sonia);
  const custom = { ...options, audioSourceMode: 'custom-local' };
  assert.equal(split(source, custom)[0].fingerprint, entries[3].fingerprint);
  source = run(patch('paragraph', { edgeVoice: 'en-GB-RyanNeural', localVoice: null }), source);
  assert.equal(split(source, custom)[0].fingerprint, entries[3].fingerprint);
  source = run(patch('paragraph', { localProfile: { ...profiles[3], schemaVersion: 99 } }), source);
  assert.deepEqual(split(source, custom), []);
  const malformed = structuredClone(source);
  delete malformed.documents.find(doc => doc.id === workspace.id).metadata.bookBodyAudioProfilesV1.paragraph.text.localProfile.pitch;
  assert.deepEqual(split(malformed, custom), []);
  source = run(patch('paragraph', { localProfile: null }), source);
  assert.deepEqual(split(source, custom), []);
  source = run(patch('paragraph', { edgeVoice: null }), source);
  assert.equal(isBookWorkspaceAudioDirty(tree(source), { kind: 'paragraph' }), false);
});

test('Card multi-field Apply is atomic and Sentence commands have their own fenced owner', () => {
  const changes = [{ channel: 'text', values: { browserVoice: 'Card EN', edgeVoice: ana, playbackRate: 1.2, localProfile: profiles[1] } },
    { channel: 'meaning', values: { browserVoice: 'Card ID' } }];
  const before = structuredClone(fixture.snapshot);
  assert.throws(() => run(cardCommand(paragraph, [...changes, { channel: 'invalid', reset: true }])), { code: 'INVALID_BOOK_AUDIO_PROFILE' });
  assert.deepEqual(fixture.snapshot, before);
  assert.throws(() => run(cardCommand(paragraph, changes, 'different-uid')), { code: 'OUT_OF_SCOPE' });
  assert.throws(() => run(cardCommand(paragraph, changes), before, { ...access, selection: { ...access.selection, cardId: conversation.id } }), { code: 'OUT_OF_SCOPE' });
  assert.throws(() => run(cardCommand(paragraph, [{ channel: 'meaning', values: { localProfile: profiles[0] } }])), { code: 'INVALID_BOOK_AUDIO_PROFILE' });
  assert.throws(() => run(cardCommand(paragraph, [{ channel: 'text', speakerId: 'unknown', reset: true }])), { code: 'OUT_OF_SCOPE' });
  assert.throws(() => run(cardCommand(conversation, [{ channel: 'text', speakerId: 'unknown', reset: true }])), { code: 'OUT_OF_SCOPE' });
  assert.throws(() => run(cardCommand(paragraph, changes), before, { ...access, bookAuthoring: false }), { code: 'INVALID_COMMAND' });
  assert.throws(() => run({ type: 'block.update', payload: { id: paragraph.id, metadata: { bookBodyAudioProfilesV1: {} } } }), { code: 'INVALID_COMMAND' });
  let updated = run(cardCommand(paragraph, changes));
  assert.deepEqual(updated.segments, before.segments);
  assert.throws(() => run(sentenceCommand([{ channel: 'text', values: { playbackRate: 1.2 } }]), updated), { code: 'INVALID_BOOK_AUDIO_PROFILE' });
  assert.throws(() => run(sentenceCommand([{ channel: 'text', reset: true }], 'different-unit'), updated), { code: 'OUT_OF_SCOPE' });
  updated = run(sentenceCommand([{ channel: 'text', values: { browserVoice: 'Sentence EN', edgeVoice: sonia } }]), updated);
  const { doc, card, segment } = from(updated);
  const result = resolveBookBodyEffectiveAudio(doc, card, segment, 'text', options);
  assert.equal(result.browserVoice.voiceName, 'Sentence EN');
  assert.equal(result.generationTarget.voiceId, sonia);
  assert.equal(result.listeningSpeed.rate, 1.2);
  assert.equal(resolveBookBodyEffectiveAudio(doc, card, null, 'text', options, 'full').generationTarget.voiceId, ana);
  assert.equal(segment.unitId, sentence.unitId);
  assert.equal(segment.uid, sentence.uid);
  assert.equal(segment.text, sentence.text);
  assert.deepEqual(updated.audioVariants, before.audioVariants);
});

test('explicit-equal assignment, Card and Sentence Reset stay at their own scope', () => {
  const explicit = run(cardCommand(paragraph, [{ channel: 'text', values: { edgeVoice: sonia } }]));
  assert(isBookCardOwnAudioDirty(from(explicit).card));
  const changed = run(patch('paragraph', { edgeVoice: ana }), explicit);
  assert.equal(split(changed)[0].descriptor.voiceId, sonia);
  const child = run(sentenceCommand([{ channel: 'text', values: { edgeVoice: sonia } }]), changed);
  const cardReset = run(cardCommand(paragraph, [{ channel: 'text', reset: true }]), child);
  assert(!isBookCardOwnAudioDirty(from(cardReset).card));
  assert(isBookSegmentAudioDirty(from(cardReset).segment));
  assert.equal(split(cardReset)[0].descriptor.voiceId, sonia);
  const segmentReset = run(sentenceCommand([{ channel: 'text', reset: true }]), child);
  assert(!isBookSegmentAudioDirty(from(segmentReset).segment));
  assert(isBookCardOwnAudioDirty(from(segmentReset).card));
  assert.equal(split(run(sentenceCommand([{ channel: 'text', reset: true }]), cardReset))[0].descriptor.voiceId, ana);
});

test('mixed legacy null masking and scoped Workspace reset preserve Conversation fallback', () => {
  const setLegacy = doc => ({ ...doc, metadata: buildTextStructuredAudioDownloadProfileMetadata({ metadata: doc.metadata, channel: 'text', voiceId: ana }) });
  const source = { ...fixture.snapshot, documents: fixture.snapshot.documents.map(doc => doc.id === workspace.id ? setLegacy(doc) : doc) };
  const reset = run(patch('paragraph', { edgeVoice: null }), source);
  assert.equal(tree(reset).metadata.bookBodyAudioProfilesV1.paragraph.text.edgeVoice, null);
  assert(!isBookWorkspaceAudioDirty(tree(reset), { kind: 'paragraph', channel: 'text' }));
  assert.equal(split(reset)[0].descriptor.voiceId, sonia);
  const { doc, card, segment } = from(reset, conversation);
  assert.equal(resolveBookBodyEffectiveAudio(doc, card, segment, 'text', options).generationTarget.voiceId, ana);
  const legacyOrder = { ...source, documents: source.documents.map(document => document.id === workspace.id
    ? { ...document, metadata: buildTextStructuredAudioPlaybackOrderMetadata({ metadata: document.metadata, channel: 'text', profiles: [ana] }) } : document) };
  assert.equal(split(legacyOrder)[0].descriptor.voiceId, ana);
  const clearOrder = run(patch('paragraph', { edgeVoice: null, playbackPriority: null }), legacyOrder);
  assert.equal(split(clearOrder)[0].descriptor.voiceId, sonia);
  const preserved = from(clearOrder, conversation);
  assert.equal(resolveBookBodyRecordedPreferences(preserved.doc, preserved.card, preserved.segment, 'text', options).priority.source, 'document-order-legacy');
});

test('native Speaker Sync changes Browser voice, legacy pin and speed while retaining exact recording settings', () => {
  const [masterTurn, otherTurn] = conversation.units;
  const other = otherTurn.segments[0];
  const first = masterTurn.speakerId;
  const second = otherTurn.speakerId;
  assert.notEqual(first, second);
  let source = run(patch('conversation', { browserVoice: 'First EN', edgeVoice: sonia, localVoice: sonia, playbackRate: 1.2 }, 'text', first));
  source = run(patch('conversation', { browserVoice: 'Other EN', edgeVoice: ana, localProfile: profiles[3], playbackRate: 0.8 }, 'text', second), source);
  source = run(patch('paragraph', { browserVoice: 'Narrator EN' }), source);
  source = run(cardCommand(conversation, [{ channel: 'meaning', values: { browserVoice: 'Card ID' } },
    { channel: 'text', speakerId: second, values: { browserVoice: 'Card Speaker EN', playbackPriority: [profiles[1]] } }]), source);
  const effective = snapshot => {
    const { doc, card } = from(snapshot, conversation);
    return resolveBookBodyEffectiveAudio(doc, card, card.segments.find(item => item.id === other.id), 'text', options);
  };
  assert.equal(effective(source).browserVoice.voiceName, 'Card Speaker EN');
  const flags = [{ kind: 'voice', channel: 'text', enabled: true }, { kind: 'rate', channel: 'text', enabled: true }];
  const synced = run(syncCommand(flags), source);
  assert(isBookSpeakerSyncDirty(tree(synced), { channel: 'text' }));
  assert(!isBookSpeakerSyncDirty(tree(synced), { channel: 'meaning' }));
  const now = effective(synced);
  assert.equal(now.browserVoice.voiceName, 'First EN');
  assert.equal(now.generationTarget.voiceId, ana);
  assert.equal(now.listeningSpeed.rate, 1.2);
  assert.equal(now.recorded.pin.profile.voiceId, ana);
  assert.equal(now.recorded.priority.source, 'card-speaker-order');
  assert.equal(resolveBookBodyEffectiveAudio(tree(synced), from(synced).card, sentence, 'text', options).browserVoice.voiceName, 'Narrator EN');
  const unsynced = run(syncCommand(flags.map(flag => ({ ...flag, enabled: false }))), synced);
  assert(!isBookSpeakerSyncDirty(tree(unsynced)));
  assert.deepEqual(effective(unsynced), effective(source));
  const reset = run(cardCommand(conversation, [{ channel: 'text', speakerId: second, reset: true }]), unsynced);
  const card = from(reset, conversation).card;
  assert(!isBookCardOwnAudioDirty(card, { document: tree(reset), speakerId: second }));
  assert(isBookCardOwnAudioDirty(card));
  assert.equal(effective(reset).browserVoice.voiceName, 'Other EN');
});

test('legacy Speaker Voice Sync and Browser fallback keep authored Sentence fields intact', () => {
  const { doc, card } = from(fixture.snapshot, conversation);
  const second = card.units[1];
  assert(second.segments.length);
  const other = second.segments[0];
  const first = card.segments[0];
  let source = run(patch('conversation', { localVoice: sonia }, 'text', card.units[0].speakerId));
  source = run(patch('conversation', { localVoice: ana }, 'text', second.speakerId), source);
  const withSentence = { ...source, segments: source.segments.map(item => item.id !== other.id ? item : { ...item,
    metadata: buildTextStructuredVoiceOverrideMetadata({ metadata: item.metadata, voiceName: 'My Sentence' }) }) };
  const synced = run(syncCommand([{ kind: 'voice', channel: 'text', enabled: true }]), withSentence);
  const scene = from(synced, conversation);
  const effective = resolveBookBodyEffectiveAudio(scene.doc, scene.card, other, 'text', options);
  assert.equal(effective.recorded.pin.profile.voiceId, sonia);
  assert.equal(effective.recorded.pin.source, 'sync-speaker-1-pin');
  assert.notEqual(effective.browserVoice.voiceName, 'My Sentence');
  assert.equal(effective.browserVoice.masterSpeaker.id, card.units.find(u => u.id === first.unitId).speakerId);
  assert.deepEqual(synced.segments, withSentence.segments);
  assert.equal(doc.uid, scene.doc.uid);
});

test('Global reset defaults and channel independence preserve RFs and Full Card representation', () => {
  const base = { playback: {}, generation: {} };
  assert(!isBookGlobalAudioDirty(base));
  let state = applyBookGlobalAudioChange(base, { field: 'playbackRate', channel: 'text', value: 1.6 });
  assert(isBookGlobalAudioDirty(state, { field: 'playbackRate', channel: 'text' }));
  assert(!isBookGlobalAudioDirty(state, { field: 'playbackRate', channel: 'meaning' }));
  state = applyBookGlobalAudioChange(state, { field: 'localProfile', channel: 'text', value: profiles[3] });
  state = applyBookGlobalAudioChange(state, { field: 'render', value: { rate: 20, pitch: 10 } });
  const local = { preferences: state.generation, globalRecordedPins: state.playback.bookRecordedPins, audioSourceMode: 'custom-local', globalRate: state.playback.browserTextRate };
  assert.equal(split(fixture.snapshot, local)[0].fingerprint, entries[3].fingerprint);
  assert.deepEqual(getBookFullPlaybackRequests(workspace, paragraph, 'text', local), []);
  const full = generated({ edgeTextVoiceId: ana }, true);
  const pinnedFull = { ...local, globalRecordedPins: { text: getBookRecordedProfileFromDescriptor(full.descriptor) } };
  assert.equal(getBookFullPlaybackRequests(workspace, paragraph, 'text', pinnedFull)[0].fingerprint, full.fingerprint);
  assert.deepEqual(split(fixture.snapshot, pinnedFull), []);
  assert.deepEqual(planBookAtomicPlayback(workspace, paragraph, 'heading', 'text', pinnedFull), []);
  const reset = applyBookGlobalAudioChange(state, { field: 'playbackRate', channel: 'text', reset: true });
  assert(!isBookGlobalAudioDirty(reset, { field: 'playbackRate' }));
  assert(isBookGlobalAudioDirty(reset, { field: 'localProfile' }));
  assert.deepEqual(reset.generation, state.generation);
  assert.equal(split(fixture.snapshot, { ...local, globalRate: 1 })[0].fingerprint, entries[3].fingerprint);
});
