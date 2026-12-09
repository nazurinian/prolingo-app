import { readBookPackageBrowserVoice, resolveBookPackageTts } from './bookQaAudioPackageDomain.js';
import { resolveBookOrdinaryLive } from './bookQaOrdinaryPlaybackDomain.js';

export const bookPresetSlotKey = ({ block, segment, channel, representation }) => {
  const unit = segment && block?.units?.find(row => row.id === segment.unitId);
  return JSON.stringify([channel, representation, block?.id, block?.uid, unit?.id, unit?.uid, segment?.id, segment?.uid]);
};

export const bookPresetPlaybackOrder = (slot, override) => {
  if (slot.primarySource === 'unassigned') {
    return slot.unassignedPolicy === 'ordinary-combination' ? ['ordinary-combination', 'skip'] : ['skip'];
  }
  return [slot.primarySource, ...(override ? ['override-live'] : []), ...slot.policy];
};

export const resolveBookPresetSpeech = (slot, step, {
  override, ordinary, document, block, segment, channel, representation, inventory, loaded, language
}) => {
  if (step === 'auto') return resolveBookPackageTts(slot, step, inventory, { language, loaded });
  const live = step === 'live' ? slot.live : step === 'override-live' ? override : slot.customLive;
  if (live && step !== 'ordinary-combination') {
    return { ...readBookPackageBrowserVoice(live.identity, inventory, { loaded }), rate: live.rate ?? 1, pitch: live.pitch ?? 1,
      origin: step === 'live' ? 'preset-primary' : step === 'override-live' ? 'preset-override' : 'preset-custom-tts' };
  }
  if (step === 'ordinary-combination' || step === 'custom-tts' && slot.followOrdinary) {
    const speech = resolveBookOrdinaryLive({ live: ordinary?.browser.combination }, document, block, segment,
      channel, representation, inventory, loaded);
    return { ...speech, rate: speech.rate ?? ordinary?.browser.speed?.[channel], origin: 'ordinary-combination' };
  }
  return { status: 'unavailable', voice: null };
};
