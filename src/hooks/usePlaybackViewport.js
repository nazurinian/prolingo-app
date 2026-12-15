import { createContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cancelActiveRowVisualFollow } from '../services/navigation/scrollViewportService.js';

export const PlaybackViewport = createContext(null);
const keys = new Set(['ArrowDown','ArrowUp','PageDown','PageUp','Home','End',' ']);

// One intent per logical session. A transport handoff can replace the operation token.
export function usePlaybackViewport({ owner, mode, visible, listContainerRef, isMobile,
  isAutoScrolling, followRuntimeRef, showAppBar, setShowAppBar }) {
  const id = owner?.presentationSessionId ?? owner?.sessionId;
  const [intent, setIntent] = useState(null);
  const reader = useRef(null);
  const pending = useRef(null);
  const browsing = id != null && intent?.id === id && intent.browsing;
  const request = id != null && intent?.id === id && !browsing ? intent : null;
  const resume = useCallback((direction = 'return') => {
    pending.current = null;
    setIntent({ id, direction, browsing: false });
  }, [id]);
  const browse = useCallback(() => {
    if (id == null || !visible) return;
    pending.current = null;
    setIntent(old => old?.id === id && old.browsing ? old : { id, browsing: true });
    if (mode === 'table' && isAutoScrolling.current) {
      cancelActiveRowVisualFollow({ isAutoScrolling, followRuntimeRef });
      const list = listContainerRef.current;
      if (isMobile) window.scrollTo({ top: window.scrollY, behavior: 'instant' });
      else list?.scrollTo({ top: list.scrollTop, behavior: 'instant' });
    }
  }, [id, visible, mode, isMobile, isAutoScrolling, followRuntimeRef, listContainerRef]);

  useLayoutEffect(() => {
    if (id == null) setIntent(null);
    const command = pending.current;
    if (!command) return;
    if (id !== command.id) pending.current = null;
    else if (owner.lastStarted && owner.lastStarted !== command.previous) resume(command.direction);
  });

  useEffect(() => {
    if (id == null || !visible) return;
    let start;
    const eligible = e => e.isTrusted && !e.ctrlKey && !e.metaKey && !e.altKey &&
      !document.querySelector('[aria-modal="true"]') &&
      !e.target.closest?.('input,textarea,select,[contenteditable="true"],[role="dialog"],[role="menu"]') &&
      (e.target.closest?.('main[data-learning-environment]') || e.target === document.body || e.target === document.documentElement);
    const wheel = e => { if (eligible(e) && (e.deltaY || e.deltaX)) browse(); };
    const down = e => {
      if (!eligible(e) || e.defaultPrevented || !keys.has(e.key)) return;
      if (e.key === ' ' && e.target.closest?.('button,a,[role="button"]')) return;
      browse();
    };
    const touch = e => { start = eligible(e) && e.touches.length === 1 ? e.touches[0] : null; };
    const move = e => {
      if (!start || e.touches.length !== 1) return;
      const p = e.touches[0];
      if (Math.hypot(p.clientY-start.clientY,p.clientX-start.clientX) >= 6) { start = null; browse(); }
    };
    const pointer = e => {
      if (!eligible(e) || e.pointerType === 'touch') return;
      const list = listContainerRef.current;
      if (e.clientX >= document.documentElement.clientWidth ||
        (list && e.target === list && e.clientX >= list.getBoundingClientRect().left + list.clientWidth)) browse();
    };
    const events = { wheel, keydown: down, touchstart: touch, touchmove: move, pointerdown: pointer };
    for (const [name, fn] of Object.entries(events)) window.addEventListener(name, fn, { passive: true });
    return () => { for (const [name, fn] of Object.entries(events)) window.removeEventListener(name, fn); };
  }, [id, visible, browse, listContainerRef]);

  useEffect(() => {
    if (!isMobile) return;
    const recover = () => {
      if (document.documentElement.scrollHeight <= innerHeight + 50) setShowAppBar(true);
    };
    const focus = e => { if (e.target.closest?.('[data-app-header]')) setShowAppBar(true); };
    const observer = new ResizeObserver(recover);
    observer.observe(document.body);
    window.visualViewport?.addEventListener('resize', recover);
    document.addEventListener('focusin', focus);
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener('resize', recover);
      document.removeEventListener('focusin', focus);
    };
  }, [isMobile, setShowAppBar]);

  return { id, browsing, request, resume, browse, reader, visible, showAppBar, setShowAppBar,
    transport(direction) { pending.current = { id, direction, previous: owner.lastStarted }; }
  };
}
