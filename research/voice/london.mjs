import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JOURNEY_TO_LONDON_CARDS_SPEC as cards } from '../../scripts/fixtures/uat4/journey-to-london.js';

const fixture = new URL('../../scripts/fixtures/uat4/journey-to-london.js', import.meta.url);
export const fixtureHash = '08921cd667cd967cfb54e7abb4f58360b205c45ea42380a947999d657a6db82b';
if (createHash('sha256').update(readFileSync(fixture, 'utf8').replaceAll('\r\n', '\n')).digest('hex') !== fixtureHash) {
  throw new Error('London fixture differs from the accepted research revision.');
}

export const scopes = [
  ['quick', 'Quick comparison'], ['all', 'Entire workspace'],
  ['conversation', 'Conversations'], ['paragraph', 'Paragraphs'],
  ...cards.map(card => [card.key, card.title])
];
export const roles = ['Narrator', 'James', 'Ticket Officer', 'Emma'];
const quickUnits = new Set(['P1_SC1', 'C1_T1', 'C1_T2', 'C2_T1']);
export const londonPlan = ({ scope, language, representation }) => {
  if (!scopes.some(([id]) => id === scope) || !['en', 'id'].includes(language)
    || !['split', 'unit'].includes(representation)) throw new Error('Invalid London scope, language or representation.');
  const selected = cards.filter(card => ['quick', 'all'].includes(scope) || card.key === scope || card.blockType === scope);
  const field = language === 'en' ? 'text' : 'meaning';
  return selected.flatMap(card => card.units.flatMap(unit => {
    if (scope === 'quick' && !quickUnits.has(unit.key)) return [];
    const common = { fixture: fixtureHash, language, representation, card: card.key, unit: unit.key, role: unit.speaker || 'Narrator' };
    if (representation === 'unit') return [{ ...common, id: unit.key, text: unit.segments.map(segment => segment[field]).join(' ') }];
    const segments = scope === 'quick' ? unit.segments.slice(0, 1) : unit.segments;
    return segments.map((segment, index) => ({ ...common, id: `${unit.key}_S${index + 1}`, text: segment[field] }));
  }));
};
