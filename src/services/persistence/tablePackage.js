import { recordingKey, parts, mergeCatalog } from '../../domain/audio/tableCompatibility.js';
import { audioMime, maxClip } from '../audio/tableCollection.js';
import { digest, readBytes, saveBytes } from './tableLibrary.js';
import { validateProgress } from '../progress/deckProgress.js';
import { parseTableRecords, validateTableRecords } from '../../utils/csvUtils.js';

export const packageKinds = ['Complete','Deck','Audio','Study','Registry'];
const magic = 'PLTABLE1';
const maxManifest = 96 * 1024 ** 2;
const sha = /^[0-9a-f]{64}$/;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const encode = value => new TextEncoder().encode(value);
const decode = bytes => new TextDecoder('utf-8',{ fatal:true }).decode(bytes);
const fail = detail => { throw Error('Invalid Table package: ' + detail); };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
function unique(rows, key) {
  if (!Array.isArray(rows) || rows.length > 250000 || new Set(rows.map(key)).size !== rows.length) fail('duplicate or invalid list');
}
function validateDecks(decks) {
  if (!object(decks)) fail('decks');
  unique(Object.values(decks),r=>r.deckId);
  for (const [name,row] of Object.entries(decks)) {
    if (!name.trim() || !uuid.test(row.deckId) || typeof row.content !== 'string') fail('deck identity');
    for (const text of new Set([row.content,row.baselineContent])) {
      if (text === undefined || text === '') continue;
      if (typeof text !== 'string') fail('deck content');
      const rows = parseTableRecords(text);
      if (!validateTableRecords(rows).isValid || (!rows.length && text.trim().split(/\r?\n/).length > 1)) fail('deck rows');
    }
    if (row.sources && (!object(row.sources) || Object.values(row.sources).some(s=>s && typeof s.baselineContent !== 'string')))
      fail('source layer');
  }
}

// Version gates are deliberately separate from the storage version. New readers
// must adapt a copy, validate the result and surface a preview before publication.
export function validatePackage(m) {
  if (m?.schema !== 1 || !packageKinds.includes(m.kind)) fail('unsupported version or data type');
  const includes = key => m.kind === 'Complete' || m.kind === key;
  for (const [type,key] of [['Deck','decks'],['Audio','audio'],['Study','study'],['Registry','registry']])
    if (includes(type) !== Object.hasOwn(m,key)) fail('missing or unexpected ' + type);
  if (m.decks !== undefined) validateDecks(m.decks);
  if (m.study !== undefined) validateProgress(m.study);
  if (m.registry !== undefined) {
    unique(m.registry,l=>l.id);
    for (const l of m.registry) if (!sha.test(l.id) || !sha.test(l.content) || !parts.includes(l.part)
      || typeof l.vocab !== 'string') fail('relationship');
  }
  const binaries = new Map(), formats = new Map();
  if (includes('Audio')) {
    const { recordings, staged, sessions } = m.audio;
    unique(recordings,r=>r.id);
    unique(staged,r=>r.record.id);
    unique(sessions,r=>r.id);
    function file(hash,size) {
      if (!sha.test(hash) || !Number.isSafeInteger(size) || size < 1 || size > maxClip
        || (binaries.has(hash) && binaries.get(hash)!==size)) fail('binary inventory');
      binaries.set(hash,size);
    }
    for (const r of recordings) {
      if (typeof r.path !== 'string' || typeof r.filename !== 'string' || r.path.split(/[\\/]/).pop() !== r.filename
        || r.id !== recordingKey(r) || (r.part !== null && !parts.includes(r.part))
        || (r.voiceId != null && typeof r.voiceId !== 'string')) fail('recording');
      if (formats.has(r.digest) && formats.get(r.digest)!==r.mime) fail('inconsistent format');
      formats.set(r.digest,r.mime);
      file(r.digest,r.size);
    }
    for (const {record:r,digest:hash} of staged) {
      if (r.mode !== 'table' || !r.id.startsWith('table|') || !r.mapKey || typeof r.hasBlob !== 'boolean'
        || (r.publication && !r.id.endsWith('|' + r.publication))) fail('staging identity');
      if (r.hasBlob) {
        if (r.binarySha256 != null && hash !== r.binarySha256) fail('retained recording checksum');
        file(hash,r.size);
      }
    }
    if (m.audio.history && !object(m.audio.history)) fail('history');
    for (const row of sessions) if (row.mode !== 'table' || typeof row.id !== 'string' ||
      typeof row.status !== 'string' || (row.requestedSpecs && !Array.isArray(row.requestedSpecs))
      || (row.outcomes && !Array.isArray(row.outcomes)) ||
      (row.audioIds && (!Array.isArray(row.audioIds) || row.audioIds.some(k=>!k.startsWith('table|'))))) fail('batch');
  }
  return binaries;
}

// Header: magic + manifest byte length + SHA-256 of the exact UTF-8 manifest.
// Each binary follows once, in first-reference order. No compression or re-encoding.
export async function packageHeader(m) {
  const inventory = validatePackage(m);
  const manifest = encode(JSON.stringify(m));
  if (manifest.length > maxManifest) fail('manifest too large');
  const header = encode(magic + String(manifest.length).padStart(10,'0') + await digest(manifest));
  return {inventory, chunks:[header,manifest]};
}

export async function packTable(m, stagedBlobs, progress) {
  const {inventory,chunks} = await packageHeader(m);
  await walk(inventory,async batch => {
    const stored = await readBytes(batch.map(([key])=>key));
    const chunk = [];
    for (const [index,[key,size]] of batch.entries()) {
      const bytes = stored[index] ?? await stagedBlobs.get(key)?.arrayBuffer();
      if (bytes?.byteLength !== size || await digest(bytes) !== key) fail('missing or changed audio');
      chunk.push(bytes);
    }
    chunks.push(new Blob(chunk));
  },progress);
  return new Blob(chunks,{type:'application/octet-stream'});
}

async function walk(inventory, visit, progress = () => {}) {
  let batch = [], bytes = 0, done = 0;
  for (const pair of inventory) {
    batch.push(pair);
    bytes += pair[1];
    if (bytes >= 4 * 1024 ** 2 || batch.length === 128) {
      await visit(batch);
      done += batch.length;
      progress(done,inventory.size);
      batch = [];
      bytes = 0;
    }
  }
  if (batch.length) await visit(batch);
}

export async function inspectTablePackage(file, progress, write = false, expected = null, checkpoint = () => {}) {
  const header = decode(await file.slice(0,82).arrayBuffer());
  const length = Number(header.slice(8,18));
  if (!header.startsWith(magic) || !Number.isSafeInteger(length) || length <= 0 || length > maxManifest) fail('header');
  const bytes = await file.slice(82,82+length).arrayBuffer();
  const proof = await digest(bytes);
  if (proof !== header.slice(18) || (expected && expected !== proof)) fail('manifest checksum');
  const manifest = JSON.parse(decode(bytes));
  const inventory = validatePackage(manifest);
  const library = new Map((manifest.audio?.recordings ?? []).map(r=>[r.digest,r.mime]));
  const offsets = new Map();
  let start = 82 + length;
  for (const [key,size] of inventory) {
    offsets.set(key,start);
    start += size;
  }
  if (start !== file.size) fail('incomplete or unexpected data');
  await walk(inventory,async batch => {
    await checkpoint();
    const from = offsets.get(batch[0][0]);
    const [last,size] = batch.at(-1);
    const chunk = await file.slice(from,offsets.get(last)+size).arrayBuffer();
    const pending = new Map();
    for (const [key,size] of batch) {
      const i = offsets.get(key)-from;
      const data = new Uint8Array(chunk,i,size);
      if (await digest(data) !== key) fail('audio checksum');
      if (library.has(key)) {
        const mime = audioMime(data);
        if (!mime || mime !== library.get(key)) fail('audio format');
        // IndexedDB clones the entire backing buffer of a view. Copy only
        // this clip, otherwise a single chunk gets stored once per member.
        if (write) pending.set(key,data.slice());
      }
    }
    if (pending.size) await saveBytes(pending);
  },progress);
  const stagedBlobs = new Map();
  for (const {record,digest:key} of manifest.audio?.staged ?? []) {
    if (record.hasBlob) stagedBlobs.set(key,file.slice(offsets.get(key),offsets.get(key)+record.size,record.mimeType));
  }
  return { manifest, proof, stagedBlobs };
}

export function reconcilePackage(base,m) {
  const catalog = mergeCatalog(base.catalog,m.audio?.recordings ?? [],m.registry ?? []);
  const decks = {...base.decks};
  const names = new Map(Object.entries(decks).map(([n,d])=>[d.deckId,n]));
  for (const [name,row] of Object.entries(m.decks ?? {})) {
    const old = names.get(row.deckId);
    if (old) {
      if (JSON.stringify(row) !== JSON.stringify(decks[old])) throw Error('Deck conflict with ' + old + '. Restore in a clean profile.');
      continue;
    }
    let label = name;
    for (let n=2; Object.hasOwn(decks,label); n++) label = name+' '+n;
    Object.defineProperty(decks,label,{value:row,enumerable:true});
  }
  return {catalog,decks};
}
