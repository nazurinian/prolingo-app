import { capitalizeDisplayText } from '../../utils/displayTextUtils.js';
import { BOOK_HEADING_LABELS } from '../text/bookQaHeadingAudioDomain.js';
import { formatCompactBrowserTtsVoiceLabel } from '../audio/browserTtsVoicePresentationDomain.js';
import { extractEdgeVoiceLocaleInfo, extractEdgeVoiceShortName } from '../audio/voicePresentationDomain.js';
import { initialEdgeVoices } from '../../constants/voiceConstants.js';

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
const bookBadgeLabels = { idle: 'Ready', pending: 'Starting', waiting: 'Waiting', paused: 'Paused', playing: 'Playing' };
const BOOK_LOCAL_AUDIO_LABEL = 'Local Audio';

const channelLabel = channel => ({ text: 'EN', meaning: 'ID' })[channel];

const learningPart = part => {
  const expression = /^exp([1-5])_(en|idn)$/.exec(part ?? '');
  return expression ? `Expression ${expression[1]}` : ({ word: 'Word audio', word_idn: 'Word meaning', sentence: 'Example sentence', meaning: 'Sentence meaning' })[part];
};

export const resolveGlobalPlayerTransport = ({ session, paused, audible, structuredView, savedRepresentation, savedLevel }) => {
  const queue = session?.nowPlayingCardOrder ?? session?.orderedList;
  const canNavigate = !session || Boolean(session.restart && (queue?.length > 1 || (session.headingIntro && queue?.length)));
  const precision = session?.book?.cursor?.step.kind;
  const bookLevel = session ? session.book?.plan.playbackLevel : structuredView ? savedLevel : null;
  const navKind = bookLevel === 'sentence' ? 'segment' : bookLevel;
  return {
    phase: !session ? 'idle' : session.pending ? 'pending' : paused ? 'paused' : audible ? 'playing' : 'waiting',
    workspace: session?.documentTree ?? null,
    navKind: navKind ?? (session ? (precision === 'full-unit' ? 'unit' : session.nowPlayingCardOrder || precision === 'full' ? 'card' : session.context === 'text-structured' ? 'segment' : 'item')
      : structuredView ? (savedRepresentation === 'full' ? 'card' : 'segment') : 'item'),
    ...(bookLevel ? { bookLevel } : {}),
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

const describeBookTarget = ({ identity, channel }, label) => {
  const { cardCode, unitCode, segmentCode } = describeAuthoredPlayback(identity);
  return join(label, identity.heading && BOOK_HEADING_LABELS[identity.heading.key], cardCode, unitCode, segmentCode,
    identity.precision === 'card' && 'Full Card', identity.precision === 'unit' && unitLabel(identity.unit?.kind), channelLabel(channel));
};

export const describeBookMedia = ({ source, voice, recordingProfiles } = {}) => ({
  source: !source ? null : source === 'tts' ? 'Browser TTS' : BOOK_LOCAL_AUDIO_LABEL,
  voice: recordingProfiles?.length > 1 ? 'Multiple recording profiles' : voice || (source === 'tts' ? 'Browser default' : source ? 'Unknown recording voice' : null)
});

const resolveBookPlaybackRole = (nowPlaying, speaker) => {
  if (nowPlaying.heading) return 'Narrator';
  if (speaker) return speaker;
  if (nowPlaying.speaker?.name) return nowPlaying.speaker.name;
  if (nowPlaying.card?.kind === 'conversation') {
    return nowPlaying.multiSpeaker ? 'Multi-speaker' : 'Unassigned speaker';
  }
  return 'Narrator';
};

export const presentBookPlaybackInformation = (nowPlaying, phase) => {
  if (!nowPlaying?.playbackPolicy || !nowPlaying.source) {
    return {
      label: ['pending', 'waiting', 'paused'].includes(phase) ? stateLabels[phase] : 'Ready to play',
      title: null
    };
  }
  const { cardCode, unitCode, segmentCode, speaker } = describeAuthoredPlayback(nowPlaying);
  const { source, voice, actualRepresentation, heading } = nowPlaying;
  const who = resolveBookPlaybackRole(nowPlaying, speaker);
  const actual = heading && BOOK_HEADING_LABELS[heading.key]
    || (actualRepresentation === 'full-unit' ? unitLabel(nowPlaying.unit?.kind)
      : actualRepresentation === 'full' && nowPlaying.playbackLevel ? 'Full Card' : representation[actualRepresentation]);
  const playbackRepresentation = nowPlaying.representationFallback === true ? 'Full → Split' : actual;
  const sourceLabel = source === 'tts' ? 'Browser TTS' : BOOK_LOCAL_AUDIO_LABEL;
  let voiceLabel;
  if (nowPlaying.recordingProfiles?.length > 1) voiceLabel = 'Multiple voices';
  else if (source === 'tts') voiceLabel = voice
    ? formatCompactBrowserTtsVoiceLabel({ name: voice, lang: nowPlaying.voiceLocale })
    : 'System default';
  else if (voice) {
    const known = initialEdgeVoices.find(entry => entry.id === voice);
    const locale = extractEdgeVoiceLocaleInfo(known ?? voice);
    const name = locale.language ? extractEdgeVoiceShortName({ id: voice }) : voice;
    const qualifier = [locale.regionCode, locale.isChild && 'Child'].filter(Boolean).join('-');
    voiceLabel = qualifier ? `${name} (${qualifier})` : name;
  }
  const position = join(cardCode, unitCode, segmentCode);
  const temporary = source === 'tts' && nowPlaying.fallbackReason === 'preset-override';
  return {
    label: join(who, channelLabel(nowPlaying.channel), playbackRepresentation, sourceLabel, voiceLabel, temporary && 'Temporary', position),
    title: join(who, channelLabel(nowPlaying.channel), playbackRepresentation, sourceLabel, describeBookMedia(nowPlaying).voice, position,
      temporary ? 'Temporary preset override' : nowPlaying.fallbackReason)
  };
};

export const presentGlobalPlayer = ({ nowPlaying: evidence = {}, transport, bookMode = false, bookOutcome }) => {
  const target = transport.target;
  const itemTarget = !target ? transport.itemTarget : null;
  // Between start events, the Book target and any retained last audio describe different things.
  // For Table/Legacy pending or waiting transitions, preserve target identity without faking audible evidence.
  const nowPlaying = target
    ? { domain: 'structured-text', workspace: target.identity.workspace, card: target.identity.card ?? null }
    : itemTarget
      ? { ...evidence, domain: evidence.domain ?? itemTarget.domain, item: evidence.item ?? itemTarget.item }
      : evidence;
  const { workspace, card, precision, item, queue, heading, unit } = nowPlaying;
  const { cardCode, cardPosition, unitCode, segmentCode, speaker, segment } = describeAuthoredPlayback(nowPlaying);
  const headingLabel = heading && BOOK_HEADING_LABELS[heading.key];
  const authored = join(cardPosition, cardCode, headingLabel, unitCode, speaker, segmentCode, precision === 'card' && 'Full');
  const structured = nowPlaying.domain === 'structured-text';
  const table = nowPlaying.domain === 'table';
  const itemContext = item?.displayNumber != null ? `${table ? 'Word' : 'Item'} ${item.displayNumber}` : null;
  const partLabel = table ? learningPart(item?.part) : null;
  const channel = channelLabel(nowPlaying.channel);
  const actual = headingLabel || (precision === 'unit' ? unitLabel(unit?.kind)
    : precision === 'card' && nowPlaying.playbackLevel && nowPlaying.actualRepresentation === 'full' ? 'Full Card'
      : representation[nowPlaying.actualRepresentation]);
  const book = Boolean(nowPlaying.playbackPolicy);
  const bookMedia = describeBookMedia(nowPlaying);
  const source = book ? bookMedia.source : sources[nowPlaying.source] ?? nowPlaying.source;
  const betweenSteps = Boolean(nowPlaying.continuousPresentation && (nowPlaying.state === 'waiting' || nowPlaying.betweenSources || nowPlaying.waitingForAudio) && source);
  const labeledSource = source;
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
    ['Playback level', nowPlaying.playbackLevel && capitalizeDisplayText(nowPlaying.playbackLevel)],
    ['Source', labeledSource],
    ['Rate', nowPlaying.rate > 0 && `${nowPlaying.rate}×`],
    ['Scope', scope],
    ['Queue', queueSummary],
    ['Requested voice', nowPlaying.requestedVoice],
    ['Voice', voice],
    ['Voice fallback', nowPlaying.fallbackReason]
  ].filter(([, value]) => value);
  const technicalDetails = [
    ['Provider', nowPlaying.provider],
    ['Representation', representationSummary]
  ].filter(([, value]) => value);
  const ready = transport.ready;
  const terminal = bookMode && bookOutcome?.hasControlCenter && transport.phase === 'idle' && !ready?.pending
    ? ({ partial: 'Ended', failed: 'Playback failed', 'single-unavailable': 'Unavailable', 'zero-start': 'Unavailable', skipped: 'Skipped' })[bookOutcome.status]
    : null;
  const badgePhase = betweenSteps
    ? (transport.phase === 'paused' ? 'paused' : 'playing')
    : transport.phase;
  const state = terminal ?? (betweenSteps ? stateLabels[badgePhase] : stateLabels[transport.phase]);
  const readyContext = ready ? describeBookTarget(ready,
    terminal ? 'Last target' : ready.completed ? 'Completed · Ready at session start' : ready.pending ? 'Selected target' : 'Ready') : null;
  const title = workspace?.title ?? ready?.identity.workspace?.title ?? (item?.title ? (table ? capitalizeDisplayText(item.title) : item.title) : null)
    ?? (bookMode ? transport.workspace?.title : null);
  const idleContext = transport.phase === 'idle'
    ? (bookMode ? 'Idle · No playback target selected' : 'Ready to play')
    : null;
  const context = target ? describeBookTarget(target, target.last ? 'Last target' : 'Target')
    : authored || readyContext || join(itemContext, partLabel) || idleContext;
  const compactStatus = bookMode
    ? terminal ?? join(bookBadgeLabels[badgePhase], ...(source && channel ? [channel, source] : []))
    : betweenSteps
      ? (book && source ? join(channel, actual, source) : join(stateLabels[badgePhase], channel, actual, source))
      : book && source
        ? join(channel, actual, source)
        : transport.phase === 'waiting' && !source
          ? 'Waiting'
          : transport.phase === 'pending' && !source
            ? 'Starting'
            : join(state, channel, actual, labeledSource);
  return {
    title,
    context,
    status: join(state, channel, actual, labeledSource, variation),
    compactStatus,
    badgePhase,
    mediaLabel: book && source ? join(channel, actual, source, voice) : null,
    playbackStatus: book ? stateLabels[badgePhase] : null,
    details,
    timeline: nowPlaying.timeline,
    timelineSlot: Boolean(evidence.continuousPresentation),
    navLabel: transport.bookLevel === 'unit' ? 'unit' : queueLabels[transport.navKind],
    canNavigate: transport.canNavigate,
    canPrevious: transport.canPrevious ?? transport.canNavigate,
    canNext: transport.canNext ?? transport.canNavigate,
    phase: transport.phase,
    betweenSteps,
    playLabel: { pending: 'Starting playback', paused: 'Resume playback', playing: 'Pause playback', waiting: 'Pause playback' }[transport.phase] ?? 'Start playback',
    domain: nowPlaying.domain ?? null,
    cardKind: card?.kind ?? null,
    workspaceType: workspace?.documentType ?? null,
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
