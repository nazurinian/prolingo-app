import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { cpus, release as osRelease, tmpdir, totalmem } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'vite';
import { KOKORO_MODEL_ID, KOKORO_PROFILES } from '../src/services/audio/voiceEngines/kokoroLabProfiles.js';
import { corpusVersion, listeningCases, probes, speed, vocabularyPack } from './fixtures/ai-voice/b1-a-corpus.mjs';

const [destination, ...profileArgs] = process.argv.slice(2);
const profiles = profileArgs.length ? profileArgs : Object.keys(KOKORO_PROFILES);
assert(destination && new Set(profiles).size === profiles.length && profiles.every(id => Object.hasOwn(KOKORO_PROFILES, id)),
  'Usage: node scripts/benchmark-ai-voice-b1-a.mjs <new-evidence-directory> [wasm-q8 webgpu-fp32]');
assert.equal(vocabularyPack.length, 50);
assert.equal(new Set(vocabularyPack.map(target => target.id)).size, 50);
const evidence = resolve(destination);
await mkdir(evidence); // Require a new directory so a rerun preserves prior WAV evidence.

const modelApi = `https://huggingface.co/api/models/${KOKORO_MODEL_ID}`;
async function hubJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Model metadata request failed (HTTP ${response.status}).`);
  return response.json();
}
const { sha: revisionBefore } = await hubJson(modelApi);
const files = await hubJson(`${modelApi}/tree/${revisionBefore}/onnx`);
const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
const runtimePackages = ['kokoro-js', '@huggingface/transformers', 'onnxruntime-web', 'phonemizer', 'vite'];
const report = {
  schema: 1, corpusVersion, model: KOKORO_MODEL_ID, revisionBefore, speed, concurrency: 1,
  runtimeVersions: Object.fromEntries(runtimePackages.map(name => [name, lock.packages[`node_modules/${name}`].version])),
  node: process.version, os: osRelease(), cpu: cpus()[0]?.model, logicalProcessors: cpus().length,
  hostMemoryBytes: totalmem(), startedAt: new Date().toISOString(), profiles: []
};
const save = () => writeFile(join(evidence, 'measurements.json'), JSON.stringify(report, null, 2) + '\n');
await save();

const server = await createServer({ mode: 'stable-test', server: { host: '127.0.0.1', port: 5197, strictPort: true } });
let browser;
let socket;
try {
  await server.listen();
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  report.origin = origin;
  const browserProfile = await mkdtemp(join(tmpdir(), 'prolingo-b1a-edge-'));
  const edge = process.env.PROLINGO_BENCHMARK_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  browser = spawn(edge, [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--remote-debugging-port=0', `--user-data-dir=${browserProfile}`, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' });
  let browserError;
  browser.on('error', error => { browserError = error; });
  let port;
  for (let attempts = 0; !port && attempts < 150; attempts += 1) {
    if (browserError) throw browserError;
    try { port = Number((await readFile(join(browserProfile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); }
    catch { await delay(100); }
  }
  assert(port, 'Edge did not start.');
  const browserInfo = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  socket = new WebSocket(browserInfo.webSocketDebuggerUrl);
  await once(socket, 'open');

  const pending = new Map();
  let serial = 0;
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    clearTimeout(request.timeout);
    if (message.error) request.reject(new Error(message.error.message));
    else request.resolve(message.result);
  });
  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++serial;
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Timed out waiting for ${method}.`));
    }, 240000);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  const evaluate = async expression => {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  await call('Page.navigate', { url: origin + '/ai-voice-lab.html' }, sessionId);
  for (let attempt = 0; attempt < 150; attempt += 1) {
    if (await evaluate(`location.origin === ${JSON.stringify(origin)} && Boolean(document.querySelector('#ai-voice-lab-root h1'))`).catch(() => false)) break;
    if (attempt === 149) throw new Error('Standalone Lab did not mount.');
    await delay(100);
  }
  await evaluate(`import('/src/ai-voice-lab/benchmarkSession.js').then(module => { window.createB1Session = module.createBenchmarkSession; })`);
  report.browser = browserInfo.Browser;
  report.userAgent = browserInfo['User-Agent'];
  report.browserProfile = browserProfile;
  report.environment = await evaluate('({ secure: isSecureContext, crossOriginIsolated, logicalProcessors: navigator.hardwareConcurrency })');
  const processSnapshot = async () => {
    try { return (await call('SystemInfo.getProcessInfo')).processInfo; }
    catch { return null; }
  };
  await save();

  for (const id of profiles) {
    const config = KOKORO_PROFILES[id];
    const modelFile = files.find(file => file.path === `onnx/${config.modelFile}`);
    assert(modelFile, `Missing upstream file for ${id}.`);
    const outcome = { profile: id, device: config.device, dtype: config.dtype, modelFile, startedAt: new Date().toISOString(), outputs: [] };
    report.profiles.push(outcome);
    const folder = join(evidence, id);
    await mkdir(folder);
    await evaluate(`{ window.b1Session = window.createB1Session(${JSON.stringify(id)}); }`);
    // Chromium can leave a dedicated Worker target URL empty. This browser profile
    // serves only this Lab, so include all dedicated Worker targets.
    const targetWorkers = async () => (await call('Target.getTargets', { filter: [{ type: 'worker' }] })).targetInfos;
    const release = async () => {
      const previous = await targetWorkers();
      const result = await evaluate('window.b1Session.release()');
      const start = performance.now();
      while ((await targetWorkers()).length && performance.now() - start < 2000) await delay(50);
      return { ...result, observedBefore: previous.length, remaining: (await targetWorkers()).length, observationMs: Math.round(performance.now() - start) };
    };
    const runTarget = async (target, phase, label = target.id) => {
      const { wave, ...metrics } = await evaluate(`window.b1Session.generate(${JSON.stringify(target)})`);
      const bytes = Buffer.from(wave, 'base64');
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ');
      assert.equal(bytes.toString('ascii', 36, 40), 'data');
      assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
      assert.equal(bytes.readUInt32LE(16), 16);
      assert.equal(bytes.readUInt16LE(20), 1);
      assert.equal(bytes.readUInt16LE(22), 1);
      assert.equal(bytes.readUInt32LE(24), metrics.sampleRate);
      assert.equal(bytes.readUInt32LE(28), 48000);
      assert.equal(bytes.readUInt16LE(32), 2);
      assert.equal(bytes.readUInt16LE(34), 16);
      assert.equal(bytes.readUInt32LE(40), metrics.frames * 2);
      assert.equal(bytes.length, metrics.bytes);
      assert.equal(bytes.length, 44 + metrics.frames * 2);
      const file = `${label}.wav`;
      await writeFile(join(folder, file), bytes, { flag: 'wx' });
      const record = { ...target, phase, file: `${id}/${file}`, ...metrics };
      outcome.outputs.push(record);
      await save();
      return record;
    };

    try {
      console.log(`${id}: ${modelFile.size} model bytes; running capability gate.`);
      if (config.device === 'webgpu') {
        outcome.gpuProbe = await evaluate('window.b1Session.probe()');
        if (!outcome.gpuProbe.supported) {
          outcome.status = 'preflight-unsupported';
          continue;
        }
      }
      outcome.initialLoad = await evaluate('window.b1Session.load()');
      outcome.sessionReuse = await evaluate('window.b1Session.load()');
      const first = await runTarget(probes[0], 'probe-first');
      const warm = await runTarget(probes[0], 'probe-warm', 'probe-word-warm');
      await runTarget(probes[1], 'probe-warm');
      if (Math.max(first.firstPlayableMs, warm.firstPlayableMs) > 30000) {
        outcome.status = 'smoke-over-budget';
        continue;
      }
      console.log(`${id}: smoke passed in ${first.firstPlayableMs} ms first / ${warm.firstPlayableMs} ms warm; running corpus.`);
      for (const target of listeningCases) await runTarget(target, 'listening');

      const cpuBefore = await processSnapshot();
      outcome.batchStartAt = new Date().toISOString();
      const batchStart = performance.now();
      for (const target of vocabularyPack) {
        await runTarget(target, 'batch');
        if (outcome.outputs.filter(output => output.phase === 'batch').length % 10 === 0) console.log(`${id}: batch reached ${target.id}`);
      }
      outcome.batchWallMs = Math.round(performance.now() - batchStart);
      outcome.batchEndAt = new Date().toISOString();
      const cpuAfter = await processSnapshot();
      if (cpuBefore && cpuAfter) {
        const before = new Map(cpuBefore.map(process => [process.id, process.cpuTime]));
        outcome.batchCpuSecondsByProcessType = {};
        for (const process of cpuAfter) {
          const previous = before.get(process.id);
          if (previous === undefined) continue;
          outcome.batchCpuSecondsByProcessType[process.type] =
            (outcome.batchCpuSecondsByProcessType[process.type] || 0) + Math.max(0, process.cpuTime - previous);
        }
      }
      outcome.cancellation = await evaluate(`window.b1Session.checkCancellation(${JSON.stringify(listeningCases.find(target => target.id === 'paragraph'))})`);
      outcome.release = await release();
      outcome.cachedReload = await evaluate('window.b1Session.load()');
      outcome.status = 'completed';
    } catch (error) {
      outcome.status = 'failed';
      outcome.failure = error.message;
      console.error(`${id}: ${String(error.message).split('\n')[0]}`);
    } finally {
      outcome.finalRelease = await release().catch(error => ({ failure: error.message }));
      outcome.finishedAt = new Date().toISOString();
      await save();
    }
  }
  report.revisionAfter = (await hubJson(modelApi)).sha;
  report.finishedAt = new Date().toISOString();
  await save();
  assert.equal(report.revisionAfter, revisionBefore, 'Upstream main changed during measurement.');
  assert(report.profiles.some(result => result.status === 'completed'), 'No profile completed the benchmark.');
  console.log(`Measurements and individually validated WAVs: ${evidence}`);
  socket.close();
} finally {
  socket?.close();
  browser?.kill();
  await server.close();
}
