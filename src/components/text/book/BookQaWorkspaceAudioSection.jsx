import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  RotateCcw, ChevronDown, ChevronRight, ArrowUp, ArrowDown, Trash2,
  Plus, SlidersHorizontal, Mic, Headphones, Users, AlertTriangle, RefreshCcw, Sparkles, Layers, Package
} from 'lucide-react';
import CommitOnReleaseRange from '../../common/CommitOnReleaseRange.jsx';
import { BrowserTtsVoiceOptgroups, EdgeVoiceOptgroups } from '../../common/GroupedVoiceSelect.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { isBookGlobalAudioDirty } from '../../../domain/text/bookQaGlobalAudioDomain.js';
import {
  BOOK_BODY_CHANNELS,
  isBookSpeakerSyncDirty,
  isBookWorkspaceAudioDirty
} from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { getBookRecordedProfileKey, readBookExactRecordedProfile } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import { getTextStructuredSpeakerRegistry } from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { getTextStructuredAudioSyncProfile } from '../../../domain/text/textStructuredAudioSyncProfileDomain.js';
import { getTextStructuredGlobalAudioPlaybackOrder } from '../../../domain/text/textStructuredAudioPlaybackOrderDomain.js';
import { TEXT_STRUCTURED_AUDIO_SOURCE_MODES } from '../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import { isEdgeVoiceUnavailable } from '../../../constants/voiceConstants.js';
import BookQaExactProfilePicker from './BookQaExactProfilePicker.jsx';
import BookQaSaveStatus from './BookQaSaveStatus.jsx';
import BookQaBilingualColumns from './BookQaBilingualColumns.jsx';
import BookQaPackageWorkspacePanel from './BookQaPackageWorkspacePanel.jsx';
import BookQaCardsAudioSection from './BookQaCardsAudioSection.jsx';
import {
  BOOK_QA_SOURCE_OPTIONS,
  formatBookChannelFullLabel,
  formatBookChannelLabel,
  formatBookQaError,
  formatBookSpeed,
  formatEdgeVoiceFriendlyName,
  formatOriginLabel,
  formatRecordedProfileSummary,
  formatSignedHz,
  formatSignedPercent,
  readWorkspaceProfileState
} from './bookQaAudioUiUtils.js';

const SELECT_CLASS = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`;

const swapItems = (list, index, delta) => {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
};

function PriorityListEditor({
  profiles = [],
  edgeVoices = [],
  disabled = false,
  emptyText = 'Inherits default priority (follows recording voice)',
  onMove,
  onRemove,
  onAdd,
  onClear
}) {
  return (
    <div className="space-y-1.5">
      {profiles.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 px-2.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
          {emptyText}
        </p>
      ) : (
        <ul className="space-y-1">
          {profiles.map((profile, idx) => {
            const key = getBookRecordedProfileKey(profile) || `${profile.voiceId}-${idx}`;
            return (
              <li
                key={key}
                className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-[11px]"
              >
                <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">
                  <span className="font-mono text-[10px] text-slate-400 mr-1.5">{idx + 1}.</span>
                  {formatRecordedProfileSummary(profile, edgeVoices)}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={disabled || idx === 0}
                    aria-label={`Move priority item ${idx + 1} up`}
                    onClick={() => onMove?.(idx, -1)}
                    className={`h-7 w-7 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-indigo-600 disabled:opacity-35 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <ArrowUp className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled || idx === profiles.length - 1}
                    aria-label={`Move priority item ${idx + 1} down`}
                    onClick={() => onMove?.(idx, 1)}
                    className={`h-7 w-7 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-indigo-600 disabled:opacity-35 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <ArrowDown className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove priority item ${idx + 1}`}
                    onClick={() => onRemove?.(idx)}
                    className={`h-7 w-7 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-red-600 disabled:opacity-35 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={onAdd}
          className={`min-h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/80 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <Plus className="w-3 h-3" aria-hidden="true" />
          <span>Add to Playback Priority</span>
        </button>
        {profiles.length > 0 && (
          <button
            type="button"
            disabled={disabled}
            onClick={onClear}
            className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            Clear Priority
          </button>
        )}
      </div>
    </div>
  );
}

function ScopedChannelEditor({
  channel,
  scopeTitle,
  state,
  globalRates,
  englishBrowserVoices,
  indonesianBrowserVoices,
  edgeVoices,
  syncNoticeVoice = false,
  syncNoticeRate = false,
  disabled = false,
  inputDisabled = false,
  onSaveField,
  onResetChannel,
  onOpenPicker
}) {
  const [speedPreview, setSpeedPreview] = useState(null);
  const isMeaning = channel === 'meaning';
  const browserPool = isMeaning ? indonesianBrowserVoices : englishBrowserVoices;
  const effectiveSpeed = state?.effective?.listeningSpeed?.rate ?? (isMeaning ? globalRates.meaning : globalRates.text);
  const explicit = state?.explicit || {};
  const hasExplicitSpeed = explicit.playbackRate != null;
  const hasExplicitPin = explicit.localProfile != null;
  const hasLegacyPin = !hasExplicitPin && Boolean(explicit.localVoice);
  const explicitPriority = Array.isArray(explicit.playbackPriority) ? explicit.playbackPriority : [];

  const configuredBrowserVoice = explicit.browserVoice || '';
  const browserMissing = Boolean(configuredBrowserVoice && !browserPool.some(v => v?.name === configuredBrowserVoice));
  const configuredEdgeVoice = explicit.edgeVoice || '';
  const edgeUnavailable = Boolean(configuredEdgeVoice && isEdgeVoiceUnavailable(configuredEdgeVoice));

  return (
    <div
      data-book-qa-channel-editor={channel}
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="rounded bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 text-[10px] font-black text-indigo-700 dark:text-indigo-200">
            {formatBookChannelLabel(channel)}
          </span>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
            {formatBookChannelFullLabel(channel)}
          </span>
        </div>
        <button
          type="button"
          disabled={disabled || !state?.dirty}
          data-book-qa-scope-reset={channel}
          onClick={() => onResetChannel?.(channel)}
          className={`inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>Reset {formatBookChannelLabel(channel)}</span>
        </button>
      </div>

      {/* LISTENING ZONE */}
      <div className="space-y-2.5">
        <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          <Headphones className="w-3 h-3" aria-hidden="true" />
          <span>Listening</span>
        </p>

        {/* Browser Live Voice */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Browser TTS Voice</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${explicit.browserVoice ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {explicit.browserVoice ? 'Custom' : 'Inherited'}
            </span>
          </div>
          <select
            aria-label={`${scopeTitle} ${formatBookChannelLabel(channel)} Browser TTS Voice`}
            disabled={inputDisabled}
            aria-disabled={disabled || undefined}
            value={configuredBrowserVoice}
            onChange={event => onSaveField?.(channel, { browserVoice: event.target.value || null })}
            className={SELECT_CLASS}
          >
            <option value="">Inherit from Global ({state?.effective?.browserVoice?.voiceName || 'Browser default'})</option>
            <BrowserTtsVoiceOptgroups voices={browserPool} selectedVoiceName={configuredBrowserVoice} />
          </select>
          {browserMissing && (
            <p className="text-[10px] text-amber-700 dark:text-amber-300">
              Saved voice “{configuredBrowserVoice}” is not installed in this browser; fallback voice will speak.
            </p>
          )}
          {syncNoticeVoice && (
            <p className="text-[10px] text-indigo-700 dark:text-indigo-300">
              Speaker Voice Sync is ON for {formatBookChannelLabel(channel)} — Speaker 1’s Browser voice currently leads playback.
            </p>
          )}
        </label>

        {/* Listening Speed */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Listening Speed</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                {formatBookSpeed(speedPreview ?? effectiveSpeed)}
              </span>
              {hasExplicitSpeed ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSaveField?.(channel, { playbackRate: null })}
                  className={`rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Custom · Inherit
                </button>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSaveField?.(channel, { playbackRate: effectiveSpeed })}
                  title="Save current speed explicitly at this scope even if it matches Global"
                  className={`rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400 hover:border-indigo-300 hover:text-indigo-600 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Inherited ({formatOriginLabel(state?.effective?.listeningSpeed?.source)})
                </button>
              )}
            </div>
          </div>
          <CommitOnReleaseRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={effectiveSpeed}
            disabled={inputDisabled}
            aria-disabled={disabled || undefined}
            aria-label={`${scopeTitle} ${formatBookChannelLabel(channel)} Listening Speed`}
            onPreview={setSpeedPreview}
            onCommit={async nextRate => (await onSaveField?.(channel, { playbackRate: nextRate })) || null}
            className="w-full accent-indigo-600 cursor-pointer h-2"
          />
          {syncNoticeRate && (
            <p className="text-[10px] text-indigo-700 dark:text-indigo-300">
              Speaker Speed Sync is ON for {formatBookChannelLabel(channel)} — Speaker 1’s effective speed currently leads playback.
            </p>
          )}
        </div>

        {/* Exact Recorded Profile Pin */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Exact Recorded Profile Pin</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${hasExplicitPin || hasLegacyPin ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {hasExplicitPin ? 'Exact Pin' : hasLegacyPin ? 'Legacy Voice Pin' : 'Inherited'}
            </span>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200 break-words">
              {hasExplicitPin
                ? formatRecordedProfileSummary(explicit.localProfile, edgeVoices)
                : hasLegacyPin
                  ? `${formatEdgeVoiceFriendlyName(explicit.localVoice, edgeVoices)} (legacy voice-only)`
                  : state?.effective?.recorded?.pin?.profile
                    ? `Inherited: ${formatRecordedProfileSummary(state.effective.recorded.pin.profile, edgeVoices)}`
                    : 'No pin (follows priority / recording voice)'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={disabled}
                data-book-qa-choose-pin={channel}
                onClick={event => onOpenPicker?.('pin', channel, event.currentTarget)}
                className={`min-h-8 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[10px] font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                Choose Recorded Profile
              </button>
              {(hasExplicitPin || hasLegacyPin) && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSaveField?.(channel, { localProfile: null })}
                  className={`min-h-8 rounded-md border border-slate-200 dark:border-slate-700 px-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Recorded Playback Priority */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Recorded Playback Priority</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${explicitPriority.length > 0 ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {explicitPriority.length > 0 ? `${explicitPriority.length} Custom` : 'Inherited'}
            </span>
          </div>
          <PriorityListEditor
            profiles={explicitPriority}
            edgeVoices={edgeVoices}
            disabled={disabled}
            onMove={(idx, delta) => {
              const next = swapItems(explicitPriority, idx, delta);
              onSaveField?.(channel, { playbackPriority: next });
            }}
            onRemove={idx => {
              const next = explicitPriority.filter((_, i) => i !== idx);
              onSaveField?.(channel, { playbackPriority: next.length ? next : null });
            }}
            onAdd={event => onOpenPicker?.('priority', channel, event.currentTarget)}
            onClear={() => onSaveField?.(channel, { playbackPriority: null })}
          />
        </div>
      </div>

      {/* RECORDING ZONE */}
      <div className="border-t border-slate-200/70 dark:border-slate-800 pt-2.5 space-y-1.5">
        <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          <Mic className="w-3 h-3" aria-hidden="true" />
          <span>Recording · Edge Target</span>
        </p>
        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Edge Generation Voice</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${explicit.edgeVoice ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {explicit.edgeVoice ? 'Custom' : 'Inherited'}
            </span>
          </div>
          <select
            aria-label={`${scopeTitle} ${formatBookChannelLabel(channel)} Edge Generation Voice`}
            disabled={inputDisabled}
            aria-disabled={disabled || undefined}
            value={configuredEdgeVoice}
            onChange={event => onSaveField?.(channel, { edgeVoice: event.target.value || null })}
            className={SELECT_CLASS}
          >
            <option value="">
              Inherit from Global ({formatEdgeVoiceFriendlyName(state?.effective?.generationTarget?.voiceId, edgeVoices)})
            </option>
            <EdgeVoiceOptgroups voices={edgeVoices} language={isMeaning ? 'id' : 'en'} selectedVoiceId={configuredEdgeVoice} />
          </select>
          {edgeUnavailable && (
            <p className="text-[10px] text-amber-700 dark:text-amber-300">
              Selected Edge voice may be unavailable on the current backend; verify in Audio Library before generating.
            </p>
          )}
        </label>
      </div>
    </div>
  );
}

export default function BookQaWorkspaceAudioSection({
  ref,
  connection,
  workspace,
  sessionState,
  packagePlaybackState = null,
  activeAudioPackage = null,
  playbackPreferences,
  generationPreferences,
  onApplyGlobalAudio,
  optionsFor,
  getBrowserVoice,
  getPackageAuditionOptions,
  onOpenPackageDraft,
  onOpenCreatePackage,
  initialCardTarget = null,
  onConsumeCardTarget,
  onDirtyStateChange,
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  edgeVoices = [],
  onOpenGenerate = null,
  onBookQaRefresh,
  bookQaRefreshing = false
}) {
  const packagePanelRef = useRef(null);
  const standardCardsRef = useRef(null);
  const standardCardsBoxRef = useRef(null);
  const isPackageAuthority = Boolean(workspace && activeAudioPackage && connection?.packages);
  const [packageDraftDirty, setPackageDraftDirty] = useState(false);
  const [standardDraftDirty, setStandardDraftDirty] = useState(false);
  const [suspendedTransition, setSuspendedTransition] = useState(null);

  useEffect(() => {
    onDirtyStateChange?.(packageDraftDirty || standardDraftDirty);
  }, [onDirtyStateChange, packageDraftDirty, standardDraftDirty]);

  const [standardCardsOpen, setStandardCardsOpen] = useState(() => Boolean(!isPackageAuthority && initialCardTarget));
  const [standardCardTarget, setStandardCardTarget] = useState(() => (!isPackageAuthority ? initialCardTarget : null));

  useEffect(() => {
    if (!initialCardTarget || isPackageAuthority) return;
    setStandardCardsOpen(true);
    setStandardCardTarget(initialCardTarget);
    onConsumeCardTarget?.(initialCardTarget);
    requestAnimationFrame(() => {
      standardCardsBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [initialCardTarget, isPackageAuthority, onConsumeCardTarget]);

  useEffect(() => {
    if (standardCardsOpen && standardCardTarget && standardCardsRef.current?.selectCard) {
      standardCardsRef.current.selectCard(standardCardTarget);
    }
  }, [standardCardsOpen, standardCardTarget]);

  useImperativeHandle(ref, () => ({
    isDirty: () => Boolean(packagePanelRef.current?.isDirty() || standardCardsRef.current?.isDirty()),
    requestTransition: (label, onProceed) => {
      const settleStandard = () => {
        if (!standardCardsRef.current?.isDirty()) onProceed?.();
        else if (isPackageAuthority) setSuspendedTransition({ label, onProceed });
        else standardCardsRef.current.requestTransition(label, onProceed);
      };
      if (packagePanelRef.current?.isDirty()) packagePanelRef.current.requestTransition(label, settleStandard);
      else settleStandard();
    },
    requestPackageSwitch: onProceed => {
      const label = 'changing the Active Playback Package';
      if (packagePanelRef.current?.isDirty()) packagePanelRef.current.requestTransition(label, onProceed);
      else if (!isPackageAuthority && standardCardsRef.current?.isDirty()) {
        standardCardsRef.current.requestTransition(label, onProceed);
      } else onProceed();
    },
    selectCard: cardTarget => {
      if (!cardTarget) return;
      if (isPackageAuthority) {
        packagePanelRef.current?.selectCard?.(cardTarget);
      } else {
        setStandardCardsOpen(true);
        setStandardCardTarget(cardTarget);
        requestAnimationFrame(() => {
          standardCardsBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
    }
  }), [isPackageAuthority]);
  const [globalAdvancedOpen, setGlobalAdvancedOpen] = useState(
    () => Boolean(playbackPreferences?.bookRecordedPins?.text || playbackPreferences?.bookRecordedPins?.meaning)
  );
  const [renderAdvancedOpen, setRenderAdvancedOpen] = useState(
    () => Boolean((generationPreferences?.edgeRate ?? 0) !== 0 || (generationPreferences?.edgePitch ?? 0) !== 0)
  );
  const [globalEnSpeedPreview, setGlobalEnSpeedPreview] = useState(null);
  const [globalIdSpeedPreview, setGlobalIdSpeedPreview] = useState(null);
  const [renderRatePreview, setRenderRatePreview] = useState(null);
  const [renderPitchPreview, setRenderPitchPreview] = useState(null);

  const [narratorOpen, setNarratorOpen] = useState(false);
  const [expandedSpeakerId, setExpandedSpeakerId] = useState(null);
  const [syncOpen, setSyncOpen] = useState(false);

  const [pickerRequest, setPickerRequest] = useState(null);
  const [mutationPending, setMutationPending] = useState(false);
  const [mutationError, setMutationError] = useState(null);
  const [mutationNotice, setMutationNotice] = useState('');

  const sessionPending = Boolean(sessionState?.pending);
  const inputsUnavailable = bookQaRefreshing || Boolean(sessionState?.disposed);
  const controlsDisabled = mutationPending || sessionPending || inputsUnavailable;

  const canHaveNarrator = Boolean(workspace && ['paragraph', 'mixed'].includes(workspace.documentType));
  const canHaveSpeakers = Boolean(workspace && ['conversation', 'mixed'].includes(workspace.documentType));
  const speakers = useMemo(() => (workspace ? getTextStructuredSpeakerRegistry(workspace) : []), [workspace]);
  const syncProfile = useMemo(() => (workspace ? getTextStructuredAudioSyncProfile(workspace) : { voice: { text: false, meaning: false }, rate: { text: false, meaning: false } }), [workspace]);
  const syncDirty = useMemo(() => (workspace ? isBookSpeakerSyncDirty(workspace) : false), [workspace]);

  const globalPlaybackOrder = useMemo(() => {
    const raw = getTextStructuredGlobalAudioPlaybackOrder(playbackPreferences);
    return {
      ...raw,
      channels: {
        text: (raw.channels?.text || []).map(p => readBookExactRecordedProfile(p)).filter(Boolean),
        meaning: (raw.channels?.meaning || []).map(p => readBookExactRecordedProfile(p)).filter(Boolean)
      }
    };
  }, [playbackPreferences]);

  const globalDirty = useMemo(() => {
    const pair = { playback: playbackPreferences, generation: generationPreferences };
    return {
      any: isBookGlobalAudioDirty(pair),
      listening: ['source', 'browserVoice', 'playbackRate', 'localProfile', 'playbackPriority'].some(field => isBookGlobalAudioDirty(pair, { field })),
      recording: ['edgeVoice', 'render'].some(field => isBookGlobalAudioDirty(pair, { field })),
      render: isBookGlobalAudioDirty(pair, { field: 'render' })
    };
  }, [playbackPreferences, generationPreferences]);

  const globalBrowserResolution = useMemo(() => ({
    text: getBrowserVoice ? getBrowserVoice({ blockType: 'paragraph' }, 'text', { atomic: true }) : null,
    meaning: getBrowserVoice ? getBrowserVoice({ blockType: 'paragraph' }, 'meaning', { atomic: true }) : null
  }), [getBrowserVoice]);

  const narratorState = useMemo(() => {
    if (!canHaveNarrator || !workspace) return null;
    return {
      text: readWorkspaceProfileState(workspace, { kind: 'paragraph', channel: 'text', optionsFor }),
      meaning: readWorkspaceProfileState(workspace, { kind: 'paragraph', channel: 'meaning', optionsFor }),
      dirty: isBookWorkspaceAudioDirty(workspace, { kind: 'paragraph' })
    };
  }, [canHaveNarrator, workspace, optionsFor]);

  const speakerStates = useMemo(() => {
    if (!canHaveSpeakers || !workspace) return {};
    return Object.fromEntries(speakers.map(speaker => [
      speaker.id,
      {
        text: readWorkspaceProfileState(workspace, { kind: 'conversation', channel: 'text', speakerId: speaker.id, optionsFor }),
        meaning: readWorkspaceProfileState(workspace, { kind: 'conversation', channel: 'meaning', speakerId: speaker.id, optionsFor }),
        dirty: isBookWorkspaceAudioDirty(workspace, { kind: 'conversation', speakerId: speaker.id })
      }
    ]));
  }, [canHaveSpeakers, workspace, speakers, optionsFor]);

  const dispatchDocumentUpdate = async (payload, successMessage) => {
    if (!connection?.session || !workspace || controlsDisabled || connection.session.getState().pending) return false;
    const expectedRevision = connection.session.getState().revision;
    setMutationPending(true);
    setMutationError(null);
    setMutationNotice('');
    try {
      const response = await connection.session.dispatch(
        { type: 'document.update', payload: { id: workspace.id, ...payload } },
        { expectedRevision }
      );
      if (!response?.ok) {
        setMutationError(formatBookQaError(response?.error || { message: 'Update was rejected.' }));
        return false;
      }
      if (successMessage) setMutationNotice(successMessage);
      return true;
    } catch (error) {
      setMutationError(formatBookQaError(error));
      return false;
    } finally {
      setMutationPending(false);
    }
  };

  const handleNarratorSave = (channel, values) => (
    dispatchDocumentUpdate({
      bodyAudioProfile: { workspaceUid: workspace.uid, kind: 'paragraph', channel, values }
    }, `Saved Workspace Narrator ${formatBookChannelLabel(channel)} audio setting.`)
  );

  const handleNarratorReset = async (channel = null) => {
    const channels = channel ? [channel] : BOOK_BODY_CHANNELS.filter(ch => isBookWorkspaceAudioDirty(workspace, { kind: 'paragraph', channel: ch }));
    for (const ch of channels) {
      const ok = await dispatchDocumentUpdate({
        bodyAudioProfile: { workspaceUid: workspace.uid, kind: 'paragraph', channel: ch, reset: true }
      }, `Reset Workspace Narrator ${formatBookChannelLabel(ch)} to inherit Global defaults.`);
      if (!ok) break;
    }
  };

  const handleSpeakerSave = (speakerId, channel, values) => (
    dispatchDocumentUpdate({
      bodyAudioProfile: { workspaceUid: workspace.uid, kind: 'conversation', speakerId, channel, values }
    }, `Saved Speaker ${formatBookChannelLabel(channel)} audio setting.`)
  );

  const handleSpeakerReset = async (speakerId, channel = null) => {
    const channels = channel ? [channel] : BOOK_BODY_CHANNELS.filter(ch => isBookWorkspaceAudioDirty(workspace, { kind: 'conversation', speakerId, channel: ch }));
    for (const ch of channels) {
      const ok = await dispatchDocumentUpdate({
        bodyAudioProfile: { workspaceUid: workspace.uid, kind: 'conversation', speakerId, channel: ch, reset: true }
      }, `Reset Speaker ${formatBookChannelLabel(ch)} to inherit Global defaults.`);
      if (!ok) break;
    }
  };

  const handleSpeakerSyncToggle = (kind, channel, enabled) => (
    dispatchDocumentUpdate({
      speakerSync: { workspaceUid: workspace.uid, changes: [{ kind, channel, enabled }] }
    }, `Updated Speaker ${kind === 'voice' ? 'Voice' : 'Speed'} Sync (${formatBookChannelLabel(channel)}).`)
  );

  const handleResetSpeakerSync = () => {
    const changes = [];
    for (const kind of ['voice', 'rate']) {
      for (const channel of BOOK_BODY_CHANNELS) {
        if (syncProfile[kind]?.[channel]) changes.push({ kind, channel, enabled: false });
      }
    }
    if (!changes.length) return;
    void dispatchDocumentUpdate({
      speakerSync: { workspaceUid: workspace.uid, changes }
    }, 'Turned off all Speaker Synchronization flags.');
  };

  const handlePickerSelect = async profile => {
    if (!pickerRequest || !profile) return;
    const { target, mode, channel, speakerId } = pickerRequest;
    if (target === 'global') {
      if (mode === 'pin') {
        onApplyGlobalAudio?.({ field: 'localProfile', channel, value: profile });
        setMutationNotice(`Pinned Global ${formatBookChannelLabel(channel)} exact recorded profile.`);
      } else {
        const existing = globalPlaybackOrder.channels?.[channel] || [];
        const next = [...existing, profile];
        onApplyGlobalAudio?.({ field: 'playbackPriority', channel, value: next });
        setMutationNotice(`Added verified profile to Global ${formatBookChannelLabel(channel)} playback priority.`);
      }
      setPickerRequest(null);
      return;
    }
    if (target === 'narrator') {
      if (mode === 'pin') {
        if (await handleNarratorSave(channel, { localProfile: profile })) setPickerRequest(null);
      } else {
        const existing = narratorState?.[channel]?.explicit?.playbackPriority || [];
        if (await handleNarratorSave(channel, { playbackPriority: [...existing, profile] })) setPickerRequest(null);
      }
      return;
    }
    if (target === 'speaker' && speakerId) {
      if (mode === 'pin') {
        if (await handleSpeakerSave(speakerId, channel, { localProfile: profile })) setPickerRequest(null);
      } else {
        const existing = speakerStates[speakerId]?.[channel]?.explicit?.playbackPriority || [];
        if (await handleSpeakerSave(speakerId, channel, { playbackPriority: [...existing, profile] })) setPickerRequest(null);
      }
    }
  };

  const handlePickerClearPin = () => {
    if (!pickerRequest) return;
    const { target, channel, speakerId } = pickerRequest;
    if (target === 'global') {
      onApplyGlobalAudio?.({ field: 'localProfile', channel, reset: true });
    } else if (target === 'narrator') {
      void handleNarratorSave(channel, { localProfile: null });
    } else if (target === 'speaker' && speakerId) {
      void handleSpeakerSave(speakerId, channel, { localProfile: null });
    }
  };

  const activePickerProps = useMemo(() => {
    if (!pickerRequest) return null;
    const { target, mode, channel, speakerId } = pickerRequest;
    const baseScope = workspace ? { workspaceId: workspace.id, workspaceUid: workspace.uid, channels: [channel] } : null;
    if (target === 'global') {
      return {
        mode,
        channel,
        scopeLabel: 'Global Defaults',
        catalogScope: baseScope,
        currentGenerationTarget: {
          voiceId: channel === 'meaning' ? generationPreferences?.edgeMeaningVoiceId : generationPreferences?.edgeTextVoiceId,
          rate: generationPreferences?.edgeRate ?? 0,
          pitch: generationPreferences?.edgePitch ?? 0
        },
        currentPin: playbackPreferences?.bookRecordedPins?.[channel] || null,
        currentPriority: globalPlaybackOrder.channels?.[channel] || []
      };
    }
    if (target === 'narrator') {
      const chState = narratorState?.[channel];
      return {
        mode,
        channel,
        scopeLabel: 'Workspace Narrator',
        catalogScope: baseScope ? { ...baseScope, kind: 'paragraph' } : null,
        currentGenerationTarget: chState?.effective?.generationTarget || null,
        currentPin: chState?.explicit?.localProfile || null,
        currentPriority: chState?.explicit?.playbackPriority || []
      };
    }
    const speaker = speakers.find(s => s.id === speakerId);
    const chState = speakerStates[speakerId]?.[channel];
    return {
      mode,
      channel,
      scopeLabel: speaker ? `Speaker · ${speaker.label}` : 'Speaker',
      catalogScope: baseScope ? { ...baseScope, kind: 'conversation', speakerId } : null,
      currentGenerationTarget: chState?.effective?.generationTarget || null,
      currentPin: chState?.explicit?.localProfile || null,
      currentPriority: chState?.explicit?.playbackPriority || []
    };
  }, [pickerRequest, workspace, generationPreferences, playbackPreferences, globalPlaybackOrder, narratorState, speakers, speakerStates]);

  const activeSyncTags = useMemo(() => {
    const tags = [];
    if (syncProfile.voice?.text) tags.push('EN Voice');
    if (syncProfile.rate?.text) tags.push('EN Speed');
    if (syncProfile.voice?.meaning) tags.push('ID Voice');
    if (syncProfile.rate?.meaning) tags.push('ID Speed');
    return tags;
  }, [syncProfile]);

  const globalRates = {
    text: playbackPreferences?.browserTextRate ?? 1,
    meaning: playbackPreferences?.browserMeaningRate ?? 1
  };
  const globalSourceMode = playbackPreferences?.audioSourceMode || TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST;
  const globalHasAnyPin = Boolean(playbackPreferences?.bookRecordedPins?.text || playbackPreferences?.bookRecordedPins?.meaning);

  return (
    <div data-book-qa-workspace-audio="true" className="space-y-5">
      {/* Feedback & Stale-Revision Banner */}
      {mutationError && (
        <div
          role="alert"
          data-book-qa-workspace-audio-error={mutationError.code || 'ERROR'}
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-xs text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">{mutationError.code || 'Update failed'}</p>
              <p>{mutationError.message}</p>
            </div>
          </div>
          {mutationError.reloadRequired && typeof onBookQaRefresh === 'function' && (
            <button
              type="button"
              disabled={bookQaRefreshing}
              onClick={() => {
                setMutationError(null);
                void onBookQaRefresh().catch(() => {});
              }}
              className={`min-h-9 rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh Library</span>
            </button>
          )}
        </div>
      )}

      <BookQaSaveStatus
        pending={mutationPending}
        notice={mutationError ? '' : mutationNotice}
        onDismiss={() => setMutationNotice('')}
        data-book-qa-workspace-audio-status={mutationNotice && !mutationError ? 'true' : undefined}
      />

      {/* Active Exact Recorded Profile Picker (Mounted On Demand) */}
      {pickerRequest && activePickerProps && (
        <BookQaExactProfilePicker
          open
          {...activePickerProps}
          connection={connection}
          workspace={workspace}
          optionsFor={optionsFor}
          edgeVoices={edgeVoices}
          onSelectProfile={handlePickerSelect}
          onClearPin={handlePickerClearPin}
          onRefreshLibrary={onBookQaRefresh}
          opener={pickerRequest.opener}
          onClose={() => setPickerRequest(null)}
        />
      )}

          <BookQaPackageWorkspacePanel
            ref={packagePanelRef}
            connection={connection}
            workspace={workspace}
            activeAudioPackage={activeAudioPackage}
            packagePlaybackState={packagePlaybackState}
            generationPreferences={generationPreferences}
            optionsFor={optionsFor}
            getPackageAuditionOptions={getPackageAuditionOptions}
            onOpenPackageDraft={onOpenPackageDraft}
            onDirtyStateChange={setPackageDraftDirty}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
            initialCardTarget={isPackageAuthority ? initialCardTarget : null}
            onConsumeCardTarget={onConsumeCardTarget}
            edgeVoices={edgeVoices}
            onOpenGenerate={onOpenGenerate}
            disabled={controlsDisabled}
          />
      {/* D1 SINGLE AUDIO AUTHORITY: When an Audio Package is active, render Package Cast & Playback ONLY (hide Standard A4 Bands 1-3!) */}
      {isPackageAuthority ? (
        <>
          <p
            data-book-qa-single-authority-note="true"
            className="text-[11px] text-slate-500 dark:text-slate-400 px-1"
          >
            Audio Package mode is active for this Workspace — Standard Global &amp; Workspace defaults are hidden to avoid conflicting controls. Switch Active Package to <strong>Standard Mode</strong> in the header to edit Standard defaults.
          </p>
        </>
      ) : (
        <>
          {workspace && connection?.packages && (
            <div
              data-book-qa-standard-mode-banner="true"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="text-slate-600 dark:text-slate-300">
                <strong>Standard Mode</strong> is active (Global, Workspace, and Card defaults). Want reusable named casts and Auto-Matched TTS?
              </span>
              {typeof onOpenCreatePackage === 'function' && (
                <button
                  type="button"
                  disabled={controlsDisabled}
                  data-book-qa-standard-create-pkg="true"
                  onClick={onOpenCreatePackage}
                  className={`min-h-8 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 px-2.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Manage Audio Packages</span>
                </button>
              )}
            </div>
          )}

      {/* ================================================================
          BAND 1: GLOBAL DEFAULTS (Session-only in Book QA; Stacked Listening above Recording)
         ================================================================ */}
      <section
        data-book-qa-global-defaults="true"
        aria-label="Global Audio Defaults"
        className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 shadow-xs overflow-hidden"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/50 px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                1. Global Defaults
              </h3>
              <span className="rounded-full border border-amber-300/90 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                {connection?.production ? 'Session-only' : 'Session-only in Book QA'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Fallback voice, speed, and recording defaults across Workspaces. Main Title and Card Headings also follow Global voices and recording targets.
            </p>
          </div>
          <button
            type="button"
            disabled={controlsDisabled || !globalDirty.any}
            data-book-qa-reset-global-all="true"
            onClick={() => {
              for (const field of ['source', 'browserVoice', 'playbackRate', 'localProfile', 'playbackPriority', 'edgeVoice', 'render']) {
                if (isBookGlobalAudioDirty({ playback: playbackPreferences, generation: generationPreferences }, { field })) {
                  onApplyGlobalAudio?.({ field, reset: true });
                }
              }
              setMutationNotice('Reset all Global defaults for this session.');
            }}
            className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset Global</span>
          </button>
        </header>

        <div className="p-4 space-y-4" data-book-qa-global-stacked="true">
          {/* LISTENING SUB-CARD (Blue — ALWAYS above Recording) */}
          <div
            data-book-qa-global-listening="true"
            className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/25 dark:bg-indigo-950/15 p-3.5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                <h4 className="text-xs font-black uppercase tracking-wider text-indigo-800 dark:text-indigo-200">
                  Listening · Playback Defaults
                </h4>
              </div>
              <button
                type="button"
                disabled={controlsDisabled || !globalDirty.listening}
                onClick={() => {
                  for (const field of ['source', 'browserVoice', 'playbackRate', 'localProfile', 'playbackPriority']) {
                    if (isBookGlobalAudioDirty({ playback: playbackPreferences, generation: generationPreferences }, { field })) {
                      onApplyGlobalAudio?.({ field, reset: true });
                    }
                  }
                }}
                className={`rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                Reset Listening
              </button>
            </div>

            {/* Source */}
            <div className="space-y-1">
              <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">Audio Source (No-Package Default)</span>
              <div
                role="radiogroup"
                aria-label="Global Studio Audio Source"
                className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700"
              >
                {BOOK_QA_SOURCE_OPTIONS.map(option => {
                  const active = globalSourceMode === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={controlsDisabled}
                      onClick={() => onApplyGlobalAudio?.({ field: 'source', value: option.value })}
                      className={`min-h-8 rounded-md px-2 text-[11px] font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
              {globalSourceMode === TEXT_STRUCTURED_AUDIO_SOURCE_MODES.CUSTOM_LOCAL && !globalHasAnyPin && (
                <p className="text-[10px] text-amber-700 dark:text-amber-300">
                  Custom Local plays only pinned recordings. Without a Global or Workspace/Card pin, playback falls back to Browser TTS.
                </p>
              )}
            </div>

            {/* Global EN / ID Browser Voices & Listening Speed (Panel-Width Responsive) */}
            {(() => {
              const renderGlobalListenChannel = channel => {
                const isMeaning = channel === 'meaning';
                const pool = isMeaning ? indonesianBrowserVoices : englishBrowserVoices;
                const configuredName = isMeaning
                  ? (playbackPreferences?.browserMeaningVoiceName || '')
                  : (playbackPreferences?.browserTextVoiceName || '');
                const resolvedVoice = globalBrowserResolution[channel];
                const rateVal = isMeaning ? globalRates.meaning : globalRates.text;
                const previewVal = isMeaning ? globalIdSpeedPreview : globalEnSpeedPreview;
                const setPreviewVal = isMeaning ? setGlobalIdSpeedPreview : setGlobalEnSpeedPreview;
                const pin = playbackPreferences?.bookRecordedPins?.[channel] || null;
                const priority = globalPlaybackOrder.channels?.[channel] || [];

                return (
                  <div
                    data-book-qa-global-channel={channel}
                    className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-2.5 space-y-2.5"
                  >
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                      {formatBookChannelFullLabel(channel)}
                    </p>

                    <label className="block space-y-1">
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Browser Live Voice</span>
                      <select
                        aria-label={`Global ${formatBookChannelLabel(channel)} Browser TTS Voice`}
                        disabled={controlsDisabled}
                        value={configuredName}
                        onChange={event => {
                          const val = event.target.value;
                          if (!val) onApplyGlobalAudio?.({ field: 'browserVoice', channel, reset: true });
                          else onApplyGlobalAudio?.({ field: 'browserVoice', channel, value: val });
                        }}
                        className={SELECT_CLASS}
                      >
                        <option value="">Browser default ({resolvedVoice?.voice?.name || 'System'})</option>
                        <BrowserTtsVoiceOptgroups voices={pool} selectedVoiceName={configuredName} />
                      </select>
                      {resolvedVoice?.fallbackReason && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-300">
                          Actual voice: {resolvedVoice?.voice?.name || 'System default'} ({resolvedVoice.fallbackReason})
                        </p>
                      )}
                    </label>

                    <label className="block space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">Listening Speed</span>
                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                          {formatBookSpeed(previewVal ?? rateVal)}
                        </span>
                      </div>
                      <CommitOnReleaseRange
                        min={0.5}
                        max={2.0}
                        step={0.1}
                        value={rateVal}
                        disabled={controlsDisabled}
                        aria-label={`Global ${formatBookChannelLabel(channel)} Listening Speed`}
                        onPreview={setPreviewVal}
                        onCommit={nextRate => onApplyGlobalAudio?.({ field: 'playbackRate', channel, value: nextRate })}
                        className="w-full accent-indigo-600 cursor-pointer h-2"
                      />
                    </label>

                    {globalAdvancedOpen && (
                      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="space-y-1">
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Exact Recorded Pin
                          </span>
                          <div className="flex flex-wrap items-center justify-between gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 px-2 py-1.5 text-[10px]">
                            <span className="truncate flex-1 text-slate-700 dark:text-slate-200">
                              {pin ? formatRecordedProfileSummary(pin, edgeVoices) : 'None'}
                            </span>
                            <button
                              type="button"
                              disabled={controlsDisabled || !workspace}
                              data-book-qa-global-pick-pin={channel}
                              onClick={event => setPickerRequest({ opener: event.currentTarget, target: 'global', mode: 'pin', channel })}
                              className={`rounded bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                            >
                              Choose Recorded Profile
                            </button>
                            {pin && (
                              <button
                                type="button"
                                disabled={controlsDisabled}
                                onClick={() => onApplyGlobalAudio?.({ field: 'localProfile', channel, reset: true })}
                                className={`rounded border border-slate-300 dark:border-slate-600 px-1.5 py-1 font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            Recorded Playback Priority
                          </span>
                          <PriorityListEditor
                            profiles={priority}
                            edgeVoices={edgeVoices}
                            disabled={controlsDisabled || !workspace}
                            emptyText="Follows current recording voice"
                            onMove={(idx, delta) => onApplyGlobalAudio?.({
                              field: 'playbackPriority',
                              channel,
                              value: swapItems(priority, idx, delta)
                            })}
                            onRemove={idx => {
                              const next = priority.filter((_, i) => i !== idx);
                              if (next.length) onApplyGlobalAudio?.({ field: 'playbackPriority', channel, value: next });
                              else onApplyGlobalAudio?.({ field: 'playbackPriority', channel, reset: true });
                            }}
                            onAdd={event => setPickerRequest({ opener: event.currentTarget, target: 'global', mode: 'priority', channel })}
                            onClear={() => onApplyGlobalAudio?.({ field: 'playbackPriority', channel, reset: true })}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              };
              return (
                <BookQaBilingualColumns
                  ariaLabel="Global Listening defaults"
                  enContent={renderGlobalListenChannel('text')}
                  idContent={renderGlobalListenChannel('meaning')}
                />
              );
            })()}

            <div>
              <button
                type="button"
                aria-expanded={globalAdvancedOpen}
                data-book-qa-global-advanced-toggle="true"
                onClick={() => setGlobalAdvancedOpen(prev => !prev)}
                className={`inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                {globalAdvancedOpen ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>Advanced · Exact Recorded Pin &amp; Playback Priority</span>
              </button>
            </div>
          </div>

          {/* RECORDING SUB-CARD (Green — ALWAYS below Listening) */}
          <div
            data-book-qa-global-recording="true"
            className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/25 dark:bg-emerald-950/15 p-3.5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <h4 className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Recording · Edge Generation Defaults
                </h4>
              </div>
              <div className="flex items-center gap-1.5">
                {typeof onOpenGenerate === 'function' && workspace && !activeAudioPackage && (
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-ws-generate-default="true"
                    onClick={() => onOpenGenerate({
                      origin: 'workspace',
                      packageContext: null,
                      initialMode: 'current',
                      initialScopeMode: 'workspace'
                    })}
                    className={`rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[10px] font-bold inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    <span>Generate Audio…</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={controlsDisabled || !globalDirty.recording}
                  onClick={() => {
                    for (const field of ['edgeVoice', 'render']) {
                      if (isBookGlobalAudioDirty({ playback: playbackPreferences, generation: generationPreferences }, { field })) {
                        onApplyGlobalAudio?.({ field, reset: true });
                      }
                    }
                  }}
                  className={`rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Reset Recording
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Choose which Edge neural voices synthesize new recordings. Changing a recording target never alters an explicit recorded playback pin.
            </p>

            {(() => {
              const renderGlobalEdgeChannel = channel => {
                const isMeaning = channel === 'meaning';
                const currentVoiceId = isMeaning
                  ? (generationPreferences?.edgeMeaningVoiceId || '')
                  : (generationPreferences?.edgeTextVoiceId || '');
                const unavailable = Boolean(currentVoiceId && isEdgeVoiceUnavailable(currentVoiceId));
                return (
                  <label className="block space-y-1 rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-2.5">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {formatBookChannelFullLabel(channel)} Edge Voice
                    </span>
                    <select
                      aria-label={`Global ${formatBookChannelLabel(channel)} Edge Generation Voice`}
                      disabled={controlsDisabled}
                      value={currentVoiceId}
                      onChange={event => onApplyGlobalAudio?.({ field: 'edgeVoice', channel, value: event.target.value })}
                      className={SELECT_CLASS}
                    >
                      <EdgeVoiceOptgroups voices={edgeVoices} language={isMeaning ? 'id' : 'en'} selectedVoiceId={currentVoiceId} />
                    </select>
                    {unavailable && (
                      <p className="text-[10px] text-amber-700 dark:text-amber-300">
                        Voice flagged unavailable on recent backend test.
                      </p>
                    )}
                  </label>
                );
              };
              return (
                <BookQaBilingualColumns
                  ariaLabel="Global Recording Edge defaults"
                  enContent={renderGlobalEdgeChannel('text')}
                  idContent={renderGlobalEdgeChannel('meaning')}
                />
              );
            })()}

            {/* Collapsible Render Rate & Pitch */}
            <div className="rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 p-3 space-y-2.5">
              <button
                type="button"
                aria-expanded={renderAdvancedOpen}
                data-book-qa-render-params-toggle="true"
                onClick={() => setRenderAdvancedOpen(prev => !prev)}
                className={`w-full flex items-center justify-between gap-2 text-left text-xs font-bold text-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Render Rate &amp; Pitch</span>
                  <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                    {formatSignedPercent(generationPreferences?.edgeRate ?? 0)} / {formatSignedHz(generationPreferences?.edgePitch ?? 0)}
                  </span>
                </span>
                {renderAdvancedOpen ? <ChevronDown className="w-4 h-4 text-slate-400" aria-hidden="true" /> : <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />}
              </button>

              {renderAdvancedOpen && (
                <div data-book-qa-render-params-body="true" className="space-y-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Listening Speed changes playback speed live without re-recording. Render Rate and Pitch synthesize a separate recording variant on disk.
                  </p>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Render Rate</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {formatSignedPercent(renderRatePreview ?? (generationPreferences?.edgeRate ?? 0))}
                      </span>
                    </div>
                    <CommitOnReleaseRange
                      min={-50}
                      max={50}
                      step={10}
                      value={generationPreferences?.edgeRate ?? 0}
                      disabled={controlsDisabled}
                      aria-label="Global Edge Render Rate"
                      onPreview={setRenderRatePreview}
                      onCommit={nextRate => onApplyGlobalAudio?.({
                        field: 'render',
                        value: { rate: nextRate, pitch: generationPreferences?.edgePitch ?? 0 }
                      })}
                      className="w-full accent-emerald-600 cursor-pointer h-2"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">Render Pitch</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {formatSignedHz(renderPitchPreview ?? (generationPreferences?.edgePitch ?? 0))}
                      </span>
                    </div>
                    <CommitOnReleaseRange
                      min={-20}
                      max={20}
                      step={5}
                      value={generationPreferences?.edgePitch ?? 0}
                      disabled={controlsDisabled}
                      aria-label="Global Edge Render Pitch"
                      onPreview={setRenderPitchPreview}
                      onCommit={nextPitch => onApplyGlobalAudio?.({
                        field: 'render',
                        value: { rate: generationPreferences?.edgeRate ?? 0, pitch: nextPitch }
                      })}
                      className="w-full accent-emerald-600 cursor-pointer h-2"
                    />
                  </label>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={controlsDisabled || !globalDirty.render}
                      onClick={() => onApplyGlobalAudio?.({ field: 'render', reset: true })}
                      className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      Reset Render Parameters
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          BAND 2: WORKSPACE NARRATOR (Paragraph & Mixed Workspaces)
         ================================================================ */}
      {!workspace ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          Select or create a Workspace to configure Workspace Narrator and Speaker audio settings.
        </div>
      ) : (
        <>
          {canHaveNarrator && narratorState && (
            <section
              data-book-qa-narrator-section="true"
              aria-label="Workspace Narrator Audio"
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 shadow-xs overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-700/80">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      2. Workspace Narrator
                    </h3>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      narratorState.dirty
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                      {narratorState.dirty ? 'Custom overrides saved' : 'Inheriting Global defaults'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Applies to all Paragraph Cards in <span className="font-semibold text-slate-700 dark:text-slate-200">{workspace.title}</span> unless overridden on a Card or Sentence.
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={controlsDisabled || !narratorState.dirty}
                    data-book-qa-reset-narrator="true"
                    onClick={() => { void handleNarratorReset(null); }}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 inline-flex items-center gap-1 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset Narrator</span>
                  </button>
                  <button
                    type="button"
                    aria-expanded={narratorOpen}
                    data-book-qa-narrator-edit-toggle="true"
                    onClick={() => setNarratorOpen(prev => !prev)}
                    className={`min-h-8 rounded-lg border px-3 text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                      narratorOpen
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/80'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{narratorOpen ? 'Hide Editor' : 'Edit Narrator'}</span>
                  </button>
                </div>
              </div>

              {/* Compact Summary Rows */}
              <div className="px-4 py-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {BOOK_BODY_CHANNELS.map(channel => {
                  const ch = narratorState[channel];
                  const eff = ch?.effective;
                  return (
                    <div
                      key={channel}
                      data-book-qa-narrator-summary={channel}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/40 px-3 py-2 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {formatBookChannelLabel(channel)} · {formatEdgeVoiceFriendlyName(eff?.generationTarget?.voiceId, edgeVoices)}
                        </span>
                        <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                          {formatBookSpeed(eff?.listeningSpeed?.rate)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        TTS: {eff?.browserVoice?.voiceName || 'Browser default'} ·{' '}
                        {ch?.explicit?.localProfile
                          ? `Pin: ${formatRecordedProfileSummary(ch.explicit.localProfile, edgeVoices)}`
                          : ch?.explicit?.playbackPriority?.length
                            ? `Priority: ${ch.explicit.playbackPriority.length} profiles`
                            : 'Recording: Follows target'}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Inline Narrator Detail Editor */}
              {narratorOpen && (
                <BookQaBilingualColumns
                  ariaLabel="Workspace Narrator channels"
                  className="px-4 pb-4 border-t border-slate-100 dark:border-slate-800 pt-3"
                >
                  {BOOK_BODY_CHANNELS.map(channel => (
                    <ScopedChannelEditor
                      key={channel}
                      channel={channel}
                      scopeTitle="Workspace Narrator"
                      state={narratorState[channel]}
                      globalRates={globalRates}
                      englishBrowserVoices={englishBrowserVoices}
                      indonesianBrowserVoices={indonesianBrowserVoices}
                      edgeVoices={edgeVoices}
                      disabled={controlsDisabled}
                      inputDisabled={inputsUnavailable}
                      onSaveField={handleNarratorSave}
                      onResetChannel={ch => { void handleNarratorReset(ch); }}
                      onOpenPicker={(mode, ch, opener) => setPickerRequest({ opener, target: 'narrator', mode, channel: ch })}
                    />
                  ))}
                </BookQaBilingualColumns>
              )}
            </section>
          )}

          {/* ================================================================
              BAND 3: WORKSPACE SPEAKERS (Conversation & Mixed Workspaces)
             ================================================================ */}
          {canHaveSpeakers && (
            <section
              data-book-qa-speakers-section="true"
              aria-label="Workspace Speakers Audio"
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 shadow-xs overflow-hidden"
            >
              <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-slate-700/80">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                      <span>{canHaveNarrator ? '3.' : '2.'} Workspace Speakers</span>
                    </h3>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      {speakers.length} {speakers.length === 1 ? 'Speaker' : 'Speakers'}
                    </span>
                    {activeSyncTags.length > 0 && (
                      <span
                        data-book-qa-sync-active-badge="true"
                        className="rounded-full bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200"
                      >
                        Sync ON: {activeSyncTags.join(', ')}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Each registered Speaker keeps independent Listening and Recording assignments across Conversation Cards.
                  </p>
                </div>
              </header>

              <div className="p-4 space-y-2.5">
                {speakers.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    No Speakers are registered in this Workspace yet. Register Speakers in Book Data to assign individual voices.
                  </p>
                ) : (
                  speakers.map((speaker, index) => {
                    const spState = speakerStates[speaker.id];
                    const isExpanded = expandedSpeakerId === speaker.id;
                    const enEff = spState?.text?.effective;
                    const idEff = spState?.meaning?.effective;
                    const isMasterSpeaker = index === 0;
                    return (
                      <div
                        key={speaker.id}
                        data-book-qa-speaker-row={speaker.id}
                        className={`rounded-xl border transition-colors ${
                          isExpanded
                            ? 'border-indigo-400 dark:border-indigo-600 bg-white dark:bg-slate-900/70 shadow-xs'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/35'
                        }`}
                      >
                        {/* Compact Speaker Summary Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            data-book-qa-speaker-toggle={speaker.id}
                            onClick={() => setExpandedSpeakerId(prev => (prev === speaker.id ? null : speaker.id))}
                            className={`flex-1 min-w-0 text-left flex items-start gap-2.5 rounded-lg ${SHARED_CONTROL_TOKENS.focusRing}`}
                          >
                            <span className="mt-0.5 text-slate-400 shrink-0">
                              {isExpanded ? <ChevronDown className="w-4 h-4 text-indigo-600 dark:text-indigo-300" aria-hidden="true" /> : <ChevronRight className="w-4 h-4" aria-hidden="true" />}
                            </span>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-900 dark:text-white">{speaker.label}</span>
                                {isMasterSpeaker && (
                                  <span className="rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.25 text-[9px] font-bold text-slate-600 dark:text-slate-300">
                                    Speaker 1
                                  </span>
                                )}
                                <span className={`rounded-full px-1.5 py-0.25 text-[9px] font-bold ${
                                  spState?.dirty
                                    ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                }`}>
                                  {spState?.dirty ? 'Custom' : 'Inherited'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                EN: {formatEdgeVoiceFriendlyName(enEff?.generationTarget?.voiceId, edgeVoices)} · {formatBookSpeed(enEff?.listeningSpeed?.rate)}
                                {'  |  '}
                                ID: {formatEdgeVoiceFriendlyName(idEff?.generationTarget?.voiceId, edgeVoices)} · {formatBookSpeed(idEff?.listeningSpeed?.rate)}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={controlsDisabled || !spState?.dirty}
                              data-book-qa-speaker-reset={speaker.id}
                              onClick={() => { void handleSpeakerReset(speaker.id, null); }}
                              className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 inline-flex items-center gap-1 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                            >
                              <RotateCcw className="w-3 h-3" aria-hidden="true" />
                              <span>Reset</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedSpeakerId(prev => (prev === speaker.id ? null : speaker.id))}
                              className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-bold ${SHARED_CONTROL_TOKENS.focusRing} ${
                                isExpanded
                                  ? 'border-indigo-600 bg-indigo-600 text-white'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300'
                              }`}
                            >
                              {isExpanded ? 'Close' : 'Edit'}
                            </button>
                          </div>
                        </div>

                        {/* Expanded Speaker Editor */}
                        {isExpanded && (
                          <BookQaBilingualColumns
                            data-book-qa-speaker-editor={speaker.id}
                            ariaLabel={`${speaker.label} channels`}
                            className="border-t border-slate-200/80 dark:border-slate-700 p-3"
                          >
                            {BOOK_BODY_CHANNELS.map(channel => (
                              <ScopedChannelEditor
                                key={channel}
                                channel={channel}
                                scopeTitle={speaker.label}
                                state={spState?.[channel]}
                                globalRates={globalRates}
                                englishBrowserVoices={englishBrowserVoices}
                                indonesianBrowserVoices={indonesianBrowserVoices}
                                edgeVoices={edgeVoices}
                                syncNoticeVoice={!isMasterSpeaker && Boolean(syncProfile.voice?.[channel])}
                                syncNoticeRate={!isMasterSpeaker && Boolean(syncProfile.rate?.[channel])}
                                disabled={controlsDisabled}
                                inputDisabled={inputsUnavailable}
                                onSaveField={(ch, values) => handleSpeakerSave(speaker.id, ch, values)}
                                onResetChannel={ch => { void handleSpeakerReset(speaker.id, ch); }}
                                onOpenPicker={(mode, ch, opener) => setPickerRequest({ opener, target: 'speaker', mode, channel: ch, speakerId: speaker.id })}
                              />
                            ))}
                          </BookQaBilingualColumns>
                        )}
                      </div>
                    );
                  })
                )}

                {/* Advanced · Speaker Synchronization Disclosure (D09) */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    aria-expanded={syncOpen}
                    data-book-qa-speaker-sync-toggle="true"
                    onClick={() => setSyncOpen(prev => !prev)}
                    className={`w-full min-h-10 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors hover:border-indigo-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <span className="inline-flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                      <span>Advanced · Speaker Synchronization</span>
                      {activeSyncTags.length > 0 ? (
                        <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/70 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
                          Active: {activeSyncTags.join(' · ')}
                        </span>
                      ) : (
                        <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Off</span>
                      )}
                    </span>
                    {syncOpen ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" /> : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />}
                  </button>

                  {syncOpen && (
                    <div
                      data-book-qa-speaker-sync-panel="true"
                      className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3.5 space-y-3"
                    >
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        <strong>Voice Sync</strong> lets Speaker 1 lead Browser TTS voice and legacy voice-only pins across Speakers. Explicit Edge recording voices, exact recorded profile pins, and recorded playback priorities remain independent per Speaker.{' '}
                        <strong>Speed Sync</strong> lets Speaker 1’s effective Listening Speed lead all Speakers. Turning Sync off restores each Speaker’s saved assignments.
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { kind: 'voice', channel: 'text', label: 'EN Voice Sync', desc: 'Speaker 1 leads EN Browser voice' },
                          { kind: 'rate', channel: 'text', label: 'EN Speed Sync', desc: 'Speaker 1 leads EN Listening Speed' },
                          { kind: 'voice', channel: 'meaning', label: 'ID Voice Sync', desc: 'Speaker 1 leads ID Browser voice' },
                          { kind: 'rate', channel: 'meaning', label: 'ID Speed Sync', desc: 'Speaker 1 leads ID Listening Speed' }
                        ].map(item => {
                          const checked = Boolean(syncProfile[item.kind]?.[item.channel]);
                          return (
                            <label
                              key={`${item.kind}-${item.channel}`}
                              className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                                checked
                                  ? 'border-indigo-400 dark:border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/35'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={controlsDisabled}
                                data-book-qa-sync-flag={`${item.kind}-${item.channel}`}
                                onChange={event => { void handleSpeakerSyncToggle(item.kind, item.channel, event.target.checked); }}
                                className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
                              />
                              <span className="min-w-0">
                                <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">{item.label}</span>
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={controlsDisabled || !syncDirty}
                          data-book-qa-reset-speaker-sync="true"
                          onClick={handleResetSpeakerSync}
                          className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Reset Speaker Sync</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </>
      )}
        </>
      )}
      {isPackageAuthority && standardDraftDirty && (
        <div role={suspendedTransition ? 'alertdialog' : 'status'} aria-label="Unsaved Standard Card draft"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100">
          <p>{suspendedTransition
            ? `Discard the Standard Card draft before ${suspendedTransition.label}?`
            : 'An unsaved Card draft is available when you return to Standard Mode.'}</p>
          <button type="button" className="mt-1 mr-3 font-bold underline" onClick={() => {
            standardCardsRef.current?.discardDraft();
            setSuspendedTransition(null);
            suspendedTransition?.onProceed?.();
          }}>{suspendedTransition ? 'Discard & Continue' : 'Discard Standard draft'}</button>
          {suspendedTransition && <button type="button" className="font-semibold underline"
            onClick={() => setSuspendedTransition(null)}>Stay</button>}
        </div>
      )}
      {/* Retain an unsaved Standard Card draft if the active Package changes in another tab. */}
      {(!isPackageAuthority || standardDraftDirty) && (
          <section
            ref={standardCardsBoxRef}
            hidden={isPackageAuthority}
            data-book-qa-inline-standard-cards={isPackageAuthority ? undefined : 'true'}
            aria-label="Card and Sentence Audio Overrides"
            className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 shadow-xs overflow-hidden"
          >
            <button
              type="button"
              aria-expanded={standardCardsOpen}
              data-book-qa-inline-standard-cards-toggle="true"
              onClick={() => {
                if (!standardCardsOpen) setStandardCardsOpen(true);
                else if (standardCardsRef.current?.isDirty()) {
                  standardCardsRef.current.requestTransition('closing Card & Sentence Overrides', () => setStandardCardsOpen(false));
                } else setStandardCardsOpen(false);
              }}
              className={`w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  Card &amp; Sentence Overrides
                </span>
                <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  Standard Mode
                </span>
              </span>
              {standardCardsOpen
                ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />}
            </button>

            {standardCardsOpen && (
              <div className="border-t border-slate-100 dark:border-slate-700/80 p-4">
                <BookQaCardsAudioSection
                  ref={standardCardsRef}
                  connection={connection}
                  workspace={workspace}
                  sessionState={sessionState}
                  playbackPreferences={playbackPreferences}
                  optionsFor={optionsFor}
                  englishBrowserVoices={englishBrowserVoices}
                  indonesianBrowserVoices={indonesianBrowserVoices}
                  edgeVoices={edgeVoices}
                  onBookQaRefresh={onBookQaRefresh}
                  bookQaRefreshing={bookQaRefreshing}
                  onDirtyStateChange={setStandardDraftDirty}
                  initialCardTarget={standardCardTarget}
                  packageAuthority={null}
                />
              </div>
            )}
          </section>
      )}
    </div>
  );
}
