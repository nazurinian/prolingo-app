import React, { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal, AlertCircle, Link2, Unlink2 } from 'lucide-react';
import CommitOnReleaseRange from '../../common/CommitOnReleaseRange.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { isBookGlobalAudioDirty } from '../../../domain/text/bookQaGlobalAudioDomain.js';
import { TEXT_STRUCTURED_AUDIO_SOURCE_MODES } from '../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import {
  BOOK_QA_SOURCE_OPTIONS,
  collectActiveWorkspaceAudioOverrides,
  formatBookSpeed
} from './bookQaAudioUiUtils.js';

export default function BookQaQuickAudio({
  playbackPreferences,
  generationPreferences,
  activeDocumentTree,
  onApplyGlobalAudio,
  onOpenWorkspaceAudio,
  compact = false,
  disabled = false
}) {
  const [enPreview, setEnPreview] = useState(null);
  const [idPreview, setIdPreview] = useState(null);

  const sourceMode = playbackPreferences?.audioSourceMode || TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST;
  const enRate = playbackPreferences?.browserTextRate ?? 1;
  const idRate = playbackPreferences?.browserMeaningRate ?? 1;
  const ratesLinked = playbackPreferences?.browserRatesLinked !== false;

  const isSourceDirty = useMemo(
    () => isBookGlobalAudioDirty({ playback: playbackPreferences, generation: generationPreferences }, { field: 'source' }),
    [playbackPreferences, generationPreferences]
  );
  const isSpeedDirty = useMemo(
    () => isBookGlobalAudioDirty({ playback: playbackPreferences, generation: generationPreferences }, { field: 'playbackRate' }),
    [playbackPreferences, generationPreferences]
  );
  const isQuickDirty = isSourceDirty || isSpeedDirty;

  const overrides = useMemo(
    () => collectActiveWorkspaceAudioOverrides(activeDocumentTree, {
      globalTextRate: enRate,
      globalMeaningRate: idRate,
      globalPins: playbackPreferences?.bookRecordedPins || null
    }),
    [activeDocumentTree, enRate, idRate, playbackPreferences?.bookRecordedPins]
  );

  const customLocalWithoutPin = sourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL && !overrides.hasAnyActivePin;

  const handleResetQuick = () => {
    if (disabled || !isQuickDirty) return;
    if (isSourceDirty) onApplyGlobalAudio?.({ field: 'source', reset: true });
    if (isSpeedDirty) onApplyGlobalAudio?.({ field: 'playbackRate', reset: true });
  };

  return (
    <section
      data-book-qa-quick-audio="true"
      aria-label="Global Quick Audio"
      className={compact ? 'space-y-2.5' : 'space-y-3'}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Quick Audio · Global
          </p>
        </div>
        <button
          type="button"
          disabled={disabled || !isQuickDirty}
          onClick={handleResetQuick}
          data-book-qa-quick-reset="true"
          title={isQuickDirty ? 'Reset Global source and listening speeds to defaults' : 'Global source and speeds are already at defaults'}
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing} border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-700 dark:hover:text-indigo-200`}
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Global Audio Source */}
      <div className="space-y-1">
        <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Audio Source
        </span>
        <div
          role="radiogroup"
          aria-label="Global Audio Source"
          className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 p-0.5 border border-slate-200/80 dark:border-slate-700/80"
        >
          {BOOK_QA_SOURCE_OPTIONS.map(option => {
            const active = sourceMode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                data-book-qa-source-option={option.value}
                onClick={() => onApplyGlobalAudio?.({ field: 'source', value: option.value })}
                className={`min-h-8 rounded-md px-1.5 py-1 text-[10px] font-semibold transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {option.shortLabel}
              </button>
            );
          })}
        </div>
        {customLocalWithoutPin && (
          <p
            role="note"
            data-book-qa-custom-local-notice="true"
            className="flex items-start gap-1.5 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/30 px-2 py-1.5 text-[10px] leading-snug text-amber-800 dark:text-amber-200"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>No recorded profile pin is set yet — playback falls back to Browser TTS until a profile is pinned.</span>
          </p>
        )}
      </div>

      {/* Global Default Listening Speed */}
      <div className="space-y-2 rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/40 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Default Speed
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500">
            {ratesLinked ? <Link2 className="w-3 h-3" aria-hidden="true" /> : <Unlink2 className="w-3 h-3" aria-hidden="true" />}
            <span>{ratesLinked ? 'Linked' : 'Independent'}</span>
          </span>
        </div>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600 dark:text-slate-300">English (EN)</span>
            <span
              data-book-qa-quick-speed-value="text"
              className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums"
            >
              {formatBookSpeed(enPreview ?? enRate)}
            </span>
          </div>
          <CommitOnReleaseRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={enRate}
            disabled={disabled}
            aria-label="Global English default listening speed"
            data-book-qa-quick-speed="text"
            onPreview={setEnPreview}
            onCommit={nextValue => onApplyGlobalAudio?.({ field: 'playbackRate', channel: 'text', value: nextValue })}
            className="w-full accent-indigo-600 cursor-pointer h-2"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600 dark:text-slate-300">Indonesian (ID)</span>
            <span
              data-book-qa-quick-speed-value="meaning"
              className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums"
            >
              {formatBookSpeed(idPreview ?? idRate)}
            </span>
          </div>
          <CommitOnReleaseRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={idRate}
            disabled={disabled}
            aria-label="Global Indonesian default listening speed"
            data-book-qa-quick-speed="meaning"
            onPreview={setIdPreview}
            onCommit={nextValue => onApplyGlobalAudio?.({ field: 'playbackRate', channel: 'meaning', value: nextValue })}
            className="w-full accent-indigo-600 cursor-pointer h-2"
          />
        </label>
      </div>

      {/* Truthful Active Override Disclosure */}
      {overrides.hasAnySpeedOverride && (
        <div
          data-book-qa-override-disclosure="true"
          className="rounded-lg border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/30 px-2.5 py-2 text-[10px] leading-snug text-indigo-900 dark:text-indigo-200 space-y-1"
        >
          <p className="font-semibold">
            Workspace overrides active (not governed by Global speed):
          </p>
          <p className="text-indigo-800/90 dark:text-indigo-200/90">
            {overrides.speedOverrides.slice(0, 3).map(item => (
              item.rate != null ? `${item.label} (${formatBookSpeed(item.rate)})` : item.label
            )).join(' · ')}
            {overrides.speedOverrides.length > 3 ? ` +${overrides.speedOverrides.length - 3} more` : ''}
          </p>
          {typeof onOpenWorkspaceAudio === 'function' && (
            <button
              type="button"
              onClick={() => onOpenWorkspaceAudio()}
              className={`inline-flex items-center gap-1 font-bold text-indigo-700 dark:text-indigo-300 underline underline-offset-2 hover:text-indigo-900 dark:hover:text-white ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <SlidersHorizontal className="w-3 h-3" aria-hidden="true" />
              <span>View in Workspace Audio</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}

