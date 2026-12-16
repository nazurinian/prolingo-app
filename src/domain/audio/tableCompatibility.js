import { getItemPartText, getRecordAudioNo, getStableAudioIdentity, getVocabIdentity, normalizeAudioVocabIdentity, sanitizeFilename } from '../../utils/audioUtils.js';
import { sha256Hex } from '../text/textCanonicalFingerprintDomain.js';
import { contentKey, spokenKey, recordingIntent, sharedFilename } from './tableRecording.js';
import { resolveTableAudioBookId } from './audioStagingDomain.js';

export const parts = ['word', 'word_idn', 'sentence', 'meaning',
  ...Array.from({ length: 5 }, (_, i) => ['exp' + (i+1) + '_en', 'exp' + (i+1) + '_idn']).flat()];
export const emptyCatalog = () => ({ version: 1, revision: 0, recordings: [], links: [] });
export const recordingKey = ({ path, digest }) => sha256Hex(JSON.stringify([1, path, digest]));

// The old printed sequence and the two local volumes both reuse IDs. An
// offset is never evidence on its own. Require agreement with the authored word.
export function masterAlias(filename, path, rows, scheme = 'auto') {
  const m = /^MASTER_(\d+)_(.+)_[^_]+_(?:word_idn|word|sentence|meaning|exp[1-5]_(?:en|idn))\.(?:wav|mp3|ogg|webm)$/i.exec(filename);
  if (!m) return null;
  const n = Number(m[1]);
  const second = scheme === 'part2' || (scheme === 'auto' && /534[-_]1033/i.test(path));
  const numbers = second ? [n + 533] : scheme === 'printed' && n >= 890 ? [n, n + 37] : [n];
  const matches = numbers.map(no => rows.get('MASTER_' + String(no).padStart(4,'0')))
    .filter(row => row && sanitizeFilename(row.word) === m[2]);
  return { row: matches.length === 1 ? matches[0] : null, raw: 'MASTER_' + m[1],
    scheme: second ? 'part2' : scheme === 'printed' ? 'printed' : 'canonical' };
}

function unique(map, key, row) {
  if (key) map.set(key, map.has(key) && map.get(key) !== row ? null : row);
}
export function matchIndex(playlist) {
  const ids = new Map(), numbers = new Map();
  for (const row of playlist) {
    if (!row.isStructured) continue;
    const id = getVocabIdentity(row);
    unique(ids, id, row);
    unique(ids, normalizeAudioVocabIdentity(id), row);
    unique(numbers, getRecordAudioNo(row), row);
  }
  return { ids, numbers };
}

export function candidate(rec, index, scheme = 'auto') {
  const { filename, part, path } = rec;
  if (!part || !index.ids.size) return {};
  const master = masterAlias(filename, path, index.ids, scheme);
  if (master) return master;
  const name = filename.toUpperCase();
  let pos = name.lastIndexOf('_');
  while (pos > 0) {
    const prefix = name.slice(0,pos);
    if (index.ids.has(prefix)) return { row: index.ids.get(prefix), scheme: 'vocab', raw: prefix };
    pos = name.lastIndexOf('_', pos-1);
  }
  const raw = /^(\d+)_/.exec(name)?.[1];
  return { row: index.numbers.get(Number(raw)), raw, scheme: 'number' };
}

export function proposeLinks(records, playlist, links, scheme) {
  const index = matchIndex(playlist);
  const existing = new Set(links.map(l => l.id));
  const proposals = [], unresolved = [];
  let known = 0, adjusted = 0;
  const cache = new Map();
  for (const rec of records) {
    if (existing.has(rec.id)) { known++; continue; }
    const match = candidate(rec, index, scheme);
    const { row } = match;
    if (!row || !getItemPartText(row, rec.part).trim()) { unresolved.push(rec); continue; }
    const vocab = getVocabIdentity(row);
    const key = JSON.stringify([vocab,rec.part]);
    if (!cache.has(key)) cache.set(key, contentKey(row,rec.part));
    if (['printed','part2'].includes(match.scheme) && match.raw !== vocab) adjusted++;
    proposals.push({ id: rec.id, content: cache.get(key), part: rec.part, vocab, raw: match.raw, scheme: match.scheme });
  }
  return { proposals, known, unresolved, adjusted };
}

export function mergeCatalog(base, recordings, links) {
  const combine = (before, incoming) => {
    const map = new Map(before.map(r => [r.id,r]));
    for (const r of incoming) {
      const old = map.get(r.id);
      if (old && (old.content !== r.content || old.part !== r.part || old.digest !== r.digest))
        throw Error('Conflicting recording or approved text. Original links kept.');
      if (!old) map.set(r.id,r);
    }
    return [...map.values()];
  };
  return { ...base, revision: base.revision + 1, recordings: combine(base.recordings, recordings), links: combine(base.links, links) };
}

// Project a new address for this view only. A legacy approval is never
// converted to a generation receipt, even when a voice label is recognized.
export function libraryInventory(catalog, playlist, staged = []) {
  const out = {}, byContent = new Map();
  const links = new Map(catalog.links.map(l => [l.id,l]));
  function add(key, value) {
    if (!byContent.has(key)) byContent.set(key, []);
    byContent.get(key).push(value);
  }
  for (const rec of catalog.recordings) {
    const link = links.get(rec.id);
    if (link) add(link.content, { rec, link });
  }
  for (const rec of staged) {
    if (rec.hasBlob && rec.publication && rec.metadata?.content && rec.metadata.render)
      add(rec.metadata.content, { rec, generated: true });
  }
  if (!byContent.size) return out;
  for (const item of playlist) {
    if (!item.isStructured) continue;
    for (const part of parts) {
      const matches = byContent.get(contentKey(item, part));
      if (!matches) continue;
      const vocabId = getVocabIdentity(item), mapKey = getStableAudioIdentity(item) + '_' + part;
      const speech = spokenKey(item, part);
      for (const { rec, generated, link } of matches) {
        const common = { mapKey, part, vocabId, bookId: resolveTableAudioBookId(item),
          voiceId: rec.voiceId, filename: rec.filename, size: rec.size };
        if (generated) {
          if (rec.mapKey === mapKey && rec.vocabId === vocabId) continue;
          const profile = rec.metadata.profile;
          const exactEdge = rec.engine === 'edge' && profile?.[0] === 'edge-v1' && profile[1] === rec.voiceId
            && rec.metadata.fingerprint === sha256Hex(JSON.stringify([2,rec.metadata.content,profile]));
          const geminiTarget = rec.engine === 'gemini' && rec.batchSessionId &&
            Array.isArray(rec.metadata.batchSpeech) && rec.metadata.batchSpeech.includes(speech);
          const render = exactEdge ? JSON.stringify([1,speech,'edge',rec.voiceId,profile[2],profile[3]])
            : geminiTarget ? JSON.stringify([1,speech,'gemini',rec.voiceId]) : null;
          (out[mapKey] ??= []).push({ ...common, sourceType: 'staging', stagingId: rec.id,
            filename:sharedFilename(item,part,rec),
            engine: rec.engine, shared: true, createdAt: rec.createdAt, batchSessionId: rec.batchSessionId,
            ...(render ? { render } : { attachedSpeech: speech }) });
        } else {
          (out[mapKey] ??= []).push({ ...common, sourceType: 'library', sourceId: rec.id,
            digest: rec.digest, mime: rec.mime, attachedSpeech: speech, originMatch: link.vocab === vocabId && link.part === part });
        }
      }
    }
  }
  return out;
}

export function sharedContent(decks, parse) {
  const owners = new Map(), shared = new Set();
  for (const deck of Object.values(decks)) {
    for (const csv of new Set([deck.content,deck.baselineContent])) {
      if (!csv) continue;
      for (const row of parse(csv)) {
        for (const part of parts) {
          const key = contentKey(row,part);
          if (!key) continue;
          const owner = JSON.stringify([deck.deckId,row.vocabId,part]);
          if (owners.has(key) && owners.get(key) !== owner) shared.add(key);
          owners.set(key,owner);
        }
      }
    }
  }
  return shared;
}

// Old Table publications prove the exact V1 speech key but don't store text.
// Reconstruct only when an actual saved/draft card reproduces that receipt.
// Never write back to the publication or reclassify unknown files as exact.
export function projectPriorReceipts(records,decks,parse) {
  const pending = records.filter(r=>r.hasBlob && r.publication && r.metadata?.render && !r.metadata.content);
  if (!pending.length) return records;
  const lookup = new Map();
  for (const record of pending) {
    if (!lookup.has(record.vocabId)) lookup.set(record.vocabId,[]);
    lookup.get(record.vocabId).push(record);
  }
  const resolved = new Map();
  for (const deck of Object.values(decks)) {
    for (const csv of new Set([deck.content,deck.baselineContent])) {
      if (!csv) continue;
      for (const row of parse(csv)) {
        for (const record of lookup.get(row.vocabId) ?? []) {
          if (resolved.has(record.id) || !parts.includes(record.part) ||
            record.mapKey !== getStableAudioIdentity(row)+'_'+record.part) continue;
          let old;
          try { old = JSON.parse(record.metadata.render); } catch { continue; }
          if (!Array.isArray(old) || !record.voiceId) continue;
          const intent = recordingIntent(row,record.part,{generatorEngine:record.engine,
            edgeVoice:record.voiceId,edgeIndonesianVoice:record.voiceId,aiVoiceName:record.voiceId,
            edgeRate:old[4],edgePitch:old[5]});
          if (intent?.render === record.metadata.render && intent.speech === record.metadata.speech)
            resolved.set(record.id,{...record,metadata:{...record.metadata,...intent}});
        }
      }
    }
  }
  return records.map(r=>resolved.get(r.id) ?? r);
}
