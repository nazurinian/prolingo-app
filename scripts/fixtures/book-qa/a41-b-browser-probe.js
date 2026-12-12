import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { captureBookBodyPackageProfiles } from '../../../src/domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles } from '../../../src/domain/text/bookQaHeadingAudioDomain.js';
import { createTextDataManagementPersistenceAdapter } from '../../../src/services/persistence/textDataManagementPersistenceService.js';
import { withAddFault } from '../a1b-1a/audio-browser-probe.js';

const check = (value, message) => { if (!value) throw Error(message); };
const failure = promise => promise.then(() => null, error => error.code);

export async function checkSharedGeneration(connection, bytes) {
  check(connection.dbName === 'prolingo_text_library_d3b_qa_a41_b_fixture', 'Use the disposable B fixture library');
  const { audio, packages, session } = connection;
  const doc = resolveTextLibraryDocumentTree(session.getSnapshot(), session.getState().view.selection.workspaceId);
  const paragraph = doc.blocks.find(block => block.blockType === 'paragraph');
  const scene = doc.blocks.find(block => block.blockType === 'conversation');
  const [first] = paragraph.segments;
  const scope = { workspaceId: doc.id, workspaceUid: doc.uid };
  const sentence = { ...scope, cardId: paragraph.id, cardUid: paragraph.uid, segmentId: first.id, segmentUid: first.uid };
  const prefs = rate => ({ preferences: { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: rate } });
  const makeRecipe = rate => {
    const channels = { text: prefs(rate), meaning: prefs(rate) };
    const recipe = { name: 'Package ' + rate, policy: 'auto', ...captureBookBodyPackageProfiles(doc, channels),
      heading: captureBookHeadingPackageProfiles(doc, channels) };
    recipe.heading.text.heading = { mode: 'follow-narrator' };
    return recipe;
  };
  const managedId = crypto.randomUUID(), activeId = crypto.randomUUID();
  const save = (packageId, recipe, update = {}) => session.dispatch({ type: 'document.update', payload: { id: doc.id, audioPackage: {
    action: 'create', workspaceUid: doc.uid, packageId, recipe, ...update
  } } }, { expectedRevision: session.getState().revision });
  check((await save(managedId, makeRecipe(-20))).ok && (await save(activeId, makeRecipe(35))).ok, 'Seed recipes failed');
  await packages.updatePlayback(doc.uid, { packageId: activeId });
  await packages.updatePlayback(doc.uid, { source: 'tts-only' });
  const packageContext = { workspaceUid: doc.uid, packageId: managedId, revision: 1 };
  const stamp = () => ({ expectedRevision: session.getState().revision, expectedCoverageRevision: audio.getCoverageRevision(), isCurrent: () => true });
  const exact = { scope: sentence, channels: ['text'], representations: ['split'], packageContext, optionsByChannel: { text: prefs(40) } };
  const variant = (rate, pitch = 0, voiceId = 'en-GB-RyanNeural') => ({
    ...exact, customProfilesByChannel: { text: { voiceId, rate, pitch } }
  });
  const preview = jobs => audio.previewGenerationBatch({ jobs, ...stamp() });
  const log = [], calls = [];
  const originalFetch = window.fetch;
  const blob = new Blob([Uint8Array.fromBase64(bytes)], { type: 'audio/mpeg' });
  window.fetch = (url, options) => {
    if (new URL(url instanceof Request ? url.url : url, location.origin).pathname !== '/api/tts') return originalFetch(url, options);
    calls.push(JSON.parse(options.body));
    return Promise.resolve(new Response(blob, { headers: { 'content-type': 'audio/mpeg' } }));
  };
  try {
    check(await failure(preview([{ ...exact, packageContext: { ...packageContext, revision: 99 } }])) === 'STALE_AUDIO_PACKAGE',
      'Stale package planning fell back to live settings');
    const stale = await preview([exact]);
    check((await save(managedId, makeRecipe(-21), { action: 'update', expectedRecipeRevision: 1 })).ok, 'Edit managed package failed');
    check((await audio.executeGenerationBatch(stale)).stopped?.code === 'AUDIO_PLAN_STALE' && !calls.length, 'Stale approved package was executed');
    packageContext.revision = 2;
    const input = variant(12, 3);
    const batch = await preview([input, variant(18, -4, 'en-US-AnaNeural'), input]);
    input.customProfilesByChannel.text.rate = 40;
    check(batch.jobs[0].rows[0].recordingIntent === 'alternative' && batch.jobs[0].rows[0].request.descriptor.rate === 12
      && batch.jobs[1].rows[0].request.descriptor.pitch === -4 && Object.isFrozen(batch.jobs[0].rows[0].request.descriptor),
    'Variant settings were not independently captured and frozen');
    check(await failure(audio.executeGenerationBatch(structuredClone(batch))) === 'INVALID_AUDIO_PLAN', 'A cloned approval was accepted');
    const batchResult = await audio.executeGenerationBatch(batch);
    check(!batchResult.stopped && batchResult.committed === 2 && batchResult.jobs[2].alreadyAvailable === 1 && calls.length === 2,
      'Batch did not advance through its own receipts: ' + JSON.stringify(batchResult));
    const [a, b] = batchResult.jobs.slice(0, 2).map(job => job.batches[0].accepted);
    check(a.afterRevision === b.beforeRevision && a.afterCoverageRevision === b.beforeCoverageRevision
      && b.afterCoverageRevision === b.beforeCoverageRevision + 1 && a.operationId !== b.operationId,
    'Receipt provenance did not advance both revisions');
    const gap = await audio.previewGenerateMissing({ ...exact, ...stamp() });
    check(gap.rows[0].request.descriptor.rate === -21 && gap.rows[0].status === 'other-profile' && gap.summary.missingExact === 1,
      'Active TTS-only playback or custom variants changed managed exact coverage');
    log.push('Immutable independent variants, own receipts, no-op duplicate, stale package fence and managed exact gap');

    const adoption = await packages.previewAdoption({ scope: sentence, channels: ['text'], representations: ['split'], ...stamp() });
    const selected = adoption.suggestions.find(row => row.profile.rate === 12);
    check(selected?.evidence.length === 1, 'No verified adoptable profile');
    const adoptedId = crypto.randomUUID(), callsBeforeAdoption = calls.length;
    const result = await packages.confirmAdoption(adoption, { packageId: adoptedId, name: 'Adopted Variant', selections: [selected.id] });
    check(result.ok && calls.length === callsBeforeAdoption && packages.getPlayback(doc.uid).value.packageId === activeId
      && packages.list(doc.uid).find(row => row.packageId === adoptedId).narrator.text.split.profile.pitch === 3, 'Adoption did not save only the chosen profile');
    const adopted = await audio.previewGenerateMissing({ ...exact, ...stamp(), packageContext: { ...packageContext, packageId: adoptedId, revision: 1 } });
    check(adopted.rows[0].status === 'ready', 'Adopted binding is not exact-ready');
    log.push('Explicit verified adoption saves native recipe without rendering or activation');

    const single = await audio.executeGenerateMissing(await audio.previewGenerateMissing({ ...exact, ...stamp() }));
    check(!single.stopped && single.committed === 1 && single.batches[0].accepted.afterCoverageRevision === audio.getCoverageRevision()
      && (await audio.previewGenerateMissing({ ...exact, ...stamp() })).rows[0].status === 'ready',
    'Saved-recipe Complete Missing did not close the exact gap');

    const fullJob = { ...exact, scope: { ...scope, cardId: scene.id, cardUid: scene.uid }, representations: ['full-conversation'] };
    const titleJob = { ...exact, scope: { ...scope, heading: 'main-title' }, representations: ['main-title'] };
    const full = await preview([titleJob, fullJob]);
    check(full.jobs[0].rows[0].request.descriptor.rate === -21 && full.jobs[1].summary.prerequisites > 1, 'Missing Heading authority or native Full prerequisites');
    const complete = await audio.executeGenerationBatch(full);
    check(!complete.stopped && complete.jobs[1].completedCompositions === 1, 'Full execution failed: ' + JSON.stringify(complete.stopped));
    const checked = await audio.previewGenerateMissing({ ...fullJob, ...stamp() });
    check(checked.rows.find(row => row.requested).status === 'ready', 'Native Full exact coverage did not verify');
    log.push('Single Complete Missing, saved Heading render and verified native Conversation Full dependency barrier');

    const controller = new AbortController();
    const cancel = await audio.executeGenerationBatch(await preview([variant(22), variant(24)]), {
      signal: controller.signal, onProgress: report => { if (report.jobIndex === 0 && report.phase === 'complete') controller.abort(); }
    });
    check(cancel.stopped?.code === 'AUDIO_CANCELLED' && cancel.committed === 1, 'Cancellation lost accepted work or ran the later job');
    const adapter = createTextDataManagementPersistenceAdapter({ dbName: connection.dbName, boundary: 'disposable',
      permissions: ['catalog', 'content'], bookAuthoring: true });
    const external = await audio.executeGenerationBatch(await preview([variant(26), variant(28)]), { onProgress: async report => {
      if (report.jobIndex !== 0 || report.phase !== 'complete') return;
      const durable = await adapter.loadState();
      const changed = await adapter.execute({ type: 'document.update', payload: { id: doc.id, title: doc.title + ' peer' } },
        { selection: { workspaceId: doc.id }, expectedSnapshotFingerprint: durable.snapshotFingerprint, expectedRevision: 0 });
      check(changed.ok, 'Fixture peer mutation failed');
    } });
    check(external.stopped?.code === 'STALE_RESULT' && external.stopped.reloadRequired && external.committed === 1, 'External revision was accepted as own work');
    await connection.refresh();
    log.push('Cancellation and a peer durable write stop later jobs while retaining accepted work');

    const unknown = await preview([variant(30), variant(32)]);
    const completion = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
    const outcome = await withAddFault('meta', row => row.key?.startsWith('bookQaAudioCommitV1:'),
      tx => completion.set.call(tx, () => tx.onerror(new Event('error'))), () => audio.executeGenerationBatch(unknown));
    check(outcome.stopped?.status === 'uncertain' && outcome.stopped.reloadRequired && outcome.committed === 0
      && await failure(preview([variant(32)])) === 'REFRESH_REQUIRED', 'Uncertain commit did not stop and fence generation');
    const count = calls.length;
    await connection.refresh();
    const recovered = await audio.executeGenerationBatch(await preview([variant(30)]));
    check(!recovered.stopped && recovered.jobs[0].alreadyAvailable === 1 && calls.length === count, 'Recovery replayed the uncertain commit');
    log.push('Uncertain P15 receipt reconciles through Refresh without replay');
    return log;
  } finally { window.fetch = originalFetch; }
}
