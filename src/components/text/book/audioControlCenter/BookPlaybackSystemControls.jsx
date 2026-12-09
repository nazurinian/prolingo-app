import React, { useState } from 'react';
import CommitOnReleaseRange from '../../../common/CommitOnReleaseRange.jsx';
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
    <div data-d1-preset-review="true" role="group" aria-label={`Activate ${recipe.name}`} className="space-y-2">
      <h4 className="font-bold">Activate “{recipe.name}”?</h4>
      <p>{preview.playable ? 'Playable in this Book. Takes effect on your next Play.' : 'No playable path found in this Book.'}</p>
      <div className="flex justify-end gap-2">
        <button type="button" className="px-2 py-1" onClick={onCancel} disabled={pending}>Cancel</button>
        <button type="button" className="px-2 py-1 text-indigo-600 font-semibold disabled:opacity-50"
          disabled={!preview.playable || pending} onClick={onConfirm}>Confirm Activation</button>
      </div>
    </div>
  );
}

export function BookPlaybackSpeed({ system, connection, workspace, playback, playbackPreferences, preset, disabled = false, onEditPreset }) {
  const [channel, setChannel] = useState('text');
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
  return (
    <fieldset data-d1-speed-system={system} className="space-y-2 text-xs">
      <legend className="font-semibold">Playback Speed</legend>
      {(browser || recorded || livePreset) && (
        <div role="group" aria-label="Speed language" className="flex gap-2">
          {['text', 'meaning'].map(value => (
            <button type="button" key={value} aria-pressed={channel === value} data-d1-speed-channel={value}
              onClick={() => { setChannel(value); setPreviewRate(null); }}>{formatChannelShort(value)}</button>
          ))}
        </div>
      )}
      {(browser || recorded) && (
        <label className="block">
          <span>{browser ? 'Browser default' : 'Recorded listening'} {formatChannelShort(channel)} · {(previewRate ?? rate).toFixed(2)}×</span>
          <CommitOnReleaseRange min={0.5} max={2} step={0.05} value={rate} disabled={warning}
            aria-label={`${browser ? 'Browser default' : 'Recorded listening'} ${formatChannelShort(channel)} speed`}
            data-d1-speed-value={channel} onPreview={setPreviewRate} onCommit={saveRate} className="w-full accent-indigo-600" />
        </label>
      )}
      {browser && <>
        <label>
          <input type="checkbox" checked={liveDefaults.linked} disabled={warning}
            onChange={event => saveBrowser({ ...liveDefaults, linked: event.target.checked,
              ...(event.target.checked ? { meaning: liveDefaults.text } : {}) })} /> Link EN and ID defaults
        </label>
        <p>Explicit voice and role rates take precedence.</p>
      </>}
      {recorded && <p>Shared by Local Audio and recorded Presets in this Book. Scoped listening settings take precedence.</p>}
      {livePreset && <p>{liveRates.length
        ? `${formatChannelShort(channel)} recipe live speed: ${liveRates.map(value => `${value.toFixed(2)}×`).join(', ')}. `
        : `No live primary for ${formatChannelShort(channel)}. `}Allowed fallback voices use their own settings.
        {onEditPreset && <> <button type="button" onClick={() => onEditPreset(preset.recipe)}>Edit Preset</button></>}
      </p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
