import { resolveTableAudioBookId } from './audioStagingDomain.js';
import { getAudioFilenameIdentity, getAudioVoiceFilenameLabel, sanitizeFilename, getItemPartText, getStableAudioIdentity, getVocabIdentity, isIndonesianAudioPart } from '../../utils/audioUtils.js';
import { sha256Hex } from '../text/textCanonicalFingerprintDomain.js';

// Compare the actual request, including whitespace. Never persist the spoken text in the audio ledger.
export function spokenKey(item, part) {
  const text = getItemPartText(item, part);
  if (!text?.trim()) return null;
  return sha256Hex(JSON.stringify([getVocabIdentity(item), getStableAudioIdentity(item),
    part, isIndonesianAudioPart(part) ? 'id' : 'en', text]));
}

// Keep the V1 address as a receipt. This second key only describes speech,
// independent of the CSV, NO, deck and EXP order. Never fold punctuation.
export function contentKey(item, part) {
  const text = getItemPartText(item, part);
  return text?.trim() ? sha256Hex(JSON.stringify([2, isIndonesianAudioPart(part) ? 'id' : 'en',
    part === 'word' || part === 'word_idn' ? 'word' : 'sentence', text])) : null;
}

export function recordingIntent(item, part, settings) {
  const { generatorEngine: engine, edgeRate, edgePitch, edgeVoice, edgeIndonesianVoice, aiVoiceName } = settings;
  const edge = engine === 'edge';
  const voice = edge ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice) : aiVoiceName;
  const speech = spokenKey(item, part);
  if (!speech || !voice || (!edge && (engine !== 'gemini' || isIndonesianAudioPart(part)))) return null;
  // Gemini model is server-selected. Don't infer exact cross-card generation
  // equivalence until the response carries a model identity.
  const content = contentKey(item, part);
  const profile = edge ? ['edge-v1', voice, String(edgeRate), String(edgePitch), 'mp3'] : null;
  const fingerprint = profile ? sha256Hex(JSON.stringify([2,content,profile])) : null;
  return { speech, content, profile, fingerprint, render: JSON.stringify([1, speech, engine, voice, ...(edge ? [String(edgeRate), String(edgePitch)] : [])]) };
}

// ZIP and MP3 copies use the target address. Never change the source record.
export function sharedFilename(item, part, record) {
  const extension = record.filename?.match(/\.(mp3|wav|webm|ogg)$/i)?.[0] || (record.engine === 'edge' ? '.mp3' : '.wav');
  return [getAudioFilenameIdentity(item),sanitizeFilename(item.word),getAudioVoiceFilenameLabel(record.voiceId),part].join('_') + extension;
}

function project(inventory, playlist, map) {
  const rows = new Map();
  for (const item of playlist) {
    const address = getStableAudioIdentity(item);
    if (!rows.has(address)) rows.set(address, []);
    rows.get(address).push(item);
  }
  const out = {};
  for (const [key, variants] of Object.entries(inventory)) {
    for (const variant of variants) {
      const part = variant.part || key.match(/_(word_idn|word|sentence|meaning|exp[1-5]_(?:en|idn))$/)?.[1];
      if (!part || !key.endsWith('_' + part)) continue;
      const candidates = rows.get(key.slice(0, -part.length - 1)) || [];
      const scope = value => String(value || '').trim().toUpperCase();
      const matches = candidates.filter(item =>
        (!variant.vocabId || scope(variant.vocabId) === scope(getVocabIdentity(item))) &&
        (!variant.bookId || scope(variant.bookId) === scope(resolveTableAudioBookId(item))));
      if (matches.length !== 1) continue;
      const item = matches[0];
      const result = map({ ...variant, vocabId: getVocabIdentity(item), bookId: resolveTableAudioBookId(item) }, item, part);
      if (result) (out[key] ??= []).push(result);
    }
  }
  return out;
}

// Explicit file attachment grants playback for this exact input only. It proves no generation parameters.
export const attachToRows = (inventory, playlist) => project(inventory, playlist, (v, item, part) =>
  spokenKey(item, part) ? { ...v, part, attachedSpeech: spokenKey(item, part), content: contentKey(item, part), render: null, verified: false } : null);

export const playableInventory = (inventory, playlist) => project(inventory, playlist, (v, item, part) => {
  const speech = spokenKey(item, part);
  if (!speech) return null;
  if (v.attachedSpeech) return v.attachedSpeech === speech ? v : null;
  if (!v.render || !v.voiceId) return null;
  try {
    const key = JSON.parse(v.render);
    if (!Array.isArray(key) || key[0] !== 1 || key[1] !== speech || key[2] !== v.engine || key[3] !== v.voiceId) return null;
    return (v.engine === 'edge' && key.length === 6) ||
      (v.engine === 'gemini' && key.length === 4 && !isIndonesianAudioPart(part)) ? v : null;
  } catch { return null; }
});
