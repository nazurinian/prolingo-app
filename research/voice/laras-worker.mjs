import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';

const run = promisify(execFile);
const [folder, binary] = process.argv.slice(2);
const send = record => process.stdout.write(JSON.stringify(record) + '\n');
const jobs = new AbortController();
process.once('SIGINT', () => jobs.abort());
process.once('SIGTERM', () => jobs.abort());
send({ ready: true });
for await (const line of createInterface({ input: process.stdin })) {
  const scratch = await mkdtemp(join(folder, 'render-'));
  try {
    const { text, language, voice } = JSON.parse(line);
    if (language !== 'id' || voice !== 'cv-id-19961910') throw Error('Only the registered Indonesian prompt is supported.');
    const output = join(scratch, 'result.wav');
    const started = performance.now();
    const { stdout } = await run(binary, [
      '--models', join(folder, 'onnx'), '--ref', join(folder, 'voices', 'common_voice_id_19961910.mp3'),
      '--text', text, '--out', output, '--threads', '2', '--takes', '1', '--seed', '42'
    ], { cwd: scratch, windowsHide: true, timeout: 50000, signal: jobs.signal });
    const childWallMs = Math.round(performance.now() - started);
    const timing = stdout.match(/voice (\d+\.\d+)s.*sintesis (\d+\.\d+)s/);
    send({ bytes: (await readFile(output)).toString('base64'), childWallMs,
      voiceConditionMs: timing ? Number(timing[1]) * 1000 : null, inferenceMs: timing ? Number(timing[2]) * 1000 : null,
      segmentation: 'laras-v0.2.1-cli-internal', cliFreshPerTarget: true });
  } catch (error) {
    send({ error: error.stderr?.trim().slice(-1000) || error.message });
  } finally { await rm(scratch, { recursive: true, force: true }); }
}
