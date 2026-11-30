import React from 'react';

export default function BookMediaStatus({ cursor, showStatus = true }) {
  const media = cursor.bookMedia;
  if (!media?.source) return null;
  const status = cursor.state === 'paused' ? 'Paused' : cursor.waitingForAudio ? 'Waiting for next audio' : 'Playing';
  return <>
    <span className="break-words" data-book-reader-media>
      {' · '}{[cursor.speakerName, media.source, media.voice].filter(Boolean).join(' · ')}
    </span>
    {showStatus && <span data-book-reader-status>{' · '}{status}</span>}
  </>;
}
