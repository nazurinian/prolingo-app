import { createContext, useContext } from 'react';

export const BookReaderInteractionContext = createContext(null);

export function useTextSegmentActivation(onActivate) {
  const book = useContext(BookReaderInteractionContext);
  return {
    book,
    activate(segmentId, channel, selectOnly = false) {
      if (book) book.activate(segmentId, channel, { selectOnly });
      else onActivate?.(segmentId, channel);
    },
    isSelected: (segmentId, channel) => book?.pending?.segmentId === segmentId && book.pending.channel === channel,
    label: (channel, fallback) => book?.reading?.lookupOnly ? `Look up ${channel === 'meaning' ? 'English' : 'Indonesian'} text`
      : book?.tap === false ? `Select ${channel === 'meaning' ? 'ID' : 'EN'} sentence` : fallback
  };
}
