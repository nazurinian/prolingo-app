import { TEXT_LIBRARY_DB_NAME } from '../../constants/textDatabaseConstants.js';
import { resolveBookAudioTarget } from '../../domain/text/bookQaAudioDomain.js';
import { bookCheckpointProof, exactRecoveryJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';
import { getTextStructuredFullAudioArtifacts } from '../../domain/text/textStructuredSplitFullDomain.js';
import { planTextV2MigrationCopy } from '../../domain/text/textV2MigrationCopyDomain.js';
import { connectProductionBook } from '../bookQaSessionService.js';
import { BOOK_PREFERENCES_DB, BOOK_ROUTE_DB, BOOK_WRITER_LOCK, newProductionBookLibrary } from './bookProductionNames.js';
import { createBookRecoveryRouteJournal } from './bookRecoveryRouteJournal.js';
import { createBookRecoveryPreferences } from './bookRecoveryPreferences.js';
import { createBookProductionPreferences } from './bookProductionPreferences.js';
import { decodeBookRecoveryArchive, encodeBookRecoveryArchive } from './bookRecoveryArchive.js';
import { captureLegacyBookSource, digestLegacyBookAudio, fenceLegacyBookSource } from './bookLegacySource.js';
import { createProductionBookStore, validateArchivedLegacyBookRows } from './textDataManagementPersistenceService.js';

const assert = (condition, message) => { if (!condition) throw Error(message); };
const proofOf = ({ rows, preferences, audio }) => bookCheckpointProof(rows, preferences, audio);
const makePlan = ({ rows }) => {
  const state = validateArchivedLegacyBookRows(rows);
  for (const [name, records] of Object.entries(rows)) {
    if (name === 'digests') continue;
    const exactRows = name === 'meta' ? state.metaRecords : state.snapshot[name];
    const keyed = items => Object.fromEntries(items.map(row => [name === 'meta' ? row.key : row.id, row]));
    assert(exactRecoveryJson(keyed(records)) === exactRecoveryJson(keyed(exactRows)), `Legacy ${name} requires compatibility review`);
  }
  return planTextV2MigrationCopy(state);
};

const recordingsFor = (checkpoint, snapshot) => {
  const { audioMeta, audioBlob } = checkpoint.audio;
  const assets = new Map(audioMeta.map(row => [row.id, row]));
  const blobs = new Map(audioBlob.map(row => [row.id, row.blob]));
  const digests = new Map(checkpoint.rows.digests);
  const cards = new Map(snapshot.blocks.map(row => [row.id, row]));
  const segments = new Map(snapshot.segments.map(row => [row.id, row]));
  const documents = new Map(snapshot.documents.map(row => [row.id, row]));
  const available = [], unresolved = [];
  const bind = (entry, stagingId, matches, targetId) => {
    const row = assets.get(stagingId);
    const blob = blobs.get(stagingId);
    if (!entry.descriptor || row?.mode !== 'text' || row.mapKey !== entry.fingerprint
        || !row.hasBlob || !blob || !digests.has(stagingId) || !matches(row.metadata)) {
      unresolved.push(targetId);
      return;
    }
    resolveBookAudioTarget(snapshot, entry);
    available.push({ entry, blob, digest: digests.get(stagingId) });
  };
  const targetOf = card => ({ documentId: card.documentId, documentUid: documents.get(card.documentId)?.uid,
    cardId: card.id, cardUid: card.uid });
  for (const variant of snapshot.audioVariants) {
    const metadata = variant.metadata ?? {};
    if (!metadata.stagingId && !metadata.audioRenderFingerprintV1 && !variant.filename) continue;
    const segment = segments.get(variant.segmentId);
    const card = cards.get(segment.blockId);
    if (documents.get(card.documentId)?.editorModel !== 'structured-v1') continue;
    const entry = { kind: 'split', target: { ...targetOf(card), segmentId: segment.id, segmentUid: segment.uid },
      descriptor: metadata.audioRenderDescriptorV1, fingerprint: metadata.audioRenderFingerprintV1 };
    bind(entry, metadata.stagingId, row => row?.audioVariantId === variant.id && row.documentId === card.documentId
      && row.segmentId === segment.id && row.channel === variant.channel
      && resolveBookAudioTarget(snapshot, entry).variant?.id === variant.id, variant.id);
  }
  for (const card of snapshot.blocks) {
    for (const artifact of getTextStructuredFullAudioArtifacts(card)) {
      if (documents.get(card.documentId)?.editorModel !== 'structured-v1') continue;
      bind({ kind: 'full', target: targetOf(card), descriptor: artifact.descriptor, fingerprint: artifact.id },
        artifact.metadata?.stagingId, row => row?.blockId === card.id && row.documentId === card.documentId
          && row.channel === artifact.descriptor.channel, artifact.id);
    }
  }
  return { available, unresolved };
};

/** Read-only preparation for the separate activation operator. The file is retained externally. */
export const prepareLegacyBookCutover = async () => {
  const { rows, preferences, audio } = await captureLegacyBookSource();
  const checkpoint = { library: TEXT_LIBRARY_DB_NAME, rows, preferences, audio };
  const plan = makePlan(checkpoint);
  const { available, unresolved } = recordingsFor(checkpoint, plan.snapshot);
  const proof = proofOf(checkpoint);
  const archive = await encodeBookRecoveryArchive({ ...checkpoint, proof }, { physicalVersion: 1 });
  return { archive, proof, recordings: available.length, unresolved };
};

/** Activation requires the preflight proof and the separately retained archive. No startup code calls this. */
export const completeLegacyBookCutover = async ({ archive, approvedProof }) => {
  const source = await decodeBookRecoveryArchive(archive, { physicalVersion: 1 });
  assert(source.library === TEXT_LIBRARY_DB_NAME && source.proof === approvedProof
    && exactRecoveryJson(await digestLegacyBookAudio(source.audio.audioBlob)) === exactRecoveryJson(source.rows.digests),
  'The approved legacy checkpoint and recording digests are required');
  const verifySource = async () => {
    const latest = await captureLegacyBookSource();
    assert(proofOf(latest) === approvedProof, 'Legacy storage changed. Review and save a new archive before continuing.');
    return latest;
  };
  const journal = createBookRecoveryRouteJournal(BOOK_ROUTE_DB);
  const preferences = createBookRecoveryPreferences(BOOK_PREFERENCES_DB);
  return navigator.locks.request(BOOK_WRITER_LOCK, async () => {
    const state = await journal.readOptional();
    if (state?.active?.operationId === approvedProof && !state.pending) return state.active;
    assert(!state?.active && (!state?.pending || ['initial-library', 'legacy-cutover'].includes(state.pending.kind)),
      'An existing Book route must be preserved');
    await verifySource();
    const plan = state?.pending?.id === approvedProof ? state.pending.plan : makePlan(source);
    const { available, unresolved } = recordingsFor(source, plan.snapshot);
    assert(!unresolved.length, `Unresolved legacy recordings require review (${unresolved.join(', ')})`);
    const library = newProductionBookLibrary();
    const pending = { kind: 'legacy-cutover', id: approvedProof, candidate: library, plan };
    const revision = (state?.revision ?? 0) + 1;
    await journal.commit(revision - 1, { active: null, pending });
    await fenceLegacyBookSource(source, verifySource);
    const store = createProductionBookStore(library);
    await store.initialize(plan);
    const initial = await store.loadState();
    assert(initial.snapshotFingerprint === plan.snapshotFingerprint, 'Migration candidate differs from its plan');
    await preferences.install(library, []);
    const storage = createBookProductionPreferences(library, preferences);
    let connection;
    try {
      await storage.reload();
      // The pending route is inaccessible from the app. This candidate owns
      // the same exclusive lock that activation uses through publication.
      connection = connectProductionBook(store.connect(run => run()), initial, storage);
      for (const { entry, blob, digest } of available) {
        await connection.audio.submit([{ ...entry, blob }]);
        const ready = await connection.audio.readRuntime(entry, { withUrl: false });
        assert(ready.status === 'ready' && ready.binary.digest === digest, 'Migrated recording failed Book runtime verification');
      }
      await verifySource();
      const active = { library, generation: 1, operationId: approvedProof };
      await journal.commit(revision, { active, pending: null });
      return active;
    } finally {
      connection?.session.dispose();
      storage.dispose();
    }
  });
};
