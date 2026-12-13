import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, mkdir, mkdtemp, rename, unlink, open, readdir, stat, statfs, rm, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { createEdgeTtsStream } from '../../server/edgeTtsService.js';
import { inspectPcmWav } from './audio.mjs';
import { renderLaras } from './laras-worker.mjs';
import { reserveBytes } from './storage.mjs';

const cap = 4 * 1024 * 1024;
const nearby = path => fileURLToPath(new URL(path, import.meta.url));
const timed = start => Math.round(performance.now() - start);

async function collect(input, signal) {
  const chunks = [];
  let size = 0;
  for await (const piece of input) {
    signal?.throwIfAborted();
    const bytes = Buffer.from(piece);
    size += bytes.length;
    if (size > cap) throw Error('Audio exceeds per-target byte limit.');
    chunks.push(bytes);
  }
  return Buffer.concat(chunks);
}

function lineSession(command, args, cwd) {
  const child = spawn(command, args, { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let errorText = '';
  child.stderr.on('data', bytes => { errorText = (errorText + bytes.toString()).slice(-1500); });
  const ended = new Promise(resolve => {
    child.once('error', error => resolve(error.message));
    child.once('close', () => resolve(errorText || 'Native host exited.'));
  });
  child.stdin.on('error', () => {});
  const read = async signal => {
    const result = await Promise.race([lines.next(), ended.then(error => ({ error }))]);
    signal?.throwIfAborted();
    if (result.error || result.done) throw Error(result.error || await ended);
    const json = JSON.parse(result.value);
    if (json.error) throw Error(json.error);
    return json;
  };
  let closing;
  const close = () => {
    if (closing) return closing;
    child.stdin.end();
    if (process.platform === 'win32' && child.pid && child.exitCode === null) {
      // The Windows venv launcher starts a second Python process.
      closing = new Promise(resolve => {
        const kill = spawn('taskkill.exe', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
        kill.once('error', () => { child.kill(); resolve(); });
        kill.once('close', () => resolve());
      });
    } else {
      child.kill();
      closing = Promise.resolve();
    }
    return closing;
  };
  return { read, close, send: value => child.stdin.write(JSON.stringify(value) + '\n') };
}

async function fileDigest(path) {
  const hash = createHash('sha256');
  for await (const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest('hex');
}

const checkAsset = async (directory, [filename, size, digest]) => {
  try {
    const path = join(directory, filename);
    if ((await stat(path)).size !== size) return false;
    return await fileDigest(path) === digest;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
};

const getModelAsset = async (directory, model, asset, signal) => {
  if (await checkAsset(directory, asset)) return;
  const [filename, expectedBytes, digest] = asset;
  const url = (model.assetRoot || `https://github.com/ARBO-TEAM/arboTTS/releases/download/${model.release}/`) + filename;
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error(`Model asset download returned HTTP ${response.status}.`);
  const target = join(directory, filename), partial = target + '.partial';
  await mkdir(dirname(target), { recursive: true });
  try {
    const file = await open(partial, 'w');
    try {
      let size = 0;
      const hash = createHash('sha256');
      for await (const chunk of response.body) {
        size += chunk.byteLength;
        if (size > expectedBytes) throw Error('Model download exceeds its reviewed size.');
        hash.update(chunk);
        await file.writeFile(chunk);
      }
      await file.sync();
      if (size !== expectedBytes || hash.digest('hex') !== digest) throw Error('Model size or SHA-256 differs from release metadata.');
    } finally { await file.close(); }
    await rename(partial, target);
  } finally { await unlink(partial).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
};

// Online MP3 stays original. FFmpeg's decoded PCM is used only to validate it.
export async function decodePcm24k(bytes, codec, root, signal) {
  if (!['wav', 'mp3'].includes(codec)) throw Error('Unrecognised input audio format.');
  if (codec === 'wav') {
    const parsed = inspectPcmWav(bytes);
    if (parsed.rate === 24000) return parsed.pcm;
  }
  const child = spawn('ffmpeg', ['-hide_banner', '-v', 'error', '-xerror', '-f', codec, '-i', 'pipe:0',
    '-f', 's16le', '-ac', '1', '-ar', '24000', 'pipe:1'], { cwd: root, windowsHide: true, signal });
  child.stderr.resume();
  child.stdin.on('error', () => {});
  const exit = once(child, 'close');
  child.stdin.end(bytes);
  const [pcm, [code]] = await Promise.all([collect(child.stdout, signal), exit]);
  if (code || !pcm.length || pcm.length % 2) throw Error('Audio decode failed or returned incomplete frames.');
  return pcm;
}

export async function verifyAudio(bytes, codec, root, signal) {
  if (!bytes.length || bytes.length > (codec === 'wav' ? 24 * 1024 * 1024 : cap)) throw Error('Audio outside the allowed size.');
  if (codec === 'wav') {
    const { pcm: _pcm, ...metrics } = inspectPcmWav(bytes);
    return metrics;
  }
  if (codec !== 'mp3' || !((bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) || bytes.subarray(0, 3).toString() === 'ID3')) {
    throw Error('Expected valid MP3 bytes.');
  }
  const pcm = await decodePcm24k(bytes, codec, root, signal);
  let peak = 0;
  for (let offset = 0; offset < pcm.length; offset += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(offset)));
  if (!peak) throw Error('Silent MP3 output.');
  return { codec: 'mp3', durationMs: pcm.length / 48, validationDecodeRate: 24000, peak: peak / 32768 };
}

export function makeHosts(root, ledger) {
  let current, loading = false;
  let closing = Promise.resolve();
  const installed = new Set();
  const directory = model => join(root, 'models', model.assetFolder || model.id);
  const runtimeDirectory = model => join(root, 'runtimes', model.python || model.runtimeFolder);
  const pythonExecutable = model => join(runtimeDirectory(model), 'Scripts', 'python.exe');
  const runtimeReady = new Set();
  const pythonChecks = new Map();
  const assetStatus = new Map();
  const refreshRuntime = async model => {
    if (!model.executable && !model.python) return;
    const folder = runtimeDirectory(model);
    runtimeReady.delete(model.id);
    try {
      const manifest = JSON.parse(await readFile(join(folder, 'installation.json'), 'utf8'));
      if (model.python) {
        const python = pythonExecutable(model);
        if (!pythonChecks.has(python) || !await pythonChecks.get(python)) {
          pythonChecks.set(python, new Promise(resolve => execFile(python, ['-I', '-c',
            'import pathlib, sys; assert pathlib.Path(sys.prefix).samefile(sys.argv[1])', folder],
          { timeout: 10000, windowsHide: true }, error => resolve(!error))));
        }
        if (Array.isArray(manifest.install) && manifest.install.length && await pythonChecks.get(python)) {
          runtimeReady.add(model.id);
        }
      } else if (manifest.revision === model.runtimeRevision && Array.isArray(manifest.files)
        && manifest.files.some(([filename]) => filename === model.executable)
        && (await Promise.all(manifest.files.map(asset => checkAsset(folder, asset)))).every(Boolean)) runtimeReady.add(model.id);
    } catch (error) {
      if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
    }
  };
  const assetsFor = model => model.reference ? [...model.assets, model.reference[1]] : model.assets;
  const sizeOf = async folder => {
    let bytes = 0;
    for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile()) bytes += (await stat(join(entry.parentPath, entry.name))).size;
    }
    return bytes;
  };
  const bundleReady = async model => {
    if (!model.bundle) return true;
    const folder = join(directory(model), 'unpacked');
    try {
      const manifest = JSON.parse(await readFile(join(folder, 'manifest.json'), 'utf8'));
      return manifest.digest === model.assets[0][2] && Array.isArray(manifest.files)
        && manifest.files.reduce((total, [, size]) => total + size, 0) === model.bundle.expandedBytes
        && (await Promise.all(manifest.files.map(file => checkAsset(folder, file)))).every(Boolean);
    } catch (error) {
      if (error.code === 'ENOENT' || error instanceof SyntaxError) return false;
      throw error;
    }
  };
  const refresh = async model => {
    await refreshRuntime(model);
    if (!model.assets) return;
    const folder = directory(model);
    const checks = await Promise.all(assetsFor(model).map(async asset => {
      if (await checkAsset(folder, asset)) return 'verified';
      return stat(join(folder, asset[0])).then(() => 'corrupt', error => {
        if (error.code !== 'ENOENT') throw error;
        return 'missing';
      });
    }));
    const diskState = checks.includes('corrupt') ? 'corrupt' : checks.includes('missing') || !await bundleReady(model) ? 'missing' : 'verified';
    assetStatus.set(model.id, diskState);
    if (diskState === 'verified') installed.add(model.id);
    else installed.delete(model.id);
  };
  const unpack = async model => {
    const folder = directory(model);
    const stage = await mkdtemp(join(folder, 'stage-'));
    try {
      const worker = lineSession(pythonExecutable(model), ['-I', nearby('./unpack-model.py'),
        join(folder, model.assets[0][0]), stage, model.bundle.name, String(model.bundle.expandedBytes)], root);
      try {
        if (!(await worker.read()).ready) throw Error('Archive extraction failed.');
      } finally { await worker.close(); }
      const files = [];
      for (const entry of await readdir(stage, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const path = join(entry.parentPath, entry.name);
        files.push([path.slice(stage.length + 1).replaceAll('\\', '/'), (await stat(path)).size, await fileDigest(path)]);
      }
      await writeFile(join(stage, 'manifest.json'), JSON.stringify({ digest: model.assets[0][2], files }));
      const target = join(folder, 'unpacked');
      await rm(target, { recursive: true, force: true });
      await rename(stage, target);
    } finally { await rm(stage, { recursive: true, force: true }); }
  };
  const status = model => {
    if (model.blocked) return { installed: null, loaded: false, reason: model.blocked };
    const diskState = assetStatus.get(model.id) ?? null;
    const attributes = { diskState, runtimeReady: model.executable || model.python ? runtimeReady.has(model.id) : null };
    if (model.executable && !attributes.runtimeReady) return { ...attributes, installed: false, loaded: false, reason: 'Build the pinned isolated runtime and verify its installation manifest.' };
    if (model.python && !attributes.runtimeReady) return { ...attributes, installed: false, loaded: false, reason: `Prepare the isolated ${model.python} runtime first.` };
    if (model.assets && !installed.has(model.id)) return { ...attributes, installed: false, loaded: false,
      reason: diskState === 'corrupt' ? 'Model files failed verification. Reinstall to repair.' : 'Explicit verified model install required.' };
    if (model.id === 'windows-hazel' && process.platform !== 'win32') return { installed: false, loaded: false, reason: 'Requires Windows SAPI.' };
    return { ...attributes, installed: model.assets ? true : null, loaded: current?.id === model.id,
      reason: null };
  };
  const install = async model => {
    if (!model?.assets || loading) throw Error('No reviewed acquisition for this configuration or a task is active.');
    loading = true;
    const startedAt = new Date().toISOString(), start = performance.now();
    try {
      await refreshRuntime(model);
      if ((model.python || model.executable) && !runtimeReady.has(model.id)) throw Error(status(model).reason);
      const folder = directory(model);
      await mkdir(folder, { recursive: true });
      const files = assetsFor(model);
      let required = 0;
      for (const file of files) if (!await checkAsset(folder, file)) required += file[1];
      const needsUnpack = model.bundle && !await bundleReady(model);
      if (needsUnpack) required += model.bundle.expandedBytes;
      const disk = await statfs(root);
      if (required && required + reserveBytes > disk.bavail * disk.bsize) throw Error('This acquisition would cross the local 20 GiB free-space reserve.');
      for (const asset of model.assets) {
        await getModelAsset(folder, model, asset, AbortSignal.timeout(asset[1] > 512 * 1024 ** 2 ? 900000 : 90000));
      }
      if (model.reference) await getModelAsset(folder, { assetRoot: model.reference[0] }, model.reference[1], AbortSignal.timeout(90000));
      if (needsUnpack) await unpack(model);
      await refresh(model);
      if (!installed.has(model.id)) throw Error('Model verification failed.');
      const runtime = model.python || model.executable
        ? JSON.parse(await readFile(join(runtimeDirectory(model), 'installation.json'), 'utf8')) : null;
      const runtimeBytes = runtime && (runtime.runtimeBytes ?? runtime.installedBytes ?? await sizeOf(runtimeDirectory(model)));
      return ledger.event('installation', { model: model.id, startedAt, state: 'verified', wallMs: timed(start),
        footprintBytes: files.reduce((sum, [, size]) => sum + size, 0), files,
        installedModelBytes: await sizeOf(folder),
        fullFootprintBytes: runtime ? await sizeOf(folder) + runtimeBytes : null,
        runtime: model.executable ? runtime : null,
        runtimePackages: runtime?.install?.map(item => ({ name: item.metadata.name, version: item.metadata.version,
          digest: item.download_info?.archive_info?.hashes?.sha256 })) ?? null });
    } catch (error) {
      ledger.event('installation', { model: model.id, startedAt, state: 'failed', reason: error.message });
      throw error;
    } finally { loading = false; }
  };
  const unload = () => {
    if (current) closing = current.session.close();
    current = null;
    return closing;
  };
  const remove = async model => {
    if (!model?.assets || loading) throw Error('No managed installation can be removed.');
    if (current?.id === model.id) await unload();
    for (const [file] of assetsFor(model)) await unlink(join(directory(model), file)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
    });
    if (model.bundle) await rm(join(directory(model), 'unpacked'), { recursive: true, force: true });
    installed.delete(model.id);
    assetStatus.set(model.id, 'missing');
    return ledger.event('installation', { model: model.id, state: 'removed' });
  };
  const generateOnline = async (item, signal) => {
    const start = performance.now();
    const stream = await createEdgeTtsStream({ text: item.target.text, voice: item.request.voice });
    // The production library owns this WebSocket; continue draining on cancellation.
    const audio = await collect(stream);
    signal.throwIfAborted();
    return { audio, metrics: { onlineWallMs: timed(start) } };
  };
  const generate = async (model, item, signal) => {
    if (model.host === 'online') {
      await unload();
      return generateOnline(item, signal);
    }
    if (model.host !== 'native' || status(model).reason || loading) throw Error('Native model is unavailable.');
    if (model.executable) {
      await unload();
      return renderLaras(directory(model), join(runtimeDirectory(model), model.executable), item, signal);
    }
    let sessionLoadMs = null;
    const abort = () => unload();
    signal.addEventListener('abort', abort, { once: true });
    try {
      if (current?.id !== model.id || current.run !== item.run) {
        await unload();
        signal.throwIfAborted();
        const start = performance.now();
        const session = model.id === 'windows-hazel'
          ? lineSession('powershell.exe', ['-NoProfile','-NonInteractive','-File',nearby('./native-win.ps1')], root)
          : model.python ? lineSession(pythonExecutable(model), ['-I', nearby('./py-worker.py'), model.id, directory(model)], root)
            : model.worker ? lineSession(process.execPath, [nearby(model.worker), directory(model)], root)
            : lineSession(process.execPath, [nearby('./arbo-worker.mjs'), directory(model), ...model.assets.map(([filename]) => filename)], root);
        current = { id: model.id, run: item.run, session, generated: 0 };
        if (!(await session.read(signal)).ready) throw Error('Native host failed to initialise.');
        sessionLoadMs = timed(start);
      }
      const start = performance.now();
      const worker = current;
      worker.session.send({ text: item.target.text, voice: item.request.voice, language: item.target.language });
      const { bytes, ...metrics } = await worker.session.read(signal);
      worker.generated += 1;
      return { audio: Buffer.from(bytes, 'base64'), metrics: {
        ...metrics, wallMs: timed(start), sessionLoadMs, inferenceOrdinal: worker.generated
      } };
    } catch (error) { await unload(); throw error; }
    finally { signal.removeEventListener('abort', abort); }
  };
  return { refresh, status, install, remove, unload, generate, busy: () => loading };
}
