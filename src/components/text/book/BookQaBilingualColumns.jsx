import React, { useLayoutEffect, useRef, useState } from 'react';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import './bookQaBilingualColumns.css';

export default function BookQaBilingualColumns({
  enContent,
  idContent,
  children,
  enLabel = 'English (EN)',
  idLabel = 'Indonesian (ID)',
  enShortLabel = 'EN',
  idShortLabel = 'ID',
  minSideBySideWidth = 720,
  ariaLabel = 'Bilingual channel controls',
  className = '',
  ...attributes
}) {
  const containerRef = useRef(null);
  const trackRef = useRef(null);
  const activeIndexRef = useRef(0);
  const [sideBySide, setSideBySide] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const panels = [
    { id: 'text', label: enLabel, short: enShortLabel, content: enContent ?? children?.[0] },
    { id: 'meaning', label: idLabel, short: idShortLabel, content: idContent ?? children?.[1] }
  ];

  const showPanel = index => {
    const track = trackRef.current;
    if (track) track.scrollLeft = index * track.clientWidth;
    activeIndexRef.current = index;
    setActiveIndex(index);
  };

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!sideBySide && track) track.scrollLeft = activeIndexRef.current * track.clientWidth;
  }, [sideBySide]);

  useLayoutEffect(() => {
    const node = containerRef.current;
    const measure = () => {
      const style = getComputedStyle(node);
      const width = node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (width > 0) setSideBySide(width >= minSideBySideWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [minSideBySideWidth]);

  return (
    <div
      {...attributes}
      ref={containerRef}
      role="group"
      aria-label={ariaLabel}
      data-book-qa-bilingual-columns="true"
      data-book-qa-bilingual-layout={sideBySide ? 'side-by-side' : 'compact'}
      className={`min-w-0 max-w-full ${className}`}
    >
      {!sideBySide && (
        <div role="group" aria-label={`${ariaLabel} language`} data-book-qa-bilingual-tabs
          className="mb-2 inline-flex gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5">
          {panels.map(({ id, label, short }, index) => (
            <button key={id} type="button" aria-label={label} aria-pressed={activeIndex === index}
              data-book-qa-bilingual-tab={id} onClick={() => showPanel(index)}
              className={`min-h-8 rounded-md px-3 text-[11px] font-bold ${SHARED_CONTROL_TOKENS.focusRing} ${
                activeIndex === index ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
              {short}
            </button>
          ))}
        </div>
      )}
      <div ref={trackRef} className="book-qa-bilingual-track" data-book-qa-bilingual-swipe-area
        onScroll={event => {
          if (sideBySide) return;
          const { scrollLeft, clientWidth } = event.currentTarget;
          activeIndexRef.current = scrollLeft > clientWidth / 2 ? 1 : 0;
          setActiveIndex(activeIndexRef.current);
        }}>
        {panels.map(({ id, label, content }, index) => (
          <div key={id} role="group" aria-label={label} data-book-qa-bilingual-pane={id}
            onFocus={() => { if (!sideBySide) showPanel(index); }}>
            {content}
          </div>
        ))}
      </div>
    </div>
  );
}
