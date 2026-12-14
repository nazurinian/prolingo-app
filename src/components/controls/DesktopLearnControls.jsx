import React from 'react';
import { Brain, ToggleLeft, ToggleRight } from 'lucide-react';
import MemoryModeFieldControls from './MemoryModeFieldControls';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

export default function DesktopLearnControls({
  mode,
  renderPlaybackSequenceBuilder,
  isMemoryMode,
  setIsMemoryMode,
  memorySettings,
  setMemorySettings,
  advancedDatasetStats
}) {
  if (mode === 'table') {
    return (
      <div className="space-y-3">
        {renderPlaybackSequenceBuilder(false)}

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-2.5 space-y-2">
          <button
            type="button"
            aria-pressed={isMemoryMode}
            onClick={() => setIsMemoryMode(!isMemoryMode)}
            className={`w-full min-h-9 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
              isMemoryMode
                ? 'border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300'
                : 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <span className="flex items-center gap-2">
              <Brain aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>Memory Mode</span>
            </span>
            {isMemoryMode
              ? <ToggleRight aria-hidden="true" className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              : <ToggleLeft aria-hidden="true" className="w-5 h-5 text-slate-400" />}
          </button>

          {isMemoryMode && (
            <MemoryModeFieldControls
              memorySettings={memorySettings}
              setMemorySettings={setMemorySettings}
              hasAdvanced={advancedDatasetStats.hasAdvanced}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-3 text-xs text-slate-500 dark:text-slate-400">
      Learning Sequence controls are available in Table mode.
    </div>
  );
}
