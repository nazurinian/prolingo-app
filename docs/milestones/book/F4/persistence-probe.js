import { createBookQaConnection } from '../../../../src/services/bookQaSessionService.js';
import {
  createTextDataManagementPersistenceAdapter, seedDisposableTextManagementDatabase,
  executeDisposableTextManagementTransaction
} from '../../../../src/services/persistence/textDataManagementPersistenceService.js';
import { deriveBookQaAudioStagingName } from '../../../../src/services/persistence/bookQaAudioStagingService.js';
import { createPersistentBookQaDemo } from '../../../../scripts/fixtures/book-qa/persistent-demo.js';
import { resolveTextLibraryDocumentTree } from '../../../../src/domain/text/textLibraryDomain.js';
import { readBookAudioBinding } from '../../../../src/domain/text/bookQaAudioDomain.js';
import { readBookAudioPackages } from '../../../../src/domain/text/bookQaAudioPackageDomain.js';
import {
  captureBookBodyPackageProfiles, getBookBodyGenerationRequests, getBookSplitPlaybackRequests
} from '../../../../src/domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles } from '../../../../src/domain/text/bookQaHeadingAudioDomain.js';
import { findBookBodyRuntime } from '../../../../src/services/audio/bookQaBodyAudioService.js';
import { executeBrowserTtsPlaybackService } from '../../../../src/services/audio/audioPlaybackSideEffectService.js';
import { canonicalJsonStringify } from '../../../../src/domain/text/textCanonicalFingerprintDomain.js';

const requireResult = result => {
  if (!result.ok) throw Error(`${result.error?.code}: ${result.error?.message}`);
  return result.result;
};

const checkName = name => {
  if (!/^prolingo_text_library_d3b_qa_f4_[a-z0-9_]+$/u.test(name) || location.origin !== 'http://127.0.0.1:5173') {
    throw Error('Use a named F4 library at the fixture origin');
  }
  return name;
};

const access = { boundary: 'disposable', permissions: ['catalog', 'content', 'transfer'], bookAuthoring: true };
const adapter = name => createTextDataManagementPersistenceAdapter({ dbName: checkName(name), ...access });
const open = async name => {
  const storage = adapter(name);
  return createBookQaConnection(storage, await storage.loadState(), { library: name, origin: location.origin, optIn: true });
};
const paragraph = snapshot => resolveTextLibraryDocumentTree(snapshot, snapshot.documents.find(d => d.documentType === 'paragraph').id);
const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0, edgePitch: 0 };
const options = { preferences };
const request = value => new Promise((resolve, reject) => {
  value.onsuccess = () => resolve(value.result);
  value.onerror = () => reject(value.error);
});
const existing = name => {
  const opening = indexedDB.open(name);
  opening.onupgradeneeded = () => opening.transaction.abort();
  return request(opening);
};

const save = (book, doc, update) => book.session.dispatch({
  type: 'document.update', payload: { id: doc.id, ...update }
}, { expectedRevision: book.session.getState().revision }).then(requireResult);

export async function write(name, tone, { highWater = null, policy = 'auto', browser = null, nativeDefaults = false, missingPrimary = false } = {}) {
  checkName(name);
  const snapshot = createPersistentBookQaDemo();
  if (highWater !== null) snapshot.counters.audioVariant = highWater;
  await seedDisposableTextManagementDatabase({
    dbName: name, snapshot, createOnly: true, extraMetaRecords: [{ key: 'f4-fixture-sidecar', value: { preserved: true } }]
  });
  const book = await open(name);
  try {
    let doc = paragraph(book.session.getSnapshot());
    book.session.navigate({ workspaceId: doc.id });
    await save(book, doc, { title: 'F4 persisted Workspace' });
    await save(book, doc, { bodyAudioProfile: {
      workspaceUid: doc.uid, channel: 'text', kind: 'paragraph', values: { edgeVoice: preferences.edgeTextVoiceId }
    } });
    doc = paragraph(book.session.getSnapshot());
    const block = doc.blocks[0];
    const packageId = crypto.randomUUID();
    const byChannel = { text: options, meaning: options };
    const approve = browser ? ({ channel, profile }) => browser[channel] && ({
      identity: browser[channel], method: 'confirmed', providerVoiceId: profile.voiceId
    }) : () => null;
    const recipe = {
      name: 'F4 persisted Package', policy, ...captureBookBodyPackageProfiles(doc, byChannel, approve),
      heading: captureBookHeadingPackageProfiles(doc, byChannel, approve)
    };
    if (missingPrimary) {
      const split = recipe.narrator.text.split;
      split.profile = { ...split.profile, voiceId: 'en-US-AnaNeural' };
      if (split.browser) split.browser = { ...split.browser, providerVoiceId: split.profile.voiceId };
    }
    await save(book, doc, { audioPackage: { action: 'create', workspaceUid: doc.uid, packageId, recipe } });
    await save(book, doc, { audioPackage: {
      action: 'update', workspaceUid: doc.uid, packageId, expectedRecipeRevision: 1, recipe: { ...recipe, name: 'F4 saved revision 2' }
    } });
    await book.packages.updatePlayback(doc.uid, { packageId, rates: [{ scope: 'global', channel: 'text', rate: 1.1 }] });
    const entries = ['text', 'meaning'].flatMap(channel => [
      ...getBookBodyGenerationRequests(doc, block, channel, { options }),
      ...getBookBodyGenerationRequests(doc, block, channel, { options, full: true })
    ]);
    const distinct = [...new Map(entries.map(entry => [entry.fingerprint, entry])).values()];
    const requested = highWater !== null ? distinct.filter(entry => entry.kind === 'split').slice(0, 2)
      : nativeDefaults ? distinct.filter(entry => entry.kind === 'full' || entry.descriptor.channel === 'text') : distinct;
    const blob = new Blob([Uint8Array.fromBase64(tone)], { type: 'audio/mpeg' });
    const submit = async selected => {
      try { return await book.audio.submit(selected.map(entry => ({ ...entry, blob }))); }
      catch (error) { return { code: error.code, status: error.status, reloadRequired: error.reloadRequired, operationId: error.operationId }; }
    };
    const results = highWater === null ? [await submit(requested)] : [await submit(requested.slice(0, 1)), await submit(requested.slice(1))];
    return { workspaceId: doc.id, workspaceUid: doc.uid, packageId, requested, results,
      loadedFingerprint: (await adapter(name).loadState()).snapshotFingerprint === canonicalJsonStringify(book.session.getSnapshot()) };
  } finally { book.session.dispose(); }
}

export async function inspect(name, evidence) {
  const storage = adapter(name);
  const loaded = await storage.loadState();
  const book = await open(name);
  const doc = paragraph(book.session.getSnapshot());
  try {
    const staging = await existing(deriveBookQaAudioStagingName(name));
    let jobs, meta, blobs;
    try {
      const tx = staging.transaction(['batchSessions', 'audioMeta', 'audioBlob'], 'readonly');
      [jobs, meta, blobs] = await Promise.all(['batchSessions', 'audioMeta', 'audioBlob'].map(store =>
        request(tx.objectStore(store).getAll())));
    } finally { staging.close(); }
    const bindings = [];
    for (const entry of evidence.requested) {
      const binding = readBookAudioBinding(loaded.snapshot, entry);
      const staged = meta.find(item => item.mapKey === entry.fingerprint);
      const bytes = blobs.find(item => item.id === staged?.id)?.blob;
      const digest = bytes && Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await bytes.arrayBuffer())),
        value => value.toString(16).padStart(2, '0')).join('');
      bindings.push({ kind: entry.kind, channel: entry.descriptor.channel, status: binding.status, digest, size: bytes?.size,
        metadataMatches: digest === staged?.binary?.digest && digest === binding.binary?.digest });
    }
    return {
      dbVersion: loaded.dbVersion, schemaVersion: loaded.schemaVersion, title: doc.title,
      profile: doc.metadata.bookBodyAudioProfilesV1?.paragraph?.text,
      recipe: readBookAudioPackages(doc).map(({ name, revision, policy }) => ({ name, revision, policy })),
      playback: book.packages.getPlayback(doc.uid), bindings,
      sidecar: loaded.metaRecords.some(row => row.key === 'f4-fixture-sidecar' && row.value.preserved),
      jobs: jobs.map(({ id, status, entries }) => ({
        status, entries: entries.length, marker: loaded.metaRecords.some(row => row.key === 'bookQaAudioCommitV1:' + id)
      })),
      variantIds: loaded.snapshot.audioVariants.map(row => row.id)
    };
  } finally { book.session.dispose(); }
}

export async function abortContentWrite(name, workspaceId) {
  const storage = adapter(name);
  const before = await storage.loadState();
  let code;
  try {
    await executeDisposableTextManagementTransaction({
      dbName: name, ...access, selection: { workspaceId }, expectedSnapshotFingerprint: before.snapshotFingerprint,
      command: { type: 'document.update', payload: { id: workspaceId, title: 'F4 aborted title' } },
      onBeforeCommit({ tx }) { tx.abort(); }
    });
  } catch (error) { code = error.code || error.message; }
  return { code, unchanged: before.snapshotFingerprint === (await storage.loadState()).snapshotFingerprint };
}

export async function inspectLegacy(name, entries) {
  const book = await open(name);
  try {
    const bindings = entries.map(entry => readBookAudioBinding(book.session.getSnapshot(), entry).status);
    const playback = [];
    for (const entry of entries) playback.push((await book.audio.readRuntime(entry, { withUrl: false })).status);
    return { bindings, playback };
  } finally { book.session.dispose(); }
}

export async function abortInitialize(name) {
  checkName(name);
  const snapshot = createPersistentBookQaDemo();
  const outcome = async action => {
    try { await action(); return 'ok'; }
    catch (error) { return typeof error.code === 'string' ? error.code : error.name; }
  };
  const initialized = await outcome(() => seedDisposableTextManagementDatabase({
    dbName: name, snapshot, createOnly: true, onBeforeCommit({ tx }) { tx.abort(); }
  }));
  const opened = await outcome(() => adapter(name).loadState());
  const retried = await outcome(() => seedDisposableTextManagementDatabase({ dbName: name, snapshot, createOnly: true }));
  const protectedExisting = await outcome(() => seedDisposableTextManagementDatabase({ dbName: name, snapshot, createOnly: true }));
  return { initialized, opened, retried, protectedExisting };
}

export async function checkAudioWithNoLocks(name, entry) {
  checkName(name);
  const before = await adapter(name).loadState();
  Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
  const book = await open(name);
  try {
    const raw = readBookAudioBinding(before.snapshot, entry);
    const coverage = await book.audio.readCoverage(entry, book.session.getSnapshot());
    const selection = await findBookBodyRuntime(book.audio, book.audio.getPlaybackReadStamp(), [entry]);
    let writeCode;
    try { await book.audio.submit([{ ...entry, blob: new Blob(['unused'], { type: 'audio/mpeg' }) }]); }
    catch (error) { writeCode = error.code; }
    return { binding: raw.status, coverage, selected: Boolean(selection), writeCode,
      unchanged: before.snapshotFingerprint === (await adapter(name).loadState()).snapshotFingerprint };
  } finally {
    book.session.dispose();
    delete navigator.locks;
  }
}

export async function verifyJournalIsolation(name, healthy) {
  checkName(name);
  const book = await open(name);
  const peer = await open(name);
  try {
    peer.session.navigate({ workspaceId: healthy.target.documentId });
    await save(peer, { id: healthy.target.documentId }, { title: 'F4 peer changed the durable snapshot' });
  } finally { peer.session.dispose(); }
  const job = { id: crypto.randomUUID(), connectionId: crypto.randomUUID(), library: name, mode: 'book-qa',
    entries: [healthy], status: 'committed-unaccepted' };
  const db = await existing(book.audio.name);
  try {
    const stale = (await book.audio.readRuntime(healthy, { withUrl: false })).status;
    await book.refresh();
    const tx = db.transaction('batchSessions', 'readwrite');
    const done = new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = reject; });
    tx.objectStore('batchSessions').add(job);
    await done;
    const before = (await book.audio.readRuntime(healthy, { withUrl: false })).status;
    let problem;
    try { await book.refresh({ recoverAudio: true }); }
    catch (error) { problem = error.code; }
    const after = (await book.audio.readRuntime(healthy, { withUrl: false })).status;
    const archive = await book.audio.exportPortable({ ...options, workspaceId: healthy.target.documentId });
    const untouched = (await request(db.transaction('batchSessions', 'readonly').objectStore('batchSessions').get(job.id))).status;
    let writeCode;
    try { await book.audio.submit([{ ...healthy, blob: new Blob(['unused'], { type: 'audio/mpeg' }) }]); }
    catch (error) { writeCode = error.code; }
    return { stale, before, after, problem, untouched, writeCode, exported: archive.manifest.references.length > 0 };
  } finally { db.close(); book.session.dispose(); }
}

export async function changeLanguage(name, value) {
  const book = await open(name);
  try {
    const doc = paragraph(book.session.getSnapshot());
    book.session.navigate({ workspaceId: doc.id });
    await book.packages.updatePlayback(doc.uid, { packageId: value.packageId });
    const key = 'prolingo-book-package-playback-v1:' + JSON.stringify([name, doc.uid]);
    const preferencesBefore = localStorage.getItem(key);
    const selectionBefore = book.packages.getPlayback(doc.uid).value.packageId;
    const rejected = await book.session.dispatch({ type: 'document.update', payload: { id: doc.id, textLanguage: 'fr' } });
    const loaded = await adapter(name).loadState();
    const stored = paragraph(loaded.snapshot);
    const reopened = await open(name);
    const activeOnReopen = Boolean(reopened.packages.getPlayback(doc.uid).value.packageId);
    reopened.session.dispose();
    const preferencesPreserved = preferencesBefore === localStorage.getItem(key);
    const activeAfterRejection = Boolean(book.packages.getPlayback(doc.uid).value.packageId);
    const deleted = await book.session.dispatch({ type: 'document.update', payload: { id: doc.id,
      audioPackage: { action: 'delete', workspaceUid: doc.uid, packageId: value.packageId, expectedRecipeRevision: 2 }
    } }, { confirmed: true, expectedRevision: book.session.getState().revision });
    await save(book, doc, { textLanguage: 'fr' });
    const after = await adapter(name).loadState();
    return {
      rejection: rejected.error?.code,
      language: stored.textLanguage, selectionBefore: Boolean(selectionBefore),
      storedRecipes: stored.metadata.bookAudioPackagesV1.packages.length,
      readableRecipes: readBookAudioPackages(stored).length,
      activeAfterRejection, activeOnReopen, preferencesPreserved,
      originalBinding: readBookAudioBinding(loaded.snapshot, value.requested[0]).status,
      packageDeleted: deleted.ok, languageAfterDelete: paragraph(after.snapshot).textLanguage,
      variantRowsPreserved: canonicalJsonStringify(loaded.snapshot.audioVariants) === canonicalJsonStringify(after.snapshot.audioVariants)
    };
  } finally { book.session.dispose(); }
}

export async function dropFixtureBlob(name, entry) {
  checkName(name);
  const book = await open(name);
  try {
    const before = book.session.getSnapshot();
    const db = await existing(deriveBookQaAudioStagingName(name));
    try {
      const tx = db.transaction('audioBlob', 'readwrite');
      const complete = new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = reject; });
      tx.objectStore('audioBlob').delete(book.audio.name.split('__').at(-1) + '|' + entry.fingerprint);
      await complete;
    } finally { db.close(); }
    return { binding: readBookAudioBinding(before, entry).status, coverage: await book.audio.readCoverage(entry, before),
      runtime: (await book.audio.readRuntime(entry, { withUrl: false })).status };
  } finally { book.session.dispose(); }
}

export async function checkSpeechWithoutTerminalEvent() {
  const state = { selectedVoiceRef: { current: null }, stopSignalRef: { current: false },
    playbackSessionRef: { current: 1 }, pauseStateRef: { current: false }, currentUtteranceRef: {},
    ttsReplayRef: {}, playbackResolveRef: {} };
  let submitted = 0, cancelled = 0, settled = false, error;
  const task = executeBrowserTtsPlaybackService({
    ...state, textToRead: 'F4 diagnostic sentence.', continuous: true,
    watchdog: { pollMs: 10, terminalMs: 120 },
    synth: { speak(utterance) { submitted++; utterance.onstart(); }, cancel() { cancelled++; } },
    onError: code => { error = code; }
  }).then(() => { settled = true; });
  state.pauseStateRef.current = true;
  await new Promise(resolve => setTimeout(resolve, 250));
  const pendingWhilePaused = !settled && Boolean(state.playbackResolveRef.current);
  state.pauseStateRef.current = false;
  await task;
  return { submitted, pendingWhilePaused, cancelled, error };
}

export async function installOrderedAlternatives(book, workspaceId) {
  const doc = paragraph(book.session.getSnapshot());
  if (doc.id !== workspaceId) throw Error('Unexpected fixture Workspace');
  const existing = book.packages.list(doc.uid)[0];
  const { name, narrator, heading, speakers, exceptions } = structuredClone(existing);
  const split = narrator.text.split;
  split.alternatives = ['en-GB-RyanNeural', 'en-GB-SoniaNeural'].map(voiceId => ({ ...split.profile, voiceId }));
  await save(book, doc, { audioPackage: { action: 'update', workspaceUid: doc.uid,
    packageId: existing.packageId, expectedRecipeRevision: existing.revision,
    recipe: { name, narrator, heading, speakers, exceptions, policy: ['alternative-local', 'skip'] } } });
}

export async function checkResolver(name, evidence, explicitRecovery = false) {
  const book = await open(name);
  try {
    const doc = paragraph(book.session.getSnapshot());
    const card = doc.blocks[0];
    const preference = book.packages.getPlayback(doc.uid).value;
    const recipe = book.packages.list(doc.uid)[0];
    const bookOptions = { ...options, packageContext: { workspaceUid: doc.uid, packageId: recipe.packageId,
      revision: recipe.revision, playback: preference } };
    const requests = getBookSplitPlaybackRequests(doc, card, card.segments[0], 'text', bookOptions);
    const playable = await findBookBodyRuntime(book.audio, book.audio.getPlaybackReadStamp(), requests);
    const runtime = [];
    for (const item of evidence.requested) runtime.push((await book.audio.readRuntime(item, { withUrl: false })).status);
    if (explicitRecovery) await book.refresh({ recoverAudio: true });
    return { matchedProfile: requests[0]?.fingerprint === evidence.requested.find(item => item.kind === 'split'
      && item.descriptor.channel === 'text')?.fingerprint, playable: Boolean(playable), runtime };
  } finally { book.session.dispose(); }
}
