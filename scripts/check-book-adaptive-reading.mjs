import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createJourneyToLondonFixture } from './fixtures/uat4/journey-to-london.js';
import { resolveTextLibraryDocumentTree } from '../src/domain/text/textLibraryDomain.js';
import { resolveBookPlaybackIntent } from '../src/domain/text/bookPlaybackDomain.js';
import { readBookTransportTarget } from '../src/services/playback/textStructuredPlaybackSessionService.js';
import { BOOK_DISPLAY_LANGUAGES, BOOK_AUDIO_LANGUAGES, normalizeBookReading, resolveBookReading,
  shouldShowBookTranslation, isBookReading } from '../src/domain/text/bookReadingPreferencesDomain.js';
import { resolveStructuredTextPlaybackChannelOrder } from '../src/domain/text/textStructuredPlaybackPreferenceDomain.js';

const fixture = createJourneyToLondonFixture();
const tree = resolveTextLibraryDocumentTree(fixture.snapshot, fixture.ids.documentId);
const modes = [
  { representation: 'split', splitLevel: 'sentence' }, { representation: 'split', splitLevel: 'unit' },
  { representation: 'split', splitLevel: 'card' }, { representation: 'full', fullLevel: 'unit' },
  { representation: 'full', fullLevel: 'card' }
];
const plan = (reading, command) => resolveBookPlaybackIntent({ documentTree: tree,
  preferences: { bookReading: reading }, command });
const signature = ({ kind, cardId, unitId, item, channel }) => [kind, cardId, unitId ?? item?.id ?? null, channel];

test('Mixed orders each language within the selected level for all display and audio choices', () => {
  for (const mode of modes) for (const playback of BOOK_AUDIO_LANGUAGES) {
    const channels = resolveStructuredTextPlaybackChannelOrder(playback);
    const reading = resolveBookReading(normalizeBookReading(mode));
    const expected = tree.blocks.flatMap(card => {
      const split = (sentence, channel) => sentence[channel]?.trim() ? [['split', card.id, sentence.id, channel]] : [];
      if (reading.sentence) return card.segments.flatMap(row => channels.flatMap(channel => split(row, channel)));
      if (reading.representation === 'split') {
        const groups = reading.unit ? card.units.map(unit => unit.segments) : [card.segments];
        return groups.flatMap(rows => channels.flatMap(channel => rows.flatMap(row => split(row, channel))));
      }
      const groups = reading.unit ? card.units : [{ id: null, segments: card.segments }];
      return groups.flatMap(unit => channels.filter(channel => unit.segments.some(row => row[channel]?.trim()))
        .map(channel => [reading.unit ? 'full-unit' : 'full', card.id, unit.id, channel]));
    });
    for (const display of BOOK_DISPLAY_LANGUAGES) {
      const prefs = normalizeBookReading({ ...mode, playback, display });
      const all = plan(prefs, { scope: 'document' });
      assert.deepEqual(all.entries.filter(entry => entry.kind !== 'heading').map(signature), expected);
      for (const card of tree.blocks) {
        const selected = plan(prefs, { scope: 'card', blockId: card.id });
        assert.deepEqual(selected.entries.filter(entry => entry.kind !== 'heading').map(signature),
          expected.filter(([, cardId]) => cardId === card.id));
      }
    }
  }
});

test('Guarded controls, group-aligned continuations and logical next/previous', () => {
  const [card] = tree.blocks;
  const [unit, nextUnit] = card.units;
  for (const mode of modes) {
    const prefs = normalizeBookReading({ ...mode, playback: 'meaning-text' });
    const reading = resolveBookReading(prefs);
    assert.equal(Boolean(plan(prefs, { scope: 'segment', startSegmentId: unit.segments[0].id })), reading.sentence);
    assert.equal(Boolean(plan(prefs, { scope: 'unit', blockId: card.id, unitId: unit.id })), reading.unit);
    const all = plan(prefs, { scope: 'document' });
    const start = all.entries.findIndex(step => step.kind !== 'heading');
    const next = readBookTransportTarget({ plan: all, expanded: new Map(), cursor: { index: start, pass: 0 } }, 'next');
    if (reading.level === 'unit') {
      assert.equal(next.step.unitId ?? next.step.item.unitId, nextUnit.id);
      const previous = readBookTransportTarget({ plan: all, expanded: new Map(), cursor: next }, 'prev');
      assert.equal(previous.index, start);
    } else if (reading.level === 'card') assert.notEqual(next.step.cardId, card.id);
    else assert.notEqual(next.step.item.id, all.entries[start].item.id);
    const interior = unit.segments[1];
    const from = plan(prefs, { scope: 'from-here', boundary: 'document', startSegmentId: interior.id });
    if (reading.representation === 'full') assert.equal(from.entries[0].items[0].id, unit.segments[0].id);
  }
});

test('Defaults, legacy and valid saved choices resolve without erasing separate reading styles', () => {
  assert.equal(normalizeBookReading().fullLevel, 'unit');
  assert.equal(normalizeBookReading(undefined, { playbackRepresentationMode: 'full' }).fullLevel, 'card');
  const settings = normalizeBookReading({ representation: 'full', fullUnitStyle: 'notebook', fullCardStyle: 'notebook',
    fullUnitVisibility: 'sentence', fullCardVisibility: 'unit', splitStyle: 'separated', splitVisibility: 'sentence' });
  assert(isBookReading(settings));
  assert.deepEqual(JSON.parse(JSON.stringify(settings)), settings);
  assert.equal(resolveBookReading(settings).style, 'notebook');
  assert.equal(resolveBookReading({ ...settings, fullLevel: 'card' }).style, 'contextual');
  assert.equal(resolveBookReading({ ...settings, fullLevel: 'card' }).visibility, 'always');
  assert.equal(resolveBookReading({ ...settings, representation: 'split' }).visibility, 'sentence');
  assert.equal(isBookReading({ ...settings, fullLevel: 'sentence' }), false);
});

test('Visibility observes actual scoped cursor and retains scope while paused or waiting', () => {
  const target = { cardId: 'c', unitId: 'u', segmentId: 's' };
  for (const state of ['playing', 'waiting', 'paused']) {
    for (const level of ['sentence', 'unit', 'card']) assert(shouldShowBookTranslation(level, { state, ...target }, target));
  }
  assert(!shouldShowBookTranslation('sentence', { state: 'playing', cardId: 'c', unitId: 'u' }, target));
  assert(!shouldShowBookTranslation('unit', { state: 'playing', ...target, cardId: 'different' }, target));
  assert(!shouldShowBookTranslation('card', { state: 'idle', ...target }, target));
  assert(!shouldShowBookTranslation('hidden', { state: 'playing', ...target }, target));
  assert(shouldShowBookTranslation('always', null, target));
});
