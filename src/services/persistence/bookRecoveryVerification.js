import { bookAudioCommitKey, BOOK_AUDIO_BINARY, readBookAudioReferences, readBookHeadingReferences, isBookAudioOperationId } from '../../domain/text/bookQaAudioDomain.js';
import { getTextStructuredFullAudioArtifacts } from '../../domain/text/textStructuredSplitFullDomain.js';
import { bookCheckpointProof, exactRecoveryJson as exactJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';
import { digestBookAudioBytes } from '../audio/bookQaAudioBytes.js';
import { deriveBookQaAudioStagingName } from './bookQaAudioStagingService.js';
import { createBookQaPackagePlaybackPreferences } from './bookQaPackagePlaybackPreferences.js';
import { BOOK_PLAYBACK_PREFERENCE_PREFIXES as preferenceVersions } from './bookProductionPreferences.js';

export const preferenceKey = (prefix, library, uid) => prefix + JSON.stringify([library, uid]);
const digest = async blob => digestBookAudioBytes(await blob.arrayBuffer());
const assert = (condition, message) => { if (!condition) throw Error(message); };

export const verifyPreferences = (library, rows, preferences) => {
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

export const listBookRecordingBindings = rows => [
  ...rows.audioVariants.flatMap(record => Object.entries(readBookAudioReferences(record))),
  ...[...rows.documents, ...rows.blocks].flatMap(record => ['text', 'meaning'].flatMap(channel => Object.entries(readBookHeadingReferences(record, channel)))),
  ...rows.blocks.flatMap(record => getTextStructuredFullAudioArtifacts(record).map(item => [item.id, {
    binary: item.metadata?.[BOOK_AUDIO_BINARY], descriptor: item.descriptor
  }]))
].filter(([, ref]) => ref.binary);

const audioKey = (library, rf) => deriveBookQaAudioStagingName(library).split('__').at(-1) + '|' + rf;
const commitPrefix = bookAudioCommitKey('');
export const verifyAudio = async (library, rows, audio) => {
  const blobs = new Map(audio.audioBlob.map(row => [row.id, row.blob]));
  const assets = new Map(audio.audioMeta.map(row => [row.mapKey, row]));
  const markers = new Map(rows.meta.filter(row => row.key.startsWith(commitPrefix)).map(row => [row.key, row.value]));
  const jobs = new Map(audio.batchSessions.map(row => [row.id, row]));
  assert(blobs.size === audio.audioBlob.length && jobs.size === audio.batchSessions.length, 'Duplicate Book audio keys');
  for (const job of jobs.values()) {
    assert(job.library === library && job.mode === 'book-qa' && ['committed', 'precommit-failed'].includes(job.status)
      && isBookAudioOperationId(job.id) && isBookAudioOperationId(job.connectionId) && Array.isArray(job.entries),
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
  const committedEntries = new Set();
  for (const job of jobs.values()) {
    if (job.status !== 'committed') continue;
    for (const entry of job.entries) {
      if (entry.binary) committedEntries.add(exactJson([entry.fingerprint, entry.binary]));
    }
  }
  const manifest = listBookRecordingBindings(rows);
  for (const [fingerprint, ref] of manifest) {
    const asset = assets.get(fingerprint);
    assert(asset && exactJson(asset.binary) === exactJson(ref.binary), 'Committed Book binding has no matching bytes');
    if (asset.batchSessionId != null) {
      // A later committed job may reuse the same asset, as in the normal runtime read.
      assert(committedEntries.has(exactJson([fingerprint, ref.binary])), 'Committed Book binding has no matching receipt');
    }
    for (const input of ref.descriptor?.composition ?? []) {
      assert(assets.has(input.renderFingerprint), 'Full recording lost a composition input');
    }
  }
  return manifest.length;
};

export const rekeyBookCheckpoint = (archive, library) => {
  const rows = { ...archive.rows, meta: archive.rows.meta.map(record => record.key.startsWith(commitPrefix)
    ? { ...record, value: { ...record.value, library } } : record) };
  const idMap = new Map(archive.audio.audioMeta.map(row => [row.id, audioKey(library, row.mapKey)]));
  const audio = { audioMeta: archive.audio.audioMeta.map(row => ({ ...row, library, id: idMap.get(row.id) })),
    audioBlob: archive.audio.audioBlob.map(row => ({ ...row, id: idMap.get(row.id) })),
    batchSessions: archive.audio.batchSessions.map(row => ({ ...row, library })) };
  return { rows, audio, proof: bookCheckpointProof(rows, archive.preferences, audio) };
};
