import { bookAudioCommitKey, BOOK_AUDIO_BINARY, readBookAudioReferences, readBookHeadingReferences,
  resolveBookAudioTarget } from '../../../src/domain/text/bookQaAudioDomain.js';
import { getTextStructuredFullAudioArtifacts } from '../../../src/domain/text/textStructuredSplitFullDomain.js';
import { bookCheckpointProof as archiveProof } from '../../../src/domain/text/bookRecoveryIntegrityDomain.js';
import { planTextV2MigrationCopy } from '../../../src/domain/text/textV2MigrationCopyDomain.js';
import { digestBookAudioBytes } from '../../../src/services/audio/bookQaAudioBytes.js';
import { initializeAudioStagingV1Stores } from '../../../src/services/persistence/audioStagingIndexedDbService.js';
import { deriveBookQaAudioStagingName } from '../../../src/services/persistence/bookQaAudioStagingService.js';
import { createBookQaPackagePlaybackPreferences } from '../../../src/services/persistence/bookQaPackagePlaybackPreferences.js';
import { readDisposableTextManagementDatabaseState, seedDisposableTextManagementDatabase } from '../../../src/services/persistence/textDataManagementPersistenceService.js';
import { exactJson, openExisting, proofOf, readStores, readText, requestResult, requireLibrary, sealV1, transactionDone } from './r0-closure-storage.js';

const audioStores = ['audioMeta', 'audioBlob', 'batchSessions'];
const preferenceVersions = ['prolingo-book-package-playback-v1:', 'prolingo-book-package-playback-v2:'];
const preferenceKey = (prefix, library, uid) => prefix + JSON.stringify([library, uid]);
const readPreferences = (library, rows) => rows.documents.filter(doc => doc.editorModel === 'structured-v1')
  .flatMap(({ uid }) => preferenceVersions.map(prefix => ({ prefix, uid, raw: localStorage.getItem(preferenceKey(prefix, library, uid)) })));
const digest = async blob => digestBookAudioBytes(await blob.arrayBuffer());
const assert = (ok, message) => { if (!ok) throw Error(message); };

const verifyPreferences = (library, rows, preferences) => {
  const expected = new Set(rows.documents.filter(doc => doc.editorModel === 'structured-v1')
    .flatMap(({ uid }) => preferenceVersions.map(prefix => preferenceKey(prefix, library, uid))));
  assert(Array.isArray(preferences) && preferences.length === expected.size && preferences.every(({ prefix, uid, raw }) =>
    typeof prefix === 'string' && typeof uid === 'string' && (raw === null || typeof raw === 'string')
    && expected.delete(preferenceKey(prefix, library, uid))), 'Book preference records are incomplete or out of scope');
  const records = new Map(preferences.map(({ prefix, uid, raw }) => [preferenceKey(prefix, library, uid), raw]));
  const books = new Map(rows.documents.map(doc => [doc.uid, doc]));
  const reader = createBookQaPackagePlaybackPreferences({ library, allowBrowserSpeed: true,
    getWorkspace: uid => books.get(uid), storage: () => ({ getItem: key => records.get(key) ?? null }), storageEvents: null });
  try {
    for (const uid of new Set(preferences.map(row => row.uid))) {
      assert(!reader.get(uid).warning, 'Book device preferences require recovery before cutover');
    }
  } finally { reader.dispose(); }
};

const readAudio = async library => {
  const db = await openExisting(deriveBookQaAudioStagingName(library));
  if (!db) return { audioMeta: [], audioBlob: [], batchSessions: [] };
  try { return await readStores(db, audioStores); }
  finally { db.close(); }
};

const bindingProofs = rows => [
  ...rows.audioVariants.flatMap(record => Object.entries(readBookAudioReferences(record))),
  ...[...rows.documents, ...rows.blocks].flatMap(record => ['text', 'meaning'].flatMap(channel => Object.entries(readBookHeadingReferences(record, channel)))),
  ...rows.blocks.flatMap(record => getTextStructuredFullAudioArtifacts(record).map(item => [item.id, {
    binary: item.metadata?.[BOOK_AUDIO_BINARY], descriptor: item.descriptor
  }]))
].filter(([, ref]) => ref.binary);

const audioKey = (library, rf) => deriveBookQaAudioStagingName(library).split('__').at(-1) + '|' + rf;
const commitPrefix = bookAudioCommitKey('');
const verifyAudio = async (library, rows, audio) => {
  const blobs = new Map(audio.audioBlob.map(row => [row.id, row.blob]));
  const assets = new Map(audio.audioMeta.map(row => [row.mapKey, row]));
  const markers = new Map(rows.meta.filter(row => row.key.startsWith(commitPrefix)).map(row => [row.key, row.value]));
  const jobs = new Map(audio.batchSessions.map(row => [row.id, row]));
  for (const job of jobs.values()) {
    assert(job.library === library && job.mode === 'book-qa' && ['committed', 'precommit-failed'].includes(job.status),
      'Reconcile the Book audio journal before recovery');
    if (job.status === 'committed') {
      assert(exactJson(markers.get(bookAudioCommitKey(job.id)) ?? null) === exactJson({ id: job.id, connectionId: job.connectionId, library }),
        'Book receipt and Text commit marker disagree');
    }
  }
  for (const [key, marker] of markers) {
    assert(marker.library === library && bookAudioCommitKey(marker.id) === key && jobs.get(marker.id)?.status === 'committed',
      'Book commit marker has no committed receipt');
  }
  assert(blobs.size === audio.audioMeta.length && assets.size === audio.audioMeta.length, 'Book audio metadata and byte inventory differ');
  for (const row of audio.audioMeta) {
    const blob = blobs.get(row.id);
    assert(row.library === library && row.mode === 'book-qa' && row.id === audioKey(library, row.mapKey) && blob instanceof Blob
      && blob.size === row.binary?.bytes && await digest(blob) === row.binary.digest, 'Book audio byte proof failed');
  }
  const manifest = bindingProofs(rows);
  for (const [fingerprint, ref] of manifest) {
    const asset = assets.get(fingerprint);
    assert(asset && exactJson(asset.binary) === exactJson(ref.binary), 'Committed Book binding has no matching bytes');
    if (asset.batchSessionId != null) {
      assert([...jobs.values()].some(job => job.status === 'committed' && job.entries.some(entry => entry.fingerprint === fingerprint
        && exactJson(entry.binary) === exactJson(ref.binary))), 'Committed Book binding has no matching receipt');
    }
    for (const input of ref.descriptor?.composition ?? []) {
      assert(assets.has(input.renderFingerprint), 'Full recording lost a composition input');
    }
  }
  return manifest.length;
};

const captureBook = (library, readLibrary, { preferenceJournal } = {}) => navigator.locks.request(deriveBookQaAudioStagingName(library), async () => {
  const text = await readLibrary();
  assert(text.version === 2, 'R0 combined checkpoint requires Book V2');
  const loadPreferences = () => preferenceJournal ? preferenceJournal.read(library) : readPreferences(library, text.rows);
  const preferences = await loadPreferences();
  verifyPreferences(library, text.rows, preferences);
  const audio = await readAudio(library);
  const bindings = await verifyAudio(library, text.rows, audio);
  assert(proofOf(await readLibrary()) === proofOf(text)
    && exactJson(await loadPreferences()) === exactJson(preferences), 'Book data or preferences changed during checkpoint capture');
  return { library, rows: text.rows, preferences, audio, bindings, proof: archiveProof(text.rows, preferences, audio) };
});

export const captureV2 = (library, options) => captureBook(requireLibrary(library), () => readText(library), options);

export const captureAuthorizedOwnerV2 = () => {
  const library = 'prolingo_book_d3b_qa_c2_owner_manual';
  assert(location.origin === 'http://127.0.0.1:4173', 'This capture is limited to the approved Owner loopback origin');
  return captureBook(library, async () => {
    const { TEXT_LIBRARY_V2_STORES } = await import('../../../src/constants/textDatabaseConstants.js');
    const db = await openExisting(library);
    assert(db, 'The approved Book database is absent from this profile');
    try {
      const names = Object.values(TEXT_LIBRARY_V2_STORES);
      assert(db.name === library && db.version === 2 && exactJson([...db.objectStoreNames].sort()) === exactJson([...names].sort()),
        'The database does not match the authorized Book V2 layout');
      return { version: 2, sealed: false, rows: await readStores(db, names) };
    } finally { db.close(); }
  });
};

const seedRows = async (library, rows, snapshot) => {
  await seedDisposableTextManagementDatabase({ dbName: library, snapshot, metaRecords: rows.meta, createOnly: true });
  assert(proofOf((await readText(library)).rows) === proofOf(rows), 'Exact Text recovery readback differs');
};

const snapshotFrom = ({ meta, ...rows }) => {
  const values = new Map(meta.map(({ key, value }) => [key, value]));
  return { ...rows, schemaVersion: values.get('schemaVersion'), initialized: values.get('initialized'),
    activeDocumentId: values.get('activeDocumentId'), counters: values.get('idCounters'), contentUnitMigration: values.get('contentUnitMigration') };
};

const restoreAudio = async (library, audio) => {
  if (audioStores.every(name => audio[name].length === 0)) return;
  const request = indexedDB.open(deriveBookQaAudioStagingName(library), 1);
  let fresh = false;
  request.onupgradeneeded = event => {
    fresh = event.oldVersion === 0;
    if (!fresh) { request.transaction.abort(); return; }
    initializeAudioStagingV1Stores(request.result);
    for (const name of audioStores) for (const row of audio[name]) request.transaction.objectStore(name).add(row);
  };
  const db = await requestResult(request);
  db.close();
  assert(fresh, 'R0 recovery audio destination already exists');
};

export const planV2Restore = (archive, library) => {
  requireLibrary(library);
  const rows = { ...archive.rows, meta: archive.rows.meta.map(record => record.key.startsWith(commitPrefix)
    ? { ...record, value: { ...record.value, library } } : record) };
  const idMap = new Map(archive.audio.audioMeta.map(row => [row.id, audioKey(library, row.mapKey)]));
  const audio = { audioMeta: archive.audio.audioMeta.map(row => ({ ...row, library, id: idMap.get(row.id) })),
    audioBlob: archive.audio.audioBlob.map(row => ({ ...row, id: idMap.get(row.id) })),
    batchSessions: archive.audio.batchSessions.map(row => ({ ...row, library })) };
  return { rows, audio, proof: archiveProof(rows, archive.preferences, audio) };
};

export const hydrateBookPreferences = (library, preferences) => {
  for (const { prefix, uid, raw } of preferences) {
    if (raw === null) localStorage.removeItem(preferenceKey(prefix, library, uid));
    else localStorage.setItem(preferenceKey(prefix, library, uid), raw);
  }
};

export const restoreV2 = async (archive, library, beforePreferences, { preferenceJournal } = {}) => {
  requireLibrary(library);
  assert(archive.proof === archiveProof(archive.rows, archive.preferences, archive.audio), 'Combined checkpoint proof differs');
  await verifyAudio(archive.library, archive.rows, archive.audio);
  verifyPreferences(archive.library, archive.rows, archive.preferences);
  for (const { prefix, uid } of archive.preferences) {
    assert(localStorage.getItem(preferenceKey(prefix, library, uid)) === null, 'R0 recovery preference destination already exists');
  }
  const { rows, audio, proof } = planV2Restore(archive, library);
  await seedRows(library, rows, snapshotFrom(rows));
  await restoreAudio(library, audio);
  await beforePreferences?.();
  await preferenceJournal?.install(library, archive.preferences);
  hydrateBookPreferences(library, archive.preferences);
  const recovered = await captureV2(library, { preferenceJournal });
  assert(recovered.proof === proof, 'Combined recovery readback differs');
  return recovered.proof;
};

export const prepareV1 = async (library, getLegacyAudio) => {
  const text = await readText(library);
  assert(text.version === 1, 'R0 migration requires V1 Text');
  const state = await readDisposableTextManagementDatabaseState({ dbName: library, version: 1 });
  const plan = planTextV2MigrationCopy({ snapshot: state.snapshot, metaRecords: state.metaRecords });
  // Refuse to plan from a lossy normalization of raw V1 rows.
  for (const [name, rows] of Object.entries(text.rows)) {
    const byKey = records => Object.fromEntries(records.map(row => [name === 'meta' ? row.key : row.id, row]));
    assert(exactJson(byKey(rows)) === exactJson(byKey(name === 'meta' ? state.metaRecords : state.snapshot[name])),
      `V1 ${name} records require explicit compatibility review`);
  }
  const legacy = [];
  for (const variant of state.snapshot.audioVariants) {
    const stagingId = variant.metadata?.stagingId;
    if (!stagingId) continue;
    const { metadata, blob } = await getLegacyAudio(stagingId);
    const segment = plan.snapshot.segments.find(row => row.id === variant.segmentId);
    const card = plan.snapshot.blocks.find(row => row.id === segment?.blockId);
    const document = plan.snapshot.documents.find(row => row.id === card?.documentId);
    const entry = { kind: 'split', target: { documentId: document?.id, documentUid: document?.uid, cardId: card?.id, cardUid: card?.uid,
      segmentId: segment?.id, segmentUid: segment?.uid }, fingerprint: variant.metadata.audioRenderFingerprintV1,
    descriptor: variant.metadata.audioRenderDescriptorV1 };
    assert(blob instanceof Blob && metadata?.id === stagingId && metadata.mode === 'text' && metadata.hasBlob
      && metadata.mapKey === entry.fingerprint && metadata.metadata?.audioVariantId === variant.id
      && metadata.metadata?.documentId === document?.id && metadata.metadata?.segmentId === segment?.id
      && metadata.metadata?.channel === variant.channel, 'Missing or unproven V1 staged recording');
    assert(resolveBookAudioTarget(plan.snapshot, entry).variant?.id === variant.id, 'V1 RF could not be rebound to its exact variant');
    legacy.push({ metadata, entry, blob, digest: await digest(blob) });
  }
  for (const card of state.snapshot.blocks) {
    for (const artifact of getTextStructuredFullAudioArtifacts(card)) {
      const document = plan.snapshot.documents.find(row => row.id === card.documentId);
      const stagingId = artifact.metadata?.stagingId;
      assert(stagingId, 'V1 Full recording has no scoped staging identity');
      const { metadata, blob } = await getLegacyAudio(stagingId);
      const entry = { kind: 'full', target: { documentId: document?.id, documentUid: document?.uid, cardId: card.id, cardUid: card.uid },
        fingerprint: artifact.id, descriptor: artifact.descriptor };
      assert(blob instanceof Blob && metadata?.id === stagingId && metadata.mode === 'text' && metadata.hasBlob
        && metadata.mapKey === entry.fingerprint && metadata.metadata?.blockId === card.id
        && metadata.metadata?.documentId === document?.id && metadata.metadata?.channel === artifact.descriptor.channel,
      'Missing or unproven V1 Full staged recording');
      resolveBookAudioTarget(plan.snapshot, entry);
      legacy.push({ metadata, entry, blob, digest: await digest(blob) });
    }
  }
  return { v1: text.rows, sourceProof: proofOf(text.rows), plan, legacy };
};

export const checkLegacy = async (legacy, getLegacyAudio) => {
  for (const saved of legacy) {
    const { metadata, blob } = await getLegacyAudio(saved.metadata.id);
    assert(exactJson(metadata) === exactJson(saved.metadata) && blob instanceof Blob && await digest(blob) === saved.digest,
      'V1 staging changed after the checkpoint');
  }
};

export const readSealedV1 = async (scope, prepared) => {
  const text = await readText(scope + '_v1');
  if (!text.sealed) await sealV1(scope, prepared.sourceProof);
  const sealed = text.sealed ? text : await readText(scope + '_v1');
  assert(sealed.sealed && proofOf(sealed.rows) === prepared.sourceProof, 'Sealed V1 source changed');
};

export const writeLedger = async (db, row) => {
  const tx = db.transaction('checkpoint', 'readwrite');
  const done = transactionDone(tx);
  tx.objectStore('checkpoint').put(row, 'current');
  await done;
};
