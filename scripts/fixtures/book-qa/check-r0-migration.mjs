import assert from 'node:assert/strict';

async function rehearseInDisposableProfile() {
  const { createMigrationFixture } = await import('/scripts/fixtures/p15-integrated/migration-fixture.js');
  const { applyTextLibraryCommand } = await import('/src/domain/text/textLibraryCommandDomain.js');
  const { canonicalJsonStringify: canonical } = await import('/src/domain/text/textCanonicalFingerprintDomain.js');
  const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
  const { migrateDisposableTextLibraryCopy: migrate } = await import('/src/services/persistence/textV2MigrationCopyService.js');
  const { seedDisposableTextManagementDatabase: seed, readDisposableTextManagementDatabaseState: read,
    exportDisposableTextManagementDatabaseBackup: backup, restoreDisposableTextManagementDatabaseBackup: restore,
    createTextDataManagementPersistenceAdapter: adapter } = await import('/src/services/persistence/textDataManagementPersistenceService.js');
  const { createBookQaConnection } = await import('/src/services/bookQaSessionService.js');
  const { putAudioStagingBlob, listAudioStagingMetadata, getAudioStagingBlob } = await import('/src/services/persistence/audioStagingIndexedDbService.js');
  const { putTextAudioStagingBlob } = await import('/src/services/persistence/textAudioStagingService.js');
  const { digestBookAudioBytes } = await import('/src/services/audio/bookQaAudioBytes.js');
  const { buildTextStructuredAudioRenderFingerprint } = await import('/src/domain/text/textStructuredAudioRenderFingerprintDomain.js');
  const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
  const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');

  const evidence = {};
  const check = (condition, label) => { if (!condition) throw Error(label); };
  const same = (actual, expected, label) => check(canonical(actual) === canonical(expected), label);
  const request = operation => new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error);
  });
  const rejection = action => action().then(() => null, error => typeof error.code === 'string' ? error.code : error.name);
  const current = fixtureBook();
  const name = label => current.dbName + '_r0_' + label;
  const [source, target, aborted, v1Recovery, v2Recovery] = ['source', 'candidate', 'abort', 'v1_recovery', 'v2_recovery'].map(name);
  const connect = async dbName => {
    const access = adapter({ dbName, boundary: 'disposable', permissions: ['catalog', 'content', 'transfer'], bookAuthoring: true });
    const connection = createBookQaConnection(access, await access.loadState(), { library: dbName, origin: location.origin, optIn: true });
    await connection.protectPlaybackPreferences();
    return connection;
  };
  const blob = new Blob([fixtureToneBytes], { type: 'audio/mpeg' });
  const digest = async value => digestBookAudioBytes(await value.arrayBuffer());
  const clipDigest = await digest(blob);
  const tableKeys = ['pronunciation_decks', 'prolingo_csv_meta:R0', 'prolingo_mastery_state_v1', 'prolingo_study_activity_v1'];
  for (const key of tableKeys) localStorage.setItem(key, JSON.stringify({ fixture: key }));
  const tableSettings = tableKeys.map(key => localStorage.getItem(key));
  const tableAudio = await putAudioStagingBlob({ mapKey: 'r0-fixture', mode: 'table', engine: 'edge', voiceId: 'en-GB-LibbyNeural',
    vocabId: 'R0-001', stableId: 'R0-001', filename: 'table-fixture.mp3', blob });

  const { ids, metaRecords, snapshot } = createMigrationFixture();
  let v1 = snapshot;
  const apply = (type, payload) => {
    const result = applyTextLibraryCommand(v1, { type, payload }, 23000);
    v1 = result.snapshot;
    return result.result.id;
  };
  const dialogue = apply('document.create', { title: 'R0 bilingual dialogue', documentType: 'conversation' });
  for (let cardNumber = 1; cardNumber <= 6; cardNumber++) {
    const blockId = apply('block.create', { documentId: dialogue, blockType: 'conversation' });
    for (let row = 1; row <= 20; row++) apply('segment.create', { blockId, speaker: row % 3 ? 'Alice' : 'Bob',
      text: `Card ${cardNumber}, line ${row}.`, meaning: row % 11 ? `Kartu ${cardNumber}, baris ${row}.` : '' });
  }
  // An older record without UID is eligible for backfill. Legacy content stays on its original model.
  const legacyShape = v1.documents.find(document => document.id === ids.legacyId);
  const oldSegment = v1.segments.find(row => row.documentId === dialogue);
  const { uid: omittedUid, ...oldWithoutUid } = oldSegment;
  check(Boolean(omittedUid), 'Fixture should remove exactly one existing UID');
  const oldVariant = v1.audioVariants.find(row => row.segmentId === ids.segmentId);
  const sourceSegment = v1.segments.find(row => row.id === oldVariant.segmentId);
  const owner = v1.documents.find(row => row.id === sourceSegment.documentId);
  const voiceId = oldVariant.voiceId;
  const render = buildTextStructuredAudioRenderFingerprint({ channel: 'text', content: sourceSegment.text, language: owner.textLanguage, voiceId });
  const textAudio = await putTextAudioStagingBlob({ audioVariantId: oldVariant.id, renderFingerprint: render.renderFingerprint,
    documentId: owner.id, segmentId: sourceSegment.id, channel: 'text', engine: 'edge', voiceId, filename: 'old-split.mp3', blob });
  v1 = { ...v1, segments: v1.segments.map(row => row.id === oldSegment.id ? oldWithoutUid : row),
    audioVariants: v1.audioVariants.map(row => row.id !== oldVariant.id ? row : { ...row, filename: textAudio.filename,
      metadata: { ...row.metadata, stagingId: textAudio.id, audioRenderFingerprintV1: render.renderFingerprint,
        audioRenderDescriptorV1: render.descriptor, contentFingerprintV2: render.contentFingerprintV2 } }) };
  const sourceMeta = metaRecords.map(record => record.key === 'idCounters' ? { ...record, value: v1.counters } : record);
  await seed({ dbName: source, snapshot: v1, metaRecords: sourceMeta, version: 1, createOnly: true });
  const before = await read({ dbName: source });
  const oldTab = await request(indexedDB.open(source, 1));
  let upgrades = 0;
  oldTab.onversionchange = () => { upgrades++; };
  const connections = [];
  try {
    const started = performance.now();
    const { plan, committed } = await migrate({ sourceDbName: source, targetDbName: target, now: 24000 });
    evidence.copyMilliseconds = Math.round(performance.now() - started);
    check(committed.dbVersion === 2 && committed.snapshot.schemaVersion === 2 && oldTab.version === 1 && upgrades === 0, 'Copy changed the open v1 handle');
    evidence.counts = Object.fromEntries(['collections', 'documents', 'blocks', 'segments', 'audioVariants', 'contentUnits']
      .map(key => [key, [before.snapshot[key]?.length ?? 0, committed.snapshot[key].length]]));
    for (const key of ['collections', 'documents', 'blocks', 'audioVariants']) same(committed.snapshot[key], before.snapshot[key], `Copy changed ${key}`);
    for (const [index, row] of before.snapshot.segments.entries()) {
      const migrated = committed.snapshot.segments[index];
      for (const key of Object.keys(row)) same(migrated[key], row[key], `${row.id} changed ${key}`);
    }
    const migrationKeys = new Set(['schemaVersion', 'idCounters', 'contentUnitMigration']);
    same(committed.metaRecords.filter(row => !migrationKeys.has(row.key)), before.metaRecords.filter(row => !migrationKeys.has(row.key)), 'Sidecars or unknown metadata changed');
    same(committed.snapshot.documents.find(row => row.id === ids.legacyId), legacyShape, 'Legacy changed');
    check(!committed.snapshot.contentUnits.some(row => row.documentId === ids.legacyId), 'Legacy gained Units');
    check(committed.snapshot.segments.find(row => row.id === oldSegment.id).uid && plan.createdUnitCount > 120, 'UID or Unit backfill failed');

    const abortedWrite = await rejection(() => migrate({ sourceDbName: source, targetDbName: aborted,
      onBeforeCommit: ({ tx }) => tx.abort() }));
    check(abortedWrite === 'AbortError' && !(await indexedDB.databases()).some(row => row.name === aborted), 'Aborted copy left a partial database');
    const existingTarget = await rejection(() => migrate({ sourceDbName: source, targetDbName: target }));
    check(existingTarget === 'EXISTING_DB_PROTECTED', 'Existing destination was not protected');
    const downgrade = await rejection(() => request(indexedDB.open(target, 1)));
    check(downgrade === 'VersionError', 'A v1 client unexpectedly opened the v2 candidate');
    same((await read({ dbName: target })).snapshotFingerprint, committed.snapshotFingerprint, 'Rerun changed target');
    await restore({ dbName: v1Recovery, backup: plan.backupBefore });
    const restoredV1 = await read({ dbName: v1Recovery });
    same(restoredV1.snapshotFingerprint, before.snapshotFingerprint, 'v1 recovery differs');
    // Backup restore restamps the core metadata; sidecars and unknown records retain their stamps.
    const coreKeys = new Set([...migrationKeys, 'initialized', 'activeDocumentId']);
    const recoverableMeta = rows => rows.map(row => coreKeys.has(row.key) ? { key: row.key, value: row.value } : row);
    same(recoverableMeta(restoredV1.metaRecords), recoverableMeta(before.metaRecords), 'v1 recovery metadata values or sidecars differ');
    check(restoredV1.dbVersion === 1, 'v1 recovery has the wrong version');
    evidence.copySafety = { abortedWrite, existingTarget, downgrade, sourceVersion: oldTab.version, sourceVersionChanges: upgrades, v1Recovery: true };

    // Model an old writer changing only a sidecar after the copy. Run this on the recovery replica.
    const divergingWriter = await request(indexedDB.open(v1Recovery, 1));
    try {
      await new Promise((resolve, reject) => {
        const tx = divergingWriter.transaction('meta', 'readwrite');
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        tx.objectStore('meta').put({ key: 'unknownFutureKey', value: { preserve: [1, 2, 3] }, updatedAt: 25000 });
      });
    } finally { divergingWriter.close(); }
    const diverged = await read({ dbName: v1Recovery });
    same(diverged.snapshotFingerprint, restoredV1.snapshotFingerprint, 'A sidecar-only change unexpectedly advanced the row fingerprint');
    check(canonical(diverged.metaRecords) !== canonical(restoredV1.metaRecords), 'Sidecar drift was not persisted');
    evidence.cutoverFence = { snapshotAloneDetectsSidecarDrift: false, exactMetaComparisonDetectsIt: true };

    const candidate = await connect(target);
    connections.push(candidate);
    candidate.session.navigate({ workspaceId: owner.id });
    const migratedTree = resolveTextLibraryDocumentTree(candidate.session.getSnapshot(), owner.id);
    const migratedCard = migratedTree.blocks.find(row => row.id === sourceSegment.blockId);
    const [legacyClip] = getBookBodyGenerationRequests(migratedTree, migratedCard, 'text', {
      segment: migratedCard.segments.find(row => row.id === sourceSegment.id), options: { generationRender: { engine: 'edge', voiceId, rate: 0, pitch: 0 } }
    });
    check(legacyClip.fingerprint === render.renderFingerprint, 'RF changed across migration');
    const unbound = await candidate.audio.readRuntime(legacyClip, { withUrl: false });
    check(unbound.status === 'legacy-unverified', `Expected unverified v1 audio, found ${unbound.status}`);
    const oldBytes = await getAudioStagingBlob(textAudio.id);
    check(await digest(oldBytes) === clipDigest, 'Original v1 staged bytes differ');
    // Proves the exact rebind path for this fixture. This is not an inventory converter.
    await candidate.audio.submit([{ ...legacyClip, blob: oldBytes }]);
    const rebound = await candidate.audio.readRuntime(legacyClip, { withUrl: false });
    check(rebound.status === 'ready' && rebound.binary.digest === clipDigest && rebound.variantId === oldVariant.id, 'Exact v1 rebind failed');
    evidence.legacyAudio = { migrated: unbound.status, afterExactRebind: rebound.status, sameVariantId: true, bytes: rebound.binary.bytes };

    const qaTree = fixtureProps('[data-text-structured-player]', 'documentTree');
    const scope = doc => ({ workspaceId: doc.id, workspaceUid: doc.uid });
    const qaCard = qaTree.blocks.find(row => row.blockType === 'paragraph');
    const [qaClip] = getBookBodyGenerationRequests(qaTree, qaCard, 'text', { segment: qaCard.segments[0],
      options: { generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 10, pitch: 0 } } });
    await current.audio.submit([{ ...qaClip, blob }]);
    const draft = current.presetDrafts.open(qaTree.uid);
    const recipe = await current.presetDrafts.publish(current.presetDrafts.replace(draft, { ...draft.recipe, name: 'R0 Portable recording',
      narrator: { text: { split: { source: 'recorded', profile: getBookRecordedProfileFromDescriptor(qaClip.descriptor) } } } }), 'first-save');
    await current.ordinaryPlayback.dispatch(qaTree.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
      target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: fixtureInventory[0], rate: 1.4 } });
    const sourcePreferences = current.ordinaryPlayback.get(qaTree.uid).value;
    const qaArchive = await current.packages.exportPortable({ scope: scope(qaTree),
      packages: [{ packageId: recipe.packageId, revision: recipe.revision }], includeAudio: true });
    const content = current.session.exportBookJson('workspace');
    check(!Object.hasOwn(content.documents[0].metadata, 'bookAudioPackagesV1'), 'Book data JSON unexpectedly contains recipes');
    const imported = await candidate.session.dispatch({ type: 'bookPack.import', payload: { candidate: content, destination: { kind: 'root' } } });
    check(imported.ok, imported.error?.message || 'Book content import failed');
    const targetTree = resolveTextLibraryDocumentTree(candidate.session.getSnapshot(), imported.result.documentIds[0]);
    candidate.session.navigate({ workspaceId: targetTree.id });
    const preview = await candidate.packages.previewPortableImport({ file: qaArchive.blob, destination: scope(targetTree),
      expectedRevision: candidate.session.getState().revision, expectedCoverageRevision: candidate.audio.getCoverageRevision(), isCurrent: () => true });
    const portable = await candidate.packages.confirmPortableImport(preview, { packageIds: [recipe.packageId] });
    check(!portable.recipes.stopped && portable.assets.logicalCommitted === 1, 'Portable import did not verify one binding');
    const [rebased] = candidate.packages.list(targetTree.uid);
    check(targetTree.uid !== qaTree.uid && rebased.packageId !== recipe.packageId, 'Portable import did not allocate fresh identities');
    same(rebased.narrator, recipe.narrator, 'Portable preset assignment changed');
    check(candidate.presetAudio.read(targetTree.uid).presets.every(row => !row.active), 'Portable preset was activated implicitly');
    check(canonical(candidate.ordinaryPlayback.get(targetTree.uid).value) !== canonical(sourcePreferences), 'Book preferences unexpectedly transferred');
    same(current.ordinaryPlayback.get(qaTree.uid).value, sourcePreferences, 'Portable import changed source preferences');
    evidence.portable = { bindings: portable.assets.logicalCommitted, presetAssignmentPreserved: true, newIdentities: true, activated: false, preferencesTransferred: false };

    const finalCandidate = await read({ dbName: target });
    const v2Backup = await backup({ dbName: target });
    await restore({ dbName: v2Recovery, backup: v2Backup });
    const restoredV2 = await read({ dbName: v2Recovery });
    same(restoredV2.snapshotFingerprint, finalCandidate.snapshotFingerprint, 'v2 recovery differs');
    same(recoverableMeta(restoredV2.metaRecords), recoverableMeta(finalCandidate.metaRecords), 'v2 recovery metadata values or sidecars differ');
    const recovery = await connect(v2Recovery);
    connections.push(recovery);
    const withoutBytes = await recovery.audio.readRuntime(legacyClip, { withUrl: false });
    check(v2Backup.audioBinaryIncluded === false && withoutBytes.status === 'metadata-only', 'Text backup falsely restored physical bytes');
    const repaired = await recovery.audio.repair(legacyClip, oldBytes);
    const recovered = await recovery.audio.readRuntime(legacyClip, { withUrl: false });
    check(repaired.status === 'repaired' && recovered.status === 'ready' && recovered.binary.digest === clipDigest, 'Exact v2 byte recovery failed');
    evidence.v2Recovery = { logical: true, withoutBytes: withoutBytes.status, withExactBytes: recovered.status };

    const after = await read({ dbName: source });
    same(after.snapshotFingerprint, before.snapshotFingerprint, 'v1 source mutated');
    same(after.metaRecords, before.metaRecords, 'v1 source meta mutated');
    check(upgrades === 0 && await digest(await getAudioStagingBlob(textAudio.id)) === clipDigest, 'Original v1 audio or database changed');
    check(!after.snapshot.documents.some(row => row.uid === targetTree.uid), 'v2 writes unexpectedly appeared in the v1 fallback');
    same((await listAudioStagingMetadata({ mode: 'table' })), [tableAudio], 'Table staging changed');
    check(await digest(await getAudioStagingBlob(tableAudio.id)) === clipDigest, 'Table bytes changed');
    same(tableKeys.map(key => localStorage.getItem(key)), tableSettings, 'Table storage keys changed');
    evidence.isolation = { originalVerified: true, tableStorageAndAudioUnchanged: true,
      canonicalAccessOrDeleteAttempts: fixtureCanonicalTouches, providerCalls: fixtureSynthesisCalls };
    return evidence;
  } finally {
    oldTab.close();
    for (const connection of connections) connection.session.dispose();
  }
}

export async function checkR0Migration({ evaluate }) {
  const evidence = await evaluate(`(${rehearseInDisposableProfile.toString()})()`);
  assert.deepEqual(evidence.isolation, { originalVerified: true, tableStorageAndAudioUnchanged: true,
    canonicalAccessOrDeleteAttempts: 0, providerCalls: 0 });
  console.log(JSON.stringify(evidence, null, 2));
  console.log('PASS R0 disposable copy, exact audio ownership, portable transfer, recovery, and Table isolation');
}
