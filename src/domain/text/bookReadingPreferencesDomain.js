export const BOOK_DISPLAY_LANGUAGES = ['en-only', 'id-only', 'en-id', 'id-en'];
export const BOOK_AUDIO_LANGUAGES = ['text-only', 'meaning-only', 'text-meaning', 'meaning-text'];
export const BOOK_READING_STYLES = ['separated', 'interlinear', 'notebook', 'contextual'];
export const BOOK_TRANSLATION_VISIBILITIES = ['sentence', 'unit', 'card', 'always'];

const choose = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;
const allowedStyles = {
  split: BOOK_READING_STYLES, 'full-unit': ['separated', 'notebook', 'contextual'], 'full-card': ['separated', 'contextual']
};
const allowedVisibility = {
  split: BOOK_TRANSLATION_VISIBILITIES, 'full-unit': ['unit', 'card', 'always'], 'full-card': ['card', 'always']
};

export const normalizeBookReading = (value, legacy = {}) => ({
  representation: choose(value?.representation, ['split', 'full'], legacy.playbackRepresentationMode === 'full' ? 'full' : 'split'),
  splitLevel: choose(value?.splitLevel, ['sentence', 'unit', 'card'], 'sentence'),
  fullLevel: choose(value?.fullLevel, ['unit', 'card'], legacy.playbackRepresentationMode === 'full' ? 'card' : 'unit'),
  display: choose(value?.display, BOOK_DISPLAY_LANGUAGES, 'en-only'),
  playback: choose(value?.playback, BOOK_AUDIO_LANGUAGES, choose(legacy.playbackChannelMode, BOOK_AUDIO_LANGUAGES, 'text-only')),
  splitStyle: choose(value?.splitStyle, allowedStyles.split, 'interlinear'),
  fullUnitStyle: choose(value?.fullUnitStyle, allowedStyles['full-unit'], 'contextual'),
  fullCardStyle: choose(value?.fullCardStyle, allowedStyles['full-card'], 'contextual'),
  splitVisibility: choose(value?.splitVisibility, allowedVisibility.split, 'always'),
  fullUnitVisibility: choose(value?.fullUnitVisibility, allowedVisibility['full-unit'], 'always'),
  fullCardVisibility: choose(value?.fullCardVisibility, allowedVisibility['full-card'], 'always')
});

export const isBookReading = value => {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype) return false;
  const normalized = normalizeBookReading(value);
  return Object.keys(value).length === Object.keys(normalized).length
    && Object.entries(normalized).every(([key, expected]) => value[key] === expected
      || key.endsWith('Visibility') && value[key] === 'hidden');
};

export const resolveBookReading = (settings, captured = null) => {
  const representation = captured?.requestedRepresentation ?? settings.representation;
  const level = captured?.playbackLevel ?? (representation === 'full' ? settings.fullLevel : settings.splitLevel);
  const mode = representation === 'full' ? 'full-' + level : 'split';
  const key = { split: 'split', 'full-unit': 'fullUnit', 'full-card': 'fullCard' }[mode];
  const style = settings[key + 'Style'];
  const contextual = style === 'contextual' && !settings.display.endsWith('-only');
  const sentenceContextual = contextual && representation === 'split' && level === 'sentence';
  return {
    representation, level, style, contextual, sentenceContextual, lookupOnly: contextual && !sentenceContextual,
    visibility: sentenceContextual ? 'sentence' : settings[key + 'Visibility'],
    display: settings.display, playback: settings.playback, styles: allowedStyles[mode],
    visibilities: sentenceContextual ? ['sentence'] : allowedVisibility[mode],
    styleKey: key + 'Style', visibilityKey: key + 'Visibility',
    levelKey: representation === 'full' ? 'fullLevel' : 'splitLevel',
    sentence: level === 'sentence', unit: level !== 'card'
  };
};

export const oppositeBookChannel = channel => channel === 'text' ? 'meaning' : channel === 'meaning' ? 'text' : null;

export const resolveBookStructuralFocus = (reading, cursor, cardId, unitId) => {
  if (!reading || !cursor?.channel || cursor.cardId !== cardId || !['playing', 'paused', 'waiting'].includes(cursor.state)
    || !['segment', 'unit', 'card'].includes(cursor.precision)) return null;
  const unit = reading.level === 'unit' && unitId != null && cursor.unitId === unitId;
  return unit ? 'unit' : reading.level === 'card' ? 'card' : null;
};

export const shouldShowBookTranslation = (visibility, cursor, { cardId, unitId, segmentId }) => {
  if (visibility === 'always') return true;
  if (visibility === 'hidden' || !['playing', 'paused', 'waiting'].includes(cursor?.state) || cursor.cardId !== cardId) return false;
  if (visibility === 'card') return true;
  if (visibility === 'unit') return Boolean(unitId && cursor.unitId === unitId);
  return Boolean(segmentId && cursor.segmentId === segmentId);
};
