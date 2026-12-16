import { PlaybackViewport } from '../../hooks/usePlaybackViewport.js';
import { useViewDestination } from '../../services/navigation/appNavigation.js';
import React, { useEffect, useId, useReducer, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  FileText,
  Headphones,
  Info,
  Layers,
  List,
  Loader2,
  MessagesSquare,
  Pause,
  Play,
  Repeat1, Repeat2, CirclePlay,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Square,
  Table2,
  X
} from 'lucide-react';
import { presentBookPlaybackInformation, presentGlobalPlayer } from '../../domain/playback/globalPlayerPresentationDomain.js';
import {
  SHARED_CONTROL_TOKENS,
  SHARED_SEMANTIC_COLORS,
  resolveGlobalPlayerSemanticTone
} from '../text/presentation/sharedDesignTokens.js';
import {
  OVERLAY_SOURCES,
  announcePresentationOverlayOpen,
  subscribeOtherPresentationOverlayOpen
} from '../text/presentation/sharedOverlayCoordinator.js';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';

const mediaEvents = ['timeupdate', 'durationchange', 'loadedmetadata', 'ratechange', 'progress', 'seeking', 'seeked', 'ended', 'emptied'];

const repeatLabels = { once: 'Once', sequence: 'Sequence', repeat_2x: 'Repeat twice', loop_one: 'Loop one', random: 'Random' };
const repeatIcons = { once: CirclePlay, repeat_2x: Repeat2, sequence: List, loop_one: Repeat1, random: Shuffle };
const languages = { 'text-only': 'EN', 'meaning-only': 'ID', 'text-meaning': 'EN → ID', 'meaning-text': 'ID → EN' };
const idle = { transport: { phase: 'idle', navKind: 'item', canNavigate: true } };

const formatTime = seconds => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

const resolveDomainIdentity = ({ domain, cardKind, workspaceType, phase }) => {
  if (domain === 'structured-text') {
    if (cardKind === 'paragraph') {
      return {
        label: 'Paragraph',
        Icon: FileText,
        boxClass: `${SHARED_SEMANTIC_COLORS.paragraph.bgSoft} ${SHARED_SEMANTIC_COLORS.paragraph.border} ${SHARED_SEMANTIC_COLORS.paragraph.text}`,
        badgeClass: SHARED_SEMANTIC_COLORS.paragraph.badge
      };
    }
    if (cardKind === 'conversation') {
      return {
        label: 'Conversation',
        Icon: MessagesSquare,
        boxClass: `${SHARED_SEMANTIC_COLORS.conversation.bgSoft} ${SHARED_SEMANTIC_COLORS.conversation.border} ${SHARED_SEMANTIC_COLORS.conversation.text}`,
        badgeClass: SHARED_SEMANTIC_COLORS.conversation.badge
      };
    }
    if (workspaceType === 'mixed') {
      return {
        label: 'Mixed',
        Icon: Layers,
        boxClass: `${SHARED_SEMANTIC_COLORS.mixed.bgSoft} ${SHARED_SEMANTIC_COLORS.mixed.border} ${SHARED_SEMANTIC_COLORS.mixed.text}`,
        badgeClass: SHARED_SEMANTIC_COLORS.mixed.badge
      };
    }
    return {
      label: 'Structured Text',
      Icon: BookOpen,
      boxClass: `${SHARED_SEMANTIC_COLORS.conversation.bgSoft} ${SHARED_SEMANTIC_COLORS.conversation.border} ${SHARED_SEMANTIC_COLORS.conversation.text}`,
      badgeClass: SHARED_SEMANTIC_COLORS.conversation.badge
    };
  }
  if (domain === 'table') {
    return {
      label: 'Table',
      Icon: Table2,
      boxClass: 'bg-sky-50/90 dark:bg-sky-950/45 border-sky-200/90 dark:border-sky-800/80 text-sky-700 dark:text-sky-300',
      badgeClass: 'bg-sky-100/90 text-sky-800 dark:bg-sky-950/75 dark:text-sky-200'
    };
  }
  if (domain === 'legacy-text') {
    return {
      label: 'Legacy Text',
      Icon: AlignLeft,
      boxClass: 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300',
      badgeClass: 'bg-slate-200/80 text-slate-700 dark:bg-slate-700/80 dark:text-slate-200'
    };
  }
  return {
    label: phase === 'idle' ? 'Ready' : 'Audio',
    Icon: Headphones,
    boxClass: 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-200/90 dark:border-slate-700 text-slate-500 dark:text-slate-400',
    badgeClass: SHARED_SEMANTIC_COLORS.manual.badge
  };
};

const resolvePlayerAccentClasses = ({ phase, channel }) => {
  if (phase === 'paused') {
    return {
      playButton: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm',
      statusPill: `${SHARED_SEMANTIC_COLORS.paused.bgSoft} ${SHARED_SEMANTIC_COLORS.paused.border} ${SHARED_SEMANTIC_COLORS.paused.text}`,
      dot: SHARED_SEMANTIC_COLORS.paused.dot,
      progressFill: 'bg-amber-500 dark:bg-amber-400',
      cardSurface: `${SHARED_SEMANTIC_COLORS.paused.bgSoft} ${SHARED_SEMANTIC_COLORS.paused.border}`
    };
  }
  if (phase === 'playing' || phase === 'waiting') {
    if (channel === 'meaning') {
      return {
        playButton: 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm',
        statusPill: `${SHARED_SEMANTIC_COLORS.id.bgSoft} ${SHARED_SEMANTIC_COLORS.id.border} ${SHARED_SEMANTIC_COLORS.id.text}`,
        dot: SHARED_SEMANTIC_COLORS.id.dot,
        progressFill: 'bg-violet-600 dark:bg-violet-400',
        cardSurface: `${SHARED_SEMANTIC_COLORS.id.bgSoft} ${SHARED_SEMANTIC_COLORS.id.border}`
      };
    }
    if (channel === 'text') {
      return {
        playButton: 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm',
        statusPill: `${SHARED_SEMANTIC_COLORS.en.bgSoft} ${SHARED_SEMANTIC_COLORS.en.border} ${SHARED_SEMANTIC_COLORS.en.text}`,
        dot: SHARED_SEMANTIC_COLORS.en.dot,
        progressFill: 'bg-blue-600 dark:bg-blue-400',
        cardSurface: `${SHARED_SEMANTIC_COLORS.en.bgSoft} ${SHARED_SEMANTIC_COLORS.en.border}`
      };
    }
    return {
      playButton: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm',
      statusPill: `${SHARED_SEMANTIC_COLORS.conversation.bgSoft} ${SHARED_SEMANTIC_COLORS.conversation.border} ${SHARED_SEMANTIC_COLORS.conversation.text}`,
      dot: 'bg-indigo-600 dark:bg-indigo-400',
      progressFill: 'bg-indigo-600 dark:bg-indigo-400',
      cardSurface: `${SHARED_SEMANTIC_COLORS.conversation.bgSoft} ${SHARED_SEMANTIC_COLORS.conversation.border}`
    };
  }
  return {
    playButton: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm',
    statusPill: 'bg-slate-100/90 dark:bg-slate-800/80 border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-300',
    dot: 'bg-slate-400 dark:bg-slate-500',
    progressFill: 'bg-indigo-600 dark:bg-indigo-400',
    cardSurface: 'bg-slate-50/85 dark:bg-slate-800/45 border-slate-200/80 dark:border-slate-800'
  };
};

const recordingPercent = timeline => timeline?.elapsedSeconds != null && timeline.durationSeconds > 0
  ? Math.max(0, Math.min(100, timeline.elapsedSeconds / timeline.durationSeconds * 100))
  : 0;

const PlayerTimeline = ({ timeline, progressFill, reserveSlot, phase, source, speechActive = false, seek, media }) => {
  const drag = useRef(null);
  if (!timeline && !reserveSlot) return null;
  const { elapsedSeconds, durationSeconds } = timeline ?? {};
  const hasElapsed = elapsedSeconds != null;
  const pct = recordingPercent(timeline);

  return (
    <div
      className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/40 px-3 py-2 space-y-1.5"
      data-player-timeline={timeline ? '' : undefined}
      data-player-timeline-slot={reserveSlot ? '' : undefined}
    >
      <div className="flex min-h-5 items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Media timeline
        </span>
        {timeline ? <span>
          {hasElapsed ? `${formatTime(elapsedSeconds)} / ${formatTime(durationSeconds)}` : `Duration ${formatTime(durationSeconds)}`}
        </span> : <span>{phase === 'pending' ? 'Preparing audio' : (source === 'TTS' || source === 'Browser TTS') ? '0:00 / 0:00' : 'No active media timing'}</span>}
      </div>
      <div className="flex h-8 items-center">
        {hasElapsed && timeline.seekable && seek ? (
          <input
            type="range"
            min={0}
            max={durationSeconds}
            step="any"
            value={elapsedSeconds}
            aria-label="Seek recording"
            aria-valuetext={`${formatTime(elapsedSeconds)} of ${formatTime(durationSeconds)}`}
            onPointerDown={() => { drag.current = media; }}
            onKeyDown={() => { drag.current = null; }}
            onChange={event => {
              if (!drag.current || drag.current === media) seek(event.currentTarget.valueAsNumber);
            }}
            className="block min-h-8 w-full accent-indigo-600 dark:accent-indigo-400"
          />
        ) : speechActive ? (
          <div aria-hidden="true" className={`h-1.5 w-full rounded-full opacity-90 ${progressFill}`} />
        ) : hasElapsed ? (
          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-700/85">
            <progress
              className="sr-only"
              aria-label="Playback progress"
              value={elapsedSeconds}
              max={durationSeconds}
            />
            <div
              aria-hidden="true"
              className={`h-full rounded-full transition-[width] duration-150 motion-reduce:transition-none ${progressFill}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : (
          <div aria-hidden="true" className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700/70" />
        )}
      </div>
    </div>
  );
};

const StatusGlyph = ({ phase, betweenSteps, dotClass }) => {
  if (phase === 'pending' || (phase === 'waiting' && !betweenSteps)) {
    return <Loader2 aria-hidden="true" className="h-3 w-3 shrink-0 animate-spin" />;
  }
  if (phase === 'paused') {
    return <Pause aria-hidden="true" className="h-2.5 w-2.5 shrink-0 fill-current" />;
  }
  return <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />;
};

export default function BottomPlayerBar({
  expanded, setExpanded, tableMode, isMobile, readPlayer, handleSmartNav, handleGlobalPlay, forceStopAll, playbackMode, cyclePlaybackMode, setPlaybackMode,
  structuredTextModeActive, textPlaybackRepresentationMode, textPlaybackOrder, textPlaybackChannelMode,
  onTextPlaybackRepresentationModeChange, onOpenTextPlayer, bookQaMode = false
}) {

  const viewport = React.useContext(PlaybackViewport);
  useViewDestination('details', () => setExpanded(true));
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [repeatMenuOpen, setRepeatMenuOpen] = useState(false);
  const [bufferingMedia, setBufferingMedia] = useState(null);
  const [, refresh] = useReducer(revision => revision + 1, 0);
  const detailsId = useId();
  const noticeId = useId();
  const repeatMenuId = useId();
  const toggleRef = useRef(null);
  const detailsRef = useRef(null);
  const noticeTriggerRef = useRef(null);
  const noticePanelRef = useRef(null);
  const repeatTriggerRef = useRef(null);
  const repeatPanelRef = useRef(null);
  const snapshot = readPlayer?.() ?? idle;
  const { media } = snapshot;
  const player = presentGlobalPlayer(snapshot);
  const active = player.phase !== 'idle';
  const isTts = active && snapshot.nowPlaying?.source === 'tts';
  const recording = active && media && !player.betweenSteps && !snapshot.transport?.itemTarget
    && player.phase !== 'pending' && !isTts
    && player.timeline?.elapsedSeconds != null ? player.timeline : null;
  const speech = active && isTts && !media && (player.phase === 'playing' || player.betweenSteps);
  const lastClock = active && !recording && !isTts
    ? snapshot.nowPlaying?.lastClock : null;
  const displayClock = recording || lastClock;
  const ttsClock = isTts ? Object.freeze({ elapsedSeconds: 0, durationSeconds: 0, seekable: false }) : null;
  const shownClock = displayClock || ttsClock;
  const clock = shownClock && (
    <span data-player-recording-time title={isTts ? 'Browser TTS' : lastClock ? 'Recording time' : 'Current recording'} className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
      {formatTime(shownClock.elapsedSeconds)} / {formatTime(shownClock.durationSeconds)}
    </span>
  );
  const pausedAction = ['playing', 'waiting'].includes(player.phase) || (player.betweenSteps && player.badgePhase === 'playing');
  const PlayIcon = pausedAction ? Pause : Play;
  const ExpandIcon = expanded ? ChevronDown : ChevronUp;
  const RepeatIcon = repeatIcons[playbackMode];
  const fullSaved = textPlaybackRepresentationMode === 'full';
  const domainIdentity = resolveDomainIdentity(player);
  const DomainIcon = domainIdentity.Icon;
  const accent = resolvePlayerAccentClasses(player);
  const semanticTone = resolveGlobalPlayerSemanticTone(player);
  const localOrder = channel => {
    const profiles = textPlaybackOrder?.channels?.[channel];
    return (Array.isArray(profiles) ? profiles.map(profile => profile?.voiceId || profile).filter(Boolean).join(' → ') : '') || 'Auto';
  };

  useEffect(() => {
    if (!snapshot.bookMode || !media) return undefined;
    const waiting = () => {
      if (!media.paused && !media.seeking) setBufferingMedia(media);
    };
    const done = () => setBufferingMedia(previous => previous === media ? null : previous);
    for (const name of ['playing', 'pause', 'ended', 'emptied', 'error']) media.addEventListener(name, done);
    media.addEventListener('waiting', waiting);
    return () => {
      for (const name of ['playing', 'pause', 'ended', 'emptied', 'error']) media.removeEventListener(name, done);
      media.removeEventListener('waiting', waiting);
    };
  }, [snapshot.bookMode, media]);

  const buffering = Boolean(snapshot.bookMode && media && media === bufferingMedia && snapshot.transport?.phase !== 'paused');
  const bookOutcomeMessage = snapshot.bookMode ? (snapshot.bookOutcomeMessage || '') : '';
  const bookPlaybackInfo = snapshot.bookMode
    ? presentBookPlaybackInformation(!snapshot.transport?.target ? snapshot.nowPlaying : null, snapshot.transport?.phase)
    : null;
  const bookWarning = bookOutcomeMessage || (buffering ? 'Buffering audio…' : '');
  const notice = bookWarning
    ? {
        tone: ['failed', 'zero-start', 'single-unavailable'].includes(snapshot.bookOutcome?.status)
          ? 'error'
          : buffering && !bookOutcomeMessage
            ? 'info'
            : 'warn',
        shortLabel: bookOutcomeMessage
          ? ({
              'override-unavailable': 'Fallback',
              partial: 'Notice',
              failed: 'Notice',
              'single-unavailable': 'Notice',
              'zero-start': 'Notice',
              skipped: 'Notice'
            }[snapshot.bookOutcome?.status] ?? 'Notice')
          : 'Buffering',
        heading: bookOutcomeMessage ? 'Playback notice' : 'Buffering audio',
        message: bookWarning,
        detail: bookPlaybackInfo?.label && bookPlaybackInfo.label !== bookWarning ? bookPlaybackInfo.label : null,
        outcomeStatus: bookOutcomeMessage ? snapshot.bookOutcome?.status : undefined,
        variationKind: undefined
      }
    : player.variationBadge
      ? {
          tone: 'warn',
          shortLabel: player.variationBadge,
          heading: 'Playback mode notice',
          message: player.variation || player.variationBadge,
          detail: bookPlaybackInfo?.label || null,
          outcomeStatus: undefined,
          variationKind: player.variationKind
        }
      : null;

  const isNoticePopoverVisible = Boolean(noticeOpen && notice);
  const noticePresent = Boolean(notice);
  useEffect(() => {
    if (!noticePresent) setNoticeOpen(false);
  }, [noticePresent]);

  useEffect(() => {
    if (!media?.addEventListener) return undefined;
    // Media events refresh this bar only. Replacing the observed source releases its listeners.
    for (const event of mediaEvents) media.addEventListener(event, refresh);
    return () => {
      for (const event of mediaEvents) media.removeEventListener(event, refresh);
    };
  }, [media]);

  // E4: Close expanded drawer and notice popover when another presentation overlay opens (never touches playback/ownership)
  useEffect(() => subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.GLOBAL_PLAYER, source => {
    if (source !== 'desktop-visit') setExpanded(false);
    setNoticeOpen(false);
    setRepeatMenuOpen(false);
  }), []);

  useEffect(() => {
    if (!tableMode || isMobile) setRepeatMenuOpen(false);
  }, [tableMode, isMobile]);

  usePresentationOverlayFocus({
    open: expanded, kind: 'details', panelRef: detailsRef, onClose: () => setExpanded(false),
    contain: false, returnFocus: () => toggleRef.current
  });

  usePresentationOverlayFocus({
    open: isNoticePopoverVisible, kind: 'notice', panelRef: noticePanelRef, onClose: () => setNoticeOpen(false),
    contain: false, returnFocus: () => noticeTriggerRef.current
  });

  usePresentationOverlayFocus({
    open: repeatMenuOpen, kind: 'menu', panelRef: repeatPanelRef, onClose: () => setRepeatMenuOpen(false),
    contain: false, returnFocus: () => repeatTriggerRef.current
  });

  useEffect(() => {
    if (!repeatMenuOpen) return undefined;
    const onPointerDown = event => {
      if (repeatPanelRef.current?.contains(event.target) || repeatTriggerRef.current?.contains(event.target)) return;
      setRepeatMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [repeatMenuOpen]);

  useEffect(() => {
    if (!isNoticePopoverVisible) return undefined;
    const onPointerDown = event => {
      if (noticePanelRef.current?.contains(event.target) || noticeTriggerRef.current?.contains(event.target)) return;
      setNoticeOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isNoticePopoverVisible]);

  const toggleExpanded = () => {
    setNoticeOpen(false);
    setRepeatMenuOpen(false);
    if (!expanded) announcePresentationOverlayOpen(OVERLAY_SOURCES.GLOBAL_PLAYER);
    setExpanded(!expanded);
  };

  const toggleNotice = () => {
    if (!notice) return;
    setRepeatMenuOpen(false);
    if (!noticeOpen) {
      setExpanded(false);
      announcePresentationOverlayOpen(OVERLAY_SOURCES.GLOBAL_PLAYER);
    }
    setNoticeOpen(prev => !prev);
  };

  const toggleRepeatMenu = () => {
    setNoticeOpen(false);
    if (!repeatMenuOpen) {
      announcePresentationOverlayOpen(OVERLAY_SOURCES.GLOBAL_PLAYER);
    }
    setRepeatMenuOpen(prev => !prev);
  };

  const ownedDomainLabel = player.domain === 'structured-text'
    ? 'Structured Text'
    : player.domain === 'table'
      ? 'Table'
      : player.domain === 'legacy-text'
        ? 'Legacy Text'
        : null;
  const browsedDomainLabel = structuredTextModeActive ? 'Structured Text' : 'Table / Legacy';
  const settingsDomainDiffersFromOwned = Boolean(
    active
    && ownedDomainLabel
    && ((structuredTextModeActive && player.domain !== 'structured-text')
      || (!structuredTextModeActive && player.domain === 'structured-text'))
  );

  const secondaryControlClass = `flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/90 dark:border-slate-700/90 bg-slate-50/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-colors motion-reduce:transition-none disabled:opacity-35 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing}`;
  const playControlClass = `flex h-9 w-9 md:h-10 md:w-10 shrink-0 items-center justify-center rounded-full transition-colors motion-reduce:transition-none disabled:opacity-45 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing} ${accent.playButton}`;

  const noticeToneClass = notice?.tone === 'error'
    ? 'border-rose-300/90 dark:border-rose-700/80 bg-rose-50/95 dark:bg-rose-950/65 text-rose-800 dark:text-rose-200 hover:bg-rose-100/90 dark:hover:bg-rose-900/60'
    : notice?.tone === 'info'
      ? 'border-indigo-300/90 dark:border-indigo-700/80 bg-indigo-50/95 dark:bg-indigo-950/65 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100/90 dark:hover:bg-indigo-900/60'
      : 'border-amber-300/90 dark:border-amber-700/80 bg-amber-50/95 dark:bg-amber-950/65 text-amber-800 dark:text-amber-200 hover:bg-amber-100/90 dark:hover:bg-amber-900/60';

  const noticeIndicator = notice ? (
    <button
      ref={noticeTriggerRef}
      type="button"
      onClick={toggleNotice}
      aria-expanded={isNoticePopoverVisible}
      aria-haspopup="dialog"
      aria-controls={noticeId}
      aria-label={`${notice.shortLabel}: ${notice.message}`}
      title={notice.message}
      data-player-notice-trigger="true"
      data-book-playback-outcome={notice.outcomeStatus}
      data-player-variation-badge={notice.variationKind}
      className={`inline-flex h-5 shrink-0 items-center justify-center gap-1 rounded-full border ${isMobile ? 'w-5 px-0' : 'px-1.5'} text-[10px] font-bold leading-none whitespace-nowrap transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${noticeToneClass}`}
    >
      {notice.tone === 'info'
        ? <Loader2 aria-hidden="true" className="h-2.5 w-2.5 shrink-0 animate-spin" />
        : notice.tone === 'error'
          ? <AlertTriangle aria-hidden="true" className="h-2.5 w-2.5 shrink-0" />
          : <Info aria-hidden="true" className="h-2.5 w-2.5 shrink-0" />}
      {!isMobile && <span>{notice.shortLabel}</span>}
    </button>
  ) : null;

  const variationPill = player.variationBadge ? (
    <span
      data-player-variation-badge={player.variationKind}
      title={player.variation}
      className="inline-flex shrink-0 items-center rounded-full border border-amber-300/90 dark:border-amber-700/80 bg-amber-50/95 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap"
    >
      {player.variationBadge}
    </span>
  ) : null;

  const srBookStatusLabel = snapshot.bookMode
    ? (snapshot.bookControlCenter
      ? (bookOutcomeMessage && snapshot.bookOutcome?.status === 'override-unavailable' && ['playing', 'paused'].includes(snapshot.transport?.phase)
        ? bookPlaybackInfo?.label
        : bookWarning || bookPlaybackInfo?.label)
      : (bookOutcomeMessage || (buffering ? `${bookWarning} · ${bookPlaybackInfo?.label}` : bookPlaybackInfo?.label)))
    : (player.playbackStatus && player.mediaLabel ? player.playbackStatus : null);
  const srBookStatusDetail = snapshot.bookMode
    ? (snapshot.bookControlCenter ? [bookWarning, bookPlaybackInfo?.title].filter(Boolean).join(' ') : bookPlaybackInfo?.title)
    : null;

  const playerBarRef = useRef(null);

  useEffect(() => {
    const el = playerBarRef.current;
    if (!el || typeof document === 'undefined') return undefined;
    const syncHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty('--prolingo-player-height', `${h}px`);
    };
    syncHeight();
    if (typeof ResizeObserver !== 'function') return () => {
      document.documentElement.style.removeProperty('--prolingo-player-height');
    };
    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--prolingo-player-height');
    };
  }, [isMobile]);

  const hasNowPlayingBody = active && Boolean(
    player.workspaceTitle || player.cardTitle || player.context || player.speaker || player.segmentText || player.playedText || player.channelLabel
  );

  return (
    <section
      ref={playerBarRef}
      aria-label="Global player"
      aria-busy={player.phase === 'pending'}
      data-global-player
      data-player-phase={player.phase}
      data-player-domain={player.domain || 'idle'}
      data-player-channel={player.channel || undefined}
      className={`z-50 shrink-0 border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_-8px_28px_-14px_rgba(15,23,42,0.18)] dark:shadow-[0_-8px_28px_-14px_rgba(0,0,0,0.58)] transition-colors motion-reduce:transition-none prolingo-text-bottom-player ${
        isMobile ? 'fixed inset-x-0 bottom-0 px-3 pt-2 prolingo-mobile-bottom-safe' : 'relative px-4 pt-2.5 pb-2'
      }`}
    >
      {/* Single unified 3px top progress / speech activity track (zero double-stripe) */}
      <div
        aria-hidden="true"
        data-player-track={recording ? 'recording' : lastClock ? 'last-recording' : speech ? 'speech' : 'idle'}
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-slate-200/80 dark:bg-slate-800"
      >
        {displayClock && (
          <div
            className={`h-full transition-[width] duration-150 motion-reduce:transition-none ${accent.progressFill}`}
            style={{ width: `${recordingPercent(displayClock)}%` }}
          />
        )}
        {speech && <div className={`h-full w-full ${accent.progressFill}`} />}
      </div>
      <div className="relative mx-auto max-w-4xl">
        {/* Accessible Notice Overlay Popover (anchored cleanly above the compact player bar) */}
        {isNoticePopoverVisible && (
          <div
            id={noticeId}
            ref={noticePanelRef}
            tabIndex={-1}
            role="dialog"
            aria-label={notice.heading}
            data-player-notice-overlay="true"
            className="absolute bottom-full left-0 right-0 sm:right-auto sm:w-full sm:max-w-md mb-2 z-[60] rounded-xl border border-slate-200/95 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl text-xs space-y-1.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${noticeToneClass}`}>
                  {notice.shortLabel}
                </span>
                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">{notice.heading}</span>
              </div>
              <button
                type="button"
                onClick={() => setNoticeOpen(false)}
                aria-label="Close playback notice"
                className={`h-6 w-6 shrink-0 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-xs font-medium leading-relaxed text-slate-800 dark:text-slate-100 break-words">
              {notice.message}
            </p>
            {notice.detail && (
              <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-words">
                {notice.detail}
              </p>
            )}
          </div>
        )}

        {/* Unified Two-Row Compact Header Bar (identical height across Table & Book, idle & active) */}
        {isMobile ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 min-w-0">
              {viewport && !viewport.showAppBar ? (
                <button type="button" aria-label="Show application controls"
                  className="flex h-8 w-8 relative after:absolute after:-inset-1.5 shrink-0 items-center justify-center rounded-lg border text-indigo-600 dark:text-indigo-300"
                  onClick={() => viewport.setShowAppBar(true)}><ChevronDown size={18}/></button>
              ) : <div
                aria-hidden="true"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${domainIdentity.boxClass}`}
              >
                <DomainIcon className="h-4 w-4" />
              </div>}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 min-w-0 h-5">
                  <p
                    data-player-title
                    className="min-w-0 flex-1 truncate text-xs font-bold leading-4 text-slate-900 dark:text-slate-50"
                    title={player.title}
                  >
                    {player.title || 'Global Player'}
                  </p>
                  <p
                    data-player-status
                    className={`inline-flex h-5 shrink-0 max-w-[52%] items-center gap-1 rounded-full border px-2 text-[10px] font-semibold leading-none ${accent.statusPill}`}
                    title={player.status}
                  >
                    <StatusGlyph phase={player.badgePhase} betweenSteps={!snapshot.bookMode && player.betweenSteps} dotClass={accent.dot} />
                    <span className="truncate" data-player-media-label={player.mediaLabel || undefined}>{snapshot.empty ? 'Empty' : player.compactStatus}</span>
                  </p>
                  {noticeIndicator}
                </div>
                <div className="flex items-center gap-1.5 min-w-0 h-4">
                  <p
                    data-player-context
                    className="min-w-0 flex-1 truncate text-[11px] font-medium leading-4 text-slate-600 dark:text-slate-300 tabular-nums"
                    title={player.context || undefined}
                  >
                    {player.context || '\u00A0'}
                  </p>
                  {clock}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 prolingo-text-player-controls">
              <button
                type="button"
                className={secondaryControlClass}
                aria-label="Stop playback"
                disabled={!active}
                onClick={forceStopAll}
              >
                <Square aria-hidden="true" size={14} className="fill-current" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={secondaryControlClass}
                  aria-label={`Previous ${player.navLabel}`}
                  disabled={!player.canPrevious}
                  onClick={() => handleSmartNav('prev')}
                >
                  <SkipBack aria-hidden="true" size={16} />
                </button>
                <button
                  type="button"
                  className={playControlClass}
                  aria-label={player.playLabel}
                  disabled={player.phase === 'pending' || snapshot.empty}
                  onClick={handleGlobalPlay}
                >
                  <PlayIcon aria-hidden="true" size={18} />
                </button>
                <button
                  type="button"
                  className={secondaryControlClass}
                  aria-label={`Next ${player.navLabel}`}
                  disabled={!player.canNext}
                  onClick={() => handleSmartNav('next')}
                >
                  <SkipForward aria-hidden="true" size={16} />
                </button>
              </div>

              <button
                type="button"
                className={secondaryControlClass}
                aria-label={expanded ? 'Collapse player details' : 'Expand player details'}
                ref={toggleRef}
                aria-expanded={expanded}
                aria-controls={detailsId}
                onClick={toggleExpanded}
              >
                <ExpandIcon aria-hidden="true" size={17} />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${domainIdentity.boxClass}`}
              >
                <DomainIcon className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2 min-w-0 h-5">
                  <p
                    data-player-title
                    className="truncate text-sm font-bold leading-5 text-slate-900 dark:text-slate-50"
                    title={player.title}
                  >
                    {player.title || 'Global Player'}
                  </p>
                  <p
                    data-player-status
                    className={`inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[11px] font-semibold leading-none ${accent.statusPill}`}
                    title={player.status}
                  >
                    <StatusGlyph phase={player.badgePhase} betweenSteps={!snapshot.bookMode && player.betweenSteps} dotClass={accent.dot} />
                    <span data-player-media-label={player.mediaLabel || undefined}>{snapshot.empty ? 'Empty' : player.compactStatus}</span>
                  </p>
                  {noticeIndicator}
                </div>
                <div className="flex min-w-0 items-center gap-2 h-4">
                  <p
                    data-player-context
                    className="min-w-0 flex-1 truncate text-xs font-medium leading-4 text-slate-600 dark:text-slate-300 tabular-nums"
                    title={player.context || undefined}
                  >
                    {player.context || '\u00A0'}
                  </p>
                  {clock}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 prolingo-text-player-controls">
              <button
                type="button"
                className={secondaryControlClass}
                aria-label={`Previous ${player.navLabel}`}
                disabled={!player.canPrevious}
                onClick={() => handleSmartNav('prev')}
              >
                <SkipBack aria-hidden="true" size={16} />
              </button>
              <button
                type="button"
                className={playControlClass}
                aria-label={player.playLabel}
                disabled={player.phase === 'pending' || snapshot.empty}
                onClick={handleGlobalPlay}
              >
                <PlayIcon aria-hidden="true" size={18} />
              </button>
              <button
                type="button"
                className={secondaryControlClass}
                aria-label={`Next ${player.navLabel}`}
                disabled={!player.canNext}
                onClick={() => handleSmartNav('next')}
              >
                <SkipForward aria-hidden="true" size={16} />
              </button>
              <button
                type="button"
                className={secondaryControlClass}
                aria-label="Stop playback"
                disabled={!active}
                onClick={forceStopAll}
              >
                <Square aria-hidden="true" size={14} className="fill-current" />
              </button>
              {tableMode && (
                <div className="relative">
                  <button
                    ref={repeatTriggerRef}
                    type="button"
                    aria-label={`Table repeat mode: ${repeatLabels[playbackMode] || playbackMode}`}
                    title={`Repeat: ${repeatLabels[playbackMode] || playbackMode}`}
                    aria-expanded={repeatMenuOpen}
                    aria-haspopup="menu"
                    aria-controls={repeatMenuId}
                    data-table-repeat-trigger="true"
                    onClick={toggleRepeatMenu}
                    className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
                      repeatMenuOpen
                        ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                        : 'border-slate-200/90 dark:border-slate-700/90 bg-slate-50/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80'
                    }`}
                  >
                    {RepeatIcon && <RepeatIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />}
                    <span className="hidden lg:inline">{repeatLabels[playbackMode] || 'Repeat'}</span>
                  </button>

                  {repeatMenuOpen && (
                    <div
                      id={repeatMenuId}
                      ref={repeatPanelRef}
                      tabIndex={-1}
                      role="menu"
                      aria-label="Table repeat mode"
                      data-table-repeat-popover="true"
                      className="absolute bottom-full right-0 mb-2 z-[65] w-48 rounded-xl border border-slate-200/95 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/75"
                    >
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Repeat mode
                      </p>
                      {Object.entries(repeatLabels).map(([value, label]) => {
                        const ItemIcon = repeatIcons[value];
                        const selected = playbackMode === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            data-table-repeat-option={value}
                            onClick={() => {
                              setPlaybackMode(value);
                              setRepeatMenuOpen(false);
                            }}
                            className={`w-full min-h-8 rounded-lg px-2 text-xs font-semibold flex items-center gap-2 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                              selected
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {ItemIcon && <ItemIcon aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 ${selected ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-400'}`} />}
                            <span className="flex-1 text-left">{label}</span>
                            {selected && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
              <span aria-hidden="true" className="mx-0.5 h-5 w-px bg-slate-200 dark:bg-slate-700/80" />
              <button
                type="button"
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 dark:border-slate-700/90 bg-slate-50/90 dark:bg-slate-800/90 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing}`}
                aria-label={expanded ? 'Collapse player details' : 'Expand player details'}
                ref={toggleRef}
                aria-expanded={expanded}
                aria-controls={detailsId}
                onClick={toggleExpanded}
              >
                <span>{expanded ? 'Hide' : 'Details'}</span>
                <ExpandIcon aria-hidden="true" size={15} />
              </button>
            </div>
          </div>
        )}

        {srBookStatusLabel && (
          <span
            role="status"
            data-player-book-status
            title={srBookStatusDetail || undefined}
            className="sr-only"
          >
            {srBookStatusLabel}
          </span>
        )}

        {/* Expanded Player Drawer (D3 & D4): Now Playing -> Media Timeline -> Playback Info -> Settings -> Secondary Technical Details */}
        <div
          id={detailsId}
          ref={detailsRef}
          tabIndex={-1}
          hidden={!expanded}
          style={active ? { height: isMobile ? 'min(44dvh, 21rem)' : 'min(43dvh, 22rem)' } : undefined}
          className="mt-2.5 [overflow-anchor:none] max-h-[52dvh] overflow-y-auto overscroll-contain border-t border-slate-200/85 pt-2.5 dark:border-slate-800 md:max-h-[54dvh] custom-scrollbar"
        >
          {expanded && (
            <div className="space-y-2.5 pb-1 text-xs">
              {notice && (
                <div
                  role="status"
                  data-player-drawer-notice="true"
                  className={`rounded-xl border px-3 py-2 flex items-start gap-2 ${noticeToneClass}`}
                >
                  {notice.tone === 'info'
                    ? <Loader2 aria-hidden="true" className="h-3.5 w-3.5 mt-0.5 shrink-0 animate-spin" />
                    : notice.tone === 'error'
                      ? <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                      : <Info aria-hidden="true" className="h-3.5 w-3.5 mt-0.5 shrink-0" />}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-semibold leading-snug break-words">{notice.message}</p>
                    {notice.detail && <p className="text-[11px] opacity-85 break-words">{notice.detail}</p>}
                  </div>
                </div>
              )}

              {active && viewport?.visible && viewport.browsing && (tableMode ? viewport.table.index >= 0 : bookQaMode) && (
                <button type="button" className="min-h-11 font-semibold text-indigo-600 dark:text-indigo-300"
                  onClick={() => viewport.resume()}>Return to Playing</button>
              )}
              {/* 1. Now Playing Section */}
              {hasNowPlayingBody ? (
                <div
                  data-player-section="now-playing"
                  className={`rounded-xl border p-2.5 sm:p-3 space-y-1.5 ${tableMode ? 'min-h-28' : ''} ${accent.cardSurface}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${domainIdentity.badgeClass}`}>
                        <DomainIcon aria-hidden="true" className="h-3 w-3 shrink-0" />
                        <span>{domainIdentity.label}</span>
                      </span>
                      {player.workspaceTitle ? (
                        <span
                          data-player-detail="Workspace"
                          className="text-xs font-semibold text-slate-600 dark:text-slate-300 break-words [overflow-wrap:anywhere]"
                        >
                          {player.workspaceTitle}
                        </span>
                      ) : player.title ? (
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-50 break-words [overflow-wrap:anywhere]">
                          {player.title}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {player.channelLabel && (
                        <span
                          data-player-detail="Channel"
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${semanticTone.badge}`}
                        >
                          {player.channelLabel}
                        </span>
                      )}
                      {player.speaker && (
                        <span
                          data-player-detail="Speaker"
                          className="inline-flex items-center rounded-full border border-slate-200/90 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 px-2 py-0.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 max-w-[14rem] min-w-0"
                          title={player.speaker}
                        >
                          <span className="truncate">{player.speaker}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {(player.cardTitle || player.context) && (
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                      {player.cardTitle && (
                        <p
                          data-player-detail="Card"
                          className="text-xs font-bold text-slate-900 dark:text-slate-50 break-words [overflow-wrap:anywhere]"
                        >
                          {player.cardTitle}
                        </p>
                      )}
                      {player.domain === 'structured-text' && player.context ? (
                        <p
                          data-player-detail="Authored position"
                          className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums break-words"
                        >
                          {player.context}
                        </p>
                      ) : player.context ? (
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums break-words">
                          {player.context}
                        </p>
                      ) : null}
                    </div>
                  )}

                  {player.segmentText && (
                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 sm:px-3 sm:py-2">
                      <p
                        data-player-detail="Segment"
                        className="text-[13px] font-medium leading-relaxed text-slate-900 dark:text-slate-50 break-words [overflow-wrap:anywhere]"
                      >
                        {player.segmentText}
                      </p>
                    </div>
                  )}

                  {player.playedText && (
                    <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 sm:px-3 sm:py-2">
                      <p
                        data-player-spoken-item="true"
                        className="text-[13px] font-medium leading-relaxed text-slate-900 dark:text-slate-50 break-words [overflow-wrap:anywhere]"
                      >
                        {player.playedText}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  data-player-section="now-playing"
                  className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/35 px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400"
                >
                  {player.phase === 'pending'
                    ? 'Starting audio session…'
                    : player.phase === 'waiting'
                      ? 'Waiting for next audio segment…'
                      : 'No active playback — press Play or select any Card, sentence, word, or text item to listen.'}
                </div>
              )}

              {/* 2. Actual Media Timeline (D4 — strictly real owned media only) */}
              <PlayerTimeline timeline={shownClock || player.timeline} progressFill={accent.progressFill} media={media} reserveSlot={active || player.timelineSlot}
                phase={player.phase} source={player.sourceLabel} speechActive={speech} seek={(bookQaMode || (tableMode && player.domain === 'table')) && recording && snapshot.seek ? seconds => {
                  if (snapshot.seek(seconds)) refresh();
                } : undefined} />

              {/* 3. Playback Information */}
              {player.playbackInfo.length > 0 && (
                <div
                  data-player-section="playback-info"
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/45 px-3 py-2"
                >
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Playback information
                  </p>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 md:grid-cols-6">
                    {player.playbackInfo.map(([label, value]) => (
                      <div key={label} className={label === 'Voice' ? 'col-span-2 md:col-span-2 min-w-0' : 'min-w-0'}>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                          {label}
                        </dt>
                        <dd
                          data-player-detail={label}
                          title={value}
                          className="text-xs font-semibold text-slate-800 dark:text-slate-100 break-words [overflow-wrap:anywhere] tabular-nums"
                        >
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {/* 4. Settings & Quick Controls (Always accessible without scrolling past technical diagnostics) */}
              <div
                data-player-section="settings"
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/75 px-3 py-2"
              >
                {settingsDomainDiffersFromOwned && (
                  <p
                    data-player-settings-domain-note="true"
                    className="mb-1.5 rounded-lg border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/75 dark:bg-indigo-950/35 px-2 py-1 text-[11px] font-medium text-indigo-800 dark:text-indigo-200"
                  >
                    Browsed view settings ({browsedDomainLabel}) · Active audio owned by {ownedDomainLabel}
                  </p>
                )}
                {structuredTextModeActive ? (
                  <div className="space-y-1.5" data-text-global-player-controls="true">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Saved defaults (next play)
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                          fullSaved
                            ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700'
                        }`}
                        onClick={() => onTextPlaybackRepresentationModeChange(fullSaved ? 'split' : 'full')}
                      >
                        <Layers aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>Saved {fullSaved ? 'Full' : 'Split'}</span>
                      </button>
                      <button
                        type="button"
                        className={`inline-flex min-h-9 items-center gap-1.5 px-2.5 text-xs font-semibold ${SHARED_CONTROL_TOKENS.secondaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`}
                        data-player-open-text-settings="true"
                        onClick={() => {
                          announcePresentationOverlayOpen(OVERLAY_SOURCES.PLAYBACK_SETTINGS);
                          onOpenTextPlayer?.();
                        }}
                      >
                        <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span>{bookQaMode ? 'Book Player Settings' : 'Open Text Player settings'}</span>
                      </button>
                    </div>
                    {!bookQaMode && <p className="min-w-0 break-words text-[11px] text-slate-500 dark:text-slate-400">
                      Saved language {languages[textPlaybackChannelMode]} · Local voice EN {localOrder('text')} · ID {localOrder('meaning')}
                    </p>}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Repeat mode
                    </p>
                    <div role="group" aria-label="Table repeat mode" className="flex flex-wrap items-center gap-1.5">
                      {Object.entries(repeatLabels).map(([value, label]) => {
                        const ItemIcon = repeatIcons[value];
                        const selected = playbackMode === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setPlaybackMode(value)}
                            className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                              selected
                                ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700'
                            }`}
                          >
                            {ItemIcon && <ItemIcon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Technical Details (Secondary Disclosure — preserves all diagnostic fields without cluttering primary view) */}
              {(player.technicalDetails.length > 0 || (active && (tableMode || bookQaMode))) && (
                <details
                  data-player-technical-details="true"
                  className="group rounded-xl border border-slate-200/75 dark:border-slate-800 bg-slate-50/55 dark:bg-slate-800/30"
                >
                  <summary
                    className={`flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 select-none ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span>Technical details</span>
                      {variationPill}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    />
                  </summary>
                  <div className="border-t border-slate-200/70 dark:border-slate-800 px-3 py-2">
                    <dl className="grid grid-cols-1 gap-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-x-4 sm:gap-y-1.5 text-xs">
                      {!player.technicalDetails.length && <div>Source details unavailable</div>}
                      {player.technicalDetails.map(([label, value]) => (
                        <React.Fragment key={label}>
                          <dt className="font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                          <dd
                            data-player-detail={label}
                            className="break-words [overflow-wrap:anywhere] text-slate-700 dark:text-slate-200"
                          >
                            {value}
                          </dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  </div>
                </details>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
