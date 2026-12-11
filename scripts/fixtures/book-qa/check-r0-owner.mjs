import { readdir, open, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function recoverOwnerExports() {
  const { createR0Closure, openR0Book } = await import('/scripts/fixtures/book-qa/r0-closure.mjs');
  const { captureV2 } = await import('/scripts/fixtures/book-qa/r0-closure-recovery.js');
  const { exactJson, proofOf, readText, requestResult } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { restoreDisposableTextManagementDatabaseBackup: restore, seedDisposableTextManagementDatabase: seed,
    inspectStrictTextManagementBackup } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const { getTextStructuredFullAudioArtifacts } = await import('/src/domain/text/textStructuredSplitFullDomain.js');
  const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
  const { backfillTextContentUnits } = await import('/src/domain/text/textContentUnitDomain.js');
  const { inspectBookJson } = await import('/src/domain/text/bookQaTransferDomain.js');
  const { validateProLingoTextAudioManifest } = await import('/src/domain/text/textAudioManifestDomain.js');
  const { validateBookPortableAudioManifest, portableFilenameMatches } = await import('/src/domain/text/bookPortableAudioManifestDomain.js');
  const { listBookPortableTargets, resolveBookPortableReference } = await import('/src/domain/text/bookPortableAudioDomain.js');
  const { openPortableAudioZip } = await import('/src/services/audio/textStructuredAudioZipArchiveService.js');
  const { buildStoredZipBlob } = await import('/src/services/audio/browserZipService.js');
  const { validateBookAudioBytes, digestBookAudioBytes } = await import('/src/services/audio/bookQaAudioBytes.js');
  const { validateBookPackageCompanion } = await import('/src/domain/text/bookPortablePackageDomain.js');
  const assert = (ok, message) => { if (!ok) throw Error(message); };
  const same = (a, b) => exactJson(a) === exactJson(b);
  const files = [...document.querySelector('#r0-input').files];
  const select = (pattern, count = 1) => {
    const matches = files.filter(file => pattern.test(file.name));
    assert(matches.length === count, `Unexpected file count for ${pattern}`);
    return count === 1 ? matches[0] : matches;
  };
  const json = async file => JSON.parse(await file.text());
  const manifestName = 'prolingo-text-audio-manifest.json';
  const companionName = 'prolingo-book-audio-packages.json';
  const readEntry = (zip, filename) => {
    const item = zip.entries.find(row => row.filename === filename);
    assert(item, `Archive member is missing: ${filename}`);
    return zip.read(item);
  };
  const scope = 'prolingo_book_d3b_qa_c2_r0_closure_owner' + Date.now();
  const v1 = scope + '_v1';
  const source = await json(select(/^ProLingo__TEXT_DB_BACKUP__.*\.json$/u));
  const { snapshot: sourceSnapshot } = inspectStrictTextManagementBackup(source);
  const prefsV1 = await json(select(/^playback-preferences\.json$/u));
  const settings = JSON.parse(prefsV1.prolingo_text_structured_preferences_v1);
  const generation = JSON.parse(prefsV1.prolingo_text_structured_audio_generation_preferences_v1);
  assert(source.database.dbVersion === 1 && source.database.schemaVersion === 1 && settings.audioSourceMode === 'local-first'
    && settings.playbackRepresentationMode === 'split' && generation.bulkGenerateSplit && generation.bulkGenerateFull, 'V1 checkpoint or preferences differ from recorded workflow');
  const splitOwners = sourceSnapshot.audioVariants.map(row => ({ row, kind: 'split', id: row.metadata.audioRenderFingerprintV1,
    descriptor: row.metadata.audioRenderDescriptorV1, segment: sourceSnapshot.segments.find(s => s.id === row.segmentId) }));
  const fullOwners = sourceSnapshot.blocks.flatMap(card => getTextStructuredFullAudioArtifacts(card).map(row => ({ row, kind: 'full', id: row.id, descriptor: row.descriptor, card })));
  const ownerByFingerprint = new Map([...splitOwners, ...fullOwners].map(owner => [owner.id, owner]));
  const legacy = new Map();
  let duplicateV1 = 0;
  for (const file of select(/^ProLingo_Text_Audio_Portable_.*\.zip$/u, 3)) {
    const zip = await openPortableAudioZip(file);
    const manifest = validateProLingoTextAudioManifest(await json(await readEntry(zip, manifestName)));
    assert(manifest.packageVersion === 2 && zip.entries.length === manifest.entries.length + 2, 'V1 archive differs from its manifest');
    await readEntry(zip, 'AUDIO_INDEX.csv');
    for (const row of manifest.entries) {
      const owner = ownerByFingerprint.get(row.identity);
      assert(owner && row.representation === owner.kind && same(row.render, owner.descriptor)
        && portableFilenameMatches(row.filename, row.identity, row.render, 'mp3'), 'V1 render identity differs from backup');
      const card = owner.card ?? sourceSnapshot.blocks.find(item => item.id === owner.segment?.blockId);
      const doc = sourceSnapshot.documents.find(item => item.id === card?.documentId);
      const voices = row.render.channel === 'text' ? generation.bulkTextVoiceIds : generation.bulkMeaningVoiceIds;
      assert(voices.includes(row.render.voiceId) && row.references.length === 1, 'V1 reference or recorded voice does not match preferences');
      const [ref] = row.references;
      assert(ref.documentId === doc.id && ref.documentUid === doc.uid && ref.cardId === card.id && ref.cardUid === card.uid
        && ref.channel === row.render.channel && ref.voiceId === row.render.voiceId && (owner.kind === 'full'
          || ref.segmentId === owner.segment.id && ref.segmentUid === owner.segment.uid && ref.audioVariantId === owner.row.id), 'V1 manifest owner differs from backup');
      const blob = await readEntry(zip, row.filename);
      const binary = await validateBookAudioBytes(blob, 'mp3');
      assert(binary.bytes === row.size, 'V1 archive size proof differs');
      const id = owner.row.metadata.stagingId;
      const existing = legacy.get(id);
      if (existing) {
        assert(existing.digest === binary.digest, 'Owner V1 overlapping archives disagree on bytes');
        duplicateV1++;
      } else legacy.set(id, { blob, digest: binary.digest, metadata: { id, mode: 'text', hasBlob: true, mapKey: row.identity,
        metadata: { documentId: doc.id, channel: row.render.channel, ...(owner.kind === 'full' ? { blockId: card.id }
          : { segmentId: owner.segment.id, audioVariantId: owner.row.id }) } } });
    }
  }
  assert(legacy.size === ownerByFingerprint.size && legacy.size === 6, 'V1 backup has uncovered recordings');
  await restore({ dbName: v1, backup: source });
  const sourceRows = await readText(v1);
  const aged = await requestResult(indexedDB.open(v1, 1));
  const closure = createR0Closure(scope, { getLegacyAudio: async id => legacy.get(id), legacySettings: prefsV1 });
  let blocked;
  try { await closure.prepare(); }
  catch (error) { blocked = error.message.includes('open V1 writer'); }
  finally { aged.close(); }
  assert(blocked && await closure.route() === null, 'Open legacy client did not block the cutover');
  await closure.prepare();
  const sealed = await readText(v1);
  let lateWriter;
  try { (await requestResult(indexedDB.open(v1, 1))).close(); }
  catch (error) { lateWriter = error.name; }
  assert(sealed.sealed && same(sealed.rows, sourceRows.rows) && lateWriter === 'VersionError', 'V1 seal lost source data or admitted an old writer');
  const migrated = await closure.build('v1');
  await closure.publish();
  const archiveV1 = await captureV2(migrated);
  assert(archiveV1.bindings === legacy.size && archiveV1.rows.audioVariants.every(row => sourceSnapshot.audioVariants.some(variant => variant.id === row.id)),
    'V1-to-V2 candidate lost an exact binding or variant identity');

  const workspace = await json(select(/^PL_BOOK_WORKSPACE_.*\.json$/u));
  const inspected = inspectBookJson(workspace);
  assert(inspected.workspaceCount === 1, 'Expected one exported Book V2 Workspace');
  const [oldBook] = workspace.documents;
  const audioFile = select(/^PL_PORTABLE__.*(?<!-packages)\.zip$/u);
  const packageFile = select(/^PL_PORTABLE__.*-packages\.zip$/u);
  const audioZip = await openPortableAudioZip(audioFile);
  const packageZip = await openPortableAudioZip(packageFile);
  const audio = validateBookPortableAudioManifest(await json(await readEntry(audioZip, manifestName)));
  const packageAudio = validateBookPortableAudioManifest(await json(await readEntry(packageZip, manifestName)), 4);
  const companion = validateBookPackageCompanion(await json(await readEntry(packageZip, companionName)));
  const [recipe] = companion.recipes;
  assert(companion.recipes.length === 1 && companion.workspace.uid === oldBook.uid && companion.workspace.id === oldBook.id
    && companion.workspace.textLanguage === oldBook.textLanguage && companion.workspace.meaningLanguage === oldBook.meaningLanguage,
  'Portable package Workspace differs from Book JSON');
  assert(audioZip.entries.length === audio.assets.length + 2 && packageZip.entries.length === packageAudio.assets.length + 3,
    'Portable archives contain unexpected members');
  await readEntry(audioZip, 'AUDIO_INDEX.csv');
  await readEntry(packageZip, 'AUDIO_INDEX.csv');
  const primary = new Map(audio.assets.map(row => [row.fingerprint, row]));
  const refKeys = new Set(audio.references.map(ref => exactJson(ref)));
  assert(packageAudio.assets.every(row => primary.get(row.fingerprint)?.digest === row.digest)
    && packageAudio.references.every(ref => refKeys.has(exactJson(ref))), 'Book Audio and Package archives disagree');

  const prefsV2 = await json(select(/^book-v2-playback-preferences\.json$/u));
  const [prefKey] = Object.keys(prefsV2);
  const prefix = 'prolingo-book-package-playback-v2:';
  assert(Object.keys(prefsV2).length === 1 && prefKey.startsWith(prefix)
    && JSON.parse(prefKey.slice(prefix.length))[1] === oldBook.uid, 'Book preference envelope is outside the selected Workspace');
  const envelope = JSON.parse(prefsV2[prefKey]);
  const { preferences } = envelope;
  const banks = Object.values(preferences.ordinary).filter(bank => bank && typeof bank === 'object');
  const localEntries = Object.values(preferences.ordinary.local).flatMap(bank => bank?.entries ?? []);
  assert(envelope.schemaVersion === 2 && preferences.packageId === recipe.packageId && !preferences.rates.length && !preferences.tts.length && !preferences.policies.length
    && banks.every(system => ['single', 'combination'].every(arrangement => system[arrangement].entries.every(row => row.scope === 'all'))),
  'Selected preference reference differs or requires additional scoped remapping');
  const library = scope + '_candidate_book';
  const empty = backfillTextContentUnits({ schemaVersion: 1, initialized: true, activeDocumentId: null, counters: {},
    collections: [], documents: [], blocks: [], segments: [], audioVariants: [] }).snapshot;
  await seed({ dbName: library, snapshot: empty, createOnly: true });
  let book = await openR0Book(library);
  let entries, restoredPreset, uid, audioResults, coverage, trusted = 0, localProfiles;
  try {
    const copy = await book.session.dispatch({ type: 'bookPack.import', payload: { candidate: workspace, destination: { kind: 'root' } } });
    assert(copy.ok, copy.error?.message || 'Book Workspace import failed');
    const [id] = copy.result.documentIds;
    const tree = resolveTextLibraryDocumentTree(book.session.getSnapshot(), id);
    uid = tree.uid;
    book.session.navigate({ workspaceId: id });
    const scope = { workspaceId: id, workspaceUid: uid };
    const preview = await book.packages.previewPortableImport({ file: packageFile, destination: scope, isCurrent: () => true,
      expectedRevision: book.session.getState().revision, expectedCoverageRevision: book.audio.getCoverageRevision() });
    const pkg = await book.packages.confirmPortableImport(preview, { packageIds: [recipe.packageId] });
    assert(!pkg.recipes.stopped && !pkg.recipes.unresolved?.length && pkg.assets.physicalValidated === packageAudio.assets.length,
      `Portable package import incomplete: ${JSON.stringify(pkg.recipes.stopped ?? pkg.assets.issues)}`);
    restoredPreset = book.packages.list(uid).find(row => row.packageId === pkg.recipes.imported[0].packageId);
    assert(restoredPreset?.name === recipe.name && !book.presetAudio.read(uid).presets.some(row => row.active), 'Imported Book preset did not stay inactive');
    const result = await book.audio.importPortable([audioFile], { workspaceId: id });
    assert(!result.stopped && !result.issues.length && result.physicalValidated === audio.assets.length && result.logicalMatched === audio.references.length,
      `Portable Audio did not fully match: ${JSON.stringify({ stopped: result.stopped, issues: result.issues.slice(0, 3), matched: result.logicalMatched })}`);
    const snapshot = book.session.getSnapshot();
    const targets = listBookPortableTargets(snapshot, id);
    entries = audio.references.map(ref => {
      const asset = primary.get(ref.fingerprint);
      const result = resolveBookPortableReference(snapshot, targets, ref, asset, true);
      assert(result.status === 'matched', `Book logical reference failed final lineage readback: ${result.status}`);
      return { entry: result.entry, digest: asset.digest, representation: ref.representation };
    });
    const derived = entries.filter(row => row.representation === 'full-conversation');
    for (const row of derived) {
      try { await book.audio.generate([row.entry]); }
      catch (error) { if (error.code !== 'AUDIO_BYTE_CONFLICT') throw error; }
      const found = await book.audio.readRuntime(row.entry, { withUrl: false });
      assert(found.binary?.digest === row.digest, 'Derived Full bytes changed during local recomposition check');
      if (found.trustedComposition) trusted++;
    }
    audioResults = { packageValidated: pkg.assets.physicalValidated, validated: result.physicalValidated, matched: result.logicalMatched,
      alreadyAvailable: result.alreadyAvailable, derived: derived.length, trusted };
    localProfiles = localEntries.map(({ channel, representation, value }) => ({ channel, representation, voice: value.voiceId,
      matchingRecordings: audio.references.filter(ref => {
        const profile = primary.get(ref.fingerprint).descriptor;
        return ref.channel === channel && (representation === 'heading' ? ref.representation.includes('heading') || ref.representation === 'main-title'
          : ref.representation === representation) && ['engine', 'voiceId', 'rate', 'pitch', 'language', 'rendererVersion', 'codecProfile']
          .every(key => profile[key] === value[key]);
      }).length }));
  } finally { book.session.dispose(); }
  const remappedPreferences = { ...preferences, packageId: restoredPreset.packageId };
  localStorage.setItem(prefix + JSON.stringify([library, uid]), JSON.stringify({ ...envelope, preferences: remappedPreferences }));
  book = await openR0Book(library);
  try {
    const read = book.presetAudio.read(uid);
    assert(!read.warning && read.lastPresetId === restoredPreset.packageId && read.lastPresetRevision === null
      && same(book.ordinaryPlayback.get(uid).value, remappedPreferences), 'Remapped preference envelope failed Book runtime readback');
    const counts = {};
    for (const { entry, digest, representation } of entries) {
      const found = await book.audio.readRuntime(entry, { withUrl: false });
      assert(found.status === 'ready' && found.binary.digest === digest, `Recovered Book bytes failed: ${representation} ${found.status}`);
      counts[representation] = (counts[representation] ?? 0) + 1;
    }
    coverage = counts;
  } finally { book.session.dispose(); }
  const checkpoint = await captureV2(library);
  assert(checkpoint.bindings === entries.length, 'Book checkpoint is incomplete');
  const listening = await openPortableAudioZip(select(/^PL_LISTENING__.*\.zip$/u));
  const listeningCounts = { mp3: 0, wav: 0, byteMatches: 0 };
  const knownDigests = new Set(audio.assets.map(asset => asset.digest));
  for (const row of listening.entries) {
    const ext = row.filename.split('.').at(-1);
    assert(['mp3', 'wav'].includes(ext), 'Unexpected Listening archive member');
    const binary = await validateBookAudioBytes(await listening.read(row), ext);
    listeningCounts[ext]++;
    if (knownDigests.has(binary.digest)) listeningCounts.byteMatches++;
  }
  assert(fixtureCanonicalTouches === 0 && fixtureSynthesisCalls === 0, 'Unexpected canonical access, deletion or synthesis');
  const records = [archiveV1, checkpoint].map(({ audio, ...rest }, index) => ({ ...rest, audio: {
    ...audio, audioBlob: audio.audioBlob.map(({ id, blob }, number) => ({ id, type: blob.type, path: `bytes-${index}-${number}` }))
  } }));
  const external = await buildStoredZipBlob([{ filename: 'r0-checkpoint.json', blob: new Blob([JSON.stringify({ records, prefsV1 })]) },
    ...[archiveV1, checkpoint].flatMap((value, index) => value.audio.audioBlob.map(({ blob }, number) => ({ filename: `bytes-${index}-${number}`, blob }))) ]);
  const url = URL.createObjectURL(external);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'r0-owner-cold-recovery.zip';
  link.click();
  return { scope, uid, presetId: restoredPreset.packageId, presetRevisions: [recipe.revision, restoredPreset.revision],
    v1: { split: splitOwners.length, full: fullOwners.length, duplicateV1, fence: lateWriter, legacy: sealed.rows.documents.filter(doc => doc.editorModel === 'legacy-line-v1').length,
      units: archiveV1.rows.contentUnits.length, preferences: Object.keys(prefsV1).length, preferenceProof: proofOf(prefsV1) },
    v2: { cards: workspace.blocks.length, units: workspace.contentUnits.length, segments: workspace.segments.length, ...audioResults, coverage,
      localProfiles, protectedSchema: envelope.schemaVersion }, listening: listeningCounts };
}

async function coldRestore(result) {
  const { restoreV2, captureV2 } = await import('/scripts/fixtures/book-qa/r0-closure-recovery.js');
  const { proofOf } = await import('/scripts/fixtures/book-qa/r0-closure-storage.js');
  const { openR0Book } = await import('/scripts/fixtures/book-qa/r0-closure.mjs');
  const { openPortableAudioZip } = await import('/src/services/audio/textStructuredAudioZipArchiveService.js');
  const zip = await openPortableAudioZip(document.querySelector('#r0-input').files[0]);
  const read = path => zip.read(zip.entries.find(entry => entry.filename === path));
  const { records, prefsV1 } = JSON.parse(await (await read('r0-checkpoint.json')).text());
  if (proofOf(prefsV1) !== result.v1.preferenceProof || records.length !== 2) throw Error('Cold recovery manifest differs');
  const existing = await indexedDB.databases();
  if (records.some(record => existing.some(db => db.name === record.library))) throw Error('Cold restore origin already contains a source');
  const recovered = [];
  for (const [index, record] of records.entries()) {
    record.audio.audioBlob = await Promise.all(record.audio.audioBlob.map(async ({ id, type, path }) => ({ id, blob: new Blob([await read(path)], { type }) })));
    const library = result.scope + `_recovery_cold${index}`;
    const expected = await restoreV2(record, library);
    const verified = await captureV2(library);
    if (verified.proof !== expected) throw Error('Cold restore readback differs');
    recovered.push(verified.bindings);
    if (index === 1) {
      const book = await openR0Book(library);
      try {
        const read = book.presetAudio.read(result.uid);
        if (read.warning || read.lastPresetId !== result.presetId || read.lastPresetRevision !== null) throw Error('Cold restore lost remembered preset');
      } finally { book.session.dispose(); }
    }
  }
  if (fixtureCanonicalTouches || fixtureSynthesisCalls) throw Error('Unexpected cold restore side effect');
  return { origin: location.origin, bindings: recovered, preferenceProof: true, sourceDatabasesAbsent: true };
}

export async function checkR0Owner({ evaluate, wait, call, profile }) {
  const folder = process.env.PROLINGO_R0_OWNER_EXPORTS;
  if (!folder) throw Error('Set PROLINGO_R0_OWNER_EXPORTS to the authorized export folder');
  const files = (await readdir(folder, { withFileTypes: true })).filter(entry => entry.isFile() && /\.(zip|json)$/u.test(entry.name));
  if (files.length !== 10) throw Error('Expected the ten authorized Owner exports');
  const attach = async paths => {
    await evaluate('(() => {const input = document.createElement("input"); input.id = "r0-input"; input.type = "file"; input.multiple = true; document.body.append(input); return true;})()');
    const { root } = await call('DOM.getDocument');
    const { nodeId } = await call('DOM.querySelector', { nodeId: root.nodeId, selector: '#r0-input' });
    await call('DOM.setFileInputFiles', { nodeId, files: paths });
  };
  await call('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: profile });
  await attach(files.map(file => resolve(folder, file.name)));
  const result = await evaluate(`(${recoverOwnerExports.toString()})()`);
  console.log(JSON.stringify(result, null, 2));
  const archive = join(profile, 'r0-owner-cold-recovery.zip');
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await stat(archive).then(row => row.size > 0, () => false)) break;
    await delay(100);
  }
  const handle = await open(archive);
  await handle.close();
  await call('Page.navigate', { url: 'http://localhost:5173/?qa=book-qa' });
  await wait('location.hostname === "localhost" && document.readyState === "complete" && Boolean(window.fixtureToneBytes)', 'independent loopback origin');
  await attach([archive]);
  const restored = await evaluate(`(${coldRestore.toString()})(${JSON.stringify(result)})`);
  console.log(JSON.stringify({ coldRestore: restored }, null, 2));
  console.log('PASS R0 Owner export rehearsal');
}
