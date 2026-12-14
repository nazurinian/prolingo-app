import { getItemPartText, getStableAudioIdentity, getVocabIdentity, isIndonesianAudioPart } from '../../utils/audioUtils.js';
import { sha256Hex } from '../text/textCanonicalFingerprintDomain.js';

// Compare the actual request, including whitespace. Never persist the spoken text in the audio ledger.
export function spokenKey(item, part) {
  const text = getItemPartText(item, part);
  if (!text?.trim()) return null;
  return sha256Hex(JSON.stringify([getVocabIdentity(item), getStableAudioIdentity(item),
    part, isIndonesianAudioPart(part) ? 'id' : 'en', text]));
}

export function recordingIntent(item, part, settings) {
  const { generatorEngine: engine, edgeRate, edgePitch, edgeVoice, edgeIndonesianVoice, aiVoiceName } = settings;
  const edge = engine === 'edge';
  const voice = edge ? (isIndonesianAudioPart(part) ? edgeIndonesianVoice : edgeVoice) : aiVoiceName;
  const speech = spokenKey(item, part);
  if (!speech || !voice || (!edge && (engine !== 'gemini' || isIndonesianAudioPart(part)))) return null;
  return { speech, render: JSON.stringify([1, speech, engine, voice, ...(edge ? [String(edgeRate), String(edgePitch)] : [])]) };
}

function project(inventory, playlist, map) {
  const rows = new Map(playlist.map(item => [getStableAudioIdentity(item), item]));
  const out = {};
  for (const [key, variants] of Object.entries(inventory)) {
    for (const variant of variants) {
      const part = variant.part || key.match(/_(word_idn|word|sentence|meaning|exp[1-5]_(?:en|idn))$/)?.[1];
      if (!part || !key.endsWith('_' + part)) continue;
      const item = rows.get(key.slice(0, -part.length - 1));
      if (!item) continue;
      const result = map(variant, item, part);
      if (result) (out[key] ??= []).push(result);
    }
  }
  return out;
}

// Explicit file attachment grants playback for this exact input only. It proves no generation parameters.
export const attachToRows = (inventory, playlist) => project(inventory, playlist, (v, item, part) =>
  ({ ...v, part, attachedSpeech: spokenKey(item, part), verified: false }));

export const playableInventory = (inventory, playlist, settings) => project(inventory, playlist, (v, item, part) => {
  if (v.attachedSpeech) return v.attachedSpeech === spokenKey(item, part) ? v : null;
  if (!v.render || !v.voiceId) return null;
  const intent = recordingIntent(item, part, { ...settings, generatorEngine: v.engine,
    edgeVoice: v.voiceId, edgeIndonesianVoice: v.voiceId, aiVoiceName: v.voiceId });
  return intent?.render === v.render ? v : null;
});
