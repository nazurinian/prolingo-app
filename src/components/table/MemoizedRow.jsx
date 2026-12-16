import React, { memo, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { MOBILE_BOTTOM_PLAYER_RESERVE } from '../../constants/layoutConstants';
import {
  Play, X, MoreVertical, Plus, CheckCircle, Edit3, Trash2, Loader2,
  Layers, Hash, Server, Wand2, FileText, Download
} from 'lucide-react';
import {
  getAdvancedContentCount,
  hasAdvancedContent
} from '../../utils/audioUtils';
import { MasteryStatusControl } from '../progress/MasteryStatusControl';
import AudioDownloadPanel from './AudioDownloadPanel';
import AdvancedExpressionPanel from './AdvancedExpressionPanel';
import InlineLearningCarousel from './InlineLearningCarousel';
import AudioSourceDot from './AudioSourceDot';
import { capitalizeDisplayText } from '../../utils/displayTextUtils';
import { getMemoryRevealKey, isMemoryPartHidden } from '../../utils/memoryModeUtils';
import { useStableOverlayViewport } from '../../hooks/useStableOverlayViewport';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const isIndonesianPart = (part) => {
  const key = String(part || '');
  return key === 'word_idn' || key === 'meaning' || key.endsWith('_idn');
};

// --- OPTIMIZED ROW COMPONENT (TABLE MODE) ---
export const MemoizedRow = memo(({
  item,
  isActive,
  isSystemBusy,
  isBatchDownloading = false,
  toggleStudyItem,
  isInQueue,
  handleIndependentPlay,
  handleRowClick,
  independentPlayingId,
  speakingPart,
  isMemoryMode,
  memorySettings,
  revealedCells,
  toggleCellReveal,
  localWordUrl,
  localWordIdnUrl,
  localSentUrl,
  localMeaningUrl,
  loadedAudioParts,
  preferLocalAudio,
  generateAIAudio,
  aiLoadingId,
  rowId,
  idx,
  style,
  activeMenuId,
  onMenuToggle,
  changeType,
  generatorEngine,
  onEditItem,
  onDeleteItem,
  advancedExpanded,
  onToggleAdvanced,
  masteryState,
  masteryTrackable,
  onCycleMastery,
  playbackSequence,
  audioSourceParts = '',
  audioActionParts = '',
  downloadVoiceEn = null,
  downloadVoiceId = null,
  exportTableAudioMp3 = null,
  exportTableCardMp3 = null,
  exportTableCardZip = null,
  removeTableStagedAudio = null,
  cancelActiveAudioGeneration = null
}) => {
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const destructiveActionsLocked = Boolean(isSystemBusy);
  const isMenuOpen = activeMenuId === rowId;
  const isWordUsingLocal = localWordUrl && preferLocalAudio;
  const isWordActive = isActive && speakingPart === 'word';
  const isWordIdnActive = isActive && speakingPart === 'word_idn';
  const isSpeakingNow = Boolean(isActive && speakingPart);
  const isSpeakingId = isSpeakingNow && isIndonesianPart(speakingPart);
  const isSpeakingEn = isSpeakingNow && !isSpeakingId;

  const advancedCount = getAdvancedContentCount(item);
  const hasAdvanced = hasAdvancedContent(item);
  const loadedAudioSet = new Set(String(loadedAudioParts || '').split('|').filter(Boolean));
  const loadedAudioCount = loadedAudioSet.size;
  const audioSourceByPart = useMemo(() => Object.fromEntries(
    String(audioSourceParts || '').split('|').filter(Boolean).map(entry => {
      const [part, source] = entry.split(':');
      return [part, source];
    })
  ), [audioSourceParts]);

  const blurClass = 'filter blur-sm bg-slate-100 dark:bg-slate-800 select-none cursor-pointer transition-[filter,background-color] duration-300';
  const revealedClass = 'filter-none bg-amber-50 dark:bg-amber-900/30 cursor-pointer transition-[filter,background-color] duration-300';
  const wordEnRevealKey = getMemoryRevealKey(rowId, 'word');
  const wordIdnRevealKey = getMemoryRevealKey(rowId, 'word_idn');
  const isWordEnHidden = isMemoryMode && isMemoryPartHidden(memorySettings, 'word');
  const isWordIdnHidden = isMemoryMode && isMemoryPartHidden(memorySettings, 'word_idn');
  const wordEnRevealed = revealedCells[wordEnRevealKey];
  const wordIdnRevealed = revealedCells[wordIdnRevealKey];
  const menuViewportStyle = useStableOverlayViewport(isMenuOpen);

  const genColorClass = generatorEngine === 'edge'
    ? 'text-teal-700 dark:text-teal-300 border-teal-200/80 dark:border-teal-800/80 bg-teal-50/70 dark:bg-teal-950/35 hover:bg-teal-100/80 dark:hover:bg-teal-950/60'
    : 'text-indigo-700 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/35 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/60';

  const cardFrameClass = isSpeakingEn
    ? 'bg-white dark:bg-slate-900 border-blue-400/90 dark:border-blue-500/85 border-l-[3px] border-l-blue-600 dark:border-l-blue-400 ring-1 ring-blue-400/35 dark:ring-blue-500/35 shadow-sm'
    : isSpeakingId
      ? 'bg-white dark:bg-slate-900 border-violet-400/90 dark:border-violet-500/85 border-l-[3px] border-l-violet-600 dark:border-l-violet-400 ring-1 ring-violet-400/35 dark:ring-violet-500/35 shadow-sm'
      : isActive
        ? 'bg-white dark:bg-slate-900 border-indigo-300 dark:border-indigo-500/75 border-l-[3px] border-l-indigo-500 dark:border-l-indigo-400 ring-1 ring-indigo-300/30 dark:ring-indigo-500/25 shadow-xs'
        : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700';

  const miniPlayClass = (playing, partActive, isId = false) => `w-5 h-5 flex items-center justify-center rounded-full border transition-colors ${
    playing
      ? 'bg-red-50 dark:bg-red-950/40 text-red-500 dark:text-red-400 border-red-200 dark:border-red-800'
      : partActive
        ? isId
          ? 'bg-violet-600 border-violet-600 text-white'
          : 'bg-blue-600 border-blue-600 text-white'
        : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-indigo-600 dark:hover:text-indigo-300'
  }`;

  const openAudioPanel = (e) => {
    e?.stopPropagation?.();
    onMenuToggle(null);
    setAudioPanelOpen(true);
  };

  return (
    <div style={style} className="absolute left-0 right-0 px-2 py-1.5 md:py-2 z-0">
      <div
        id={rowId}
        data-active-card={isActive ? 'true' : undefined}
        data-playing-part={isActive && speakingPart || undefined}
        onClick={(e) => { e.stopPropagation(); handleRowClick(item, idx); }}
        className={`h-full rounded-xl border p-2.5 md:p-3 flex flex-col justify-between transition-[background-color,border-color,box-shadow] hover:shadow-sm cursor-pointer relative ${cardFrameClass}`}
      >
        {hasAdvanced && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onToggleAdvanced(); }}
            className={`md:hidden absolute top-2 right-11 z-20 h-7 px-2 rounded-full border flex items-center gap-1 text-[9px] font-bold transition-colors ${
              advancedExpanded
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border-slate-200 dark:border-slate-700'
            }`}
            title="INFO + EXP1–EXP5"
          >
            <Layers className="w-3 h-3" /> ADV
          </button>
        )}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onMenuToggle(rowId); }}
          className="md:hidden absolute top-2 right-2 z-20 h-8 w-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Vocabulary actions"
        >
          <MoreVertical className="w-5 h-5" />
        </button>

        <div className="flex flex-col md:flex-row justify-between items-start gap-1.5 md:gap-2 h-full">
          <div className="flex-1 w-full min-w-0 overflow-hidden flex flex-col gap-0.5 md:gap-1 h-full">
            <div className="vocabulary-header flex items-start md:items-center gap-2 md:gap-2.5 flex-shrink-0 mb-0.5 md:mb-1">
              <div className="w-9 md:w-11 flex flex-col items-center mt-1 md:mt-0 gap-0.5 flex-shrink-0">
                <span className={`text-xs font-mono font-semibold tabular-nums ${
                  isSpeakingEn
                    ? 'text-blue-700 dark:text-blue-300'
                    : isSpeakingId
                      ? 'text-violet-700 dark:text-violet-300'
                      : isActive
                        ? 'text-indigo-600 dark:text-indigo-300'
                        : 'text-slate-400 dark:text-slate-500'
                }`}>
                  #{item.displayId}
                </span>
                {changeType && (
                  <span className={`text-[8px] leading-none px-1 py-0.5 rounded font-bold tracking-wide ${
                    changeType === 'added'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}>
                    {changeType === 'added' ? 'NEW' : 'EDITED'}
                  </span>
                )}
              </div>

              <button
                type="button"
                aria-label={independentPlayingId === `${rowId}-word` ? `Stop ${item.word}` : `Play ${item.word}`}
                title={independentPlayingId === `${rowId}-word` ? 'Stop pronunciation' : 'Play word'}
                onClick={(e) => { e.stopPropagation(); handleIndependentPlay(item, 'word', `${rowId}-word`); }}
                className={`relative flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full border transition-colors mt-0.5 md:mt-0 ${
                  independentPlayingId === `${rowId}-word`
                    ? 'bg-red-50 dark:bg-red-950/40 text-red-500 dark:text-red-400 border-red-200 dark:border-red-800'
                    : isWordActive
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-300'
                }`}
              >
                {independentPlayingId === `${rowId}-word` ? <X className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
                <AudioSourceDot source={audioSourceByPart.word} />
              </button>

              <div className="flex-1 min-w-0">
                {/* Mobile Word + Meaning stack */}
                <div className="md:hidden min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0 pr-[76px]">
                    <div
                      className={`min-w-0 rounded-md ${isWordEnHidden ? (wordEnRevealed ? revealedClass : blurClass) : ''}`}
                      onClick={(e) => isWordEnHidden && toggleCellReveal(e, wordEnRevealKey)}
                    >
                      <h3
                        data-speaking-language={isWordActive ? 'en' : undefined}
                        className={`min-w-0 truncate text-base leading-snug transition-colors ${
                          isWordActive
                            ? 'rounded-md bg-blue-100/95 dark:bg-blue-950/80 text-blue-900 dark:text-blue-100 ring-1 ring-blue-400/75 dark:ring-blue-500/75 px-1.5 font-bold'
                            : 'text-slate-900 dark:text-slate-100 font-semibold'
                        }`}
                      >
                        {capitalizeDisplayText(item.word)}
                      </h3>
                    </div>
                    {item.partOfSpeech && (
                      <span className="text-[10px] italic border px-1 rounded flex-shrink-0 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700">
                        {item.partOfSpeech}
                      </span>
                    )}
                  </div>
                  {item.meaningWord && (
                    <div
                      data-speaking-language={isWordIdnActive ? 'id' : undefined}
                      className={`mt-1 h-6 max-w-full rounded-md border px-1.5 flex items-center gap-1.5 transition-colors ${
                        isWordIdnActive
                          ? 'bg-violet-100/95 dark:bg-violet-950/80 border-violet-400/80 dark:border-violet-500/80 ring-1 ring-violet-400/60 text-violet-950 dark:text-violet-100 font-bold'
                          : 'text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/50'
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={`${independentPlayingId === `${rowId}-word-idn` ? 'Stop' : 'Play'} translation for ${item.word}`}
                        onClick={(e) => { e.stopPropagation(); handleIndependentPlay(item, 'word_idn', `${rowId}-word-idn`); }}
                        className={`${miniPlayClass(independentPlayingId === `${rowId}-word-idn`, isWordIdnActive, true)} relative shrink-0`}
                        title="Play word translation"
                      >
                        {independentPlayingId === `${rowId}-word-idn` ? <X className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 fill-current" />}
                        <AudioSourceDot source={audioSourceByPart.word_idn} />
                      </button>
                      <span
                        className={`min-w-0 flex-1 truncate text-[11px] ${isWordIdnHidden ? (wordIdnRevealed ? revealedClass : blurClass) : ''}`}
                        onClick={(e) => isWordIdnHidden && toggleCellReveal(e, wordIdnRevealKey)}
                      >
                        {capitalizeDisplayText(item.meaningWord)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Desktop Word + Meaning + Metadata row */}
                <div className="hidden md:flex md:items-center gap-1.5 lg:gap-2 min-w-0">
                  <div
                    className={`min-w-0 max-w-[48%] shrink-[0.25] rounded-md ${isWordEnHidden ? (wordEnRevealed ? revealedClass : blurClass) : ''}`}
                    onClick={(e) => isWordEnHidden && toggleCellReveal(e, wordEnRevealKey)}
                  >
                    <h3
                      data-speaking-language={isWordActive ? 'en' : undefined}
                      className={`text-base lg:text-lg leading-snug line-clamp-1 transition-colors ${
                        isWordActive
                          ? 'rounded-md bg-blue-100/95 dark:bg-blue-950/80 text-blue-900 dark:text-blue-100 ring-1 ring-blue-400/75 dark:ring-blue-500/75 px-1.5 font-bold'
                          : 'text-slate-900 dark:text-slate-100 font-semibold'
                      }`}
                    >
                      {capitalizeDisplayText(item.word)}
                    </h3>
                  </div>
                  {item.partOfSpeech && (
                    <span className="text-[10px] italic border px-1 py-0.5 rounded flex-shrink-0 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700">
                      {item.partOfSpeech}
                    </span>
                  )}
                  {item.meaningWord && (
                    <div
                      data-speaking-language={isWordIdnActive ? 'id' : undefined}
                      className={`text-[11px] border pl-1 pr-1.5 py-0.5 rounded-md flex items-center gap-1 min-w-0 transition-colors ${
                        isWordIdnActive
                          ? 'bg-violet-100/95 dark:bg-violet-950/80 border-violet-400/80 dark:border-violet-500/80 ring-1 ring-violet-400/60 text-violet-950 dark:text-violet-100 font-bold'
                          : 'text-slate-600 dark:text-slate-300 border-slate-200/90 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/50'
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={`${independentPlayingId === `${rowId}-word-idn` ? 'Stop' : 'Play'} translation for ${item.word}`}
                        onClick={(e) => { e.stopPropagation(); handleIndependentPlay(item, 'word_idn', `${rowId}-word-idn`); }}
                        className={`${miniPlayClass(independentPlayingId === `${rowId}-word-idn`, isWordIdnActive, true)} relative shrink-0`}
                        title="Play word translation"
                      >
                        {independentPlayingId === `${rowId}-word-idn` ? <X className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5 fill-current" />}
                        <AudioSourceDot source={audioSourceByPart.word_idn} />
                      </button>
                      <span
                        className={`truncate ${isWordIdnHidden ? (wordIdnRevealed ? revealedClass : blurClass) : ''}`}
                        onClick={(e) => isWordIdnHidden && toggleCellReveal(e, wordIdnRevealKey)}
                      >
                        {capitalizeDisplayText(item.meaningWord)}
                      </span>
                    </div>
                  )}
                  {item.vocabId && (
                    <span className="vocabulary-id hidden xl:inline-flex max-w-24 truncate text-[10px] font-mono border px-1 rounded text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700/80">
                      {item.vocabId}
                    </span>
                  )}
                  {masteryTrackable && (
                    <MasteryStatusControl state={masteryState} onCycle={onCycleMastery} compact className="hidden md:inline-flex flex-shrink-0" />
                  )}
                </div>
              </div>

              {hasAdvanced && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onToggleAdvanced(); }}
                  className={`hidden md:flex items-center gap-1 px-1.5 py-1 rounded-md border text-[10px] font-semibold flex-shrink-0 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                    advancedExpanded
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-indigo-700 dark:text-indigo-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700'
                  }`}
                  title="Open INFO + EXP1–EXP5"
                >
                  <Layers className="w-3 h-3" /> ADV {advancedCount}
                </button>
              )}
              {isWordUsingLocal ? (
                <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/60 px-1.5 py-0.5 rounded-md font-semibold hidden lg:flex items-center gap-0.5 shrink-0">
                  <Hash className="w-3 h-3" /> Local
                </span>
              ) : (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold hidden lg:flex shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  TTS
                </span>
              )}
            </div>

            <InlineLearningCarousel
              item={item}
              rowId={rowId}
              isActive={isActive}
              speakingPart={speakingPart}
              playbackSequence={playbackSequence}
              independentPlayingId={independentPlayingId}
              handleIndependentPlay={handleIndependentPlay}
              isMemoryMode={isMemoryMode}
              memorySettings={memorySettings}
              revealedCells={revealedCells}
              toggleCellReveal={toggleCellReveal}
              blurClass={blurClass}
              revealedClass={revealedClass}
              audioSourceByPart={audioSourceByPart}
            />
          </div>

          <div className="hidden md:flex md:flex-col md:ml-1.5 justify-center items-end w-[76px] gap-1.5 flex-shrink-0 md:border-l md:pl-2 border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); toggleStudyItem(item.id); }}
              className={`w-full h-[24px] flex items-center justify-center gap-1 rounded-md border text-[10px] font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                isInQueue
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {isInQueue ? <CheckCircle className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
              <span>{isInQueue ? 'Added' : 'Add'}</span>
            </button>
            <div className="flex gap-1 w-full">
              <button
                type="button"
                aria-label={`Edit ${item.word}`}
                disabled={destructiveActionsLocked}
                onClick={(e) => { e.stopPropagation(); if (destructiveActionsLocked) return; onEditItem(item); }}
                className={`flex-1 h-[24px] flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${destructiveActionsLocked ? 'opacity-35 cursor-not-allowed' : ''}`}
                title={destructiveActionsLocked ? 'Edit locked while audio task is running' : 'Edit vocabulary'}
              >
                <Edit3 className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${item.word}`}
                disabled={destructiveActionsLocked}
                onClick={(e) => { e.stopPropagation(); if (destructiveActionsLocked) return; onDeleteItem(item); }}
                className={`flex-1 h-[24px] flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${destructiveActionsLocked ? 'opacity-35 cursor-not-allowed' : ''}`}
                title={destructiveActionsLocked ? 'Delete locked while audio task is running' : 'Delete vocabulary'}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
            <button
              type="button"
              onClick={openAudioPanel}
              className={`w-full min-h-[34px] px-1.5 rounded-lg border flex flex-col items-center justify-center leading-tight transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${genColorClass}`}
              title="Audio download / replace"
            >
              <span className="flex items-center gap-1 text-[10px] font-bold">
                {aiLoadingId?.startsWith(`${item.id}-`) ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />} Audio
              </span>
              <span className="text-[9px] font-medium opacity-80">
                {isSystemBusy ? 'Running' : loadedAudioCount ? `${loadedAudioCount} ready` : 'Download'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {isMenuOpen && typeof document !== 'undefined' && createPortal(
        <>
          <button
            type="button"
            aria-label="Close vocabulary actions"
            onClick={() => onMenuToggle(null)}
            className="md:hidden fixed inset-x-0 top-0 z-[84] bg-slate-950/45 backdrop-blur-[1px]"
            style={{ height: '100lvh' }}
          />
          <div className="md:hidden fixed top-0 left-0 z-[85] flex items-center justify-center p-4 overflow-hidden pointer-events-none" style={menuViewportStyle} onClick={(e) => e.stopPropagation()}>
            <section className="pointer-events-auto relative z-10 w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-3" style={{ maxHeight: `calc(var(--prolingo-overlay-height, 100dvh) - ${MOBILE_BOTTOM_PLAYER_RESERVE + 28}px - env(safe-area-inset-bottom, 0px))` }}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{capitalizeDisplayText(item.word)}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Vocabulary actions</p>
                </div>
                <button type="button" aria-label="Close actions" onClick={() => onMenuToggle(null)} className="h-8 w-8 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={(e) => { e.stopPropagation(); toggleStudyItem(item.id); onMenuToggle(null); }} className={`min-h-10 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold border ${isInQueue ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'}`}>
                  {isInQueue ? <CheckCircle className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {isInQueue ? 'In Queue' : 'Add Queue'}
                </button>
                {masteryTrackable ? <MasteryStatusControl state={masteryState} onCycle={() => { onCycleMastery(); onMenuToggle(null); }} className="w-full min-h-10" /> : <div />}
                <button disabled={destructiveActionsLocked} onClick={(e) => { e.stopPropagation(); if (destructiveActionsLocked) return; onEditItem(item); onMenuToggle(null); }} className={`min-h-10 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 ${destructiveActionsLocked ? 'opacity-35 cursor-not-allowed' : ''}`}>
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                <button disabled={destructiveActionsLocked} onClick={(e) => { e.stopPropagation(); if (destructiveActionsLocked) return; onDeleteItem(item); onMenuToggle(null); }} className={`min-h-10 px-3 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 ${destructiveActionsLocked ? 'opacity-35 cursor-not-allowed' : ''}`}>
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
                <button onClick={openAudioPanel} className={`col-span-2 min-h-11 px-3 rounded-xl flex items-center justify-between gap-2 text-xs font-bold border ${genColorClass}`}>
                  <span className="flex items-center gap-2"><Download className="w-3.5 h-3.5" /> Audio</span>
                  <span className="text-[10px] opacity-80">{isSystemBusy ? 'Open · running' : loadedAudioCount ? `${loadedAudioCount} ready` : generatorEngine.toUpperCase()}</span>
                </button>
              </div>
            </section>
          </div>
        </>,
        document.body
      )}

      <AdvancedExpressionPanel
        open={advancedExpanded}
        onClose={onToggleAdvanced}
        item={item}
        rowId={rowId}
        isActive={isActive}
        speakingPart={speakingPart}
        independentPlayingId={independentPlayingId}
        handleIndependentPlay={handleIndependentPlay}
        isMemoryMode={isMemoryMode}
        memorySettings={memorySettings}
        revealedCells={revealedCells}
        toggleCellReveal={toggleCellReveal}
        blurClass={blurClass}
        revealedClass={revealedClass}
        playbackSequence={playbackSequence}
        audioSourceByPart={audioSourceByPart}
      />
      <AudioDownloadPanel
        open={audioPanelOpen}
        onClose={() => setAudioPanelOpen(false)}
        item={item}
        generatorEngine={generatorEngine}
        isSystemBusy={isSystemBusy}
        isBatchDownloading={isBatchDownloading}
        aiLoadingId={aiLoadingId}
        generateAIAudio={generateAIAudio}
        loadedAudioParts={loadedAudioParts}
        audioActionParts={audioActionParts}
        playbackSequence={playbackSequence}
        downloadVoiceEn={downloadVoiceEn}
        downloadVoiceId={downloadVoiceId}
        exportAudioMp3={exportTableAudioMp3}
        exportCardMp3={exportTableCardMp3}
        exportCardZip={exportTableCardZip}
        removeStagedAudio={removeTableStagedAudio}
        cancelActiveGeneration={cancelActiveAudioGeneration}
      />
    </div>
  );
}, (prev, next) => (
  prev.item === next.item &&
  prev.isActive === next.isActive &&
  prev.isSystemBusy === next.isSystemBusy &&
  prev.isBatchDownloading === next.isBatchDownloading &&
  prev.isInQueue === next.isInQueue &&
  prev.independentPlayingId === next.independentPlayingId &&
  prev.speakingPart === next.speakingPart &&
  prev.isMemoryMode === next.isMemoryMode &&
  prev.memorySettings === next.memorySettings &&
  prev.revealedCells === next.revealedCells &&
  prev.preferLocalAudio === next.preferLocalAudio &&
  prev.localWordUrl === next.localWordUrl &&
  prev.localWordIdnUrl === next.localWordIdnUrl &&
  prev.localSentUrl === next.localSentUrl &&
  prev.localMeaningUrl === next.localMeaningUrl &&
  prev.loadedAudioParts === next.loadedAudioParts &&
  prev.audioActionParts === next.audioActionParts &&
  prev.audioInventory === next.audioInventory &&
  prev.aiLoadingId === next.aiLoadingId &&
  prev.style.height === next.style.height && prev.style.top === next.style.top &&
  prev.activeMenuId === next.activeMenuId &&
  prev.changeType === next.changeType &&
  prev.generatorEngine === next.generatorEngine &&
  prev.edgeRate === next.edgeRate && prev.edgePitch === next.edgePitch &&
  prev.advancedExpanded === next.advancedExpanded &&
  prev.masteryState === next.masteryState &&
  prev.masteryTrackable === next.masteryTrackable &&
  prev.playbackSequence === next.playbackSequence &&
  prev.audioSourceParts === next.audioSourceParts &&
  prev.downloadVoiceEn === next.downloadVoiceEn &&
  prev.downloadVoiceId === next.downloadVoiceId
));

// --- OPTIMIZED ROW COMPONENT (TEXT MODE) ---
export const MemoizedTextRow = memo(({
  item,
  style,
  isActive,
  isTextActive,
  handleManualRowClick,
  handleDeleteTextItem,
  localTextUrl,
  isSystemBusy,
  generateAIAudio,
  aiLoadingId,
  preferLocalAudio,
  generatorEngine
}) => {
  const GenIcon = generatorEngine === 'edge' ? Server : Wand2;
  const genColorClass = generatorEngine === 'edge'
    ? 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/40'
    : 'text-indigo-600 dark:text-indigo-400 bg-slate-50 dark:bg-slate-800 border-indigo-100 dark:border-indigo-900 hover:bg-indigo-50 dark:hover:bg-indigo-900/30';

  return (
    <div style={style} className="absolute left-0 right-0 w-full px-2 py-1">
      <div
        id={`row-${item.id}`}
        onClick={(e) => {
          e.stopPropagation();
          handleManualRowClick(item, item.virtualIdx);
        }}
        className={`h-full rounded-xl px-3 py-2 transition-all hover:shadow-sm flex items-start gap-3 cursor-pointer overflow-hidden border ${
          isActive
            ? 'bg-white dark:bg-slate-900 border-blue-400 dark:border-blue-500 border-l-[3px] border-l-blue-600 ring-1 ring-blue-400/30 shadow-xs'
            : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800'
        }`}
      >
        <div className="flex flex-col items-center gap-1 mt-0.5 flex-shrink-0">
          <span className={`text-xs font-mono w-6 text-center ${isActive ? 'text-blue-700 dark:text-blue-300 font-semibold' : 'text-slate-400 dark:text-slate-500'}`}>#{item.displayId}</span>
          {localTextUrl && preferLocalAudio ? <Hash className="w-3 h-3 text-emerald-500" /> : <FileText className={`w-3 h-3 ${isActive ? 'text-blue-400' : 'text-slate-300 dark:text-slate-600'}`} />}
        </div>
        <p className={`text-sm flex-1 leading-relaxed whitespace-pre-line overflow-hidden text-ellipsis line-clamp-3 md:line-clamp-2 ${isTextActive ? 'rounded bg-blue-100/90 dark:bg-blue-950/75 px-1.5 font-semibold text-blue-950 dark:text-blue-100' : 'text-slate-700 dark:text-slate-300'}`}>{item.text}</p>
        <div className="flex items-center gap-1 flex-shrink-0" onClick={e => e.stopPropagation()}>
          <button type="button" aria-label="Delete text row" onClick={(e) => { e.stopPropagation(); handleDeleteTextItem(item.virtualIdx); }} className="p-1.5 rounded-md border transition-colors mr-1 bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-700 hover:bg-red-50 hover:text-red-500 hover:border-red-200">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button disabled={isSystemBusy} onClick={() => generateAIAudio(item, 'full')} className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-bold transition-[background-color,border-color,opacity] ${localTextUrl ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : genColorClass} ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}>
            {aiLoadingId === `${item.id}-full` ? <Loader2 className="w-3 h-3 animate-spin" /> : localTextUrl ? <CheckCircle className="w-3 h-3" /> : <GenIcon className="w-3 h-3" />} {localTextUrl ? 'Replace' : 'Gen'}
          </button>
        </div>
      </div>
    </div>
  );
}, (prev, next) => (
  prev.item === next.item &&
  prev.style.height === next.style.height && prev.style.top === next.style.top &&
  prev.isActive === next.isActive &&
  prev.isTextActive === next.isTextActive &&
  prev.isSystemBusy === next.isSystemBusy &&
  prev.localTextUrl === next.localTextUrl &&
  prev.aiLoadingId === next.aiLoadingId &&
  prev.preferLocalAudio === next.preferLocalAudio &&
  prev.generatorEngine === next.generatorEngine
));

export default MemoizedRow;
