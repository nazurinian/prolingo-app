import { inspectMp3Frames } from './bookQaAudioBytes.js';
import { resolveTableAudioPartFromFilename, resolveTableAudioVoiceFromFilename } from './audioFolderLifecycleService.js';
import { parseTableAudioZipCentralDirectory } from './tableAudioZipArchiveService.js';
import { initialEdgeVoices } from '../../constants/voiceConstants.js';
import { updateCrc32 } from './browserZipService.js';
import { recordingKey } from '../../domain/audio/tableCompatibility.js';
import { digest, saveBytes } from '../persistence/tableLibrary.js';

export const maxClip = 64 * 1024 ** 2;
export const isClip = name => /\.(wav|mp3|ogg|webm)$/i.test(name);
export function audioMime(b) {
  if (!b || b.length < 12) return null;
  const head = String.fromCharCode(...b.subarray(0,12));
  if (head.startsWith('RIFF') && head.endsWith('WAVE') && b.length > 44) {
    const view = new DataView(b.buffer,b.byteOffset,b.byteLength);
    if (view.getUint32(4,true)+8 !== b.length) return null;
    let format = false, data = false;
    for (let offset=12; offset < b.length;) {
      if (offset + 8 > b.length) return null;
      const tag = view.getUint32(offset), size = view.getUint32(offset+4,true);
      if (tag === 0x666d7420 && size >= 16) format = true;
      if (tag === 0x64617461 && size > 0) data = true;
      offset += 8 + size + size%2;
      if (offset > b.length) return null;
    }
    return format && data ? 'audio/wav' : null;
  }
  if (head.startsWith('OggS')) return 'audio/ogg';
  if (head.startsWith('\x1aE\xdf\xa3')) return 'audio/webm';
  if (head.startsWith('ID3') || (b[0] === 255 && (b[1] & 224) === 224)) {
    inspectMp3Frames(b);
    return 'audio/mpeg';
  }
  return null;
}

async function unpack(file, entry, source) {
  if (!entry) return new Uint8Array(await file.arrayBuffer());
  const { localHeaderOffset: pos, compressedSize, uncompressedSize, compressionMethod, flags } = entry;
  if (flags & 1 || ![0,8].includes(compressionMethod) || compressedSize > maxClip) throw Error('Unsupported ZIP member');
  const slice = (start,end) => source ? source.slice(start,end) : file.slice(start,end).arrayBuffer();
  const header = new DataView(await slice(pos,pos+30));
  if (header.getUint32(0,true) !== 0x04034b50 || header.getUint16(8,true) !== compressionMethod) throw Error('Bad ZIP header');
  const start = pos + 30 + header.getUint16(26,true) + header.getUint16(28,true);
  if (start + compressedSize > file.size) throw Error('Truncated ZIP member');
  let bytes;
  if (!compressionMethod) bytes = new Uint8Array(await slice(start,start+compressedSize));
  else {
    bytes = new Uint8Array(uncompressedSize);
    const reader = file.slice(start,start+compressedSize).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    let offset = 0;
    try {
      for (;;) {
        const { done,value } = await reader.read();
        if (done) break;
        bytes.set(value,offset);
        offset += value.length;
      }
    } finally { await reader.cancel(); }
    if (offset !== bytes.length) throw Error('Invalid decoded size');
  }
  if (bytes.length !== uncompressedSize || ((updateCrc32(0xffffffff, bytes) ^ 0xffffffff) >>> 0) !== entry.crc32)
    throw Error('ZIP checksum failed');
  return bytes;
}

// A single scan holds at most one small archive and one bounded write batch.
// Metadata preview never writes. Re-reading on acceptance detects file changes.
export async function scanCollection(files, { write = false, onChunk, progress = () => {}, checkpoint = () => {}, samples } = {}) {
  const records = new Map(), rejected = [], formats = new Map(), pending = new Map();
  let buffered = 0, checked = 0, corrected = 0;
  async function flush() {
    if (pending.size) {
      if (onChunk) await onChunk(pending);
      else await saveBytes(pending);
    }
    pending.clear();
    buffered = 0;
  }
  for (const file of files) {
    const zip = /\.zip$/i.test(file.name);
    if (!zip && !isClip(file.name)) continue;
    const entries = zip ? await parseTableAudioZipCentralDirectory(file,true) : [null];
    const source = zip && file.size <= maxClip ? await file.arrayBuffer() : null;
    for (const entry of entries) {
      const relative = entry?.filename ?? file.name;
      if (!isClip(relative)) continue;
      const filename = relative.split(/[\\/]/).pop();
      const path = (file.webkitRelativePath || file.name) + (zip ? '/' + relative : '');
      const size = entry?.uncompressedSize ?? file.size;
      if (++checked > 150000) throw Error('Select fewer than 150,000 recordings at once.');
      if (checked % 64 === 1) {
        progress(checked, file.name);
        await checkpoint();
      }
      let bytes, mime;
      try {
        if (!size || size > maxClip) throw Error('Empty or over 64 MiB');
        bytes = await unpack(file,entry,source);
        mime = audioMime(bytes);
        if (!mime) throw Error('Unknown audio header');
      } catch (e) {
        rejected.push({path, reason:e.message});
        continue;
      }
      const hash = await digest(bytes);
      if (mime === 'audio/mpeg' && /\.wav$/i.test(filename)) corrected++;
      if ((write || onChunk) && !formats.has(hash)) {
        pending.set(hash, bytes);
        buffered += bytes.length;
        if (buffered >= 4 * 1024 ** 2 || pending.size >= 128) await flush();
      }
      formats.set(hash,size);
      const part = resolveTableAudioPartFromFilename(filename);
      const voiceId = resolveTableAudioVoiceFromFilename({ fileName: filename, part, edgeVoices: initialEdgeVoices });
      const rec = { path, filename, part, voiceId, digest: hash, size, mime };
      rec.id = recordingKey(rec);
      records.set(rec.id, rec);
      if (samples) samples.set(rec.id,{file,entry});
    }
  }
  await flush();
  return { recordings:[...records.values()], checked, corrected, rejected, unique:formats.size,
    bytes:[...formats.values()].reduce((a,b)=>a+b,0) };
}

export async function sampleClip(source, rec) {
  const bytes = await unpack(source.file,source.entry);
  if (await digest(bytes) !== rec.digest) throw Error('Audio changed. Analyze again.');
  return new Blob([bytes],{type:rec.mime});
}
