import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { InferenceSession, Tensor } from 'onnxruntime-node';
import { wavFromPcm } from './audio.mjs';

// Deterministic Indonesian orthographic front end for this study. Common
// digraphs follow the upstream Paradee tokenizer; this is not its full lexicon.
const taling = new Set('bebek meja sore capek sate tempe lele tante nenek kakek kolega model modern konser paket tiket presiden hotel kafe periode tema teks pesta desa daerah merah lewat pena belok tenda level elemen kue kode mode ide tape toge onde bemo'.split(' '));
const phonemes = text => text.toLowerCase().replace(/\p{L}+/gu, word => {
  const letters = [...word];
  const vowels = letters.flatMap((char, index) => 'aeiou'.includes(char) ? [index] : []);
  const pepet = word.match(/^(ber|bel|be|men|mem|meng|me|per|pel|pe|ter|te|se|ke)(?=.{3})/);
  if (!taling.has(word)) {
    const index = pepet ? pepet[0].indexOf('e') : vowels.at(-2);
    if (letters[index] === 'e') letters[index] = 'ə';
  }
  const replacements = { ng: 'ŋ', ny: 'ɲ', sy: 'ʃ', kh: 'x', ai: 'aj', au: 'aw', oi: 'oj',
    c: 'tʃ', j: 'dʒ', y: 'j', g: 'ɡ' };
  if (letters.length > 2 && letters.at(-1) === 'k') letters[letters.length - 1] = 'ʔ';
  return letters.join('').replace(/ng|ny|sy|kh|ai|au|oi|[cjyg]/g, segment => replacements[segment]);
});

const [folder, weightFile, tokenizerFile] = process.argv.slice(2);
const config = JSON.parse(await readFile(join(folder, tokenizerFile), 'utf8'));
const vits = Boolean(config.phoneme_id_map);
const vocab = vits ? config.phoneme_id_map : config;
const rate = vits ? config.audio.sample_rate : 24000;
const model = await InferenceSession.create(join(folder, weightFile),
  { executionProviders: ['cpu'], intraOpNumThreads: 2, interOpNumThreads: 1, graphOptimizationLevel: 'all' });
const send = data => process.stdout.write(JSON.stringify(data) + '\n');
send({ ready: true });
try {
  for await (const line of createInterface({ input: process.stdin })) {
    try {
      const { text, voice } = JSON.parse(line);
      const start = performance.now();
      const cpu = process.cpuUsage();
      const ipa = phonemes(text);
      const unknown = [...new Set([...ipa].filter(symbol => !Object.hasOwn(vocab, symbol)))];
      const symbols = [...ipa].filter(symbol => Object.hasOwn(vocab, symbol));
      if (!symbols.length) throw Error('No supported phonemes.');
      const tokens = vits ? [1, 0, ...symbols.flatMap(symbol => [...vocab[symbol], 0]), 2]
        : [0, ...symbols.map(symbol => vocab[symbol]), 0];
      const token = new Tensor('int64', BigInt64Array.from(tokens, n => BigInt(n)), [1, tokens.length]);
      const inputs = vits ? {
        input: token, input_lengths: new Tensor('int64', BigInt64Array.of(BigInt(tokens.length)), [1]),
        scales: new Tensor('float32', Float32Array.of(config.inference.noise_scale, 1, config.inference.noise_w), [3])
      } : { input_ids: token, speed: new Tensor('float32', Float32Array.of(1), [1]) };
      if (model.inputNames.includes('sid')) {
        const speaker = config.speaker_id_map?.[voice];
        if (config.num_speakers > 1 && !Number.isInteger(speaker)) throw Error('Voice is missing from the pinned speaker map.');
        inputs.sid = new Tensor('int64', BigInt64Array.of(BigInt(speaker ?? 0)), [1]);
      }
      const output = await model.run(inputs);
      const waveform = output[vits ? 'output' : 'waveform'].data;
      const pcm = Buffer.alloc(waveform.length * 2);
      for (const [index, sample] of waveform.entries()) {
        if (!Number.isFinite(sample)) throw Error('Non-finite model PCM.');
        const value = Math.max(-1, Math.min(1, sample));
        pcm.writeInt16LE(Math.round(value * (value < 0 ? 32768 : 32767)), index * 2);
      }
      const used = process.cpuUsage(cpu);
      send({ bytes: wavFromPcm(pcm, rate).toString('base64'), inferenceMs: Math.round(performance.now() - start),
        cpuMs: (used.user + used.system) / 1000, sampledRssBytes: process.memoryUsage.rss(), unknownSymbols: unknown });
    } catch (error) { send({ error: error.message }); }
  }
} finally { await model.release(); }
