import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

export async function checkBookPresetDrafts({ evaluate }) {
  const file = 'src/services/persistence/textContentUnitPersistenceService.js';
  const historical = execFileSync('git', ['show', 'a60b861484eef13a3df4839cd4fd17a4b573688f:' + file], { encoding: 'utf8' });
  const result = await evaluate(`(async () => {
    const b = fixtureBook();
    const { createTextDataManagementPersistenceAdapter, seedDisposableTextManagementDatabase } =
      await import('/src/services/persistence/textDataManagementPersistenceService.js');
    const oldSource = ${JSON.stringify(historical)}.replace(/from '([^']+)'/gu,
      (_, path) => "from '" + new URL(path, location.origin + '/${file}').href + "'");
    const oldModule = await import(URL.createObjectURL(new Blob([oldSource], { type: 'text/javascript' })));
    let oldRejected = false;
    try { oldModule.assertDisposableQaDatabaseName(b.dbName); } catch { oldRejected = true; }
    const legacyName = 'prolingo_text_library_d3b_qa_c2_fixture_' + Date.now();
    if (oldModule.assertDisposableQaDatabaseName(legacyName) !== legacyName) throw Error('historical legacy name');

    const { createBookQaConnection } = await import('/src/services/bookQaSessionService.js');
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { captureBookBodyPackageProfiles } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { hasCompatibleBookAudioPackages } = await import('/src/domain/text/bookQaAudioPackageDomain.js');
    const workspaceId = b.session.getState().view.selection.workspaceId;
    const doc = resolveTextLibraryDocumentTree(b.session.getSnapshot(), workspaceId);
    const uid = doc.uid;
    const change = (audioPackage, connection = b) => connection.session.dispatch({ type: 'document.update',
      payload: { id: workspaceId, audioPackage: { workspaceUid: uid, ...audioPackage } } }, { expectedRevision: connection.session.getState().revision });
    const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0 };
    const profiles = captureBookBodyPackageProfiles(doc, { text: { preferences }, meaning: { preferences } });
    const legacyId = crypto.randomUUID();
    const legacy = await change({ action: 'create', packageId: legacyId,
      recipe: { name: 'Recorded legacy', policy: 'skip', heading: {}, ...profiles } });
    if (!legacy.ok) throw Error(legacy.error.message);
    const original = JSON.stringify(b.packages.list(uid)[0]);

    const editor = b.presetDrafts;
    const empty = await editor.publish(editor.replace(editor.open(uid), {
      ...editor.get(uid).recipe, name: 'Empty'
    }), 'first-save');
    const refusedEmpty = await b.packages.resumeLocalAndActivate(uid, empty.packageId).then(() => false, () => true);
    const live = { source: 'live', live: { identity: fixtureInventory[0], rate: 1.15, pitch: 0.8 } };
    const draft = editor.replace(editor.open(uid), { ...editor.get(uid).recipe, name: 'Single',
      arrangement: 'single', narrator: { text: { split: live } } });
    const sharedDraft = editor.open(uid) === draft && Object.isFrozen(draft.recipe.narrator.text.split.live);
    const single = await editor.publish(draft, 'first-save');
    const mixedDraft = editor.replace(editor.open(uid, single.packageId), {
      ...editor.get(uid).recipe, arrangement: 'combination', name: 'Mixed',
      narrator: { text: { split: live, full: { source: 'recorded', ...profiles.narrator.text.full } } }
    });
    const mixed = await editor.publish(mixedDraft, 'save-as');
    const adapter = createTextDataManagementPersistenceAdapter({ dbName: b.dbName, boundary: 'disposable',
      permissions: ['catalog', 'content', 'transfer'], bookAuthoring: true });
    const other = createBookQaConnection(adapter, await adapter.loadState(), { library: b.dbName, origin: location.origin, optIn: true });
    other.session.navigate({ workspaceId });
    try {
      const stale = other.presetDrafts.open(uid, mixed.packageId);
      const updated = await editor.publish(editor.replace(editor.open(uid, mixed.packageId), {
        ...editor.get(uid).recipe, name: 'Updated'
      }), 'update');
      await other.refresh();
      const staleCode = await other.presetDrafts.publish(stale, 'save-as').then(() => null, error => error.code);
      other.presetDrafts.discard(stale);
      const before = (await adapter.loadState()).snapshotFingerprint;
      editor.discard(editor.open(uid, mixed.packageId));
      const after = await adapter.loadState();
      const row = after.snapshot.documents.find(value => value.uid === uid);
      let isolated;
      try { await seedDisposableTextManagementDatabase({ dbName: legacyName, snapshot: after.snapshot, createOnly: true }); }
      catch (error) { isolated = error.code; }
      const bad = { ...row, metadata: { ...row.metadata, bookAudioPackagesV1: { schemaVersion: 3, packages: [] } } };
      return { oldRejected, refusedEmpty, sharedDraft, isolated, staleCode, discarded: before === after.snapshotFingerprint,
        unknownRejected: !hasCompatibleBookAudioPackages(bad), original: JSON.stringify(b.packages.list(uid)[0]) === original,
        added: editor.list(uid).map(({ recipe, sourceType }) => [recipe.name, sourceType, recipe.revision]),
        distinct: single.packageId !== mixed.packageId, updated: updated.packageId === mixed.packageId,
        inactive: b.packages.getPlayback(uid).value.packageId === null };
    } finally { other.session.dispose(); }
  })()`);
  assert.deepEqual(result, { oldRejected: true, refusedEmpty: true, sharedDraft: true,
    isolated: 'PRESET_ISOLATION_REQUIRED', staleCode: 'STALE_AUDIO_PACKAGE', discarded: true, unknownRejected: true,
    original: true, added: [['Recorded legacy', 'recorded', 1], ['Empty', 'empty', 1], ['Single', 'live', 1], ['Updated', 'mixed', 2]],
    distinct: true, updated: true, inactive: true });
  console.log('F6-C2-A browser fixture passed: isolated storage, legacy retention, source types, draft publication and stale rejection');
}
