import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

export async function checkBookPresetTransfer({ evaluate }) {
  const file = 'src/domain/text/textAudioManifestDomain.js';
  const historical = execFileSync('git', ['show', 'a60b861484eef13a3df4839cd4fd17a4b573688f:' + file], { encoding: 'utf8' });
  const result = await evaluate(`(async () => {
    const b = fixtureBook();
    const { buildStoredZipBlob } = await import('/src/services/audio/browserZipService.js');
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getTextStructuredSegmentSpeakerId } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const { getBookBodyGenerationRequests, captureBookBodyPackageProfiles } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const { BOOK_PACKAGE_COMPANION_FILENAME } = await import('/src/domain/text/bookPortablePackageDomain.js');
    const { canonicalJsonStringify: canon } = await import('/src/domain/text/textCanonicalFingerprintDomain.js');
    const original = fixtureProps('[data-text-structured-player]', 'documentTree');
    const identify = doc => ({ workspaceId: doc.id, workspaceUid: doc.uid });
    const source = identify(original);
    const [paragraph] = original.blocks.filter(block => block.blockType === 'paragraph');
    const [scene] = original.blocks.filter(block => block.blockType === 'conversation');
    const { segments: [sentence] } = scene.units[0];
    const speakerId = getTextStructuredSegmentSpeakerId(sentence);
    const liveSpeaker = scene.segments.map(getTextStructuredSegmentSpeakerId).find(id => id && id !== speakerId);
    const render = (block, segment, voiceId) => getBookBodyGenerationRequests(original, block, 'text', { segment, options: {
      generationRender: { engine: 'edge', voiceId, rate: 10, pitch: -4 }
    } })[0];
    const [recorded, alternate] = ['en-GB-RyanNeural', 'en-GB-SoniaNeural'].map(voice => render(scene, sentence, voice));
    const voice = { source: 'live', live: { identity: fixtureInventory[0], rate: 1.2, pitch: 0.75 } };
    const recordedIntent = { source: 'recorded', profile: getBookRecordedProfileFromDescriptor(recorded.descriptor),
      alternatives: [getBookRecordedProfileFromDescriptor(alternate.descriptor)], followOrdinary: true,
      policy: ['custom-tts', 'alternative-local', 'skip'] };
    const saved = async recipe => b.presetDrafts.publish(b.presetDrafts.replace(b.presetDrafts.open(original.uid), {
      ...b.presetDrafts.get(original.uid).recipe, ...recipe
    }), 'first-save');
    const live = await saved({ name: 'Live transfer', arrangement: 'single', narrator: { text: { split: voice } },
      unassignedPolicy: 'ordinary-combination' });
    const mixed = await saved({ name: 'Mixed transfer', narrator: { text: { split: voice, full: voice } },
      heading: { text: { heading: { mode: 'follow-narrator', policy: 'skip' } } },
      speakers: [{ speakerId, channels: { text: { split: recordedIntent } } },
        { speakerId: liveSpeaker, channels: { text: { split: voice } } }],
      exceptions: [{ cardId: scene.id, cardUid: scene.uid, unitId: scene.units[0].id, unitUid: scene.units[0].uid,
        segmentId: sentence.id, segmentUid: sentence.uid, channel: 'text', representation: 'split', assignment: recordedIntent }],
      unassignedPolicy: 'ordinary-combination' });
    const legacyId = crypto.randomUUID();
    const legacy = await b.session.dispatch({ type: 'document.update', payload: { id: original.id, audioPackage: {
      workspaceUid: original.uid, action: 'create', packageId: legacyId, recipe: { name: 'Legacy', policy: 'skip', heading: {},
        ...captureBookBodyPackageProfiles(original, { text: { preferences: {} }, meaning: { preferences: {} } }) }
    } } }, { expectedRevision: b.session.getState().revision });
    if (!legacy.ok) throw Error(legacy.error.message);
    const exportFor = (recipe, includeAudio = true) => b.packages.exportPortable({
      scope: source, packages: [{ packageId: recipe.packageId, revision: recipe.revision }], includeAudio, includeAlternates: true
    });
    await b.audio.submit([recorded, alternate].map(entry => ({ ...entry, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) })));
    const liveArchive = await exportFor(live);
    const mixedArchive = await exportFor(mixed);
    const legacyArchive = await exportFor({ packageId: legacyId, revision: 1 });
    const ctx = { workspaceUid: original.uid, packageId: mixed.packageId, revision: 1 };
    const coverage = await b.packages.verifyCoverage({ scope: { ...source, channels: ['text'] },
      packageId: mixed.packageId, recipeRevision: mixed.revision, expectedRevision: b.session.getState().revision, isCurrent: () => true });
    const listening = await b.audio.exportNormal({ workspaceId: original.id, channels: ['text'],
      representations: ['split', 'full', 'unit'], packageContext: ctx });
    const route = b.presetAudio.describeNavigation({ action: 'download',
      scope: { ...source, cardId: paragraph.id, cardUid: paragraph.uid }, channels: ['text'],
      representations: ['split'], packageContext: ctx, focusOrigin: { id: 'coverage-row' } });
    const exact = b.presetAudio.describeNavigation({ action: 'download',
      scope: { ...source, cardId: scene.id, cardUid: scene.uid, segmentId: sentence.id, segmentUid: sentence.uid },
      channels: ['text'], representations: ['split'], profile: recordedIntent.profile });
    const importRoute = b.presetAudio.describeNavigation({ action: 'import', scope: source });
    const editRoute = b.presetAudio.describeNavigation({ action: 'edit', scope: source, packageContext: ctx,
      channels: ['text'], representations: ['split'] });
    const oldSource = ${JSON.stringify(historical)}.replace(/from '([^']+)'/gu,
      (_, path) => "from '" + new URL(path, location.origin + '/${file}').href + "'");
    const oldModule = await import(URL.createObjectURL(new Blob([oldSource], { type: 'text/javascript' })));
    const oldRejects = (() => { try { oldModule.validateProLingoTextAudioManifest(mixedArchive.manifest); return false; } catch { return true; } })();
    const json = b.session.exportBookJson('workspace');
    const copy = await b.session.dispatch({ type: 'bookPack.import', payload: { candidate: json, destination: { kind: 'root' } } });
    if (!copy.ok) throw Error(copy.error.message);
    const target = resolveTextLibraryDocumentTree(b.session.getSnapshot(), copy.result.documentIds[0]);
    b.session.navigate({ workspaceId: target.id });
    const destination = identify(target);
    await b.ordinaryPlayback.dispatch(target.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
      target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: fixtureInventory[0], rate: 1.4 } });
    const before = canon(b.ordinaryPlayback.get(target.uid).value);
    const preview = file => b.packages.previewPortableImport({ file, destination, expectedRevision: b.session.getState().revision,
      expectedCoverageRevision: b.audio.getCoverageRevision(), isCurrent: () => true });
    const scan = (archive, packageId) => preview(archive.blob).then(handle => b.packages.confirmPortableImport(handle, { packageIds: [packageId] }));
    const savedLive = await scan(liveArchive, live.packageId);
    const savedMixed = await scan(mixedArchive, mixed.packageId);
    const savedLegacy = await scan(legacyArchive, legacyId);
    for (const result of [savedLive, savedMixed, savedLegacy]) if (result.recipes.stopped) throw Error(JSON.stringify(result.recipes.stopped));
    const [newLive, newMixed] = b.packages.list(target.uid);
    const versionFile = fields => buildStoredZipBlob([{ filename: BOOK_PACKAGE_COMPANION_FILENAME, blob: new Blob([
      JSON.stringify({ ...mixedArchive.companion, ...fields })
    ]) }], { relativePaths: true });
    const unknown = await preview(await versionFile({ schemaVersion: 99 })).then(() => null, error => error.code);
    const malformed = await preview(await versionFile({ owners: { ...mixedArchive.companion.owners, segments: [] } }))
      .then(() => null, error => error.code);
    const audioOnly = await b.audio.importPortable([mixedArchive.blob], { workspaceId: target.id });
    const refer = newMixed.exceptions[0];
    const [remapped] = newMixed.speakers;
    return { versions: [liveArchive.companion.schemaVersion, mixedArchive.companion.schemaVersion, legacyArchive.companion.schemaVersion],
      copied: savedMixed.assets.logicalCommitted, physical: mixedArchive.manifest.assets.length, oldRejects,
      metadataOnly: !!liveArchive.blob && !liveArchive.manifest && savedLive.assets === null,
      nativePreserved: canon(newLive.narrator) === canon(live.narrator)
        && newLive.unassignedPolicy === live.unassignedPolicy && newLive.arrangement === live.arrangement,
      mixedPreserved: canon(newMixed.narrator) === canon(mixed.narrator) && canon(newMixed.heading) === canon(mixed.heading)
        && canon(refer.assignment) === canon(recordedIntent) && canon(remapped.channels) === canon(mixed.speakers[0].channels),
      mapped: refer.cardUid !== scene.uid && refer.unitUid !== scene.units[0].uid && refer.segmentUid !== sentence.uid,
      preferencesUnchanged: before === canon(b.ordinaryPlayback.get(target.uid).value),
      allInactive: b.presetAudio.read(target.uid).presets.every(row => !row.active),
      unknown, malformed, audioOnly, routes: [route.view, exact.view, importRoute.view, editRoute.view],
      exactRoute: canon(exact.profile) === canon(recordedIntent.profile) && exact.scope.segmentUid === sentence.uid
        && route.focusOrigin.id === 'coverage-row' && editRoute.packageContext.revision === mixed.revision,
      liveConversation: coverage.slots.find(slot => slot.cardUid === scene.uid && slot.representation === 'full-conversation')?.generationBlocker,
      listening: { logical: listening.report.logical, live: listening.report.omissions.some(row => row.status === 'live-primary'),
        missing: listening.report.omissions.some(row => ['missing', 'missing-unit-input', 'unassigned'].includes(row.status)) },
      noRecipeInJson: !Object.hasOwn(json.documents[0].metadata, 'bookAudioPackagesV1') };
  })()`);
  assert.deepEqual(result.versions, [2, 2, 1]);
  assert.equal(result.oldRejects, true);
  assert.equal(result.metadataOnly, true);
  assert.equal(result.nativePreserved, true);
  assert.equal(result.mixedPreserved, true);
  assert.equal(result.mapped, true);
  assert.equal(result.preferencesUnchanged, true);
  assert.equal(result.allInactive, true);
  assert.equal(result.copied, 2);
  assert.equal(result.physical, 2);
  assert.equal(result.unknown, 'UNSUPPORTED_PACKAGE_VERSION');
  assert.equal(result.malformed, 'UNRESOLVED_PACKAGE_OWNERS');
  assert.match(JSON.stringify(result.audioOnly), /PACKAGE_IMPORT_REQUIRED/u);
  assert.deepEqual(result.routes, ['preset', 'default', 'import', 'edit']);
  assert.equal(result.exactRoute, true);
  assert.equal(result.liveConversation, 'live-primary');
  assert.deepEqual(result.listening, { logical: 1, live: true, missing: true });
  assert.equal(result.noRecipeInJson, true);
  console.log('F6-C2-D browser fixture passed: V1/V2 portable round trips, exact proof reuse and remapping, version rejection and Listening omissions');
}
