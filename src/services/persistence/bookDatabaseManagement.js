import { inspectBookStorage } from './storageInspection.js';
import { openBookChannel, bookWindowId } from './bookChannel.js';
import { decodeBookRecoveryArchive, encodeBookRecoveryArchive } from './bookRecoveryArchive.js';
import { BOOK_ROUTE_CHANNEL, newProductionBookLibrary } from './bookProductionNames.js';
import { bookArchiveFromCheckpoint, inspectBookCheckpoint, planBookCheckpointRestore, readBookLibraryInformation, stageBookCheckpoint } from './bookRecoveryStorage.js';

const filename = () => 'ProLingo-Book-Backup-' + new Date().toISOString().replace(/[:.]/gu, '-') + '.zip';

export const createBookDatabaseManagement = ({ route, authority, capture, preferences }) => {
  let measurement;
  const reviewed = new WeakMap();
  const previousReviews = new WeakMap();
  const decode = async file => {
    const archive = await decodeBookRecoveryArchive(file);
    const summary = await inspectBookCheckpoint(archive);
    return { archive, summary };
  };
  const requireSafety = file => decode(file).then(({ archive }) => {
    if (archive.preferencesIncluded !== true) throw Error('Choose a full backup of the current Book library with playback preferences included.');
    return archive;
  });
  const verifySafety = (safety, current) => {
    if (safety.library !== current.library || safety.proof !== bookArchiveFromCheckpoint(current).proof) {
      throw Error('Book data or playback preferences changed. Save and verify a new backup of the current library.');
    }
    return current.proof;
  };
  const notify = active => {
    const channel = openBookChannel(BOOK_ROUTE_CHANNEL);
    try { channel.postMessage({ sender: bookWindowId, generation: active.generation }); }
    finally { channel.close(); }
    return active;
  };

  return {
    async readInformation(signal) {
      signal?.throwIfAborted();
      // One connection owns one route. Effect cleanup detaches a subscriber,
      // never cancels a sibling's measurement or leaves a cached stale result.
      measurement ??= Promise.all([
        inspectBookStorage(route, readBookLibraryInformation),
        navigator.storage?.estimate?.().catch(() => null) ?? null
      ]).finally(() => { measurement = null; });
      const [counts, storage] = await measurement;
      signal?.throwIfAborted();
      return { ...counts, storage };
    },
    exportBackup: ({ includePreferences = true } = {}) => authority.checkpoint(route, async state => {
      const archive = bookArchiveFromCheckpoint(await capture(state.active.library), { includePreferences });
      const summary = await inspectBookCheckpoint(archive);
      return { file: await encodeBookRecoveryArchive(archive), filename: filename(), summary };
    }),
    async inspectRestore(file) {
      const { archive, summary } = await decode(file);
      const review = Object.freeze({ filename: file.name, bytes: file.size, ...summary });
      reviewed.set(review, archive);
      return review;
    },
    async inspectPrevious() {
      return authority.checkpoint(route, async state => {
        if (!state.previous) return null;
        const previous = await capture(state.previous.library);
        const summary = await inspectBookCheckpoint(bookArchiveFromCheckpoint(previous));
        const review = Object.freeze(summary);
        previousReviews.set(review, previous.proof);
        return review;
      });
    },
    async verifySafetyFile(file) {
      const safety = await requireSafety(file);
      return authority.checkpoint(route, async state => {
        verifySafety(safety, await capture(state.active.library));
        return true;
      });
    },
    async restore(review, safetyFile) {
      const archive = reviewed.get(review);
      if (!archive) throw Error('Review the Book backup before restoring it.');
      const safety = await requireSafety(safetyFile);
      const estimate = await navigator.storage.estimate();
      // Keep room for the candidate, indexes and IndexedDB journal alongside the active library.
      if (!Number.isFinite(estimate.quota) || !Number.isFinite(estimate.usage)
        || estimate.quota - estimate.usage < review.bytes * 2 + 1024 * 1024) {
        throw Error('There is not enough verified storage space to stage this Book backup.');
      }
      const candidate = newProductionBookLibrary();
      const plan = planBookCheckpointRestore(archive, candidate);
      const active = await authority.replace({ route, candidate,
        prepare(current, state) {
          verifySafety(safety, current);
          const hasLegacy = current.rows.documents.some(row => row.editorModel === 'legacy-line-v1');
          return { candidateProof: plan.proof, retainedLegacyLibrary: state.retainedLegacyLibrary ?? (hasLegacy ? current.library : null) };
        },
        stage: () => stageBookCheckpoint(archive, candidate, preferences, plan) });
      return notify(active);
    },
    async rollback(review, safetyFile) {
      const previousProof = previousReviews.get(review);
      if (!previousProof) throw Error('Review the previous Book library before switching back.');
      const safety = await requireSafety(safetyFile);
      return notify(await authority.rollback({ route, previousProof, prepare: current => verifySafety(safety, current) }));
    }
  };
};
