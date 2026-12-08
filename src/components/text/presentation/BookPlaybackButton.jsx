import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ListStart, Play, Square } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from './sharedDesignTokens.js';

const tones = {
  text: 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100/90 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60',
  meaning: 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100/90 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200 dark:hover:bg-violet-900/60',
  play: 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100/90 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60',
  continue: 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-indigo-600 dark:hover:text-indigo-200',
  'stop-text': 'border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-700',
  'stop-meaning': 'border-violet-600 bg-violet-600 text-white dark:border-violet-400 dark:bg-violet-700',
  stop: 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-700'
};

export default function BookPlaybackButton({
  compact = true, action, channel, hint, tag, size = 'default', icon, className, title, children, onClick, ...props
}) {
  const button = useRef(null);
  const press = useRef(null);
  const expiry = useRef(null);
  const suppressClick = useRef(false);
  const [hintPosition, showHint] = useState(null);
  const label = hint ?? title ?? props['aria-label'];
  const operation = action ?? props['data-reader-playback-action'];
  const Icon = icon ?? (operation === 'stop' ? Square : operation === 'continue' ? ListStart : Play);
  const visibleTag = tag ?? (channel === 'text' ? 'EN' : channel === 'meaning' ? 'ID' : null);
  const toneKey = operation === 'stop'
    ? (channel ? `stop-${channel}` : 'stop')
    : channel ?? (operation === 'continue' ? 'continue' : 'play');
  const layoutClass = size === 'toolbar'
    ? 'min-h-10 sm:min-h-7 sm:h-7 rounded-lg px-2.5 gap-1.5'
    : visibleTag
      ? 'min-h-11 sm:min-h-8 sm:h-8 rounded-full px-2.5 gap-1'
      : 'size-11 sm:size-8 rounded-full';
  const clearPress = () => {
    clearTimeout(press.current?.timer);
    press.current = null;
  };
  useEffect(() => () => {
    clearTimeout(press.current?.timer);
    clearTimeout(expiry.current);
  }, []);

  if (!compact) return <button {...props} type="button" onClick={onClick} title={title} className={className}>{children}</button>;

  return <>
    <button {...props} ref={button} type="button" aria-label={props['aria-label'] ?? label} title={label}
      data-book-playback-button={operation ?? 'play'}
      className={`relative inline-flex shrink-0 items-center justify-center border font-semibold transition-colors
        disabled:cursor-not-allowed disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}
        ${layoutClass} ${tones[toneKey] ?? tones.play}`}
      onPointerDown={event => {
        suppressClick.current = false;
        clearPress();
        showHint(null);
        if (event.pointerType !== 'touch' || !label) return;
        const { clientX: x, clientY: y } = event;
        const timer = setTimeout(() => {
          if (!button.current) return;
          suppressClick.current = true;
          const rect = button.current.getBoundingClientRect();
          showHint({ x: Math.min(Math.max(rect.left + rect.width / 2, 110), window.innerWidth - 110), y: rect.top });
          clearTimeout(expiry.current);
          expiry.current = setTimeout(() => showHint(null), 2200);
        }, 550);
        press.current = { x, y, timer };
      }}
      onPointerMove={event => {
        const start = press.current;
        if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) clearPress();
      }}
      onPointerLeave={clearPress} onPointerCancel={clearPress} onPointerUp={clearPress}
      onContextMenu={event => {
        if (press.current || suppressClick.current || event.nativeEvent.pointerType === 'touch') event.preventDefault();
      }}
      onClick={event => {
        if (suppressClick.current && event.detail !== 0) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        onClick?.(event);
      }}>
      <Icon aria-hidden="true" className={`shrink-0 ${operation === 'stop' ? 'size-3.5 sm:size-3 fill-current' : operation === 'continue' ? 'size-4 sm:size-3.5' : 'size-4 sm:size-3.5 fill-current'}`} />
      {visibleTag && <span aria-hidden="true" className="text-[11px] font-semibold leading-none whitespace-nowrap">{visibleTag}</span>}
    </button>
    {hintPosition && createPortal(<span role="tooltip" data-book-touch-hint
      className="pointer-events-none fixed z-[100] w-max max-w-[min(13rem,90vw)] rounded-lg bg-slate-900 px-2 py-1 text-center text-xs font-medium text-white shadow-md dark:bg-slate-700"
      style={{ left: hintPosition.x, top: hintPosition.y < 70 ? hintPosition.y + 48 : hintPosition.y - 6,
        transform: hintPosition.y < 70 ? 'translateX(-50%)' : 'translate(-50%, -100%)' }}>{label}</span>, document.body)}
  </>;
}
