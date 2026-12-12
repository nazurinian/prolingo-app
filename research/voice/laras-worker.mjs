import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
export async function renderLaras(folder, binary, item, signal) {
  const { text, language } = item.target;
  if (language !== 'id' || item.request.voice !== 'cv-id-19961910') {
    throw Error('Only the registered Indonesian prompt is supported.');
  }
  const scratch = await mkdtemp(join(folder, 'render-'));
  try {
    const output = join(scratch, 'result.wav');
    const started = performance.now();
    const { stdout } = await run(binary, [
      '--models', join(folder, 'onnx'), '--ref', join(folder, 'voices', 'common_voice_id_19961910.mp3'),
      '--text', text, '--out', output, '--threads', '2', '--takes', '1', '--seed', '42'
    ], { cwd: scratch, windowsHide: true, timeout: 50000, signal });
    const childWallMs = Math.round(performance.now() - started);
    const timing = stdout.match(/voice (\d+\.\d+)s.*sintesis (\d+\.\d+)s/);
    const audio = await readFile(output);
    return { audio, metrics: { childWallMs,
      voiceConditionMs: timing ? Number(timing[1]) * 1000 : null,
      inferenceMs: timing ? Number(timing[2]) * 1000 : null, segmentation: 'laras-v0.2.1-cli-internal', cliFreshPerTarget: true } };
  } catch (error) {
    throw Error(error.stderr?.trim().slice(-1000) || error.message, { cause: error });
  } finally { await rm(scratch, { recursive: true, force: true }); }
}
