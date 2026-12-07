import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { createTextGlobalUid } from '../src/domain/text/textGlobalIdentityDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../src/domain/text/textStructuredSpeakerIdentityDomain.js';
import { applyBookJsonImport, createBookJsonExport } from '../src/domain/text/bookQaTransferDomain.js';
import { BOOK_AUDIO_PACKAGES, updateBookAudioPackageMetadata } from '../src/domain/text/bookQaAudioPackageDomain.js';
import { captureBookBodyPackageProfiles, getBookBodyGenerationRequests, planBookConversationFullGeneration } from '../src/domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles, planBookAtomicGeneration } from '../src/domain/text/bookQaHeadingAudioDomain.js';
import { applyBookQaAudioOperation } from '../src/domain/text/bookQaAudioDomain.js';
import { BOOK_PACKAGE_COMPANION_FILENAME as companionPath, BOOK_PACKAGE_COMPANION_LIMIT,
  buildBookPackageCompanion, remapBookPackageCompanion } from '../src/domain/text/bookPortablePackageDomain.js';
import { exportBookPackagePortable, exportBookPortableAudio, scanBookPackagePortable } from '../src/services/audio/bookPortableAudioService.js';
import { exportBookNormalAudio } from '../src/services/audio/bookNormalAudioService.js';
import { buildStoredZipBlob } from '../src/services/audio/browserZipService.js';
import { openPortableAudioZip } from '../src/services/audio/textStructuredAudioZipArchiveService.js';

const fixture = createJourneyToLondonFixture();
const get = (snapshot, id = fixture.ids.documentId) => resolveTextLibraryDocumentTree(snapshot, id);
const doc = get(fixture.snapshot);
const [paragraph, scene] = doc.blocks;
const segment = scene.segments[0], unit = scene.units.find(unit => unit.id === segment.unitId);
const speakerId = getTextStructuredSegmentSpeakerId(segment);
const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -20, edgePitch: 0 };
const optionsByChannel = { text: { preferences }, meaning: { preferences } };
const recipe = { name: 'Companion fixture', policy: 'auto', ...captureBookBodyPackageProfiles(doc, optionsByChannel),
  heading: captureBookHeadingPackageProfiles(doc, optionsByChannel) };
recipe.heading.text.heading = { mode: 'follow-narrator' };
const exact = recipe.narrator.text.split.profile;
recipe.narrator.text.split.alternatives = [{ ...exact, rate: 5 }];
const profile = recipe.speakers.find(row => row.speakerId === speakerId).channels.text.split.profile;
recipe.exceptions.push({
  cardId: scene.id, cardUid: scene.uid, unitId: unit.id, unitUid: unit.uid, segmentId: segment.id, segmentUid: segment.uid,
  channel: 'text', representation: 'split', assignment: { profile: { ...profile, rate: 10 } }
}, {
  cardId: scene.id, cardUid: scene.uid, speakerId, channel: 'text', representation: 'split',
  assignment: { profile: { ...profile, rate: 14 } }
});
const packageId = randomUUID(), packages = [{ packageId, revision: 1 }];
const metadata = updateBookAudioPackageMetadata(doc, { action: 'create', workspaceUid: doc.uid, packageId, recipe });
const snapshot = { ...fixture.snapshot, documents: fixture.snapshot.documents.map(record => record.id === doc.id ? { ...record, metadata } : record) };
const source = get(snapshot);
const companion = buildBookPackageCompanion(source, packages);
const pack = createBookJsonExport(snapshot, { workspaceId: doc.id }, 'workspace');
const imported = applyBookJsonImport(snapshot, { candidate: pack, destination: { kind: 'root' } }, 800);
const copy = get(imported.snapshot, imported.result.documentIds[0]);
const scope = { workspaceId: doc.id, workspaceUid: doc.uid };
const zip = entries => buildStoredZipBlob(entries.map(([filename, blob]) => ({ filename,
  blob: blob instanceof Blob ? blob : new Blob([blob]) })), { relativePaths: true });

test('C1 same and copied Workspace remap scopes and real registry Speaker UIDs while JSON excludes recipe data', () => {
  const [same] = remapBookPackageCompanion(companion, source);
  assert.deepEqual(same.recipe, recipe);
  assert.equal(pack.documents[0].metadata[BOOK_AUDIO_PACKAGES], undefined);
  assert.equal(copy.metadata[BOOK_AUDIO_PACKAGES], undefined);
  const [mapped] = remapBookPackageCompanion(companion, copy);
  assert.deepEqual(mapped.unresolved, []);
  const targetSpeaker = getTextStructuredSpeakerRegistry(copy).find(row => row.id === speakerId);
  const sourceSpeaker = companion.owners.speakers.find(row => row.id === speakerId);
  assert.notEqual(targetSpeaker.uid, sourceSpeaker.uid);
  assert(targetSpeaker.sourceUids.includes(sourceSpeaker.uid));
  const mappedSegment = mapped.recipe.exceptions.find(row => row.segmentId);
  assert.notEqual(mappedSegment.segmentUid, segment.uid);
  const mappedBlock = copy.blocks.find(row => row.id === mappedSegment.cardId);
  assert.equal(mappedBlock.units.find(row => row.id === mappedSegment.unitId).segments.find(row => row.id === mappedSegment.segmentId).uid,
    mappedSegment.segmentUid);
  assert.deepEqual(mapped.recipe.heading.text.heading, { mode: 'follow-narrator' });
});

test('C1 foreign language or Workspace is rejected and ambiguous or recreated owners stay unresolved', () => {
  assert.throws(() => remapBookPackageCompanion(companion, { ...copy, meaningLanguage: 'other' }), { code: 'INVALID_PACKAGE_DESTINATION' });
  assert.throws(() => remapBookPackageCompanion(companion, { ...copy, metadata: {} }), { code: 'INVALID_PACKAGE_DESTINATION' });
  const ambiguous = structuredClone(copy);
  const card = ambiguous.blocks.find(row => row.metadata?.prolingoTextPackSource?.sourceUid === scene.uid);
  ambiguous.blocks.push({ ...card, uid: createTextGlobalUid('CARD'), id: 'CARD_OTHER' });
  assert(remapBookPackageCompanion(companion, ambiguous)[0].unresolved.filter(row => row.reason === 'ambiguous').length >= 2);
  const colliding = structuredClone(companion);
  const otherCard = createTextGlobalUid('CARD');
  colliding.owners.cards.push({ id: 'CARD_OTHER', uid: otherCard, kind: 'conversation' });
  colliding.recipes[0].exceptions.push({ ...colliding.recipes[0].exceptions.find(row => row.speakerId),
    cardId: 'CARD_OTHER', cardUid: otherCard, channel: 'meaning',
    assignment: { profile: recipe.speakers.find(row => row.speakerId === speakerId).channels.meaning.split.profile } });
  const destination = structuredClone(copy);
  destination.blocks.find(row => row.metadata?.prolingoTextPackSource?.sourceUid === scene.uid)
    .metadata.prolingoTextPackSource.sourceUids = [otherCard];
  assert(remapBookPackageCompanion(colliding, destination)[0].unresolved.filter(row => row.reason === 'ambiguous').length >= 3);
  const recreated = structuredClone(copy);
  const registry = recreated.metadata.speakerRegistryV1;
  const row = (Array.isArray(registry) ? registry : registry.speakers).find(row => row.id === speakerId);
  delete row.sourceUids;
  row.uid = createTextGlobalUid('SPEAKER');
  const [result] = remapBookPackageCompanion(companion, recreated);
  assert(result.unresolved.some(row => row.kind === 'speaker' && row.speakerId === speakerId));
  assert(result.unresolved.some(row => row.kind === 'exception' && row.reason === 'speaker-ancestry-mismatch'));
});

test('C1 companion reader rejects foreign fields, forged ancestry, nested/case duplicates and oversized payloads', async () => {
  const raw = JSON.stringify(companion);
  const read = async entries => scanBookPackagePortable(await zip(entries));
  await assert.rejects(read([[companionPath, JSON.stringify({ ...companion, activePackageId: packageId })]]), { code: 'INVALID_PACKAGE_COMPANION' });
  const forged = structuredClone(companion);
  forged.owners.segments[0].unitUid = createTextGlobalUid('CONTENT_UNIT');
  await assert.rejects(read([[companionPath, JSON.stringify(forged)]]), { code: 'INVALID_PACKAGE_COMPANION' });
  await assert.rejects(read([[companionPath, raw], ['nested/' + companionPath, raw]]), { code: 'INVALID_PACKAGE_COMPANION' });
  await assert.rejects(read([[companionPath.toUpperCase(), raw]]), { code: 'INVALID_PACKAGE_COMPANION' });
  await assert.rejects(read([[companionPath, ' '.repeat(BOOK_PACKAGE_COMPANION_LIMIT + 1)]]), { code: 'PORTABLE_LIMIT' });
});

test('C1 recipe-only archive has no manifest and reports zero assets when audio was requested or disabled', async () => {
  for (const includeAudio of [true, false]) {
    const output = await exportBookPackagePortable({ snapshot, scope, packages, includeAudio, read: async () => assert.fail('No audio binds exist') });
    assert.equal(output.report.physical, 0);
    assert.equal(output.report.audioRequested, includeAudio);
    assert.equal(output.manifest, null);
    assert.deepEqual((await openPortableAudioZip(output.blob)).entries.map(row => row.filename), [companionPath]);
    const scanned = await scanBookPackagePortable(output.blob);
    assert.deepEqual(scanned.companion, companion);
    assert.equal(scanned.assets.length, 0);
  }
});

test('C1 package audio selects only verified exact and requested alternates; legacy v3 and Listening ZIP stay audio only', async () => {
  const data = await readFile(new URL('./fixtures/a1b-1a/tone-440.mp3', import.meta.url));
  const blob = new Blob([data]);
  const binary = { format: 'mp3', sampleRate: 24000, bytes: blob.size, digest: createHash('sha256').update(data).digest('hex') };
  const first = paragraph.segments[0];
  const entries = [-20, 5, 40].map(edgeRate => getBookBodyGenerationRequests(source, paragraph, 'text',
    { segment: first, options: { preferences: { ...preferences, edgeRate } } })[0]);
  const recorded = applyBookQaAudioOperation(snapshot, entries.map(entry => ({ ...entry, binary })), 810).snapshot;
  const read = async () => ({ status: 'ready', binary, blob });
  const args = { snapshot: recorded, scope, packages, read, preferences: { ...preferences, edgeRate: 40 } };
  const primary = await exportBookPackagePortable(args);
  assert.deepEqual(primary.manifest.assets.map(row => row.fingerprint), [entries[0].fingerprint]);
  const alt = await exportBookPackagePortable({ ...args, includeAlternates: true });
  assert.deepEqual(new Set(alt.manifest.assets.map(row => row.fingerprint)), new Set(entries.slice(0, 2).map(row => row.fingerprint)));
  assert.equal(alt.manifest.packageVersion, 3);
  const legacy = await exportBookPortableAudio({ snapshot: recorded, workspaceId: doc.id, preferences, read });
  assert.equal(legacy.manifest.assets.length, 3);
  assert(!((await openPortableAudioZip(legacy.blob)).entries.some(row => row.filename === companionPath)));
  const listening = await exportBookNormalAudio({ snapshot: recorded, workspaceId: doc.id, preferences, read,
    channels: ['text'], representations: ['split'] });
  assert((await openPortableAudioZip(listening.blob)).entries.every(row => !row.filename.endsWith('.json')));
});

test('Package Listening selects exact Split, Title and Full Card inputs with channel, alternate, stale and cancellation fences', async () => {
  const mp3 = await readFile(new URL('./fixtures/a1b-1a/tone-440.mp3', import.meta.url));
  const wav = Buffer.alloc(46);
  for (const [offset, label] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']]) wav.write(label, offset);
  for (const [offset, value] of [[4, 38], [16, 16], [24, 48000], [28, 96000], [40, 2]]) wav.writeUInt32LE(value, offset);
  for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16]]) wav.writeUInt16LE(value, offset);
  const verified = (bytes, format, sampleRate) => ({ status: 'ready', blob: new Blob([bytes]),
    binary: { format, sampleRate, bytes: bytes.length, digest: createHash('sha256').update(bytes).digest('hex') } });
  const mono = verified(mp3, 'mp3', 24000);
  const derived = verified(wav, 'wav', 48000);
  const packageContext = { workspaceUid: doc.uid, packageId, revision: 1 };
  const authored = { ...snapshot, documents: snapshot.documents.map(row => row.id === doc.id
    ? { ...row, metadata: { ...row.metadata, bookMainTitleV1: { mode: 'workspace-name' } } } : row) };
  const owner = get(authored);
  const options = { preferences, packageContext };
  const first = paragraph.segments[0];
  const paragraphSplits = [-20, 5, 40].map(edgeRate => getBookBodyGenerationRequests(source, paragraph, 'text',
    { segment: first, options: { preferences: { ...preferences, edgeRate } } })[0]);
  const title = planBookAtomicGeneration(owner, null, 'mainTitle', 'text', preferences, options, true);
  const fullParagraph = getBookBodyGenerationRequests(source, paragraph, 'text', { options, full: true })[0];
  const { entry: fullScene, inputs } = planBookConversationFullGeneration(source, scene, 'text', options);
  assert(inputs.length > 1 && fullScene.descriptor.composition.every(input => input.playbackRate === 1));
  assert(title && fullParagraph);
  const recorded = applyBookQaAudioOperation(authored, [
    ...[...paragraphSplits, ...inputs, title, fullParagraph].map(entry => ({ ...entry, binary: mono.binary })),
    { ...fullScene, binary: derived.binary, trustedComposition: true }
  ], 811).snapshot;
  const read = async rf => rf === fullScene.fingerprint ? derived : mono;
  const args = { snapshot: recorded, workspaceId: doc.id, preferences: { ...preferences, edgeRate: 40 }, packageContext, read,
    channels: ['text'], representations: ['main-title', 'split', 'full'] };
  const standardOnly = applyBookQaAudioOperation(authored, [{ ...paragraphSplits[2], binary: mono.binary }], 812).snapshot;
  const standardOnlyArgs = { ...args, snapshot: standardOnly, representations: ['split'] };
  assert.equal((await exportBookNormalAudio(standardOnlyArgs)).blob, null);
  const explicitStandard = await exportBookNormalAudio({ ...standardOnlyArgs, packageContext: null });
  assert.equal(explicitStandard.report.authority.mode, 'workspace-default');
  assert.equal(explicitStandard.report.persisted, 1);

  const primary = await exportBookNormalAudio(args);
  assert.equal(primary.report.authority.packageId, packageId);
  const names = async blob => (await openPortableAudioZip(blob)).entries.map(entry => entry.filename);
  const primaryFiles = await names(primary.blob);
  assert(primaryFiles.every(name => !/_(ID|R\+5Pct|R\+40Pct)[_.]/u.test(name)));
  assert(primaryFiles.some(name => /\/00_Title\/.+_R-20Pct\.mp3$/u.test(name)));
  assert(primaryFiles.some(name => /\/Full_Card\/.+\.wav$/u.test(name)));
  assert(primaryFiles.some(name => /\/Full_Card\/.+_R-20Pct\.mp3$/u.test(name)));
  assert(primary.report.omissions.some(row => row.ref?.representation === 'split' && row.status === 'missing'));
  const alternate = await exportBookNormalAudio({ ...args, includeAlternate: true });
  const extra = (await names(alternate.blob)).filter(filename => !primaryFiles.includes(filename));
  assert.equal(extra.length, 1);
  assert.match(extra[0], /_R\+5Pct\.mp3$/u);
  const broken = await exportBookNormalAudio({ ...args, representations: ['full'],
    read: rf => rf === inputs[0].fingerprint ? { status: 'metadata-only' } : read(rf) });
  assert(broken.report.omissions.some(row => row.ref?.fingerprint === fullScene.fingerprint && row.status === 'unavailable-composition-input'));
  await assert.rejects(exportBookNormalAudio({ ...args, packageContext: { ...packageContext, revision: 2 } }), { code: 'STALE_AUDIO_PACKAGE' });
  const cancellation = new AbortController();
  await assert.rejects(exportBookNormalAudio({ ...args, signal: cancellation.signal, read: async rf => {
    cancellation.abort();
    return read(rf);
  } }), { code: 'AUDIO_CANCELLED' });
});
