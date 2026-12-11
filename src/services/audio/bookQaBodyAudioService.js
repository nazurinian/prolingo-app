import { isBookBodyAudioCard, readBookAudioBinding, resolveBookAudioTarget } from '../../domain/text/bookQaAudioDomain.js';
import { getBookFullPlaybackRequests, getBookSplitPlaybackRequests, planBookConversationFullGeneration,
  resolveBookFullCardMediaRate } from '../../domain/text/bookQaBodyAudioDomain.js';
import { buildTextStructuredFullRepresentation } from '../../domain/text/textStructuredSplitFullDomain.js';
import { getBookPackageContext } from '../../domain/text/bookQaAudioPackageDomain.js';
import { getBookRecordedProfileFromDescriptor, getBookRecordedProfileKey } from '../../domain/text/bookQaRecordedProfileDomain.js';

export const readBoundBookAudioBytes = async (snapshot, entry, binding, read) => {
  if (binding.trustedComposition) {
    for (const input of resolveBookAudioTarget(snapshot, entry).dependencies) {
      const source = await read(input.fingerprint, input.binary);
      if (source.status !== 'ready') return { status: 'unavailable-composition-input' };
    }
  }
  return read(entry.fingerprint, binding.binary);
};

export const readBookBodyAvailability = async (audio, snapshot, entry, options) => {
  const binding = readBookAudioBinding(snapshot, entry);
  if (binding.status !== 'bound') return binding;
  if (entry.descriptor.engine === 'derived' && !binding.trustedComposition) return { status: 'legacy-unverified' };
  return audio.readRuntime(entry, options);
};

const readFailureStatus = code => ({
  INVALID_AUDIO_REFERENCES: 'corrupt', STALE_RESULT: 'stale', AUDIO_BUSY: 'busy', REFRESH_REQUIRED: 'reconciliation-required',
  AUDIO_RECONCILIATION_REQUIRED: 'reconciliation-required', AUDIO_CONNECTION_CLOSED: 'stale'
})[code] ?? 'read-failed';

export const findBookBodyRuntime = async (audio, snapshot, requests, onUnavailable) => {
  for (const request of requests) {
    let runtime;
    try {
      runtime = await readBookBodyAvailability(audio, snapshot, request);
    } catch (error) { runtime = { status: readFailureStatus(error.code), reason: error.code }; }
    if (runtime.status === 'ready') return { request, runtime: { ...runtime, renderFingerprint: request.fingerprint } };
    onUnavailable?.(runtime);
    if (['busy', 'reconciliation-required'].includes(runtime.status) && runtime.reason) return null;
  }
  return null;
};

export const canStartVerifiedBookAudio = (snapshot, request, runtime) => {
  if (!snapshot || !request || !runtime?.binary) return false;
  let binding;
  try { binding = readBookAudioBinding(snapshot, request); }
  catch (error) {
    if (error.code !== 'INVALID_AUDIO_REFERENCES') throw error;
    return false;
  }
  return binding.status === 'bound'
    && ['digest', 'format', 'bytes', 'sampleRate'].every(field => binding.binary[field] === runtime.binary[field])
    && (request.descriptor.engine !== 'derived' || binding.trustedComposition);
};

export const prepareBookFullPlayback = async ({ audio, snapshot, document, block, channel, options, fallback, stillCurrent, hasExplicitOverride }) => {
  const context = getBookPackageContext(document, options);
  if (!isBookBodyAudioCard(block) || (!context && options.audioSourceMode === 'tts-only')) return fallback;
  // Retain the established Paragraph Full fallback. Any verified Split input
  // selects the per-Sentence fallback path; all-TTS stays a whole-card read.
  const resolveFallback = async () => {
    if (context) return block.segments.filter(segment => segment[channel]?.trim()).map(segment => ({
      type: 'split-tts', segmentId: segment.id, content: segment[channel], channel
    }));
    if (block.blockType !== 'paragraph' || options.audioSourceMode === 'tts-only') return fallback.steps;
    const steps = [];
    let anyRecorded = false;
    for (const segment of block.segments) {
      if (!segment[channel]?.trim()) continue;
      // The first verified recording settles the Full-versus-Split decision.
      // Later Sentences still verify through the session lookahead or on demand.
      const checked = !anyRecorded;
      const split = checked
        ? await findBookBodyRuntime(audio, snapshot, getBookSplitPlaybackRequests(document, block, segment, channel, options))
        : null;
      if (!stillCurrent()) return [];
      anyRecorded ||= Boolean(split);
      steps.push({ type: split ? 'split-local' : 'split-tts', segmentId: segment.id, content: segment[channel], channel,
        ignoreSegmentVoiceOverride: true, ...(checked ? { bookRuntime: split, bookReadStamp: snapshot } : {}) });
    }
    return anyRecorded ? steps : fallback.steps;
  };
  if (context?.recipe.recipeVersion === 2 && block.blockType === 'paragraph') {
    const { content } = buildTextStructuredFullRepresentation({ block, channel });
    return content ? { steps: [{ type: 'full-tts', channel, blockId: block.id, segmentId: null, content,
      presetFull: true, resolveFallback }] } : { steps: [] };
  }
  if (context?.recipe.recipeVersion === 2 && block.blockType === 'conversation'
    && block.segments.some(segment => segment[channel]?.trim() && hasExplicitOverride?.(segment))) {
    return { steps: await resolveFallback() };
  }
  const rate = resolveBookFullCardMediaRate(document, block, channel, options);
  const requests = block.blockType === 'conversation' && rate === null ? [] : getBookFullPlaybackRequests(document, block, channel, options);
  const ready = await findBookBodyRuntime(audio, snapshot, requests);
  if (!stillCurrent()) return { steps: [] };
  if (!ready) return { ...fallback, steps: await resolveFallback() };
  const { request, runtime } = ready;
  let profiles;
  if (context) {
    const entries = request.descriptor.engine === 'derived'
      ? planBookConversationFullGeneration(document, block, channel, options).inputs : [request];
    profiles = [...new Map(entries.map(entry => getBookRecordedProfileFromDescriptor(entry.descriptor))
      .filter(Boolean).map(profile => [getBookRecordedProfileKey(profile), profile])).values()];
  }
  return { steps: [{
    type: 'full-local', channel, blockId: block.id, segmentId: null,
    content: buildTextStructuredFullRepresentation({ block, channel }).content,
    runtimeFull: { request, runtime, rate, profiles, profile: request.descriptor, artifact: { descriptor: request.descriptor } },
    resolveFallback
  }] };
};
