import { buildStoredZipBlob, storedZipEntryBytes, STORED_ZIP_END_BYTES } from '../audio/browserZipService.js';
import { openPortableAudioZip, PORTABLE_ZIP_LIMITS } from '../audio/textStructuredAudioZipArchiveService.js';
import { bookCheckpointProof, exactRecoveryJson } from '../../domain/text/bookRecoveryIntegrityDomain.js';

const manifestPath = 'prolingo-book-recovery.json';
const format = 'prolingo-book-recovery';
const bytePath = index => `audio/${index}.bin`;

/** Packages a verified checkpoint. Call the storage verifier again before accepting a restore. */
export const encodeBookRecoveryArchive = async (checkpoint, { signal, physicalVersion = 2 } = {}) => {
  const { audio, ...records } = checkpoint;
  if (checkpoint.proof !== bookCheckpointProof(records.rows, records.preferences, audio)) throw Error('Book checkpoint integrity changed');
  const bytes = audio.audioBlob.map(({ blob }, index) => ({ filename: bytePath(index), blob }));
  const manifest = new Blob([exactRecoveryJson({ format, version: 1, physicalVersion, checkpoint: {
    ...records, audio: { ...audio, audioBlob: audio.audioBlob.map(({ id, blob }, index) => ({ id, type: blob.type, path: bytePath(index) })) }
  } })], { type: 'application/json' });
  const entries = [{ filename: manifestPath, blob: manifest }, ...bytes];
  const size = entries.reduce((total, entry) => total + storedZipEntryBytes(entry.filename, entry.blob.size), STORED_ZIP_END_BYTES);
  if (manifest.size > PORTABLE_ZIP_LIMITS.manifest || entries.length > PORTABLE_ZIP_LIMITS.entries || size > PORTABLE_ZIP_LIMITS.bytes
    || bytes.some(({ blob }) => blob.size > PORTABLE_ZIP_LIMITS.entry)) throw Error('Book checkpoint exceeds the single-file recovery limits');
  return buildStoredZipBlob(entries, { relativePaths: true, signal });
};

export const decodeBookRecoveryArchive = async (file, { signal, physicalVersion = 2 } = {}) => {
  const zip = await openPortableAudioZip(file, { signal });
  const entries = new Map(zip.entries.map(entry => [entry.filename, entry]));
  const manifest = entries.get(manifestPath);
  if (!manifest) throw Error('Book recovery manifest is missing');
  const candidate = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await (await zip.read(manifest, PORTABLE_ZIP_LIMITS.manifest)).arrayBuffer()));
  const { checkpoint } = candidate;
  const declared = checkpoint?.audio?.audioBlob;
  if (candidate.format !== format || candidate.version !== 1 || candidate.physicalVersion !== physicalVersion || !Array.isArray(declared)
    || declared.length + 1 !== entries.size || entries.size !== zip.entries.length) throw Error('Unsupported Book recovery archive');
  const audioBlob = [];
  for (const [index, { id, type, path }] of declared.entries()) {
    if (typeof id !== 'string' || !['audio/mpeg', 'audio/wav'].includes(type) || path !== bytePath(index) || !entries.has(path)) {
      throw Error('Invalid Book recovery byte entry');
    }
    audioBlob.push({ id, blob: new Blob([await zip.read(entries.get(path))], { type }) });
  }
  const audio = { ...checkpoint.audio, audioBlob };
  if (checkpoint.proof !== bookCheckpointProof(checkpoint.rows, checkpoint.preferences, audio)) throw Error('Book recovery manifest integrity changed');
  return { ...checkpoint, audio };
};
