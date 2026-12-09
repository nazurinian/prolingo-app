import React from 'react';
import { Play, Square, Loader2 } from 'lucide-react';
import { buildSampleAuditionId } from '../../../../services/playback/bookSampleAuditionService.js';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';

/**
 * Compact managed sample audition Play/Stop button (F6-C4 Section C).
 * Plays ONLY a verified stored recording matching the exact (workspace, channel, profileKey).
 * Disabled when no verified recording is available for that exact profile — never substitutes
 * Browser TTS or another voice, and never generates new audio.
 */
export default function SampleAuditionButton({
  sampleAudition,
  connection,
  workspace,
  channel,
  profileKey,
  label,
  inventory,
  readySlots,
  sampleScope,
  available = false,
  unavailableReason = 'No verified local recording saved for this exact profile',
  compact = false,
  testId = ''
}) {
  const sampleId = buildSampleAuditionId(workspace?.uid, channel, profileKey, sampleScope);
  const state = sampleAudition?.state;
  const isCurrent = Boolean(sampleId && state?.sampleId === sampleId);
  const isPlaying = isCurrent && state?.status === 'playing';
  const isLoading = isCurrent && state?.status === 'loading';
  const disabled = !available || !sampleAudition?.playSample || !sampleId;

  const handleClick = () => {
    if (disabled) return;
    if (isPlaying || isLoading) {
      sampleAudition.stopSample?.();
      return;
    }
    void sampleAudition.playSample({
      connection,
      workspace,
      channel,
      profileKey,
      label,
      inventory,
      readySlots,
      sampleScope
    });
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={isPlaying || isLoading}
      aria-label={
        disabled
          ? `Sample unavailable: ${unavailableReason}`
          : isPlaying || isLoading
            ? `Stop sample for ${label || 'selected voice'}`
            : `Play verified sample for ${label || 'selected voice'}`
      }
      title={disabled ? unavailableReason : isPlaying ? 'Stop sample playback' : 'Play verified local sample'}
      data-c4-sample-btn={testId || profileKey || 'sample'}
      data-c4-sample-state={disabled ? 'disabled' : isPlaying ? 'playing' : isLoading ? 'loading' : 'ready'}
      onClick={handleClick}
      className={`${compact ? 'min-h-7 px-2 text-[11px]' : 'min-h-8 px-2.5 text-xs'} rounded-lg border font-bold inline-flex items-center gap-1 shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing} ${
        isPlaying || isLoading
          ? 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700'
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-200'
      }`}
    >
      {isLoading ? (
        <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
      ) : isPlaying ? (
        <Square className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
      ) : (
        <Play className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
      )}
      <span>{isLoading ? 'Loading' : isPlaying ? 'Stop' : 'Sample'}</span>
    </button>
  );
}
