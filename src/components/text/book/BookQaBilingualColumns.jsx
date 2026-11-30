import React, { useEffect, useRef, useState } from 'react';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';

/**
 * Responsive EN / ID bilingual layout driven by actual panel width (not viewport width).
 * Renders side-by-side columns when the container is wide enough; falls back to
 * explicit EN | ID language tabs plus horizontal swipe without page overflow.
 */
export default function BookQaBilingualColumns({
  enContent,
  idContent,
  enLabel = 'English (EN)',
  idLabel = 'Indonesian (ID)',
  enShortLabel = 'EN',
  idShortLabel = 'ID',
  minSideBySideWidth = 720,
  ariaLabel = 'Bilingual channel controls',
  className = ''
}) {
  const containerRef = useRef(null);
  const swipeStartRef = useRef(null);
  const [sideBySide, setSideBySide] = useState(true);
  const [activeLang, setActiveLang] = useState('text');

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    const measure = width => {
      if (width > 0) setSideBySide(width >= minSideBySideWidth);
    };
    measure(node.getBoundingClientRect().width);
    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(entries => {
      const width = entries[0]?.contentRect?.width ?? 0;
      measure(width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [minSideBySideWidth]);

  const handlePointerDown = event => {
    if (sideBySide || event.pointerType !== 'touch') return;
    swipeStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = event => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || sideBySide) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      setActiveLang(dx < 0 ? 'meaning' : 'text');
    }
  };

  return (
    <div
      ref={containerRef}
      data-book-qa-bilingual-columns="true"
      data-book-qa-bilingual-layout={sideBySide ? 'side-by-side' : 'compact'}
      aria-label={ariaLabel}
      className={`min-w-0 max-w-full ${className}`}
    >
      {!sideBySide && (
        <div
          role="tablist"
          aria-label={`${ariaLabel} language`}
          data-book-qa-bilingual-tabs="true"
          className="mb-2.5 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/90 p-0.5"
        >
          {[
            { id: 'text', label: enLabel, short: enShortLabel },
            { id: 'meaning', label: idLabel, short: idShortLabel }
          ].map(tab => {
            const active = activeLang === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-book-qa-bilingual-tab={tab.id}
                onClick={() => setActiveLang(tab.id)}
                className={`min-h-8 rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span className="hidden min-[340px]:inline">{tab.label}</span>
                <span className="min-[340px]:hidden">{tab.short}</span>
              </button>
            );
          })}
        </div>
      )}

      {sideBySide ? (
        <div className="grid grid-cols-2 gap-3 min-w-0">
          <div className="min-w-0" data-book-qa-bilingual-pane="text">{enContent}</div>
          <div className="min-w-0" data-book-qa-bilingual-pane="meaning">{idContent}</div>
        </div>
      ) : (
        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          data-book-qa-bilingual-swipe-area="true"
          className="min-w-0 overflow-x-hidden touch-pan-y"
        >
          <div className="min-w-0" data-book-qa-bilingual-pane={activeLang}>
            {activeLang === 'meaning' ? idContent : enContent}
          </div>
        </div>
      )}
    </div>
  );
}
