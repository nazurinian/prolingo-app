import { createBenchmarkSession } from '../../../src/ai-voice-lab/benchmarkSession.js';

export async function api(path, data, { method, raw, signal } = {}) {
  const parameters = { method: method ?? (data === undefined ? 'GET' : 'POST'), signal };
  if (data !== undefined) {
    parameters.headers = { 'X-Voice-Studio': '1', 'Content-Type': raw ? 'application/zip' : 'application/json' };
    parameters.body = raw ? data : JSON.stringify(data);
  }
  const response = await fetch('/voice-api' + path, parameters);
  const json = await response.json();
  if (!response.ok) throw Error(json.error || 'Research request failed.');
  return json;
}

const hfRoot = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/';
const modelFiles = {
  'webgpu-fp32': ['model.onnx', '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb'],
  'wasm-q8': ['model_quantized.onnx', 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478']
};
const keyFor = (profile, revision = 'main') => `${hfRoot}${revision}/onnx/${modelFiles[profile][0]}`;
export const cachedModels = async configurations => {
  if (!globalThis.caches || !await caches.has('transformers-cache')) return [];
  const cache = await caches.open('transformers-cache');
  const states = await Promise.all(configurations.filter(model => Object.hasOwn(modelFiles, model.profile))
    .map(async model => await cache.match(keyFor(model.profile)) ? model.id : null));
  return states.filter(Boolean);
};

export async function installBrowser(model) {
  const response = await fetch(keyFor(model.profile, model.revision), { signal: AbortSignal.timeout(240000) });
  if (!response.ok || !response.body) throw Error(`Model file request failed (HTTP ${response.status}).`);
  const bytes = new Uint8Array(model.modelBytes);
  let offset = 0;
  for await (const chunk of response.body) {
    if (offset + chunk.length > bytes.length) throw Error('Model exceeded its reviewed byte size.');
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  if (bytes.length !== offset || digest !== modelFiles[model.profile][1]) throw Error('Model size or SHA-256 did not match the pinned release.');
  const cache = await caches.open('transformers-cache');
  await cache.put(keyFor(model.profile), new Response(bytes, {
    headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(bytes.length) }
  }));
  return { digest, bytes: offset };
}
export async function removeBrowser(model) {
  if (await caches.has('transformers-cache')) await (await caches.open('transformers-cache')).delete(keyFor(model.profile));
}

export function createRunner() {
  let browser, controller, pumping = false, stopped = false;
  const releaseBrowser = () => { browser?.engine.release(); browser = null; };
  const release = async () => { releaseBrowser(); await api('/unload', {}); };
  const browserAudio = async (model, task) => {
    if (!browser || browser.id !== model.id || browser.run !== task.run) {
      releaseBrowser();
      await api('/unload', {});
      if (!(await cachedModels([model])).length) throw Error('Browser weight cache is missing. Use explicit Install.');
      browser = { id: model.id, run: task.run, engine: createBenchmarkSession(model.profile), session: crypto.randomUUID(), load: null };
    }
    if (!browser.load) browser.load = await browser.engine.load();
    const result = await browser.engine.generate({ ...task.target, voiceId: task.request.voice }, controller.signal);
    return { ...result, sessionLoadMs: browser.load.alreadyReported ? null : browser.load.loadMs,
      session: browser.session, browser: navigator.userAgent };
  };
  const pump = async (configs, refresh) => {
    if (pumping) return;
    pumping = true;
    stopped = false;
    try {
      let empty = 0;
      while (!stopped && empty < 2) {
        const task = await api('/next', {});
        if (!task) {
          empty += 1;
          await new Promise(resolve => setTimeout(resolve, 240));
          continue;
        }
        empty = 0;
        const path = '/items/' + task.id;
        const model = configs.find(row => row.id === task.model);
        controller = new AbortController();
        const heartbeat = setInterval(() => api(path + '/touch', { lease: task.lease }).catch(() => controller?.abort()), 10000);
        try {
          if (model.host === 'browser') {
            const clip = await browserAudio(model, task);
            await api(path + '/browser', { ...clip, lease: task.lease });
            if (browser) browser.load.alreadyReported = true;
          } else {
            releaseBrowser();
            await api(path + '/host', { lease: task.lease });
          }
        } catch (error) {
          releaseBrowser();
          await api(path + '/fail', { lease: task.lease, reason: error.message }).catch(() => {});
        } finally {
          clearInterval(heartbeat);
          await refresh();
        }
      }
    } finally {
      controller = null;
      pumping = false;
      await release().catch(() => {});
      await refresh();
    }
  };
  return { pump, release, stop: () => { stopped = true; controller?.abort(); releaseBrowser(); } };
}
