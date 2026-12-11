import { isBookBodyAudioCard } from './bookQaAudioDomain.js';
import { bookAudioLanguage } from './bookQaAudioOverrideDomain.js';
import { isBookPresetLiveIntent } from './bookQaAudioPackageDomain.js';
import { readBookOrdinaryRuntime, resolveBookOrdinaryLive } from './bookQaOrdinaryPlaybackDomain.js';
import { getTextStructuredSegmentSpeakerId } from './textStructuredSpeakerIdentityDomain.js';
import { resolveTextStructuredPlaybackRate } from './textStructuredPlaybackPreferenceDomain.js';

export function copyBookBrowserPreset(workspace, browser, voices, playbackPreferences) {
  const arrangement = browser?.selected ?? 'single';
  const runtime = readBookOrdinaryRuntime(browser && { system: 'browser', browser }, !browser);
  const { entries } = runtime.live;
  const bookCards = workspace.blocks.filter(isBookBodyAudioCard);
  const scoped = entries.filter(row => row.cardId);
  const base = { ...runtime, live: { entries: entries.filter(row => !row.cardId) } };
  const channels = ['text', 'meaning'];
  const recipe = { arrangement, mainTitle: {}, heading: {}, narrator: {}, speakers: [], exceptions: [] };
  let hasAssignment = false;
  let unavailable = false;
  let omitted = false;
  const assignment = (source, block, segment, channel, representation) => {
    const choice = resolveBookOrdinaryLive(source, workspace, block, segment, channel, representation, voices, true);
    if (!choice.identity) {
      if (choice.status === 'unavailable') unavailable = true;
      return null;
    }
    const { voiceURI, name, lang } = choice.voice ?? choice.identity;
    const live = { identity: { voiceURI, name, lang }, pitch: choice.pitch ?? 1,
      rate: choice.rate ?? browser?.speed?.[channel] ?? resolveTextStructuredPlaybackRate(playbackPreferences, channel) };
    if (!isBookPresetLiveIntent(live, bookAudioLanguage(workspace, channel))) {
      omitted = true;
      return null;
    }
    hasAssignment = true;
    if (!choice.voice) unavailable = true;
    return { source: 'live', live };
  };
  const role = (slots, block = null, segment = null) => Object.fromEntries(channels.flatMap(channel => {
    const rows = slots.flatMap(slot => {
      const live = assignment(base, block, segment, channel, slot);
      return live ? [[slot, live]] : [];
    });
    return rows.length ? [[channel, Object.fromEntries(rows)]] : [];
  }));
  recipe.mainTitle = role(['heading']);
  recipe.heading = role(['heading']);
  recipe.narrator = role(['split', 'full'], { blockType: 'paragraph' });
  if (arrangement === 'combination') {
    const segments = bookCards.filter(block => block.blockType === 'conversation').flatMap(block => block.segments);
    for (const [speakerId, speakerSegments] of Map.groupBy(segments, getTextStructuredSegmentSpeakerId)) {
      if (!speakerId) continue;
      const assignments = role(['split'], { blockType: 'conversation' }, speakerSegments[0]);
      if (Object.keys(assignments).length) recipe.speakers.push({ speakerId, channels: assignments });
    }
    // Combination presets have no default speaker slot for unidentified sentences.
    for (const block of bookCards.filter(card => card.blockType === 'conversation')) {
      const unnamed = block.segments.filter(segment => !getTextStructuredSegmentSpeakerId(segment));
      if (!unnamed.length || !entries.some(row => row.scope === 'all' && (!row.representation || row.representation === 'split'))) continue;
      for (const segment of unnamed) for (const channel of channels) {
        const unit = block.units.find(row => row.id === segment.unitId);
        if (!unit || !segment.uid || !unit.uid) { omitted = true; continue; }
        const live = assignment(runtime, block, segment, channel, 'split');
        if (live) recipe.exceptions.push({ cardId: block.id, cardUid: block.uid, unitId: unit.id, unitUid: unit.uid,
          segmentId: segment.id, segmentUid: segment.uid, channel, representation: 'split', assignment: live });
      }
    }
  }
  const bySlot = new Map();
  for (const row of scoped) {
    const block = bookCards.find(card => card.id === row.cardId && card.uid === row.cardUid);
    if (!block) { omitted = true; continue; }
    const owner = { cardId: row.cardId, cardUid: row.cardUid };
    const sentence = row.scope === 'sentence';
    const segment = sentence && block.segments.find(item => item.id === row.segmentId && item.uid === row.segmentUid && item.unitId === row.unitId);
    if (sentence) {
      if (!segment || !block.units.some(unit => unit.id === row.unitId && unit.uid === row.unitUid)) { omitted = true; continue; }
      Object.assign(owner, { unitId: row.unitId, unitUid: row.unitUid, segmentId: row.segmentId, segmentUid: row.segmentUid });
    }
    const representations = row.representation ? [row.representation]
      : sentence || block.blockType === 'conversation' ? ['split'] : ['split', 'full'];
    for (const representation of representations) {
      const live = assignment(runtime, block, segment || null, row.channel, representation);
      if (live) bySlot.set(JSON.stringify([owner, row.channel, representation]), { ...owner, channel: row.channel, representation, assignment: live });
    }
  }
  for (const row of recipe.exceptions) {
    const { channel, representation, assignment: live, ...owner } = row;
    const key = JSON.stringify([owner, channel, representation]);
    if (!bySlot.has(key)) bySlot.set(key, { ...owner, channel, representation, assignment: live });
  }
  recipe.exceptions = [...bySlot.values()];
  return { recipe, hasAssignment, unavailable, omitted };
}
