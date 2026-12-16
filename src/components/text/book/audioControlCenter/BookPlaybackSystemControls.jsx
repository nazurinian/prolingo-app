import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Gauge, Volume2, HardDrive, Package } from 'lucide-react';
import CommitOnReleaseRange from '../../../common/CommitOnReleaseRange.jsx';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import { bookBrowserVoiceKey, readBookScopedLocalRate } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { formatEdgeVoiceLabel } from '../../../../domain/audio/voicePresentationDomain.js';
import { resolveTextStructuredPlaybackRate } from '../../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { formatBookQaError, upsertScopedPrefEntry } from '../bookQaAudioUiUtils.js';
import { formatChannelShort, formatLiveVoiceOptionLabel } from './audioControlCenterUtils.js';
import PresetCompositionSummary from './PresetCompositionSummary.jsx';

export function BookSystemSummary({ system, state, readiness, edgeVoices, compact = false }) {
  const config = state.banks?.[system];
  const arrangement = config?.selected ?? 'single';
  const bank = config?.[arrangement];
  const entries = bank?.entries ?? [];
  const icon = { browser: Volume2, local: HardDrive, preset: Package }[system];
  const Icon = icon;
  const remembered = state.presets.find(row => row.recipe.packageId === state.lastPresetId);
  const byChannel = ['text', 'meaning'].map(channel => {
    if (system === 'browser') {
      const proof = readiness.browser.byChannel?.[channel];
      const names = proof?.voices.map(voice => formatLiveVoiceOptionLabel(voice, readiness.voices)) ?? [];
      const saved = [...new Map(entries.filter(row => row.channel === channel).map(row => [bookBrowserVoiceKey(row.value.voice), row.value.voice])).values()];
      const selected = saved.length > 1 ? 'Mixed' : formatLiveVoiceOptionLabel(saved[0], readiness.voices);
      return names.length > 1 ? 'Mixed' : names[0] ?? (readiness.browser.status === 'checking' ? 'Checking…'
        : selected ? `${selected} (unavailable)` : proof?.unavailable || arrangement === 'single' ? 'Unavailable' : 'Not configured');
    }
    const names = [...new Set(entries.filter(row => row.channel === channel).map(row => row.value.voiceId))];
    const selected = names.length > 1 ? 'Mixed' : names[0] && formatEdgeVoiceLabel({ id: names[0] }, { edgeVoices, includeUnavailable: false });
    return selected ? `${selected}${readiness.local === 'checking' ? ' (checking)' : !readiness.localChannels.includes(channel) ? ' (unavailable)' : ''}` : 'Not configured';
  });
  const title = system === 'preset' ? remembered?.recipe.name ?? 'No remembered preset'
    : `${arrangement === 'single' ? 'Single' : 'Combination'}${system === 'browser' && arrangement === 'single' ? entries.length ? ' · Configured' : ' · Default' : ''}`;
  const detail = system === 'preset' ? remembered && [
    { mixed: 'Mixed', recorded: 'Local', live: 'Live', empty: 'Not configured' }[remembered.sourceType],
    remembered.arrangement === 'single' ? 'Single' : 'Combination', compact && readiness.preset !== 'ready' ? null : remembered.active ? 'Active' : 'Remembered',
    readiness.preset === 'checking' ? 'Checking…' : readiness.preset !== 'ready' ? (compact ? 'Unavailable' : 'Unavailable on this device') : null
  ].filter(Boolean).join(' · ')
    : [`EN: ${byChannel[0]}`, `ID: ${byChannel[1]}`,
      system === 'local' && (bank?.followOrdinaryTts || bank?.followOrdinaryTtsWhenUnassigned) && 'Browser fallback allowed'].filter(Boolean).join(' · ');
  return <div data-hf4-system-summary={system} className="flex min-w-0 items-start gap-1.5 text-[10.5px] leading-tight text-slate-600 dark:text-slate-300">
    <Icon aria-label={{ browser: 'Browser TTS', local: 'Local Audio', preset: 'Preset' }[system]} className="mt-px h-3 w-3 shrink-0" />
    <span className="min-w-0 break-words"><strong>{title}</strong>{detail && <span className="block">{detail}</span>}</span>
  </div>;
}

export function BookRepresentationChoice({ value = 'split', onChange, disabled, compact = false, bare = false }) {
  return <div className={compact
    ? (bare
        ? 'flex w-full items-center justify-between gap-2'
        : 'flex w-full items-center justify-between gap-2 rounded-xl bg-slate-50/80 px-2.5 py-1 ring-1 ring-inset ring-slate-200/80 dark:bg-slate-800/60 dark:ring-slate-700/80')
    : ''}>
    <span className={`${compact ? 'whitespace-nowrap ' : ''}text-[11px] font-semibold text-slate-600 dark:text-slate-300`}>{compact ? 'Representation' : 'Audio Representation'}</span>
    <div role="group" aria-label="Audio Representation" className={compact
      ? 'inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-white/90 p-0.5 ring-1 ring-inset ring-slate-200 dark:bg-slate-900/90 dark:ring-slate-700'
      : 'mt-1 flex w-fit gap-1 rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800'}>
      {['split', 'full'].map(option => <button key={option} type="button" aria-pressed={value === option} disabled={disabled}
        data-hf4-representation={option} onClick={() => onChange?.({ playbackRepresentationMode: option })}
        className={`font-bold disabled:opacity-45 ${compact ? 'min-h-8 md:min-h-7 min-w-[44px] whitespace-nowrap rounded-md px-2 text-[11px] leading-tight transition-colors motion-reduce:transition-none' : 'min-h-8 rounded-lg px-2.5'} ${SHARED_CONTROL_TOKENS.focusRing} ${value === option ? (compact ? SHARED_CONTROL_TOKENS.segmentActivePrimary : 'bg-indigo-600 text-white') : (compact ? SHARED_CONTROL_TOKENS.segmentInactive : 'text-slate-600 dark:text-slate-300')}`}>
        {compact ? (option === 'split' ? 'Split' : 'Full') : (option === 'split' ? 'Split Sentences' : 'Full Card / Unit')}
      </button>)}
    </div>
  </div>;
}

const presetLiveRates = (recipe, channel) => {
  const rows = [recipe.mainTitle, recipe.heading, recipe.narrator, ...recipe.speakers.map(row => row.channels)]
    .flatMap(role => Object.values(role?.[channel] ?? {}))
    .concat(recipe.exceptions.filter(row => row.channel === channel).map(row => row.assignment));
  return [...new Set(rows.flatMap(row => row?.source === 'live' ? [row.live.rate ?? 1] : []))].sort((left, right) => left - right);
};

export function PresetActivationReview({ recipe, preview, model, inventoryStatus, pending, onCancel, onConfirm }) {
  const paths = preview.rows.flatMap(row => row.paths);
  const fallback = paths.filter(path => path.effective && !['preset-primary', 'recorded'].includes(path.effective.origin)).length;
  const skipped = paths.filter(path => !path.effective).length;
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
      <PresetCompositionSummary model={model} inventoryStatus={inventoryStatus} />
      <p className="text-[11px] text-slate-600 dark:text-slate-300">
        Reviewed paths · {paths.length - fallback - skipped} primary · {fallback} fallback or override · {skipped} with no direct play path.
        Full playback may use the passage’s Split assignments.
      </p>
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

export function BookPlaybackSpeed({ system, connection, workspace, playback, playbackPreferences, preset, disabled = false, sidebar = false, presetPicker, switching = false, availableChannels, onEditPreset }) {
  const [selectedChannel, setChannel] = useState('text');
  const channel = availableChannels && !availableChannels.includes(selectedChannel) ? availableChannels[0] ?? selectedChannel : selectedChannel;
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [optimistic, setOptimistic] = useState(null);
  const pendingEdits = useRef(null);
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
  const liveRateText = liveRates.map(value => `${value.toFixed(2)}×`).join(', ');
  const optimisticRate = optimistic?.system === system && optimistic.channel === channel ? optimistic.rate : null;
  const effectiveRate = optimisticRate ?? rate;
  const previewRate = preview?.system === system && preview.channel === channel ? preview.rate : null;

  useEffect(() => {
    if (optimistic && optimistic.system === system && optimistic.channel === channel && optimistic.rate === rate) {
      setOptimistic(null);
    }
  }, [optimistic, system, channel, rate]);

  // An edit burst owns its acknowledged values. Never rebase on a peer's
  // render while a commit is in flight, or coalesce away the other language.
  const enqueue = (edit, optimisticRate) => {
    if (disabled) return;
    if (optimisticRate != null) setOptimistic({ system, channel, rate: optimisticRate });
    setError('');
    let queue = pendingEdits.current;
    if (queue?.connection !== connection || queue.uid !== workspace.uid || queue.system !== system) {
      queue = { connection, uid: workspace.uid, system, browserSpeed: speed ?? null,
        rates: playback.rates, tail: Promise.resolve() };
      pendingEdits.current = queue;
    }
    const task = queue.tail.then(() => edit(queue));
    queue.tail = task;
    task.catch(error => {
      if (pendingEdits.current !== queue) return;
      setOptimistic(null);
      setError(formatBookQaError(error)?.message ?? error.message);
    }).finally(() => {
      if (pendingEdits.current === queue && queue.tail === task) pendingEdits.current = null;
    });
  };
  const saveBrowser = (change, nextRate) => enqueue(async queue => {
    const value = change(queue.browserSpeed ?? inherited);
    await connection.ordinaryPlayback.dispatch(workspace.uid, {
      type: 'set-browser-speed', expected: queue.browserSpeed, value
    });
    queue.browserSpeed = value;
  }, nextRate);
  const saveRate = next => {
    if (browser) return saveBrowser(previous => ({ ...previous, [channel]: next,
      ...(previous.linked ? { text: next, meaning: next } : {}) }), next);
    enqueue(async queue => {
      const globalRate = rates => rates.find(row => row.scope === 'global' && row.channel === channel)?.rate;
      const update = { scope: 'global', channel, rate: next };
      await connection.packages.updatePlayback(workspace.uid, current => {
        if (globalRate(current.rates) !== globalRate(queue.rates)) {
          throw Error('Listening speed changed in another tab. Review the current value and retry.');
        }
        return { rates: upsertScopedPrefEntry(current.rates, update) };
      });
      queue.rates = upsertScopedPrefEntry(queue.rates, update);
    }, next);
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
      // A pending switch blocks input without repainting native ranges as disabled.
      inert={switching}
      aria-busy={switching || undefined}
      className={`min-w-0 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/75 text-xs ${
        sidebar ? 'flex flex-col gap-2 p-2.5 min-h-[164px]' : 'p-3 space-y-2.5'
      }`}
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
                  disabled={disabled || (availableChannels && !availableChannels.includes(value))}
                  data-d1-speed-channel={value}
                  onClick={() => { setChannel(value); setPreview(null); setOptimistic(null); }}
                  className={`min-h-7 px-2.5 rounded-md text-[11px] font-bold ${sidebar ? '' : 'transition-colors'} disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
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
              {(previewRate ?? effectiveRate).toFixed(2)}×
            </span>
          </div>
          <CommitOnReleaseRange
            key={system}
            min={0.5}
            max={2}
            step={0.05}
            value={effectiveRate}
            disabled={disabled}
            aria-label={`${browser ? 'Browser default' : 'Recorded listening'} ${formatChannelShort(channel)} speed`}
            data-d1-speed-value={channel}
            onPreview={next => setPreview(next == null ? null : { system, channel, rate: next })}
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
              disabled={disabled}
              onChange={event => {
                const linked = event.target.checked;
                saveBrowser(previous => ({ ...previous, linked, ...(linked ? { meaning: previous.text } : {}) }));
              }}
              className={`w-3.5 h-3.5 rounded accent-purple-600 dark:accent-purple-400 [color-scheme:light] dark:[color-scheme:dark] disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            />
            <span>Link EN and ID defaults</span>
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            Explicit voice and role rates in Audio TTS take precedence.
          </p>
        </div>
      )}

      {recorded && !(sidebar && livePreset) && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
          {sidebar && !local
            ? 'Recorded speed shared with Local Audio.'
            : 'Shared by Local Audio and recorded Presets in this Book. Scoped listening settings take precedence.'}
        </p>
      )}

      {livePreset && (
        <div className={sidebar
          ? 'text-[11px] leading-4 text-slate-600 dark:text-slate-300'
          : 'rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/50 px-2.5 py-2 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2'}>
          <span>
            {liveRates.length
              ? <><strong>{formatChannelShort(channel)} recipe live speed:</strong> {liveRateText}. </>
              : <>No live primary for {formatChannelShort(channel)}. </>}
            {!(sidebar && recorded) && 'Allowed fallback voices use their own settings.'}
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

      {presetPicker}

      {error && (
        <p role="alert" className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200">
          {error}
        </p>
      )}
    </fieldset>
  );
}
