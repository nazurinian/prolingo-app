import React, { useContext, useMemo } from 'react';
import { Play } from 'lucide-react';
import {
  TEXT_STRUCTURED_DISPLAY_MODES,
  resolveStructuredTextDisplayState
} from '../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../../domain/text/textStructuredAudioRuntimeDomain.js';
import { TEXT_AUDIO_COVERAGE_STATUS } from '../../domain/text/textStructuredAudioCoverageDomain.js';
import { BookReaderInteractionContext } from './presentation/BookReaderInteractionContext.js';
import TextSegmentInteraction from './presentation/TextSegmentInteraction.jsx';

const coverageLabel = status => ({
  [TEXT_AUDIO_COVERAGE_STATUS.READY]: 'READY',
  [TEXT_AUDIO_COVERAGE_STATUS.STALE]: 'STALE',
  [TEXT_AUDIO_COVERAGE_STATUS.OTHER_VOICE]: 'OTHER',
  [TEXT_AUDIO_COVERAGE_STATUS.DOWNLOADED]: 'HISTORY',
  [TEXT_AUDIO_COVERAGE_STATUS.MISSING]: 'MISSING'
}[status] || 'MISSING');

const normalize = value => String(value || '').trim();

const sentenceTitle = ({ segment, index, audioCoverageMap }) => {
  const textCoverage = segment?.text
    ? audioCoverageMap?.[buildTextStructuredRuntimeAudioKey(segment.id, 'text')]
    : null;
  const meaningCoverage = segment?.meaning
    ? audioCoverageMap?.[buildTextStructuredRuntimeAudioKey(segment.id, 'meaning')]
    : null;
  const parts = [`Sentence ${index + 1}`];
  if (segment?.text) parts.push(`EN ${coverageLabel(textCoverage?.status)}`);
  if (segment?.meaning) parts.push(`ID ${coverageLabel(meaningCoverage?.status)}`);
  return parts.join(' • ');
};

const SentenceFlow = ({
  channel,
  segments,
  splitMode,
  fullChannelHighlighted = false,
  activeSegmentId,
  activeChannel,
  focusSegmentId,
  audioCoverageMap,
  playableSegmentIds,
  indexById,
  disabled = false,
  onPlaySegment
}) => {
  const book = useContext(BookReaderInteractionContext);
  return <div
    className="text-sm leading-8 text-slate-800 dark:text-slate-100"
    style={{ textAlign: 'justify', textAlignLast: 'left', textJustify: 'inter-word' }}
    data-text-paragraph-flow={channel}
    data-text-full-text-highlight={fullChannelHighlighted ? 'true' : undefined}
  >
    {segments.map((segment, index) => {
      const content = normalize(channel === 'meaning' ? segment.meaning : segment.text);
      if (!content) return null;
      const logicalIndex = indexById?.get ? (indexById.get(segment.id) ?? index) : index;
      const active = segment.id === activeSegmentId;
      const speaking = active && activeChannel === channel;
      const focused = segment.id === focusSegmentId;
      const playable = playableSegmentIds?.has ? playableSegmentIds.has(segment.id) : true;
      const sentenceDisabled = disabled || !playable;
      const paragraphData = {
        'data-text-paragraph-sentence': segment.id,
        'data-text-paragraph-sentence-index': logicalIndex + 1,
        'data-text-paragraph-sentence-channel': channel
      };
      return <React.Fragment key={`${channel}-${segment.id}`}>
        <TextSegmentInteraction
          segmentId={segment.id}
          channel={channel}
          interactive={splitMode || Boolean(book)}
          disabled={sentenceDisabled}
          active={active}
          speaking={speaking}
          focused={focused}
          fullChannelHighlighted={fullChannelHighlighted}
          dataAttributes={paragraphData}
          title={`${sentenceTitle({ segment, index: logicalIndex, audioCoverageMap })}${sentenceDisabled ? ' • Not playable with current Manual Segment settings' : ' • Click to play only this sentence'}`}
          accessibleLabel={`Play sentence ${logicalIndex + 1} only`}
          onActivate={onPlaySegment}
        >{content}</TextSegmentInteraction>{' '}
      </React.Fragment>;
    })}
  </div>;
};

export const TextParagraphUnifiedReading = ({
  segments = [],
  splitMode = false,
  displayMode,
  activeSegmentId = null,
  isPlaybackActive = false,
  fullCardActive = false,
  speakingPart = null,
  focusSegmentId = null,
  audioCoverageMap = {},
  playableSegmentIds = null,
  disabled = false,
  onPlaySegment,
  onPlayChannel
}) => {
  const activeSegment = useMemo(
    () => segments.find(segment => segment.id === activeSegmentId) || null,
    [segments, activeSegmentId]
  );
  const display = resolveStructuredTextDisplayState({ displayMode, isActive: Boolean(isPlaybackActive && (activeSegment || fullCardActive)) });
  const activeMeaningOnly = displayMode === TEXT_STRUCTURED_DISPLAY_MODES.TEXT_ACTIVE_MEANING;
  const meaningSegments = activeMeaningOnly && !fullCardActive
    ? (activeSegment?.meaning ? [activeSegment] : [])
    : segments;
  const indexById = useMemo(() => new Map(segments.map((segment, index) => [segment.id, index])), [segments]);
  const activeSentenceNumber = activeSegment ? (indexById.get(activeSegment.id) ?? 0) + 1 : null;
  const textChannelSpeaking = Boolean((fullCardActive || activeSegment) && speakingPart === 'text');
  const meaningChannelSpeaking = Boolean((fullCardActive || activeSegment) && speakingPart === 'meaning');

  return (
    <div className="space-y-3" data-text-paragraph-unified="true" data-text-paragraph-split-mode={splitMode ? 'true' : 'false'}>
      {display.showText && <div className={`rounded-xl border p-3.5 transition-all ${fullCardActive && speakingPart === 'text' ? 'border-indigo-400 bg-indigo-100/65 ring-1 ring-indigo-200 dark:border-indigo-600 dark:bg-indigo-900/30 dark:ring-indigo-800 shadow-sm' : textChannelSpeaking ? 'border-indigo-400/90 bg-indigo-50/40 ring-1 ring-indigo-200/80 dark:border-indigo-500/80 dark:bg-indigo-950/25 dark:ring-indigo-800/60 shadow-sm' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/30'}`} data-text-paragraph-channel="text" data-text-full-active={fullCardActive && speakingPart === 'text' ? 'true' : undefined}>
        <div className="mb-2 flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800/80 pb-1.5">
          <span className="inline-flex items-center justify-center rounded bg-indigo-100 dark:bg-indigo-950/70 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">EN</span>
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">TEXT</p>
          <button type="button" disabled={disabled || !segments.some(item => normalize(item.text))} onClick={() => onPlayChannel?.('text')} className="h-7 w-7 relative before:absolute before:-inset-1 before:content-[''] shrink-0 inline-flex items-center justify-center rounded-full border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 disabled:opacity-40 transition-all hover:bg-indigo-100 dark:hover:bg-indigo-900/60 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500" title="Play EN — Play English only (entire card, one-time override)" aria-label="Play EN — Play Text EN only" data-touch-target="h-9 w-9" data-text-paragraph-play-channel="text"><Play className="h-3 w-3 fill-current"/></button>
          {textChannelSpeaking && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-sm animate-pulse">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              {fullCardActive ? 'Playing EN • Full' : `Playing EN${activeSentenceNumber ? ` • #${activeSentenceNumber}` : ''}`}
            </span>
          )}
        </div>
        <SentenceFlow
          channel="text"
          segments={segments}
          splitMode={splitMode}
          fullChannelHighlighted={fullCardActive && speakingPart === 'text'}
          activeSegmentId={activeSegmentId}
          activeChannel={speakingPart}
          focusSegmentId={focusSegmentId}
          audioCoverageMap={audioCoverageMap}
          playableSegmentIds={playableSegmentIds}
          indexById={indexById}
          disabled={disabled}
          onPlaySegment={onPlaySegment}
        />
      </div>}

      {display.showMeaning && <div className={`rounded-xl border p-3.5 transition-all ${fullCardActive && speakingPart === 'meaning' ? 'border-emerald-400 bg-emerald-100/65 ring-1 ring-emerald-200 dark:border-emerald-600 dark:bg-indigo-900/30 dark:ring-emerald-800 shadow-sm' : meaningChannelSpeaking ? 'border-emerald-400/90 bg-emerald-50/40 ring-1 ring-emerald-200/80 dark:border-emerald-500/80 dark:bg-emerald-950/25 dark:ring-emerald-800/60 shadow-sm' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/55'}`} data-text-paragraph-channel="meaning" data-text-full-active={fullCardActive && speakingPart === 'meaning' ? 'true' : undefined}>
        <div className="mb-2 flex items-center gap-1.5 border-b border-slate-200/70 dark:border-slate-800/80 pb-1.5">
          <span className="inline-flex items-center justify-center rounded bg-emerald-100 dark:bg-emerald-950/70 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">ID</span>
          <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">MEANING</p>
          <button type="button" disabled={disabled || !segments.some(item => normalize(item.meaning))} onClick={() => onPlayChannel?.('meaning')} className="h-7 w-7 relative before:absolute before:-inset-1 before:content-[''] shrink-0 inline-flex items-center justify-center rounded-full border border-emerald-200/80 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 disabled:opacity-40 transition-all hover:bg-emerald-100 dark:hover:bg-emerald-900/60 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-500" title="Play ID — Play Indonesian only (entire card, one-time override)" aria-label="Play ID — Play Meaning ID only" data-touch-target="h-9 w-9" data-text-paragraph-play-channel="meaning"><Play className="h-3 w-3 fill-current"/></button>
          {meaningChannelSpeaking ? (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-sm animate-pulse">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              {fullCardActive ? 'Playing ID • Full' : `Playing ID${activeSentenceNumber ? ` • #${activeSentenceNumber}` : ''}`}
            </span>
          ) : (
            activeMeaningOnly && activeSegment && <p className="ml-auto text-[9px] font-semibold text-emerald-600 dark:text-emerald-300">Active sentence only</p>
          )}
        </div>
        {meaningSegments.length > 0
          ? <SentenceFlow
              channel="meaning"
              segments={meaningSegments}
              splitMode={splitMode}
              fullChannelHighlighted={fullCardActive && speakingPart === 'meaning'}
              activeSegmentId={activeSegmentId}
              activeChannel={speakingPart}
              focusSegmentId={focusSegmentId}
              audioCoverageMap={audioCoverageMap}
              playableSegmentIds={playableSegmentIds}
              indexById={indexById}
              disabled={disabled}
              onPlaySegment={onPlaySegment}
            />
          : <p className="text-xs italic text-slate-400">No Meaning</p>}
      </div>}
    </div>
  );
};

export default TextParagraphUnifiedReading;
