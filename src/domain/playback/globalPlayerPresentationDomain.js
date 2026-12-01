import { capitalizeDisplayText } from '../../utils/displayTextUtils.js';
import { BOOK_HEADING_LABELS } from '../text/bookQaHeadingAudioDomain.js';

const join = (...parts) => parts.filter(Boolean).join(' · ');
const numbers = item => Number.isInteger(item?.ordinal) && item.ordinal > 0
  ? `${item.ordinal}${Number.isInteger(item.total) && item.total >= item.ordinal ? `/${item.total}` : ''}` : null;
const numbered = (label, item) => numbers(item) ? `${label}${numbers(item)}` : null;
const representation = { split: 'Split', full: 'Full' };
const sources = { local: 'Local', 'local-rf': 'Local', 'full-artifact': 'Local', 'unit-composition': 'Local composition', generated: 'Generated', tts: 'TTS' };
const bookProfiles = { document: 'Global Play All', card: 'Manual Card', unit: 'Manual Section / Turn', segment: 'Manual Sentence', 'from-here': 'From Here', heading: 'Explicit Title / Heading' };
const sequences = { 'text-only': 'EN only', 'meaning-only': 'ID only', 'text-meaning': 'EN → ID', 'meaning-text': 'ID → EN' };
const scopes = { segment: 'Segment', unit: 'Section / Turn', card: 'Card', document: 'Workspace', item: 'Item', queue: 'Queue', heading: 'Heading' };
const queueLabels = { card: 'card', unit: 'audio step', segment: 'sentence', item: 'item' };
const unitLabel = kind => kind === 'turn' ? 'Full Turn' : 'Full Section';
const stateLabels = { idle: 'Ready', pending: 'Starting playback…', waiting: 'Waiting for audio…', paused: 'Paused', playing: 'Playing' };

const channelLabel = channel => ({ text: 'EN', meaning: 'ID' })[channel];

const learningPart = part => {
  const expression = /^exp([1-5])_(en|idn)$/.exec(part ?? '');
  return expression ? `Expression ${expression[1]}` : ({ word: 'Word audio', word_idn: 'Word meaning', sentence: 'Example sentence', meaning: 'Sentence meaning' })[part];
};

export const resolveGlobalPlayerTransport = ({ session, paused, audible, structuredView, savedRepresentation }) => {
  const queue = session?.nowPlayingCardOrder ?? session?.orderedList;
  const canNavigate = !session || Boolean(session.restart && (queue?.length > 1 || (session.headingIntro && queue?.length)));
  const precision = session?.book?.cursor?.step.kind;
  return {
    phase: !session ? 'idle' : session.pending ? 'pending' : paused ? 'paused' : audible ? 'playing' : 'waiting',
    workspace: session?.documentTree ?? null,
    navKind: session ? (precision === 'full-unit' ? 'unit' : session.nowPlayingCardOrder || precision === 'full' ? 'card' : session.context === 'text-structured' ? 'segment' : 'item')
      : structuredView ? (savedRepresentation === 'full' ? 'card' : 'segment') : 'item',
    canNavigate,
    canPrevious: session?.canNavigateTo ? session.canNavigateTo('prev') : canNavigate,
    canNext: session?.canNavigateTo ? session.canNavigateTo('next') : canNavigate
  };
};

export const describeAuthoredPlayback = ({ card, precision, unit: activeUnit, segment: activeSegment, speaker: activeSpeaker }) => {
  const precise = precision === 'segment';
  const unit = precise || precision === 'unit' ? activeUnit : null;
  const segment = precise ? activeSegment : null;
  const speaker = unit || precise ? activeSpeaker?.name : null;
  const cardPrefix = { paragraph: 'P', conversation: 'C' }[card?.kind];
  const cardCode = cardPrefix && card.kindOrdinal ? `${cardPrefix}${card.kindOrdinal}` : null;
  const unitPrefix = unit?.kind === 'turn' || card?.kind === 'conversation' ? 'T' : 'SC';
  return {
    cardCode, cardPosition: numbered('Card ', card), unitCode: numbered(unitPrefix, unit),
    shortUnitCode: numbered(unitPrefix, { ordinal: unit?.ordinal }), segmentCode: numbered('SG', segment), speaker, segment
  };
};

export const describeBookMedia = ({ source, voice, recordingProfiles } = {}) => ({
  source: source === 'tts' ? 'Browser TTS' : sources[source] ?? source,
  voice: recordingProfiles?.length > 1 ? 'Multiple recording profiles' : voice
});

export const presentGlobalPlayer = ({ nowPlaying = {}, transport }) => {
  const { workspace, card, precision, item, queue, heading, unit } = nowPlaying;
  const { cardCode, cardPosition, unitCode, segmentCode, speaker, segment } = describeAuthoredPlayback(nowPlaying);
  const headingLabel = heading && BOOK_HEADING_LABELS[heading.key];
  const authored = join(cardPosition, cardCode, headingLabel, unitCode, speaker, segmentCode, precision === 'card' && 'Full');
  const structured = nowPlaying.domain === 'structured-text';
  const table = nowPlaying.domain === 'table';
  const itemContext = item?.displayNumber != null ? `${table ? 'Word' : 'Item'} ${item.displayNumber}` : null;
  const partLabel = table ? learningPart(item?.part) : null;
  const channel = channelLabel(nowPlaying.channel);
  const actual = headingLabel || (precision === 'unit' ? unitLabel(unit?.kind) : representation[nowPlaying.actualRepresentation]);
  const book = Boolean(nowPlaying.playbackPolicy);
  const bookMedia = describeBookMedia(nowPlaying);
  const source = book ? bookMedia.source : sources[nowPlaying.source] ?? nowPlaying.source;
  const betweenSteps = Boolean(nowPlaying.continuousPresentation && nowPlaying.state === 'waiting' && source);
  const labeledSource = (betweenSteps || nowPlaying.waitingForAudio) && source ? `Last source: ${source}` : source;
  const scope = book && nowPlaying.scope === 'segment' ? 'Sentence' : nowPlaying.scope === 'from-here' ? `From here · Through ${scopes[nowPlaying.boundary] ?? 'unknown boundary'}` : scopes[nowPlaying.scope];
  const saved = representation[nowPlaying.savedRepresentation];
  const requested = representation[nowPlaying.requestedRepresentation];
  const command = representation[nowPlaying.commandRepresentation];
  const variationKind = nowPlaying.representationFallback
    ? 'fallback'
    : (requested === 'Full' || saved === 'Full') && command === 'Split'
      ? 'temp-split'
      : null;
  const variation = variationKind === 'fallback'
    ? 'Runtime Full → Split fallback'
    : variationKind === 'temp-split'
      ? 'Temporary Split'
      : null;
  const variationBadge = variationKind === 'fallback'
    ? 'Full → Split'
    : variationKind === 'temp-split'
      ? 'Temp Split'
      : null;
  const queueSummary = numbered(`${queueLabels[queue?.kind] ?? 'item'} `, queue);
  const segmentText = nowPlaying.channel === 'meaning'
    ? segment?.meaning ?? null
    : nowPlaying.channel === 'text'
      ? segment?.text ?? null
      : null;
  const representationSummary = join(
    saved && `Saved ${saved}`,
    requested && `Requested ${requested}`,
    command && `Command ${command}`,
    actual && `Actual ${actual}`,
    variation
  );
  const voice = bookMedia.voice;
  const profile = book && (nowPlaying.commandTarget?.channel ? 'Direct Sentence channel' : bookProfiles[nowPlaying.scope]);
  const policy = nowPlaying.playbackPolicy;
  const repeat = policy && (policy.repeat === 'loop' ? `Pass ${nowPlaying.repeatPass} · Loop`
    : `Pass ${nowPlaying.repeatPass} of ${nowPlaying.repeatCount}`);
  const details = [
    ['Workspace', workspace?.title], ['Card', card?.title], ['Authored position', authored], ['Speaker', speaker],
    ['Segment', segmentText], ['Heading', heading?.content],
    ['Channel', channel], ['Scope', scope], ['Source', labeledSource], ['Provider', nowPlaying.provider], ['Voice', voice],
    ['Rate', nowPlaying.rate > 0 && `${nowPlaying.rate}×`], ['Queue', queueSummary],
    ['Representation', representationSummary]
  ].filter(([, value]) => value);
  const playbackInfo = [
    ['Profile', profile], ['Boundary', book && scopes[nowPlaying.boundary]],
    ['Sequence', policy && sequences[policy.sequence]], ['Repeat', repeat],
    ['Source', labeledSource],
    ['Rate', nowPlaying.rate > 0 && `${nowPlaying.rate}×`],
    ['Scope', scope],
    ['Queue', queueSummary],
    ['Voice', voice],
    ['Voice fallback', nowPlaying.fallbackReason]
  ].filter(([, value]) => value);
  const technicalDetails = [
    ['Provider', nowPlaying.provider],
    ['Representation', representationSummary]
  ].filter(([, value]) => value);
  const state = betweenSteps ? 'Between audio steps' : stateLabels[transport.phase];
  const ready = transport.ready;
  const readyPosition = ready && describeAuthoredPlayback(ready.identity);
  const readyContext = ready ? join(ready.completed ? 'Completed · Ready at session start' : ready.pending ? 'Selected target' : 'Ready',
    ready.identity.heading && BOOK_HEADING_LABELS[ready.identity.heading.key],
    readyPosition.cardCode, readyPosition.unitCode, readyPosition.segmentCode,
    ready.identity.precision === 'card' && 'Full Card',
    ready.identity.precision === 'unit' && unitLabel(ready.identity.unit?.kind), channelLabel(ready.channel)) : null;
  const title = workspace?.title ?? ready?.identity.workspace?.title ?? (item?.title ? (table ? capitalizeDisplayText(item.title) : item.title) : null);
  const context = authored || readyContext || join(itemContext, partLabel);
  return {
    title,
    context,
    status: join(state, channel, actual, labeledSource, variation),
    compactStatus: book && source ? join(channel, actual, source) : join(state, channel, actual, labeledSource),
    mediaLabel: book && source ? join(channel, actual, source, voice) : null,
    playbackStatus: book ? (betweenSteps ? 'Waiting for next audio' : stateLabels[transport.phase]) : null,
    details,
    timeline: nowPlaying.timeline,
    timelineSlot: Boolean(nowPlaying.continuousPresentation),
    navLabel: queueLabels[transport.navKind],
    canNavigate: transport.canNavigate,
    canPrevious: transport.canPrevious ?? transport.canNavigate,
    canNext: transport.canNext ?? transport.canNavigate,
    phase: transport.phase,
    betweenSteps,
    playLabel: { pending: 'Starting playback', paused: 'Resume playback', playing: 'Pause playback', waiting: 'Pause playback' }[transport.phase] ?? 'Start playback',
    domain: nowPlaying.domain ?? null,
    cardKind: card?.kind ?? null,
    cardCode: cardCode ?? null,
    cardTitle: card?.title ?? null,
    workspaceTitle: workspace?.title ?? null,
    precision: precision ?? 'none',
    channel: nowPlaying.channel ?? null,
    channelLabel: channel ?? null,
    stateLabel: state,
    actualRepresentation: actual ?? null,
    sourceLabel: source ?? null,
    speaker: speaker ?? null,
    segmentText,
    playedText: heading?.content || (!structured && item?.playedText && item.playedText.trim().toLowerCase() !== String(title ?? '').trim().toLowerCase()
      ? item.playedText
      : null),
    itemPartLabel: partLabel ?? null,
    variation,
    variationKind,
    variationBadge,
    queueSummary: queueSummary ?? null,
    playbackInfo,
    technicalDetails,
    representationBreakdown: {
      saved: saved ?? null,
      requested: requested ?? null,
      command: command ?? null,
      actual: actual ?? null,
      variation,
      variationKind,
      variationBadge
    }
  };
};
