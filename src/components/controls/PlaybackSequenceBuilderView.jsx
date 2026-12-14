import React from 'react';
import { CheckSquare, ChevronDown, ChevronUp, RotateCcw, Shuffle, Square } from 'lucide-react';
import { V511_DELAY_OPTIONS, V511_PLAYBACK_PARTS, V511_PLAYBACK_PRESETS } from '../../constants/playbackConstants';
import { formatPlaybackDelay } from '../../utils/playbackSequenceUtils';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

export const renderPlaybackSequenceBuilderView = ({
  compact = false,
  playbackSequence,
  isPlaybackSequencePartAvailable,
  vocabularyPlayOrder,
  activeVocabularyOrder,
  changeVocabularyPlayOrder,
  isPlaying,
  reshuffleVocabularyPlayback,
  activePlaybackPreset,
  applyPlaybackPreset,
  shufflePlaybackSequence,
  resetPlaybackSequence,
  togglePlaybackSequencePart,
  setPlaybackSequencePartRepeat,
  movePlaybackSequencePart,
  playbackDelays,
  resetPlaybackDelays,
  setPlaybackDelay
}) => {
  const enabledCount = playbackSequence.filter(entry => entry.enabled).length;
  const enabledPlayCount = playbackSequence.reduce((total, entry) => {
    if (!entry.enabled || !isPlaybackSequencePartAvailable(entry.key)) return total;
    return total + Math.min(5, Math.max(1, Number.parseInt(entry.repeat, 10) || 1));
  }, 0);

  return (
    <div className="space-y-3">
      {/* 1. Vocabulary Play Order */}
      <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Play Order</p>
          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
            vocabularyPlayOrder === 'shuffle'
              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
              : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          }`}>
            {vocabularyPlayOrder === 'shuffle'
              ? `Shuffle${activeVocabularyOrder.cycle ? ` · C${activeVocabularyOrder.cycle}` : ''}`
              : 'Sequential'}
          </span>
        </div>
        <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
          <button
            type="button"
            onClick={() => changeVocabularyPlayOrder('sequential')}
            className={`min-h-8 rounded-lg border px-2 text-[11px] font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
              vocabularyPlayOrder === 'sequential'
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            Sequential
          </button>
          <button
            type="button"
            onClick={() => changeVocabularyPlayOrder('shuffle')}
            className={`min-h-8 rounded-lg border px-2 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
              vocabularyPlayOrder === 'shuffle'
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Shuffle aria-hidden="true" className="w-3 h-3" />
            <span>Shuffle</span>
          </button>
          <button
            type="button"
            disabled={vocabularyPlayOrder !== 'shuffle' || isPlaying}
            onClick={reshuffleVocabularyPlayback}
            aria-label="Create a fresh vocabulary shuffle order"
            title="Reshuffle order"
            className={`h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 inline-flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
          </button>
        </div>
        <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
          Shuffle plays every card once per round without changing audio slots.
        </p>
      </section>

      {/* 2. Playback Presets */}
      <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Playback Presets</p>
          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
            activePlaybackPreset === 'custom'
              ? 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200'
          }`}>
            {activePlaybackPreset === 'custom' ? 'Custom' : V511_PLAYBACK_PRESETS[activePlaybackPreset]?.shortLabel}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {Object.entries(V511_PLAYBACK_PRESETS).map(([key, preset]) => {
            const active = activePlaybackPreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => applyPlaybackPreset(key)}
                className={`text-left rounded-lg border px-2 py-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700'
                }`}
                title={preset.description}
              >
                <span className="block text-[11px] font-semibold leading-tight">{preset.label}</span>
                <span className={`block text-[10px] leading-snug mt-0.5 line-clamp-2 ${active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Playback Sequence */}
      <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Playback Sequence</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {enabledCount} enabled · {enabledPlayCount} {enabledPlayCount === 1 ? 'play' : 'plays'}/card
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={shufflePlaybackSequence}
              aria-label="Shuffle playback part order"
              title="Shuffle part order"
              className={`h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 inline-flex items-center justify-center ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={resetPlaybackSequence}
              aria-label="Reset playback sequence to default"
              title="Reset to Word EN → Sentence EN"
              className={`h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 inline-flex items-center justify-center ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className={`${compact ? 'overflow-visible' : 'max-h-72 overflow-y-auto overscroll-contain custom-scrollbar pr-0.5'} space-y-1.5`}>
          {playbackSequence.map((entry, index) => {
            const meta = V511_PLAYBACK_PARTS.find(part => part.key === entry.key);
            if (!meta) return null;
            const available = isPlaybackSequencePartAvailable(entry.key);
            const active = entry.enabled && available;
            const isId = meta.language === 'IDN';
            return (
              <div
                key={entry.key}
                className={`rounded-lg border px-2 py-1.5 space-y-1.5 transition-colors ${
                  active
                    ? isId
                      ? 'border-violet-200/90 dark:border-violet-800/80 bg-white dark:bg-slate-800/90'
                      : 'border-blue-200/90 dark:border-blue-800/80 bg-white dark:bg-slate-800/90'
                    : 'border-slate-200/80 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/40'
                } ${available ? '' : 'opacity-45'}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-4 text-center font-mono text-[10px] text-slate-400 dark:text-slate-500 shrink-0">
                    {index + 1}
                  </span>
                  <button
                    type="button"
                    aria-label={`Toggle ${meta.label}`}
                    aria-pressed={active}
                    disabled={!available}
                    onClick={() => togglePlaybackSequencePart(entry.key)}
                    className={`shrink-0 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing} rounded ${
                      active
                        ? isId
                          ? 'text-violet-600 dark:text-violet-400'
                          : 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {active ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    disabled={!available}
                    onClick={() => togglePlaybackSequencePart(entry.key)}
                    className={`flex-1 min-w-0 text-left text-xs font-semibold truncate disabled:cursor-not-allowed ${
                      active ? 'text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {meta.label}
                  </button>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      isId
                        ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                        : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    }`}
                  >
                    {isId ? 'ID' : 'EN'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pl-5">
                  <div
                    className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 overflow-hidden"
                    title="Repeat this part per card (1–5x)"
                  >
                    <button
                      type="button"
                      aria-label={`Decrease ${meta.label} repeat`}
                      disabled={!available || (entry.repeat || 1) <= 1}
                      onClick={() => setPlaybackSequencePartRepeat(entry.key, (entry.repeat || 1) - 1)}
                      className="w-7 h-6 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25"
                    >
                      −
                    </button>
                    <span className="min-w-[30px] text-center font-mono text-[10px] font-bold text-slate-700 dark:text-slate-200 border-x border-slate-200 dark:border-slate-700">
                      {entry.repeat || 1}x
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${meta.label} repeat`}
                      disabled={!available || (entry.repeat || 1) >= 5}
                      onClick={() => setPlaybackSequencePartRepeat(entry.key, (entry.repeat || 1) + 1)}
                      className="w-7 h-6 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-25"
                    >
                      +
                    </button>
                  </div>

                  <div className="inline-flex items-center gap-1" aria-label={`Reorder ${meta.label}`}>
                    <button
                      type="button"
                      aria-label={`Move ${meta.label} up`}
                      disabled={index === 0}
                      onClick={() => movePlaybackSequencePart(entry.key, -1)}
                      title="Move up"
                      className={`h-6 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 disabled:opacity-25 inline-flex items-center justify-center ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${meta.label} down`}
                      disabled={index === playbackSequence.length - 1}
                      onClick={() => movePlaybackSequencePart(entry.key, 1)}
                      title="Move down"
                      className={`h-6 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 disabled:opacity-25 inline-flex items-center justify-center ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {enabledCount === 0 && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2 text-[11px] font-medium text-amber-800 dark:text-amber-200">
            No playback parts enabled. Turn on at least one part.
          </div>
        )}
      </section>

      {/* 4. Delay Control */}
      <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Pause Delays</p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">Learning gaps only — speed unchanged.</p>
          </div>
          <button
            type="button"
            onClick={resetPlaybackDelays}
            className={`rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            Reset 300ms
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">Between parts</span>
            <select
              value={playbackDelays.partDelayMs}
              onChange={e => setPlaybackDelay('partDelayMs', e.target.value)}
              className={`w-full min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {V511_DELAY_OPTIONS.map(ms => <option key={`part-${ms}`} value={ms}>{formatPlaybackDelay(ms)}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">Between repeats</span>
            <select
              value={playbackDelays.repeatDelayMs}
              onChange={e => setPlaybackDelay('repeatDelayMs', e.target.value)}
              className={`w-full min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {V511_DELAY_OPTIONS.map(ms => <option key={`repeat-${ms}`} value={ms}>{formatPlaybackDelay(ms)}</option>)}
            </select>
          </label>
        </div>
      </section>
    </div>
  );
};
