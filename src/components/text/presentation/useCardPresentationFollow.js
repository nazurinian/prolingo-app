import { useCallback, useEffect, useRef } from 'react';
import { useWorkspaceReaderScroll } from './useWorkspaceReaderScroll.js';


export function audibleTarget(root, cursor) {
  if (!root || !cursor) return null;
  if (cursor.heading?.slot === 'mainTitle') return root.querySelector('[data-book-main-title]');
  const card = findCardElement(root, cursor.cardId);
  if (!card) return null;
  const segment = cursor.precision === 'segment' && findSegmentTarget({
    rootNode: root, cardEl: card, segmentId: cursor.segmentId, preferredChannel: cursor.channel
  });
  const id = escapeSelectorValue(cursor.unitId);
  const unit = cursor.unitId && card.querySelector(`[data-shared-unit-id="${id}"],[data-shared-part-slide-unit-id="${id}"],[data-shared-segment-focus-unit-id="${id}"]`);
  const flow = cursor.precision === 'card' && cursor.channel && card.querySelector(`[data-shared-card-flow="${escapeSelectorValue(cursor.channel)}"]`);
  return [segment, unit, flow, card].find(node => node?.getBoundingClientRect?.().height > 0) || null;
}

export function revealAudibleTarget(root, cursor, scroll, entry, origin = 'playback') {
  const target = audibleTarget(root, cursor);
  if (!target || target.closest('[data-shared-part-slide][aria-hidden="true"]')) return;
  const inner = target.closest('[data-shared-focus-inner-scroll="true"]');
  if (inner && inner !== target) {
    const frame = inner.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    if (rect.top < frame.top || rect.bottom > frame.bottom) {
      inner.scrollTo({top: inner.scrollTop + rect.top - frame.top - Math.max(0,(frame.height - rect.height)/3), behavior:'instant'});
    }
  }
  return scroll.reveal({ target, origin, block: entry ? 'entry' : 'nearest' });
}

const USER_NAVIGATION_GRACE_MS = 1800;
const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);

const escapeSelectorValue = value => {
  const raw = String(value ?? '');
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(raw);
  return raw.replace(/["\\]/g, '\\$&');
};

const findCardElement = (rootNode, cardId) => {
  if (!rootNode || !cardId) return null;
  const escaped = escapeSelectorValue(cardId);
  return (
    rootNode.querySelector(`[data-shared-card-id="${escaped}"]`)
    || rootNode.querySelector(`[data-text-player-card="${escaped}"]`)
  );
};

const findSegmentTarget = ({ rootNode, cardEl, segmentId, preferredChannel = null }) => {
  const scope = cardEl || rootNode;
  if (!scope || !segmentId) return null;
  const escaped = escapeSelectorValue(segmentId);
  if (preferredChannel) {
    const channelSpecific = scope.querySelector(
      `[data-text-player-segment="${escaped}"][data-shared-card-channel="${escapeSelectorValue(preferredChannel)}"]`
    );
    if (channelSpecific) return channelSpecific;
  }
  return scope.querySelector(`[data-text-player-segment="${escaped}"]`);
};

/**
 * Single Workspace-level automatic page-scroll owner. Coordinates search reveal
 * and passive playback viewport following without stealing keyboard focus,
 * mutating reading selection, or fighting manual browsing across open Cards.
 *
 * The 1,800 ms grace window regulates viewport scroll motion ONLY, never
 * Unit/Segment selection ownership.
 */
export const useCardPresentationFollow = ({
  rootRef,
  enabled = true,
  workspaceId = null,
  workspaceKey = workspaceId,
  focusTarget = null,
  cursor = null,
  followScrollBlocked = false,
  lastUserNavigationAt = 0,
  onUserNavigation = null,
  onEnsureCardExpanded = null,
  onFocusConsumed = null
}) => {
  const internalNavRef = useRef(0);
  const lastRevealedCardIdRef = useRef(null);

  const markUserNavigation = useCallback(() => {
    const now = Date.now();
    internalNavRef.current = now;
    onUserNavigation?.(now);
  }, [onUserNavigation]);

  const resetUserNavigationGrace = useCallback(() => {
    internalNavRef.current = 0;
  }, []);

  const handleKeyDownNavigation = useCallback(event => {
    if (NAV_KEYS.has(event?.key)) {
      const now = Date.now();
      internalNavRef.current = now;
      onUserNavigation?.(now);
    }
  }, [onUserNavigation]);

  const scroll = useWorkspaceReaderScroll({
    rootRef,
    workspaceKey,
    enabled,
    onUserNavigation: markUserNavigation
  });
  useEffect(() => {
    internalNavRef.current = 0;
    lastRevealedCardIdRef.current = null;
  }, [workspaceKey]);

  useEffect(() => {
    if (!enabled || !rootRef?.current || !workspaceId || focusTarget?.documentId !== workspaceId) return undefined;
    if (!focusTarget?.blockId) {
      const cancelReveal = scroll.reveal({ origin: 'search' });
      const timer = window.setTimeout(() => onFocusConsumed?.(focusTarget?.nonce), 1000);
      return () => {
        window.clearTimeout(timer);
        cancelReveal?.();
      };
    }

    onEnsureCardExpanded?.(focusTarget.blockId);
    let cancelReveal;
    const frame = window.requestAnimationFrame(() => {
      const cardEl = findCardElement(rootRef.current, focusTarget.blockId);
      const target = focusTarget.segmentId
        ? findSegmentTarget({ rootNode: rootRef.current, cardEl, segmentId: focusTarget.segmentId })
        : cardEl;
      if (!target && !cardEl) return;
      const focusCarousel = target?.closest('[data-shared-focus-carousel="true"], [data-shared-part-track="horizontal"]');
      cancelReveal = scroll.reveal({
        target: focusCarousel ? (cardEl || focusCarousel) : (target || cardEl),
        origin: 'search',
        block: focusCarousel ? 'start' : 'center'
      });
    });
    const timer = window.setTimeout(() => onFocusConsumed?.(focusTarget?.nonce), 1400);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      cancelReveal?.();
    };
  }, [
    enabled,
    rootRef,
    scroll,
    workspaceId,
    workspaceKey,
    focusTarget?.documentId,
    focusTarget?.blockId,
    focusTarget?.segmentId,
    focusTarget?.nonce,
    onEnsureCardExpanded,
    onFocusConsumed
  ]);

  const cursorState = cursor?.state || 'idle';
  const cursorCardId = cursor?.cardId || null;
  const cursorSession = cursor?.sessionId;
  const cursorUnitId = cursor?.unitId || null;
  const cursorSegmentId = cursor?.segmentId || null;
  const cursorChannel = cursor?.channel || null;
  const cursorPrecision = cursor?.precision || 'none';

  useEffect(() => {
    if (!enabled || followScrollBlocked || !rootRef?.current || cursorState !== 'playing' || !cursorCardId) return undefined;
    if (workspaceId && focusTarget?.documentId === workspaceId && focusTarget?.blockId) return undefined;
    const lastNav = Math.max(internalNavRef.current || 0, lastUserNavigationAt || 0);
    if (!cursor?.continuousPresentation && lastNav && Date.now() - lastNav < USER_NAVIGATION_GRACE_MS) return undefined;

    const entry = lastRevealedCardIdRef.current !== cursorCardId;
    lastRevealedCardIdRef.current = cursorCardId;
    return revealAudibleTarget(rootRef.current, {
      cardId: cursorCardId, unitId: cursorUnitId, segmentId: cursorSegmentId,
      precision: cursorPrecision, channel: cursorChannel
    }, scroll, entry);
  }, [
    enabled,
    followScrollBlocked,
    rootRef,
    scroll,
    workspaceId,
    workspaceKey,
    focusTarget?.documentId,
    focusTarget?.blockId,
    cursorCardId,
    cursorSession,
    cursor?.continuousPresentation,
    cursorUnitId,
    cursorSegmentId,
    cursorChannel,
    cursorPrecision,
    cursorState,
    lastUserNavigationAt
  ]);

  return {
    scroll,
    markUserNavigation,
    resetUserNavigationGrace,
    handleKeyDownNavigation
  };
};

export default useCardPresentationFollow;
