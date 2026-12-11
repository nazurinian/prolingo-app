import { resolveBookCardHeading, resolveBookHeadingRead, resolveBookMainTitle } from './textBookHeadingDomain.js';
import { resolveTextParagraphCardRole } from './textParagraphRoleDomain.js';
import { resolveTextStructuredEffectiveDownloadVoice } from './textStructuredAudioDownloadProfileDomain.js';
import { buildTextStructuredAudioRenderFingerprint } from './textStructuredAudioRenderFingerprintDomain.js';
import { bookAudioLanguage } from './bookQaAudioOverrideDomain.js';
import { resolveBookRecordedProfile } from './bookQaRecordedProfileDomain.js';
import { resolveBookPackageSlot } from './bookQaAudioPackageDomain.js';
import { readBookOrdinaryRecorded } from './bookQaOrdinaryPlaybackDomain.js';

export const BOOK_HEADING_LABELS = Object.freeze({
  mainTitle: 'Main Title', paragraph: 'Paragraph Heading', scene: 'Conversation Scene Heading'
});

export const resolveBookAtomicHeading = (document, block, slot, channel) => {
  if (!document?.uid || !['mainTitle', 'heading'].includes(slot) || !['text', 'meaning'].includes(channel)) return null;
  const owner = slot === 'mainTitle' ? document : block;
  if (!owner?.uid || (slot === 'heading' && (!['paragraph', 'conversation'].includes(block.blockType)
    || resolveTextParagraphCardRole(block) === 'title'))) return null;
  const heading = slot === 'mainTitle' ? resolveBookMainTitle(document) : resolveBookCardHeading(block);
  if (heading.diagnostic || (slot === 'mainTitle' && !heading.saved)) return null;
  const content = channel === 'text' ? heading.en : heading.id;
  if (!content) return null;
  const key = slot === 'mainTitle' ? 'mainTitle' : block.blockType === 'paragraph' ? 'paragraph' : 'scene';
  return {
    key, content, channel, slot, ownerUid: owner.uid, blockId: block?.id ?? null,
    id: JSON.stringify([owner.uid, slot, channel]),
    language: channel === 'text' ? document.textLanguage : document.meaningLanguage
  };
};

export const buildBookAtomicAudioRequest = (document, block, slot, channel, profile) => {
  const atomic = resolveBookAtomicHeading(document, block, slot, channel);
  if (!atomic || !profile?.voiceId || (profile.engine && profile.engine !== 'edge')) return null;
  const render = buildTextStructuredAudioRenderFingerprint({
    content: atomic.content, language: atomic.language, channel,
    engine: 'edge', voiceId: profile.voiceId, rate: profile.rate, pitch: profile.pitch,
    rendererVersion: profile.rendererVersion, codecProfile: profile.codecProfile
  });
  return { kind: 'heading', target: { documentId: document.id, documentUid: document.uid, slot,
    ...(slot === 'heading' ? { cardId: block.id, cardUid: block.uid } : {}) },
  fingerprint: render.renderFingerprint, descriptor: render.descriptor };
};

const globalRender = (preferences, channel) => ({
  voiceId: resolveTextStructuredEffectiveDownloadVoice({ preferences, channel }).voiceId,
  rate: preferences.edgeRate, pitch: preferences.edgePitch
});

const resolveHeadingPackage = (document, block, slot, channel, options) =>
  resolveBookPackageSlot(document, slot === 'mainTitle' ? null : block, null, channel, 'heading', options);

export const planBookAtomicGeneration = (document, block, slot, channel, preferences, options = null, coverage = false) => {
  const scoped = resolveHeadingPackage(document, block, slot, channel, options);
  return buildBookAtomicAudioRequest(document, block, slot, channel,
    scoped ? (coverage ? scoped.exactProfile : scoped.generationProfile) : globalRender(preferences, channel));
};

export const captureBookHeadingPackageProfiles = (document, optionsByChannel, approvedMapping = () => undefined) =>
  Object.fromEntries(['text', 'meaning'].map(channel => {
    const preferences = optionsByChannel[channel]?.preferences ?? {};
    const profile = resolveBookRecordedProfile(globalRender(preferences, channel),
      bookAudioLanguage(document, channel), 'split', preferences).profile;
    const browser = approvedMapping({ channel, representation: 'heading', profile });
    return [channel, { heading: browser ? { profile, browser } : { profile } }];
  }));

export const planBookAtomicPlayback = (document, block, slot, channel, options) => {
  const scoped = resolveHeadingPackage(document, block, slot, channel, options);
  if (scoped) return scoped.local.filter(entry => entry.status === 'compatible')
    .map(entry => buildBookAtomicAudioRequest(document, block, slot, channel, entry.profile)).filter(Boolean);
  if (options.ordinaryPlayback) {
    const selected = readBookOrdinaryRecorded(options.ordinaryPlayback, document, slot === 'mainTitle' ? null : block, null, channel, 'heading');
    const request = selected?.status === 'compatible' && buildBookAtomicAudioRequest(document, block, slot, channel, selected.profile);
    return request ? [request] : [];
  }
  if (options.audioSourceMode === 'tts-only') return [];
  const preferences = options.preferences ?? {};
  const fallback = globalRender(preferences, channel);
  const globalPin = options.audioSourceMode === 'custom-local' ? options.globalRecordedPins?.[channel] : null;
  const order = options.globalPlaybackOrder?.channels?.[channel] ?? [];
  const hasPin = globalPin != null;
  const profiles = options.audioSourceMode === 'custom-local' ? (hasPin ? [globalPin] : []) : order.length ? order : [fallback];
  return profiles.map(candidate => resolveBookRecordedProfile(candidate, bookAudioLanguage(document, channel), 'split', preferences, { exact: hasPin }))
    .filter(entry => entry.status === 'compatible')
    .map(entry => buildBookAtomicAudioRequest(document, block, slot, channel, entry.profile)).filter(Boolean);
};

export const bookHeadingBoundarySteps = (document, block, channels, { explicit = false } = {}) => {
  const prefs = resolveBookHeadingRead(document);
  const slot = block ? 'heading' : 'mainTitle';
  return channels.map(channel => resolveBookAtomicHeading(document, block, slot, channel))
    .filter(step => step && (explicit || prefs[step.key]));
};
