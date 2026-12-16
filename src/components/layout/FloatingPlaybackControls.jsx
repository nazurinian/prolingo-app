import React, { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LocateFixed, SlidersHorizontal, X } from 'lucide-react';
import { PlaybackViewport } from '../../hooks/usePlaybackViewport.js';
import { readingBounds, returnNeeded, tableParking, adaptiveOffset } from '../../services/navigation/readingGeometry.js';
import { useViewDestination } from '../../services/navigation/appNavigation.js';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';
import { resolveSafeScrollContainer } from '../text/presentation/sharedCardPresentationUtils.js';
import { OVERLAY_SOURCES, announcePresentationOverlayOpen, subscribeOtherPresentationOverlayOpen } from '../text/presentation/sharedOverlayCoordinator.js';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

function needsReturn(view, table, shown) {
  if (view.id == null) return false;
  if (view.returnToWorkspace) return true;
  if (!view.visible) return false;
  const { index, stride, listContainerRef, isMobile } = view.table;
  const root = table ? listContainerRef.current : view.reader.current?.root;
  if (!root?.isConnected) return false;
  const viewport = table ? (isMobile ? window : root) : resolveSafeScrollContainer(root) || window;
  const element = viewport === window ? document.scrollingElement : viewport;
  const zone = readingBounds(viewport, table ? 0 : 12);
  if (table) {
    const rows = root.querySelector('[data-table-rows]');
    if (!rows || index < 0) return false;
    const top = rows.getBoundingClientRect().top + index * stride;
    const destination = tableParking({list:root, isMobile, index, stride, inset:isMobile ? zone.top : 0});
    return Math.abs(destination - element.scrollTop) > 2 &&
      returnNeeded({top, bottom:top+stride, height:stride}, zone, shown);
  }
  if (view.reader.current?.concealed) return true;
  const node = view.reader.current?.target();
  if (!node) return false;
  if (node.closest('[data-shared-part-slide][aria-hidden="true"]')) return true;
  const rect = node.getBoundingClientRect();
  const inner = node.closest('[data-shared-focus-inner-scroll="true"]');
  if (inner && inner !== node && returnNeeded(rect, inner.getBoundingClientRect(), shown)) return true;
  if (!returnNeeded(rect, zone, shown)) return false;
  const desired = element.scrollTop + adaptiveOffset(rect, zone, true);
  return Math.abs(Math.max(0, Math.min(element.scrollHeight-element.clientHeight, desired)) - element.scrollTop) > 2;
}

export default function FloatingPlaybackControls({ table, mobile, sidebar, expanded, bookOpen, toggleBook, speed, children }) {
  const view = useContext(PlaybackViewport);
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const trigger = useRef(null);
  const panel = useRef(null);
  const shown = useRef(false);
  const latest = useRef(view);
  const refresh = useRef(null);
  React.useLayoutEffect(() => {
    latest.current = view;
    refresh.current?.();
  }, [view]);
  const quick = table ? open : bookOpen;
  const openTable = () => {
    announcePresentationOverlayOpen(OVERLAY_SOURCES.QUICK_AUDIO);
    setOpen(true);
  };
  useViewDestination('quick', openTable, table && !sidebar && !view?.running);
  useEffect(() => { if (sidebar || view?.running) setOpen(false); }, [sidebar, view?.running]);
  usePresentationOverlayFocus({open, panelRef:panel, kind:'quick', onClose:()=>setOpen(false), returnFocus:()=>trigger.current});
  useEffect(() => open ? subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.QUICK_AUDIO,()=>setOpen(false)) : undefined,[open]);

  const canReturn = Boolean(!sidebar && (view?.visible || view?.returnToWorkspace) && show && !quick);
  const canQuick = Boolean(!sidebar && !view?.running);
  const baseClearance = mobile ? 12 : 14;
  const [bottomPx, setBottomPx] = useState(() => (mobile ? 108 : 74) + baseClearance);

  React.useLayoutEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const syncPosition = () => {
      const visual = window.visualViewport;
      const vvBottom = visual
        ? Math.max(0, Math.round(window.innerHeight - (visual.offsetTop + visual.height)))
        : 0;
      document.documentElement.style.setProperty('--prolingo-vv-bottom', `${vvBottom}px`);
      const playerNode = document.querySelector('[data-global-player]');
      const playerHeight = playerNode
        ? Math.ceil(playerNode.getBoundingClientRect().height)
        : (mobile ? 108 : 74);
      const headerNode = document.querySelector('[data-app-header]');
      const headerRect = headerNode?.getBoundingClientRect();
      const headerBottom = headerRect && headerRect.bottom > 0 ? Math.ceil(headerRect.bottom) : 0;
      const visibleTop = visual ? Math.max(0, Math.ceil(visual.offsetTop)) : 0;
      const stackHeight = canReturn && canQuick ? 96 : 44;
      const desired = playerHeight + vvBottom + baseClearance;
      const maxAllowed = Math.max(
        baseClearance,
        Math.round(window.innerHeight - (Math.max(visibleTop, headerBottom) + 12 + stackHeight))
      );
      const next = Math.min(desired, maxAllowed);
      setBottomPx(prev => (prev === next ? prev : next));
    };
    syncPosition();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(syncPosition) : null;
    for (const node of [document.querySelector('[data-global-player]'), document.querySelector('[data-app-header]')]) {
      if (node && observer) observer.observe(node);
    }
    window.addEventListener('resize', syncPosition);
    window.visualViewport?.addEventListener('resize', syncPosition);
    window.visualViewport?.addEventListener('scroll', syncPosition);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', syncPosition);
      window.visualViewport?.removeEventListener('resize', syncPosition);
      window.visualViewport?.removeEventListener('scroll', syncPosition);
      document.documentElement.style.removeProperty('--prolingo-vv-bottom');
    };
  }, [mobile, expanded, sidebar, canReturn, canQuick, baseClearance]);

  useEffect(() => {
    if (!view) return;
    let timer;
    const list = view.table.listContainerRef.current;

    const measure = () => {
      const next = needsReturn(latest.current, table, shown.current);
      shown.current = next;
      setShow(next);
    };
    const settle = () => {
      clearTimeout(timer);
      timer = setTimeout(measure, 90);
    };
    refresh.current = settle;
    const resize = new ResizeObserver(settle);
    for (const node of [table ? list : view.reader.current?.root, document.querySelector('[data-global-player]')]) {
      if (node) resize.observe(node);
    }
    window.addEventListener('scroll',settle,true);
    window.addEventListener('transitionend',settle,true);
    window.visualViewport?.addEventListener('resize',settle);
    settle();
    return () => {
      clearTimeout(timer);
      refresh.current = null;
      resize.disconnect();
      window.removeEventListener('scroll',settle,true);
      window.removeEventListener('transitionend',settle,true);
      window.visualViewport?.removeEventListener('resize',settle);
    };
  }, [view?.id, view?.visible, table, mobile]);

  if (!view) return null;
  const circle = (visible, active = false) => `inline-flex shrink-0 h-11 w-11 items-center justify-center rounded-full border shadow-md
    motion-safe:transition-[opacity,transform,background-color,border-color] duration-[220ms] ease-out motion-reduce:transition-none
    ${active
      ? 'border-indigo-600 bg-indigo-600 text-white'
      : 'border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-indigo-600 dark:text-indigo-300 hover:border-indigo-400'}
    ${visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'} ${SHARED_CONTROL_TOKENS.focusRing}`;
  const controls = (
    <div
      data-floating-playback-controls=""
      className="fixed z-30 flex flex-col items-center gap-2 pointer-events-none motion-safe:transition-[bottom] duration-[220ms] ease-out motion-reduce:transition-none"
      style={{
        bottom: `${bottomPx}px`,
        right: mobile
          ? 'max(0.875rem, env(safe-area-inset-right, 0px))'
          : 'max(1.25rem, env(safe-area-inset-right, 0px))'
      }}
    >
      <button type="button" aria-label="Return to Playing" title="Return to Playing"
        disabled={!canReturn} aria-hidden={!canReturn}
        className={`${circle(canReturn)} ${canReturn && !canQuick ? 'translate-y-[52px]' : 'translate-y-0'}`}
        onClick={e=>{
          if (e.detail === 0) document.querySelector('[data-global-player] button[aria-label$="playback"]:not(:disabled)')?.focus({preventScroll:true});
          setShow(false);
          shown.current = false;
          if (view.returnToWorkspace) view.returnToWorkspace();
          else view.resume();
        }}><LocateFixed aria-hidden="true" size={21}/></button>
      <button type="button" ref={trigger} aria-label="Quick Audio" aria-expanded={quick}
        disabled={!canQuick} aria-hidden={!canQuick}
        data-book-qa-quick-audio-trigger={table ? undefined : mobile ? 'mobile' : 'desktop'}
        title={table ? 'Quick Audio' : speed === 'Choose audio' ? 'Quick Audio - Choose audio' : `Quick Audio (${speed})`}
        onClick={table ? openTable : toggleBook} className={circle(canQuick, quick)}>
        <SlidersHorizontal aria-hidden="true" size={20}/>
      </button>
    </div>
  );
  return <>
    {controls}
    {open && createPortal(<>
      <button type="button" tabIndex={-1} aria-label="Close Quick Audio" className="fixed inset-0 z-[80] bg-slate-950/35" onClick={()=>setOpen(false)}/>
      <section role="dialog" aria-modal="true" aria-label="Quick Audio" ref={panel} tabIndex={-1}
        style={{
          bottom: `calc(var(--prolingo-player-height, ${mobile ? 108 : 74}px) + var(--prolingo-vv-bottom, 0px) + ${mobile ? 64 : 66}px)`,
          maxHeight: `calc(100dvh - var(--prolingo-player-height, ${mobile ? 108 : 74}px) - 86px)`
        }}
        className="fixed z-[81] right-3 sm:right-5 w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain space-y-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-3 shadow-xl">
        <div className="flex items-center justify-between"><strong className="text-sm">Quick Audio</strong>
          <button type="button" aria-label="Dismiss Quick Audio" className="grid place-items-center h-11 w-11" onClick={()=>setOpen(false)}><X size={18}/></button>
        </div>
        {children}
      </section>
    </>,document.body)}
  </>;
}
