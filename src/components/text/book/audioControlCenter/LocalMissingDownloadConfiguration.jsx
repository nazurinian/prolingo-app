import React, { useMemo } from 'react';
import { buildCanonicalEdgeProfile, formatChannelShort, formatCompactVoiceName, formatRenderVariantBadge,
  getEligibleEdgeVoicesForChannel } from './audioControlCenterUtils.js';

export default function LocalMissingDownloadConfiguration({ groups, choices, onChange, workspace, edgeVoices,
  onReview, onConfigureOther, disabled, reviewing, locked }) {
  const eligible = useMemo(() => Object.fromEntries(['text', 'meaning'].map(channel =>
    [channel, getEligibleEdgeVoicesForChannel(edgeVoices, workspace, channel)])), [workspace, edgeVoices]);
  return (
    <section data-d1-local-download="true" className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 text-xs">
      <h4 className="font-bold">Download Missing from Local Audio</h4>
      <p>Review the missing scope from Player Settings. Choose a recording voice for each unassigned role.</p>
      {groups.map(({ key, label, channel, known, unresolved, targets }) => (
        <div key={key} className="space-y-1">
          <strong>{label} · {formatChannelShort(channel)}</strong> <span>· {targets.length} selected</span>
          {known.length > 0 && <p>{known.map(profile =>
            `${formatCompactVoiceName(profile.voiceId, edgeVoices)} (${formatRenderVariantBadge(profile.rate, profile.pitch)})`).join(', ')}</p>}
          {unresolved.length > 0 && <label className="block">
            <span>Voice for unassigned targets </span>
            <select aria-label={`${label} ${formatChannelShort(channel)} unassigned voice`} data-d1-unassigned-voice={key}
              disabled={locked} value={choices[key]?.[unresolved[0]]?.voiceId ?? ''}
              onChange={event => {
                const voice = event.target.value;
                onChange(key, voice ? Object.fromEntries(unresolved.map(rep => [rep,
                  buildCanonicalEdgeProfile(workspace, channel, voice, 0, 0, rep === 'full-paragraph' ? 'full' : 'split')?.profile])) : null);
              }}>
              <option value="">Choose a voice</option>
              {eligible[channel].map(voice => <option key={voice.id} value={voice.id}>{formatCompactVoiceName(voice.id, edgeVoices)}</option>)}
            </select>
          </label>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" data-d1-review-missing="true" disabled={disabled} onClick={onReview}
          className="rounded border px-3 py-2 font-semibold disabled:opacity-50">
          {reviewing ? 'Checking recordings…' : 'Review Download'}
        </button>
        <button type="button" data-d1-other-download="true" disabled={locked} className="underline" onClick={onConfigureOther}>
          Configure additional audio
        </button>
      </div>
    </section>
  );
}
