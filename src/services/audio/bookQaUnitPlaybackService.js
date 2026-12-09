import { BOOK_AUDIO_MAX_ITEMS, bookAudioError, isBookBodyAudioCard, readBookAudioBinding } from '../../domain/text/bookQaAudioDomain.js';
import { getBookBodyGenerationRequests, getBookSplitPlaybackRequests, projectBookBodyAudioDocument,
  resolveBookBodyRecordedPreferences } from '../../domain/text/bookQaBodyAudioDomain.js';
import { getBookRecordedProfileFromDescriptor, getBookRecordedProfileKey } from '../../domain/text/bookQaRecordedProfileDomain.js';
import { canonicalJsonStringify } from '../../domain/text/textCanonicalFingerprintDomain.js';
import { resolveTextStructuredEffectivePlaybackRate } from '../../domain/text/textStructuredPlaybackRateProfileDomain.js';
import { inspectBookSplitAudioDuration } from './bookQaAudioBytes.js';
import { findBookUnitCompositionInputs } from './bookNormalAudioService.js';
import { buildDerivedTextFullAudioWav } from './textStructuredFullAudioExportService.js';
import { getBookPackageContext, resolveBookPackageSlot } from '../../domain/text/bookQaAudioPackageDomain.js';

export const BOOK_UNIT_RUNTIME_LIMITS = Object.freeze({
  inputs: BOOK_AUDIO_MAX_ITEMS, encodedBytes: 16 * 1024 ** 2, maxDuration: 120, sampleRate: 48000, channels: 1,
  outputBytes: 44 + 120 * 48000 * 2
});
const limit = BOOK_UNIT_RUNTIME_LIMITS;

export const selectBookUnitRuntimeInputs = async ({ snapshot, doc, block, unit, channel, options = {}, read, assertCurrent,
  retainBlobs = false, resolveRate = resolveTextStructuredEffectivePlaybackRate, inspectDuration = inspectBookSplitAudioDuration }) => {
  assertCurrent();
  if (!isBookBodyAudioCard(block) || !unit.uid) return { status: 'out-of-scope' };
  const segments = unit.segments.filter(segment => segment[channel]?.trim());
  if (!segments.length) return { status: 'no-content' };
  const context = getBookPackageContext(doc, options);
  if (context ? context.playback?.source === 'tts-only' : options.audioSourceMode === 'tts-only') return { status: 'source-disabled' };
  if (segments.length > limit.inputs) return { status: 'resource-limit' };
  const owner = projectBookBodyAudioDocument(doc, block.blockType);
  const packageSlots = context ? segments.map(segment => resolveBookPackageSlot(doc, block, segment, channel, 'split', options)) : null;
  const rates = new Set(segments.map((segment, index) => packageSlots ? packageSlots[index].rate
    : resolveRate({ documentTree: owner, block, segment, channel,
    globalRate: options.globalRate, respectConversationSync: block.blockType === 'conversation' })));
  if (rates.size !== 1) return { status: 'unequal-speed' };

  const inputs = [], profiles = new Map();
  let encodedBytes = 0, duration = 0;
  for (const [index, segment] of segments.entries()) {
    const requests = getBookSplitPlaybackRequests(doc, block, segment, channel, options);
    if (!requests.length) {
      const selection = resolveBookBodyRecordedPreferences(doc, block, segment, channel, options);
      return { status: selection.selected.length ? 'incompatible-recording' : 'unavailable-recording',
        segmentId: segment.id, reason: selection.selected[0]?.status ?? 'no-pin' };
    }
    const slot = packageSlots?.[index];
    const exactCount = slot?.local[0]?.status === 'compatible' ? 1 : 0;
    const mustDeferAlternatives = slot && requests.length > exactCount && (slot.versioned || slot.policy[0] !== 'alternative-local');
    const eligibleRequests = mustDeferAlternatives ? requests.slice(0, exactCount) : requests;
    let selected = null, bindingFailure, byteFailure;
    for (const entry of eligibleRequests) {
      assertCurrent();
      const binding = readBookAudioBinding(snapshot, entry);
      if (binding.status !== 'bound') { bindingFailure ??= binding.status; continue; }
      if (encodedBytes + binding.binary.bytes > limit.encodedBytes) return { status: 'resource-limit', segmentId: segment.id };
      const result = await read(entry);
      assertCurrent();
      if (result.status !== 'ready') { byteFailure ??= result.status; continue; }
      selected = { entry, binary: binding.binary, blob: result.blob };
      break;
    }
    if (!selected) return { status: 'unavailable-recording', segmentId: segment.id,
      reason: mustDeferAlternatives ? 'higher-priority-tts' : byteFailure ?? bindingFailure };
    encodedBytes += selected.binary.bytes;
    // Inspect the already verified frames before decoding so long inputs never
    // enter the runtime WAV decoder. Browser output has its own duration fence.
    try { duration += await inspectDuration(selected.blob); }
    catch { return { status: 'unavailable-recording', segmentId: segment.id, reason: 'invalid-binary' }; }
    assertCurrent();
    if (duration > limit.maxDuration) return { status: 'resource-limit', segmentId: segment.id };
    const profile = getBookRecordedProfileFromDescriptor(selected.entry.descriptor);
    profiles.set(getBookRecordedProfileKey(profile), profile);
    inputs.push({ segmentUid: segment.uid, fingerprint: selected.entry.fingerprint, binary: selected.binary,
      ...(retainBlobs ? { blob: selected.blob } : {}) });
  }
  return { status: 'eligible', rate: [...rates][0], profiles: [...profiles.values()], inputs,
    encodedBytes, duration, outputBudget: limit.outputBytes };
};

export const bookUnitRuntimeCacheKey = ({ doc, block, unit, channel, inputs }) =>
  canonicalJsonStringify(['book-unit-mono-pcm16-48000-v1', doc.uid, block.uid, unit.uid, channel,
    inputs.map(({ segmentUid, fingerprint, binary }) => [segmentUid, fingerprint, binary])]);

export const prepareBookFullUnitPlayback = async ({ cache, signal, ...scope }) => {
  const selection = await selectBookUnitRuntimeInputs({ ...scope, retainBlobs: true });
  scope.assertCurrent();
  if (selection.status !== 'eligible') return selection;
  const { rate, profiles, inputs, outputBudget } = selection;
  const prepared = await cache.prepare(bookUnitRuntimeCacheKey({ ...scope, inputs }), outputBudget, async buildSignal => {
    const output = await buildDerivedTextFullAudioWav({
      blobs: inputs.map(input => input.blob), sampleRate: limit.sampleRate, mono: true, maxDuration: limit.maxDuration, signal: buildSignal,
      checkOutputSize(size) {
        if (size > outputBudget) throw bookAudioError('UNIT_RESOURCE_LIMIT', 'Runtime Unit WAV exceeds its reserved budget');
      }
    });
    scope.assertCurrent();
    if (output.sampleRate !== limit.sampleRate || output.channels !== limit.channels || output.segmentCount !== inputs.length) {
      throw bookAudioError('INVALID_UNIT_COMPOSITION', 'Runtime Unit WAV does not match its input contract');
    }
    return output.blob;
  }, signal);
  scope.assertCurrent();
  return prepared.status === 'ready' ? { ...prepared, rate, profiles } : prepared;
};

// Use the existing ZIP selector with the same current-generation request and
// committed proofs. Its 1× rule remains independent of runtime source policy.
export const verifyBookUnitListeningZipEligibility = async ({ snapshot, doc, block, unit, channel, options, read, signal }) => {
  const current = new Map();
  const packageContext = getBookPackageContext(doc, options);
  for (const segment of unit.segments) {
    const [entry] = getBookBodyGenerationRequests(doc, block, channel, { segment, options, coverage: Boolean(packageContext) });
    if (!entry) continue;
    const binding = readBookAudioBinding(snapshot, entry);
    if (binding.status === 'bound') current.set(segment.uid, { entry, binary: binding.binary, ref: { fingerprint: entry.fingerprint } });
  }
  const entries = new Map([...current.values()].map(row => [row.ref.fingerprint, row.entry]));
  const { status } = await findBookUnitCompositionInputs({ doc, block, unit, channel, signal,
    ...(packageContext ? { resolveRate: () => 1 } : {}),
    currentSplit: uid => current.get(uid),
    readExact: async fingerprint => {
      const result = await read(entries.get(fingerprint));
      return { status: result.status, result: {} };
    }
  });
  return { status };
};
