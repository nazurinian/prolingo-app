import { useLayoutEffect, useRef, useState } from 'react';

import { tableParking } from '../services/navigation/readingGeometry.js';
import { scrollToResolvedIndex, cancelActiveRowVisualFollow } from '../services/navigation/scrollViewportService.js';

const widthKey = 'prolingo_table_desktop_layout';
export function useTableViewport({ active, isMobile, listContainerRef, rowHeights, setRowHeights,
  setContainerHeight, setScrollTop, isAutoScrolling, tableViewMode, activeIndex, count, request, followRuntimeRef, paused, sessionId }) {
  const [expanded, setExpanded] = useState(() => {
    try { return localStorage.getItem(widthKey) === 'expanded'; } catch { return false; }
  });
  const anchor = useRef(null);
  const previous = useRef(null);
  const stride = rowHeights.table;
  useLayoutEffect(() => {
    const list = listContainerRef.current;
    if (!active || !list || !count) return;
    const toolbar = list.querySelector('[data-master-toolbar-shell]');
    const player = document.querySelector('[data-global-player]');
    const column = list.firstElementChild;
    const scroller = isMobile ? window : list;
    const position = () => isMobile ? window.scrollY : list.scrollTop;
    const scroll = top => {
      scroller.scrollTo({ top, behavior: 'instant' });
      setScrollTop(position());
    };
    if (anchor.current?.list === list && anchor.current.stride === stride) {
      scroll(anchor.current.top);
      anchor.current = null;
    }
    let last = position();
    const reveal = () => { if (toolbar) toolbar.style.transform = ''; };
    const direction = () => {
      const next = position();
      if (!toolbar || isAutoScrolling.current) { last = next; return; }
      if (next < 20 || next < last - 12 || toolbar.contains(document.activeElement)) reveal();
      else if (next > last + 16) toolbar.style.transform = 'translateY(-110%)';
      else return;
      last = next;
    };
    let frame;
    const schedule = () => {
      cancelAnimationFrame(frame);
      if (activeIndex < 0 || document.hidden) return;
      frame = requestAnimationFrame(() => {
        if (!list.isConnected || document.hidden || document.querySelector('[aria-modal="true"]')) return;
        const lastTarget = previous.current;
        const changed = lastTarget?.index !== activeIndex || lastTarget?.sessionId !== sessionId
          || lastTarget?.request !== request || lastTarget?.list !== list;
        if (!changed && (paused || isAutoScrolling.current)) return;
        const inset = isMobile && (paused || request?.direction === 'return' && lastTarget?.request !== request)
          ? Math.max(0, document.querySelector('[data-app-header]')?.getBoundingClientRect().bottom || 0) : 0;
        const destination = tableParking({ list, isMobile, index:activeIndex, stride, inset });
        if (destination == null) return;
        previous.current = { index:activeIndex, sessionId, request, list };
        if (Math.abs(position() - destination) <= 1) return;
        scrollToResolvedIndex({ destination, isMobile, isAutoScrolling, listContainerRef, followRuntimeRef,
          setScrollTop, behavior: changed ? 'smooth' : 'instant' });
      });
    };
    const visibility = () => {
      if (document.hidden) cancelActiveRowVisualFollow({ isAutoScrolling, followRuntimeRef });
      else schedule();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pageshow', visibility);
    const measure = () => {
      if (!list.clientWidth || !column) return;
      const height = isMobile ? (window.visualViewport?.height || innerHeight) : list.clientHeight;
      const bottom = isMobile ? player?.offsetHeight || 0 : 0;
      if (isMobile && bottom) list.style.paddingBottom = bottom + 'px';
      setContainerHeight(Math.round(height));
      const width = column.clientWidth;
      const next = isMobile ? (width < 400 ? 236 : 212) : width < 660 ? 228 : width < 830 ? 208 : 184;
      const header = toolbar?.offsetHeight || 0;
      const tight = height - bottom < next + header;
      if (toolbar && !isMobile) toolbar.style.position = tight ? 'relative' : '';
      const origin = isMobile ? list.getBoundingClientRect().top + position() : 0;
      const lead = (isMobile || tight) ? header : 0;
      if (next !== stride) {
        const top = position();
        const offset = Math.max(0, top - origin - lead);
        anchor.current = { list, stride: next, top: top + Math.floor(offset / stride) * (next - stride) };
        setRowHeights(prev => prev.table === next ? prev : { ...prev, table: next });
        return;
      }
      schedule();
    };
    const observer = new ResizeObserver(measure);
    for (const node of [list, column, toolbar, player]) if (node) observer.observe(node);
    scroller.addEventListener('scroll', direction, { passive: true });
    toolbar?.addEventListener('focusin', reveal);
    window.visualViewport?.addEventListener('resize', measure);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pageshow', visibility);
      observer.disconnect();
      scroller.removeEventListener('scroll', direction);
      toolbar?.removeEventListener('focusin', reveal);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [active, activeIndex, count, request, followRuntimeRef, paused, sessionId, tableViewMode, isMobile, stride, listContainerRef,
    setRowHeights, setContainerHeight, setScrollTop, isAutoScrolling]);

  return { expanded: !isMobile && expanded, toggleWidth() {
    if (isMobile) return;
    setExpanded(!expanded);
    try { localStorage.setItem(widthKey, expanded ? 'standard' : 'expanded'); } catch { /* session only */ }
  } };
}
