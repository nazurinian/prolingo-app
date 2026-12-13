// Imported explicitly by the B1-A runner from the standalone Lab page.
import { createKokoroWebAdapter } from '../services/audio/voiceEngines/kokoroWebAdapter.js';
import { KOKORO_MODEL_ID, KOKORO_PROFILES } from '../services/audio/voiceEngines/kokoroLabProfiles.js';

const elapsed = start => Math.round(performance.now() - start);

function encodeMonoWav(samples, sampleRate) {
  if (!(samples instanceof Float32Array) || samples.length === 0 || sampleRate !== 24000) {
    throw new Error('Expected non-empty 24 kHz float PCM from Kokoro.');
  }
  const pcmBytes = samples.length * 2;
  const wave = new Uint8Array(44 + pcmBytes);
  const header = new DataView(wave.buffer);
  for (const [offset, label] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']]) {
    wave.set(new TextEncoder().encode(label), offset);
  }
  header.setUint32(4, wave.length - 8, true);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  header.setUint32(40, pcmBytes, true);
  let peak = 0;
  let clippedSamples = 0;
  let energy = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const sample = samples[index];
    if (!Number.isFinite(sample)) throw new Error('Non-finite PCM sample.');
    if (Math.abs(sample) > 1) clippedSamples += 1;
    const bounded = Math.max(-1, Math.min(1, sample));
    const value = Math.round(bounded * (bounded < 0 ? 32768 : 32767));
    const normalized = value / 32768;
    peak = Math.max(peak, Math.abs(normalized));
    energy += normalized ** 2;
    header.setInt16(44 + index * 2, value, true);
  }
  if (!peak) throw new Error('Encoded WAV is silent.');
  return { wave, peak, rms: Math.sqrt(energy / samples.length), clippedSamples };
}

export function createBenchmarkSession(profile, { diskAssets = false } = {}) {
  const engine = createKokoroWebAdapter({ profile, diskAssets, ...(diskAssets && {
    workerFactory: () => new Worker('/voice-api/kokoro-worker/kokoroVoice.worker.js', { type: 'module' })
  }) });
  const decoder = new OfflineAudioContext(1, 1, 24000);
  const modelUrl = `https://huggingface.co/${KOKORO_MODEL_ID}/resolve/main/onnx/${KOKORO_PROFILES[profile].modelFile}`;

  const cachedWeights = async () => {
    if (diskAssets || !await caches.has('transformers-cache')) return false;
    return Boolean(await (await caches.open('transformers-cache')).match(modelUrl));
  };

  const load = async () => {
    const weightsCachedBefore = await cachedWeights();
    const alreadyLoaded = engine.isLoaded();
    const start = performance.now();
    const worker = await engine.load();
    const loadMs = elapsed(start);
    return { loadMs, worker, alreadyLoaded, weightsCachedBefore, weightsCachedAfter: await cachedWeights() };
  };

  const generate = async ({ text, voiceId }, signal) => {
    if (!engine.isLoaded()) throw new Error('Load the model explicitly before benchmarking.');
    const requestStart = performance.now();
    let received;
    let chunk;
    for await (const next of engine.stream({ text, voiceId, signal, mode: 'generate' })) {
      if (chunk) throw new Error('Expected one PCM payload per target.');
      received = elapsed(requestStart);
      chunk = next;
    }
    signal?.throwIfAborted();
    if (!chunk) throw new Error('No PCM output from the one-shot request.');
    const generationWallMs = elapsed(requestStart);
    const { wave, peak, rms, clippedSamples } = encodeMonoWav(chunk.samples, chunk.sampleRate);
    const decoded = await decoder.decodeAudioData(wave.buffer.slice(0));
    if (decoded.length !== chunk.samples.length || decoded.sampleRate !== chunk.sampleRate || decoded.numberOfChannels !== 1) {
      throw new Error('Browser WAV decode differs from source PCM.');
    }
    const firstPlayableMs = elapsed(requestStart);
    const audioMs = decoded.duration * 1000;
    return {
      wave: wave.toBase64(), sampleRate: decoded.sampleRate, frames: decoded.length, audioMs,
      workerMs: chunk.generationMs, generationWallMs, receivedMs: received, firstPlayableMs,
      rtf: chunk.generationMs / audioMs, bytes: wave.length, peak, rms, clippedSamples
    };
  };

  const release = () => {
    const start = performance.now();
    engine.dispose();
    return { callMs: elapsed(start), adapterReadyAfterRelease: engine.isLoaded() };
  };

  const checkCancellation = async target => {
    const controller = new AbortController();
    const cancelled = generate(target, controller.signal);
    // Yield a task after dispatching the inference request.
    const timeout = setTimeout(() => controller.abort(), 0);
    try {
      await cancelled;
      return { state: 'completed-before-cancel' };
    } catch (error) {
      if (error.name !== 'AbortError') throw error;
      return { state: 'aborted', outputPublished: false };
    } finally {
      clearTimeout(timeout);
    }
  };

  return { load, generate, release, checkCancellation, probe: engine.probeWebGPU };
}
