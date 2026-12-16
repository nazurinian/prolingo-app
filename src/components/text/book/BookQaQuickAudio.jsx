import { useNavigationLayer } from '../../../services/navigation/appNavigation.js';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, SlidersHorizontal, AlertCircle, Link2, Unlink2, Lock, Package, Sparkles, ChevronRight } from 'lucide-react';
import CommitOnReleaseRange from '../../common/CommitOnReleaseRange.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { isBookGlobalAudioDirty } from '../../../domain/text/bookQaGlobalAudioDomain.js';
import { readBookAudioPackages, resolveBookPackageLocalRate } from '../../../domain/text/bookQaAudioPackageDomain.js';
import { TEXT_STRUCTURED_AUDIO_SOURCE_MODES } from '../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import BookReadingControls from './audioControlCenter/BookReadingControls.jsx';
import { BookPlaybackSpeed, BookRepresentationChoice, BookSystemSummary, PresetActivationReview } from './audioControlCenter/BookPlaybackSystemControls.jsx';
import { reviewBookPresetActivation, selectBookPlaybackSystem } from './audioControlCenter/audioControlCenterUtils.js';
import {
  BOOK_QA_SOURCE_OPTIONS,
  collectActiveWorkspaceAudioOverrides,
  formatBookSpeed,
  formatPackagePolicyLabel,
  getPackagePlaybackModeKey,
  upsertScopedPrefEntry
} from './bookQaAudioUiUtils.js';

const QUICK_MISSING_OPTIONS = Object.freeze([
  { id: 'auto', label: 'Auto-Matched Browser TTS', value: 'auto' },
  { id: 'custom-tts', label: 'Custom Browser TTS', value: 'custom-tts' },
  { id: 'alternative-local', label: 'Alternative Local Recording', value: 'alternative-local' },
  { id: 'skip', label: 'Skip Missing', value: 'skip' },
  { id: 'chain-auto-alt', label: 'Chain: Auto TTS → Alt Local → Skip', value: ['auto', 'alternative-local', 'skip'] },
  { id: 'chain-alt-custom', label: 'Chain: Alt Local → Custom TTS → Skip', value: ['alternative-local', 'custom-tts', 'skip'] }
]);

const resolveQuickMissingId = policy => {
  const key = JSON.stringify(policy ?? 'auto');
  return QUICK_MISSING_OPTIONS.find(opt => JSON.stringify(opt.value) === key)?.id || 'saved';
};

export default function BookQaQuickAudio(props) {
  if (props.connection?.presetAudio) {
    return props.activeDocumentTree?.uid
      ? <BookQuickPlayback key={props.activeDocumentTree.uid} {...props} />
      : <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">Open or create a Book Workspace to configure Quick Audio.</p>;
  }
  return <LegacyQuickAudio {...props} />;
}

export function BookAudioControlCenterButton({ onClick, disabled }) {
  return <button type="button" data-book-qa-open-studio="workspace" onClick={onClick} disabled={disabled}
    className={`w-full min-h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 text-xs font-bold flex items-center justify-between gap-2 shadow-xs transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}>
    <span className="inline-flex items-center gap-2 min-w-0">
      <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="truncate">Audio Control Center</span>
    </span>
    <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
  </button>;
}

function QuickPresetReview({ review, pending, pickerRef, onCancel, onConfirm }) {
  useNavigationLayer(true, () => { if (!pending) onCancel(); }, 'review');
  const dialogRef = useRef(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const picker = pickerRef.current;
    dialog.showModal();
    dialog.querySelector('button').focus({ preventScroll: true });
    return () => {
      dialog.close();
      picker?.focus({ preventScroll: true });
    };
  }, [pickerRef]);
  return <dialog ref={dialogRef} data-hf4-quick-review aria-label="Review preset activation"
    onCancel={event => { event.preventDefault(); if (!pending) onCancel(); }}
    onClick={event => { if (event.target === event.currentTarget && !pending) onCancel(); }}
    className="m-auto w-[calc(100%-2rem)] max-w-sm overflow-visible rounded-xl bg-transparent p-0 text-slate-900 backdrop:bg-slate-950/45 dark:text-slate-100">
    <PresetActivationReview {...review} pending={pending} onCancel={onCancel} onConfirm={onConfirm} />
  </dialog>;
}

function SpeedGroup({ anchored, children }) {
  return anchored
    ? <div className="flex flex-col gap-2.5 min-h-[208px] [&>fieldset]:flex-1">{children}</div>
    : <>{children}</>;
}

function BookQuickPlayback({ sidebar = false, connection, activeDocumentTree: workspace, packagePlaybackState, playbackPreferences,
  readiness, onOpenWorkspaceAudio, onUpdatePlaybackBehaviour, representationLocked, disabled = false }) {
  const [review, setReview] = useState(null);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const state = connection.presetAudio.read(workspace.uid);
  const { system, presets, warning } = state;
  const playback = packagePlaybackState?.value ?? connection.ordinaryPlayback.get(workspace.uid).value;
  const activePreset = presets.find(row => row.active);
  const choices = presets.filter(row => row.sourceType !== 'empty');
  const sectionRef = useRef(null);
  const pickerRef = useRef(null);
  const revision = useRef(0);
  const actionPending = useRef(false);
  const cancel = () => {
    revision.current++;
    setReviewing(false);
    setReview(null);
    setError('');
  };
  const inspecting = reviewing || Boolean(review);
  const states = { browser: readiness.browser.status, local: readiness.local, preset: readiness.preset };
  const anyReady = Object.values(states).includes('ready');
  const checking = Object.values(states).includes('checking');
  useEffect(() => {
    if (!reviewing) return;
    const outside = event => {
      if (!sectionRef.current?.contains(event.target)) cancel();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [reviewing]);
  useEffect(() => () => { revision.current++; }, []);
  const run = async action => {
    if (actionPending.current) return;
    actionPending.current = true;
    setError('');
    setBusy(true);
    try { await action(); }
    catch (err) { setError(err.message); }
    finally { actionPending.current = false; setBusy(false); }
  };
  const start = value => {
    if (actionPending.current || value === system || states[value] !== 'ready') return;
    cancel();
    const turn = revision.current;
    void run(() => value === 'preset'
      ? connection.presetPlayback.activateRemembered({ workspaceId: workspace.id, workspaceUid: workspace.uid }, () => turn === revision.current)
      : selectBookPlaybackSystem(connection, workspace, value, playback));
  };
  const choosePreset = async packageId => {
    if (actionPending.current) return;
    const turn = ++revision.current;
    setReview(null);
    setError('');
    setReviewing(false);
    const recipe = choices.find(row => row.recipe.packageId === packageId && !row.active)?.recipe;
    if (!recipe) return;
    setReviewing(true);
    try {
      const preview = await reviewBookPresetActivation(connection, workspace, recipe);
      if (turn === revision.current) {
        const model = connection.presetDownloads.projectPresets({ scope: preview.scope, packageId, inventory: readiness.inventory,
          browserVoices: readiness.voices }).get(packageId);
        setReview({ recipe, preview, model, inventoryStatus: readiness.inventoryStatus });
      }
    } catch (err) {
      if (turn === revision.current) setError(err.message);
    } finally {
      if (turn === revision.current) setReviewing(false);
    }
  };

  const systemButtons = [
    { value: 'browser', label: 'Browser TTS', activeCls: 'bg-purple-600 text-white shadow-xs' },
    { value: 'local', label: 'Local Audio', activeCls: 'bg-emerald-600 text-white shadow-xs' },
    { value: 'preset', label: 'Preset', activeCls: 'bg-indigo-600 text-white shadow-xs' }
  ];

  return (
    <section ref={sectionRef} data-book-qa-quick-audio="true" data-d1-quick-system={system} aria-label="Quick Audio" className="space-y-2.5 text-xs"
      onKeyDown={event => { if (event.key === 'Escape' && inspecting && !busy) { event.preventDefault(); event.stopPropagation(); cancel(); } }}>
      {readiness.refreshing && !sidebar && (
        <p
          role="status"
          data-book-qa-readiness-refreshing="true"
          className="rounded-lg border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/75 dark:bg-indigo-950/35 px-2.5 py-1.5 text-[11px] font-medium text-indigo-800 dark:text-indigo-200"
        >
          Refreshing audio readiness ({readiness.previousSlots} previously checked slots)…
        </p>
      )}
      {sidebar || anyReady || checking ? <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Playback System
          </span>
          {sidebar && <span role="status" className="text-[10px] text-slate-500 dark:text-slate-400">
            {readiness.refreshing || checking ? 'Checking…' : !anyReady ? 'No audio available' :
              states[system] === 'unavailable' ? 'Unavailable' : ''}
          </span>}

        </div>

        <div className="grid gap-1.5 px-0.5">
          {systemButtons.map(({ value }) => <BookSystemSummary compact={sidebar} key={value} system={value} state={state} readiness={readiness} />)}
        </div>

        <div
          role="group"
          aria-label="Playback system"
          className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 p-0.5 border border-slate-200/80 dark:border-slate-700/80"
        >
          {systemButtons.map(({ value, label, activeCls }) => {
            const active = system === value;
            return (
              <button
                type="button"
                key={value}
                data-d1-quick-choose={value}
                aria-pressed={active}
                disabled={disabled || states[value] !== 'ready'}
                aria-disabled={busy || undefined}
                onClick={() => start(value)}
                className={`min-h-8 rounded-lg px-1.5 py-1 text-[11px] font-bold leading-tight text-center transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? activeCls
                    : 'text-slate-600 dark:text-slate-300 enabled:hover:text-slate-900 dark:enabled:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div> : <p role="status" data-hf3-quick-placeholder className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2 leading-snug text-slate-600 dark:text-slate-300">
        <strong>{checking ? 'Checking audio availability…' : 'No audio available'}</strong> · Open Audio Control Center to manage voices and recordings.
      </p>}
      {!sidebar && anyReady && states[system] === 'unavailable' && <p role="status" className="text-slate-600 dark:text-slate-300">The selected system is unavailable.</p>}

      {anyReady && system === 'legacy' && (
        <p className="rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-2 text-[11px] text-amber-900 dark:text-amber-200 leading-snug">
          {playback.source === 'tts-only' ? 'Using legacy Browser TTS Only.' : 'Using existing Book playback.'} Choose a system above to switch.
        </p>
      )}

      {/* Keep the selector anchored when the sidebar is scrolled to its end.
          Allow longer recipes and enlarged text to grow without clipping. */}
      <SpeedGroup anchored={sidebar && states[system]}>
      {states[system] && (
        <BookPlaybackSpeed
          system={system}
          connection={connection}
          workspace={workspace}
          playback={playback}
          playbackPreferences={playbackPreferences}
          preset={activePreset}
          disabled={disabled || busy || states[system] !== 'ready'}
          switching={sidebar && busy}
          availableChannels={system === 'browser' ? readiness.browser.channels : undefined}
        />
      )}

      {system === 'preset' && choices.length > 0 && (
        <label className="block space-y-1 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 p-2.5">
          <span className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300">Saved Preset</span>
          <select
            ref={pickerRef}
            aria-label="Quick Audio Preset"
            aria-busy={reviewing || undefined}
            disabled={disabled}
            aria-disabled={busy || undefined}
            value={review?.recipe?.packageId ?? activePreset?.recipe.packageId ?? ''}
            onChange={event => void choosePreset(event.target.value)}
            className={`w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <option value="">{choices.length ? 'Choose a preset' : 'No eligible saved presets'}</option>
            {choices.map(({ recipe }) => (
              <option key={recipe.packageId} value={recipe.packageId}>{recipe.name}</option>
            ))}
          </select>
        </label>
      )}
      </SpeedGroup>
      <p role="status" className="sr-only">{reviewing ? 'Checking preset playback…' : ''}</p>
      {review?.preview && (
        <QuickPresetReview
          review={review}
          pickerRef={pickerRef}
          pending={busy}
          onCancel={cancel}
          onConfirm={() => void run(async () => {
            const { preview } = review;
            await connection.presetPlayback.activate(preview);
            cancel();
          })}
        />
      )}
      {(anyReady || playbackPreferences?.bookReading) && (
        <div
          data-book-qa-granularity-group="true"
          className="rounded-xl border border-slate-200/85 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/55 p-2.5 space-y-2"
        >
          <BookRepresentationChoice
            compact
            bare
            value={playbackPreferences?.playbackRepresentationMode}
            onChange={onUpdatePlaybackBehaviour}
            disabled={disabled || representationLocked}
          />
          {playbackPreferences?.bookReading && (
            <div className="border-t border-slate-200/75 dark:border-slate-700/70 pt-2">
              <BookReadingControls
                compact
                settings={playbackPreferences.bookReading}
                update={onUpdatePlaybackBehaviour}
                disabled={disabled || representationLocked}
              />
            </div>
          )}
        </div>
      )}

      {warning && (
        <p role="status" className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
          {warning}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-200">
          {error}
        </p>
      )}
      {onOpenWorkspaceAudio && <BookAudioControlCenterButton onClick={onOpenWorkspaceAudio} disabled={disabled} />}
    </section>
  );
}

function LegacyQuickAudio({
  connection = null,
  packagePlaybackState = null,
  activeAudioPackage = null,
  playbackPreferences,
  generationPreferences,
  activeDocumentTree,
  onApplyGlobalAudio,
  onOpenWorkspaceAudio,
  onOpenGenerate = null,
  compact = false,
  disabled = false
}) {
  const [enPreview, setEnPreview] = useState(null);
  const [idPreview, setIdPreview] = useState(null);
  const [pkgNotice, setPkgNotice] = useState('');

  const packageApi = connection?.packages || null;
  const workspaceUid = activeDocumentTree?.uid || null;
  const packages = useMemo(
    () => (activeDocumentTree && packageApi ? readBookAudioPackages(activeDocumentTree) : []),
    [activeDocumentTree, packageApi]
  );
  const playback = packagePlaybackState?.value || null;
  const hasActivePackage = Boolean(activeAudioPackage && workspaceUid && packageApi);
  const isPkgTtsOnly = hasActivePackage && playback?.source === 'tts-only';
  const activePkgModeKey = hasActivePackage ? getPackagePlaybackModeKey(playback, activeAudioPackage) : null;
  const missingPolicy = playback?.policy ?? activeAudioPackage?.policy;
  const missingChoice = resolveQuickMissingId(missingPolicy);

  const pkgEnRate = hasActivePackage ? resolveBookPackageLocalRate(playback, null, null, 'text', 'global', null) : 1;
  const pkgIdRate = hasActivePackage ? resolveBookPackageLocalRate(playback, null, null, 'meaning', 'global', null) : 1;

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

  const customLocalWithoutPin = !hasActivePackage && sourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL && !overrides.hasAnyActivePin;

  const handleResetQuick = () => {
    if (disabled || !isQuickDirty) return;
    if (isSourceDirty) onApplyGlobalAudio?.({ field: 'source', reset: true });
    if (isSpeedDirty) onApplyGlobalAudio?.({ field: 'playbackRate', reset: true });
  };

  const applyPackagePatch = async patch => {
    if (!packageApi || !workspaceUid) return;
    setPkgNotice('');
    try {
      await packageApi.updatePlayback(workspaceUid, patch);
    } catch (error) {
      setPkgNotice(error?.message || 'Unable to update package playback setting.');
    }
  };

  const handlePackageSelect = nextPkgId => {
    applyPackagePatch({ packageId: nextPkgId || null });
  };

  const handlePackageRateCommit = (channel, nextValue) => {
    const entry = {
      scope: 'global',
      channel,
      rate: Number(nextValue)
    };
    applyPackagePatch(current => ({ rates: upsertScopedPrefEntry(current.rates, entry) }));
  };

  return (
    <section
      data-book-qa-quick-audio="true"
      aria-label="Quick Audio"
      className={compact ? 'space-y-2.5' : 'space-y-3'}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            {hasActivePackage ? 'Quick Audio · Package' : 'Quick Audio · Global'}
          </p>
        </div>
        {!hasActivePackage && (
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
        )}
      </div>

      {/* Quick Package Switcher (Sidebar / Popover) */}
      {packageApi && workspaceUid && (
        <div
          data-book-qa-quick-package-switcher="true"
          data-book-qa-package-locked={isPkgTtsOnly ? 'true' : 'false'}
          className={`rounded-lg border p-2 space-y-1 ${
            isPkgTtsOnly
              ? 'border-dashed border-slate-300 dark:border-slate-600 bg-slate-100/70 dark:bg-slate-900/50'
              : 'border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/20'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[10px]">
            <span className="inline-flex items-center gap-1 font-bold text-indigo-800 dark:text-indigo-200">
              {isPkgTtsOnly ? <Lock className="w-3 h-3 text-slate-500" aria-hidden="true" /> : <Package className="w-3 h-3" aria-hidden="true" />}
              <span>Active Package</span>
            </span>
            {isPkgTtsOnly && (
              <span className="rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.25 text-[9px] font-bold text-slate-700 dark:text-slate-200">
                Locked
              </span>
            )}
          </div>
          <select
            aria-label="Sidebar Active Playback Package"
            data-book-qa-quick-package-select="true"
            disabled={disabled || isPkgTtsOnly}
            value={activeAudioPackage?.packageId || ''}
            onChange={e => handlePackageSelect(e.target.value)}
            className={`w-full min-h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-60 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <option value="">Standard Mode (No Package)</option>
            {packages.map(pkg => (
              <option key={pkg.packageId} value={pkg.packageId}>
                {pkg.name} (v{pkg.revision})
              </option>
            ))}
          </select>
          {isPkgTtsOnly && (
            <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
              Retained &amp; inactive in Browser TTS Only. Switch playback mode to change package.
            </p>
          )}
        </div>
      )}

      {pkgNotice && (
        <p role="alert" className="text-[10px] font-semibold text-red-700 dark:text-red-300">{pkgNotice}</p>
      )}
      {packagePlaybackState?.warning && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{packagePlaybackState.warning}</p>}

      {/* Package Playback Mode Controls (Clean 2-Part Selector) OR Standard Mode Audio Source */}
      {hasActivePackage ? (
        <>
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Playback Source
            </span>
            <div
              role="radiogroup"
              aria-label="Quick Audio Package Playback Source"
              className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 p-0.5 border border-slate-200/80 dark:border-slate-700/80"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!isPkgTtsOnly}
                disabled={disabled}
                data-book-qa-quick-pkg-source="local"
                data-book-qa-quick-pkg-mode={activePkgModeKey !== 'tts-only' ? activePkgModeKey : 'local-auto'}
                onClick={() => applyPackagePatch({ source: 'local' })}
                className={`min-h-8 rounded-md px-2 py-1 text-[10px] font-bold transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                  !isPkgTtsOnly
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Play Recordings
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isPkgTtsOnly}
                disabled={disabled}
                data-book-qa-quick-pkg-source="tts-only"
                data-book-qa-quick-pkg-mode="tts-only"
                onClick={() => applyPackagePatch({ source: 'tts-only' })}
                className={`min-h-8 rounded-md px-2 py-1 text-[10px] font-bold transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                  isPkgTtsOnly
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Browser TTS Only
              </button>
            </div>
            {!isPkgTtsOnly && (
              <label className="block space-y-0.5">
                <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  When recording is missing
                </span>
                <select
                  aria-label="Quick Audio missing recording fallback"
                  data-book-qa-quick-pkg-missing-select="true"
                  disabled={disabled}
                  value={missingChoice}
                  onChange={e => {
                    const opt = QUICK_MISSING_OPTIONS.find(o => o.id === e.target.value);
                    if (opt) applyPackagePatch({ policy: opt.value });
                  }}
                  className={`w-full min-h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  {missingChoice === 'saved' && <option value="saved" disabled>{formatPackagePolicyLabel(missingPolicy)}</option>}
                  {QUICK_MISSING_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className={`space-y-2 rounded-lg border p-2.5 ${
            isPkgTtsOnly
              ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-900/40'
              : 'border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/40'
          }`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {activePkgModeKey === 'local-auto' ? 'Unified Speed' : 'Local Speed'}
              </span>
              {isPkgTtsOnly && <span className="text-[9px] font-bold text-slate-500">🔒 Locked</span>}
            </div>
            {[
              { channel: 'text', label: 'English (EN)', rate: pkgEnRate, preview: enPreview, setPreview: setEnPreview },
              { channel: 'meaning', label: 'Indonesian (ID)', rate: pkgIdRate, preview: idPreview, setPreview: setIdPreview }
            ].map(row => (
              <label key={row.channel} className="block space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-600 dark:text-slate-300">{row.label}</span>
                  <span className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                    {formatBookSpeed(row.preview ?? row.rate)}
                  </span>
                </div>
                <CommitOnReleaseRange
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={row.rate}
                  disabled={disabled || isPkgTtsOnly}
                  aria-label={`Quick Audio ${row.label} Package Speed`}
                  onPreview={row.setPreview}
                  onCommit={nextValue => handlePackageRateCommit(row.channel, nextValue)}
                  className="w-full accent-indigo-600 cursor-pointer h-2 disabled:opacity-45"
                />
              </label>
            ))}
          </div>

          {typeof onOpenGenerate === 'function' && (
            <button
              type="button"
              disabled={disabled}
              data-book-qa-quick-complete-missing="true"
              onClick={() => onOpenGenerate({
                origin: 'quick',
                packageContext: {
                  workspaceUid,
                  packageId: activeAudioPackage.packageId,
                  revision: activeAudioPackage.revision
                },
                packageName: activeAudioPackage.name,
                initialMode: 'package',
                initialScopeMode: 'workspace'
              })}
              className={`w-full min-h-8 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 px-2.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center justify-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Complete Missing…</span>
            </button>
          )}
        </>
      ) : (
        <>
          {/* Preserved No-Package A4 Global Audio Source */}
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
                  <span>Open Audio Control Center</span>
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
