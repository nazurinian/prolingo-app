import { createInterface } from 'node:readline';
import { basename, dirname } from 'node:path';
import { env, AutoTokenizer, VitsModel, TextToAudioPipeline } from '@huggingface/transformers';
import { wavFromPcm } from './audio.mjs';

const folder = process.argv[2];
env.allowRemoteModels = false;
env.localModelPath = dirname(folder) + '/';
const options = {
  dtype: 'q8', device: 'cpu', local_files_only: true,
  session_options: { intraOpNumThreads: 2, interOpNumThreads: 1 }
};
const [model, tokenizer] = await Promise.all([
  VitsModel.from_pretrained(basename(folder), options),
  AutoTokenizer.from_pretrained(basename(folder), options)
]);
const engine = new TextToAudioPipeline({ task: 'text-to-speech', model, tokenizer });
process.stdout.write(JSON.stringify({ ready: true }) + '\n');
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const { text, voice, language } = JSON.parse(line);
    if (voice !== 'mms-ind' || language !== 'id') throw Error('Only the registered Indonesian voice is available.');
    const started = performance.now();
    const cpu = process.cpuUsage();
    const result = await engine(text);
    const sampleBuffer = Buffer.alloc(result.audio.length * 2);
    for (const [index, sample] of result.audio.entries()) {
      if (!Number.isFinite(sample)) throw Error('MMS returned non-finite PCM.');
      sampleBuffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, sample)) * 32767), index * 2);
    }
    const usage = process.cpuUsage(cpu);
    const record = { bytes: wavFromPcm(sampleBuffer, result.sampling_rate).toString('base64'),
      inferenceMs: Math.round(performance.now() - started), cpuMs: (usage.user + usage.system) / 1000,
      sampledRssBytes: process.memoryUsage.rss(), segmentation: 'direct-vits-input' };
    process.stdout.write(JSON.stringify(record) + '\n');
  } catch (error) {
    process.stdout.write(JSON.stringify({ error: error.message }) + '\n');
  }
}
