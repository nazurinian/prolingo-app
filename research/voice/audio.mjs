import { createHash } from 'node:crypto';

export const sha256 = data => createHash('sha256').update(data).digest('hex');
export const canonical = value => JSON.stringify(value, (_key, item) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
export const audioKey = identity => sha256(canonical(identity));

export function inspectPcmWav(data) {
  if (data.length < 44 || data.toString('ascii', 0, 4) !== 'RIFF'
    || data.toString('ascii', 8, 12) !== 'WAVE' || data.readUInt32LE(4) + 8 !== data.length) throw new Error('Invalid or truncated WAV.');
  let format, pcm;
  for (let offset = 12; offset < data.length;) {
    if (offset + 8 > data.length) throw new Error('Truncated WAV chunk.');
    const id = data.toString('ascii', offset, offset + 4), size = data.readUInt32LE(offset + 4);
    const start = offset + 8;
    offset = start + size + (size % 2);
    if (offset > data.length) throw new Error('Truncated WAV payload.');
    if (id === 'fmt ') {
      if (format || size < 16 || data.readUInt16LE(start) !== 1 || data.readUInt16LE(start + 2) !== 1
        || data.readUInt16LE(start + 12) !== 2 || data.readUInt16LE(start + 14) !== 16) throw new Error('Expected mono PCM16 WAV.');
      const rate = data.readUInt32LE(start + 4);
      if (rate < 8000 || rate > 96000 || data.readUInt32LE(start + 8) !== rate * 2) throw new Error('Invalid WAV sample rate.');
      format = { rate };
    } else if (id === 'data') {
      if (pcm) throw new Error('Duplicate WAV data chunk.');
      pcm = data.subarray(start, start + size);
    }
  }
  if (!format || !pcm?.length || pcm.length % 2) throw new Error('Missing complete PCM samples.');
  let peak = 0, clipping = 0;
  for (let offset = 0; offset < pcm.length; offset += 2) {
    const sample = Math.abs(pcm.readInt16LE(offset));
    peak = Math.max(peak, sample);
    if (sample >= 32767) clipping += 1;
  }
  if (!peak) throw new Error('Silent PCM output.');
  return { codec: 'wav', rate: format.rate, durationMs: pcm.length / 2 / format.rate * 1000, peak: peak / 32768, clipping, pcm };
}

export const wavFromPcm = (pcm, rate) => {
  const header = Buffer.alloc(44);
  for (const [offset, name] of [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']]) header.write(name, offset);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
};
