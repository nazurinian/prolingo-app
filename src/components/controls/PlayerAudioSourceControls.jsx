import React from 'react';
import { FolderCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import TableLocalAudioVoiceControls from './TableLocalAudioVoiceControls';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

export default function PlayerAudioSourceControls({
  currentMapCount,
  mode,
  renderStatusBadge,
  preferLocalAudio,
  setPreferLocalAudio,
  isSystemBusy,
  tableAudioVoiceOptions = [],
  tableLocalAudioVoiceMode = 'auto',
  setTableLocalAudioVoiceMode,
  tableAudioVoicePriority = [],
  moveTableLocalAudioVoicePriority,
  pendingFolder = null,
  onApprovePendingFolder = null
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-wide text-slate-600 dark:text-slate-300">
          Audio Source
        </p>
        {renderStatusBadge()}
      </div>

      <button
        type="button"
        onClick={() => currentMapCount > 0 && setPreferLocalAudio(!preferLocalAudio)}
        disabled={currentMapCount === 0 || isSystemBusy}
        className={`w-full min-h-9 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
          currentMapCount === 0 || isSystemBusy
            ? 'border-slate-200/70 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 cursor-not-allowed'
            : preferLocalAudio
              ? 'border-indigo-200/90 dark:border-indigo-800/80 bg-indigo-50/75 dark:bg-indigo-950/35 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/70 dark:hover:bg-indigo-950/55'
              : 'border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        <span>{preferLocalAudio ? 'Local / Generated Audio' : 'Browser TTS'}</span>
        {preferLocalAudio
          ? <ToggleRight aria-hidden="true" className="w-5 h-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          : <ToggleLeft aria-hidden="true" className="w-5 h-5 shrink-0 text-slate-400" />}
      </button>

      {mode === 'table' && pendingFolder && typeof onApprovePendingFolder === 'function' && (
        <div
          data-player-pending-folder-notice="true"
          className="rounded-lg border border-amber-200/90 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 p-2 space-y-1.5"
        >
          <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200 leading-snug">
            Folder pending review ({pendingFolder.count} {pendingFolder.count === 1 ? 'file' : 'files'})
          </p>
          <p className="text-[10px] text-amber-800/85 dark:text-amber-300/85 leading-snug">
            Approve matching files from <span className="font-semibold">{pendingFolder.name}</span> before playback attaches them.
          </p>
          <button
            type="button"
            disabled={isSystemBusy}
            onClick={onApprovePendingFolder}
            className={`w-full min-h-8 rounded-md bg-amber-600 hover:bg-amber-700 text-white px-2.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <FolderCheck aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
            <span>Review folder ({pendingFolder.count} pending)</span>
          </button>
        </div>
      )}

      <TableLocalAudioVoiceControls
        mode={mode}
        voiceOptions={tableAudioVoiceOptions}
        voiceMode={tableLocalAudioVoiceMode}
        onVoiceModeChange={setTableLocalAudioVoiceMode}
        voicePriority={tableAudioVoicePriority}
        onMovePriority={moveTableLocalAudioVoicePriority}
        slotCount={currentMapCount}
        disabled={isSystemBusy}
      />
    </div>
  );
}
