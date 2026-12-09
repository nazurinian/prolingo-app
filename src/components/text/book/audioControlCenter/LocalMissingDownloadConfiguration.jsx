import React, { useMemo } from 'react';
import { Download, Loader2, SlidersHorizontal } from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import {
  buildCanonicalEdgeProfile,
  formatChannelShort,
  formatCompactVoiceName,
  formatRenderVariantBadge,
  getEligibleEdgeVoicesForChannel,
  groupEdgeVoicesByRegionList
} from './audioControlCenterUtils.js';

export default function LocalMissingDownloadConfiguration({
  groups,
  choices,
  onChange,
  workspace,
  edgeVoices,
  onReview,
  onConfigureOther,
  disabled,
  reviewing,
  locked
}) {
  const groupedEligible = useMemo(() => Object.fromEntries(['text', 'meaning'].map(channel => [
    channel,
    groupEdgeVoicesByRegionList(getEligibleEdgeVoicesForChannel(edgeVoices, workspace, channel), channel)
  ])), [workspace, edgeVoices]);

  return (
    <section
      data-d1-local-download="true"
      className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-3.5 text-xs shadow-xs"
    >
      <div className="space-y-1">
        <h4 className="text-sm font-black text-slate-900 dark:text-white">Download Missing from Local Audio</h4>
        <p className="text-slate-500 dark:text-slate-400">
          Review the missing scope from Player Settings. Choose a recording voice for each unassigned role.
        </p>
      </div>

      <div className="space-y-2">
        {groups.map(({ key, label, channel, known, unresolved, targets }) => (
          <div
            key={key}
            className="rounded-xl border border-slate-200/90 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-900/55 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <strong className="text-slate-900 dark:text-white">{label}</strong>
                <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                  channel === 'text'
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200'
                    : 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200'
                }`}>
                  {formatChannelShort(channel)}
                </span>
              </div>
              <span className="rounded bg-slate-200/80 dark:bg-slate-700 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">
                {targets.length} target{targets.length === 1 ? '' : 's'}
              </span>
            </div>

            {known.length > 0 && (
              <p className="text-[11.5px] font-medium text-slate-700 dark:text-slate-200">
                {known.map(profile => (
                  `${formatCompactVoiceName(profile.voiceId, edgeVoices)} (${formatRenderVariantBadge(profile.rate, profile.pitch)})`
                )).join(', ')}
              </p>
            )}

            {unresolved.length > 0 && (
              <label className="block space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  Voice for unassigned targets
                </span>
                <select
                  aria-label={`${label} ${formatChannelShort(channel)} unassigned voice`}
                  data-d1-unassigned-voice={key}
                  disabled={locked}
                  value={choices[key]?.[unresolved[0]]?.voiceId ?? ''}
                  onChange={event => {
                    const voice = event.target.value;
                    onChange(
                      key,
                      voice
                        ? Object.fromEntries(unresolved.map(rep => [
                            rep,
                            buildCanonicalEdgeProfile(workspace, channel, voice, 0, 0, rep === 'full-paragraph' ? 'full' : 'split')?.profile
                          ]))
                        : null
                    );
                  }}
                  className={`w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <option value="">Choose a voice</option>
                  {groupedEligible[channel].map(({ regionLabel, voices }) => (
                    <optgroup key={regionLabel} label={`Edge Neural · ${regionLabel}`}>
                      {voices.map(voice => (
                        <option key={voice.id} value={voice.id}>
                          {formatCompactVoiceName(voice.id, edgeVoices)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          data-d1-other-download="true"
          disabled={locked}
          onClick={onConfigureOther}
          className={`min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Configure additional audio</span>
        </button>
        <button
          type="button"
          data-d1-review-missing="true"
          disabled={disabled}
          onClick={onReview}
          className={`min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          {reviewing ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
          <span>{reviewing ? 'Checking recordings…' : 'Review Download'}</span>
        </button>
      </div>
    </section>
  );
}
