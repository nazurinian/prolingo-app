// ProLingo AI Voice v0.2 — dedicated experimental Web Worker.
// Do not import this worker from App.jsx or the P9 player.
import { KOKORO_MODEL_ID, KOKORO_MODEL_REVISION, KOKORO_PROFILES } from './kokoroLabProfiles.js';

let tts = null;
let loader = null;
let kokoro = null;
let loadedProfile = null;
let diskRuntime = null;
let loadCount = 0;
const cancelled = new Set();

const notify = (message, transfer = []) => self.postMessage(message, transfer);
const toError = error => error instanceof Error ? error.message : String(error);

function useVerifiedDiskAssets() {
  const assetRoot = new URL(`/voice-api/kokoro/${KOKORO_MODEL_REVISION}/`, self.location.origin);
  const upstreamPrefix = `/${KOKORO_MODEL_ID}/resolve/main/`;
  const originalFetch = self.fetch.bind(self);
  self.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, self.location.href);
    if (url.origin === 'https://huggingface.co' && url.pathname.startsWith(upstreamPrefix)) {
      return originalFetch(new URL(url.pathname.slice(upstreamPrefix.length), assetRoot), init);
    }
    if (url.origin === self.location.origin) return originalFetch(input, init);
    throw Error('Kokoro Studio uses verified local assets only.');
  };
  // The library uses upstream-shaped cache keys. Bypass those entries in the
  // Studio worker so stale or unrelated browser assets cannot override disk.
  Object.defineProperty(self, 'caches', { value: { open: async () => ({
    match: async () => undefined, put: async () => {}
  }) } });
  return new URL('runtime/', assetRoot).href;
}

// No model download: probe WebGPU in the same Worker used for inference.
// A supported adapter does not guarantee successful FP32 model allocation.
async function probeWebGPU() {
  if (!self.isSecureContext) return {
    supported: false, reason: 'WebGPU membutuhkan HTTPS atau localhost (secure context).'
  };
  const gpu = self.navigator?.gpu;
  if (!gpu) return {
    supported: false, reason: 'navigator.gpu tidak tersedia di Worker pada browser/perangkat ini.'
  };
  let adapter;
  try {
    adapter = await gpu.requestAdapter();
  } catch (error) {
    return { supported: false, reason: 'requestAdapter gagal: ' + toError(error) };
  }
  if (!adapter) return {
    supported: false, reason: 'requestAdapter mengembalikan null (GPU tidak tersedia/diizinkan).'
  };
  return {
    supported: true,
    reason: 'WebGPU adapter tersedia di Worker; belum menguji memori/model.',
    shaderF16: Boolean(adapter.features?.has?.('shader-f16')),
    maxBufferMB: Number.isFinite(adapter.limits?.maxBufferSize)
      ? Math.round(adapter.limits.maxBufferSize / 1048576) : null,
    adapterInfo: adapter.info ? {
      vendor: adapter.info.vendor,
      architecture: adapter.info.architecture,
      description: adapter.info.description,
      isFallbackAdapter: adapter.info.isFallbackAdapter
    } : null
  };
}

async function loadModel(id, profile = 'wasm-q8', diskAssets = false) {
  const selected = Object.hasOwn(KOKORO_PROFILES, profile) ? KOKORO_PROFILES[profile] : null;
  if (!selected) throw new Error('Profil Kokoro tidak tersedia.');
  if (loader && loadedProfile !== profile) {
    throw new Error('Model lain sedang dimuat. Ganti profil melalui tombol pilihan di lab.');
  }
  if (!loader) {
    loadedProfile = profile;
    loader = (async () => {
      if (selected.device === 'webgpu') {
        const check = await probeWebGPU();
        if (!check.supported) throw new Error(check.reason);
      }
      const importStart = performance.now();
      if (diskAssets) {
        diskRuntime ??= useVerifiedDiskAssets();
        kokoro ??= await import(/* @vite-ignore */ new URL('kokoro.web.js', diskRuntime).href);
        kokoro.env.wasmPaths = diskRuntime;
      } else {
        kokoro ??= await import('kokoro-js');
      }
      const sessionStart = performance.now();
      loadCount += 1;
      tts = await kokoro.KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
        dtype: selected.dtype,
        device: selected.device,
        progress_callback: detail => notify({ type: 'progress', id, detail })
      });
      return {
        loadCount,
        runtimeImportMs: Math.round(sessionStart - importStart),
        sessionInitMs: Math.round(performance.now() - sessionStart)
      };
    })().catch(error => {
      loader = null;
      tts = null;
      loadedProfile = null;
      throw error;
    });
  }
  return loader;
}

function emitAudio(id, text, rawAudio, generationMs) {
  if (cancelled.has(id)) return;
  const samples = Float32Array.from(rawAudio.audio);
  notify({
    type: 'chunk',
    id,
    text,
    samples,
    sampleRate: rawAudio.sampling_rate,
    generationMs: Math.round(generationMs),
    durationMs: Math.round(samples.length / rawAudio.sampling_rate * 1000)
  }, [samples.buffer]);
}

async function processMessage(message) {
  const { type, id, text = '', voiceId = 'bf_emma', profile = 'wasm-q8' } = message;
  try {
    if (type === 'probe-webgpu') {
      notify({ type: 'probe', id, detail: await probeWebGPU() });
      return;
    }
    if (type === 'load') {
      const metrics = await loadModel(id, profile, message.diskAssets === true);
      notify({ type: 'ready', id, profile, metrics });
      return;
    }
    if (type !== 'generate' && type !== 'stream') return;
    await loadModel(id, profile);
    if (cancelled.has(id)) return;
    const generationStart = performance.now();
    let lastChunkAt = generationStart;

    if (type === 'generate') {
      const audio = await tts.generate(text, { voice: voiceId });
      const now = performance.now();
      emitAudio(id, text, audio, now - lastChunkAt);
      lastChunkAt = now;
    } else {
      // A plain string can leave kokoro-js 1.2.1 awaiting more text forever.
      // A closed splitter makes the last segment and final completion deterministic.
      const splitter = new kokoro.TextSplitterStream();
      splitter.push(text);
      splitter.close();
      for await (const segment of tts.stream(splitter, { voice: voiceId })) {
        if (cancelled.has(id)) break;
        const now = performance.now();
        emitAudio(id, segment.text, segment.audio, now - lastChunkAt);
        lastChunkAt = now;
      }
    }
    if (!cancelled.has(id)) notify({ type: 'done', id, totalGenerationMs: Math.round(performance.now() - generationStart) });
  } catch (error) {
    if (!cancelled.has(id)) notify({ type: 'error', id, message: toError(error) });
  } finally {
    cancelled.delete(id);
  }
}

self.addEventListener('message', event => {
  const message = event.data || {};
  if (message.type === 'cancel') {
    cancelled.add(message.id);
    return;
  }
  void processMessage(message);
});
