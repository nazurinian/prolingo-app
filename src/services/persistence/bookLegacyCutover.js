import { TEXT_LIBRARY_DB_NAME, TEXT_LIBRARY_META_KEYS } from '../../constants/textDatabaseConstants.js';
import { resolveBookAudioTarget } from '../../domain/text/bookQaAudioDomain.js';
import { bookCheckpointProof, exactRecoveryJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';
import { getTextStructuredFullAudioArtifacts } from '../../domain/text/textStructuredSplitFullDomain.js';
import { planTextV2MigrationCopy } from '../../domain/text/textV2MigrationCopyDomain.js';
import { normalizeTextIdentityState } from '../../domain/text/textIdentityDomain.js';
import { createLegacyTextMigrationPlan } from '../../domain/text/textLibraryDomain.js';
import { TEXT_IDENTITY_STORAGE_KEY } from './textIdentityPersistenceService.js';
import { connectProductionBook } from '../bookQaSessionService.js';
import { validateBookAudioBytes } from '../audio/bookQaAudioBytes.js';
import { BOOK_PREFERENCES_DB, BOOK_ROUTE_DB, BOOK_WRITER_LOCK, newProductionBookLibrary } from './bookProductionNames.js';
import { createBookRecoveryRouteJournal } from './bookRecoveryRouteJournal.js';
import { createBookRecoveryPreferences } from './bookRecoveryPreferences.js';
import { createBookProductionPreferences } from './bookProductionPreferences.js';
import { decodeBookRecoveryArchive, encodeBookRecoveryArchive } from './bookRecoveryArchive.js';
import { captureLegacyBookSource, digestLegacyBookAudio, fenceLegacyBookSource } from './bookLegacySource.js';
import { matchesLegacyPortableOwner, readLegacyPortableEvidence } from './bookLegacyPortableEvidence.js';
import { createProductionBookStore, validateArchivedLegacyBookRows } from './textDataManagementPersistenceService.js';

const assert = (condition, message) => { if (!condition) throw Error(message); };
const proofOf = ({ rows, preferences, audio }) => bookCheckpointProof(rows, preferences, audio);
const makePlan = ({ rows, preferences }) => {
  if (rows.legacyOnly) {
    const raw = preferences.find(([key]) => key === TEXT_IDENTITY_STORAGE_KEY)?.[1];
    const original = JSON.parse(raw);
    const normalized = normalizeTextIdentityState(original, '');
    assert(original && original.schemaVersion === 1 && exactRecoveryJson(original) === exactRecoveryJson(normalized),
      'Legacy identity requires compatibility review before preserving its line IDs');
    const now = Date.now();
    const { migration, ...snapshot } = createLegacyTextMigrationPlan(original, now);
    const metaRecords = Object.entries({
      [TEXT_LIBRARY_META_KEYS.SCHEMA_VERSION]: 1,
      [TEXT_LIBRARY_META_KEYS.INITIALIZED]: true,
      [TEXT_LIBRARY_META_KEYS.ACTIVE_DOCUMENT_ID]: snapshot.activeDocumentId,
      [TEXT_LIBRARY_META_KEYS.ID_COUNTERS]: snapshot.counters,
      [TEXT_LIBRARY_META_KEYS.LEGACY_MIGRATION]: migration
    }).map(([key, value]) => ({ key, value, updatedAt: now }));
    return planTextV2MigrationCopy({ snapshot: { ...snapshot, initialized: true }, metaRecords, now });
  }
  const state = validateArchivedLegacyBookRows(rows);
  for (const [name, records] of Object.entries(rows)) {
    if (name === 'digests' || name === 'portable') continue;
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
  const portableByFingerprint = new Map((checkpoint.rows.portable ?? []).map(row => [row.identity, row]));
  const available = [], unresolved = [];
  const bind = (entry, stagingId, matches, targetId, variantId) => {
    const row = assets.get(stagingId);
    const blob = blobs.get(stagingId);
    let owner;
    try { if (entry.descriptor) owner = resolveBookAudioTarget(snapshot, entry); }
    catch (error) { if (!error.code) throw error; }
    if (owner && (variantId == null || owner.variant?.id === variantId)) {
      if (row?.mode === 'text' && row.mapKey === entry.fingerprint && row.hasBlob && blob
        && digests.has(stagingId) && matches(row.metadata)) {
        available.push({ entry, blob, digest: digests.get(stagingId) });
        return;
      }
      const portable = portableByFingerprint.get(entry.fingerprint);
      const recovered = portable && blobs.get(portable.id);
      if (recovered && matchesLegacyPortableOwner(portable, entry, checkpoint.rows, variantId)) {
        available.push({ entry, blob: recovered, digest: portable.digest, portable: true });
        return;
      }
    }
    unresolved.push(targetId);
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
      && row.segmentId === segment.id && row.channel === variant.channel, variant.id, variant.id);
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

const withoutPortableEvidence = checkpoint => {
  const { portable, ...rows } = checkpoint.rows;
  if (!portable) return checkpoint;
  const evidenceIds = new Set(portable.map(row => row.id));
  assert(evidenceIds.size === portable.length && portable.every(row => row.id === 'portable:' + row.identity),
    'Invalid supplemental V1 recording identities');
  return { ...checkpoint, rows, audio: { ...checkpoint.audio, audioBlob: checkpoint.audio.audioBlob.filter(row => !evidenceIds.has(row.id)) } };
};

const verifyRecordings = async available => {
  for (const { entry, blob, digest } of available) {
    const codec = entry.descriptor.engine === 'derived' ? 'wav' : 'mp3';
    assert((await validateBookAudioBytes(blob, codec)).digest === digest, 'Legacy recording byte proof failed preflight');
  }
};

/** Read-only preparation for the separate activation operator. The file is retained externally. */
export const prepareLegacyBookCutover = async ({ portableFiles = [] } = {}) => {
  const { rows, preferences, audio } = await captureLegacyBookSource();
  if (portableFiles.length) {
    const portable = await readLegacyPortableEvidence(portableFiles);
    rows.portable = portable.map(({ record }) => record);
    audio.audioBlob.push(...portable.map(({ record, blob }) => ({ id: record.id, blob })));
  }
  const checkpoint = { library: TEXT_LIBRARY_DB_NAME, rows, preferences, audio };
  const plan = makePlan(checkpoint);
  const { available, unresolved } = recordingsFor(checkpoint, plan.snapshot);
  await verifyRecordings(available);
  const proof = proofOf(checkpoint);
  const archive = await encodeBookRecoveryArchive({ ...checkpoint, proof }, { physicalVersion: 1 });
  return { archive, proof, recordings: available.length, portableRecovered: available.filter(row => row.portable).length, unresolved };
};

/** Activation requires the preflight proof and the separately retained archive. No startup code calls this. */
export const completeLegacyBookCutover = async ({ archive, approvedProof }) => {
  const source = await decodeBookRecoveryArchive(archive, { physicalVersion: 1 });
  const native = withoutPortableEvidence(source);
  assert(source.library === TEXT_LIBRARY_DB_NAME && source.proof === approvedProof
    && exactRecoveryJson(await digestLegacyBookAudio(native.audio.audioBlob)) === exactRecoveryJson(native.rows.digests),
  'The approved legacy checkpoint and recording digests are required');
  const nativeProof = proofOf(native);
  const verifySource = async () => {
    const latest = await captureLegacyBookSource();
    assert(proofOf(latest) === nativeProof, 'Legacy storage changed. Review and save a new archive before continuing.');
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
    await verifyRecordings(available);
    const library = newProductionBookLibrary();
    const pending = { kind: 'legacy-cutover', id: approvedProof, candidate: library, plan };
    const revision = (state?.revision ?? 0) + 1;
    await journal.commit(revision - 1, { active: null, pending });
    await fenceLegacyBookSource(native, verifySource);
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
