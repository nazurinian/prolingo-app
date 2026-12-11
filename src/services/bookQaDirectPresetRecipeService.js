import { listBookPortableTargets } from '../domain/text/bookPortableAudioDomain.js';
import { BOOK_PORTABLE_KINDS } from '../domain/text/bookPortableAudioManifestDomain.js';
import { resolveBookAtomicHeading } from '../domain/text/bookQaHeadingAudioDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { getTextStructuredSegmentSpeakerId } from '../domain/text/textStructuredSpeakerIdentityDomain.js';
import { selectBookAudioTargets } from './audio/bookQaGenerateMissingService.js';

export const bookDirectPresetSlotKey = (representation, target, channel) =>
  canonicalJsonStringify([representation, target, channel]);
const isPassage = owner => owner.cardId || owner.unitId || owner.segmentId;

// Keep evidence of the scope the user actually chose for each profile. Matching
// today's last Sentence does not authorize an assignment to a future Sentence.
export const bookDirectPresetScopes = (snapshot, job) => {
  const { workspaceId, workspaceUid, selected, ...scope } = job.scope;
  const keys = new Map();
  for (const owner of selected ?? [scope]) {
    if (owner.unitId || owner.segmentId) continue;
    const authority = isPassage(owner) ? !owner.role && 'card' : 'base';
    if (!authority) continue;
    const capture = selected ? { workspaceId, workspaceUid, selected: [owner] } : job.scope;
    const { targets, union } = selectBookAudioTargets(snapshot, capture, job.representations, job.channels);
    for (const row of targets) for (const channel of union.get(row)) {
      const key = bookDirectPresetSlotKey(row.representation, row.native, channel);
      if (keys.get(key) !== 'base') keys.set(key, authority);
    }
  }
  return keys;
};

export const buildBookDirectPresetRecipe = (snapshot, workspaceId, arrangement, selected) => {
  const single = arrangement === 'single';
  const groups = new Map(), cards = new Map();
  const mainTitle = {}, narrator = {}, heading = {}, speakers = new Map(), exceptions = [];
  const singleVoices = new Map();
  const add = (map, key, row) => {
    const group = map.get(key) ?? [];
    group.push(row);
    map.set(key, group);
  };
  for (const { doc, block, segment, representation, native } of listBookPortableTargets(snapshot, workspaceId)) {
    if (representation === 'full-conversation') continue;
    const precision = BOOK_PORTABLE_KINDS[representation];
    const speakerId = getTextStructuredSegmentSpeakerId(segment);
    const role = !block ? 'title' : precision === 'heading' ? 'heading'
      : single || block.blockType === 'paragraph' ? 'narrator' : 'speaker';
    for (const channel of ['text', 'meaning']) {
      const audible = precision === 'heading' ? resolveBookAtomicHeading(doc, block, native.slot, channel)
        : segment ? segment[channel]?.trim() : block.segments.some(item => item[channel]?.trim());
      if (!audible) continue;
      const id = bookDirectPresetSlotKey(representation, native, channel);
      const row = { id, block, segment, channel, precision, role, speakerId, choice: selected.get(id) };
      add(groups, JSON.stringify([role, role === 'speaker' ? speakerId : null, channel, precision]), row);
      if (segment) add(cards, JSON.stringify([block.uid, channel]), row);
    }
  }
  const consumed = new Set();
  const uniform = (rows, scopes) => {
    const assignment = rows[0]?.choice?.assignment;
    return assignment && rows.every(row => scopes.includes(row.choice?.scope)
      && canonicalJsonStringify(row.choice.assignment) === canonicalJsonStringify(assignment)) ? assignment : null;
  };
  const baseFor = rows => {
    if (rows.some(row => !row.choice)) return null;
    const authorized = new Map();
    for (const { choice } of rows) if (choice.scope === 'base') {
      authorized.set(canonicalJsonStringify(choice.assignment), choice.assignment);
    }
    return authorized.size === 1 ? authorized.values().next().value : null;
  };
  const set = (bank, { channel, precision }, assignment) => { (bank[channel] ??= {})[precision] = assignment; };
  // Set body bases before headings so a Single arrangement can retain a distinct
  // explicitly selected heading as a scoped exception.
  const bases = [...groups.values()].sort(([a], [b]) => Number(a.role === 'heading') - Number(b.role === 'heading'));
  for (const rows of bases) {
    const row = rows[0];
    const { role, channel, speakerId } = row;
    const assignment = role === 'title' ? row.choice?.assignment : baseFor(rows);
    if (!assignment || role === 'speaker' && !speakerId) continue;
    if (single && role !== 'title') {
      const voice = assignment.profile.voiceId;
      if (singleVoices.has(channel) && singleVoices.get(channel) !== voice) continue;
      singleVoices.set(channel, voice);
    }
    const bank = role === 'title' ? mainTitle : role === 'heading' ? heading : role === 'speaker'
      ? speakers.get(speakerId) ?? {} : narrator;
    set(bank, row, assignment);
    if (role === 'speaker') speakers.set(speakerId, bank);
    for (const row of rows) {
      if (canonicalJsonStringify(row.choice?.assignment) === canonicalJsonStringify(assignment)) consumed.add(row.id);
    }
  }
  if (single) for (const channel of Object.keys(narrator)) {
    heading[channel] ??= { heading: { source: 'unassigned' } };
    mainTitle[channel] ??= { heading: { source: 'unassigned' } };
  }
  const addException = ({ block, channel, precision }, assignment, owner = {}) => {
    exceptions.push({ cardId: block.id, cardUid: block.uid, ...owner, channel, representation: precision, assignment });
  };
  for (const rows of cards.values()) {
    const assignment = uniform(rows, ['card', 'base']);
    if (!assignment || rows.some(row => consumed.has(row.id))) continue;
    addException(rows[0], assignment);
    rows.forEach(row => consumed.add(row.id));
  }
  for (const rows of groups.values()) for (const row of rows) {
    if (consumed.has(row.id) || !row.choice) continue;
    const { block, segment } = row;
    const unit = segment && block.units.find(unit => unit.id === segment.unitId);
    addException(row, row.choice.assignment, unit
      ? { unitId: unit.id, unitUid: unit.uid, segmentId: segment.id, segmentUid: segment.uid } : {});
  }
  return { mainTitle, narrator, heading, speakers: [...speakers].map(([speakerId, channels]) => ({ speakerId, channels })), exceptions };
};
