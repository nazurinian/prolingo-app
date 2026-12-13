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

export async function cachedModels(configurations) {
  try {
    if (!globalThis.caches || !await caches.has('transformers-cache')) return [];
    const cache = await caches.open('transformers-cache');
    const { KOKORO_MODEL_ID, KOKORO_PROFILES } = await import('../../../src/services/audio/voiceEngines/kokoroLabProfiles.js');
    const prefix = 'https://huggingface.co/' + KOKORO_MODEL_ID + '/resolve/main/onnx/';
    const available = await Promise.all(configurations.filter(model => model.profile).map(async model =>
      await cache.match(prefix + KOKORO_PROFILES[model.profile].modelFile) ? model.id : null));
    return available.filter(Boolean);
  } catch {
    return [];
  }
}

export function createRunner() {
  let browser, controller, pumping = false, stopped = false;
  const releaseBrowser = () => { browser?.engine.release(); browser = null; };
  const release = async () => { releaseBrowser(); await api('/unload', {}); };
  const browserAudio = async (model, task) => {
    if (!browser || browser.id !== model.id || browser.run !== task.run) {
      releaseBrowser();
      await api('/unload', {});
      browser = { id: model.id, run: task.run, engine: createBenchmarkSession(model.profile, { diskAssets: true }), session: crypto.randomUUID(), load: null };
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
  return { pump, release, loadedModel: () => browser?.load ? browser.id : null, stop: () => { stopped = true; controller?.abort(); releaseBrowser(); } };
}
