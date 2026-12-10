import { sha256Hex, canonicalJsonStringify } from '../../domain/text/textCanonicalFingerprintDomain.js';
import { bookAudioError } from '../../domain/text/bookQaAudioDomain.js';
import { assertDisposableQaDatabaseName } from './textContentUnitPersistenceService.js';
import { initializeAudioStagingV1Stores } from './audioStagingIndexedDbService.js';
import { digestBookAudioBytes } from '../audio/bookQaAudioBytes.js';
import { isProductionBookLibrary } from './bookProductionNames.js';

const PREFIX = 'prolingo_book_qa_audio_staging_v1__';
const BOOK_AUDIO_DB_VERSION = 1;
const META = 'audioMeta', BYTES = 'audioBlob', JOBS = 'batchSessions';
export const deriveBookQaAudioStagingName = library => {
  if (!isProductionBookLibrary(library) && (typeof library !== 'string' || library !== assertDisposableQaDatabaseName(library))) {
    throw bookAudioError('INVALID_DATABASE_NAME', 'Staging requires the exact validated Book QA library name');
  }
  return PREFIX + sha256Hex(library);
};

const requestResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export const createBookQaAudioStaging = (library, assertConnected) => {
  const name = deriveBookQaAudioStagingName(library);
  const prefix = name.slice(PREFIX.length);
  const assetId = fingerprint => prefix + '|' + fingerprint;
  const open = async mode => {
    assertConnected();
    const readonly = mode === 'readonly';
    const request = readonly ? indexedDB.open(name) : indexedDB.open(name, BOOK_AUDIO_DB_VERSION);
    let missing = false;
    request.onupgradeneeded = () => {
      if (readonly) {
        missing = true;
        request.transaction.abort();
      } else initializeAudioStagingV1Stores(request.result);
    };
    try { return await requestResult(request); }
    catch (error) {
      if (missing) return null;
      throw error;
    }
  };
  const transact = async (stores, mode, action) => {
    const db = await open(mode);
    if (!db) return null;
    try {
      assertConnected();
      const tx = db.transaction(stores, mode, isProductionBookLibrary(library) && mode === 'readwrite' ? { durability: 'strict' } : undefined);
      const done = new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || bookAudioError('AUDIO_STAGE_ABORT', 'Staging transaction was aborted'));
      });
      // Attach before any request can abort the transaction.
      done.catch(() => {});
      try {
        const result = await action(tx);
        await done;
        return result;
      } catch (error) {
        try { tx.abort(); } catch { /* transaction already settled */ }
        await done.catch(() => {});
        throw error;
      }
    } finally { db.close(); }
  };
  const rowFor = job => ({ ...job, mode: 'book-qa', library });
  return {
    name,
    async stage(job, assets) {
      return transact([META, BYTES, JOBS], 'readwrite', async tx => {
        const stored = [], reused = [];
        const meta = tx.objectStore(META), bytes = tx.objectStore(BYTES), jobs = tx.objectStore(JOBS);
        if (await requestResult(jobs.get(job.id))) throw bookAudioError('AUDIO_OPERATION_EXISTS', 'This audio operation already exists');
        for (const { fingerprint, binary, blob, recovery } of assets) {
          assertConnected();
          const id = assetId(fingerprint);
          const previous = await requestResult(meta.get(id));
          if (recovery) {
            const origin = await requestResult(jobs.get(recovery.job.id));
            if (!previous || canonicalJsonStringify(previous) !== canonicalJsonStringify(recovery.metadata)
              || canonicalJsonStringify(origin) !== canonicalJsonStringify(recovery.job)) {
              throw bookAudioError('AUDIO_STAGED_BYTES_UNAVAILABLE', 'Provisional audio ownership changed before recovery');
            }
          } else if (previous) {
            if (previous.library !== library || canonicalJsonStringify(previous.binary) !== canonicalJsonStringify(binary)) {
              throw bookAudioError('AUDIO_BYTE_CONFLICT', 'This render identity already owns different bytes');
            }
            // Validate the durable stored bytes after completion before committing Text.
            reused.push(fingerprint);
            continue;
          }
          const wrapped = new Blob([blob], { type: binary.format === 'mp3' ? 'audio/mpeg' : 'audio/wav' });
          const metadata = { id, mode: 'book-qa', library, mapKey: fingerprint, binary, size: binary.bytes, hasBlob: true,
            batchSessionId: job.id, mimeType: wrapped.type };
          if (recovery) {
            meta.put(metadata);
            bytes.put({ id, blob: wrapped });
          } else {
            meta.add(metadata);
            bytes.add({ id, blob: wrapped });
          }
          stored.push(fingerprint);
        }
        jobs.add(rowFor(job));
        return { stored, reused };
      });
    },
    listJobs: async () => (await transact([JOBS], 'readonly', tx => requestResult(tx.objectStore(JOBS).getAll()))) ?? [],
    saveJob: job => transact([JOBS], 'readwrite', tx => requestResult(tx.objectStore(JOBS).put(rowFor(job)))),
    async restoreExactBytes(fingerprint, binary, blob) {
      const id = assetId(fingerprint);
      const mimeType = binary.format === 'mp3' ? 'audio/mpeg' : 'audio/wav';
      await transact([META, BYTES], 'readwrite', async tx => {
        const meta = tx.objectStore(META);
        const previous = await requestResult(meta.get(id));
        assertConnected();
        if (previous && (previous.library !== library || previous.mapKey !== fingerprint ||
          canonicalJsonStringify(previous.binary) !== canonicalJsonStringify(binary))) {
          throw bookAudioError('AUDIO_BYTE_CONFLICT', 'Stored asset ownership or proof differs from the committed binding');
        }
        if (!previous) meta.add({ id, mode: 'book-qa', library, mapKey: fingerprint, binary, size: binary.bytes, hasBlob: true, mimeType });
        tx.objectStore(BYTES).put({ id, blob: new Blob([blob], { type: mimeType }) });
      });
    },
    async read(fingerprint, expected = null, { withOwnership = false, verifyCommit = null } = {}) {
      const id = assetId(fingerprint);
      const { meta, bytes, reconciledProof } = (await transact(verifyCommit ? [META, BYTES, JOBS] : [META, BYTES], 'readonly', async tx => {
        const [meta, bytes] = await Promise.all([
          requestResult(tx.objectStore(META).get(id)),
          requestResult(tx.objectStore(BYTES).get(id))
        ]);
        // Exact-byte restorations can have no origin job. Their durable Text
        // binding is the proof. Reused assets can have a newer committing job.
        let reconciledProof = true;
        if (verifyCommit && bytes && meta?.batchSessionId != null) {
          const jobs = tx.objectStore(JOBS);
          const originalJob = await requestResult(jobs.get(meta.batchSessionId));
          reconciledProof = verifyCommit(originalJob)
            || (await requestResult(jobs.getAll())).some(verifyCommit);
        }
        return { meta, bytes, reconciledProof };
      })) ?? {};
      const unavailable = status => ({ status, binary: meta?.binary, ...(withOwnership ? { metadata: meta } : {}) });
      if (!bytes && (!meta || (meta.library === library && meta.mapKey === fingerprint))) return unavailable('metadata-only');
      const binary = expected || meta?.binary;
      const blob = bytes?.blob;
      if (!binary || meta?.library !== library || meta.mapKey !== fingerprint || !(blob instanceof Blob) || blob.size !== binary.bytes
        || canonicalJsonStringify(meta.binary) !== canonicalJsonStringify(binary)
        || await digestBookAudioBytes(await blob.arrayBuffer()) !== binary.digest) return unavailable('corrupt');
      if (reconciledProof === false) return unavailable('reconciliation-required');
      return { status: 'ready', id, blob, binary };
    }
  };
};
