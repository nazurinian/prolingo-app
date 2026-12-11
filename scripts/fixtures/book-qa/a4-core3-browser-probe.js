import { resolveTextLibraryDocumentTree } from '../../../src/domain/text/textLibraryDomain.js';
import { readBookAudioBinding } from '../../../src/domain/text/bookQaAudioDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../../../src/domain/text/bookQaRecordedProfileDomain.js';
import { createTextDataManagementPersistenceAdapter } from '../../../src/services/persistence/textDataManagementPersistenceService.js';
import { withAddFault } from '../a1b-1a/audio-browser-probe.js';

export const core3Library = 'prolingo_text_library_d3b_qa_a4_core3_generate_missing';
const check = (condition, message) => { if (!condition) throw Error(message); };
const eq = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const failure = promise => promise.then(() => null, error => error.code);
const when = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const inspectJournal = async name => {
  const db = await when(indexedDB.open(name));
  try { return await when(db.transaction('batchSessions').objectStore('batchSessions').getAll()); }
  finally { db.close(); }
};
const stagingBlob = async (name, fingerprint, replacement) => {
  const db = await when(indexedDB.open(name));
  try {
    const id = name.split('__').at(-1) + '|' + fingerprint;
    const tx = db.transaction('audioBlob', replacement ? 'readwrite' : 'readonly');
    const store = tx.objectStore('audioBlob');
    const done = new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error); });
    const result = await when(replacement ? store.put({ id, blob: replacement }) : store.get(id));
    await done;
    return result?.blob;
  } finally { db.close(); }
};
const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0 };

export async function core3BrowserExercise(connection) {
  check(connection.dbName === core3Library, 'Use the authorized disposable Core3 fixture');
  const { audio, session } = connection;
  const before = session.getSnapshot();
  const doc = resolveTextLibraryDocumentTree(before, before.documents.find(item => item.documentType === 'mixed').id);
  const paragraph = doc.blocks.find(block => block.blockType === 'paragraph');
  const scene = doc.blocks.find(block => block.blockType === 'conversation');
  const stressDoc = resolveTextLibraryDocumentTree(before, before.documents.find(item => item.title.startsWith('Stress')).id);
  const stress = stressDoc.blocks.find(block => block.segments.length === 34);
  const workspace = { workspaceId: doc.id, workspaceUid: doc.uid };
  const sceneScope = { ...workspace, cardId: scene.id, cardUid: scene.uid };
  const paragraphScope = { ...workspace, cardId: paragraph.id, cardUid: paragraph.uid };
  const stressScope = { workspaceId: stressDoc.id, workspaceUid: stressDoc.uid, cardId: stress.id, cardUid: stress.uid };
  const sentenceScope = { ...paragraphScope, segmentId: paragraph.segments[0].id, segmentUid: paragraph.segments[0].uid };
  const adapter = createTextDataManagementPersistenceAdapter({ dbName: core3Library, boundary: 'disposable', permissions: ['catalog', 'content'], bookAuthoring: true });
  const checks = [], evidence = {};
  const pass = (name, result) => { checks.push(name); if (result) evidence[name] = result; };
  const preview = ({ scope = sceneScope, channels = ['text'], representations = ['full-conversation'],
    rate = 0, isCurrent = () => true, overrides, coverage = audio.getCoverageRevision() } = {}) =>
    audio.previewGenerateMissing({ scope, channels, representations, isCurrent, expectedRevision: session.getState().revision,
      expectedCoverageRevision: coverage, optionsByChannel: Object.fromEntries(channels.map(channel => [channel, {
        audioSourceMode: 'local-first', globalRate: 1, preferences: { ...preferences, edgeRate: rate }, ...overrides
      }])) });
  const measured = [];
  let cancelFetch;
  const originalFetch = window.fetch;
  window.fetch = (target, options) => {
    if (new URL(target instanceof Request ? target.url : target, location.origin).pathname === '/api/tts') {
      measured.push(JSON.parse(options.body));
      if (cancelFetch) setTimeout(() => cancelFetch?.abort(), 50);
    }
    return originalFetch(target, options);
  };
  try {
    const baseline = await adapter.loadState();
    const scopePreview = await preview({ channels: ['text', 'meaning'], representations: ['full-conversation', 'scene-heading'] });
    const jobsBefore = await inspectJournal(audio.name);
    check(scopePreview.summary.compositions === 2 && scopePreview.summary.prerequisites > 2 && scopePreview.summary.edgeBindings > 2, 'Preview failed to disclose prerequisites');
    check(Object.isFrozen(scopePreview.rows) && Object.isFrozen(scopePreview.rows[0].request.target), 'Preview was mutable');
    check(!jobsBefore.length && !measured.length && session.getSnapshot() === before
      && (await adapter.loadState()).snapshotFingerprint === baseline.snapshotFingerprint, 'Preview synthesized or mutated the library');
    check(await failure(audio.executeGenerateMissing(structuredClone(scopePreview))) === 'INVALID_AUDIO_PLAN', 'Forged plan was accepted');
    check(await failure(preview({ scope: { ...sceneScope, cardUid: 'wrong' } })) === 'OUT_OF_SCOPE', 'Wrong owner was accepted');
    pass('Read-only bilingual scope and immutable connection-bound confirmation', scopePreview.summary);

    let active = true;
    const staleSettings = await preview({ isCurrent: () => active });
    active = false;
    check((await audio.executeGenerateMissing(staleSettings)).stopped?.code === 'AUDIO_PLAN_STALE', 'Changed profile context did not fence confirmation');
    const staleText = await preview();
    session.navigate({ workspaceId: doc.id, cardId: paragraph.id });
    check((await audio.executeGenerateMissing(staleText)).stopped?.code === 'AUDIO_PLAN_STALE', 'Changed Text owner did not fence confirmation');
    const oldCoverage = audio.getCoverageRevision();
    await connection.refresh();
    check(await failure(preview({ coverage: oldCoverage })) === 'AUDIO_PLAN_STALE', 'Obsolete coverage stamp was accepted');
    check(!measured.length, 'Stale previews ran provider work');
    pass('Profile, Text navigation and coverage staleness fence synthesis');

    const ready = await preview({ channels: ['text', 'meaning'], representations: ['full-conversation', 'scene-heading'] });
    const phases = [];
    let prereqSnapshot;
    const generated = await audio.executeGenerateMissing(ready, { onProgress: async report => {
      phases.push(report.phase);
      if (report.phase === 'verify-prerequisites') {
        prereqSnapshot = (await adapter.loadState()).snapshot;
        check(ready.rows.filter(row => row.prerequisiteFor.length).every(row =>
          readBookAudioBinding(prereqSnapshot, row.request).status === 'bound'), 'Composition was eligible before durable parent commits');
        check(ready.rows.filter(row => row.action === 'compose').every(row =>
          readBookAudioBinding(prereqSnapshot, row.request).status !== 'bound'), 'Composition preceded the prerequisite barrier');
        check(await failure(audio.generateSequence([ready.rows.find(row => row.prerequisiteFor.length).request])) === 'AUDIO_BUSY',
          'Unrelated writer entered between dependency phases');
      }
    } });
    check(!generated.stopped && generated.phase === 'complete' && generated.completedCompositions === 2 && !generated.remainingPlanned,
      'Bilingual execution failed ' + JSON.stringify(generated));
    check(prereqSnapshot && phases.indexOf('edge') < phases.indexOf('verify-prerequisites')
      && phases.indexOf('verify-prerequisites') < phases.indexOf('compose'), 'Progress did not preserve dependency order');
    check(measured.length === ready.summary.estimatedUniqueEdgeSynthesis, 'Fixture physical request count differs from the plan');
    const original = new Map();
    for (const row of ready.rows) {
      if (!row.request) continue;
      const runtime = await audio.readRuntime(row.request, { withUrl: false });
      check(runtime.status === 'ready' && (row.action !== 'compose' || runtime.trustedComposition), 'Committed recording failed native runtime verification');
      original.set(row.id, { request: row.request, binary: runtime.binary });
    }
    check(await failure(audio.executeGenerateMissing(ready)) === 'INVALID_AUDIO_PLAN', 'Consumed handle replayed');
    const repeated = await preview({ channels: ['text', 'meaning'], representations: ['full-conversation', 'scene-heading'] });
    const count = measured.length;
    const beforeNoop = session.getSnapshot();
    const noop = await audio.executeGenerateMissing(repeated);
    check(!noop.stopped && !noop.batches.length && noop.alreadyAvailable === original.size && count === measured.length
      && beforeNoop === session.getSnapshot(), 'Idempotent repeat wrote or rendered');
    pass('Bilingual Split and Heading commit before trusted Full composition, then repeat is a no-op',
      { generated, phases, noOp: noop, verifiedDigests: [...original.values()].map(item => item.binary.digest) });

    const pin = { ...getBookRecordedProfileFromDescriptor(ready.rows.find(row => row.prerequisiteFor.length && row.channel === 'text').request.descriptor), rate: 30 };
    const blocked = await preview({ overrides: { audioSourceMode: 'custom-local', globalRecordedPins: { text: pin } } });
    const blockedResult = await audio.executeGenerateMissing(blocked);
    check(blocked.rows[0].reason === 'blocked-split-prerequisite' && !blocked.summary.edgeBindings
      && blocked.rows.some(row => row.reason === 'generation-profile-mismatch' && row.otherVerifiedFingerprints.length)
      && !blockedResult.batches.length && measured.length === count, 'Missing approved exact pinned inputs were substituted');
    pass('Off-target pin stays blocked with separately verified alternatives', blocked.summary);

    const cancelled = new AbortController();
    const inFlight = await preview({ rate: 14 });
    cancelFetch = cancelled;
    const inFlightBefore = session.getSnapshot();
    const interrupted = await audio.executeGenerateMissing(inFlight, { signal: cancelled.signal });
    cancelFetch = null;
    check(interrupted.stopped?.code === 'AUDIO_CANCELLED' && !interrupted.committed && !interrupted.completedCompositions
      && session.getSnapshot() === inFlightBefore, 'Cancellation during Split render entered a dependent phase');
    const failureAtProvider = await audio.executeGenerateMissing(await preview({ rate: 13 }));
    check(failureAtProvider.stopped && failureAtProvider.stopped.code !== 'AUDIO_CANCELLED'
      && !failureAtProvider.committed && !failureAtProvider.completedCompositions && session.getSnapshot() === inFlightBefore, 'Provider failure committed or composed');
    pass('In-flight Split cancellation and fixture provider rejection skip dependent composition', { interrupted, failureAtProvider });

    const controller = new AbortController();
    const checkpoint = await preview({ rate: 8 });
    const checkpointPhases = [];
    const between = await audio.executeGenerateMissing(checkpoint, { signal: controller.signal, onProgress: report => {
      checkpointPhases.push(report.phase);
      if (report.phase === 'verify-prerequisites') controller.abort();
    } });
    check(between.stopped?.code === 'AUDIO_CANCELLED' && between.committed === checkpoint.summary.edgeBindings
      && !between.completedCompositions && !checkpointPhases.includes('compose'), 'Barrier cancellation lost accepted results or composed');
    const next = await preview({ rate: 8 });
    check(!next.summary.edgeBindings && next.summary.compositions === 1, 'Re-plan did not reuse accepted Split bindings');
    const countAtResume = measured.length;
    const resumed = await audio.executeGenerateMissing(next);
    check(!resumed.stopped && resumed.completedCompositions === 1 && measured.length === countAtResume, 'Composition retry resynthesized accepted prerequisites');
    pass('Cancellation before composition preserves the durable Split batch', { between, resumed });

    const damaged = await preview({ rate: 9 });
    const input = damaged.rows.find(row => row.prerequisiteFor.length);
    let bytes;
    const unavailable = await audio.executeGenerateMissing(damaged, { onProgress: async report => {
      if (report.phase === 'verify-prerequisites') {
        bytes = await stagingBlob(audio.name, input.fingerprint);
        await stagingBlob(audio.name, input.fingerprint, new Blob(['injected invalid audio'], { type: 'audio/mpeg' }));
      }
    } });
    check(bytes && unavailable.stopped?.code === 'AUDIO_PREREQUISITE_UNAVAILABLE'
      && unavailable.committed === damaged.summary.edgeBindings && !unavailable.completedCompositions, 'Fresh barrier trusted damaged committed bytes');
    const repair = await preview({ rate: 9 });
    check(repair.rows.some(row => row.id === input.id && row.action === 'blocked' && row.reason === 'exact-byte-repair'), 'Corrupt exact bytes were planned for replacement');
    check((await audio.repair(input.request, bytes)).status === 'repaired', 'Native exact-byte repair did not recover the original input');
    const restored = await preview({ rate: 9 });
    check(!restored.summary.edgeBindings && restored.summary.compositions === 1, 'Repaired inputs did not return to the same approved composition identity');
    pass('Fresh prerequisite read blocks damaged committed bytes and retains native exact-byte repair', { unavailable });

    const batchCancel = new AbortController();
    const stressPlan = await preview({ scope: stressScope, rate: 5, representations: ['split'] });
    check(stressPlan.summary.edgeBindings === 34, 'Stress fixture must cross the 32-entry batch boundary');
    const partial = await audio.executeGenerateMissing(stressPlan, { signal: batchCancel.signal, onProgress: report => {
      if (report.committed === 32) batchCancel.abort();
    } });
    check(partial.stopped?.code === 'AUDIO_CANCELLED' && partial.committed === 32 && partial.remainingPlanned === 2, 'Partial batch accounting failed');
    const remainder = await preview({ scope: stressScope, rate: 5, representations: ['split'] });
    const completed = await audio.executeGenerateMissing(remainder);
    check(!completed.stopped && completed.committed === 2 && completed.alreadyAvailable === 32, 'Stress resume repeated accepted owners');
    pass('Actual 32+2 batching preserves accepted partial commits and remaining counts', { partial, completed });

    const uncertainPlan = await preview({ rate: 11 });
    const completion = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete');
    const unknown = await withAddFault('meta', row => row.key?.startsWith('bookQaAudioCommitV1:'),
      tx => completion.set.call(tx, () => tx.onerror(new Event('error'))), () => audio.executeGenerateMissing(uncertainPlan));
    check(unknown.stopped?.status === 'uncertain' && unknown.stopped.reloadRequired && !unknown.completedCompositions
      && await failure(preview({ rate: 11 })) === 'REFRESH_REQUIRED', 'Uncertain receipt did not fence later work');
    await connection.refresh();
    const reconciled = await preview({ rate: 11 });
    check(!reconciled.summary.edgeBindings && reconciled.summary.compositions === 1, 'Refresh did not recover actual committed Split bindings');
    const countAfterRefresh = measured.length;
    const afterUnknown = await audio.executeGenerateMissing(reconciled);
    const recoveredJobs = (await inspectJournal(audio.name)).filter(job => job.id === unknown.stopped.operationId);
    check(recoveredJobs.length === 1 && recoveredJobs[0].status === 'committed' && recoveredJobs[0].reconciled
      && afterUnknown.completedCompositions === 1 && measured.length === countAfterRefresh, 'Recovery replayed an uncertain receipt');
    pass('Refresh reconciles the original uncertain Edge receipt without replay', { unknown, afterUnknown });

    const individual = await preview({ scope: sentenceScope, channels: ['meaning'], representations: ['split'] });
    check(individual.rows.length === 1 && individual.rows[0].ownerUid === sentenceScope.segmentUid, 'Individual Sentence escaped its owner');
    const title = await preview({ scope: workspace, channels: ['meaning'], representations: ['main-title'] });
    const madeTitle = await audio.executeGenerateMissing(title);
    check(!madeTitle.stopped && (await audio.readRuntime(title.rows[0].request, { withUrl: false })).status === 'ready', 'ID Main Title did not use the native commit');
    for (const item of original.values()) {
      const current = await audio.readRuntime(item.request, { withUrl: false });
      check(current.status === 'ready' && eq(current.binary, item.binary), 'Previously committed exact byte proof changed');
    }
    const after = session.getSnapshot();
    check(['collections', 'contentUnits', 'segments'].every(key => eq(before[key], after[key]))
      && before.documents.every(record => after.documents.find(item => item.id === record.id)?.uid === record.uid)
      && before.blocks.every(record => after.blocks.find(item => item.id === record.id)?.uid === record.uid), 'Authored records or identities changed');
    pass('ID Main Title and individual Sentence stay scoped, with prior exact proofs preserved', { nativeDigestsPreserved: original.size });
    return { checks, evidence, fixtureProviderRequests: measured.length };
  } finally { window.fetch = originalFetch; }
}
