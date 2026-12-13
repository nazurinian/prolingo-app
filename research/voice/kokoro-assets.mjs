import { createReadStream, createWriteStream } from 'node:fs';
import { lstat, mkdir, mkdtemp, realpath, rename, rm, rmdir, statfs } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, relative, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { repository, reserveBytes } from './storage.mjs';
import { KOKORO_MODEL_REVISION as kokoroRevision } from '../../src/services/audio/voiceEngines/kokoroLabProfiles.js';

const upstream = `https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/${kokoroRevision}/`;
const files = new Map([
  ['config.json', 44, 'df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f'],
  ['tokenizer.json', 3497, '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34'],
  ['tokenizer_config.json', 113, 'be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20'],
  ['voices/bf_emma.bin', 522240, '669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73'],
  ['voices/bf_isabella.bin', 522240, '3754352c4aaa46d17f27654ab7518d65b62ad6163a0f55a5f4330c2da2c4e94f'],
  ['voices/bm_george.bin', 522240, 'c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc'],
  ['voices/bm_daniel.bin', 522240, '6b3194bbceffb746733cbc22c8f593dd44e401a71d53895a2dca891bc595a1e8'],
  ['runtime/kokoro.web.js', 2135146, '6067712fe4c43cdb36c762f860a5ab8d96ea1d9c8882466438eb9f3d0d20be8f'],
  ['runtime/ort-wasm-simd-threaded.jsep.mjs', 44484, '08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9'],
  ['runtime/ort-wasm-simd-threaded.jsep.wasm', 21596019, 'c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39'],
  ['onnx/model.onnx', 325532232, '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb'],
  ['onnx/model_quantized.onnx', 92361116, 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478']
].map(([name, bytes, sha256]) => [name, { bytes, sha256 }]));
const weights = { 'webgpu-fp32': 'onnx/model.onnx', 'wasm-q8': 'onnx/model_quantized.onnx' };
const required = profile => weights[profile] ? [...files.keys()].filter(name => !name.startsWith('onnx/') || name === weights[profile]) : [];
const packageRuntime = join(repository, 'node_modules/@huggingface/transformers/dist');

async function check(path, asset, cache) {
  try {
    const stat = await lstat(path);
    if (!stat.isFile() || stat.size !== asset.bytes) return 'corrupt';
    const key = `${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
    if (cache?.get(path) === key) return 'verified';
    const digest = createHash('sha256');
    for await (const bytes of createReadStream(path)) digest.update(bytes);
    if (digest.digest('hex') !== asset.sha256) return 'corrupt';
    cache?.set(path, key);
    return 'verified';
  } catch (error) {
    if (error.code === 'ENOENT') return 'missing';
    throw error;
  }
}

export function kokoroAssets(root) {
  const location = join(root, 'models', 'kokoro', kokoroRevision);
  const verified = new Map();
  const states = new Map();
  let installing = false;
  const inspect = async name => {
    const path = join(location, name);
    try {
      const rel = relative(await realpath(root), await realpath(path));
      if (rel !== relative(root, path) || rel.startsWith('..' + sep)) return 'corrupt';
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return check(path, files.get(name), verified);
  };
  const refresh = async () => {
    for (const name of files.keys()) states.set(name, await inspect(name));
  };
  const status = profile => {
    const need = required(profile);
    const installed = need.length > 0 && need.every(name => states.get(name) === 'verified');
    const diskState = installed ? 'verified' : need.some(name => states.get(name) === 'corrupt') ? 'corrupt' : 'missing';
    return { installed, loaded: false, runtimeReady: need.filter(name => name.startsWith('runtime/')).every(name => states.get(name) === 'verified'),
      diskState, reason: installed ? null : diskState === 'corrupt' ? 'Kokoro disk assets failed verification. Reinstall to repair.'
        : 'Install verified Kokoro assets on disk to generate.' };
  };
  const file = async (revision, name) => {
    if (revision !== kokoroRevision || !files.has(name)) return null;
    const state = await inspect(name);
    states.set(name, state);
    return state === 'verified' ? join(location, name) : null;
  };
  const install = async (profile, seed, { download = true } = {}) => {
    const need = required(profile);
    if (!need.length || installing) throw Error('No available Kokoro installation or a task is active.');
    installing = true;
    try {
      await refresh();
      const missing = need.filter(name => states.get(name) !== 'verified');
      const bytes = missing.reduce((total, name) => total + files.get(name).bytes, 0);
      const disk = await statfs(root);
      if (bytes && bytes + reserveBytes > disk.bavail * disk.bsize) throw Error('Kokoro install would cross the 20 GiB free-space reserve.');
      const results = [];
      for (const name of need) {
        const asset = files.get(name);
        const destination = join(location, name);
        let source = 'verified-disk';
        if (states.get(name) !== 'verified') {
          const runtime = name.startsWith('runtime/');
          const local = name === 'runtime/kokoro.web.js' ? join(repository, 'node_modules/kokoro-js/dist/kokoro.web.js')
            : runtime ? join(packageRuntime, name.slice('runtime/'.length)) : seed && join(seed, name);
          const reusable = local && await check(local, asset) === 'verified';
          if (!reusable && (runtime || !download)) {
            results.push({ name, ...asset, source: 'missing-verified-source' });
            continue;
          }
          await mkdir(dirname(destination), { recursive: true });
          const parent = relative(await realpath(root), await realpath(dirname(destination)));
          if (parent !== relative(root, dirname(destination))) throw Error('Invalid model storage path.');
          const stage = await mkdtemp(join(dirname(destination), '.install-'));
          const temporary = join(stage, 'asset');
          try {
            let input;
            if (reusable) {
              input = createReadStream(local);
              source = runtime ? 'locked-npm-package' : 'verified-local-seed';
            } else {
              const response = await fetch(upstream + name, { signal: AbortSignal.timeout(240000) });
              if (!response.ok || !response.body) throw Error(`Pinned Kokoro asset returned HTTP ${response.status}.`);
              input = Readable.fromWeb(response.body);
              source = 'pinned-upstream';
            }
            let received = 0;
            const bound = new Transform({ transform(chunk, _encoding, next) {
              received += chunk.length;
              next(received > asset.bytes ? Error('Kokoro asset exceeds the pinned size.') : null, chunk);
            } });
            await pipeline(input, bound, createWriteStream(temporary, { flags: 'wx' }));
            if (await check(temporary, asset) !== 'verified') throw Error(`Kokoro checksum mismatch for ${name}.`);
            await rename(temporary, destination);
            states.set(name, await inspect(name));
          } finally {
            await rm(temporary, { force: true });
            await rmdir(stage);
          }
        }
        results.push({ name, ...asset, source });
      }
      return { ...status(profile), assets: results };
    } finally { installing = false; }
  };
  const remove = async profile => {
    if (!weights[profile] || installing) throw Error('No managed Kokoro installation can be removed.');
    const name = weights[profile];
    await rm(join(location, name), { force: true });
    states.set(name, 'missing');
  };
  return { refresh, status, file, install, remove, busy: () => installing };
}
