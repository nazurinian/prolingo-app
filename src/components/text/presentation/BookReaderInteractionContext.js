import { createContext, useContext } from 'react';

export const BookReaderInteractionContext = createContext(null);

export function useTextSegmentActivation(onActivate) {
  const book = useContext(BookReaderInteractionContext);
  return {
    book,
    activate(segmentId, channel) {
      if (book) book.activate(segmentId, channel);
      else onActivate?.(segmentId, channel);
    },
    isSelected: (segmentId, channel) => book?.pending?.segmentId === segmentId && book.pending.channel === channel,
    label: (channel, fallback) => book?.tap === false ? `Select ${channel === 'meaning' ? 'ID' : 'EN'} sentence` : fallback
  };
}
