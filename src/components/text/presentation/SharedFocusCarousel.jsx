import { BookReaderInteractionContext } from './BookReaderInteractionContext.js';
import { resolveBookStructuralFocus } from '../../../domain/text/bookReadingPreferencesDomain.js';
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Mousewheel } from 'swiper/modules';
import 'swiper/css';
import './sharedFocusCarousel.css';
import {
  DEFAULT_TEXT_WORKSPACE_STYLE_STATE,
  normalizeTextWorkspaceStyleState
} from '../../../domain/text/textCardPresentationStateDomain.js';
import SharedBilingualUnitsBody from './SharedBilingualUnitsBody.jsx';
import {
  IDLE_SHARED_CURSOR,
  buildUnitPreviewExcerpt,
  getSharedUnitTerms,
  isPrefersReducedMotion,
  resolveTurnSpeakerPresentation
} from './sharedCardPresentationUtils.js';
import {
  SHARED_SEMANTIC_COLORS,
  resolvePlaybackSemanticTone
} from './sharedDesignTokens.js';

const SWIPER_MODULES = [A11y, Mousewheel];
const SWIPER_A11Y_CONFIG = Object.freeze({
  enabled: true,
  containerRoleDescriptionMessage: 'carousel',
  slideRole: 'group',
  scrollOnFocus: false
});

const INNER_SCROLL = '[data-shared-focus-inner-scroll]';
const isCurrentSwiper = (ref, swiper) => Boolean(swiper && ref.current === swiper && !swiper.destroyed);
const canScrollVertically = (node, delta) => node && (delta < 0
  ? node.scrollTop > 2
  : delta > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 2);

const DRAG_THRESHOLD_PX = 6;
const DRAG_RELEASE_GUARD_MS = 180;

const useReducedMotionPreference = () => {
  const [reduced, setReduced] = useState(() => isPrefersReducedMotion());
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(media.matches === true);
    sync();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', sync);
      return () => media.removeEventListener('change', sync);
    }
    if (typeof media.addListener === 'function') {
      media.addListener(sync);
      return () => media.removeListener(sync);
    }
    return undefined;
  }, []);
  return reduced;
};

/**
 * Unified A5-B Nested 3D Focus Carousel backed by Swiper React (`swiper@14.4.0`).
 * Supports both `horizontal-focus` and `vertical-focus` orientations with:
 * - Three stable visual slots: Previous (reduced depth), Current (dominant fixed center),
 *   Next (reduced depth). At most 3 slides are ever visible (`|progress| < 1.35`).
 * - Honest 0 / 1 / 2 / 3 / 4+ Unit behavior: empty edge slots, `loop={false}`, no
 *   wrapping or duplicated Units.
 * - Bounded internal scrolling (`.prolingo-focus-inner-scroll`) for long content with
 *   clean gesture ownership between inner text scroll, carousel drag/wheel, and outer page.
 * - Strict drag-vs-tap guard so dragging/swiping never triggers accidental Tap to Play.
 * - Reduced-motion support (disables 3D tilt/transitions while keeping 3-slot clarity).
 */
export const SharedNestedFocusCarousel = ({
  orientation = 'horizontal-focus',
  card,
  units = [],
  workspace,
  speakerAppearanceMap,
  presentationState = null,
  bilingualLayout,
  workspaceStyle = DEFAULT_TEXT_WORKSPACE_STYLE_STATE,
  playbackCursor = IDLE_SHARED_CURSOR,
  focusSegmentId = null,
  contextualState = null,
  playableSegmentIds = null,
  audioCoverageMap = null,
  disabled = false,
  selection,
  onSelectUnit,
  onPlaySegment,
  onSelectContextualSegment = null,
  onFollowContextualAudible = null,
  onDismissContextualTarget = null,
  renderUnitHeader,
  isConsecutiveSpeakerTurn
}) => {
  const reading = useContext(BookReaderInteractionContext)?.reading;
  const groupedPlayback = reading && reading.level !== 'sentence';
  const isVertical = orientation === 'vertical-focus';
  const resolvedStyle = useMemo(
    () => normalizeTextWorkspaceStyleState(workspaceStyle),
    [workspaceStyle]
  );
  const reducedMotion = useReducedMotionPreference();
  const unitCount = units.length;
  const activeIndex = unitCount > 0
    ? Math.max(0, Math.min(unitCount - 1, selection?.selectedUnitIndex >= 0 ? selection.selectedUnitIndex : 0))
    : 0;
  const emptyEdgeSlots = unitCount === 0
    ? 'all'
    : unitCount === 1
      ? 'both'
      : activeIndex === 0
        ? 'previous'
        : activeIndex === unitCount - 1
          ? 'next'
          : 'none';

  const swiperRef = useRef(null);
  const activeSlideContentRef = useRef(null);
  const selectedUnitViewKeyRef = useRef(selection?.selectedUnitViewKey || null);
  const unitsRef = useRef(units);
  const onSelectUnitRef = useRef(onSelectUnit);
  const reducedMotionRef = useRef(reducedMotion);
  const synchronizingRef = useRef(false);
  const draggingRef = useRef(false);
  const pointerOriginRef = useRef(null);
  const dragReleaseTimerRef = useRef(null);
  const resizeTimerRef = useRef(null);
  const lastTrackSizeRef = useRef(0);
  const innerTouchStartRef = useRef(null);

  useLayoutEffect(() => {
    selectedUnitViewKeyRef.current = selection?.selectedUnitViewKey || null;
    unitsRef.current = units;
    onSelectUnitRef.current = onSelectUnit;
    reducedMotionRef.current = reducedMotion;
  }, [selection?.selectedUnitViewKey, units, onSelectUnit, reducedMotion]);

  useEffect(() => () => {
    window.clearTimeout(dragReleaseTimerRef.current);
    window.clearTimeout(resizeTimerRef.current);
  }, []);

  const applySlideDepth = useCallback((swiper, immediate = false) => {
    if (!swiper || swiper.destroyed || !swiper.slides?.length) return;
    const vertical = swiper.isVertical();
    const reduced = reducedMotionRef.current;
    const fallbackActive = typeof swiper.activeIndex === 'number' ? swiper.activeIndex : 0;

    for (let i = 0; i < swiper.slides.length; i += 1) {
      const slideEl = swiper.slides[i];
      if (!slideEl) continue;
      const rawProgress = Number.isFinite(slideEl.progress) ? slideEl.progress : (i - fallbackActive);
      const abs = Math.abs(rawProgress);
      const inner = slideEl.querySelector('.prolingo-focus-slide-inner');
      if (!inner) continue;

      // Swiper's measured progress can leave a tiny residual tilt at rest.
      const flatCenter = i === fallbackActive && abs < 0.005;
      const scale = 1 - Math.min(abs, 1) * 0.11;
      const tz = reduced ? 0 : -Math.min(abs, 1.5) * 64;
      let transform;
      if (flatCenter) {
        transform = 'none';
      } else if (reduced) {
        transform = `scale(${scale.toFixed(3)})`;
      } else if (vertical) {
        const rx = Math.max(-14, Math.min(14, rawProgress * 12));
        transform = `perspective(1100px) translate3d(0, 0, ${tz.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      } else {
        const ry = Math.max(-16, Math.min(16, rawProgress * -14));
        transform = `perspective(1100px) translate3d(0, 0, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }

      let opacity;
      let visibility;
      let pointerEvents;
      if (abs <= 1) {
        opacity = 1 - abs * 0.38;
        visibility = 'visible';
        pointerEvents = '';
      } else if (abs < 1.35) {
        opacity = Math.max(0, 0.62 * (1 - (abs - 1) / 0.35));
        visibility = 'visible';
        pointerEvents = 'none';
      } else {
        opacity = 0;
        visibility = 'hidden';
        pointerEvents = 'none';
      }

      if (immediate || reduced) {
        inner.style.transitionDuration = '0ms';
      }
      inner.style.transform = transform;
      inner.style.opacity = flatCenter ? '1' : opacity.toFixed(3);
      inner.toggleAttribute('data-focus-flat-center', flatCenter);
      slideEl.style.visibility = visibility;
      slideEl.style.pointerEvents = pointerEvents;
      slideEl.style.zIndex = String(Math.max(1, Math.round(10 - Math.min(abs, 5) * 2)));
    }
  }, []);

  const syncSwiperPosition = useCallback((swiper, index, duration = 0) => {
    if (!isCurrentSwiper(swiperRef, swiper)) return;
    synchronizingRef.current = true;
    try {
      swiper.update();
      swiper.slideTo(index, duration, false);
      if (!swiper.isVertical()) swiper.updateAutoHeight(duration ? 220 : 0);
      swiper.updateProgress();
      applySlideDepth(swiper, !duration);
    } finally {
      synchronizingRef.current = false;
    }
  }, [applySlideDepth]);

  const syncSwiperLayout = useCallback(swiper => {
    if (!isCurrentSwiper(swiperRef, swiper)) return;
    const selected = unitsRef.current.findIndex(unit => unit.viewKey === selectedUnitViewKeyRef.current);
    syncSwiperPosition(swiper, selected >= 0 ? selected : swiper.activeIndex);
  }, [syncSwiperPosition]);

  // The keyed Swiper initializes at the Reader selection. Later selections move that same instance.
  useLayoutEffect(() => {
    const swiper = swiperRef.current;
    if (!isCurrentSwiper(swiperRef, swiper) || swiper.activeIndex === activeIndex) return;
    syncSwiperPosition(swiper, activeIndex, reducedMotion ? 0 : 280);
  }, [activeIndex, reducedMotion, unitCount, isVertical, syncSwiperPosition]);

  const activeContextualSegmentId = contextualState?.target?.segmentId || null;

  // Recalculate layout cleanly when bilingual layout, Contextual target, Typography, or Workspace Style changes.
  useEffect(() => {
    const swiper = swiperRef.current;
    if (!isCurrentSwiper(swiperRef, swiper)) return undefined;
    const frame = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
      ? window.requestAnimationFrame(() => syncSwiperLayout(swiper))
      : null;
    return () => {
      if (frame !== null && typeof window !== 'undefined') window.cancelAnimationFrame(frame);
    };
  }, [
    unitCount,
    isVertical,
    bilingualLayout,
    presentationState?.readingLanguage,
    presentationState?.bilingualStyle,
    presentationState?.contextualPlacement,
    presentationState?.appearance?.primaryFontSize,
    presentationState?.appearance?.secondaryFontSize,
    presentationState?.appearance?.fontFamily,
    presentationState?.appearance?.lineHeight,
    presentationState?.appearance?.textSpacing,
    activeContextualSegmentId,
    resolvedStyle.textAlign,
    resolvedStyle.paragraphIndent,
    resolvedStyle.speakerLayout,
    resolvedStyle.showAccents,
    syncSwiperLayout
  ]);

  // Observe active slide height changes in horizontal mode (font reflow, viewport resize, bilingual switch).
  useEffect(() => {
    if (isVertical || unitCount === 0) return undefined;
    const swiper = swiperRef.current;
    const node = activeSlideContentRef.current;
    if (!isCurrentSwiper(swiperRef, swiper) || !node || typeof ResizeObserver !== 'function') return undefined;
    let timerId = null;
    const observer = new ResizeObserver(() => {
      if (timerId !== null) return;
      timerId = window.setTimeout(() => {
        timerId = null;
        if (!isCurrentSwiper(swiperRef, swiper)) return;
        swiper.updateAutoHeight(0);
        applySlideDepth(swiper, true);
      }, 0);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [activeIndex, isVertical, unitCount, applySlideDepth]);

  // Swiper's wheel listener runs at the track. Reserve native vertical scrolling before it
  // sees the event, even when React delegates its own listeners higher in the tree.
  const reserveInnerWheel = useCallback(event => {
    if (!event.ctrlKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)
      && canScrollVertically(event.target.closest?.(INNER_SCROLL), event.deltaY)) {
      event.stopImmediatePropagation();
    }
  }, []);

  const handleSwiperInit = useCallback(swiper => {
    swiperRef.current = swiper;
    lastTrackSizeRef.current = swiper.isVertical() ? swiper.el.clientHeight : swiper.el.clientWidth;
    swiper.el.addEventListener('wheel', reserveInnerWheel, { capture: true, passive: true });
    syncSwiperPosition(swiper, activeIndex);
  }, [activeIndex, reserveInnerWheel, syncSwiperPosition]);

  const handleSwiperDestroy = useCallback(swiper => {
    swiper.el?.removeEventListener('wheel', reserveInnerWheel, true);
    if (swiperRef.current !== swiper) return;
    swiperRef.current = null;
    window.clearTimeout(resizeTimerRef.current);
    window.clearTimeout(dragReleaseTimerRef.current);
    draggingRef.current = false;
    pointerOriginRef.current = null;
    innerTouchStartRef.current = null;
  }, [reserveInnerWheel]);

  const scheduleDragRelease = useCallback(() => {
    window.clearTimeout(dragReleaseTimerRef.current);
    dragReleaseTimerRef.current = window.setTimeout(() => {
      draggingRef.current = false;
    }, DRAG_RELEASE_GUARD_MS);
  }, []);

  const handleSliderFirstMove = useCallback(swiper => {
    if (!isCurrentSwiper(swiperRef, swiper)) return;
    draggingRef.current = true;
    window.clearTimeout(dragReleaseTimerRef.current);
  }, []);

  const handleTouchEnd = useCallback(swiper => {
    if (isCurrentSwiper(swiperRef, swiper) && draggingRef.current) scheduleDragRelease();
  }, [scheduleDragRelease]);

  const handleSetTranslate = useCallback(swiper => {
    if (isCurrentSwiper(swiperRef, swiper)) applySlideDepth(swiper, true);
  }, [applySlideDepth]);

  const handleSetTransition = useCallback((swiper, duration) => {
    if (!isCurrentSwiper(swiperRef, swiper) || !swiper.slides?.length) return;
    const ms = reducedMotionRef.current ? 0 : Math.max(0, Number(duration) || 0);
    for (let i = 0; i < swiper.slides.length; i += 1) {
      const inner = swiper.slides[i]?.querySelector('.prolingo-focus-slide-inner');
      if (inner) inner.style.transitionDuration = `${ms}ms`;
    }
  }, []);

  const handleProgress = useCallback(swiper => {
    if (isCurrentSwiper(swiperRef, swiper)) applySlideDepth(swiper, false);
  }, [applySlideDepth]);

  const handleSlideChange = useCallback(swiper => {
    if (!isCurrentSwiper(swiperRef, swiper) || synchronizingRef.current) return;
    applySlideDepth(swiper, false);
    const nextUnit = unitsRef.current[swiper.activeIndex];
    if (nextUnit && nextUnit.viewKey !== selectedUnitViewKeyRef.current) {
      selectedUnitViewKeyRef.current = nextUnit.viewKey;
      onSelectUnitRef.current?.(nextUnit.viewKey);
    }
  }, [applySlideDepth]);

  const handleSlideChangeTransitionEnd = useCallback(swiper => {
    if (!isCurrentSwiper(swiperRef, swiper)) return;
    if (!swiper.isVertical()) swiper.updateAutoHeight(0);
    applySlideDepth(swiper, true);
  }, [applySlideDepth]);

  const handleResize = useCallback(swiper => {
    if (!isCurrentSwiper(swiperRef, swiper)) return;
    const nextSize = swiper.isVertical() ? swiper.el.clientHeight : swiper.el.clientWidth;
    if (!nextSize || Math.abs(nextSize - lastTrackSizeRef.current) <= 1) return;
    lastTrackSizeRef.current = nextSize;
    window.clearTimeout(resizeTimerRef.current);
    resizeTimerRef.current = window.setTimeout(() => syncSwiperLayout(swiper), 0);
  }, [syncSwiperLayout]);

  const handleTrackKeyDown = useCallback(event => {
    const swiper = swiperRef.current;
    if (!isCurrentSwiper(swiperRef, swiper) || unitsRef.current.length < 2 || event.defaultPrevented
      || !swiper.el.contains(event.target)
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || event.target.closest?.('input, select, textarea, [contenteditable]')) return;

    const vertical = swiper.isVertical();
    const direction = event.key === (vertical ? 'ArrowDown' : 'ArrowRight') ? 1
      : event.key === (vertical ? 'ArrowUp' : 'ArrowLeft') ? -1 : 0;
    if (!direction || (vertical && canScrollVertically(event.target.closest?.(INNER_SCROLL), direction))) return;
    event.preventDefault();
    if (direction > 0) swiper.slideNext();
    else swiper.slidePrev();
  }, []);

  // Shell-level pointer drag detection to guarantee no accidental Tap to Play after drag/swipe.
  const handleShellPointerDown = useCallback(event => {
    pointerOriginRef.current = { x: event.clientX, y: event.clientY };
  }, []);

  const handleShellPointerMove = useCallback(event => {
    const origin = pointerOriginRef.current;
    if (!origin) return;
    const dx = event.clientX - origin.x;
    const dy = event.clientY - origin.y;
    if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      draggingRef.current = true;
      window.clearTimeout(dragReleaseTimerRef.current);
    }
  }, []);

  const handleShellPointerUp = useCallback(() => {
    pointerOriginRef.current = null;
    if (draggingRef.current) scheduleDragRelease();
  }, [scheduleDragRelease]);

  const handleShellClickCapture = useCallback(event => {
    if (draggingRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  const handleInnerTouchStart = useCallback(event => {
    const touch = event.touches?.[0];
    if (!touch) return;
    innerTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const handleInnerTouchMove = useCallback(event => {
    const el = event.currentTarget;
    const origin = innerTouchStartRef.current;
    const touch = event.touches?.[0];
    if (!el || !origin || !touch || el.scrollHeight <= el.clientHeight + 2) return;
    const dx = touch.clientX - origin.x;
    const dy = touch.clientY - origin.y;
    if (Math.abs(dy) <= Math.abs(dx)) return;
    if (dy < 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 2) {
      event.stopPropagation();
    } else if (dy > 0 && el.scrollTop > 2) {
      event.stopPropagation();
    }
  }, []);

  const safePlaySegment = useCallback((segmentId, channel) => {
    if (draggingRef.current) return;
    onPlaySegment?.(segmentId, channel);
  }, [onPlaySegment]);

  const handlePeekClick = useCallback(unitViewKey => {
    if (draggingRef.current) return;
    onSelectUnit?.(unitViewKey);
  }, [onSelectUnit]);

  const cardTerms = getSharedUnitTerms(card);

  if (unitCount === 0) {
    return (
      <div
        className="prolingo-focus-shell prolingo-focus-empty-stage rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-6 text-center"
        data-shared-focus-carousel="true"
        data-shared-focus-carousel-engine="swiper"
        data-shared-focus-orientation={orientation}
        data-shared-part-layout={orientation}
        data-shared-focus-empty="true"
        data-shared-focus-slot-empty="all"
      >
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          No {cardTerms.plural} yet.
        </p>
      </div>
    );
  }

  return (
    <div
      className="prolingo-focus-shell"
      data-shared-focus-carousel="true"
      data-shared-focus-horizontal-shell={!isVertical ? 'true' : undefined}
      data-shared-focus-vertical-shell={isVertical ? 'true' : undefined}
      data-shared-focus-carousel-engine="swiper"
      data-shared-focus-orientation={orientation}
      data-shared-focus-single-unit={unitCount === 1 ? 'true' : undefined}
      data-shared-focus-slot-empty={emptyEdgeSlots}
      data-shared-focus-reduced-motion={reducedMotion ? 'true' : 'false'}
      onPointerDown={handleShellPointerDown}
      onPointerMove={handleShellPointerMove}
      onPointerUp={handleShellPointerUp}
      onPointerCancel={handleShellPointerUp}
      onClickCapture={handleShellClickCapture}
      onKeyDown={handleTrackKeyDown}
    >
      <Swiper
        key={isVertical ? 'vertical-focus' : 'horizontal-focus'}
        modules={SWIPER_MODULES}
        a11y={SWIPER_A11Y_CONFIG}
        direction={isVertical ? 'vertical' : 'horizontal'}
        className={`prolingo-focus-swiper ${isVertical ? 'prolingo-focus-swiper-vertical' : 'prolingo-focus-swiper-horizontal'} ${unitCount === 1 ? 'prolingo-focus-swiper-single-unit' : ''}`}
        initialSlide={activeIndex}
        runCallbacksOnInit={false}
        centeredSlides
        roundLengths
        slidesPerView="auto"
        spaceBetween={isVertical ? 14 : 12}
        autoHeight={!isVertical}
        loop={false}
        autoplay={false}
        speed={reducedMotion ? 0 : 280}
        threshold={8}
        longSwipesRatio={0.22}
        grabCursor={unitCount > 1}
        simulateTouch={unitCount > 1}
        allowTouchMove={unitCount > 1}
        preventClicks
        preventClicksPropagation
        watchSlidesProgress
        mousewheel={{
          enabled: unitCount > 1,
          forceToAxis: true,
          releaseOnEdges: true,
          thresholdDelta: 18,
          sensitivity: 0.8
        }}
        observer
        observeParents
        resizeObserver
        onSwiper={handleSwiperInit}
        onBeforeDestroy={handleSwiperDestroy}
        tabIndex={unitCount > 1 ? 0 : undefined}
        onSliderFirstMove={handleSliderFirstMove}
        onTouchEnd={handleTouchEnd}
        onSetTranslate={handleSetTranslate}
        onSetTransition={handleSetTransition}
        onProgress={handleProgress}
        onSlideChange={handleSlideChange}
        onSlideChangeTransitionEnd={handleSlideChangeTransitionEnd}
        onResize={handleResize}
        data-shared-part-layout={orientation}
        data-shared-focus-orientation={orientation}
        data-shared-part-track={isVertical ? 'vertical' : 'horizontal'}
        aria-label={`${isVertical ? 'Vertical' : 'Horizontal'} ${cardTerms.plural} focus carousel`}
      >
        {units.map((unit, unitIndex) => {
          const isSelected = unit.viewKey === selection?.selectedUnitViewKey || (unitCount === 1 && unitIndex === 0);
          const isAudible = unit.viewKey === selection?.audibleUnitViewKey;
          const slot = unitIndex === activeIndex
            ? 'current'
            : unitIndex === activeIndex - 1
              ? 'previous'
              : unitIndex === activeIndex + 1
                ? 'next'
                : 'hidden';
          const isHiddenSlot = slot === 'hidden';
          const segCount = unit.segments?.length || 0;
          const isTurn = unit.kind === 'turn';
          const playbackTone = resolvePlaybackSemanticTone({
            state: playbackCursor?.state,
            channel: playbackCursor?.channel
          });
          const focusSurface = isTurn
            ? SHARED_SEMANTIC_COLORS.conversation.focusRing
            : SHARED_SEMANTIC_COLORS.paragraph.focusRing;
          const speakerInfo = isTurn
            ? resolveTurnSpeakerPresentation({ unit, appearanceMap: speakerAppearanceMap })
            : null;
          const repeated = isConsecutiveSpeakerTurn
            ? isConsecutiveSpeakerTurn(units, unitIndex, speakerAppearanceMap)
            : false;
          const excerpt = !isSelected ? buildUnitPreviewExcerpt(unit, presentationState || bilingualLayout, 180) : '';
          const peekFocus = !isSelected && resolveBookStructuralFocus(reading, playbackCursor, card.id, unit.id);
          const playbackRail = playbackCursor?.channel === 'meaning' ? SHARED_SEMANTIC_COLORS.id.unitRail : SHARED_SEMANTIC_COLORS.en.unitRail;
          const peekAccentBorder = !isSelected && resolvedStyle.showAccents
            ? peekFocus ? `border-l-4 ${playbackRail}`
              : isTurn
                ? `border-l-4 ${isAudible ? speakerInfo.palette.rail : speakerInfo.palette.railMuted}`
                : 'border-l-4 border-l-teal-400/55 dark:border-l-teal-600/55'
            : '';

          return (
            <SwiperSlide
              key={unit.viewKey}
              inert={isHiddenSlot || undefined}
              aria-hidden={!isSelected ? 'true' : undefined}
              data-shared-part-slide={unit.viewKey}
              data-shared-part-slide-unit-id={unit.id || undefined}
              data-shared-part-slide-index={unitIndex}
              data-shared-focus-slot={slot}
              data-shared-part-neighbor={slot === 'previous' || slot === 'next' ? slot : undefined}
              data-shared-part-focused={isSelected ? unit.viewKey : undefined}
              data-shared-part-focused-unit-id={isSelected ? (unit.id || undefined) : undefined}
              data-shared-part-active={isSelected ? 'true' : undefined}
              data-shared-part-audible={isAudible ? 'true' : undefined}
              data-shared-turn-speaker-palette={speakerInfo?.palette?.id || undefined}
              style={isHiddenSlot ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
            >
              <div
                ref={isSelected ? activeSlideContentRef : null}
                className={`prolingo-focus-slide-inner rounded-xl border ${peekAccentBorder} ${
                  isSelected
                    ? ((isAudible || selection?.isCardPrecisionPlaying) && !groupedPlayback
                        ? `${playbackTone.cardActive} bg-white dark:bg-slate-900/95 p-3.5 sm:p-5`
                        : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-3.5 sm:p-5')
                    : `${isVertical && slot === 'previous' ? 'justify-end' : ''} ${
                        isAudible
                          ? `${playbackTone.border} ${playbackTone.bgSoft} p-3 sm:p-4 cursor-pointer select-none`
                          : 'border-slate-200/80 dark:border-slate-800/90 bg-slate-50/75 dark:bg-slate-950/45 p-3 sm:p-4 cursor-pointer select-none'
                      }`
                }`}
              >
                {isSelected ? (
                  <>
                    <div className="mb-2 pb-1.5 border-b border-slate-100/90 dark:border-slate-800/75 flex flex-wrap items-center justify-between gap-2 shrink-0">
                      {renderUnitHeader({
                        unit,
                        unitIndex,
                        totalUnits: unitCount,
                        rolePrefix: unitCount > 1 ? 'Focused' : null,
                        segCount,
                        isAudible,
                        isRepeatedSpeaker: repeated,
                        emphasize: true,
                        showSpeakerInHeader: false
                      })}
                    </div>
                    <div
                      className="prolingo-focus-inner-scroll custom-scrollbar pr-1"
                      data-shared-focus-inner-scroll="true"
                      onTouchStart={handleInnerTouchStart}
                      onTouchMove={handleInnerTouchMove}
                    >
                      <SharedBilingualUnitsBody
                        card={card}
                        unitsOverride={[unit]}
                        workspace={workspace}
                        speakerAppearanceMap={speakerAppearanceMap}
                        presentationState={presentationState}
                        bilingualLayout={bilingualLayout}
                        readerMode="focus"
                        workspaceStyle={resolvedStyle}
                        playbackCursor={playbackCursor}
                        focusSegmentId={focusSegmentId}
                        contextualState={contextualState}
                        playableSegmentIds={playableSegmentIds}
                        audioCoverageMap={audioCoverageMap}
                        disabled={disabled}
                        forceSectionHeaders={isTurn}
                        onPlaySegment={safePlaySegment}
                        onSelectContextualSegment={onSelectContextualSegment}
                        onFollowContextualAudible={onFollowContextualAudible}
                        onDismissContextualTarget={onDismissContextualTarget}
                      />
                    </div>
                  </>
                ) : (
                  <div
                    role="presentation"
                    tabIndex={-1}
                    onClick={() => handlePeekClick(unit.viewKey)}
                    data-shared-part-focus={unit.viewKey}
                    data-shared-part-focus-unit-id={unit.id || undefined}
                    data-shared-focus-peek="true"
                    className={`w-full text-left space-y-1.5 rounded-xl overflow-hidden ${isVertical && slot === 'previous' ? 'mt-auto' : ''}`}
                  >
                    <div className="pb-1 border-b border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-1.5">
                      {renderUnitHeader({
                        unit,
                        unitIndex,
                        totalUnits: unitCount,
                        rolePrefix: slot === 'previous' ? 'Previous' : slot === 'next' ? 'Next' : null,
                        segCount,
                        isAudible,
                        isRepeatedSpeaker: repeated,
                        emphasize: false,
                        showSpeakerInHeader: isTurn
                      })}
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-300 shrink-0">
                        Focus
                      </span>
                    </div>
                    <p className={`text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line break-words ${isVertical ? 'line-clamp-2' : 'line-clamp-4'}`}>
                      {excerpt || `Empty ${getSharedUnitTerms(unit).lower} — no sentences yet.`}
                    </p>
                  </div>
                )}
              </div>
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
};

export const SharedHorizontalFocusCarousel = props => (
  <SharedNestedFocusCarousel {...props} orientation="horizontal-focus" />
);

export const SharedVerticalScrollFocusView = ({ onNavigateUnit, onSelectUnit, ...props }) => (
  <SharedNestedFocusCarousel
    {...props}
    orientation="vertical-focus"
    onSelectUnit={onSelectUnit || onNavigateUnit}
  />
);

export default SharedNestedFocusCarousel;
