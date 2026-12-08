import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, SkipForward, Square } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from './sharedDesignTokens.js';

const tones = {
  text: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200',
  meaning: 'border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-200',
  play: 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200',
  stop: 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-700'
};

export default function BookPlaybackButton({
  compact = true, action, channel, hint, icon, className, title, children, onClick, ...props
}) {
  const button = useRef(null);
  const press = useRef(null);
  const expiry = useRef(null);
  const suppressClick = useRef(false);
  const [hintPosition, showHint] = useState(null);
  const label = hint ?? title ?? props['aria-label'];
  const operation = action ?? props['data-reader-playback-action'];
  const Icon = icon ?? (operation === 'stop' ? Square : operation === 'continue' ? SkipForward : Play);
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
      className={`relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-colors
        hover:brightness-95 dark:hover:brightness-125 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}
        ${tones[operation === 'stop' ? 'stop' : channel] ?? tones.play}`}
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
      <Icon aria-hidden="true" className={`size-4 ${operation === 'continue' ? '' : 'fill-current'}`} />
      {channel && <span aria-hidden="true" className="absolute bottom-0.5 text-[8px] font-bold leading-none">{channel === 'text' ? 'EN' : 'ID'}</span>}
    </button>
    {hintPosition && createPortal(<span role="tooltip" data-book-touch-hint
      className="pointer-events-none fixed z-[100] w-max max-w-[min(13rem,90vw)] rounded-lg bg-slate-900 px-2 py-1 text-center text-xs font-medium text-white shadow-md dark:bg-slate-700"
      style={{ left: hintPosition.x, top: hintPosition.y < 70 ? hintPosition.y + 48 : hintPosition.y - 6,
        transform: hintPosition.y < 70 ? 'translateX(-50%)' : 'translate(-50%, -100%)' }}>{label}</span>, document.body)}
  </>;
}
