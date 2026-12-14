import { verifyBookCompletion } from './persistence/bookReadAuthority.js';
import { createRecordingUrls } from './audio/bookRecordingUrls.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { BOOK_AUDIO_MAX_BYTES, BOOK_AUDIO_MAX_ITEMS, assertBookAudioCompatibleBytes, assertBookAudioProvisionalUnbound, assertBookAudioReferenceCapacity, bookAudioCommitKey, bookAudioError,
  isBookAudioOperationId, readBookAudioBinding, readBookSplitCoverageBinding, resolveBookAudioTarget } from '../domain/text/bookQaAudioDomain.js';
import { validateBookAudioBytes } from './audio/bookQaAudioBytes.js';
import { createBookQaAudioStaging } from './persistence/bookQaAudioStagingService.js';
import { createDisposableBookAudioCommitter } from './persistence/textDataManagementPersistenceService.js';
import { executeTextStructuredAudioGenerationRequest } from './audio/textStructuredAudioGenerationService.js';
import { buildDerivedTextConversationFullAudioWav } from './audio/textStructuredFullAudioExportService.js';
import { exportBookPackagePortable, exportBookPortableAudio, importBookPortableAudio, scanBookPackagePortable } from './audio/bookPortableAudioService.js';
import { exportBookNormalAudio } from './audio/bookNormalAudioService.js';
import { readBoundBookAudioBytes } from './audio/bookQaBodyAudioService.js';
import { createBookAudioCoverageVerifier, verifyBookAudioCoverage, verifyBookRecordedProfileCatalog } from './audio/bookQaAudioCoverageService.js';
import { assertBookGenerationPackage, BOOK_HOLDER_MAX_ROWS, captureBookGenerateMissing, planBookGenerateMissing, planBookPackageAdoption,
  summarizeBookDownloadPlans } from './audio/bookQaGenerateMissingService.js';
import { getBookPackageContext, isBookAudioPackageId, updateBookAudioPackageMetadata } from '../domain/text/bookQaAudioPackageDomain.js';
import { remapBookPackageCompanion, requireBookPackageWorkspace } from '../domain/text/bookPortablePackageDomain.js';
import { resolveTextLibraryDocumentTree } from '../domain/text/textLibraryDomain.js';
import { createBookUnitCompositionCache } from './audio/bookQaUnitCompositionCache.js';
import { prepareBookFullUnitPlayback, selectBookUnitRuntimeInputs, verifyBookUnitListeningZipEligibility } from './audio/bookQaUnitPlaybackService.js';
import { isBookPresetIntentLibrary } from './persistence/textContentUnitPersistenceService.js';

const fail = (code, message) => { throw bookAudioError(code, message); };
const same = (left, right) => canonicalJsonStringify(left) === canonicalJsonStringify(right);
const operationMarker = ({ id, connectionId, library }) => ({ id, connectionId, library });
const markerFor = (loaded, job) => loaded.metaRecords.find(row => row.key === bookAudioCommitKey(job.id))?.value;
const checkCancelled = signal => {
  if (signal?.aborted) fail('AUDIO_CANCELLED', 'Audio operation was cancelled');
};
const BOOK_HOLDER_MAX_JOBS = 2048;
const errorCode = (error, status) => error?.code && typeof error.code === 'string' ? error.code
  : error?.name === 'QuotaExceededError' ? 'AUDIO_QUOTA'
    : status === 'uncertain' ? 'AUDIO_COMMIT_UNCERTAIN'
      : status === 'committed-unaccepted' ? 'AUDIO_READBACK_FAILED' : 'AUDIO_STAGE_FAILED';
const stopReport = error => ({ code: error.code ?? 'AUDIO_GENERATION_FAILED', message: error.message,
  status: error.status, operationId: error.operationId, reloadRequired: Boolean(error.reloadRequired) || ['STALE_RESULT', 'REFRESH_REQUIRED'].includes(error.code),
  ...(error.failedTarget ? { failedTarget: error.failedTarget } : {}) });
const targetFailure = (error, entry, reason, signal) => {
  checkCancelled(signal);
  return Object.assign(error, { failedTarget: { ...entry.target, kind: entry.kind, channel: entry.descriptor.channel,
    voiceId: entry.descriptor.voiceId ?? null, reason } });
};

export const createBookQaAudioSession = ({ library, loadState, readCurrent, getSnapshot, getMetaRecords, getRevision, publish, blockWrites, assertWritable, assertReadable, createPackage, isDestinationCurrent,
  runWrite = run => run(), createAudioCommitter = createDisposableBookAudioCommitter, presetIntent = isBookPresetIntentLibrary(library) }) => {
  const connectionId = crypto.randomUUID();
  const urls = createRecordingUrls();
  const lifetime = new AbortController();
  const unitCache = createBookUnitCompositionCache();
  let preparingUnit = false;
  let pending = false, generating = false, disposed = false, touched = false;
  const generationPreviews = new WeakMap();
  const adoptionPreviews = new WeakMap();
  const packageImportPreviews = new WeakMap();
  let confirmedGeneration;
  const busy = () => pending || generating || Boolean(confirmedGeneration);
  const idleListeners = new Set();
  const notifyIdle = () => {
    if (busy() || disposed) return;
    for (const listener of idleListeners) {
      idleListeners.delete(listener);
      queueMicrotask(listener);
    }
  };
  const markersBySnapshot = new WeakMap();
  let coverageRevision = 0;
  const coverageListeners = new Set();
  const invalidateCoverage = () => {
    coverageRevision++;
    unitCache.invalidate();
    urls.invalidate();
    coverageListeners.forEach(listener => listener());
  };
  const assertCurrent = () => {
    if (disposed) fail('AUDIO_CONNECTION_CLOSED', 'The audio connection has ended');
  };
  const staging = createBookQaAudioStaging(library, assertCurrent);
  const commit = createAudioCommitter({ dbName: library, connectionId, assertCurrent });
  const guarded = async (run, signal, generationBatch = false, generationOwner) => {
    assertCurrent();
    if (pending || (generating && !generationBatch) || confirmedGeneration !== generationOwner) {
      fail('AUDIO_BUSY', 'Another audio operation is active on this connection');
    }
    if (typeof navigator.locks?.request !== 'function') fail('AUDIO_LOCK_UNAVAILABLE', 'Cross-tab audio locking is unavailable');
    pending = true;
    try {
      return await runWrite(() => navigator.locks.request(staging.name, { mode: 'exclusive', ...(signal ? { signal } : {}) }, async () => {
        assertCurrent();
        checkCancelled(signal);
        touched = true;
        return run();
      }));
    } catch (error) {
      if (error?.name === 'AbortError' && signal?.aborted) checkCancelled(signal);
      throw error;
    } finally { pending = false; notifyIdle(); }
  };
  const verifyBindings = async (snapshot, entries, { allowStale = false } = {}) => {
    for (const { binary, ...entry } of entries) {
      const binding = readBookAudioBinding(snapshot, entry);
      if ((!(allowStale && binding.status === 'stale') && (binding.status !== 'bound' || !same(binding.binary, binary)))
        || (await staging.read(entry.fingerprint, binary)).status !== 'ready') {
        fail('AUDIO_READBACK_FAILED', 'Committed audio binding or durable bytes failed verification');
      }
    }
    assertCurrent();
  };
  const requireResolvedGenerationJournal = jobs => {
    if (jobs.some(job => !['committed', 'precommit-failed'].includes(job.status))) {
      blockWrites();
      fail('REFRESH_REQUIRED', 'Refresh to reconcile a previous audio receipt before generating');
    }
  };
  const recover = async ({ requireResolved = false, inspectAll = false } = {}) => {
    const loaded = await loadState();
    const jobs = await staging.listJobs();
    if (requireResolved) requireResolvedGenerationJournal(jobs);
    let journalIssue;
    for (const job of jobs) {
      if (['committed', 'precommit-failed'].includes(job?.status)) continue;
      try {
        if (job?.library !== library || !isBookAudioOperationId(job.id) || !isBookAudioOperationId(job.connectionId)
          || !Array.isArray(job.entries) || !job.entries.length
          || !['provisional', 'committing', 'uncertain', 'committed-unaccepted'].includes(job.status)) {
          fail('INVALID_AUDIO_JOURNAL', 'Audio journal does not belong to this library');
        }
        const marker = markerFor(loaded, job);
        if (marker) {
          if (!same(marker, operationMarker(job))) fail('INVALID_AUDIO_JOURNAL', 'Text commit marker does not match the staging operation');
          await verifyBindings(loaded.snapshot, job.entries, { allowStale: true });
        } else if (job.status === 'committed-unaccepted') {
          fail('AUDIO_RECONCILIATION_REQUIRED', 'Known commit marker is missing from the authoritative Text library');
        }
        // Recovery changes journal status only. The operation is never replayed.
        await staging.saveJob({ ...job, status: marker ? 'committed' : 'precommit-failed', reconciled: true });
      } catch (error) {
        if (!inspectAll) throw error;
        journalIssue ??= error;
      }
    }
    assertCurrent();
    return journalIssue ? { ...loaded, journalIssue } : loaded;
  };
  const proveDamagedProvisional = async (initial, fingerprint, metadata) => {
    assertBookAudioProvisionalUnbound(initial.snapshot, fingerprint);
    const unproven = () => fail('AUDIO_STAGED_BYTES_UNAVAILABLE', 'Damaged scoped audio has no confirmed uncommitted owner');
    if (metadata?.library !== library || metadata.mode !== 'book-qa' || metadata.mapKey !== fingerprint
      || !metadata.binary || !isBookAudioOperationId(metadata.batchSessionId)) unproven();
    const jobs = await staging.listJobs();
    const job = jobs.find(item => item.id === metadata.batchSessionId);
    if (jobs.some(item => item.mode !== 'book-qa' || item.library !== library || !isBookAudioOperationId(item.id)
      || !isBookAudioOperationId(item.connectionId) || !Array.isArray(item.entries)
      || !['precommit-failed', 'committed'].includes(item.status))) unproven();
    if (!job || job.status !== 'precommit-failed' || markerFor(initial, job)
      || !job.entries.some(entry => entry.fingerprint === fingerprint && same(entry.binary, metadata.binary))) unproven();
    if (jobs.some(item => (item.status === 'committed' || markerFor(initial, item))
      && item.entries.some(entry => entry.fingerprint === fingerprint))) unproven();
    return { job, metadata };
  };
  const render = async (entry, owner, initial, signal, generationOwner) => {
    const { descriptor, fingerprint } = entry;
    const binding = readBookAudioBinding(initial.snapshot, entry);
    const proof = binding.status === 'bound' ? binding.binary : null;
    const staged = await staging.read(fingerprint, proof, { withOwnership: true });
    checkCancelled(signal);
    const reuse = generationOwner?.reuseProofs.get(fingerprint);
    if (generationOwner) {
      generationOwner.assertScope();
      if ((reuse && (staged.status !== 'ready' || !same(reuse, staged.binary)))
        || (descriptor.engine === 'derived' && staged.status === 'ready' && !binding.trustedComposition && !reuse)
        || (staged.status !== 'ready' && (staged.metadata || staged.status === 'corrupt'))) {
        fail('AUDIO_PLAN_STALE', 'The verified asset or staging ownership changed after confirmation');
      }
      if (staged.status !== 'ready') assertBookAudioProvisionalUnbound(initial.snapshot, fingerprint);
    }
    let recovery;
    if (staged.status !== 'ready' && (proof || staged.metadata || staged.status === 'corrupt')) {
      if (proof) fail('AUDIO_REPAIR_BYTES_REQUIRED', 'Restore bytes matching this committed digest before generating this profile');
      recovery = await proveDamagedProvisional(initial, fingerprint, staged.metadata);
      checkCancelled(signal);
    }
    if (descriptor.engine !== 'derived') {
      if (staged.status === 'ready') return { blob: staged.blob, binary: staged.binary };
      const content = owner.content ?? owner.segment?.[descriptor.channel] ?? owner.expected?.fullRepresentation.content;
      const { blob } = await executeTextStructuredAudioGenerationRequest({
        engine: 'edge', text: content, engineVoiceId: descriptor.voiceId,
        edgeRate: descriptor.rate, edgePitch: descriptor.pitch, signal
      }).catch(error => { throw targetFailure(error, entry, 'provider', signal); });
      return { blob, recovery };
    }
    if ((binding.trustedComposition || reuse) && staged.status === 'ready') return { ...staged, trustedComposition: true };
    const blobs = [];
    for (const input of owner.dependencies) {
      const checked = await staging.read(input.fingerprint, input.binary);
      checkCancelled(signal);
      if (checked.status !== 'ready') fail('INVALID_AUDIO_COMPOSITION', 'A referenced composition input is unavailable');
      blobs.push(checked.blob);
    }
    const composed = await buildDerivedTextConversationFullAudioWav({
      plan: { composition: descriptor.composition, entries: owner.dependencies, readyToCompose: true,
        fullArtifactRequirement: { descriptor } },
      blobs, signal
    }).catch(error => { throw targetFailure(error, entry, 'composition', signal); });
    return { blob: composed.blob, trustedComposition: true, recovery };
  };
  const perform = async (items, callerSignal, generated, portable = null, sequence = null) => {
    assertCurrent();
    assertWritable();
    const signal = callerSignal ? AbortSignal.any([callerSignal, lifetime.signal]) : lifetime.signal;
    checkCancelled(signal);
    const generationOwner = sequence?.generationOwner ?? portable?.owner;
    generationOwner?.assertScope();
    if (!Array.isArray(items) || !items.length || items.length > BOOK_AUDIO_MAX_ITEMS) {
      fail('INVALID_AUDIO_REQUEST', 'An audio operation requires 1 to 32 entries');
    }
    let totalBytes = 0;
    const counted = new Set();
    const captured = items.map(item => {
      if (!item || (!generated && (!(item.blob instanceof Blob) || (!portable && item.kind === 'heading')))
        || Object.keys(item).some(key => !['kind', 'target', 'fingerprint', 'descriptor', ...(generated ? [] : ['blob'])].includes(key))) {
        fail('INVALID_AUDIO_REQUEST', 'Provide a typed target, render identity, and Blob');
      }
      const { blob, ...entry } = item;
      if (!portable || !counted.has(item.fingerprint)) totalBytes += blob?.size ?? 0;
      counted.add(item.fingerprint);
      return { entry: structuredClone(entry), blob };
    });
    if (totalBytes > BOOK_AUDIO_MAX_BYTES) fail('INVALID_AUDIO_REQUEST', 'The operation exceeds the 64 MiB byte limit');
    const before = getSnapshot();
    if ((portable && portable.snapshot !== before) || (sequence && sequence.snapshot !== before)) {
      blockWrites();
      fail('STALE_RESULT', 'The connected library changed between audio batches');
    }
    const fingerprint = canonicalJsonStringify(before), revision = getRevision();
    assertBookAudioReferenceCapacity(before, captured.map(({ entry }) => entry), { bodyOnly: generated || Boolean(portable) });
    const repaired = [];
    return guarded(async () => {
      let initial;
      try { initial = await recover({ requireResolved: Boolean(generationOwner) }); }
      catch (error) { blockWrites(); throw error; }
      if (initial.snapshotFingerprint !== fingerprint) {
        blockWrites();
        fail('STALE_RESULT', 'Audio operation was captured against an older library snapshot');
      }
      generationOwner?.assertScope();
      const entries = [], assets = new Map(), available = [], reused = new Set();
      let renderedBytes = 0, processed = 0;
      for (const { blob: supplied, entry } of captured) {
        checkCancelled(signal);
        generationOwner?.assertScope();
        const owner = resolveBookAudioTarget(before, entry);
        for (const input of owner.dependencies ?? []) {
          if ((await staging.read(input.fingerprint, input.binary)).status !== 'ready') fail('INVALID_AUDIO_COMPOSITION', 'A referenced composition input is unavailable');
        }
        if (sequence) {
          const binding = readBookAudioBinding(before, entry);
          if (binding.status === 'bound' && (entry.descriptor.engine !== 'derived' || binding.trustedComposition)
            && (await staging.read(entry.fingerprint, binding.binary)).status === 'ready') {
            available.push(entry);
            processed++;
            generationOwner?.onPrepared?.(entry);
            continue;
          }
        }
        const prior = assets.get(entry.fingerprint);
        const carried = sequence?.carry?.fingerprint === entry.fingerprint ? sequence.carry.prepared : null;
        if (carried) sequence.carry = null;
        const prepared = generated ? (prior || carried || await render(entry, owner, initial, signal, generationOwner)) : { blob: supplied };
        const { blob, trustedComposition, recovery } = prepared;
        const proof = portable?.proofs.get(entry.fingerprint);
        const binary = prepared.binary || (proof?.blob === blob ? proof?.binary : null) || await validateBookAudioBytes(blob, owner.format)
          .catch(error => { throw sequence ? targetFailure(error, entry, 'invalid-audio', signal) : error; });
        checkCancelled(signal);
        generationOwner?.assertScope();
        assertBookAudioCompatibleBytes(before, entry.fingerprint, binary);
        if (prior && !same(prior.binary, binary)) fail('AUDIO_BYTE_CONFLICT', 'Operation supplies conflicting bytes for the same render identity');
        if (!prior && renderedBytes + blob.size > BOOK_AUDIO_MAX_BYTES) {
          if (!sequence || !entries.length) fail('INVALID_AUDIO_REQUEST', 'Rendered audio exceeds the 64 MiB operation limit');
          sequence.carry = { fingerprint: entry.fingerprint, prepared: { ...prepared, binary } };
          break;
        }
        if (!prior) renderedBytes += blob.size;
        processed++;
        generationOwner?.onPrepared?.(entry);
        if (portable) {
          const binding = readBookAudioBinding(before, entry);
          if (binding.status === 'bound' && same(binding.binary, binary)) {
            const durable = await staging.read(entry.fingerprint, binary);
            if (durable.status === 'ready') {
              available.push(entry);
              reused.add(entry.fingerprint);
              continue;
            }
            checkCancelled(signal);
            if ((await loadState()).snapshotFingerprint !== fingerprint) {
              blockWrites();
              fail('STALE_RESULT', 'The library changed before exact-byte restoration');
            }
            await staging.restoreExactBytes(entry.fingerprint, binary, blob);
            await verifyBindings(before, [{ ...entry, binary }]);
            repaired.push(entry.fingerprint);
            available.push(entry);
            continue;
          }
        }
        assets.set(entry.fingerprint, { fingerprint: entry.fingerprint, binary, blob, trustedComposition, recovery });
        entries.push({ ...entry, binary, ...(trustedComposition ? { trustedComposition } : {}) });
      }
      if (!entries.length) {
        checkCancelled(signal);
        const latest = await loadState();
        checkCancelled(signal);
        assertCurrent();
        generationOwner?.assertScope();
        if (getSnapshot() !== before || latest.snapshotFingerprint !== fingerprint) {
          blockWrites();
          fail('STALE_RESULT', 'The connected library changed during audio readback');
        }
        return { results: [], snapshot: before, available, repaired, stored: [], reused: [...reused], ...(sequence ? { processed } : {}) };
      }
      const job = { id: crypto.randomUUID(), library, connectionId, status: 'provisional', createdAt: Date.now(), entries, revision };
      let phase = 'staging', receipt;
      try {
        generationOwner?.onSaving?.();
        if ([...assets.values()].some(asset => asset.recovery)) {
          const latest = await loadState();
          checkCancelled(signal);
          if (latest.snapshotFingerprint !== fingerprint || getSnapshot() !== before) {
            fail('STALE_RESULT', 'The library changed before provisional recovery');
          }
          for (const asset of assets.values()) {
            if (asset.recovery) asset.recovery = await proveDamagedProvisional(latest, asset.fingerprint, asset.recovery.metadata);
          }
          checkCancelled(signal);
        }
        const physical = await staging.stage(job, assets.values());
        phase = 'provisional';
        for (const { fingerprint: key, binary } of assets.values()) {
          if ((await staging.read(key, binary)).status !== 'ready') fail('AUDIO_READBACK_FAILED', 'Staged bytes failed durable readback');
        }
        checkCancelled(signal);
        generationOwner?.assertScope();
        await staging.saveJob({ ...job, status: 'committing' });
        checkCancelled(signal);
        generationOwner?.assertScope();
        phase = 'committing';
        receipt = await commit(job, { signal, fingerprint, revision });
        phase = 'committed-unaccepted';
        assertCurrent();
        const loaded = await loadState();
        if (!receipt.ok || receipt.authoritative !== true || receipt.dbName !== library || receipt.dbVersion !== 2
          || receipt.previousFingerprint !== fingerprint || receipt.expectedRevision !== revision
          || !same(receipt.operation, operationMarker(job)) || !same(markerFor(loaded, job), receipt.operation)
          || receipt.snapshotFingerprint !== canonicalJsonStringify(receipt.snapshot)
          || loaded.snapshotFingerprint !== receipt.snapshotFingerprint
          || canonicalJsonStringify(getSnapshot()) !== fingerprint) {
          fail('INVALID_AUDIO_RECEIPT', 'Authoritative audio receipt and readback disagree');
        }
        await verifyBindings(loaded.snapshot, entries);
        checkCancelled(signal);
        await staging.saveJob({ ...job, status: 'committed' });
        checkCancelled(signal);
        assertCurrent();
        generationOwner?.assertScope();
        publish(loaded);
        const accepted = generationOwner?.acceptReceipt({ job, receipt, before, entries });
        return { status: 'committed', operationId: job.id, results: receipt.result,
          ...(accepted ? { accepted } : {}),
          ...(portable ? { snapshot: getSnapshot(), available, repaired, stored: physical.stored, reused: [...new Set([...reused, ...physical.reused])] } : {}),
          ...(sequence ? { snapshot: getSnapshot(), processed, available, stored: physical.stored, reused: physical.reused, bytes: renderedBytes } : {}) };
      } catch (error) {
        const status = phase === 'committed-unaccepted' ? phase
          : phase === 'committing' && !error.audioPrecommitFailure && !['STALE_RESULT', 'AUDIO_CANCELLED'].includes(error.code)
            ? 'uncertain' : 'precommit-failed';
        let reconcile = status !== 'precommit-failed' || error.code === 'STALE_RESULT' || error.code === 'AUDIO_OPERATION_EXISTS';
        if (reconcile) blockWrites();
        if (phase !== 'staging' && !disposed) {
          try { await staging.saveJob({ ...job, status, errorCode: errorCode(error, status) }); }
          catch { reconcile = true; blockWrites(); }
        }
        throw Object.assign(bookAudioError(errorCode(error, status), error.message), { status, operationId: job.id, reloadRequired: reconcile });
      }
    }, signal, Boolean(sequence), generationOwner).finally(() => {
      if (repaired.length) invalidateCoverage();
    });
  };
  const generateSequence = async (items, { signal, onProgress } = {}, generationOwner) => {
    assertCurrent();
    assertWritable();
    if (pending || generating || confirmedGeneration !== generationOwner) fail('AUDIO_BUSY', 'Another audio operation is active on this connection');
    if (!Array.isArray(items) || !items.length) fail('INVALID_AUDIO_REQUEST', 'Choose at least one audio target');
    const requests = structuredClone(items);
    if (new Set(requests.map(canonicalJsonStringify)).size !== requests.length) fail('INVALID_AUDIO_REQUEST', 'Generation contains a duplicate audio target');
    const sequence = { snapshot: getSnapshot(), carry: null, generationOwner };
    const report = { committed: 0, alreadyAvailable: 0, batches: [], stopped: null };
    generating = true;
    try {
      for (let offset = 0; offset < requests.length;) {
        checkCancelled(signal);
        const batch = await perform(requests.slice(offset, offset + BOOK_AUDIO_MAX_ITEMS), signal, true, null, sequence);
        sequence.snapshot = batch.snapshot;
        offset += batch.processed;
        report.committed += batch.results.length;
        report.alreadyAvailable += batch.available.length;
        report.batches.push({ operationId: batch.operationId ?? null, logical: batch.processed,
          committed: batch.results.length, alreadyAvailable: batch.available.length,
          stored: batch.stored.length, reused: batch.reused.length, bytes: batch.bytes ?? 0,
          ...(batch.accepted ? { accepted: batch.accepted } : {}) });
        await generationOwner?.onBatch(report.batches.at(-1));
        if (offset < requests.length) await onProgress?.({ committed: report.committed, alreadyAvailable: report.alreadyAvailable, total: requests.length });
      }
    } catch (error) {
      report.stopped = stopReport(error);
    } finally { generating = false; notifyIdle(); }
    return report;
  };
  const assertGenerationStamp = ({ revision, coverage, isCurrent, signal }) => {
    checkCancelled(signal);
    assertCurrent();
    assertReadable();
    if (revision !== getRevision() || coverage !== coverageRevision || isCurrent() !== true) {
      fail('AUDIO_PLAN_STALE', 'The generation scope, Text revision, coverage or audio settings changed');
    }
  };
  const scopedGenerationRead = (capture, assertScope, fn, signal, owner, afterRead) => guarded(async () => {
    assertScope();
    const snapshot = getSnapshot();
    const assertDurable = async () => {
      const loaded = await (readCurrent ?? loadState)();
      assertScope();
      if (snapshot !== getSnapshot() || loaded.snapshotFingerprint !== canonicalJsonStringify(snapshot)) {
        blockWrites();
        invalidateCoverage();
        fail('STALE_RESULT', 'Refresh the Book library before planning or continuing generation');
      }
    };
    await assertDurable();
    const jobs = await staging.listJobs();
    assertScope();
    requireResolvedGenerationJournal(jobs);
    const result = await fn({ ...capture, snapshot, signal, assertCurrent: assertScope, read: async (...args) => {
      assertScope();
      const result = await staging.read(...args);
      assertScope();
      return result;
    } });
    await assertDurable();
    return afterRead ? afterRead(result) : result;
  }, signal, false, owner);

  const previewPackageAdoption = async ({ scope, channels, representations, expectedRevision, expectedCoverageRevision, isCurrent, signal } = {}) => {
    if (!Number.isSafeInteger(expectedRevision) || !Number.isSafeInteger(expectedCoverageRevision) || typeof isCurrent !== 'function') {
      fail('INVALID_AUDIO_SCOPE', 'Capture both Book revisions and the adoption scope');
    }
    const capture = captureBookGenerateMissing({ scope, channels, representations });
    const combined = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
    const stamp = { revision: expectedRevision, coverage: expectedCoverageRevision, isCurrent, signal: combined };
    const suggestions = await scopedGenerationRead(capture, () => assertGenerationStamp(stamp), planBookPackageAdoption, combined);
    const preview = freezeTextManagementView({ scope: capture.scope, channels: capture.channels, representations: capture.representations,
      revision: expectedRevision, coverageRevision: expectedCoverageRevision, suggestions });
    adoptionPreviews.set(preview, { capture, stamp });
    return preview;
  };

  const confirmPackageAdoption = async (preview, { packageId, name, selections, browserBySelection = null, signal } = {}) => {
    const approval = adoptionPreviews.get(preview);
    if (!approval || typeof createPackage !== 'function' || !isBookAudioPackageId(packageId) || typeof name !== 'string' || !name.trim() || name.trim().length > 128
      || !Array.isArray(selections) || !selections.length || selections.length > 262) {
      fail('INVALID_AUDIO_PLAN', 'Confirm explicit verified profiles from this connection for a new named recipe');
    }
    const byId = new Map(preview.suggestions.map(suggestion => [suggestion.id, suggestion]));
    const requested = Array.from(selections, id => byId.get(id));
    if (requested.some(value => !value) || new Set(requested.map(value => value.slot)).size !== requested.length) {
      fail('INVALID_AUDIO_PLAN', 'Select at most one verified profile for each role, channel and representation');
    }
    const confirmedBrowsers = browserBySelection && typeof browserBySelection === 'object' ? structuredClone(browserBySelection) : null;
    adoptionPreviews.delete(preview);
    const { capture, stamp } = approval;
    const combined = signal ? AbortSignal.any([signal, stamp.signal]) : stamp.signal;
    const assertScope = () => assertGenerationStamp({ ...stamp, signal: combined });
    return scopedGenerationRead(capture, assertScope, planBookPackageAdoption, combined, undefined, current => {
      const verified = new Map(current.map(suggestion => [suggestion.id, suggestion]));
      if (requested.some(suggestion => !same(suggestion, verified.get(suggestion.id)))) {
        fail('AUDIO_PLAN_STALE', 'An approved source recording changed or no longer verifies');
      }
      const recipe = { name, policy: 'auto', narrator: {}, heading: {}, speakers: [], exceptions: [] };
      const speakers = new Map();
      for (const { id, role, speakerId, channel, representation, profile } of requested) {
        if (role === 'speaker' && !speakers.has(speakerId)) speakers.set(speakerId, {});
        const destination = role === 'speaker' ? speakers.get(speakerId) : recipe[role];
        const browser = confirmedBrowsers?.[id];
        const hasValidBrowser = Boolean(
          browser && browser.method === 'confirmed' && browser.providerVoiceId === profile.voiceId
          && browser.identity?.voiceURI && browser.identity?.name && browser.identity?.lang
        );
        (destination[channel] ??= {})[representation] = {
          profile,
          ...(hasValidBrowser ? { browser } : {})
        };
      }
      recipe.speakers = [...speakers].map(([speakerId, channels]) => ({ speakerId, channels }));
      assertScope();
      return createPackage(capture.scope, { action: 'create', packageId, recipe }, stamp.revision);
    });
  };
  const previewGeneration = async (requests, { expectedRevision, expectedCoverageRevision, isCurrent, signal }, batch, holderBatch = false) => {
    if (!Number.isSafeInteger(expectedRevision) || !Number.isSafeInteger(expectedCoverageRevision) || typeof isCurrent !== 'function') {
      fail('INVALID_AUDIO_SCOPE', 'Capture both Book revisions and a current scope and settings predicate');
    }
    if (!Array.isArray(requests) || !requests.length) fail('INVALID_AUDIO_PLAN', 'Choose audio to download.');
    // B7 casts can have a different profile for every speaker in each language.
    // Cap expansion independently of the UI holder count and bound all previews
    // by the actual number of logical rows, including composition prerequisites.
    if (!holderBatch && requests.length > 8) fail('INVALID_AUDIO_PLAN', 'Approve between one and eight generation jobs');
    if (requests.length > BOOK_HOLDER_MAX_JOBS) fail('AUDIO_PLAN_LIMIT', 'This download is too large. Select a smaller audio scope.');
    const captureSize = request => (Array.isArray(request?.scope?.selected) ? request.scope.selected.length : 1)
      + (Array.isArray(request?.exactRequirement?.inputs) ? request.exactRequirement.inputs.length : 0);
    if (holderBatch && requests.reduce((total, request) => total + captureSize(request), 0) > BOOK_HOLDER_MAX_ROWS) {
      fail('AUDIO_PLAN_LIMIT', 'This download is too large. Select a smaller audio scope.');
    }
    const captures = Array.from(requests, request => captureBookGenerateMissing(request ?? {}));
    const { workspaceId, workspaceUid } = captures[0].scope;
    if (captures.some(({ scope }) => scope.workspaceId !== workspaceId || scope.workspaceUid !== workspaceUid)) {
      fail('INVALID_AUDIO_SCOPE', 'All jobs must belong to the same Workspace');
    }
    const combined = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
    const stamp = { revision: expectedRevision, coverage: expectedCoverageRevision, isCurrent, signal: combined, snapshot: getSnapshot() };
    const assertScope = () => assertGenerationStamp(stamp);
    assertScope();
    for (const capture of captures) assertBookGenerationPackage(stamp.snapshot, capture);
    const plans = await scopedGenerationRead({}, assertScope, async ({ snapshot, ...runtime }) => {
      const results = [];
      let remainingRows = BOOK_HOLDER_MAX_ROWS;
      const consumeRow = holderBatch ? () => {
        if (--remainingRows < 0) fail('AUDIO_PLAN_LIMIT', 'This download is too large. Select a smaller audio scope.');
      } : undefined;
      for (const capture of captures) results.push(await planBookGenerateMissing({ ...capture, ...runtime, snapshot, consumeRow }));
      return results;
    }, combined);
    const jobs = captures.map(({ scope, channels, representations, packageContext, customProfilesByChannel, exactRequirement }, index) => ({
      scope, channels, representations, ...(packageContext ? { packageContext } : {}), ...(customProfilesByChannel ? { customProfilesByChannel } : {}),
      ...(exactRequirement ? { exactRequirement } : {}),
      rows: plans[index].rows, summary: plans[index].summary
    }));
    const revisions = { revision: expectedRevision, coverageRevision: expectedCoverageRevision };
    const preview = freezeTextManagementView(batch ? { ...revisions, jobs, totals: summarizeBookDownloadPlans(plans) } : { ...jobs[0], ...revisions });
    generationPreviews.set(preview, { captures, stamp, plans, batch });
    return preview;
  };
  const previewGenerateMissing = ({ expectedRevision, expectedCoverageRevision, isCurrent, signal, ...request } = {}) =>
    previewGeneration([request], { expectedRevision, expectedCoverageRevision, isCurrent, signal }, false);
  const previewGenerationBatch = ({ jobs, ...stamp } = {}) => previewGeneration(jobs, stamp, true);
  const previewHolderBatch = ({ jobs, ...stamp }) => previewGeneration(jobs, stamp, true, true);

  const checkReplannedJob = (approved, current, owner) => {
    if (same(approved, current)) return;
    const stale = () => fail('AUDIO_PLAN_STALE', 'A later job no longer matches its approved targets or verified batch receipts');
    if (!owner.accepted.size || approved.rows.length !== current.rows.length) stale();
    const currentRows = new Map(current.rows.map(row => [row.id, row]));
    const nextOperations = new Map([...current.edge, ...current.compositions].map(item => [item.row.id, item]));
    const approvedOperations = new Map([...approved.edge, ...approved.compositions].map(item => [item.row.id, item]));
    for (const row of approved.rows) {
      const next = currentRows.get(row.id);
      if (!next || !same(next.request, row.request) || next.requested !== row.requested
        || !same(next.dependencies, row.dependencies) || !same(next.prerequisiteFor, row.prerequisiteFor)) stale();
      const original = approvedOperations.get(row.id), operation = nextOperations.get(row.id);
      const newAlternates = next.otherVerifiedFingerprints.filter(fp => !row.otherVerifiedFingerprints.includes(fp));
      if (row.otherVerifiedFingerprints.some(fp => !next.otherVerifiedFingerprints.includes(fp))
        || newAlternates.some(fp => !owner.physical.has(fp))) stale();
      // Later jobs may use a verified logical binding or physical reuse made by
      // this approval. A changed plan may never add work or replace a byte proof.
      if (next.status === 'ready' && row.status !== 'ready') {
        const proof = owner.accepted.get(canonicalJsonStringify(next.request));
        if (!proof || !same(readBookAudioBinding(owner.snapshot, next.request).binary, proof)) stale();
        continue;
      }
      if (original && operation && ['synthesize', 'compose'].includes(row.action) && next.action === 'bind-existing'
        && same(operation.reuseProof, owner.physical.get(next.fingerprint))) continue;
      if (row.action !== next.action || row.reason !== next.reason
        || (row.status !== next.status && !(row.status === 'missing' && next.status === 'other-profile' && newAlternates.length))
        || (original && !same(original.reuseProof, operation?.reuseProof))) stale();
    }
  };

  const executeGeneration = async (preview, { signal, onProgress, onWorkProgress } = {}, batch) => {
    assertCurrent();
    assertWritable();
    if (pending || generating || confirmedGeneration) fail('AUDIO_BUSY', 'Another audio operation is active on this connection');
    const confirmed = generationPreviews.get(preview);
    if (!confirmed || confirmed.batch !== batch || (onProgress !== undefined && typeof onProgress !== 'function')
      || (onWorkProgress !== undefined && typeof onWorkProgress !== 'function')) {
      fail('INVALID_AUDIO_PLAN', 'Confirm an unused generation preview from this connection');
    }
    generationPreviews.delete(preview);
    const { captures, stamp, plans } = confirmed;
    const trackReceipts = batch || captures.some(capture => capture.packageContext || capture.customProfilesByChannel);
    const combined = signal ? AbortSignal.any([signal, stamp.signal]) : stamp.signal;
    const work = new Set(plans.flatMap(plan => [...plan.edge, ...plan.compositions].map(({ entry }) => canonicalJsonStringify(entry))));
    const total = work.size;
    let lastUpdate = -Infinity;
    const workCounters = () => ({ total, processed: total - work.size,
      committed: owner.accepted.size, remaining: Math.max(0, total - owner.accepted.size) });
    const notifyWork = (phase, flush = false) => {
      if (!onWorkProgress) return;
      const now = performance.now();
      if (!flush && now - lastUpdate < 120) return;
      lastUpdate = now;
      // Display observers have no part in receipt acceptance or cancellation.
      try { onWorkProgress({ phase, ...workCounters() }); } catch { /* observer disposed */ }
    };
    const reports = [];
    let report;
    const progress = async phase => {
      report.phase = phase;
      if (phase !== 'complete') notifyWork(phase);
      if (onProgress) await onProgress(structuredClone(batch ? { jobIndex: reports.length - 1, ...report,
        totalCommitted: reports.reduce((sum, job) => sum + job.committed, 0), totalRemaining: total - owner.accepted.size
      } : report));
    };
    const owner = {
      ...stamp, signal: combined, accepted: new Map(), physical: new Map(), reuseProofs: new Map(),
      onPrepared(entry) {
        if (work.delete(canonicalJsonStringify(entry))) notifyWork(report.phase);
      },
      onSaving() { notifyWork('saving', work.size === 0); },
      assertScope() {
        if (confirmedGeneration !== owner || owner.snapshot !== getSnapshot()) fail('AUDIO_PLAN_STALE', 'The confirmed generation lost its accepted snapshot');
        assertGenerationStamp(owner);
      },
      acceptReceipt({ job, receipt, before, entries }) {
        const next = getSnapshot();
        if (before !== owner.snapshot || job.revision !== owner.revision || getRevision() !== owner.revision + 1
          || canonicalJsonStringify(next) !== receipt.snapshotFingerprint || coverageRevision !== owner.coverage) {
          fail('INVALID_AUDIO_RECEIPT', 'The accepted generation publication changed outside this operation');
        }
        const accepted = { operationId: job.id, beforeRevision: owner.revision, afterRevision: getRevision(),
          beforeCoverageRevision: owner.coverage, afterCoverageRevision: owner.coverage + Number(trackReceipts) };
        if (trackReceipts) invalidateCoverage();
        if (getSnapshot() !== next || getRevision() !== accepted.afterRevision || coverageRevision !== accepted.afterCoverageRevision) {
          fail('INVALID_AUDIO_RECEIPT', 'The accepted generation baseline could not be attributed to this operation');
        }
        Object.assign(owner, { snapshot: next, revision: accepted.afterRevision, coverage: accepted.afterCoverageRevision });
        for (const { binary, kind, target, fingerprint, descriptor } of entries) {
          owner.accepted.set(canonicalJsonStringify({ kind, target, fingerprint, descriptor }), binary);
          owner.physical.set(fingerprint, binary);
        }
        return trackReceipts ? accepted : null;
      },
      async onBatch(batch) {
        report.committed += batch.committed;
        report.alreadyAvailable += batch.alreadyAvailable;
        report.remainingPlanned -= batch.logical;
        if (report.phase === 'compose') report.completedCompositions += batch.committed;
        report.batches.push({ ...batch, phase: report.phase });
        await progress(report.phase);
      }
    };
    confirmedGeneration = owner;
    const executeJob = async (capture, approved) => {
      report = { summary: approved.summary, phase: 'confirming', committed: 0, alreadyAvailable: 0, completedCompositions: 0,
        remainingPlanned: approved.edge.length + approved.compositions.length, batches: [], stopped: null };
      reports.push(report);
      await progress('confirming');
      const plan = await scopedGenerationRead(capture, owner.assertScope, planBookGenerateMissing, combined, owner);
      checkReplannedJob(approved, plan, owner);
      report.alreadyAvailable = plan.summary.alreadyAvailable;
      report.remainingPlanned = plan.edge.length + plan.compositions.length;
      owner.reuseProofs = new Map([...plan.edge, ...plan.compositions].filter(item => item.reuseProof)
        .map(item => [item.entry.fingerprint, item.reuseProof]));
      const run = async (phase, operations) => {
        if (!operations.length) return true;
        await progress(phase);
        owner.assertScope();
        const result = await generateSequence(operations.map(item => item.entry), { signal: combined }, owner);
        report.stopped = result.stopped;
        return !result.stopped;
      };
      if (!await run('edge', plan.edge)) return;
      if (plan.compositions.length) {
        await progress('verify-prerequisites');
        await scopedGenerationRead(capture, owner.assertScope, async ({ snapshot, read }) => {
          const { verify } = createBookAudioCoverageVerifier(snapshot, read, combined);
          const pendingInputs = new Map(plan.compositions.flatMap(item => item.inputs.map(input => [canonicalJsonStringify(input), input])));
          for (const input of pendingInputs.values()) {
            if ((await verify(input, readBookAudioBinding(snapshot, input))) !== 'ready') {
              fail('AUDIO_PREREQUISITE_UNAVAILABLE', 'A confirmed Conversation Full Split input did not verify after the Edge phase');
            }
          }
        }, combined, owner);
        if (!await run('compose', plan.compositions)) return;
      }
      owner.assertScope();
      await progress('complete');
    };
    try {
      for (const [index, capture] of captures.entries()) {
        checkCancelled(combined);
        await executeJob(capture, plans[index]);
        if (report.stopped) break;
      }
    } catch (error) {
      report ??= { stopped: null };
      report.stopped = stopReport(error);
    } finally {
      confirmedGeneration = undefined; notifyIdle();
    }
    notifyWork(report?.stopped ? 'stopped' : 'finished', true);
    return batch ? { jobs: reports, committed: reports.reduce((count, job) => count + job.committed, 0),
      remaining: total - owner.accepted.size, work: workCounters(), stopped: report.stopped } : report;
  };
  const executeGenerateMissing = (preview, options) => executeGeneration(preview, options, false);
  const executeGenerationBatch = (preview, options) => executeGeneration(preview, options, true);
  const readCommittedBytes = (snapshot, fingerprint, binary) => {
    if (!markersBySnapshot.has(snapshot)) {
      markersBySnapshot.set(snapshot, new Map((getMetaRecords?.() ?? []).map(row => [row.key, row.value])));
    }
    const markers = markersBySnapshot.get(snapshot);
    return staging.read(fingerprint, binary, { verifyCommit: job => job?.library === library
      && job.mode === 'book-qa' && isBookAudioOperationId(job.id) && isBookAudioOperationId(job.connectionId)
      && ['committed', 'committing', 'uncertain', 'committed-unaccepted'].includes(job.status)
      && same(markers.get(bookAudioCommitKey(job.id)), operationMarker(job))
      && Array.isArray(job.entries) && job.entries.some(asset => asset?.fingerprint === fingerprint && same(asset.binary, binary)) });
  };
  const exportAudio = async (options, exporter) => {
    const signal = options?.signal ? AbortSignal.any([options.signal, lifetime.signal]) : lifetime.signal;
    const snapshot = getSnapshot();
    const assertCurrentRead = () => {
      checkCancelled(signal);
      assertCurrent();
      assertReadable();
      if (getSnapshot() !== snapshot) fail('STALE_RESULT', 'The connected library changed during the audio read');
    };
    const assertDurable = async () => {
      assertCurrentRead();
      const loaded = await (readCurrent ?? loadState)();
      assertCurrentRead();
      if (loaded.snapshotFingerprint !== canonicalJsonStringify(snapshot)) {
        if (readCurrent) { blockWrites(); invalidateCoverage(); }
        fail('STALE_RESULT', 'Refresh the Book QA library before reading audio from the updated snapshot');
      }
    };
    await assertDurable();
    const result = await exporter({ ...options, snapshot, signal, read: (fingerprint, binary) => {
      assertCurrentRead();
      return readCommittedBytes(snapshot, fingerprint, binary);
    } });
    await assertDurable();
    return result;
  };

  const previewPackagePortable = async ({ file, destination, expectedRevision, expectedCoverageRevision, isCurrent, signal } = {}) => {
    if (!Number.isSafeInteger(expectedRevision) || !Number.isSafeInteger(expectedCoverageRevision) || typeof isCurrent !== 'function'
      || !destination || Object.keys(destination).length !== 2 || typeof destination.workspaceId !== 'string' || typeof destination.workspaceUid !== 'string') {
      fail('INVALID_PORTABLE_SCOPE', 'Capture the explicitly selected Workspace and both revisions');
    }
    const scope = { workspaceId: destination.workspaceId, workspaceUid: destination.workspaceUid };
    const combined = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
    const stamp = { revision: expectedRevision, coverage: expectedCoverageRevision, signal: combined,
      isCurrent: () => isCurrent() && isDestinationCurrent?.(scope) === true };
    const { archive, recipes } = await scopedGenerationRead({}, () => assertGenerationStamp(stamp), async ({ snapshot }) => {
      const workspace = requireBookPackageWorkspace(snapshot, scope);
      const archive = await scanBookPackagePortable(file, combined);
      if (archive.companion.schemaVersion === 2 && !presetIntent) {
        fail('PRESET_ISOLATION_REQUIRED', 'Import versioned presets into a separate C2 Book QA library.');
      }
      return { archive, recipes: remapBookPackageCompanion(archive.companion, workspace) };
    }, combined);
    const preview = freezeTextManagementView({ destination: scope, source: archive.companion.workspace, recipes,
      revision: expectedRevision, coverageRevision: expectedCoverageRevision, assets: {
        declared: archive.assets.length, references: archive.assets.reduce((count, asset) => count + asset.refs.length, 0)
      } });
    packageImportPreviews.set(preview, { file, archive, stamp, snapshot: getSnapshot() });
    return preview;
  };

  const confirmPackagePortable = async (preview, { packageIds, allowPartial = false, importAudio = true, signal, onProgress } = {}) => {
    assertCurrent();
    assertWritable();
    if (pending || generating || confirmedGeneration) fail('AUDIO_BUSY', 'Another audio operation is active on this connection');
    const approval = packageImportPreviews.get(preview);
    if (!approval || !Array.isArray(packageIds) || !packageIds.length || packageIds.length > 16
      || new Set(packageIds).size !== packageIds.length || !packageIds.every(isBookAudioPackageId)
      || typeof allowPartial !== 'boolean' || typeof importAudio !== 'boolean' || (onProgress !== undefined && typeof onProgress !== 'function')) {
      fail('INVALID_AUDIO_PLAN', 'Confirm selected recipe IDs from an unused Portable Package preview');
    }
    const chosen = preview.recipes.filter(row => packageIds.includes(row.sourcePackageId));
    if (chosen.length !== packageIds.length) fail('INVALID_AUDIO_PLAN', 'A selected recipe was not in the Portable Package preview');
    if (chosen.some(row => row.unresolved.length && (row.recipe.recipeVersion === 2 || !allowPartial))) {
      fail('UNRESOLVED_PACKAGE_OWNERS', 'Resolve versioned preset owners before importing. Legacy packages also require explicit approval for a partial import.');
    }
    packageImportPreviews.delete(preview);
    const { destination } = preview;
    const { file, archive, stamp, snapshot } = approval;
    const combined = signal ? AbortSignal.any([signal, stamp.signal]) : stamp.signal;
    const report = { assets: null, recipes: { imported: [], unresolved: chosen.flatMap(row =>
      row.unresolved.map(unresolved => ({ sourcePackageId: row.sourcePackageId, ...unresolved }))), stopped: null } };
    const owner = {
      ...stamp, signal: combined, snapshot,
      assertScope() {
        if (confirmedGeneration !== owner || owner.snapshot !== getSnapshot()) fail('AUDIO_PLAN_STALE', 'The import destination snapshot changed');
        assertGenerationStamp(owner);
      },
      acceptReceipt({ job, receipt, before }) {
        const next = getSnapshot();
        if (before !== owner.snapshot || job.revision !== owner.revision || getRevision() !== owner.revision + 1
          || canonicalJsonStringify(next) !== receipt.snapshotFingerprint || coverageRevision !== owner.coverage) {
          fail('INVALID_AUDIO_RECEIPT', 'The accepted asset publication could not be attributed to this import');
        }
        owner.snapshot = next;
        owner.revision++;
      }
    };
    confirmedGeneration = owner;
    let phase = 'preflight';
    try {
      const commands = await scopedGenerationRead({}, owner.assertScope, async ({ snapshot }) => {
        let workspace = requireBookPackageWorkspace(snapshot, destination);
        const remapped = remapBookPackageCompanion(archive.companion, workspace);
        if (!same(remapped, preview.recipes)) fail('AUDIO_PLAN_STALE', 'Package mappings changed after preview');
        return chosen.map(({ sourcePackageId, recipe }) => {
          const command = { workspaceUid: workspace.uid, packageId: crypto.randomUUID(), action: 'create', recipe };
          workspace = { ...workspace, metadata: updateBookAudioPackageMetadata(workspace, command) };
          return { sourcePackageId, command };
        });
      }, combined, owner);
      if (importAudio && archive.assets.length) {
        phase = 'assets';
        report.assets = await importBookPortableAudio({ files: [file], workspaceId: destination.workspaceId,
          snapshot: owner.snapshot, signal: combined, onProgress,
          publish: async (items, expected, proofs) => {
            owner.assertScope();
            const result = await perform(items, combined, false, { snapshot: expected, proofs, owner });
            owner.coverage += Number(result.repaired.length > 0);
            if (owner.snapshot !== result.snapshot || getRevision() !== owner.revision || coverageRevision !== owner.coverage) {
              blockWrites();
              fail('REFRESH_REQUIRED', 'Refresh before continuing the Portable Package import');
            }
            return result;
          }
        }, archive);
        if (report.assets.stopped) {
          report.recipes.stopped = { ...report.assets.stopped, phase: 'assets' };
          return report;
        }
      }
      phase = 'recipes';
      for (const { sourcePackageId, command } of commands) {
        await scopedGenerationRead({}, owner.assertScope, () => null, combined, owner, async () => {
          owner.assertScope();
          const result = await createPackage(destination, command, owner.revision);
          if (!result.ok) {
            let reloadRequired = result.error?.reloadRequired === true;
            if (!reloadRequired) {
              try { reloadRequired = (await loadState()).snapshotFingerprint !== canonicalJsonStringify(owner.snapshot); }
              catch { reloadRequired = true; }
            }
            if (reloadRequired) {
              blockWrites();
              report.recipes.pending = { sourcePackageId, packageId: command.packageId };
            }
            throw Object.assign(bookAudioError(result.error?.code ?? 'PACKAGE_IMPORT_FAILED', result.error?.message ?? 'Recipe save failed'),
              { reloadRequired });
          }
          if (result.snapshot !== getSnapshot() || getRevision() !== owner.revision + 1 || coverageRevision !== owner.coverage) {
            blockWrites();
            report.recipes.pending = { sourcePackageId, packageId: command.packageId };
            fail('REFRESH_REQUIRED', 'Refresh to reconcile the recipe save before continuing');
          }
          owner.snapshot = result.snapshot;
          owner.revision++;
          report.recipes.imported.push({ sourcePackageId, packageId: command.packageId, revision: 1 });
        });
      }
      phase = 'coverage';
      await scopedGenerationRead({}, owner.assertScope, async input => {
        for (const imported of report.recipes.imported) {
          const packageContext = { workspaceUid: destination.workspaceUid, packageId: imported.packageId, revision: imported.revision };
          const options = { packageContext, preferences: {} };
          const { slots } = await verifyBookRecordedProfileCatalog({ ...input, scope: destination,
            optionsByChannel: { text: options, meaning: options } });
          const statuses = {};
          for (const { generation, generationBlocker } of slots) {
            const status = generation?.status ?? generationBlocker ?? 'unassigned';
            statuses[status] = (statuses[status] ?? 0) + 1;
          }
          imported.coverage = { total: slots.length, statuses };
        }
      }, combined, owner);
    } catch (error) { report.recipes.stopped = { ...stopReport(error), phase }; }
    finally { confirmedGeneration = undefined; notifyIdle(); }
    return report;
  };
  const verifyRead = async (captured, revision = coverageRevision) => {
    const check = () => {
      assertCurrent();
      assertReadable();
      if (getSnapshot() !== captured || revision !== coverageRevision) fail('STALE_RESULT', 'Book audio changed');
    };
    try { await verifyBookCompletion(readCurrent ?? loadState, canonicalJsonStringify(captured), check); }
    catch (error) {
      // A cancelled local projection is not evidence of a stale library.
      check();
      if (readCurrent) { blockWrites(); invalidateCoverage(); }
      throw error;
    }
    check();
  };
  const readVerifiedBinding = async (entry, captured, getBinding = readBookAudioBinding) => {
    const assertReadScope = () => {
      assertCurrent();
      assertReadable();
      if (captured !== getSnapshot()) fail('STALE_RESULT', 'Audio source changed during runtime read');
    };
    assertReadScope();
    let binding;
    try { binding = getBinding(captured, entry); }
    catch (error) {
      if (error.code !== 'INVALID_AUDIO_REFERENCES') throw error;
      return { result: { status: 'corrupt', reason: error.code } };
    }
    if (binding.status !== 'bound') return { binding, result: binding };
    const result = await readBoundBookAudioBytes(captured, entry, binding, async (fingerprint, binary) => {
      const verified = await readCommittedBytes(captured, fingerprint, binary);
      assertReadScope();
      return verified;
    });
    return { binding, result };
  };
  const unitScope = (snapshot, target) => {
    if (!target || !['workspaceId', 'workspaceUid', 'cardId', 'cardUid', 'unitId', 'unitUid'].every(key =>
      typeof target[key] === 'string' && target[key].length)) fail('INVALID_AUDIO_SCOPE', 'Capture the Workspace, Card and Unit identities');
    const doc = resolveTextLibraryDocumentTree(snapshot, target.workspaceId);
    const block = doc?.blocks.find(card => card.id === target.cardId && card.uid === target.cardUid);
    const unit = block?.units?.find(item => item.id === target.unitId && item.uid === target.unitUid);
    if (!doc || doc.uid !== target.workspaceUid || !unit) fail('OUT_OF_SCOPE', 'Full Unit requires the captured Workspace, Card and Unit');
    return { doc, block, unit };
  };
  const unitReadContext = ({ target, signal, isCurrent, expectedRevision }) => {
    if (typeof isCurrent !== 'function') fail('INVALID_AUDIO_SCOPE', 'Full Unit requires current ownership');
    const snapshot = getSnapshot();
    const revision = coverageRevision;
    const combined = signal ? AbortSignal.any([signal, lifetime.signal]) : lifetime.signal;
    const assertScope = () => {
      checkCancelled(combined);
      assertCurrent();
      assertReadable();
      if (getSnapshot() !== snapshot || coverageRevision !== revision || !isCurrent()
        || (expectedRevision !== undefined && expectedRevision !== getRevision())) {
        fail('STALE_RESULT', 'Full Unit source or ownership changed');
      }
    };
    assertScope();
    return {
      verify: async () => {
        assertScope();
        await verifyRead(snapshot, revision);
        assertScope();
      },
      ...unitScope(snapshot, target), snapshot, signal: combined, assertCurrent: assertScope,
      read: async entry => {
        assertScope();
        const { result } = await readVerifiedBinding(entry, snapshot, readBookAudioBinding);
        assertScope();
        return result;
      }
    };
  };
  return {
    name: staging.name,
    get pending() { return busy(); },
    whenIdle(listener) {
      idleListeners.add(listener);
      notifyIdle();
      return () => idleListeners.delete(listener);
    },
    get touched() { return touched; },
    submit: (items, { signal } = {}) => perform(items, signal, false),
    generate: (items, { signal } = {}) => perform(items, signal, true),
    generateSequence: (items, options) => generateSequence(items, options),
    previewGenerateMissing,
    executeGenerateMissing,
    previewGenerationBatch,
    previewHolderBatch,
    executeGenerationBatch,
    previewPackageAdoption,
    confirmPackageAdoption,
    exportNormal: (options = {}) => {
      const packageContext = options?.packageContext != null
        ? structuredClone({
          workspaceUid: options.packageContext.workspaceUid,
          packageId: options.packageContext.packageId,
          revision: options.packageContext.revision
        })
        : null;
      return exportAudio({ ...options, packageContext }, exportBookNormalAudio);
    },
    verifyCoverage: options => exportAudio(options, verifyBookAudioCoverage),
    cancelPendingUnitComposition: unitCache.cancelPending,
    async prepareFullUnit({ target, channel, options, signal, isCurrent } = {}) {
      assertCurrent();
      if (!['text', 'meaning'].includes(channel)) fail('INVALID_AUDIO_SCOPE', 'Choose a Unit audio channel');
      if (preparingUnit) return { status: 'resource-limit' };
      preparingUnit = true;
      try {
        const scope = unitReadContext({ target, signal, isCurrent });
        const prepared = await prepareBookFullUnitPlayback({ ...scope, channel, options, cache: unitCache });
        await scope.verify();
        scope.assertCurrent();
        if (prepared.status !== 'ready') return prepared;
        return { ...prepared, verify: scope.verify, acquire() {
          try { scope.assertCurrent(); } catch { return null; }
          return prepared.acquire();
        }, isCurrent() {
          try { scope.assertCurrent(); return true; } catch { return false; }
        } };
      } catch (error) {
        if (['AUDIO_CANCELLED', 'STALE_RESULT', 'REFRESH_REQUIRED', 'AUDIO_CONNECTION_CLOSED'].includes(error.code)) return { status: 'discarded' };
        if (error.code === 'AUDIO_BUSY') return { status: 'busy' };
        if (error.code === 'INVALID_AUDIO_REFERENCES') return { status: 'unverified' };
        throw error;
      } finally { preparingUnit = false; }
    },
    async verifyFullUnitEligibility({ target, channels = ['text', 'meaning'], optionsByChannel, expectedRevision, signal, isCurrent } = {}) {
      if (!Number.isSafeInteger(expectedRevision) || !Array.isArray(channels) || !channels.length
        || new Set(channels).size !== channels.length || channels.some(channel => !['text', 'meaning'].includes(channel))) {
        fail('INVALID_AUDIO_SCOPE', 'Capture the current Text revision and Unit channels');
      }
      const scope = unitReadContext({ target, signal, isCurrent, expectedRevision });
      const rows = [];
      const verify = async (selector, input) => {
        try { return await selector(input); }
        catch (error) {
          if (error.code !== 'INVALID_AUDIO_REFERENCES') throw error;
          return { status: 'unverified' };
        }
      };
      for (const channel of channels) {
        const { preferences = {}, audioSourceMode, globalRate, globalPlaybackOrder, globalRecordedPins, packageContext } = optionsByChannel?.[channel] ?? {};
        const options = structuredClone({ preferences, audioSourceMode, globalRate, globalPlaybackOrder, globalRecordedPins, packageContext });
        if (packageContext !== undefined && !getBookPackageContext(scope.doc, options)) {
          fail('STALE_AUDIO_PACKAGE', 'The selected package revision is no longer available for this Unit');
        }
        const input = { ...scope, channel, options };
        const runtime = await verify(selectBookUnitRuntimeInputs, input);
        const listeningZip = await verify(verifyBookUnitListeningZipEligibility, input);
        scope.assertCurrent();
        rows.push({ channel, runtime, listeningZip });
      }
      await scope.verify();
      scope.assertCurrent();
      return { target: { ...target }, revision: expectedRevision, coverageRevision, rows };
    },
    async verifyProfileCatalog({ scope, optionsByChannel, expectedRevision, signal, isCurrent, firstPlayable } = {}) {
      assertCurrent();
      assertReadable();
      if (!Number.isSafeInteger(expectedRevision) || typeof isCurrent !== 'function') {
        fail('INVALID_AUDIO_SCOPE', 'Capture the connected Text revision and current profile scope before verifying profiles.');
      }
      const capturedCoverageRevision = coverageRevision;
      const assertScope = () => {
        assertCurrent();
        assertReadable();
        if (expectedRevision !== getRevision() || capturedCoverageRevision !== coverageRevision || !isCurrent()) {
          fail('STALE_RESULT', 'The profile catalog scope or options changed during verification.');
        }
      };
      assertScope();
      const captured = structuredClone({ scope, optionsByChannel });
      const result = await exportAudio({ ...captured, signal }, async input => {
        assertScope();
        return verifyBookRecordedProfileCatalog({ ...input, firstPlayable, read: async (...args) => {
          assertScope();
          const verified = await input.read(...args);
          assertScope();
          return verified;
        } });
      });
      assertScope();
      return { ...result, revision: expectedRevision, coverageRevision: capturedCoverageRevision };
    },
    getCoverageRevision: () => coverageRevision,
    subscribeCoverage(listener) {
      coverageListeners.add(listener);
      return () => coverageListeners.delete(listener);
    },
    invalidateCoverage,
    // Passive coverage verifies committed bindings and bytes without reserving
    // the write lock or replacing the snapshot as a side effect of reading.
    verifyRead,
    async readCoverage(entry, snapshot) {
      const { result } = await readVerifiedBinding(entry, snapshot, readBookSplitCoverageBinding);
      return result.status;
    },
    exportPortable: options => exportAudio(options, exportBookPortableAudio),
    exportPackagePortable: ({ scope, packages, includeAudio, includeAlternates, preferences, signal } = {}) => {
      const edgeVoices = Array.isArray(preferences?.edgeVoices) ? preferences.edgeVoices.map(({ id, available, unavailable }) =>
        ({ id, available, unavailable })) : [];
      const capture = structuredClone({ scope, packages, includeAudio, includeAlternates, preferences: { edgeVoices } });
      return exportAudio({ ...capture, signal }, exportBookPackagePortable);
    },
    previewPackagePortable,
    confirmPackagePortable,
    importPortable: (files, options) => {
      assertCurrent();
      assertWritable();
      const signal = options?.signal ? AbortSignal.any([options.signal, lifetime.signal]) : lifetime.signal;
      return importBookPortableAudio({ ...options, files, signal, snapshot: getSnapshot(),
        publish: (items, expected, proofs) => perform(items, signal, false, { snapshot: expected, proofs }) });
    },
    async recover() {
      if ((await staging.listJobs()).every(job => ['committed', 'precommit-failed'].includes(job?.status))) return loadState();
      return guarded(() => recover({ inspectAll: true }));
    },
    repair: (entry, blob) => guarded(async () => {
      const requested = structuredClone(entry);
      const loaded = await loadState();
      const binding = readBookAudioBinding(loaded.snapshot, requested);
      if (binding.status !== 'bound') fail('AUDIO_REPAIR_UNAVAILABLE', 'Only an existing committed audio proof can be repaired');
      if ((await staging.read(requested.fingerprint, binding.binary)).status === 'ready') {
        invalidateCoverage();
        return { status: 'ready' };
      }
      const binary = await validateBookAudioBytes(blob, binding.binary.format);
      if (!same(binary, binding.binary)) fail('AUDIO_REPAIR_BYTES_REQUIRED', 'Repair requires bytes matching the committed SHA-256 digest');
      if ((await loadState()).snapshotFingerprint !== loaded.snapshotFingerprint) fail('STALE_RESULT', 'The repair target changed before byte restoration');
      await staging.restoreExactBytes(requested.fingerprint, binary, blob);
      if ((await staging.read(requested.fingerprint, binary)).status !== 'ready') fail('AUDIO_READBACK_FAILED', 'Repaired audio failed verification');
      invalidateCoverage();
      return { status: 'repaired' };
    }),
    planIdleRecordings: urls.planIdle,
    usage: () => ({ recordings: urls.usage(), units: unitCache.usage() }),
    getPlaybackReadStamp() {
      assertCurrent();
      assertReadable();
      return getSnapshot();
    },
    // A private review never hands out a URL or bytes. Certify the complete
    // result after its last read, and never share this cache across reviews.
    async reviewRecordings(assess, signal) {
      const snapshot = getSnapshot();
      const revision = coverageRevision;
      const evidence = new Map();
      const rows = await assess(async entry => {
        signal?.throwIfAborted();
        const key = canonicalJsonStringify([entry.target, entry.descriptor, entry.fingerprint]);
        if (!evidence.has(key)) {
          const { result } = await readVerifiedBinding(entry, snapshot);
          evidence.set(key, { status: result.status });
        }
        return evidence.get(key);
      });
      signal?.throwIfAborted();
      await verifyRead(snapshot, revision);
      signal?.throwIfAborted();
      return rows;
    },
    async readRuntime(entry, { withUrl = true } = {}) {
      assertCurrent();
      assertReadable();
      const captured = getSnapshot();
      const revision = coverageRevision;
      const { binding, result } = await readVerifiedBinding(entry, captured);
      const verify = () => verifyRead(captured, revision);
      try { await verify(); }
      catch (error) {
        if (error.code === 'STALE_RESULT') return { status: 'stale', reason: error.code };
        throw error;
      }
      assertCurrent();
      assertReadable();
      if (captured !== getSnapshot() || revision !== coverageRevision) return { status: 'stale' };
      if (result.status !== 'ready') return result;
      return { status: 'ready', verify, ...(withUrl ? {
        acquire: urls.prepare(result.id, result.blob),
        ...(!readCurrent ? { url: urls.get(result.id, result.blob) } : {})
      } : {}), binary: binding.binary, id: result.id,
        variantId: binding.variantId, trustedComposition: binding.trustedComposition };
    },
    dispose() {
      disposed = true;
      lifetime.abort();
      unitCache.dispose();
      coverageListeners.clear();
      idleListeners.clear();
      urls.dispose();
    }
  };
};
