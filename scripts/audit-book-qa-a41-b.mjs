import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { applyTextDataManagementCommand } from '../src/domain/text/textDataManagementDomain.js';
import { applyBookQaAudioOperation } from '../src/domain/text/bookQaAudioDomain.js';
import { captureBookBodyPackageProfiles } from '../src/domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles } from '../src/domain/text/bookQaHeadingAudioDomain.js';
import { captureBookGenerateMissing, planBookGenerateMissing, planBookPackageAdoption } from '../src/services/audio/bookQaGenerateMissingService.js';
import { getTextStructuredSegmentSpeakerId } from '../src/domain/text/textStructuredSpeakerIdentityDomain.js';

const fixture = createJourneyToLondonFixture();
const doc = resolveTextLibraryDocumentTree(fixture.snapshot, fixture.ids.documentId);
const [paragraph, scene] = doc.blocks;
const unit = paragraph.units.find(unit => unit.segments.length >= 2);
const [sentence] = unit.segments;
const workspace = { workspaceId: doc.id, workspaceUid: doc.uid };
const cardScope = card => ({ cardId: card.id, cardUid: card.uid });
const unitScope = { ...cardScope(paragraph), unitId: unit.id, unitUid: unit.uid };
const sentenceScope = { ...unitScope, segmentId: sentence.id, segmentUid: sentence.uid };
const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -23, edgePitch: 0 };
const channels = { text: { preferences }, meaning: { preferences } };
const recipe = { name: 'B fixture', policy: 'auto', ...captureBookBodyPackageProfiles(doc, channels),
  heading: captureBookHeadingPackageProfiles(doc, channels) };
recipe.heading.text.heading = { mode: 'follow-narrator' };
const packageContext = { packageId: randomUUID(), workspaceUid: doc.uid, revision: 1 };
const saved = applyTextDataManagementCommand(fixture.snapshot, {
  type: 'document.update', payload: { id: doc.id, audioPackage: {
    workspaceUid: doc.uid, action: 'create', packageId: packageContext.packageId, recipe
  } }
}, { boundary: 'disposable', selection: { workspaceId: doc.id }, permissions: ['catalog', 'content'], bookAuthoring: true }).snapshot;
const snapshot = { ...saved, documents: saved.documents.map(row => row.id !== doc.id ? row : {
  ...row, metadata: { ...row.metadata, bookMainTitleV1: { mode: 'workspace-name' } }
}) };
const missing = async () => ({ status: 'missing' });
const plan = async (request = {}, source = snapshot, read = missing) => planBookGenerateMissing({
  ...captureBookGenerateMissing({ scope: { ...workspace, ...sentenceScope }, channels: ['text'], representations: ['split'],
    packageContext, ...request }), snapshot: source, read, assertCurrent() {}
});

test('B scopes validate native ancestry and union selected owner, representation and channel exactly once', async () => {
  const scope = { ...workspace, selected: [unitScope, { ...sentenceScope, channels: ['text'] },
    { heading: 'main-title', representations: ['main-title'], channels: ['text'] }] };
  const result = await plan({ scope, channels: ['text', 'meaning'], representations: ['split', 'main-title'] });
  assert.equal(result.rows.length, unit.segments.length * 2 + 1);
  assert.equal(result.rows.filter(row => row.ownerUid === sentence.uid && row.channel === 'text').length, 1);
  assert.equal(result.rows.find(row => row.representation === 'main-title').request.descriptor.rate, -23);
  await assert.rejects(plan({ scope: { ...workspace, ...sentenceScope, unitUid: 'wrong' } }), { code: 'OUT_OF_SCOPE' });
  await assert.rejects(plan({ scope: { ...workspace, selected: [unitScope, { ...sentenceScope, segmentUid: 'wrong' }] } }), { code: 'OUT_OF_SCOPE' });
  const speakerId = getTextStructuredSegmentSpeakerId(scene.segments[0]);
  const speakers = await plan({ scope: { ...workspace, role: 'speaker', speakerId } });
  assert.deepEqual(speakers.rows.map(row => row.ownerUid),
    doc.blocks.flatMap(block => block.segments).filter(row => getTextStructuredSegmentSpeakerId(row) === speakerId).map(row => row.uid));
  const narrators = await plan({ scope: { ...workspace, role: 'narrator' }, representations: ['split', 'full-paragraph'] });
  assert(narrators.rows.every(row => row.representation !== 'split' || row.cardId !== scene.id));
  await assert.rejects(plan({ scope: { ...workspace, ...cardScope(scene) }, representations: ['main-title'] }), { code: 'INVALID_AUDIO_SCOPE' });
});

test('B exact recipe ignores live settings, fails closed and discloses ordered Full prerequisites', async () => {
  const full = await plan({ scope: { ...workspace, ...cardScope(scene) }, representations: ['full-conversation'],
    optionsByChannel: { text: { audioSourceMode: 'tts-only', globalRate: 1.7, preferences: { edgeTextVoiceId: 'en-US-AnaNeural', edgeRate: 40 } } } });
  const row = full.rows.find(row => row.requested);
  assert.equal(row.action, 'compose');
  assert.deepEqual(full.compositions[0].inputs.map(row => row.target.segmentUid), scene.segments.filter(row => row.text?.trim()).map(row => row.uid));
  assert(row.request.descriptor.composition.every(item => item.playbackRate === 1));
  assert(full.edge.every(item => item.entry.descriptor.rate === -23));
  await assert.rejects(plan({ packageContext: { ...packageContext, revision: 2 } }), { code: 'STALE_AUDIO_PACKAGE' });
  await assert.rejects(plan({ packageContext: { ...packageContext, workspaceUid: 'wrong' } }), { code: 'INVALID_AUDIO_PACKAGE' });
  await assert.rejects(plan({ packageContext: null }), { code: 'INVALID_AUDIO_PACKAGE' });
  const legacy = await plan({ packageContext: undefined, optionsByChannel: { text: { preferences: { ...preferences, edgeRate: 5 } } } });
  assert.equal(legacy.rows[0].request.descriptor.rate, 5);
});

test('B custom recording leaves exact gap and adoption requires verified native bytes', async () => {
  const custom = { voiceId: 'en-GB-RyanNeural', rate: 11, pitch: -3 };
  const before = await plan({ customProfilesByChannel: { text: custom } });
  const row = before.rows[0];
  assert.equal(row.recordingIntent, 'alternative');
  assert.equal(row.packageExact.status, 'missing');
  assert.deepEqual(Object.fromEntries(Object.keys(custom).map(key => [key, row.request.descriptor[key]])), custom);
  const binary = { format: 'mp3', sampleRate: 24000, bytes: 4096, digest: '1'.repeat(64) };
  const recorded = applyBookQaAudioOperation(snapshot, [{ ...row.request, binary }]).snapshot;
  const read = async key => key === row.fingerprint ? { status: 'ready', binary } : { status: 'missing' };
  const after = await plan({}, recorded, read);
  assert.equal(after.rows[0].status, 'other-profile');
  assert.equal(after.summary.missingExact, 1);
  const adopt = (read, source = recorded) => planBookPackageAdoption({ snapshot: source, scope: { ...workspace, ...sentenceScope },
    channels: ['text'], representations: ['split'], read, assertCurrent() {} });
  assert.deepEqual(await adopt(missing), []);
  const [suggestion] = await adopt(read);
  assert.equal(suggestion.role, 'narrator');
  assert.deepEqual(suggestion.evidence, [{ ownerUid: sentence.uid, fingerprint: row.fingerprint, binary }]);
  assert.equal(suggestion.profile.pitch, custom.pitch);
  const unavailable = { text: { preferences: { edgeVoices: [{ id: custom.voiceId, available: false }] } } };
  const exact = await plan({ customProfilesByChannel: { text: custom }, optionsByChannel: unavailable }, recorded, read);
  assert.equal(exact.rows[0].status, 'ready');
  const blocked = await plan({ customProfilesByChannel: { text: custom }, optionsByChannel: unavailable });
  assert.equal(blocked.rows[0].reason, 'unreproducible-profile');
});
