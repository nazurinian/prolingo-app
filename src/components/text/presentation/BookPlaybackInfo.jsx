import React, { useEffect, useState } from 'react';
import { presentBookPlaybackInformation } from '../../../domain/playback/globalPlayerPresentationDomain.js';

export default function BookPlaybackInfo({ snapshot = {}, workspaceUid, reader = false }) {
  const { nowPlaying, transport, media, bookControlCenter, bookOutcome, bookOutcomeWorkspaceUid } = snapshot;
  const bookOutcomeMessage = !reader || bookOutcomeWorkspaceUid === workspaceUid ? snapshot.bookOutcomeMessage : null;
  const ownerUid = nowPlaying?.workspace?.uid
    ?? (transport?.phase && transport.phase !== 'idle' ? transport.workspace?.uid : null);
  // The Global Player follows its owner. The Reader follows the visible Workspace.
  const visible = !reader || Boolean(workspaceUid && ownerUid === workspaceUid);
  const sourceMedia = visible ? media : null;
  const [bufferingMedia, setBufferingMedia] = useState(null);
  useEffect(() => {
    if (!sourceMedia) return undefined;
    const waiting = () => {
      if (!sourceMedia.paused && !sourceMedia.seeking) setBufferingMedia(sourceMedia);
    };
    const done = () => setBufferingMedia(previous => previous === sourceMedia ? null : previous);
    for (const name of ['playing', 'pause', 'ended', 'emptied', 'error']) sourceMedia.addEventListener(name, done);
    sourceMedia.addEventListener('waiting', waiting);
    return () => {
      for (const name of ['playing', 'pause', 'ended', 'emptied', 'error']) sourceMedia.removeEventListener(name, done);
      sourceMedia.removeEventListener('waiting', waiting);
    };
  }, [sourceMedia]);

  const showAudioEvidence = visible && !transport?.target;
  const info = presentBookPlaybackInformation(showAudioEvidence ? nowPlaying : null, visible ? transport?.phase : 'idle');
  const buffering = Boolean(sourceMedia && sourceMedia === bufferingMedia && transport?.phase !== 'paused');
  const warning = bookOutcomeMessage || (buffering ? 'Buffering audio…' : '');
  const overrideFallback = bookOutcomeMessage && bookOutcome?.status === 'override-unavailable' && visible
    && ['playing', 'paused'].includes(transport?.phase);
  const label = bookControlCenter
    ? (overrideFallback ? info.label : warning || info.label)
    : (bookOutcomeMessage || (buffering ? `${warning} · ${info.label}` : info.label));
  const detail = bookControlCenter ? [warning, info.title].filter(Boolean).join(' ') : info.title;
  const isPlaying = visible && transport?.phase === 'playing' && !buffering;
  const isPaused = visible && transport?.phase === 'paused';
  const dotClass = warning
    ? 'bg-amber-500 dark:bg-amber-400'
    : isPlaying
      ? 'bg-indigo-500 dark:bg-indigo-400'
      : isPaused
        ? 'bg-amber-500 dark:bg-amber-400'
        : 'bg-slate-300 dark:bg-slate-600';
  const ready = transport?.ready;
  const selected = ready?.pending && ready.identity?.workspace?.uid === workspaceUid;
  let readerStatus = info.label;
  if (!visible || transport?.phase === 'idle') {
    readerStatus = selected ? 'Target selected' : warning ? 'Playback notice' : 'Choose a passage or play the workspace';
  } else if (buffering) {
    readerStatus = 'Waiting for audio';
  } else if (showAudioEvidence && nowPlaying?.source && nowPlaying.playbackPolicy) {
    const phase = isPaused ? 'Paused' : (isPlaying || nowPlaying.betweenSources) ? 'Playing' : 'Waiting';
    readerStatus = `${phase} · ${info.label}`;
  }
  const [expandedNotice, setExpandedNotice] = useState(null);
  const expanded = Boolean(warning && expandedNotice === warning);
  return <div
    data-reader-book-status={reader ? '' : undefined}
    data-player-book-status={reader ? undefined : ''}
    data-book-playback-outcome={!reader && bookOutcomeMessage ? bookOutcome?.status : undefined}
    title={detail || undefined}
    className={`flex min-w-0 items-center gap-1.5 text-[11px] leading-4
      ${bookControlCenter && !reader ? 'h-12 sm:h-8' : 'min-h-8 break-words [overflow-wrap:anywhere]'}
      ${reader ? 'border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-950/35 px-2.5 py-1.5' : 'mt-1'}
      ${warning ? 'font-medium text-amber-800 dark:text-amber-200' : 'text-slate-600 dark:text-slate-300'}`}>
    {reader && <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />}
    <div className="min-w-0 flex-1">
      <span role="status" className={bookControlCenter || reader ? 'block truncate' : undefined}>
        {reader ? readerStatus : label}
        {((reader && warning) || overrideFallback) && <span className="sr-only"> {warning}</span>}
      </span>
      {reader && warning && (
        <button type="button" aria-expanded={expanded}
          className="flex w-full min-h-8 items-center gap-2 text-left rounded focus-visible:outline focus-visible:outline-2"
          onClick={() => setExpandedNotice(expanded ? null : warning)}>
          <span className={expanded ? 'min-w-0' : 'truncate'}>{warning}</span>
          <span className="ml-auto shrink-0 underline">{expanded ? 'Less' : 'More'}</span>
        </button>
      )}
    </div>
  </div>;
}
