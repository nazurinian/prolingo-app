import React, { useEffect, useState } from 'react';
import { presentBookPlaybackInformation } from '../../../domain/playback/globalPlayerPresentationDomain.js';

export default function BookPlaybackInfo({ snapshot = {}, workspaceUid, reader = false }) {
  const { nowPlaying, transport, media, bookOutcome, bookOutcomeWorkspaceUid } = snapshot;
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

  const info = presentBookPlaybackInformation(visible ? nowPlaying : null, visible ? transport?.phase : 'idle');
  const buffering = Boolean(sourceMedia && sourceMedia === bufferingMedia && transport?.phase !== 'paused');
  const warning = bookOutcomeMessage || (buffering ? 'Buffering audio…' : '');
  const liveTransition = ['continuing', 'override-unavailable'].includes(bookOutcome?.status)
    && visible && ['playing', 'paused'].includes(transport?.phase);
  return <p role="status"
    data-reader-book-status={reader ? '' : undefined}
    data-player-book-status={reader ? undefined : ''}
    data-book-playback-outcome={!reader && bookOutcomeMessage ? bookOutcome?.status : undefined}
    title={info.title ?? undefined}
    className={`flex min-h-12 min-w-0 items-center break-words text-[11px] leading-4 [overflow-wrap:anywhere] sm:min-h-8
      ${reader ? 'px-2.5' : 'mt-1'}
      ${warning ? 'font-medium text-amber-900 dark:text-amber-200' : 'text-slate-600 dark:text-slate-300'}`}>
    <span>{bookOutcomeMessage ? (liveTransition ? `${bookOutcomeMessage} ${info.label}` : bookOutcomeMessage)
      : (buffering ? `${warning} · ${info.label}` : info.label)}</span>
  </p>;
}
