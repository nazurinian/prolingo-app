import { readBookPackageBrowserVoice, resolveBookPackageTts } from './bookQaAudioPackageDomain.js';
import { bookAudioLanguage } from './bookQaAudioOverrideDomain.js';
import { resolveBookOrdinaryLive } from './bookQaOrdinaryPlaybackDomain.js';
import { getTextStructuredSegmentSpeakerId } from './textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from './textCanonicalFingerprintDomain.js';

export const BOOK_EXPLICIT_OVERRIDE = Symbol('explicit Book preset override');

export const hasBookExplicitOverrideChange = (previous, mode, choices) => {
  const normalized = values => Object.fromEntries(Object.entries(values ?? {}).flatMap(([role, channels]) =>
    Object.keys(channels).length ? [[role, Object.fromEntries(Object.entries(channels).map(([channel, live]) =>
      [channel, { ...live, rate: live.rate ?? 1, pitch: live.pitch ?? 1 }]))]] : []));
  const next = normalized(choices);
  const prior = normalized(previous?.choices);
  return (Object.keys(next).length > 0 && mode !== previous?.mode)
    || canonicalJsonStringify(prior) !== canonicalJsonStringify(next);
};

export const bookOverrideRole = (block, segment, representation, headingSlot) => {
  if (representation === 'heading') return headingSlot === 'mainTitle' ? 'title' : 'heading';
  if (block?.blockType === 'paragraph') return 'narrator';
  const speaker = getTextStructuredSegmentSpeakerId(segment);
  return speaker ? `speaker:${speaker}` : null;
};

export const readBookPresetOverride = (overrides, { block, segment, channel, representation, headingSlot }) => {
  const explicit = overrides?.get(BOOK_EXPLICIT_OVERRIDE);
  if (explicit) {
    const role = explicit.mode === 'full' ? 'all' : bookOverrideRole(block, segment, representation, headingSlot);
    const live = explicit.choices[role]?.[channel];
    return live ? { ...live, explicit: true } : null;
  }
  return overrides?.get(bookPresetSlotKey({ block, segment, channel, representation }));
};

export const bookPresetSlotKey = ({ block, segment, channel, representation }) => {
  const unit = segment && block?.units?.find(row => row.id === segment.unitId);
  return JSON.stringify([channel, representation, block?.id, block?.uid, unit?.id, unit?.uid, segment?.id, segment?.uid]);
};

export const bookPresetPlaybackOrder = (slot, override) => {
  const policy = slot.primarySource === 'unassigned'
    ? slot.unassignedPolicy === 'ordinary-combination' ? ['ordinary-combination', 'skip'] : ['skip']
    : [slot.primarySource, ...(override && !override.explicit ? ['override-live'] : []), ...slot.policy];
  if (override?.explicit) return ['override-live', ...policy];
  return policy;
};

export const resolveBookPresetSpeech = (slot, step, {
  override, ordinary, document, block, segment, channel, representation, inventory, loaded
}) => {
  const language = bookAudioLanguage(document, channel);
  if (step === 'auto') return resolveBookPackageTts(slot, step, inventory, { language, loaded });
  const live = step === 'live' ? slot.live : step === 'override-live' ? override : slot.customLive;
  if (live && step !== 'ordinary-combination') {
    return { ...readBookPackageBrowserVoice(live.identity, inventory, { loaded, language }), rate: live.rate ?? 1, pitch: live.pitch ?? 1,
      origin: step === 'live' ? 'preset-primary' : step === 'override-live' ? 'preset-override' : 'preset-custom-tts' };
  }
  if (step === 'ordinary-combination' || step === 'custom-tts' && slot.followOrdinary) {
    const speech = resolveBookOrdinaryLive({ live: ordinary?.browser.combination }, document, block, segment,
      channel, representation, inventory, loaded);
    return { ...speech, rate: speech.rate ?? ordinary?.browser.speed?.[channel], origin: 'ordinary-combination' };
  }
  return { status: 'unavailable', voice: null };
};
