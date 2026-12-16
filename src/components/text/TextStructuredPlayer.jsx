import BookPlaybackButton from './presentation/BookPlaybackButton.jsx';
import BookPlaybackInfo from './presentation/BookPlaybackInfo.jsx';
import BookSplitCoverageIndicator, { bookCoverageSystemTone } from './book/BookSplitCoverageIndicator.jsx';
import { audibleTarget, revealAudibleTarget } from './presentation/useCardPresentationFollow.js';
import { PlaybackViewport } from '../../hooks/usePlaybackViewport.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { matchesStructuredPlaybackControl } from '../../domain/playback/nowPlayingDomain.js';
import { presentGlobalPlayer } from '../../domain/playback/globalPlayerPresentationDomain.js';
import { ChevronDown, ChevronRight, FileDown, FileText, Layers, MessageSquare, Play, PlayCircle, SkipForward, SlidersHorizontal, Square, Upload, Volume2, Wand2, X } from 'lucide-react';
import {
  TEXT_STRUCTURED_PLAYBACK_CONTEXT,
  TEXT_STRUCTURED_PLAYBACK_SCOPES,
  resolveStructuredTextPlaybackList
} from '../../domain/text/textStructuredPlaybackDomain.js';
import {
  TEXT_STRUCTURED_AUDIO_SOURCE_MODES,
  TEXT_STRUCTURED_PLAYBACK_CHANNEL_MODES,
  getStructuredTextDisplayModeLabel,
  getStructuredTextOrderModeLabel,
  getStructuredTextPlaybackModeLabel,
  getStructuredTextRepeatModeLabel,
  hasStructuredTextPlayableChannel,
  resolveTextStructuredManualPlaybackProfile,
  resolveStructuredTextDisplayState
} from '../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../../domain/text/textStructuredAudioRuntimeDomain.js';
import { summarizeTextStructuredAudioCoverage, TEXT_AUDIO_COVERAGE_STATUS } from '../../domain/text/textStructuredAudioCoverageDomain.js';
import { resolveTextStructuredConversationSyncedVoiceProfile } from '../../domain/text/textStructuredVoiceAssignmentDomain.js';
import { TextStructuredCardAudioPanel } from './TextStructuredCardAudioPanel.jsx';
import { collectTextStructuredConversationSpeakers } from '../../domain/text/textStructuredSpeakerVoiceProfileDomain.js';
import TextStructuredPlaybackControls, { PlaybackProfileOrderEditor } from './TextStructuredPlaybackControls.jsx';
import { getTextParagraphCardRoleLabel, resolveTextParagraphCardRole, TEXT_PARAGRAPH_CARD_ROLES } from '../../domain/text/textParagraphRoleDomain.js';
import TextParagraphUnifiedReading from './TextParagraphUnifiedReading.jsx';
import TextSegmentInteraction from './presentation/TextSegmentInteraction.jsx';
import { SharedBookPageView, SharedCardReadingSurface } from './presentation/SharedParagraphCardReader.jsx';
import { projectBookHeadings } from '../../domain/text/textBookHeadingDomain.js';
import { BOOK_HEADING_LABELS } from '../../domain/text/bookQaHeadingAudioDomain.js';
import { isBookBodyAudioCard } from '../../domain/text/bookQaAudioDomain.js';
import { readBookPlaybackSystem } from '../../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { SharedUnitPlaybackContext } from './presentation/SharedUnitPlaybackContext.js';
import { BookReaderInteractionContext } from './presentation/BookReaderInteractionContext.js';
import BookPlaybackSettings, { BookReaderInteractionControls } from './BookPlaybackSettings.jsx';
import SharedBilingualLayoutToolbar from './presentation/SharedBilingualLayoutToolbar.jsx';
import { useCardPresentationFollow } from './presentation/useCardPresentationFollow.js';
import { WorkspaceReaderScrollContext } from './presentation/useWorkspaceReaderScroll.js';
import { useSharedReaderSelectionStore } from './presentation/useSharedReaderSelectionStore.js';
import { usePresentationOverlayFocus } from './presentation/usePresentationOverlayFocus.js';
import {
  buildCardUnitLookup,
  resolveCursorAuthoredPosition,
  resolveWorkspaceContextualTarget
} from './presentation/sharedCardPresentationUtils.js';
import {
  SHARED_CONTROL_TOKENS,
  SHARED_SEMANTIC_COLORS,
  SHARED_SPACING_TOKENS,
  SHARED_SURFACE_TOKENS,
  SHARED_UI_TERMINOLOGY,
  resolveGlobalPlayerSemanticTone,
  resolvePlaybackSemanticTone,
  resolveWorkspaceTypeTone
} from './presentation/sharedDesignTokens.js';
import {
  DEFAULT_TEXT_CARD_PRESENTATION_STATE,
  DEFAULT_TEXT_WORKSPACE_STYLE_STATE,
  normalizeTextCardPresentationState,
  normalizeTextWorkspaceStyleState,
  resolveEffectiveBilingualPresentation,
  resolveTextReaderModeFromState
} from '../../domain/text/textCardPresentationStateDomain.js';
import { TEXT_CARD_EXPANSION_MODES, normalizeTextCardExpansionMode, resolveActiveTextCardId, resolveExpandedTextCardIds, toggleTextCardExpandedId } from '../../domain/text/textStructuredCardExpansionDomain.js';
import { getTextWorkspaceBadge, getTextWorkspaceLabel } from '../../domain/text/textWorkspaceTaxonomyDomain.js';
import { OVERLAY_SOURCES, announcePresentationOverlayOpen, subscribeOtherPresentationOverlayOpen } from './presentation/sharedOverlayCoordinator.js';

const blockLabel = type => type === 'conversation' ? 'Conversation' : 'Paragraph';

const prefersReducedMotion = () => (
  typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches
);

/**
 * Coordinates smooth CSS-grid intrinsic expand/collapse while unmounting collapsed
 * card bodies after the transition finishes so hidden controls never remain interactive.
 */
function useAnimatedDisclosure(open, durationMs = 260) {
  const [mounted, setMounted] = useState(Boolean(open));
  const [shown, setShown] = useState(Boolean(open));

  useEffect(() => {
    if (prefersReducedMotion()) {
      setMounted(Boolean(open));
      setShown(Boolean(open));
      return undefined;
    }
    if (open) {
      setMounted(true);
      let frameA = 0;
      let frameB = 0;
      frameA = window.requestAnimationFrame(() => {
        frameB = window.requestAnimationFrame(() => setShown(true));
      });
      return () => {
        window.cancelAnimationFrame(frameA);
        window.cancelAnimationFrame(frameB);
      };
    }
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [open, durationMs]);

  const handleTransitionEnd = useCallback(event => {
    if (!open && event.target === event.currentTarget && event.propertyName === 'grid-template-rows') {
      setMounted(false);
    }
  }, [open]);

  return { mounted, shown, handleTransitionEnd };
}

const compactVoiceLabel = value => {
  const name = String(value || '').trim();
  if (!name) return 'Default';
  const microsoft = name.match(/^Microsoft\s+(.+?)\s+Online/i);
  if (microsoft?.[1]) return microsoft[1];
  const neural = name.match(/(?:^|[-_])([A-Za-z]+)Neural$/i);
  if (neural?.[1]) return neural[1];
  return name.length > 28 ? `${name.slice(0, 27)}…` : name;
};

const ensureTextTargetVisible = (target, container, { explicit = false } = {}) => {
  if (!target) return;
  if (explicit) {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const viewport = container?.getBoundingClientRect?.();
  const rect = target.getBoundingClientRect?.();
  if (!rect) return;
  const isMobileViewport = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;
  const safeTop = (viewport?.top ?? 0) + 16;
  const safeBottom = (viewport?.bottom ?? window.innerHeight) - (isMobileViewport ? 104 : 24);
  if (rect.top >= safeTop && rect.bottom <= safeBottom) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

const coverageBadgeClass = status => {
  if (status === TEXT_AUDIO_COVERAGE_STATUS.READY) return 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300';
  if (status === TEXT_AUDIO_COVERAGE_STATUS.STALE || status === 'reconciliation-required') return 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300';
  if (status === TEXT_AUDIO_COVERAGE_STATUS.OTHER_VOICE) return 'border-violet-200 dark:border-violet-900 bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300';
  if (status === TEXT_AUDIO_COVERAGE_STATUS.DOWNLOADED) return 'border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300';
  return 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/35 text-slate-400';
};
const coverageBadgeLabel = status => ({
  [TEXT_AUDIO_COVERAGE_STATUS.READY]: 'READY',
  [TEXT_AUDIO_COVERAGE_STATUS.STALE]: 'STALE',
  [TEXT_AUDIO_COVERAGE_STATUS.OTHER_VOICE]: 'OTHER',
  [TEXT_AUDIO_COVERAGE_STATUS.DOWNLOADED]: 'HISTORY',
  'metadata-only': 'METADATA ONLY',
  'other-profile': 'OTHER PROFILE',
  'legacy-unverified': 'LEGACY UNVERIFIED',
  verifying: 'VERIFYING',
  unverified: 'UNVERIFIED',
  unassigned: 'UNASSIGNED',
  'live-primary': 'LIVE',
  corrupt: 'CORRUPT',
  'reconciliation-required': 'RECONCILIATION REQUIRED',
  [TEXT_AUDIO_COVERAGE_STATUS.MISSING]: 'MISSING'
}[status] || 'MISSING');

const StructuredPlayerCard = ({
  block,
  bookHeading,
  index,
  isPlaying,
  isPaused,
  speakingPart,
  playingContext,
  playingScope,
  playingIndex,
  isActiveCard = false,
  isExpanded = false,
  isFullRepresentation = false,
  onToggleCardExpanded,
  onEnsureCardExpanded,
  displayMode,
  playbackChannelMode,
  playbackPreferences = {},
  playbackOrder = null,
  availableLocalVoices = null,
  onCardPlaybackOrderChange,
  onPlayCard,
  onPlaySegment,
  onPlaySegmentChannel,
  onPlayContinueFromSegment,
  onStartFromSegment,
  audioRuntimeStatusMap,
  audioCoverageMap,
  runtimeFullAudio = {},
  playbackSourceStatus = null,
  onAttachAudioFile,
  onRemoveAudioVariant,
  onGenerateAudio,
  generationBusy = false,
  controlsBusy = false,
  speakerVoiceMap,
  defaultTextVoiceName,
  defaultMeaningVoiceName,
  documentTree,
  englishVoices = [],
  indonesianVoices = [],
  generationPreferences = {},
  edgeGenerationVoices = [],
  onCardVoiceChange,
  onSegmentVoiceChange,
  onApplyCardPlayerChanges,
  onCardDownloadVoiceChange,
  onCardDownloadModeChange,
  onSegmentDownloadVoiceChange,
  onSegmentDownloadModeChange,
  onPreviewTts,
  onGenerateCardAudio,
  onGenerateSpeakerAudio,
  onCancelGeneration,
  onExportSegmentAudio,
  onExportCardZip,
  onExportFullCardAudio,
  playbackBusy = false,
  resetDisabled = false,
  onResetCardAudioPreferences = null,
  onResetSegmentAudioPreferences = null,
  bookQaAudioDisabled = false,
  bookCoverageLabel = 'Split recordings',
  bookInteraction = null,
  onOpenBookQaCardAudio = null,
  focusTarget = null,
  onFocusConsumed,
  userNavigationRef = null,
  useSharedCardReader = false,
  sharedCard = null,
  sharedWorkspace = null,
  sharedPresentationState = null,
  sharedReaderMode = null,
  sharedBilingualLayout = 'interlinear',
  sharedWorkspaceStyle = DEFAULT_TEXT_WORKSPACE_STYLE_STATE,
  sharedPlaybackCursor = null,
  sharedCardSelectionState = null,
  sharedContextualState = null,
  onSelectSharedCardUnit = null,
  onSelectSharedCardSegment = null,
  onFollowSharedCardAudible = null,
  onSelectSharedContextualSegment = null,
  onFollowSharedContextualAudible = null,
  onDismissSharedContextualTarget = null,
  onSharedManualNavigate = null,
  sentenceDetailsOpen = null,
  onToggleSentenceDetails = null
}) => {
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [segmentToolsId, setSegmentToolsId] = useState(null);
  const [localSentenceDetailsOpen, setLocalSentenceDetailsOpen] = useState(false);
  const paragraphSentenceDetailsOpen = sentenceDetailsOpen !== null ? Boolean(sentenceDetailsOpen) : localSentenceDetailsOpen;
  const toggleParagraphSentenceDetails = useCallback(() => {
    if (onToggleSentenceDetails) onToggleSentenceDetails();
    else setLocalSentenceDetailsOpen(value => !value);
  }, [onToggleSentenceDetails]);
  const cardRef = useRef(null);
  const segments = block.segments || [];
  const isParagraphCard = block.blockType === 'paragraph';
  const paragraphRole = resolveTextParagraphCardRole(block);
  const paragraphRoleLabel = isParagraphCard ? getTextParagraphCardRoleLabel(paragraphRole) : null;
  const isFocusCard = focusTarget?.documentId === documentTree?.id && focusTarget?.blockId === block.id;
  const expanded = isExpanded || isFocusCard;
  const bodyDisclosure = useAnimatedDisclosure(expanded);
  const previewDisclosure = useAnimatedDisclosure(!expanded, 220);


  useEffect(() => {
    // When the Shared Card Reader is active, automatic page scrolling and search
    // reveal are owned by ONE Workspace-level useCardPresentationFollow hook in
    // TextStructuredPlayer so open Cards never compete for viewport control.
    if (useSharedCardReader) return undefined;
    if (!cardRef.current) return undefined;
    if (isFocusCard) {
      onEnsureCardExpanded?.(block.id);
      const frame = window.requestAnimationFrame(() => {
        const target = focusTarget?.segmentId
          ? cardRef.current?.querySelector(`[data-text-player-segment="${focusTarget.segmentId}"]`)
          : cardRef.current;
        ensureTextTargetVisible(target || cardRef.current, cardRef.current?.closest('[data-text-structured-player]'), { explicit: true });
      });
      const timer = window.setTimeout(() => onFocusConsumed?.(focusTarget?.nonce), 1400);
      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }
    if (!isActiveCard || bookInteraction?.follow === false || paragraphSentenceDetailsOpen || sharedPlaybackCursor?.waitingForAudio) return undefined;
    if (userNavigationRef?.current && Date.now() - userNavigationRef.current < 1800) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const target = cardRef.current?.querySelector('[data-text-player-segment-active="true"]') || cardRef.current;
      ensureTextTargetVisible(target, cardRef.current?.closest('[data-text-structured-player]'));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [useSharedCardReader, isActiveCard, playingIndex, isFocusCard, isParagraphCard, focusTarget?.segmentId, focusTarget?.nonce, onFocusConsumed, onEnsureCardExpanded, block.id, userNavigationRef, bookInteraction?.follow, sharedPlaybackCursor?.waitingForAudio]);

  const manualSegmentChannelMode = resolveTextStructuredManualPlaybackProfile(playbackPreferences, 'segment').playbackChannelMode;
  const manualCardChannelMode = resolveTextStructuredManualPlaybackProfile(playbackPreferences, 'card').playbackChannelMode;
  const firstSegment = segments[0] || null;
  const collapsedDisplay = resolveStructuredTextDisplayState({ displayMode, isActive: false });
  const cardHasPlayableSegment = segments.some(segment => hasStructuredTextPlayableChannel(segment, manualCardChannelMode));
  const paragraphPlayableSegmentIds = new Set(segments.filter(segment => hasStructuredTextPlayableChannel(segment, bookInteraction ? 'text-meaning' : manualSegmentChannelMode)).map(segment => segment.id));
  const paragraphPreview = segments.map(segment => collapsedDisplay.showText ? segment.text : segment.meaning).map(value => String(value || '').trim()).filter(Boolean).join(' ');
  const preview = isParagraphCard
    ? (paragraphPreview || (collapsedDisplay.showText ? 'No Text yet.' : 'No Meaning yet.'))
    : (collapsedDisplay.showText ? (firstSegment?.text || 'No segment yet.') : (firstSegment?.meaning || 'No meaning yet.'));
  const cardCoverage = useMemo(() => summarizeTextStructuredAudioCoverage({
    documentTree,
    coverageMap: audioCoverageMap,
    blockId: block.id
  }), [documentTree, audioCoverageMap, block.id]);

  const activeSegmentIndex = useMemo(
    () => (isActiveCard && playingIndex ? segments.findIndex(item => item.id === playingIndex) : -1),
    [isActiveCard, playingIndex, segments]
  );
  const isCardSpeaking = Boolean(isActiveCard && playingContext === TEXT_STRUCTURED_PLAYBACK_CONTEXT && (isPlaying || isPaused));
  const activeChannelBadgeLabel = speakingPart === 'meaning' ? 'ID' : speakingPart === 'text' ? 'EN' : null;
  const sharedCursorHasSession = typeof sharedPlaybackCursor?.sessionId === 'number' && Number.isFinite(sharedPlaybackCursor.sessionId)
    || typeof sharedPlaybackCursor?.sessionId === 'string' && Boolean(sharedPlaybackCursor.sessionId.trim());
  const sharedCursorSegment = sharedPlaybackCursor?.precision === 'segment'
    ? sharedCard?.units?.flatMap(unit => unit.segments || []).find(segment => segment.id === sharedPlaybackCursor.segmentId)
    : null;
  // Only consume the host's scoped cursor. The legacy highlight index cannot
  // prove session freshness and must not become a synthetic audible position.
  const effectiveSharedCursor = sharedCursorHasSession
    && sharedPlaybackCursor.workspaceId === documentTree?.id
    && sharedPlaybackCursor.workspaceUid === (documentTree?.uid ?? null)
    && ['playing', 'paused'].includes(sharedPlaybackCursor.state)
    && sharedPlaybackCursor.cardId === block.id
    && (sharedPlaybackCursor.precision === 'card' && sharedPlaybackCursor.segmentId === null && sharedPlaybackCursor.unitId === null
      || sharedPlaybackCursor.precision === 'unit' && sharedPlaybackCursor.segmentId === null
        && sharedCard?.units?.some(unit => unit.id === sharedPlaybackCursor.unitId)
      || sharedCursorSegment && sharedPlaybackCursor.unitId === (sharedCursorSegment.unitId ?? null))
    ? sharedPlaybackCursor : null;
  const useEmbeddedSharedParagraph = Boolean(useSharedCardReader && sharedCard);
  const sharedCardViewState = useMemo(() => (
    sharedPresentationState
      ? normalizeTextCardPresentationState(sharedPresentationState)
      : normalizeTextCardPresentationState({
          bilingualLayout: sharedBilingualLayout || DEFAULT_TEXT_CARD_PRESENTATION_STATE.bilingualLayout
        })
  ), [sharedPresentationState, sharedBilingualLayout]);
  const isTitleCardRole = isParagraphCard && paragraphRole === TEXT_PARAGRAPH_CARD_ROLES.TITLE;
  const cardHasText = segments.some(item => Boolean(String(item?.text || '').trim()));
  const cardHasMeaning = segments.some(item => Boolean(String(item?.meaning || '').trim()));
  const stopsCard = cardChannel => matchesStructuredPlaybackControl(effectiveSharedCursor, {
    scope: 'card',
    blockId: block.id,
    cardChannel
  });
  const sharedCursorAuthored = useMemo(
    () => (useEmbeddedSharedParagraph ? resolveCursorAuthoredPosition({ card: sharedCard, cursor: effectiveSharedCursor }) : null),
    [useEmbeddedSharedParagraph, sharedCard, effectiveSharedCursor]
  );
  const cardPlaybackState = effectiveSharedCursor?.state || (isPaused ? 'paused' : 'playing');
  const cardPlaybackChannel = effectiveSharedCursor?.channel || speakingPart;
  const cardPlaybackTone = resolvePlaybackSemanticTone({ state: cardPlaybackState, channel: cardPlaybackChannel });
  const cardActiveVisible = Boolean(useEmbeddedSharedParagraph ? effectiveSharedCursor : isActiveCard);

  return (<>
    <article
      ref={cardRef}
      className={`${SHARED_SPACING_TOKENS.mobileScrollMargin} rounded-2xl border shadow-xs overflow-hidden transition-colors duration-150 motion-reduce:transition-none ${cardActiveVisible ? cardPlaybackTone.cardActive : isFocusCard ? 'border-amber-400 dark:border-amber-600/80 ring-2 ring-amber-400/20' : 'border-slate-200/85 dark:border-slate-800'} bg-white dark:bg-slate-900/95`}
      data-book-surface={bookInteraction && sharedReaderMode !== 'full' ? sharedReaderMode : undefined}
      data-text-player-card={block.id}
      data-text-search-focus-card={isFocusCard ? 'true' : undefined}
      data-shared-card-id={useEmbeddedSharedParagraph ? block.id : undefined}
      data-shared-card-embedded={useEmbeddedSharedParagraph ? 'true' : undefined}
      data-shared-card-role={useEmbeddedSharedParagraph ? (isTitleCardRole ? 'title' : block.blockType === 'conversation' ? 'scene' : 'paragraph') : undefined}
      data-shared-card-level={useEmbeddedSharedParagraph ? sharedCardViewState.level : undefined}
      data-shared-card-part-layout={useEmbeddedSharedParagraph ? sharedCardViewState.partLayout : undefined}
      data-shared-card-layout={useEmbeddedSharedParagraph ? sharedCardViewState.bilingualLayout : undefined}
      data-shared-card-precision={useEmbeddedSharedParagraph ? (effectiveSharedCursor ? effectiveSharedCursor.precision : 'none') : undefined}
      data-shared-card-expanded={useEmbeddedSharedParagraph ? (expanded ? 'true' : 'false') : undefined}
    >
      <div className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 px-3.5 py-3 sm:px-6 sm:py-3.5 transition-colors ${bodyDisclosure.mounted ? 'border-b ' : ''}${cardActiveVisible ? `${cardPlaybackTone.headerTint} border-slate-200/70 dark:border-slate-800` : bookInteraction && sharedReaderMode !== 'full' ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700' : 'border-slate-100 dark:border-slate-800/85'}`}>
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onToggleCardExpanded?.(block.id)}
            aria-expanded={expanded}
            className={`w-8 h-8 -ml-1 shrink-0 rounded-lg text-slate-400 dark:text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors duration-150 flex items-center justify-center ${SHARED_CONTROL_TOKENS.focusRing}`}
            aria-label={expanded ? 'Collapse card' : 'Expand card'}
            title={expanded ? 'Collapse card' : 'Expand card'}
          >
            <ChevronRight className={`w-4 h-4 transition-transform duration-200 ease-out motion-reduce:transition-none ${expanded ? 'rotate-90 text-indigo-600 dark:text-indigo-400' : ''}`}/>
          </button>
          <div className="min-w-0 flex-1 space-y-0.5 text-left">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0 text-[11px]">
              <span className="tabular-nums font-semibold text-slate-400 dark:text-slate-500 shrink-0">{String(index + 1).padStart(2, '0')}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className={`font-bold uppercase tracking-wider text-[10px] shrink-0 ${block.blockType === 'conversation' ? SHARED_SEMANTIC_COLORS.conversation.text : paragraphRole === TEXT_PARAGRAPH_CARD_ROLES.TITLE ? 'text-indigo-700 dark:text-indigo-300' : SHARED_SEMANTIC_COLORS.paragraph.text}`}>
                {block.blockType === 'conversation' ? 'Conversation' : paragraphRoleLabel}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="font-medium text-slate-400 dark:text-slate-500 tabular-nums shrink-0">{segments.length} {isParagraphCard ? 'sentence' : 'segment'}{segments.length === 1 ? '' : 's'}</span>
              {!useEmbeddedSharedParagraph && isActiveCard && !isCardSpeaking && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 shrink-0">Active</span>
              )}
              {useEmbeddedSharedParagraph && sharedCursorAuthored?.isSpeakingCard ? (
                <>
                  <span
                    data-shared-card-status-pill="true"
                    className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 shadow-xs ${
                      cardPlaybackState === 'paused' ? cardPlaybackTone.badge : cardPlaybackTone.solid
                    }`}
                  >
                    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${cardPlaybackState === 'paused' ? cardPlaybackTone.dot : 'bg-white'}`} />
                    {cardPlaybackState === 'paused' ? 'Paused ' : 'Playing '}{cardPlaybackChannel === 'meaning' ? 'ID' : cardPlaybackChannel === 'text' ? 'EN' : 'Audio'}
                    {sharedCursorAuthored.authoredLabel ? ` · ${sharedCursorAuthored.authoredLabel}` : ''}
                  </span>
                  {sharedCursorAuthored.variationLabel && (
                    <span
                      data-shared-playback-variation={sharedCursorAuthored.variationKind}
                      className="inline-flex items-center rounded-full border border-amber-300/80 dark:border-amber-700/70 bg-amber-50/90 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200 shrink-0"
                    >
                      {sharedCursorAuthored.variationLabel}
                    </span>
                  )}
                </>
              ) : (!useEmbeddedSharedParagraph && isCardSpeaking && (
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 shadow-xs ${
                  isPaused ? cardPlaybackTone.badge : cardPlaybackTone.solid
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${isPaused ? cardPlaybackTone.dot : 'bg-white'}`} />
                  {isPaused
                    ? `Paused${activeChannelBadgeLabel ? ` · ${activeChannelBadgeLabel}` : ''}`
                    : `Playing ${activeChannelBadgeLabel || 'Audio'} · ${isFullRepresentation ? 'Full' : activeSegmentIndex >= 0 ? `S${activeSegmentIndex + 1}` : 'Split'}`}
                </span>
              ))}
            </div>
            <h3 data-book-card-heading={bookHeading?.visible && bookHeading.en ? block.id : undefined} className="text-[15px] sm:text-lg font-semibold tracking-[-0.01em] text-slate-900 dark:text-slate-100 leading-snug break-words">
              {bookHeading ? (bookHeading.visible && bookHeading.en) || bookHeading.fallback
                : block.title || (isParagraphCard && paragraphRole === TEXT_PARAGRAPH_CARD_ROLES.TITLE ? 'Title Card' : `${blockLabel(block.blockType)} Card`)}
            </h3>
            {bookHeading?.visible && bookHeading.id && <p lang="id" data-book-card-heading-id={block.id} className="text-xs text-slate-500 dark:text-slate-400">{bookHeading.id}</p>}
            <div className="pt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-400 dark:text-slate-500" data-text-card-compact-readiness="true">
              {bookQaAudioDisabled ? <BookSplitCoverageIndicator coverage={cardCoverage} label={bookCoverageLabel} /> : <>
                <span className="font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">Ready {cardCoverage.covered}/{cardCoverage.total}</span>
                {cardCoverage.needDownload ? (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-medium text-amber-700 dark:text-amber-300 tabular-nums">Missing {cardCoverage.needDownload}</span>
                  </>
                ) : null}
              </>}
              {!bookQaAudioDisabled && cardCoverage.stale > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-medium text-rose-700 dark:text-rose-300 tabular-nums">Stale {cardCoverage.stale}</span>
                </>
              )}
            </div>
            {previewDisclosure.mounted && (
              <div
                className="prolingo-collapse-grid"
                data-open={previewDisclosure.shown ? 'true' : 'false'}
                aria-hidden={expanded || undefined}
                onTransitionEnd={previewDisclosure.handleTransitionEnd}
              >
                <div className="prolingo-collapse-inner">
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{preview}</p>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 pl-10 sm:pl-0" data-text-card-quick-actions="true">
          {bookInteraction && !useEmbeddedSharedParagraph && (cardHasText || cardHasMeaning) && (
            <BookPlaybackButton action="continue" tag="Card" hint="Play from this Card" disabled={generationBusy}
              aria-label="From Here, this Card" onClick={() => bookInteraction.unitFrom({
                blockId: block.id, workspaceId: documentTree.id, workspaceUid: documentTree.uid
              })} />
          )}
          {useEmbeddedSharedParagraph && (
            <>
              <BookPlaybackButton compact={Boolean(bookInteraction)} channel="text"
                type="button"
                disabled={generationBusy || !cardHasText}
                onClick={() => onPlayCard?.(block.id, { playbackChannelMode: 'text-only' })}
                data-shared-card-play-channel="text"
                data-reader-playback-action={stopsCard('text-only') ? 'stop' : 'play'}
                title={stopsCard('text-only') ? 'Stop EN' : `Play EN — Play English only (entire ${block.blockType === 'conversation' ? 'scene' : 'card'}, one-time override)`}
                aria-label={stopsCard('text-only') ? 'Stop EN' : 'EN — Play English only'}
                className={`min-h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
                  stopsCard('text-only')
                    ? `${SHARED_SEMANTIC_COLORS.en.solid} border-blue-600`
                    : `${SHARED_SEMANTIC_COLORS.en.border} ${SHARED_SEMANTIC_COLORS.en.bgSoft} ${SHARED_SEMANTIC_COLORS.en.text} hover:bg-blue-100/90 dark:hover:bg-blue-900/60`
                }`}
              >
                {stopsCard('text-only') ? <Square aria-hidden="true" className="w-2.5 h-2.5 fill-current" /> : <Play aria-hidden="true" className="w-2.5 h-2.5 fill-current" />}
                <span>{stopsCard('text-only') ? 'Stop EN' : 'EN'}</span>
              </BookPlaybackButton>
              <BookPlaybackButton compact={Boolean(bookInteraction)} channel="meaning"
                type="button"
                disabled={generationBusy || !cardHasMeaning}
                onClick={() => onPlayCard?.(block.id, { playbackChannelMode: 'meaning-only' })}
                data-shared-card-play-channel="meaning"
                data-reader-playback-action={stopsCard('meaning-only') ? 'stop' : 'play'}
                title={stopsCard('meaning-only') ? 'Stop ID' : `Play ID — Play Indonesian only (entire ${block.blockType === 'conversation' ? 'scene' : 'card'}, one-time override)`}
                aria-label={stopsCard('meaning-only') ? 'Stop ID' : 'ID — Play Indonesian only'}
                className={`min-h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
                  stopsCard('meaning-only')
                    ? `${SHARED_SEMANTIC_COLORS.id.solid} border-violet-600`
                    : `${SHARED_SEMANTIC_COLORS.id.border} ${SHARED_SEMANTIC_COLORS.id.bgSoft} ${SHARED_SEMANTIC_COLORS.id.text} hover:bg-violet-100/90 dark:hover:bg-violet-900/60`
                }`}
              >
                {stopsCard('meaning-only') ? <Square aria-hidden="true" className="w-2.5 h-2.5 fill-current" /> : <Play aria-hidden="true" className="w-2.5 h-2.5 fill-current" />}
                <span>{stopsCard('meaning-only') ? 'Stop ID' : 'ID'}</span>
              </BookPlaybackButton>
            </>
          )}
          <button
            type="button"
            disabled={playbackBusy || (bookQaAudioDisabled && !onOpenBookQaCardAudio)}
            onClick={() => {
              if (onOpenBookQaCardAudio) {
                onOpenBookQaCardAudio(block.id);
                return;
              }
              announcePresentationOverlayOpen(OVERLAY_SOURCES.CARD_AUDIO);
              setAudioPanelOpen(true);
            }}
            className={`min-h-11 min-w-11 sm:min-h-8 sm:h-8 sm:min-w-0 sm:px-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:border-violet-300 dark:hover:border-violet-700 hover:text-violet-700 dark:hover:text-violet-300 text-[11px] font-semibold disabled:opacity-35 transition-colors inline-flex items-center justify-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
            title={bookQaAudioDisabled && !onOpenBookQaCardAudio ? 'Audio authoring is unavailable' : 'Card audio & voice overrides'}
            aria-label="Open card audio controls"
          >
            <SlidersHorizontal className="w-3.5 h-3.5"/>
            <span className="sr-only sm:not-sr-only">Audio</span>
          </button>
          <BookPlaybackButton compact={Boolean(bookInteraction)}
            type="button"
            disabled={!cardHasPlayableSegment || generationBusy}
            onClick={() => onPlayCard?.(block.id)}
            data-reader-playback-action={stopsCard() ? 'stop' : 'play'}
            className={`min-h-8 min-w-8 px-2.5 shrink-0 rounded-full border transition-colors active:scale-95 inline-flex items-center justify-center gap-1 shadow-xs disabled:opacity-35 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing} ${stopsCard() ? `${cardPlaybackTone.solid} border-transparent` : 'border-indigo-200 bg-indigo-600 text-white hover:bg-indigo-700 dark:border-indigo-500 dark:bg-indigo-600 dark:hover:bg-indigo-500'}`}
            title={stopsCard() ? 'Stop Card playback' : 'Play entire card with Manual Card settings'}
            aria-label={stopsCard() ? 'Stop this card' : 'Play this card'}
            data-text-card-play-compact="true"
          >
            {stopsCard() ? <Square className="w-2.5 h-2.5 fill-current"/> : <Play className="w-3 h-3 fill-current"/>}
            <span className="sr-only sm:not-sr-only">{stopsCard() ? 'Stop' : 'Play'}</span>
          </BookPlaybackButton>
        </div>
      </div>

      {bodyDisclosure.mounted && (
        <div
          className="prolingo-collapse-grid"
          data-open={bodyDisclosure.shown ? 'true' : 'false'}
          inert={!expanded ? '' : undefined}
          aria-hidden={!expanded || undefined}
          onTransitionEnd={bodyDisclosure.handleTransitionEnd}
        >
          <div className="prolingo-collapse-inner">
            <div className="px-3.5 py-3.5 sm:px-6 sm:py-5 space-y-3">
        {!useEmbeddedSharedParagraph && segments.length === 0 && <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center text-xs text-slate-400">No segments in this card.</div>}
        {useEmbeddedSharedParagraph && (
          <>
            <SharedCardReadingSurface
              variant="embedded"
              embeddedHeaderUnified
              card={sharedCard}
              index={index}
              workspace={sharedWorkspace}
              presentationState={sharedPresentationState}
              readerMode={sharedReaderMode}
              bilingualLayout={sharedBilingualLayout}
              workspaceStyle={sharedWorkspaceStyle}
              playbackCursor={effectiveSharedCursor}
              focusTarget={focusTarget}
              focusSegmentId={isFocusCard ? focusTarget?.segmentId : null}
              isFocusCard={isFocusCard}
              contextualState={sharedContextualState}
              playableSegmentIds={paragraphPlayableSegmentIds}
              audioCoverageMap={audioCoverageMap}
              cardPlayable={cardHasPlayableSegment}
              disabled={generationBusy}
              onPlayCard={onPlayCard}
              onPlaySegment={onPlaySegment}
              onPlaySegmentChannel={onPlaySegmentChannel}
              onPlayContinueFromSegment={onPlayContinueFromSegment}
              onManualNavigate={onSharedManualNavigate}
              cardSelectionState={sharedCardSelectionState}
              onSelectCardUnit={onSelectSharedCardUnit}
              onSelectCardSegment={onSelectSharedCardSegment}
              onFollowCardAudible={onFollowSharedCardAudible}
              onSelectContextualSegment={onSelectSharedContextualSegment}
              onFollowContextualAudible={onFollowSharedContextualAudible}
              onDismissContextualTarget={onDismissSharedContextualTarget}
            />
            {segments.length > 0 && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <button type="button" data-sentence-list-toggle="true" onClick={toggleParagraphSentenceDetails} className={`shrink-0 min-h-8 px-2.5 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${paragraphSentenceDetailsOpen ? 'border-indigo-300 bg-indigo-50/80 dark:border-indigo-700 dark:bg-indigo-950/45 text-indigo-700 dark:text-indigo-200' : 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'}`} aria-expanded={paragraphSentenceDetailsOpen}>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${paragraphSentenceDetailsOpen ? 'rotate-180' : ''}`} />
                  {paragraphSentenceDetailsOpen ? 'Hide Sentence List' : `Sentence List (${segments.length})`}
                </button>
              </div>
            )}
          </>
        )}
        {!useEmbeddedSharedParagraph && isParagraphCard && segments.length > 0 && <>
          <TextParagraphUnifiedReading
            segments={segments}
            splitMode={!isFullRepresentation}
            displayMode={displayMode}
            activeSegmentId={isActiveCard && !isFullRepresentation ? playingIndex : null}
            isPlaybackActive={isActiveCard}
            fullCardActive={isActiveCard && isFullRepresentation}
            speakingPart={speakingPart}
            focusSegmentId={isFocusCard ? focusTarget?.segmentId : null}
            audioCoverageMap={audioCoverageMap}
            playableSegmentIds={paragraphPlayableSegmentIds}
            disabled={generationBusy}
            onPlaySegment={onPlaySegment}
            onPlayChannel={channel => onPlayCard?.(block.id, { playbackChannelMode: channel === 'meaning' ? TEXT_STRUCTURED_PLAYBACK_CHANNEL_MODES.MEANING_ONLY : TEXT_STRUCTURED_PLAYBACK_CHANNEL_MODES.TEXT_ONLY })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {bookInteraction ? 'Use Reader interaction settings to choose how text activates. EN and ID buttons play the Card channel.'
                : !isFullRepresentation ? 'Split mode: tap any sentence above to play it, or use TEXT / MEANING buttons for full-card channel playback.' : 'Full mode: plays uninterrupted card audio. Switch to Split in bottom bar to tap individual sentences.'}
            </p>
            <button type="button" data-sentence-list-toggle="true" onClick={toggleParagraphSentenceDetails} className={`shrink-0 min-h-8 px-2.5 py-1 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${paragraphSentenceDetailsOpen ? 'border-violet-400 bg-violet-50 dark:border-violet-700 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300' : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300 hover:border-slate-300'}`} aria-expanded={paragraphSentenceDetailsOpen}>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${paragraphSentenceDetailsOpen ? 'rotate-180' : ''}`} />
              {paragraphSentenceDetailsOpen ? 'Hide Sentence List' : `Sentence List (${segments.length})`}
            </button>
          </div>
        </>}
        {((useEmbeddedSharedParagraph || isParagraphCard) ? paragraphSentenceDetailsOpen : true) && segments.map((segment, segmentIndex) => {
          const active = playingContext === TEXT_STRUCTURED_PLAYBACK_CONTEXT && segment.id === playingIndex && (isPlaying || isPaused);
          const display = resolveStructuredTextDisplayState({ displayMode, isActive: active });
          const textSpeaking = active && speakingPart === 'text';
          const meaningSpeaking = active && speakingPart === 'meaning';
          const segmentPlayable = hasStructuredTextPlayableChannel(segment, manualSegmentChannelMode);
          const manualOnlyActive = active && playingScope === TEXT_STRUCTURED_PLAYBACK_SCOPES.SEGMENT;
          const textCoverage = segment.text ? (audioCoverageMap?.[buildTextStructuredRuntimeAudioKey(segment.id, 'text')] || { status: TEXT_AUDIO_COVERAGE_STATUS.MISSING }) : null;
          const meaningCoverage = segment.meaning ? (audioCoverageMap?.[buildTextStructuredRuntimeAudioKey(segment.id, 'meaning')] || { status: TEXT_AUDIO_COVERAGE_STATUS.MISSING }) : null;
          const speakerVoiceName = block.blockType === 'conversation' && segment.speaker
            ? resolveTextStructuredConversationSyncedVoiceProfile({
                documentTree,
                block,
                segment,
                channel: 'text',
                defaultVoiceName: defaultTextVoiceName,
              }).voiceName
            : null;
          return (
            <div key={segment.id} className={`rounded-xl border p-3 transition-all duration-200 ease-out ${active ? (meaningSpeaking ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-600 dark:bg-emerald-950/25 shadow-sm ring-1 ring-emerald-500/20' : 'border-indigo-400 bg-indigo-50/60 dark:border-indigo-600 dark:bg-indigo-950/25 shadow-sm ring-1 ring-indigo-500/20') : (isFocusCard && focusTarget?.segmentId === segment.id) ? 'border-amber-400 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/20 ring-1 ring-amber-200 dark:ring-amber-900' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/30'}`} data-text-player-segment={segment.id} data-text-player-segment-active={active ? 'true' : undefined} data-text-search-focus-segment={isFocusCard && focusTarget?.segmentId === segment.id ? 'true' : undefined}>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <button
                      type="button"
                      disabled={!segmentPlayable || generationBusy}
                      onClick={() => onPlaySegment?.(segment.id)}
                      className={`h-8 w-8 shrink-0 rounded-full inline-flex items-center justify-center transition-all shadow-sm disabled:opacity-35 ${
                        manualOnlyActive
                          ? 'bg-red-600 text-white ring-2 ring-red-300 dark:ring-red-800'
                          : active
                            ? 'bg-indigo-600 text-white ring-2 ring-indigo-300 dark:ring-indigo-800'
                            : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-600 hover:text-white'
                      }`}
                      title={manualOnlyActive ? 'Stop this sentence playback' : 'Play only this sentence (Manual Play settings)'}
                      aria-label={manualOnlyActive ? `Stop sentence ${segmentIndex + 1}` : `Play sentence ${segmentIndex + 1} only`}
                    >
                      {manualOnlyActive ? <Square className="w-3 h-3 fill-current"/> : <Play className="w-3.5 h-3.5 fill-current ml-0.5"/>}
                    </button>
                    <span className="text-[10px] font-black text-slate-500 dark:text-slate-400 px-1">
                      {isParagraphCard ? `S${segmentIndex + 1}` : `#${segmentIndex + 1}`}
                    </span>
                    {block.blockType === 'conversation' && segment.speaker && (
                      <div className="flex items-center gap-1.5 flex-wrap" data-text-speaker-voice={segment.speaker}>
                        <span className="text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-md bg-sky-100 dark:bg-sky-900/40 text-sky-700 dark:text-sky-300">{segment.speaker}</span>
                        {speakerVoiceName && <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{compactVoiceLabel(speakerVoiceName)}</span>}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1" data-text-segment-audio-availability={segment.id}>
                      {textCoverage && <span className={`rounded-md border px-1.5 py-0.5 text-[8px] font-black ${coverageBadgeClass(textCoverage.status)}`} title={textCoverage.requiredVoiceId || textCoverage.voiceId || ''}>EN • {coverageBadgeLabel(textCoverage.status)}</span>}
                      {meaningCoverage && <span className={`rounded-md border px-1.5 py-0.5 text-[8px] font-black ${coverageBadgeClass(meaningCoverage.status)}`} title={meaningCoverage.requiredVoiceId || meaningCoverage.voiceId || ''}>ID • {coverageBadgeLabel(meaningCoverage.status)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <BookPlaybackButton compact={Boolean(bookInteraction)} action="continue" disabled={generationBusy} onClick={() => onStartFromSegment?.(segment.id)} className="min-h-8 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 text-[10px] font-bold inline-flex items-center gap-1 transition-colors" title="Start playback from this sentence and continue through workspace">
                      <SkipForward className="w-3 h-3"/><span>From here</span>
                    </BookPlaybackButton>
                    <button type="button" disabled={bookQaAudioDisabled} onClick={() => setSegmentToolsId(current => current === segment.id ? null : segment.id)} className={`min-h-8 px-2.5 py-1 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${segmentToolsId === segment.id ? 'border-violet-400 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300' : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:border-slate-300'}`} aria-expanded={segmentToolsId === segment.id} title={bookQaAudioDisabled ? 'Audio authoring is unavailable in A1a' : 'Sentence audio tools & single MP3 export'}>
                      <Volume2 className="w-3 h-3"/><span>Audio</span>
                    </button>
                  </div>
                </div>

                {display.showText && <div className={`rounded-lg transition ${textSpeaking ? 'bg-indigo-100/80 dark:bg-indigo-900/35 px-3 py-2 ring-1 ring-indigo-300 dark:ring-indigo-700' : 'px-1 py-0.5'}`} data-text-channel="text">
                  {textSpeaking && !bookInteraction && <p className="text-[9px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-0.5">Playing EN (Text)</p>}
                  <p className="text-sm sm:text-[15px] leading-relaxed font-semibold text-slate-800 dark:text-slate-100">{bookInteraction && segment.text ? <TextSegmentInteraction segmentId={segment.id} channel="text" interactive disabled={generationBusy}
                    accessibleLabel="Activate EN sentence">{segment.text}</TextSegmentInteraction> : segment.text || <span className="italic text-slate-400">No Text</span>}</p>
                </div>}

                {display.showMeaning && <div className={`rounded-lg px-3 py-2 transition ${meaningSpeaking ? 'bg-emerald-100/80 dark:bg-emerald-900/35 ring-1 ring-emerald-300 dark:ring-emerald-700' : 'bg-slate-50 dark:bg-slate-800/70'}`} data-text-channel="meaning">
                  <p className={`text-[9px] font-black uppercase tracking-wider mb-0.5 ${meaningSpeaking ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-400'}`}>{meaningSpeaking && !bookInteraction ? 'Playing ID (Meaning)' : 'Meaning (ID)'}</p>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">{bookInteraction && segment.meaning ? <TextSegmentInteraction segmentId={segment.id} channel="meaning" interactive disabled={generationBusy}
                    accessibleLabel="Activate ID sentence">{segment.meaning}</TextSegmentInteraction> : segment.meaning || <span className="italic text-slate-400">No Meaning</span>}</p>
                </div>}

                {segmentToolsId === segment.id && <div className="mt-2 grid gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/70 p-2.5 animate-in fade-in duration-150 md:grid-cols-2" data-text-audio-runtime-controls={segment.id}>
                  {['text', 'meaning'].map(channel => {
                    const key = buildTextStructuredRuntimeAudioKey(segment.id, channel);
                    const status = audioRuntimeStatusMap?.[key] || { available: false };
                    const coverage = audioCoverageMap?.[key] || { status: 'missing' };
                    const label = channel === 'meaning' ? 'ID (Meaning)' : 'EN (Text)';
                    const hasContent = channel === 'meaning' ? Boolean(segment.meaning) : Boolean(segment.text);
                    const ready = coverage.status === 'ready';
                    const removable = Boolean(status.variantId) && (coverage.sourceType === 'staging' || status.source === 'file');
                    return <div key={channel} className={`rounded-lg border p-2.5 ${ready ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25' : 'border-amber-200 dark:border-amber-900 bg-white dark:bg-slate-800'}`}>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-slate-700 dark:text-slate-200">{label}</span>
                        <span className={`ml-auto rounded px-1.5 py-0.5 text-[8px] font-black uppercase ${ready ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'}`}>{coverage.status || 'missing'}</span>
                      </div>
                      <p className="mt-1 truncate text-[9px] text-slate-500 dark:text-slate-400" title={coverage.requiredVoiceId || status.downloadVoiceId || ''}>Voice: {coverage.requiredVoiceId || status.downloadVoiceId || 'Default Edge voice'}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button type="button" disabled={generationBusy || !hasContent} onClick={() => onGenerateAudio?.(segment.id, channel)} className="min-h-8 px-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[9px] font-black disabled:opacity-35 transition-colors"><Wand2 className="w-3 h-3 inline mr-1"/>{ready ? 'Regenerate' : 'Generate'}</button>
                        <button type="button" disabled={!ready} onClick={() => onExportSegmentAudio?.(segment.id, channel)} className="min-h-8 px-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 text-[9px] font-black disabled:opacity-35"><FileDown className="w-3 h-3 inline mr-1"/>Export MP3</button>
                        <label className="min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 inline-flex items-center cursor-pointer text-[9px] font-black text-slate-600 dark:text-slate-300 hover:border-indigo-300"><Upload className="w-3 h-3 mr-1"/>Attach File<input type="file" accept="audio/*,.mp3,.wav,.ogg,.webm" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) onAttachAudioFile?.(segment.id, channel, file); event.target.value = ''; }}/></label>
                        {removable && <button type="button" onClick={() => onRemoveAudioVariant?.(status.variantId || coverage.variantId)} className="min-h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 text-[9px] font-black" title="Release staged physical RF (all shared logical slots update together) or remove a manual local variant"><X className="w-3 h-3 inline mr-1"/>Release</button>}
                      </div>
                    </div>;
                  })}
                  {generationBusy && <button type="button" onClick={() => onCancelGeneration?.()} className="md:col-span-2 min-h-9 rounded-lg border border-red-200 dark:border-red-900 text-red-600 text-[9px] font-black"><Square className="w-3 h-3 inline mr-1 fill-current"/>STOP generation</button>}
                </div>}
              </div>
            </div>
          );
        })}
            </div>
          </div>
        </div>
      )}
    </article>
    {!bookQaAudioDisabled && audioPanelOpen && typeof document !== 'undefined' && createPortal(<TextStructuredCardAudioPanel
      documentTree={documentTree}
      block={block}
      englishVoices={englishVoices}
      indonesianVoices={indonesianVoices}
      defaultTextVoiceName={defaultTextVoiceName}
      defaultMeaningVoiceName={defaultMeaningVoiceName}
      generationPreferences={generationPreferences}
      edgeGenerationVoices={edgeGenerationVoices}
      playbackOrder={playbackOrder}
      availableLocalVoices={availableLocalVoices}
      cardCoverage={cardCoverage}
      audioCoverageMap={audioCoverageMap}
      runtimeFullAudio={runtimeFullAudio}
      playbackSourceStatus={playbackSourceStatus}
      generationRunning={generationBusy}
      disabled={playbackBusy || generationBusy}
      onClose={() => setAudioPanelOpen(false)}
      onCardVoiceChange={onCardVoiceChange}
      onSegmentVoiceChange={onSegmentVoiceChange}
      onApplyCardPlayerChanges={onApplyCardPlayerChanges}
      onCardDownloadVoiceChange={onCardDownloadVoiceChange}
      onCardDownloadModeChange={onCardDownloadModeChange}
      onSegmentDownloadVoiceChange={onSegmentDownloadVoiceChange}
      onSegmentDownloadModeChange={onSegmentDownloadModeChange}
      onPreviewTts={onPreviewTts}
      onGenerateCardAudio={onGenerateCardAudio}
      onGenerateSpeakerAudio={onGenerateSpeakerAudio}
      onCancelGeneration={onCancelGeneration}
      onCardPlaybackOrderChange={onCardPlaybackOrderChange}
      onExportSegmentAudio={onExportSegmentAudio}
      onExportCardZip={onExportCardZip}
      onExportFullCardAudio={onExportFullCardAudio}
      resetDisabled={resetDisabled}
      onResetCardAudioPreferences={onResetCardAudioPreferences}
      onResetSegmentAudioPreferences={onResetSegmentAudioPreferences}
    />, document.body)}
  </>);
};

export const TextStructuredPlayer = ({
  documentTree,
  readPlayer,
  bookDesktopLayout = null,
  onBookDesktopLayoutChange = null,
  isPlaying,
  isPaused,
  speakingPart,
  playingContext,
  playingScope,
  playingIndex,
  activeCursorSegmentId = null,
  activeSessionRepresentationMode = null,
  displayMode,
  playbackChannelMode,
  playbackRepresentationMode,
  playbackPreferences = {},
  playbackOrder = null,
  availableLocalVoices = null,
  onDisplayModeChange,
  onPlaybackChannelModeChange,
  onPlaybackRepresentationModeChange,
  onGlobalPlaybackOrderChange,
  onGlobalTtsOnlyChange,
  onCardPlaybackOrderChange,
  onPlaybackFeelChange,
  onPlayDocument,
  onPlayCard,
  onPlaySegment,
  onPlayUnit,
  onPlaySegmentChannel,
  onPlayContinueFromSegment,
  onStartFromSegment,
  audioRuntimeStatusMap,
  audioCoverageMap,
  runtimeFullAudio = {},
  playbackSourceStatus = null,
  documentCoverage = null,
  bookCoverageLabel = 'Split recordings',
  bookBrowserReadiness = null,
  onAttachAudioFile,
  onRemoveAudioVariant,
  englishVoices = [],
  indonesianVoices = [],
  defaultTextVoiceName = null,
  defaultMeaningVoiceName = null,
  speakerVoiceMap = {},
  onDocumentVoiceChange,
  onDocumentDownloadVoiceChange,
  onSpeakerVoiceChange,
  onSpeakerDownloadVoiceChange,
  onCardVoiceChange,
  onSegmentVoiceChange,
  onApplyCardPlayerChanges,
  onCardDownloadVoiceChange,
  onCardDownloadModeChange,
  onSegmentDownloadVoiceChange,
  onSegmentDownloadModeChange,
  onPreviewTts,
  generationPreferences = {},
  onGenerationPreferencesChange,
  edgeGenerationVoices = [],
  edgeHealth = {},
  onEdgeHealthCheck,
  generationState = {},
  folderState = {},
  onChooseGenerationFolder,
  onReconnectGenerationFolder,
  onGenerateDocumentAudio,
  onGenerateCardAudio,
  onGenerateSpeakerAudio,
  onCancelGeneration,
  onRetryFailedGeneration,
  onGenerateAudio,
  onExportSegmentAudio,
  onExportCardZip,
  onExportFullCardAudio,
  focusTarget = null,
  onFocusConsumed,
  controlsWorkspaceOpen = false,
  onOpenControlsWorkspace,
  onCloseControlsWorkspace,
  onStopPlayback,
  resetDisabled = false,
  onResetPlaybackPreferences = null,
  onResetCardAudioPreferences = null,
  onResetSegmentAudioPreferences = null,
  bookQaAudioDisabled = false,
  bookHeadingsEnabled = false,
  bookInteraction = null,
  bookHasActivePackage = false,
  bookActiveAudioPackage = null,
  bookPackagePlaybackState = null,
  bookHasAudioControlCenter = false,
  bookTiming = null,
  onBookInteractionChange = null,
  onBookTimingChange = null,

  bookHeadingSession = null,
  onBookHeadingVisibilityChange,
  onPlayBookHeading = null,
  onOpenBookQaCardAudio = null,
  bookCanPlayHeadings = false,
  bookHeadingVisibility,
  useSharedCardReader = false,
  readerSwitchSlot = null,
  sharedPresentation = null,
  sharedPresentationState = null,
  onSharedPresentationStateChange = null,
  sharedReaderMode = null,
  onSharedReaderModeChange = null,
  sharedWorkspaceStyle = DEFAULT_TEXT_WORKSPACE_STYLE_STATE,
  sharedWorkspaceStyleControlValue = null,
  sharedWorkspaceStyleDefaults = DEFAULT_TEXT_WORKSPACE_STYLE_STATE,
  sharedWorkspaceStyleScope = 'shared',
  onSharedWorkspaceStyleScopeChange = null,
  sharedWorkspaceStyleHasOverride = false,
  sharedWorkspaceStyleCanOverride = false,
  onSharedWorkspaceStyleChange = null,
  onResetSharedWorkspaceStyle = null,
  sharedPlaybackCursor = null,
  mobileWorkspaceMeta = null
}) => {
  const [customExpandedIds, setCustomExpandedIds] = useState(() => new Set());
  const [expandedSentenceListCardIds, setExpandedSentenceListCardIds] = useState(() => new Set());
  const [lastActiveBlockId, setLastActiveBlockId] = useState(null);
  const useBookCardFallback = Boolean(useSharedCardReader && bookInteraction);
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [bookReveal, setBookReveal] = useState(null);
  const [bookAudioPanelBlockId, setBookAudioPanelBlockId] = useState(null);
  const [uncontrolledSharedView, setUncontrolledSharedView] = useState(() => normalizeTextCardPresentationState());
  const activeSharedView = sharedPresentationState
    ? normalizeTextCardPresentationState(sharedPresentationState)
    : uncontrolledSharedView;
  const supportsSharedReaderModes = Boolean(sharedReaderMode !== null || onSharedReaderModeChange !== null);
  const sharedModeResolution = useMemo(() => resolveTextReaderModeFromState({
    readerMode: sharedReaderMode,
    view: activeSharedView,
    supportsFourModes: supportsSharedReaderModes,
    segmentAllowed: bookInteraction?.segmentAllowed
  }), [sharedReaderMode, activeSharedView, supportsSharedReaderModes, bookInteraction?.segmentAllowed]);
  const effectiveSharedCardView = useMemo(() => (
    supportsSharedReaderModes
      ? normalizeTextCardPresentationState({
          ...activeSharedView,
          level: sharedModeResolution.effectiveLevel,
          partLayout: sharedModeResolution.effectivePartLayout
        })
      : activeSharedView
  ), [supportsSharedReaderModes, activeSharedView, sharedModeResolution.effectiveLevel, sharedModeResolution.effectivePartLayout]);
  const resolvedSharedWorkspaceStyle = useMemo(
    () => normalizeTextWorkspaceStyleState(sharedWorkspaceStyle),
    [sharedWorkspaceStyle]
  );
  const resolvedSharedWorkspaceStyleControl = useMemo(
    () => normalizeTextWorkspaceStyleState(sharedWorkspaceStyleControlValue ?? sharedWorkspaceStyle),
    [sharedWorkspaceStyleControlValue, sharedWorkspaceStyle]
  );
  const showSharedBookPage = Boolean(
    useSharedCardReader
    && sharedPresentation
    && supportsSharedReaderModes
    && sharedModeResolution.mode === 'full'
  );
  const handleSharedPresentationChange = useCallback(nextState => {
    const next = normalizeTextCardPresentationState(nextState);
    if (onSharedPresentationStateChange) onSharedPresentationStateChange(next);
    else setUncontrolledSharedView(next);
  }, [onSharedPresentationStateChange]);
  const handleResetSharedView = useCallback(() => {
    const next = normalizeTextCardPresentationState(DEFAULT_TEXT_CARD_PRESENTATION_STATE);
    if (onSharedReaderModeChange) onSharedReaderModeChange('full');
    if (onSharedPresentationStateChange) onSharedPresentationStateChange(next);
    else setUncontrolledSharedView(next);
  }, [onSharedReaderModeChange, onSharedPresentationStateChange]);
  const lastProcessedActiveBlockIdRef = useRef(null);
  const playerRef = useRef(null);
  const userNavigationRef = useRef(0);
  const blocks = documentTree?.blocks || [];
  const bookHeadings = useMemo(() => {
    if (!bookHeadingsEnabled || !documentTree) return null;
    const projection = projectBookHeadings(documentTree, bookHeadingVisibility);
    return projection.hasSavedMainTitle ? projection : null;
  }, [bookHeadingsEnabled, documentTree, bookHeadingVisibility]);
  const playbackList = useMemo(() => resolveStructuredTextPlaybackList(documentTree), [documentTree]);
  const playableList = useMemo(() => playbackList.filter(item => hasStructuredTextPlayableChannel(item, playbackChannelMode)), [playbackList, playbackChannelMode]);
  const canPlayWorkspace = bookCanPlayHeadings || playableList.length > 0;
  const structuredSessionActive = playingContext === TEXT_STRUCTURED_PLAYBACK_CONTEXT && (isPlaying || isPaused);
  const expansionMode = normalizeTextCardExpansionMode(playbackPreferences.cardExpansionMode);
  // Manual Segment playback is Split even when the global preference is Full.
  // Use the real running session's representation to keep sentence highlights intact.
  const effectiveRepresentationMode = structuredSessionActive && activeSessionRepresentationMode ? activeSessionRepresentationMode : playbackRepresentationMode;
  const activeBlockId = resolveActiveTextCardId({ blocks, playingIndex, activeCursorSegmentId, playbackRepresentationMode: effectiveRepresentationMode, isSessionActive: structuredSessionActive });
  const activeCardNumber = useMemo(() => (activeBlockId ? blocks.findIndex(item => item.id === activeBlockId) + 1 : 0), [blocks, activeBlockId]);
  const playerSnapshot = readPlayer?.();
  const ownedWorkspace = playerSnapshot?.transport.workspace;
  const workspacePlayer = ownedWorkspace && ownedWorkspace.id === documentTree?.id
    && (ownedWorkspace.uid ?? null) === (documentTree?.uid ?? null)
    ? presentGlobalPlayer(playerSnapshot) : null;
  const workspaceStatusLabel = workspacePlayer && [
    !workspacePlayer.mediaLabel && workspacePlayer.cardCode,
    !workspacePlayer.mediaLabel && workspacePlayer.phase !== 'playing' && workspacePlayer.stateLabel,
    workspacePlayer.mediaLabel || workspacePlayer.channelLabel
  ].filter(Boolean).join(' · ');
  const workspaceStatusTone = resolveGlobalPlayerSemanticTone(workspacePlayer || {}).solid;
  const viewport = React.useContext(PlaybackViewport);
  const revealedBookCard = bookReveal?.workspaceId === documentTree?.id && bookReveal?.cursor?.sessionId === viewport?.id
    ? bookReveal?.cardId : null;
  const expansionAnchor = viewport?.browsing && bookInteraction ? lastActiveBlockId : activeBlockId;
  const expandedCardIds = useMemo(() => {
    const expanded = resolveExpandedTextCardIds({
      mode: expansionMode,
      blocks,
      activeBlockId: expansionAnchor,
      lastActiveBlockId,
      customExpandedIds,
      fallbackFirstWhenIdle: useBookCardFallback
    });
    return revealedBookCard ? new Set([...expanded, revealedBookCard]) : expanded;
  }, [expansionMode, blocks, expansionAnchor, lastActiveBlockId, customExpandedIds, revealedBookCard, useBookCardFallback]);
  const generationBusy = Boolean(generationState?.running);
  const controlsBusy = structuredSessionActive || generationBusy;
  const conversationSpeakers = useMemo(() => collectTextStructuredConversationSpeakers(documentTree), [documentTree]);
  const documentModeLabel = getTextWorkspaceLabel(documentTree);
  const isGlobalTtsOnly = playbackPreferences?.audioSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY;

  useEffect(() => {
    lastProcessedActiveBlockIdRef.current = null;
    setLastActiveBlockId(null);
    setCustomExpandedIds(new Set());
    setExpandedSentenceListCardIds(new Set());
    setBookAudioPanelBlockId(null);
  }, [documentTree?.id]);

  const playbackSettingsRef = useRef(null);
  const bookSettingsOpenerRef = useRef(null);
  usePresentationOverlayFocus({
    open: controlsWorkspaceOpen, kind: 'playback', panelRef: playbackSettingsRef, onClose: onCloseControlsWorkspace,
    returnFocus: () => {
      const opener = bookSettingsOpenerRef.current;
      bookSettingsOpenerRef.current = null;
      return opener ?? document.querySelector('[data-global-player] [aria-controls][aria-expanded]');
    }
  });
  useEffect(() => {
    if (controlsWorkspaceOpen) return subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.PLAYBACK_SETTINGS, () => onCloseControlsWorkspace?.());
  }, [controlsWorkspaceOpen, onCloseControlsWorkspace]);

  const bookAudioPanelBlock = useMemo(
    () => (bookAudioPanelBlockId ? blocks.find(item => item.id === bookAudioPanelBlockId) || null : null),
    [bookAudioPanelBlockId, blocks]
  );
  const bookAudioPanelCoverage = useMemo(() => (
    bookAudioPanelBlock
      ? summarizeTextStructuredAudioCoverage({ documentTree, coverageMap: audioCoverageMap, blockId: bookAudioPanelBlock.id })
      : null
  ), [bookAudioPanelBlock, documentTree, audioCoverageMap]);
  const bookManualSegmentChannelMode = bookInteraction ? 'text-meaning'
    : resolveTextStructuredManualPlaybackProfile(playbackPreferences, 'segment').playbackChannelMode;
  const bookPlayableSegmentIds = useMemo(() => new Set(
    blocks.flatMap(b => (b.segments || []))
      .filter(segment => hasStructuredTextPlayableChannel(segment, bookManualSegmentChannelMode))
      .map(segment => segment.id)
  ), [blocks, bookManualSegmentChannelMode]);
  const viewportReader = viewport?.reader;
  const effectiveBookPlaybackCursor = useMemo(() => {
    if (!sharedPlaybackCursor) return null;
    const hasSession = (typeof sharedPlaybackCursor.sessionId === 'number' && Number.isFinite(sharedPlaybackCursor.sessionId))
      || (typeof sharedPlaybackCursor.sessionId === 'string' && Boolean(sharedPlaybackCursor.sessionId.trim()));
    if (
      !hasSession
      || sharedPlaybackCursor.workspaceId !== documentTree?.id
      || sharedPlaybackCursor.workspaceUid !== (documentTree?.uid ?? null)
      || !['playing', 'paused'].includes(sharedPlaybackCursor.state)
    ) {
      return null;
    }
    return sharedPlaybackCursor;
  }, [sharedPlaybackCursor, documentTree?.id, documentTree?.uid]);
  React.useLayoutEffect(() => {
    if (!viewportReader || !effectiveBookPlaybackCursor) return;
    viewportReader.current = {
      concealed: !showSharedBookPage && effectiveBookPlaybackCursor.cardId && !expandedCardIds.has(effectiveBookPlaybackCursor.cardId),
      root: playerRef.current, target: () => audibleTarget(playerRef.current, effectiveBookPlaybackCursor) };
    return () => { viewportReader.current = null; };
  }, [viewportReader, effectiveBookPlaybackCursor, showSharedBookPage, expandedCardIds]);
  const stopsWorkspace = matchesStructuredPlaybackControl(effectiveBookPlaybackCursor, { scope: 'document' });

  const sharedWorkspaceKey = sharedPresentation?.workspace?.id
    ? `${sharedPresentation.workspace.id}:${sharedPresentation.workspace.uid || ''}`
    : (documentTree?.id ? `${documentTree.id}:${documentTree.uid || ''}` : 'default');
  const sharedSelectionStore = useSharedReaderSelectionStore(sharedWorkspaceKey);

  const contextualRepresentation = bookInteraction?.reading?.contextual ? bookInteraction.reading.representation : null;
  const sharedWorkspaceContextualState = useMemo(() => resolveWorkspaceContextualTarget({
    cards: sharedPresentation?.cards || [],
    cursor: effectiveBookPlaybackCursor,
    focusTarget,
    workspaceId: sharedPresentation?.workspace?.id || documentTree?.id || null,
    workspaceKey: sharedWorkspaceKey,
    activeContextualSelection: sharedSelectionStore.activeContextualTarget,
    dismissedFocusNonce: sharedSelectionStore.dismissedContextualFocusNonce,
    followPlayback: bookInteraction?.follow !== false,
    contextualRepresentation
  }), [
    sharedPresentation?.cards,
    effectiveBookPlaybackCursor,
    focusTarget,
    sharedPresentation?.workspace?.id,
    documentTree?.id,
    sharedWorkspaceKey,
    sharedSelectionStore.activeContextualTarget,
    sharedSelectionStore.dismissedContextualFocusNonce,
    bookInteraction?.follow,
    contextualRepresentation
  ]);

  const onEnsureCardExpanded = useCallback((blockId) => {
    if (expandedCardIds.has(blockId)) return;
    setCustomExpandedIds(new Set([...expandedCardIds, blockId]));
    if (expansionMode !== TEXT_CARD_EXPANSION_MODES.CUSTOM) onPlaybackFeelChange?.({ cardExpansionMode: TEXT_CARD_EXPANSION_MODES.CUSTOM });
  }, [expandedCardIds, expansionMode, onPlaybackFeelChange]);

  const sharedContextualModeActive = useMemo(() => resolveEffectiveBilingualPresentation({
    readerMode: sharedModeResolution.mode,
    view: activeSharedView,
    allowSegmentContextual: Boolean(bookInteraction?.reading)
  }).isContextualActive, [sharedModeResolution.mode, activeSharedView, bookInteraction?.reading]);

  const onToggleSentenceListExpanded = useCallback((blockId) => {
    setExpandedSentenceListCardIds(previous => {
      const next = new Set(previous);
      if (next.has(blockId)) next.delete(blockId);
      else next.add(blockId);
      return next;
    });
  }, []);

  const sharedPlayingCardCollapsed = Boolean(
    !showSharedBookPage
    && expansionMode === TEXT_CARD_EXPANSION_MODES.CUSTOM
    && activeBlockId
    && !expandedCardIds.has(activeBlockId)
  );
  const activeCardSentenceListExpanded = Boolean(activeBlockId && expandedSentenceListCardIds.has(activeBlockId));
  const browse = viewport?.browse;
  const sharedFollowScrollBlocked = Boolean(
    viewport?.browsing ||
    bookInteraction?.follow === false || sharedPlayingCardCollapsed || activeCardSentenceListExpanded
    || (activeBlockId && sharedSelectionStore.hasManualSelection(activeBlockId))
    || Boolean(sharedContextualModeActive && sharedSelectionStore.activeContextualTarget && sharedWorkspaceContextualState.divergedFromAudible)
    || (
      effectiveBookPlaybackCursor?.sessionId !== null
      && effectiveBookPlaybackCursor?.sessionId !== undefined
      && sharedSelectionStore.manualBrowseSessionId === effectiveBookPlaybackCursor.sessionId
    )
  );

  const handleSharedUserNavigation = useCallback(timestamp => {
    userNavigationRef.current = timestamp || Date.now();
    browse?.();
  }, [browse]);

  const {
    scroll: sharedReaderScroll,
    markUserNavigation: markSharedUserNavigation,
    resetUserNavigationGrace: resetSharedUserNavigationGrace,
    handleKeyDownNavigation: handleSharedKeyDownNavigation
  } = useCardPresentationFollow({
    rootRef: playerRef,
    enabled: Boolean(useSharedCardReader),
    workspaceId: documentTree?.id || null,
    workspaceKey: sharedWorkspaceKey,
    focusTarget,
    cursor: effectiveBookPlaybackCursor,
    followScrollBlocked: sharedFollowScrollBlocked,
    onUserNavigation: handleSharedUserNavigation,
    onEnsureCardExpanded,
    onFocusConsumed
  });

  const handleSelectSharedContextualSegment = useCallback((targetCard, segmentId, channel) => {
    if (!targetCard?.id || !segmentId || sharedWorkspaceContextualState.manualLookupLocked) return;
    sharedSelectionStore.selectCardSegment({
      card: targetCard,
      lookup: buildCardUnitLookup(targetCard),
      segmentId,
      channel,
      toggleContextual: Boolean(contextualRepresentation),
      focusTarget,
      workspaceId: sharedPresentation?.workspace?.id || documentTree?.id || null,
      activePlaybackSessionId: effectiveBookPlaybackCursor?.sessionId ?? null
    });
    markSharedUserNavigation();
  }, [
    sharedSelectionStore,
    focusTarget,
    sharedPresentation?.workspace?.id,
    documentTree?.id,
    effectiveBookPlaybackCursor?.sessionId,
    sharedWorkspaceContextualState.manualLookupLocked,
    contextualRepresentation,
    markSharedUserNavigation
  ]);
  const isBookBrowserTtsSystem = Boolean(
    bookHasAudioControlCenter
      ? (readBookPlaybackSystem(bookPackagePlaybackState?.value, bookPackagePlaybackState?.fresh) === 'browser'
        || (readBookPlaybackSystem(bookPackagePlaybackState?.value, bookPackagePlaybackState?.fresh) === 'legacy'
          && (bookPackagePlaybackState?.value?.source === 'tts-only' || isGlobalTtsOnly)))
      : (bookActiveAudioPackage
        ? bookPackagePlaybackState?.value?.source === 'tts-only'
        : isGlobalTtsOnly)
  );
  const readerBookInteraction = bookInteraction && {
    ...bookInteraction,
    isBrowserTtsSystem: isBookBrowserTtsSystem,
    contextualState: sharedWorkspaceContextualState,
    selectContextual: handleSelectSharedContextualSegment,
    dismissContextual: sharedSelectionStore.clearContextualSelection,
    activate(segmentId, channel, options) {
      const cardId = sharedPresentation?.locationBySegmentId?.[segmentId]?.cardId;
      const card = sharedPresentation?.cards?.find(row => row.id === cardId);
      const lookupOnly = bookInteraction.reading?.lookupOnly;
      const selectOnly = options?.selectOnly || !bookInteraction.tap;
      if (card && (!bookInteraction.reading || options?.selectOnly || (contextualRepresentation && (lookupOnly || selectOnly)))) {
        handleSelectSharedContextualSegment(card, segmentId, channel);
      }
      if (!lookupOnly && !(selectOnly && sharedWorkspaceContextualState.manualLookupLocked)) {
        bookInteraction.activate(segmentId, channel, options);
      }
    }
  };

  const { manualLookupLocked } = sharedWorkspaceContextualState;
  const { activeContextualTarget, clearCardManualSelection } = sharedSelectionStore;
  useEffect(() => {
    if (manualLookupLocked && activeContextualTarget) clearCardManualSelection(activeContextualTarget.cardId);
  }, [manualLookupLocked, activeContextualTarget, clearCardManualSelection]);

  const handleFollowSharedContextualAudible = useCallback(() => {
    sharedSelectionStore.clearContextualSelection();
    sharedSelectionStore.clearAllManualSelections();
    sharedSelectionStore.resumeViewportFollow();
    resetSharedUserNavigationGrace();
    userNavigationRef.current = 0;
  }, [sharedSelectionStore, resetSharedUserNavigationGrace]);

  const bookTarget = effectiveBookPlaybackCursor?.cardId;
  const bookSegment = effectiveBookPlaybackCursor?.segmentId;
  const bookMainTitlePlaying = effectiveBookPlaybackCursor?.heading?.slot === 'mainTitle';
  // Only a new logical playback owner can retire a previous session's selection.
  const selectionSession = useRef(null);
  useEffect(() => {
    const session = effectiveBookPlaybackCursor?.sessionId;
    if (session == null || session === selectionSession.current) return;
    selectionSession.current = session;
    if (bookInteraction?.follow && !viewport?.browsing && !bookInteraction.reading?.lookupOnly) {
      handleFollowSharedContextualAudible();
    }
  }, [effectiveBookPlaybackCursor?.sessionId, bookInteraction, viewport?.browsing, handleFollowSharedContextualAudible]);

  const consumedReveal = useRef(null);
  const revealBookPlayback = () => {
    if (!bookTarget) {
      if (bookMainTitlePlaying) sharedReaderScroll.reveal({ origin: 'unit' });
      return;
    }
    handleFollowSharedContextualAudible();
    const card = sharedPresentation?.cards?.find(row => row.id === bookTarget);
    if (card && bookSegment && bookInteraction?.follow === false) {
      sharedSelectionStore.selectCardSegment({ card, lookup: buildCardUnitLookup(card), segmentId: bookSegment });
    }
    if (card && !bookSegment && bookInteraction?.follow === false && effectiveBookPlaybackCursor.unitId) {
      const unit = sharedPresentation.unitById[effectiveBookPlaybackCursor.unitId];
      if (unit) sharedSelectionStore.selectCardUnit({ card, lookup: buildCardUnitLookup(card), unitViewKey: unit.viewKey });
    }
    setBookReveal({ workspaceId: documentTree?.id, cardId: bookTarget, cursor: effectiveBookPlaybackCursor, nonce: Date.now() });
  };
  useEffect(() => {
    if (!viewport?.visible || !viewport.request || viewport.request === consumedReveal.current || !effectiveBookPlaybackCursor) return;
    consumedReveal.current = viewport.request;
    revealBookPlayback();
  });
  const returnToBookPlayback = () => viewport?.visible ? viewport.resume() : revealBookPlayback();
  useEffect(() => {
    if (!bookReveal || bookReveal.workspaceId !== documentTree?.id) return undefined;
    return revealAudibleTarget(playerRef.current, bookReveal.cursor, sharedReaderScroll, true, 'return');
  }, [bookReveal, documentTree?.id, sharedReaderScroll]);

  const previousReaderMode = useRef(sharedModeResolution.mode);
  useEffect(() => {
    const switchedFromSegment = previousReaderMode.current === 'segment';
    previousReaderMode.current = sharedModeResolution.mode;
    if (!switchedFromSegment || sharedModeResolution.mode !== 'focus' || bookInteraction?.segmentAllowed !== false) return undefined;
    const cardId = sharedSelectionStore.manualCardId ?? bookInteraction.selected?.blockId ?? bookTarget;
    if (!cardId) return undefined;
    const id = CSS.escape(cardId);
    const target = playerRef.current?.querySelector(`[data-shared-card-id="${id}"], [data-text-player-card="${id}"]`);
    return target ? sharedReaderScroll.reveal({ target, origin: 'unit', block: 'start' }) : undefined;
  }, [sharedModeResolution.mode, bookInteraction?.segmentAllowed, bookInteraction?.selected?.blockId,
    sharedSelectionStore.manualCardId, bookTarget, sharedReaderScroll]);

  const handleDismissSharedContextualTarget = useCallback(() => {
    sharedSelectionStore.clearContextualSelection();
  }, [sharedSelectionStore]);

  useEffect(() => {
    if (viewport?.browsing && bookInteraction) return;
    if (!activeBlockId) {
      lastProcessedActiveBlockIdRef.current = null;
      return;
    }
    // A mode change alone must not reopen a Card the user has just closed.
    if (lastProcessedActiveBlockIdRef.current === activeBlockId) return;
    lastProcessedActiveBlockIdRef.current = activeBlockId;
    setLastActiveBlockId(activeBlockId);
    if (expansionMode === TEXT_CARD_EXPANSION_MODES.CUSTOM) {
      setCustomExpandedIds(previous => previous.has(activeBlockId) ? previous : new Set([...previous, activeBlockId]));
    }
  }, [activeBlockId, expansionMode, viewport?.browsing, bookInteraction]);

  const onChangeCardExpansionMode = useCallback((nextMode) => {
    const normalized = normalizeTextCardExpansionMode(nextMode);
    if (normalized === TEXT_CARD_EXPANSION_MODES.CUSTOM && expansionMode !== TEXT_CARD_EXPANSION_MODES.CUSTOM) {
      setCustomExpandedIds(new Set(expandedCardIds));
    }
    if (normalized === TEXT_CARD_EXPANSION_MODES.FOLLOW) {
      sharedSelectionStore.clearAllManualSelections();
      sharedSelectionStore.resumeViewportFollow();
      resetSharedUserNavigationGrace();
      userNavigationRef.current = 0;
    }
    onPlaybackFeelChange?.({ cardExpansionMode: normalized });
  }, [expansionMode, expandedCardIds, onPlaybackFeelChange, sharedSelectionStore, resetSharedUserNavigationGrace]);

  const onToggleCardExpanded = useCallback((blockId) => {
    // Manual control takes precedence over auto-follow; preserve every currently open card.
    setCustomExpandedIds(toggleTextCardExpandedId(expandedCardIds, blockId));
    if (revealedBookCard === blockId) setBookReveal(null);
    if (expansionMode !== TEXT_CARD_EXPANSION_MODES.CUSTOM) onPlaybackFeelChange?.({ cardExpansionMode: TEXT_CARD_EXPANSION_MODES.CUSTOM });
  }, [expandedCardIds, expansionMode, onPlaybackFeelChange, revealedBookCard]);

  const handleFollowSharedCardAudible = useCallback(cardId => {
    sharedSelectionStore.clearCardManualSelection(cardId);
    sharedSelectionStore.resumeViewportFollow();
    resetSharedUserNavigationGrace();
    userNavigationRef.current = 0;
  }, [sharedSelectionStore, resetSharedUserNavigationGrace]);

  useEffect(() => {
    if (useSharedCardReader) return undefined;
    if (!playerRef.current || focusTarget?.documentId !== documentTree?.id || focusTarget?.blockId) return undefined;
    playerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    const timer = window.setTimeout(() => onFocusConsumed?.(focusTarget?.nonce), 1000);
    return () => window.clearTimeout(timer);
  }, [useSharedCardReader, focusTarget?.documentId, focusTarget?.blockId, focusTarget?.nonce, documentTree?.id, onFocusConsumed]);

  const isSharedShellActive = Boolean(useSharedCardReader && sharedPresentation);
  const headingLabels = bookHeadingsEnabled && documentTree ? Object.entries(BOOK_HEADING_LABELS).filter(([key]) => (
    key === 'mainTitle' || documentTree.documentType === 'mixed'
    || documentTree.documentType === (key === 'paragraph' ? 'paragraph' : 'conversation')
  )) : [];
  const headingVisibilityControls = bookHeadingVisibility && onBookHeadingVisibilityChange && (
    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5 sm:gap-2.5 text-left" data-book-heading-visibility>
      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
        Title and Heading visibility
      </span>
      <div className="flex flex-wrap gap-1.5">
        {headingLabels.map(([key, label]) => (
          <label
            key={key}
            className={`inline-flex min-h-9 sm:min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors has-disabled:cursor-default has-disabled:opacity-50 ${
              bookHeadingVisibility[key]
                ? 'border-indigo-300 bg-indigo-50/90 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200'
                : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-indigo-700'
            }`}
          >
            <input
              type="checkbox"
              checked={bookHeadingVisibility[key]}
              className={`shrink-0 accent-indigo-600 dark:accent-indigo-400 [color-scheme:light] dark:[color-scheme:dark] ${SHARED_CONTROL_TOKENS.focusRing}`}
              onChange={event => onBookHeadingVisibilityChange(documentTree.uid, key, event.target.checked)}
            />
            <span>Show {label}</span>
          </label>
        ))}
      </div>
    </div>
  );
  const workspaceTone = resolveWorkspaceTypeTone(documentTree?.documentType);
  const workspaceTypeTone = `${workspaceTone.border} ${workspaceTone.badge}`;

  const bookCoverageSystem = bookHasAudioControlCenter ? readBookPlaybackSystem(bookPackagePlaybackState?.value, bookPackagePlaybackState?.fresh) : null;
  const bookAudioAuthority = useMemo(() => {
    if (bookHasAudioControlCenter) {
      const playback = bookPackagePlaybackState?.value;
      const system = readBookPlaybackSystem(playback, bookPackagePlaybackState?.fresh);
      if (system === 'preset' && bookActiveAudioPackage) return {
        label: `Preset · ${bookActiveAudioPackage.name}`, shortLabel: 'Preset', isPackage: true, isTtsOnly: false
      };
      const browser = system === 'browser' || (system === 'legacy' && (playback?.source === 'tts-only' || isGlobalTtsOnly));
      const label = browser ? 'Browser TTS' : 'Local Audio';
      return { label, shortLabel: label, isPackage: false, isTtsOnly: browser };
    }
    if (bookActiveAudioPackage) {
      const pb = bookPackagePlaybackState?.value || null;
      if (pb?.source === 'tts-only') {
        return {
          label: `TTS Only · ${bookActiveAudioPackage.name} (locked)`,
          shortLabel: 'TTS ONLY',
          isPackage: true,
          isTtsOnly: true
        };
      }
      const policy = pb?.policy ?? bookActiveAudioPackage.policy ?? 'auto';
      const policyLabel = Array.isArray(policy)
        ? 'Chain'
        : ({ auto: 'Auto', 'custom-tts': 'Custom TTS', 'alternative-local': 'Alt Local', skip: 'Skip' }[policy] || 'Auto');
      return {
        label: `Package: ${bookActiveAudioPackage.name} · ${policyLabel}`,
        shortLabel: `${bookActiveAudioPackage.name} · ${policyLabel}`,
        isPackage: true,
        isTtsOnly: false
      };
    }
    const sourceMode = playbackPreferences?.audioSourceMode || (isGlobalTtsOnly ? TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY : TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST);
    if (sourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.TTS_ONLY || isGlobalTtsOnly) {
      return { label: 'TTS Only', shortLabel: 'TTS ONLY', isPackage: false, isTtsOnly: true };
    }
    if (sourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL) {
      return { label: 'Custom Local', shortLabel: 'CUSTOM LOCAL', isPackage: false, isTtsOnly: false };
    }
    return { label: 'Local First', shortLabel: 'LOCAL FIRST', isPackage: false, isTtsOnly: false };
  }, [bookHasAudioControlCenter, bookActiveAudioPackage, bookPackagePlaybackState, playbackPreferences?.audioSourceMode, isGlobalTtsOnly]);

  const desktopLayoutControl = bookDesktopLayout && (
    <div className="flex flex-wrap items-center justify-between gap-2 text-left" data-book-desktop-layout-row="true">
      <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
        <span className="uppercase tracking-wider text-slate-500 dark:text-slate-400">Desktop Layout</span>
        <select
          data-book-desktop-layout
          value={bookDesktopLayout}
          className={`min-h-8 sm:min-h-7 rounded-lg px-2 text-xs font-semibold ${SHARED_CONTROL_TOKENS.secondaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`}
          onChange={event => onBookDesktopLayoutChange?.(event.target.value)}
        >
          <option value="standard">Standard</option>
          <option value="expanded">Expanded</option>
        </select>
      </label>
      <span className="text-[11px] text-slate-400 dark:text-slate-500">
        Expands the Reader container independently of Reading Width
      </span>
    </div>
  );

  const bookReaderControls = bookInteraction && (
        <>
        <button type="button" aria-expanded={interactionOpen}
          onClick={() => setInteractionOpen(open => !open)}
          className={`sm:hidden flex w-full items-center gap-2 px-3 min-h-9 text-xs font-semibold text-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}>
          <SlidersHorizontal aria-hidden="true" className="h-3.5 w-3.5" />
          Reader &amp; player settings
          <span className="ml-auto text-[11px] font-medium">Follow {bookInteraction.follow ? 'on' : 'off'}</span>
          <span aria-hidden="true">{interactionOpen ? '−' : '+'}</span>
        </button>
        <div
          className={`${interactionOpen ? 'flex' : 'hidden sm:flex'} flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-2.5 py-1.5 text-xs`}
          role="group"
          aria-label="Reader interaction"
          data-book-interaction
        >
          <BookReaderInteractionControls settings={bookInteraction} onChange={onBookInteractionChange} />
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!bookTarget && !bookMainTitlePlaying}
              data-book-return-to-playing
              className={`min-h-8 sm:min-h-7 rounded-lg px-2.5 py-0.5 text-[11px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.secondaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`}
              onClick={returnToBookPlayback}
            >
              Return to Playing
            </button>
            <BookPlaybackButton action="continue" size="toolbar" tag="From selected" hint="Play from selected Sentence"
              disabled={!bookInteraction.selected || bookInteraction.fullAudioLocked || bookInteraction.reading?.sentence === false}
              data-book-selection-from
              onClick={() => bookInteraction.fromSelection()}
            />
            <button
              type="button"
              data-book-open-player-settings
              className={`min-h-8 sm:min-h-7 rounded-lg px-2.5 py-0.5 text-[11px] font-semibold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.secondaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`}
              onClick={event => {
                bookSettingsOpenerRef.current = event.currentTarget;
                announcePresentationOverlayOpen(OVERLAY_SOURCES.PLAYBACK_SETTINGS);
                onOpenControlsWorkspace?.();
              }}
            >
              <SlidersHorizontal aria-hidden="true" className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Book Player Settings</span>
            </button>
          </div>
        </div>
        <BookPlaybackInfo reader snapshot={readPlayer?.()} workspaceUid={documentTree.uid} />
        </>
  );

  const ReaderContent = bookDesktopLayout ? 'div' : React.Fragment;
  return (
    <BookReaderInteractionContext.Provider value={readerBookInteraction}>
    <SharedUnitPlaybackContext.Provider value={useSharedCardReader ? onPlayUnit : null}>
    <WorkspaceReaderScrollContext.Provider value={sharedReaderScroll}>
    <section
      ref={playerRef}
      onWheel={bookInteraction ? undefined : markSharedUserNavigation}
      onTouchStart={bookInteraction ? undefined : markSharedUserNavigation}
      onPointerDown={bookInteraction ? undefined : markSharedUserNavigation}
      onKeyDown={!bookInteraction && useSharedCardReader ? handleSharedKeyDownNavigation : undefined}
      className="pb-36 scroll-smooth custom-scrollbar md:h-full md:overflow-y-auto md:overscroll-contain md:pb-20"
      data-text-structured-player="true"
      data-text-segment-auto-follow="true"
      data-text-auto-follow-user-grace-ms="1800"
    >
      <ReaderContent {...(bookDesktopLayout ? {
        className: bookDesktopLayout === 'expanded' ? 'w-full px-6 xl:px-8' : 'mx-auto w-full max-w-4xl px-4',
        'data-book-reader-content': bookDesktopLayout
      } : {})}>
      {!isSharedShellActive && bookReaderControls && <>
        {bookReaderControls}
        <details className="mx-2 mb-2 text-sm">
          <summary className="cursor-pointer">Title and Heading visibility</summary>
          {desktopLayoutControl}
          {headingVisibilityControls}
        </details>
      </>}
      {/* Classic/Legacy Reader Toolbar (preserved intact when Classic UI is active) */}
      {!isSharedShellActive && (
        <div className="mb-3 rounded-2xl border border-indigo-100 dark:border-indigo-900/70 bg-white/95 dark:bg-slate-800/95 shadow-sm transition-all duration-200 ease-out motion-reduce:transition-none" data-text-compact-toolbar="true">
          <div className="flex flex-wrap items-center gap-2.5 p-2.5 sm:p-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 flex items-center justify-center flex-shrink-0">
              {['conversation', 'mixed'].includes(documentTree?.documentType) ? <MessageSquare className="w-4 h-4"/> : <FileText className="w-4 h-4"/>}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{documentModeLabel}</p>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${effectiveRepresentationMode === 'full' ? 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-300' : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'}`}>
                  {effectiveRepresentationMode === 'full' ? 'FULL • Card' : 'SPLIT • Sentence'}
                </span>
                <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-700/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 dark:text-slate-200">
                  Lang: {getStructuredTextPlaybackModeLabel(playbackChannelMode)}
                </span>
                <span
                  data-book-audio-authority-badge="true"
                  title={bookHasAudioControlCenter ? `Selected playback system · ${bookAudioAuthority.label}` : undefined}
                  className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase ${
                    bookCoverageSystemTone(bookCoverageSystem) ?? (bookAudioAuthority.isTtsOnly
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : bookAudioAuthority.isPackage
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300')
                  }`}
                >
                  {bookAudioAuthority.shortLabel}
                </span>
                {structuredSessionActive && activeCardNumber > 0 && (
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black uppercase text-white shadow-sm ${
                    isPaused ? SHARED_SEMANTIC_COLORS.paused.solid : speakingPart === 'meaning' ? `${SHARED_SEMANTIC_COLORS.id.solid} animate-pulse` : `${SHARED_SEMANTIC_COLORS.en.solid} animate-pulse`
                  }`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    Card #{activeCardNumber} • {isPaused ? 'Paused' : speakingPart === 'meaning' ? 'Playing ID' : 'Playing EN'}
                  </span>
                )}
              </div>
              <div className={['mt-1 flex min-w-0 items-center gap-1.5 text-[9px] text-slate-500 dark:text-slate-400',
                  !bookQaAudioDisabled && 'flex-wrap'].filter(Boolean).join(' ')} data-text-workspace-compact-readiness="true">
                <span className="truncate font-medium">{blocks.length} cards • {playableList.length}/{playbackList.length} playable{documentTree?.documentType === 'conversation' ? ` • ${conversationSpeakers.length} speakers` : documentTree?.documentType === 'mixed' ? ` • narrator + ${conversationSpeakers.length} speakers` : ' • single narrator'}</span>
                {bookQaAudioDisabled ? ((documentCoverage || bookCoverageSystem === 'browser') && <BookSplitCoverageIndicator coverage={documentCoverage} label={bookCoverageLabel} system={bookCoverageSystem} browserReadiness={bookBrowserReadiness} />) : <>
                  <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/40 px-1.5 py-0.5 font-black text-emerald-700 dark:text-emerald-300">READY {documentCoverage?.covered || 0}/{documentCoverage?.total || 0}</span>
                  {documentCoverage?.needDownload ? <span className="rounded-md bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 font-black text-amber-700 dark:text-amber-300">MISSING {documentCoverage.needDownload}</span> : null}
                  {documentCoverage?.stale ? <span className="rounded-md bg-rose-100 dark:bg-rose-950/40 px-1.5 py-0.5 font-black text-rose-700 dark:text-rose-300">STALE {documentCoverage.stale}</span> : null}
                </>}
              </div>
            </div>
            <button type="button" disabled={!canPlayWorkspace || generationBusy} onClick={onPlayDocument} className="min-h-10 sm:min-h-9 px-3.5 py-2 sm:py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-black disabled:opacity-35 transition-all duration-150 shadow-sm hover:shadow-md active:scale-95 inline-flex items-center gap-1.5 shrink-0" title={stopsWorkspace ? 'Stop Workspace playback' : 'Play Workspace from start'}>{stopsWorkspace ? <Square className="w-3.5 h-3.5 fill-current"/> : <Play className="w-3.5 h-3.5 fill-current"/>}{stopsWorkspace ? 'Stop All' : 'Play All'}</button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-indigo-100/80 dark:border-indigo-900/60 bg-slate-50/60 dark:bg-slate-900/40 px-2.5 sm:px-3 py-2 rounded-b-2xl" data-text-card-expansion-toolbar="true">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">Cards:</span>
              {[
                [TEXT_CARD_EXPANSION_MODES.FOLLOW, 'Follow Playback'],
                [TEXT_CARD_EXPANSION_MODES.ALL, 'Expand All'],
                [TEXT_CARD_EXPANSION_MODES.CUSTOM, 'Custom']
              ].map(([mode, label]) => <button key={mode} type="button" onClick={() => onChangeCardExpansionMode(mode)} aria-pressed={expansionMode === mode} className={`min-h-9 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-all ${expansionMode === mode ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm dark:border-indigo-500 dark:bg-indigo-600 dark:text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'}`} data-text-card-expansion-mode={mode}>{label}</button>)}
              {expansionMode === TEXT_CARD_EXPANSION_MODES.CUSTOM && activeBlockId && !expandedCardIds.has(activeBlockId) && (
                <button
                  type="button"
                  onClick={() => onChangeCardExpansionMode(TEXT_CARD_EXPANSION_MODES.FOLLOW)}
                  data-text-card-return-to-playing="true"
                  className="min-h-9 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors"
                >
                  Follow Playing Card
                </button>
              )}
            </div>
            <div className="hidden md:flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
              <span>{getStructuredTextOrderModeLabel(playbackPreferences?.playbackOrderMode)} • {getStructuredTextRepeatModeLabel(playbackPreferences?.repeatMode)} • View: {getStructuredTextDisplayModeLabel(displayMode)}</span>
            </div>
          </div>
          {headingVisibilityControls && <details className="px-2.5 py-2 text-sm">
            <summary className="cursor-pointer font-semibold">{SHARED_UI_TERMINOLOGY.readingSettings}</summary>
            <div className="pt-2">{headingVisibilityControls}</div>
          </details>}
        </div>
      )}

      {controlsWorkspaceOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[155] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2 md:p-6" data-text-player-workspace="true" onMouseDown={event => { if (event.target === event.currentTarget) onCloseControlsWorkspace?.(); }}>
          <div ref={playbackSettingsRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={bookInteraction ? 'Book Player Settings' : SHARED_UI_TERMINOLOGY.playbackSettings} className="w-full max-w-2xl max-h-[92dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col" onMouseDown={event => event.stopPropagation()}>
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex-shrink-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-300 flex items-center justify-center"><PlayCircle className="w-4 h-4"/></div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">{bookInteraction ? 'Book Player Settings' : SHARED_UI_TERMINOLOGY.playbackSettings}</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{documentTree?.title || 'Text Workspace'} · {SHARED_UI_TERMINOLOGY.audioRepresentation} · Channel Sequence · Timing · Manual Play</p>
              </div>
              {!bookInteraction && structuredSessionActive && <button type="button" onClick={() => onStopPlayback?.()} className="min-h-10 shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-3 text-[11px] font-bold text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200" title="Stop playback so settings can be edited" data-text-settings-stop-playback="true"><Square className="inline h-3 w-3 mr-1 fill-current"/>Stop audio</button>}
              <button type="button" onClick={() => onCloseControlsWorkspace?.()} className="min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-red-500 transition-colors"><X className="w-4 h-4 inline mr-1"/>Close</button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar p-3.5 md:p-5">
              {(bookInteraction ? generationBusy : controlsBusy) && <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200" role="status" data-text-settings-busy-reason="true">{generationBusy ? 'Audio generation is running; settings are temporarily locked until it finishes.' : 'Audio is playing. Tap Stop audio above to unlock the settings.'}</p>}
              {bookInteraction ? <>
                <BookPlaybackSettings settings={bookInteraction} preferences={playbackPreferences} timing={bookTiming}
                  onSettings={onBookInteractionChange} onPreferences={onPlaybackFeelChange} onTiming={onBookTimingChange}
                  workspace={documentTree} headingLabels={headingLabels} headingSession={bookHeadingSession} onPlayHeading={onPlayBookHeading}
                  disabled={generationBusy} headingReadLocked={structuredSessionActive} />
                {!bookHasActivePackage && (
                  <details className="group mt-3 rounded-xl border border-slate-200/90 dark:border-slate-700/90 bg-slate-50/60 dark:bg-slate-900/50">
                    <summary className={`flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 select-none rounded-xl ${SHARED_CONTROL_TOKENS.focusRing}`}>
                      <span className="inline-flex items-center gap-1.5">
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-transform group-open:rotate-90" aria-hidden="true" />
                        <span>Local recording priority</span>
                      </span>
                    </summary>
                    <div className="px-3 pb-3 pt-1 grid gap-2 sm:grid-cols-2">
                      {['text', 'meaning'].map(channel => <PlaybackProfileOrderEditor key={channel} channel={channel}
                        playbackOrder={playbackOrder} availableLocalVoices={availableLocalVoices} disabled={controlsBusy}
                        onChange={onGlobalPlaybackOrderChange} />)}
                    </div>
                  </details>
                )}
              </> : <TextStructuredPlaybackControls
                documentTree={documentTree}
                preferences={playbackPreferences}
                playbackRepresentationMode={playbackRepresentationMode}
                playbackOrder={playbackOrder}
                availableLocalVoices={availableLocalVoices}
                disabled={controlsBusy}
                resetDisabled={generationBusy || resetDisabled}
                onDisplayModeChange={onDisplayModeChange}
                onPlaybackChannelModeChange={onPlaybackChannelModeChange}
                onPlaybackRepresentationModeChange={onPlaybackRepresentationModeChange}
                onGlobalPlaybackOrderChange={onGlobalPlaybackOrderChange}
                onGlobalTtsOnlyChange={onGlobalTtsOnlyChange}
                onPlaybackFeelChange={onPlaybackFeelChange}
                onResetPlaybackPreferences={onResetPlaybackPreferences}
              />}
            </div>
          </div>
        </div>, document.body)}

      <div className="space-y-2.5 sm:space-y-3">
        {isSharedShellActive && (
          <SharedBilingualLayoutToolbar
            presentationState={activeSharedView}
            onChangePresentationState={handleSharedPresentationChange}
            onResetView={handleResetSharedView}
            readerMode={supportsSharedReaderModes ? sharedReaderMode : null}
            onChangeReaderMode={onSharedReaderModeChange}
            workspaceStyle={onSharedWorkspaceStyleChange ? resolvedSharedWorkspaceStyleControl : null}
            effectiveWorkspaceStyleDefaults={sharedWorkspaceStyleDefaults}
            onChangeWorkspaceStyle={onSharedWorkspaceStyleChange}
            onResetWorkspaceStyle={onResetSharedWorkspaceStyle}
            workspaceStyleScope={sharedWorkspaceStyleScope}
            onChangeWorkspaceStyleScope={onSharedWorkspaceStyleScopeChange}
            canOverrideWorkspaceStyle={sharedWorkspaceStyleCanOverride}
            hasWorkspaceStyleOverride={sharedWorkspaceStyleHasOverride}
            showWorkspaceStyle={Boolean(onSharedWorkspaceStyleChange)}
            unitKind={sharedPresentation.workspace?.documentType === 'conversation' ? 'turn' : 'paragraph'}
            workspaceType={sharedPresentation.workspace?.documentType || documentTree?.documentType || null}
            workspaceTitle={documentTree?.title || sharedPresentation.workspace?.title || null}
            workspaceBadge={getTextWorkspaceBadge(documentTree)}
            mobileWorkspaceDocuments={mobileWorkspaceMeta?.documents || null}
            activeWorkspaceId={mobileWorkspaceMeta?.activeDocumentId ?? documentTree?.id ?? null}
            onSelectWorkspace={mobileWorkspaceMeta?.onSelectDocument || null}
            workspaceCommandBusy={Boolean(mobileWorkspaceMeta?.busy || generationBusy)}
            onOpenMobileData={mobileWorkspaceMeta?.onOpenData || null}
            mobileReaderSwitchSlot={readerSwitchSlot}
            mobilePlayAction={{
              onPlay: onPlayDocument,
              disabled: !canPlayWorkspace || generationBusy,
              stopsWorkspace,
              activeStatusLabel: bookInteraction ? null : workspaceStatusLabel,
              activeToneClass: workspaceStatusTone
            }}
            workspaceHeaderSlot={(
              <div
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-slate-50/60 dark:bg-slate-900/50"
                data-text-compact-toolbar="true"
              >
                <div className="min-w-0 flex-1 flex items-center gap-1.5 sm:gap-2 overflow-hidden">
                  <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide shrink-0 ${workspaceTypeTone}`}>
                    {documentTree?.documentType === 'mixed'
                      ? <Layers aria-hidden="true" className="hidden sm:inline-block w-3 h-3"/>
                      : documentTree?.documentType === 'conversation'
                        ? <MessageSquare aria-hidden="true" className="hidden sm:inline-block w-3 h-3"/>
                        : <FileText aria-hidden="true" className="hidden sm:inline-block w-3 h-3"/>}
                    <span className="hidden sm:inline">{documentModeLabel}</span>
                    <span className="sm:hidden">{documentTree?.documentType === 'mixed' ? 'Mixed' : documentTree?.documentType === 'conversation' ? 'Dialog' : 'Text'}</span>
                  </span>

                  <span
                    className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums"
                    data-text-workspace-compact-readiness="true"
                  >
                    <span className="sm:hidden">{blocks.length} cards · {playableList.length} seg</span>
                    <span className="hidden sm:inline">{blocks.length} {blocks.length === 1 ? 'card' : 'cards'} · {playableList.length} segs</span>
                    <span className="hidden lg:inline">
                      {' · '}{effectiveRepresentationMode === 'full' ? 'Full' : 'Split'} · {getStructuredTextPlaybackModeLabel(playbackChannelMode)}
                      {!bookHasAudioControlCenter && documentCoverage?.total ? ` · ${documentCoverage.covered}/${documentCoverage.total} ready` : ''}
                    </span>
                  </span>

                  {bookHasAudioControlCenter && (documentCoverage?.total || bookCoverageSystem === 'browser') && (
                    <span className="hidden lg:inline-flex w-[124px] shrink-0 [&>span]:w-full" data-text-book-system-readiness="true">
                      <BookSplitCoverageIndicator coverage={documentCoverage} label={bookCoverageLabel} system={bookCoverageSystem} browserReadiness={bookBrowserReadiness} />
                    </span>
                  )}
                  <span
                    data-book-audio-authority-badge="true"
                    title={bookHasAudioControlCenter ? `Selected playback system · ${bookAudioAuthority.label}` : bookAudioAuthority.label}
                    className={`hidden md:inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold truncate max-w-[220px] shrink-0 ${
                      bookCoverageSystemTone(bookCoverageSystem) ?? (bookAudioAuthority.isTtsOnly
                        ? 'bg-amber-100/90 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                        : bookAudioAuthority.isPackage
                          ? 'bg-indigo-100/90 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-800/80'
                          : 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200')
                    }`}
                  >
                    {bookAudioAuthority.label}
                  </span>

                  {!bookInteraction && workspaceStatusLabel && (
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 shadow-xs ${workspaceStatusTone}`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      <span>{workspaceStatusLabel}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {readerSwitchSlot}
                  <button
                    type="button"
                    disabled={!canPlayWorkspace || generationBusy}
                    onClick={onPlayDocument}
                    className={`min-h-8 sm:min-h-8 px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold disabled:opacity-35 inline-flex items-center gap-1.5 shrink-0 ${SHARED_CONTROL_TOKENS.primaryButton} ${SHARED_CONTROL_TOKENS.focusRing}`}
                    title={stopsWorkspace ? 'Stop Workspace playback' : 'Play Workspace from start'}
                  >
                    {stopsWorkspace ? <Square aria-hidden="true" className="w-3 h-3 fill-current"/> : <Play aria-hidden="true" className="w-3 h-3 fill-current"/>}
                    <span>{stopsWorkspace ? 'Stop All' : 'Play All'}</span>
                  </button>
                </div>
              </div>
            )}
            readerInteractionSlot={bookReaderControls}
            desktopLayoutSlot={desktopLayoutControl}
            headingVisibilitySlot={headingVisibilityControls}
            cardVisibilitySlot={!showSharedBookPage ? (
              <div
                className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 text-left"
                data-text-card-expansion-toolbar="true"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
                    Card Visibility
                  </span>
                  <div className={`inline-flex flex-wrap items-center gap-0.5 ${SHARED_SURFACE_TOKENS.segmentedTrackCompact}`}>
                    {[
                      [TEXT_CARD_EXPANSION_MODES.FOLLOW, 'Follow Playback'],
                      [TEXT_CARD_EXPANSION_MODES.ALL, 'Expand All'],
                      [TEXT_CARD_EXPANSION_MODES.CUSTOM, 'Custom']
                    ].map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeCardExpansionMode(mode)}
                        aria-pressed={expansionMode === mode}
                        data-text-card-expansion-mode={mode}
                        className={`min-h-9 sm:min-h-7 px-2.5 py-0.5 rounded-md text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                          expansionMode === mode ? SHARED_CONTROL_TOKENS.segmentActivePrimary : SHARED_CONTROL_TOKENS.segmentInactive
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{getStructuredTextOrderModeLabel(playbackPreferences?.playbackOrderMode)} · {getStructuredTextRepeatModeLabel(playbackPreferences?.repeatMode)}</span>
                </div>
              </div>
            ) : null}
            divergedBannerSlot={sharedPlayingCardCollapsed ? (
              <>
                <span className="text-[11px] font-medium text-indigo-800 dark:text-indigo-200">
                  Playing Card #{activeCardNumber} is currently collapsed
                </span>
                <button
                  type="button"
                  onClick={() => onChangeCardExpansionMode(TEXT_CARD_EXPANSION_MODES.FOLLOW)}
                  data-text-card-return-to-playing="true"
                  className={`min-h-8 px-2.5 py-0.5 rounded-full border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-indigo-950/70 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/60 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Follow Playing Card
                </button>
              </>
            ) : null}
          />
        )}
        {(!showSharedBookPage || !blocks.length) && bookHeadings?.mainTitle && (
          <header className="px-3 py-2" data-book-main-title="true">
            <h2 lang="en" className="text-lg font-bold text-slate-900 dark:text-white">{bookHeadings.mainTitle.en}</h2>
            {bookHeadings.mainTitle.id && <p lang="id" className="text-sm text-slate-500 dark:text-slate-400">{bookHeadings.mainTitle.id}</p>}
          </header>
        )}
        {blocks.length === 0 && <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-8 text-center text-sm text-slate-400">Workspace belum memiliki Card. Buka DATA → CREATE untuk membuat Card pertama.</div>}
        {blocks.length > 0 && showSharedBookPage && (
          <SharedBookPageView
            presentation={sharedPresentation}
            bookHeadings={bookHeadings}
            presentationState={activeSharedView}
            workspaceStyle={resolvedSharedWorkspaceStyle}
            playbackCursor={effectiveBookPlaybackCursor}
            focusTarget={focusTarget}
            contextualState={sharedWorkspaceContextualState}
            playableSegmentIds={bookPlayableSegmentIds}
            audioCoverageMap={audioCoverageMap}
            disabled={generationBusy}
            embedded
            onPlayDocument={onPlayDocument}
            onOpenCardAudioSettings={(!bookQaAudioDisabled || onOpenBookQaCardAudio) ? (cardId => {
              if (onOpenBookQaCardAudio) {
                onOpenBookQaCardAudio(cardId);
                return;
              }
              setBookAudioPanelBlockId(cardId);
            }) : null}
            onPlayCard={onPlayCard}
            onPlaySegment={onPlaySegment}
            onSelectContextualSegment={handleSelectSharedContextualSegment}
            onFollowContextualAudible={bookInteraction ? returnToBookPlayback : handleFollowSharedContextualAudible}
            onDismissContextualTarget={handleDismissSharedContextualTarget}
            renderCardActions={card => (!bookQaAudioDisabled || (
              onOpenBookQaCardAudio && bookHeadings?.cards[card.id]
            )) && (
              <button
                type="button"
                disabled={structuredSessionActive}
                onClick={() => {
                  if (onOpenBookQaCardAudio) {
                    onOpenBookQaCardAudio(card.id);
                    return;
                  }
                  announcePresentationOverlayOpen(OVERLAY_SOURCES.CARD_AUDIO);
                  setBookAudioPanelBlockId(card.id);
                }}
                className={`min-h-11 min-w-11 sm:min-h-8 sm:h-8 sm:min-w-0 sm:px-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:border-violet-300 dark:hover:border-violet-700 hover:text-violet-700 dark:hover:text-violet-300 text-[11px] font-semibold disabled:opacity-35 transition-colors inline-flex items-center justify-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                title="Card audio & voice overrides"
                aria-label="Open card audio controls"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="sr-only sm:not-sr-only">Audio</span>
              </button>
            )}
          />
        )}
        {blocks.length > 0 && !showSharedBookPage && blocks.map((block, index) => <StructuredPlayerCard
          key={block.id}
          block={block}
          bookHeading={bookHeadings?.cards[block.id]}
          index={index}
          isPlaying={isPlaying}
          isPaused={isPaused}
          speakingPart={speakingPart}
          playingContext={playingContext}
          playingScope={playingScope}
          playingIndex={playingIndex}
          isActiveCard={activeBlockId === block.id}
          isExpanded={expandedCardIds.has(block.id)}
          isFullRepresentation={effectiveRepresentationMode === 'full'}
          onToggleCardExpanded={onToggleCardExpanded}
          onEnsureCardExpanded={onEnsureCardExpanded}
          displayMode={displayMode}
          playbackChannelMode={playbackChannelMode}
          playbackPreferences={playbackPreferences}
          playbackOrder={playbackOrder}
          availableLocalVoices={availableLocalVoices}
          onCardPlaybackOrderChange={onCardPlaybackOrderChange}
          onPlayCard={onPlayCard}
          onPlaySegment={onPlaySegment}
          onPlaySegmentChannel={onPlaySegmentChannel}
          onPlayContinueFromSegment={onPlayContinueFromSegment}
          onStartFromSegment={onStartFromSegment}
          audioRuntimeStatusMap={audioRuntimeStatusMap}
          audioCoverageMap={audioCoverageMap}
          runtimeFullAudio={runtimeFullAudio}
          playbackSourceStatus={playbackSourceStatus}
          onAttachAudioFile={onAttachAudioFile}
          onRemoveAudioVariant={onRemoveAudioVariant}
          onGenerateAudio={onGenerateAudio}
          generationBusy={generationBusy}
          speakerVoiceMap={speakerVoiceMap}
          defaultTextVoiceName={defaultTextVoiceName}
          defaultMeaningVoiceName={defaultMeaningVoiceName}
          documentTree={documentTree}
          englishVoices={englishVoices}
          indonesianVoices={indonesianVoices}
          generationPreferences={generationPreferences}
          edgeGenerationVoices={edgeGenerationVoices}
          controlsBusy={controlsBusy}
          playbackBusy={structuredSessionActive}
          onCardVoiceChange={onCardVoiceChange}
          onSegmentVoiceChange={onSegmentVoiceChange}
          onApplyCardPlayerChanges={onApplyCardPlayerChanges}
          onCardDownloadVoiceChange={onCardDownloadVoiceChange}
          onCardDownloadModeChange={onCardDownloadModeChange}
          onSegmentDownloadVoiceChange={onSegmentDownloadVoiceChange}
          onSegmentDownloadModeChange={onSegmentDownloadModeChange}
          onPreviewTts={onPreviewTts}
          onGenerateCardAudio={onGenerateCardAudio}
          onGenerateSpeakerAudio={onGenerateSpeakerAudio}
          onCancelGeneration={onCancelGeneration}
          onExportSegmentAudio={onExportSegmentAudio}
          onExportCardZip={onExportCardZip}
          onExportFullCardAudio={onExportFullCardAudio}
          resetDisabled={resetDisabled}
          bookQaAudioDisabled={bookQaAudioDisabled}
          bookCoverageLabel={bookCoverageLabel}
          bookInteraction={readerBookInteraction}
          onOpenBookQaCardAudio={isBookBodyAudioCard(block) ? onOpenBookQaCardAudio : null}
          onResetCardAudioPreferences={onResetCardAudioPreferences}
          onResetSegmentAudioPreferences={onResetSegmentAudioPreferences}
          focusTarget={focusTarget}
          onFocusConsumed={onFocusConsumed}
          userNavigationRef={userNavigationRef}
          useSharedCardReader={useSharedCardReader}
          sharedCard={useSharedCardReader ? (sharedPresentation?.cardById?.[block.id] || null) : null}
          sharedWorkspace={useSharedCardReader ? (sharedPresentation?.workspace || null) : null}
          sharedPresentationState={useSharedCardReader ? effectiveSharedCardView : null}
          sharedReaderMode={useSharedCardReader ? sharedModeResolution.mode : null}
          sharedBilingualLayout={effectiveSharedCardView.bilingualLayout}
          sharedWorkspaceStyle={resolvedSharedWorkspaceStyle}
          sharedPlaybackCursor={sharedPlaybackCursor}
          sharedCardSelectionState={useSharedCardReader ? sharedSelectionStore.getCardSelectionState(block.id) : null}
          sharedContextualState={useSharedCardReader ? sharedWorkspaceContextualState : null}
          onSelectSharedCardUnit={useSharedCardReader ? sharedSelectionStore.selectCardUnit : null}
          onSelectSharedCardSegment={useSharedCardReader ? sharedSelectionStore.selectCardSegment : null}
          onFollowSharedCardAudible={useSharedCardReader ? (bookInteraction ? returnToBookPlayback : handleFollowSharedCardAudible) : null}
          onSelectSharedContextualSegment={useSharedCardReader ? handleSelectSharedContextualSegment : null}
          onFollowSharedContextualAudible={useSharedCardReader ? (bookInteraction ? returnToBookPlayback : handleFollowSharedContextualAudible) : null}
          onDismissSharedContextualTarget={useSharedCardReader ? handleDismissSharedContextualTarget : null}
          onSharedManualNavigate={useSharedCardReader ? markSharedUserNavigation : null}
          sentenceDetailsOpen={expandedSentenceListCardIds.has(block.id)}
          onToggleSentenceDetails={() => onToggleSentenceListExpanded(block.id)}
        />)}
        {!bookQaAudioDisabled && bookAudioPanelBlock && typeof document !== 'undefined' && createPortal(<TextStructuredCardAudioPanel
          documentTree={documentTree}
          block={bookAudioPanelBlock}
          englishVoices={englishVoices}
          indonesianVoices={indonesianVoices}
          defaultTextVoiceName={defaultTextVoiceName}
          defaultMeaningVoiceName={defaultMeaningVoiceName}
          generationPreferences={generationPreferences}
          edgeGenerationVoices={edgeGenerationVoices}
          playbackOrder={playbackOrder}
          availableLocalVoices={availableLocalVoices}
          cardCoverage={bookAudioPanelCoverage}
          audioCoverageMap={audioCoverageMap}
          runtimeFullAudio={runtimeFullAudio}
          playbackSourceStatus={playbackSourceStatus}
          generationRunning={generationBusy}
          disabled={structuredSessionActive || generationBusy}
          onClose={() => setBookAudioPanelBlockId(null)}
          onCardVoiceChange={onCardVoiceChange}
          onSegmentVoiceChange={onSegmentVoiceChange}
          onApplyCardPlayerChanges={onApplyCardPlayerChanges}
          onCardDownloadVoiceChange={onCardDownloadVoiceChange}
          onCardDownloadModeChange={onCardDownloadModeChange}
          onSegmentDownloadVoiceChange={onSegmentDownloadVoiceChange}
          onSegmentDownloadModeChange={onSegmentDownloadModeChange}
          onPreviewTts={onPreviewTts}
          onGenerateCardAudio={onGenerateCardAudio}
          onGenerateSpeakerAudio={onGenerateSpeakerAudio}
          onCancelGeneration={onCancelGeneration}
          onCardPlaybackOrderChange={onCardPlaybackOrderChange}
          onExportSegmentAudio={onExportSegmentAudio}
          onExportCardZip={onExportCardZip}
          onExportFullCardAudio={onExportFullCardAudio}
          resetDisabled={resetDisabled}
          onResetCardAudioPreferences={onResetCardAudioPreferences}
          onResetSegmentAudioPreferences={onResetSegmentAudioPreferences}
        />, document.body)}
      </div>
      </ReaderContent>
    </section>
    </WorkspaceReaderScrollContext.Provider>
    </SharedUnitPlaybackContext.Provider>
    </BookReaderInteractionContext.Provider>
  );
};

export default TextStructuredPlayer;
