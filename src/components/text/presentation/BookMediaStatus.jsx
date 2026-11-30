import React from 'react';

export default function BookMediaStatus({ cursor, cardBlockType = null, showStatus = true }) {
  const media = cursor?.bookMedia;
  if (!media?.source) return null;
  const status = cursor.state === 'paused'
    ? 'Paused'
    : cursor.waitingForAudio
      ? 'Waiting for next audio'
      : 'Playing';
  const roleLabel = cursor.speakerName
    || (cardBlockType === 'conversation' && cursor.precision === 'card'
      ? 'Multi-speaker'
      : cardBlockType === 'paragraph'
        ? 'Narrator'
        : null);
  const parts = [roleLabel, media.source, media.voice, media.fallbackReason].filter(Boolean);
  return <>
    <span className="break-words" data-book-reader-media>
      {' · '}{parts.join(' · ')}
    </span>
    {showStatus && <span data-book-reader-status>{' · '}{status}</span>}
  </>;
}
