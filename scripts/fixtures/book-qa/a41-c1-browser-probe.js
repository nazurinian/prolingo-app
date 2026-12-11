import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { captureBookBodyPackageProfiles, getBookBodyGenerationRequests } from '../../../src/domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles } from '../../../src/domain/text/bookQaHeadingAudioDomain.js';
import { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } from '../../../src/domain/text/textStructuredSpeakerIdentityDomain.js';
import { BOOK_PACKAGE_COMPANION_FILENAME } from '../../../src/domain/text/bookPortablePackageDomain.js';
import { buildStoredZipBlob } from '../../../src/services/audio/browserZipService.js';
import { withAddFault } from '../a1b-1a/audio-browser-probe.js';

const check = (value, message) => { if (!value) throw Error(message); };
const failure = action => action.then(() => null, error => error.code);

export async function checkPortablePackageTransfer(connection, bytes) {
  check(connection.dbName === 'prolingo_text_library_d3b_qa_a41_c1_fixture', 'Use the disposable C1 fixture library');
  const { audio, packages, session } = connection;
  const getDoc = id => resolveTextLibraryDocumentTree(session.getSnapshot(), id);
  const doc = getDoc(session.getState().view.selection.workspaceId);
  const identify = document => ({ workspaceId: document.id, workspaceUid: document.uid });
  const scope = identify(doc);
  const paragraph = doc.blocks.find(block => block.blockType === 'paragraph');
  const scene = doc.blocks.find(block => block.blockType === 'conversation');
  const turn = scene.units[0], sentence = turn.segments[0];
  const speakerId = getTextStructuredSegmentSpeakerId(sentence);
  const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -20, edgePitch: 0 };
  const options = { text: { preferences }, meaning: { preferences } };
  const recipe = { name: 'Portable fixture', policy: 'auto', ...captureBookBodyPackageProfiles(doc, options),
    heading: captureBookHeadingPackageProfiles(doc, options) };
  recipe.heading.text.heading = { mode: 'follow-narrator' };
  const speakerProfile = recipe.speakers.find(row => row.speakerId === speakerId).channels.text.split.profile;
  recipe.exceptions.push({ cardId: scene.id, cardUid: scene.uid, unitId: turn.id, unitUid: turn.uid,
    segmentId: sentence.id, segmentUid: sentence.uid, channel: 'text', representation: 'split', assignment: { profile: { ...speakerProfile, rate: 10 } } });
  const sourceId = crypto.randomUUID();
  const saved = await session.dispatch({ type: 'document.update', payload: { id: doc.id, audioPackage: {
    workspaceUid: doc.uid, action: 'create', packageId: sourceId, recipe
  } } }, { expectedRevision: session.getState().revision });
  check(saved.ok, JSON.stringify(saved.error));
  await packages.updatePlayback(doc.uid, { packageId: sourceId });
  const selection = [{ packageId: sourceId, revision: 1 }];
  const beforeAudio = await packages.exportPortable({ scope, packages: selection });
  check(beforeAudio.blob && !beforeAudio.manifest && beforeAudio.report.physical === 0, 'Recipe-only fallback did not preserve the companion');

  const packageContext = { workspaceUid: doc.uid, packageId: sourceId, revision: 1 };
  const recorded = getBookBodyGenerationRequests(getDoc(doc.id), paragraph, 'text', {
    segment: paragraph.segments[0], options: { preferences, packageContext }
  })[0];
  await audio.submit([{ ...recorded, blob: new Blob([Uint8Array.fromBase64(bytes)], { type: 'audio/mpeg' }) }]);
  const backup = await packages.exportPortable({ scope, packages: selection });
  check(backup.manifest?.packageVersion === 3 && backup.report.physical === 1
    && backup.manifest.assets[0].fingerprint === recorded.fingerprint, 'Combined backup did not select the exact native recording');
  const legacy = await audio.exportPortable({ workspaceId: doc.id, preferences });
  const json = session.exportBookJson('workspace');
  check(!Object.hasOwn(json.documents[0].metadata, 'bookAudioPackagesV1'), 'JSON leaked recipes');
  const preview = (file, destination) => packages.previewPortableImport({ file, destination,
    expectedRevision: session.getState().revision, expectedCoverageRevision: audio.getCoverageRevision(), isCurrent: () => true });
  const confirm = (handle, options) => packages.confirmPortableImport(handle, { packageIds: [sourceId], ...options });
  const copy = async () => {
    const result = await session.dispatch({ type: 'bookPack.import', payload: { candidate: json, destination: { kind: 'root' } } },
      { expectedRevision: session.getState().revision });
    check(result.ok, JSON.stringify(result.error));
    const document = getDoc(result.result.documentIds[0]);
    session.navigate({ workspaceId: document.id });
    return document;
  };
  const groups = [];
  const same = await preview(backup.blob, scope);
  check(Object.isFrozen(same.recipes[0].recipe) && !same.recipes[0].unresolved.length, 'Same Workspace preview was mutable or unresolved');
  check(await failure(confirm(structuredClone(same))) === 'INVALID_AUDIO_PLAN', 'Copied confirmation handle authorized a write');
  const sameResult = await confirm(same);
  check(!sameResult.recipes.stopped && sameResult.assets.alreadyAvailable === 1 && sameResult.recipes.imported[0].coverage.statuses.ready === 1,
    'Same Workspace recovery failed: ' + JSON.stringify(sameResult));
  const duplicate = await confirm(await preview(beforeAudio.blob, scope));
  check(!duplicate.recipes.stopped && duplicate.assets === null && duplicate.recipes.imported.length === 1
    && packages.list(doc.uid).length === 3 && packages.getPlayback(doc.uid).value.packageId === sourceId, 'Recipe-only duplicate overwrote or activated a recipe');
  groups.push('Same-Workspace round trip and additive recipe-only import preserve the active recipe');

  const copied = await copy(), destination = identify(copied);
  const copiedPlan = await preview(backup.blob, destination);
  check(!copiedPlan.recipes[0].unresolved.length, 'Copied Workspace mapping was incomplete: ' + JSON.stringify(copiedPlan.recipes[0].unresolved));
  const copiedRecipe = copiedPlan.recipes[0].recipe;
  const mapped = copiedRecipe.exceptions.find(row => row.segmentId);
  check(mapped.segmentUid !== sentence.uid && mapped.unitUid !== turn.uid && mapped.cardUid !== scene.uid
    && getTextStructuredSpeakerRegistry(copied).find(row => row.id === speakerId).sourceUids?.length,
  'Expected copy to carry new native owners and Speaker UID lineage');
  const copyResult = await confirm(copiedPlan);
  check(!copyResult.recipes.stopped && copyResult.assets.logicalCommitted === 1 && copyResult.assets.physicalReused === 1
    && copyResult.recipes.imported[0].coverage.statuses.ready === 1 && packages.getPlayback(copied.uid).value.packageId === null,
  'Copied Workspace did not bind and reverify exact audio: ' + JSON.stringify(copyResult));
  const old = await audio.importPortable([legacy.blob], { workspaceId: copied.id, preferences });
  check(!old.stopped && old.alreadyAvailable === 1, 'Old v3 audio-only import regressed');
  groups.push('JSON-copied Workspace remaps Card/Turn/Sentence and Speaker ownership; old audio-only Manifest v3 still imports');

  const stale = await preview(backup.blob, destination);
  session.navigate({ workspaceId: doc.id });
  check((await confirm(stale)).recipes.stopped?.code === 'AUDIO_PLAN_STALE', 'Changed destination did not stale the approval');
  const partialCompanion = structuredClone(backup.companion);
  partialCompanion.owners.segments = [];
  const partialFile = await buildStoredZipBlob([{ filename: BOOK_PACKAGE_COMPANION_FILENAME,
    blob: new Blob([JSON.stringify(partialCompanion)]) }], { relativePaths: true });
  const partial = await preview(partialFile, scope);
  check(partial.recipes[0].unresolved.some(row => row.kind === 'exception'), 'Missing source evidence was hidden');
  check(await failure(confirm(partial)) === 'UNRESOLVED_PACKAGE_OWNERS', 'Unresolved mapping was silently applied');
  const applied = await confirm(partial, { allowPartial: true });
  check(!applied.recipes.stopped && applied.recipes.unresolved.length && applied.recipes.imported.length === 1, 'Explicit partial confirmation failed');
  groups.push('Stale and copied handles cannot write; unresolved exceptions require explicit partial approval');

  const recovering = await copy();
  const recoveryDestination = identify(recovering);
  const uncertain = await preview(backup.blob, recoveryDestination);
  const completion = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
  const outcome = await withAddFault('meta', row => row.key?.startsWith('bookQaAudioCommitV1:'),
    tx => completion.set.call(tx, () => tx.onerror(new Event('error'))), () => confirm(uncertain));
  check(outcome.assets.stopped?.status === 'uncertain' && outcome.recipes.stopped?.reloadRequired
    && !outcome.recipes.imported.length && !packages.list(recovering.uid).length, 'Uncertain asset receipt did not fence recipe creation');
  await connection.refresh();
  const reconciled = await confirm(await preview(backup.blob, recoveryDestination));
  check(!reconciled.recipes.stopped && reconciled.assets.alreadyAvailable === 1 && reconciled.assets.logicalCommitted === 0,
    'Refresh did not reconcile the asset without replay');
  groups.push('Uncertain asset receipt fences recipe saves and Refresh recovers without replay');

  const recipeOnly = await preview(beforeAudio.blob, recoveryDestination);
  const originalPut = IDBObjectStore.prototype.put;
  let recipeInterrupted;
  IDBObjectStore.prototype.put = function(value, ...args) {
    if (this.name === 'documents' && value.id === recovering.id && value.metadata?.bookAudioPackagesV1) {
      completion.set.call(this.transaction, () => this.transaction.onerror(new Event('error')));
    }
    return originalPut.call(this, value, ...args);
  };
  try { recipeInterrupted = await confirm(recipeOnly); }
  finally { IDBObjectStore.prototype.put = originalPut; }
  const pendingId = recipeInterrupted.recipes.pending?.packageId;
  check(recipeInterrupted.assets === null && recipeInterrupted.recipes.stopped?.reloadRequired && pendingId
    && !recipeInterrupted.recipes.imported.length, 'Uncertain recipe save did not report its reconciliation identity');
  await connection.refresh();
  check(packages.list(recovering.uid).filter(row => row.packageId === pendingId).length === 1, 'Refresh did not recover the uncertain recipe write');
  groups.push('Uncertain recipe save reports its new package ID for reconciliation without retrying');

  const moved = await copy();
  const interrupted = await confirm(await preview(backup.blob, identify(moved)), {
    onProgress: () => session.navigate({ workspaceId: doc.id })
  });
  check(interrupted.assets.logicalCommitted === 1 && !interrupted.recipes.imported.length
    && interrupted.recipes.stopped?.code === 'AUDIO_PLAN_STALE', 'Accepted assets were not reported separately after a destination change');
  groups.push('A destination change after an accepted asset preserves the separate asset result and stops recipe saves');
  return groups;
}
