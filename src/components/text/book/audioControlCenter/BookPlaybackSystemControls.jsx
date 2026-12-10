import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Gauge } from 'lucide-react';
import CommitOnReleaseRange from '../../../common/CommitOnReleaseRange.jsx';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import { readBookScopedLocalRate } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { resolveTextStructuredPlaybackRate } from '../../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { formatBookQaError, upsertScopedPrefEntry } from '../bookQaAudioUiUtils.js';
import { formatChannelShort } from './audioControlCenterUtils.js';

const presetLiveRates = (recipe, channel) => {
  const rows = [recipe.mainTitle, recipe.heading, recipe.narrator, ...recipe.speakers.map(row => row.channels)]
    .flatMap(role => Object.values(role?.[channel] ?? {}))
    .concat(recipe.exceptions.filter(row => row.channel === channel).map(row => row.assignment));
  return [...new Set(rows.flatMap(row => row?.source === 'live' ? [row.live.rate ?? 1] : []))].sort((left, right) => left - right);
};

export function PresetActivationReview({ recipe, preview, pending, onCancel, onConfirm }) {
  return (
    <div
      data-d1-preset-review="true"
      role="group"
      aria-label={`Activate ${recipe.name}`}
      className="rounded-xl border border-indigo-200 dark:border-indigo-700/80 bg-indigo-50/70 dark:bg-indigo-950/35 p-3 space-y-2.5 text-xs"
    >
      <div className="space-y-1">
        <h4 className="text-sm font-black text-slate-900 dark:text-white">
          Activate &ldquo;{recipe.name}&rdquo;?
        </h4>
        <div className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200">
          {preview.playable ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <p className="leading-snug">
            {preview.playable
              ? 'Playable in this Book. Takes effect on your next Play.'
              : 'No playable path found in this Book.'}
          </p>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className={`min-h-8 whitespace-nowrap px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={!preview.playable || pending}
          onClick={onConfirm}
          className={`min-h-8 whitespace-nowrap px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          Confirm
        </button>
      </div>
    </div>
  );
}

export function PlaybackResetReview({ system, pending, onCancel, onConfirm }) {
  const local = system === 'local';
  return <div role="group" aria-label={local ? 'Reset Local Audio' : 'Reset Preset playback'} data-hf3-reset-review
    className="space-y-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs dark:border-indigo-800 dark:bg-indigo-950/40">
    <p className="font-bold">Reset {local ? 'Local Audio' : 'Preset playback'} to default?</p>
    <p>{local ? 'Clears Local voice selections and fallbacks.' : 'Clears the remembered preset and its temporary voices.'} This also resets the Book’s default listening speeds shared by Local Audio and recorded Presets.</p>
    <p>If this system is active, your next Play uses Browser TTS. Recordings and saved presets are kept.</p>
    <div className="flex justify-end gap-2">
      <button type="button" disabled={pending} onClick={onCancel} className="min-h-8 rounded-lg border border-slate-300 px-3 font-semibold">Cancel</button>
      <button type="button" disabled={pending} onClick={onConfirm} className="min-h-8 rounded-lg bg-indigo-600 px-3 font-bold text-white enabled:hover:bg-indigo-700 disabled:opacity-45">Reset</button>
    </div>
  </div>;
}

export function BookPlaybackSpeed({ system, connection, workspace, playback, playbackPreferences, preset, disabled = false, availableChannels, onEditPreset }) {
  const [selectedChannel, setChannel] = useState('text');
  const channel = availableChannels && !availableChannels.includes(selectedChannel) ? availableChannels[0] ?? selectedChannel : selectedChannel;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [previewRate, setPreviewRate] = useState(null);
  const speed = playback?.ordinary?.browser.speed;
  const inherited = {
    text: resolveTextStructuredPlaybackRate(playbackPreferences, 'text'),
    meaning: resolveTextStructuredPlaybackRate(playbackPreferences, 'meaning'),
    linked: playbackPreferences?.browserRatesLinked !== false
  };
  const liveDefaults = speed ?? inherited;
  const browser = system === 'browser';
  const local = system === 'local';
  const livePreset = preset?.sourceType === 'live' || preset?.sourceType === 'mixed';
  const recorded = local || preset?.sourceType === 'recorded' || preset?.sourceType === 'mixed';
  const rate = browser ? liveDefaults[channel]
    : readBookScopedLocalRate(playback, null, null, channel, 'global', null) ?? (local ? inherited[channel] : 1);
  const liveRates = livePreset ? presetLiveRates(preset.recipe, channel) : [];
  const warning = disabled || busy;
  const run = async action => {
    if (warning) return null;
    setError('');
    setBusy(true);
    try { await action(); }
    catch (err) { setError(formatBookQaError(err)?.message ?? err.message); return null; }
    finally { setBusy(false); setPreviewRate(null); }
  };
  const saveBrowser = value => run(() => connection.ordinaryPlayback.dispatch(workspace.uid, {
    type: 'set-browser-speed', expected: speed ?? null, value
  }));
  const saveRate = next => {
    if (browser) return saveBrowser({ ...liveDefaults, [channel]: next,
      ...(liveDefaults.linked ? { text: next, meaning: next } : {}) });
    return run(() => connection.packages.updatePlayback(workspace.uid, current => {
      const savedRate = values => values.rates.find(row => row.scope === 'global' && row.channel === channel)?.rate;
      if (savedRate(current) !== savedRate(playback)) throw new Error('Listening speed changed in another tab. Review the current value and retry.');
      return { rates: upsertScopedPrefEntry(current.rates, { scope: 'global', channel, rate: next }) };
    }));
  };

  if (!workspace || !playback || (!browser && !recorded && !livePreset)) return null;

  const accentText = browser
    ? 'text-purple-700 dark:text-purple-300'
    : local
      ? 'text-emerald-700 dark:text-emerald-300'
      : 'text-indigo-700 dark:text-indigo-300';
  const accentSlider = browser
    ? 'accent-purple-600'
    : local
      ? 'accent-emerald-600'
      : 'accent-indigo-600';
  const accentPill = browser
    ? 'bg-purple-600 text-white shadow-xs'
    : local
      ? 'bg-emerald-600 text-white shadow-xs'
      : 'bg-indigo-600 text-white shadow-xs';

  return (
    <fieldset
      data-d1-speed-system={system}
      className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/75 p-3 space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <legend className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
          <Gauge className={`w-3.5 h-3.5 ${accentText}`} aria-hidden="true" />
          <span>Playback Speed</span>
        </legend>
        {(browser || recorded || livePreset) && (
          <div
            role="group"
            aria-label="Speed language"
            className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-900/80 p-0.5 border border-slate-200/80 dark:border-slate-700/80"
          >
            {['text', 'meaning'].map(value => {
              const active = channel === value;
              return (
                <button
                  type="button"
                  key={value}
                  aria-pressed={active}
                  disabled={warning || (availableChannels && !availableChannels.includes(value))}
                  data-d1-speed-channel={value}
                  onClick={() => { setChannel(value); setPreviewRate(null); }}
                  className={`min-h-7 px-2.5 rounded-md text-[11px] font-bold transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                    active ? accentPill : 'text-slate-600 dark:text-slate-400 enabled:hover:text-slate-900 dark:enabled:hover:text-slate-200'
                  }`}
                >
                  {formatChannelShort(value)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {(browser || recorded) && (
        <label className="block space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {browser ? 'Browser default' : 'Recorded listening'} ({formatChannelShort(channel)})
            </span>
            <span className={`font-mono text-xs font-bold tabular-nums ${accentText}`}>
              {(previewRate ?? rate).toFixed(2)}×
            </span>
          </div>
          <CommitOnReleaseRange
            min={0.5}
            max={2}
            step={0.05}
            value={rate}
            disabled={warning}
            aria-label={`${browser ? 'Browser default' : 'Recorded listening'} ${formatChannelShort(channel)} speed`}
            data-d1-speed-value={channel}
            onPreview={setPreviewRate}
            onCommit={saveRate}
            className={`w-full enabled:cursor-pointer h-2 disabled:opacity-45 ${accentSlider}`}
          />
        </label>
      )}

      {browser && (
        <div className="space-y-1 pt-0.5">
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={liveDefaults.linked}
              disabled={warning}
              onChange={event => saveBrowser({
                ...liveDefaults,
                linked: event.target.checked,
                ...(event.target.checked ? { meaning: liveDefaults.text } : {})
              })}
              className="w-3.5 h-3.5 rounded border-slate-300 text-purple-600 focus:ring-purple-500 disabled:opacity-45"
            />
            <span>Link EN and ID defaults</span>
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            Explicit voice and role rates in Audio TTS take precedence.
          </p>
        </div>
      )}

      {recorded && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
          Shared by Local Audio and recorded Presets in this Book. Scoped listening settings take precedence.
        </p>
      )}

      {livePreset && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/50 px-2.5 py-2 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            {liveRates.length
              ? <><strong>{formatChannelShort(channel)} recipe live speed:</strong> {liveRates.map(value => `${value.toFixed(2)}×`).join(', ')}. </>
              : <>No live primary for {formatChannelShort(channel)}. </>}
            Allowed fallback voices use their own settings.
          </span>
          {onEditPreset && (
            <button
              type="button"
              onClick={() => onEditPreset(preset.recipe)}
              className={`shrink-0 font-bold text-indigo-600 dark:text-indigo-300 hover:underline ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Edit Preset →
            </button>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200">
          {error}
        </p>
      )}
    </fieldset>
  );
}
