import { useNavigationLayer } from '../../../services/navigation/appNavigation.js';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Check, ChevronDown, ChevronRight, Loader2, RefreshCcw, ShieldCheck, AlertTriangle, X, Layers
} from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { getBookRecordedProfileKey } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import { TEXT_STRUCTURED_AUDIO_SOURCE_MODES } from '../../../domain/text/textStructuredPlaybackPreferenceDomain.js';
import {
  buildBookCatalogRequestKey,
  extractSerializableAudioChannelOptions,
  formatBookChannelLabel,
  formatBookQaError,
  formatBookSourceLabel,
  formatEdgeVoiceFriendlyName,
  formatOriginLabel,
  formatRecordedProfileSummary,
  formatRecordedProfileTechnicalTuple,
  formatSignedHz,
  formatSignedPercent,
  summarizeBookCatalogPolicy
} from './bookQaAudioUiUtils.js';

const subscribeNoop = () => () => {};
const getZero = () => 0;
const getNull = () => null;

export default function BookQaExactProfilePicker({
  open,
  mode = 'pin',
  scopeLabel,
  channel = 'text',
  connection,
  workspace,
  catalogScope,
  optionsFor,
  edgeVoices = [],
  currentGenerationTarget = null,
  currentPin = null,
  currentPriority = [],
  packageContext = null,
  representationFilter = null,
  maxAlternatives = 8,
  onSelectProfile,
  onClearPin = null,
  onRefreshLibrary = null,
  onClose,
  opener
}) {
  const [requestState, setRequestState] = useState({ key: null, status: 'idle', catalog: null, error: null });
  const [expandedTechKeys, setExpandedTechKeys] = useState({});
  const [reloadNonce, setReloadNonce] = useState(0);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const backdropPressRef = useRef(false);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return undefined;
    dialog.showModal();
    closeButtonRef.current?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, opener]);
  const activeRequestRef = useRef(0);
  const controllerRef = useRef(null);

  const subscribeSession = connection?.session?.subscribe ?? subscribeNoop;
  const getSessionState = connection?.session?.getState ?? getNull;
  const sessionState = useSyncExternalStore(subscribeSession, getSessionState, getNull);

  const subscribeCoverage = connection?.audio?.subscribeCoverage ?? subscribeNoop;
  const getCoverageRevision = connection?.audio?.getCoverageRevision ?? getZero;
  const coverageRevision = useSyncExternalStore(subscribeCoverage, getCoverageRevision, getZero);

  const sessionRevision = sessionState?.revision ?? null;
  const sessionDisposed = Boolean(sessionState?.disposed);
  const scopeReady = Boolean(connection?.audio?.verifyProfileCatalog && catalogScope?.workspaceId && catalogScope?.workspaceUid);

  const liveChannelOptions = useMemo(() => (
    typeof optionsFor === 'function' ? optionsFor(channel) : {}
  ), [optionsFor, channel]);

  const activeSourceMode = liveChannelOptions?.audioSourceMode || TEXT_STRUCTURED_AUDIO_SOURCE_MODES.LOCAL_FIRST;

  const isPackageMode = mode === 'package-primary' || mode === 'package-alternative';
  const plainPackageContext = useMemo(() => (
    packageContext?.workspaceUid && packageContext?.packageId && packageContext?.revision
      ? {
        workspaceUid: packageContext.workspaceUid,
        packageId: packageContext.packageId,
        revision: packageContext.revision
      }
      : null
  ), [packageContext?.workspaceUid, packageContext?.packageId, packageContext?.revision]);

  const requestKey = useMemo(() => {
    if (!open || !scopeReady || sessionDisposed) return null;
    return buildBookCatalogRequestKey({
      connection,
      scope: catalogScope,
      channels: [channel],
      optionsByChannel: { [channel]: liveChannelOptions },
      unitPackageContext: plainPackageContext,
      revision: sessionRevision,
      coverageRevision,
      reloadNonce
    });
  }, [open, scopeReady, sessionDisposed, connection, catalogScope, channel, liveChannelOptions, plainPackageContext, sessionRevision, coverageRevision, reloadNonce]);

  const latestRef = useRef({ requestKey: null, catalogScope: null, channel: 'text', liveChannelOptions: {}, plainPackageContext: null });
  useLayoutEffect(() => {
    latestRef.current = { requestKey, catalogScope, channel, liveChannelOptions, plainPackageContext };
  }, [requestKey, catalogScope, channel, liveChannelOptions, plainPackageContext]);

  const cancelInFlight = useCallback(() => {
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!requestKey) {
      cancelInFlight();
      return undefined;
    }

    cancelInFlight();
    const controller = new AbortController();
    controllerRef.current = controller;
    const requestId = ++activeRequestRef.current;
    const capturedKey = requestKey;
    const expectedRevision = connection.session.getState().revision;
    const expectedCoverageRevision = connection.audio.getCoverageRevision();
    const { catalogScope: capturedScope, channel: capturedChannel, liveChannelOptions: capturedOptions, plainPackageContext: capturedPkgCtx } = latestRef.current;

    const isCurrent = () => (
      !controller.signal.aborted
      && requestId === activeRequestRef.current
      && latestRef.current.requestKey === capturedKey
      && !connection.session.getState()?.disposed
      && connection.session.getState()?.revision === expectedRevision
      && connection.audio.getCoverageRevision() === expectedCoverageRevision
    );

    const serializedChannelOptions = extractSerializableAudioChannelOptions(capturedOptions);
    if (capturedPkgCtx) serializedChannelOptions.packageContext = capturedPkgCtx;

    // Let the first mount's cleanup settle before taking the audio lock.
    void Promise.resolve().then(() => isCurrent() ? connection.audio.verifyProfileCatalog({
      expectedRevision,
      isCurrent,
      signal: controller.signal,
      scope: capturedScope,
      optionsByChannel: { [capturedChannel]: serializedChannelOptions }
    }) : null).then(result => {
      if (!result || !isCurrent()) return;
      if (result?.revision !== expectedRevision || result?.coverageRevision !== expectedCoverageRevision) return;
      controllerRef.current = null;
      setRequestState({ key: capturedKey, status: 'ready', catalog: result, error: null });
    }).catch(err => {
      if (!isCurrent()) return;
      controllerRef.current = null;
      const formatted = formatBookQaError(err);
      setRequestState({
        key: capturedKey,
        status: err?.code === 'AUDIO_CANCELLED' ? 'cancelled' : 'error',
        catalog: null,
        error: formatted
      });
    });

    return () => {
      if (controllerRef.current === controller) {
        controller.abort();
        controllerRef.current = null;
      }
    };
  }, [requestKey, connection, cancelInFlight]);

  const status = !open
    ? 'idle'
    : !scopeReady
      ? 'unavailable'
      : sessionDisposed
        ? 'error'
        : requestState.key === requestKey
          ? requestState.status
          : 'loading';
  const catalog = status === 'ready' ? requestState.catalog : null;
  const error = !open
    ? null
    : !scopeReady
      ? { code: 'OUT_OF_SCOPE', reloadRequired: false, message: 'Select an active Workspace to inspect verified stored recordings.' }
      : sessionDisposed
        ? formatBookQaError({ code: 'SESSION_CLOSED', message: 'Session is closed.' })
        : requestState.key === requestKey
          ? requestState.error
          : null;

  const currentPinKey = useMemo(() => (currentPin ? getBookRecordedProfileKey(currentPin) : null), [currentPin]);
  const priorityKeys = useMemo(() => new Set((currentPriority || []).map(p => getBookRecordedProfileKey(p)).filter(Boolean)), [currentPriority]);

  const policy = useMemo(
    () => (catalog ? summarizeBookCatalogPolicy(catalog, channel, activeSourceMode) : null),
    [catalog, channel, activeSourceMode]
  );

  const slotTotals = useMemo(() => {
    const slots = (catalog?.slots || []).filter(slot => slot.channel === channel);
    const splitSlots = slots.filter(slot => slot.representation === 'split');
    const fullSlots = slots.filter(slot => String(slot.representation || '').startsWith('full'));
    const headingSlots = slots.filter(slot => ['main-title', 'paragraph-heading', 'scene-heading'].includes(slot.representation));
    const issueCounts = {};
    for (const slot of slots) {
      const preferredStatus = slot.preferred?.status;
      if (preferredStatus && preferredStatus !== 'ready') {
        issueCounts[preferredStatus] = (issueCounts[preferredStatus] || 0) + 1;
      }
      for (const storedItem of slot.stored || []) {
        if (storedItem?.status && storedItem.status !== 'ready' && storedItem.status !== preferredStatus) {
          issueCounts[storedItem.status] = (issueCounts[storedItem.status] || 0) + 1;
        }
      }
    }
    return {
      splitTotal: splitSlots.length,
      fullTotal: fullSlots.length,
      headingTotal: headingSlots.length,
      issueCounts
    };
  }, [catalog, channel]);

  const channelProfiles = useMemo(() => {
    const profiles = catalog?.profiles || [];
    const list = profiles
      .map(entry => {
        const splitReady = (entry.readySlots || []).filter(slot => slot.channel === channel && slot.representation === 'split').length;
        const fullReady = (entry.readySlots || []).filter(slot => slot.channel === channel && String(slot.representation || '').startsWith('full')).length;
        const headingReady = (entry.readySlots || []).filter(slot => slot.channel === channel && ['main-title', 'paragraph-heading', 'scene-heading'].includes(slot.representation)).length;
        const matchesFilter = !representationFilter
          || (representationFilter === 'split' && splitReady > 0)
          || (representationFilter === 'full' && fullReady > 0)
          || (representationFilter === 'heading' && headingReady > 0);
        return {
          ...entry,
          splitReady,
          fullReady,
          headingReady,
          matchesFilter,
          isCurrentPin: Boolean(currentPinKey && entry.key === currentPinKey),
          inPriority: priorityKeys.has(entry.key)
        };
      })
      .filter(entry => entry.splitReady > 0 || entry.fullReady > 0 || entry.headingReady > 0);
    // Prioritize profiles with verified clips for the requested representation, then highest clip count
    return list.sort((a, b) => {
      if (a.matchesFilter !== b.matchesFilter) return a.matchesFilter ? -1 : 1;
      const aCount = representationFilter === 'heading' ? a.headingReady : representationFilter === 'full' ? a.fullReady : a.splitReady;
      const bCount = representationFilter === 'heading' ? b.headingReady : representationFilter === 'full' ? b.fullReady : b.splitReady;
      return (bCount - aCount) || ((b.splitReady + b.fullReady + b.headingReady) - (a.splitReady + a.fullReady + a.headingReady));
    });
  }, [catalog, channel, currentPinKey, priorityKeys, representationFilter]);

  const dismiss = () => {
    cancelInFlight();
    onClose?.();
  };

  useNavigationLayer(open, dismiss, 'picker', 45);
  if (!open) return null;

  const toggleTech = key => setExpandedTechKeys(prev => ({ ...prev, [key]: !prev[key] }));

  const content = (
    <section
      data-book-qa-profile-picker="true"
      data-book-qa-profile-picker-mode={mode}
      data-book-qa-profile-picker-source={activeSourceMode}
      className="rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 shadow-lg p-3.5 sm:p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
            {mode === 'package-primary'
              ? 'Pick Existing Verified Recording for Package Role'
              : mode === 'package-alternative'
                ? 'Add Alternative Local Recording to Package Role'
                : mode === 'pin'
                  ? 'Choose Exact Recorded Profile Pin'
                  : 'Add Exact Recorded Profile to Priority'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {scopeLabel} · {formatBookChannelLabel(channel)}
            </h4>
            {!isPackageMode && (
              <span
                data-book-qa-picker-source-badge={activeSourceMode}
                className="rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200"
              >
                Source: {formatBookSourceLabel(activeSourceMode)}
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          ref={closeButtonRef}
          onClick={dismiss}
          aria-label="Close Exact Recorded Profile Picker"
          className={`h-9 w-9 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <p className="text-xs text-slate-600 dark:text-slate-300">
        {mode === 'package-primary'
          ? 'Select a verified recording profile stored in this Workspace to assign its exact voice, render rate, and pitch to this package role.'
          : mode === 'package-alternative'
            ? `Choose an existing verified recording to append as a permitted local fallback (${currentPriority.length}/${maxAlternatives} used).`
            : 'Exact Pin selects one specific recording profile. Ordered Priority ranks recordings for playback when the source policy permits alternatives.'}
      </p>

      {isPackageMode ? (
        <div
          data-book-qa-picker-package-context="true"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]"
        >
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20 p-2.5 space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Current Package Primary Profile
            </p>
            <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
              {currentPin ? formatRecordedProfileSummary(currentPin, edgeVoices) : 'Unassigned'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 p-2.5 space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Current Alternative Local Recordings ({currentPriority.length}/{maxAlternatives})
            </p>
            <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
              {currentPriority?.length > 0
                ? currentPriority.map((item, idx) => `${idx + 1}. ${formatRecordedProfileSummary(item, edgeVoices)}`).join(' → ')
                : 'None configured'}
            </p>
          </div>
        </div>
      ) : (<>

      {/* PA-RF01: Saved Preferences at This Scope (distinct from active playback resolution) */}
      <div
        data-book-qa-picker-saved-prefs="true"
        className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]"
      >
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 p-2.5 space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Saved Exact Pin (This Scope)
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
            {currentPin ? formatRecordedProfileSummary(currentPin, edgeVoices) : 'None saved at this scope'}
          </p>
          {policy && !currentPin && policy.effectivePins.groups.length > 0 && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {policy.effectivePins.mixed
                ? `Effective inherited pins vary (${policy.effectivePins.groups.length} profiles across scope)`
                : `Inherited: ${formatRecordedProfileSummary(policy.effectivePins.groups[0].profile, edgeVoices)} (${formatOriginLabel(policy.effectivePins.groups[0].source)})`}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/40 p-2.5 space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Saved Ordered Priority (This Scope)
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
            {currentPriority?.length > 0
              ? currentPriority.map((item, idx) => `${idx + 1}. ${formatRecordedProfileSummary(item, edgeVoices)}`).join(' → ')
              : 'None saved at this scope (inherits parent / default)'}
          </p>
          {policy && currentPriority?.length === 0 && policy.effectivePriorityOrigins.length > 0 && (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Effective origin: {policy.effectivePriorityOrigins.map(formatOriginLabel).join(' · ')}
            </p>
          )}
        </div>
      </div>

      {/* PA-RF01: Authoritative Core1 Effective Playback & Recording Resolution */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <div
          data-book-qa-picker-edge-target="true"
          className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-2.5 space-y-0.5"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Edge Recording Target
          </p>
          {policy ? (
            policy.generation.groups.length === 0 ? (
              <p className="font-semibold text-slate-700 dark:text-slate-200">No audible slots</p>
            ) : policy.generation.mixed ? (
              <div className="space-y-0.5">
                <p className="font-bold text-slate-800 dark:text-slate-100">
                  Mixed across {policy.slotCount} slots
                </p>
                {policy.generation.groups.slice(0, 3).map((group, idx) => (
                  <p key={idx} className="text-[10px] text-slate-600 dark:text-slate-300 break-words">
                    {formatRecordedProfileSummary(group.profile, edgeVoices)} ({group.count} slot{group.count === 1 ? '' : 's'})
                  </p>
                ))}
              </div>
            ) : (
              <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
                {formatRecordedProfileSummary(policy.generation.groups[0].profile, edgeVoices)}
              </p>
            )
          ) : (
            <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
              {currentGenerationTarget?.voiceId
                ? `${formatEdgeVoiceFriendlyName(currentGenerationTarget.voiceId, edgeVoices)} · ${
                  (currentGenerationTarget.rate || 0) === 0 && (currentGenerationTarget.pitch || 0) === 0
                    ? 'Default render'
                    : `${formatSignedPercent(currentGenerationTarget.rate)} / ${formatSignedHz(currentGenerationTarget.pitch)}`
                }`
                : 'Verifying…'}
            </p>
          )}
        </div>

        <div
          data-book-qa-picker-preferred="true"
          data-book-qa-picker-preferred-state={policy?.preferred.state || 'pending'}
          className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/50 dark:bg-indigo-950/30 p-2.5 space-y-0.5"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
            Preferred Actual Playback
          </p>
          {!policy ? (
            <p className="text-slate-500 dark:text-slate-400">Verifying active policy…</p>
          ) : policy.preferred.state === 'disabled-tts-only' ? (
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              Disabled (Browser TTS Only — saved pin &amp; priority preserved)
            </p>
          ) : policy.preferred.state === 'none-active' ? (
            <p className="font-semibold text-amber-800 dark:text-amber-200">
              None active under {formatBookSourceLabel(activeSourceMode)} (falls back to Browser TTS)
            </p>
          ) : policy.preferred.state === 'empty' ? (
            <p className="text-slate-500 dark:text-slate-400">No audible slots in scope</p>
          ) : policy.preferred.state === 'uniform' ? (
            <div className="space-y-0.5">
              <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
                {formatRecordedProfileSummary(policy.preferred.groups[0].profile, edgeVoices)}
              </p>
              <p className="text-[10px] text-indigo-700 dark:text-indigo-300">
                {policy.preferred.groups[0].readyCount}/{policy.preferred.groups[0].count} ready
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="font-bold text-indigo-900 dark:text-indigo-100">
                Mixed across {policy.slotCount} slots
              </p>
              {policy.preferred.groups.slice(0, 3).map((group, idx) => (
                <p key={idx} className="text-[10px] text-slate-700 dark:text-slate-200 break-words">
                  {formatRecordedProfileSummary(group.profile, edgeVoices)} ({group.readyCount}/{group.count} ready)
                </p>
              ))}
              {policy.preferred.missingCount > 0 && (
                <p className="text-[10px] text-amber-700 dark:text-amber-300">
                  {policy.preferred.missingCount} slot{policy.preferred.missingCount === 1 ? '' : 's'} with no recorded candidate
                </p>
              )}
            </div>
          )}
        </div>

        <div
          data-book-qa-picker-alternatives="true"
          data-book-qa-picker-alternatives-state={policy?.permittedAlternates.state || 'pending'}
          className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-2.5 space-y-0.5"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Permitted Local Alternatives
          </p>
          {!policy ? (
            <p className="text-slate-500 dark:text-slate-400">Verifying…</p>
          ) : policy.permittedAlternates.state === 'disabled-tts-only' ? (
            <p className="font-semibold text-slate-600 dark:text-slate-300">
              Disabled (Browser TTS Only)
            </p>
          ) : policy.permittedAlternates.state === 'disabled-custom-local' ? (
            <p className="font-semibold text-amber-800 dark:text-amber-200">
              None — Custom Local uses only the applicable pin (saved priority is not used as fallback)
            </p>
          ) : policy.permittedAlternates.state === 'none' ? (
            <p className="font-semibold text-slate-700 dark:text-slate-200">None permitted</p>
          ) : (
            <div className="space-y-0.5">
              {policy.permittedAlternates.state === 'mixed' && (
                <p className="font-bold text-slate-800 dark:text-slate-100">Varies across scope</p>
              )}
              {policy.permittedAlternates.groups.slice(0, 3).map((group, idx) => (
                <p key={idx} className="text-[10px] text-slate-700 dark:text-slate-200 break-words">
                  {formatRecordedProfileSummary(group.profile, edgeVoices)} ({group.readyCount}/{group.count} ready)
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
      </>)}

      {/* Verified Stored Recording Inventory */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Verified Stored Recordings ({workspace?.title || 'Active Workspace'})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {status === 'loading' ? (
              <button
                type="button"
                onClick={() => {
                  cancelInFlight();
                  setRequestState({ key: requestKey, status: 'cancelled', catalog: null,
                    error: { message: 'Verification cancelled. Re-verify to check this scope again.' } });
                }}
                data-book-qa-picker-cancel="true"
                className={`min-h-8 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                Cancel
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setReloadNonce(n => n + 1)}
                data-book-qa-picker-recheck="true"
                className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className="w-3 h-3" aria-hidden="true" />
                <span>Re-verify</span>
              </button>
            )}
          </div>
        </div>

        {status === 'loading' && (
          <div
            role="status"
            data-book-qa-picker-status="loading"
            className="flex items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/25 px-3 py-3 text-xs text-indigo-800 dark:text-indigo-200"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Verifying stored recording bytes for this scope…</span>
          </div>
        )}

        {(status === 'error' || status === 'cancelled' || status === 'unavailable') && error && (
          <div
            role="alert"
            data-book-qa-picker-error={error.code || status}
            className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-bold">{error.code ? `${error.code}` : 'Verification notice'}</p>
                <p className="mt-0.5">{error.message}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setReloadNonce(n => n + 1)}
                className={`min-h-8 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                Try Again
              </button>
              {error.reloadRequired && typeof onRefreshLibrary === 'function' && (
                <button
                  type="button"
                  onClick={() => { void onRefreshLibrary(); }}
                  className={`min-h-8 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-2.5 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Refresh Library
                </button>
              )}
            </div>
          </div>
        )}

        {status === 'ready' && channelProfiles.length === 0 && (
          <div
            data-book-qa-picker-empty="true"
            className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1"
          >
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              No verified {formatBookChannelLabel(channel)} recordings found in this scope yet.
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Generate recordings or import a Portable Audio ZIP in Audio Library / Transfer, then re-verify here to pin or prioritize an exact profile.
            </p>
          </div>
        )}

        {status === 'ready' && channelProfiles.length > 0 && (
          <div data-book-qa-picker-list="true" className="space-y-2">
            {channelProfiles.map(entry => {
              const techOpen = Boolean(expandedTechKeys[entry.key]);
              const altCapReached = mode === 'package-alternative' && currentPriority.length >= maxAlternatives;
              const alreadySelected = mode === 'pin' || mode === 'package-primary'
                ? entry.isCurrentPin
                : mode === 'package-alternative'
                  ? (entry.isCurrentPin || entry.inPriority || altCapReached)
                  : entry.inPriority;
              const actionLabel = mode === 'package-primary'
                ? (entry.isCurrentPin ? 'Selected Primary' : 'Use for Role')
                : mode === 'package-alternative'
                  ? (entry.isCurrentPin ? 'Primary Profile' : entry.inPriority ? 'Added' : altCapReached ? `Limit (${maxAlternatives})` : 'Add Alternative')
                  : mode === 'pin'
                    ? (alreadySelected ? 'Current Pin' : 'Select Pin')
                    : (alreadySelected ? 'Added' : 'Add to Priority');
              return (
                <div
                  key={entry.key}
                  data-book-qa-picker-profile={entry.profile.voiceId}
                  data-book-qa-picker-profile-rate={entry.profile.rate}
                  data-book-qa-picker-profile-pitch={entry.profile.pitch}
                  className={`rounded-xl border p-3 transition-colors ${
                    alreadySelected
                      ? 'border-indigo-400 dark:border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white break-words">
                          {formatRecordedProfileSummary(entry.profile, edgeVoices)}
                        </span>
                        {entry.isCurrentPin && (
                          <span className="rounded-full bg-indigo-600 text-white px-2 py-0.5 text-[10px] font-bold">
                            {isPackageMode ? 'Primary' : 'Pinned'}
                          </span>
                        )}
                        {entry.inPriority && !entry.isCurrentPin && (
                          <span className="rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-0.5 text-[10px] font-bold">
                            {isPackageMode ? 'Alternative' : 'In Priority'}
                          </span>
                        )}
                        {representationFilter && !entry.matchesFilter && (
                          <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 px-2 py-0.5 text-[10px] font-bold">
                            Profile reuse · 0 verified {representationFilter} clips yet
                          </span>
                        )}
                      </div>

                      {/* Exact Split / Full / Heading slot counts — never implying full-Workspace availability from 1 Sentence */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        {slotTotals.splitTotal > 0 && (
                          <span
                            data-book-qa-picker-split-count="true"
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/80 px-2 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300"
                          >
                            <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Split: {entry.splitReady}/{slotTotals.splitTotal} Sentences ready</span>
                          </span>
                        )}
                        {slotTotals.fullTotal > 0 && (
                          <span
                            data-book-qa-picker-full-count="true"
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Full: {entry.fullReady}/{slotTotals.fullTotal} Cards ready
                          </span>
                        )}
                        {slotTotals.headingTotal > 0 && (
                          <span
                            data-book-qa-picker-heading-count="true"
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Headings: {entry.headingReady}/{slotTotals.headingTotal} ready
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={alreadySelected}
                        data-book-qa-picker-select="true"
                        onClick={() => onSelectProfile?.(entry.profile)}
                        className={`min-h-9 rounded-lg px-3 text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing} ${
                          alreadySelected
                            ? 'border border-indigo-300 dark:border-indigo-700 bg-indigo-100/70 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        }`}
                      >
                        {alreadySelected && !altCapReached && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        <span>{actionLabel}</span>
                      </button>
                    </div>
                  </div>

                  {/* Progressive disclosure for full compatibility tuple */}
                  <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-700/60">
                    <button
                      type="button"
                      aria-expanded={techOpen}
                      onClick={() => toggleTech(entry.key)}
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      {techOpen ? <ChevronDown className="w-3 h-3" aria-hidden="true" /> : <ChevronRight className="w-3 h-3" aria-hidden="true" />}
                      <span>Technical details</span>
                    </button>
                    {techOpen && (
                      <p className="mt-1 rounded-lg bg-slate-50 dark:bg-slate-900/70 px-2 py-1.5 font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all">
                        {formatRecordedProfileTechnicalTuple(entry.profile)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Non-ready slot summary if any missing/stale/metadata-only/corrupt/incompatible slots exist */}
        {status === 'ready' && Object.keys(slotTotals.issueCounts).length > 0 && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Scope slot status notes:{' '}
            {Object.entries(slotTotals.issueCounts)
              .map(([stateKey, count]) => `${stateKey}: ${count}`)
              .join(' · ')}
          </p>
        )}
      </div>

      {mode === 'pin' && currentPin && typeof onClearPin === 'function' && (
        <div className="flex justify-end border-t border-slate-100 dark:border-slate-800 pt-2.5">
          <button
            type="button"
            onClick={() => {
              onClearPin();
              onClose?.();
            }}
            className={`min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            Clear Exact Pin
          </button>
        </div>
      )}
    </section>
  );

  return (
    <dialog
      ref={dialogRef}
      closedby="closerequest"
      aria-label={`Exact Recorded Profile Picker for ${scopeLabel}`}
      className="prolingo-modal-dialog m-auto w-[calc(100%-1rem)] max-w-3xl max-h-[calc(100dvh-1rem)] rounded-2xl bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100 overflow-y-auto overscroll-contain p-0"
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
      onCancel={event => {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
      onPointerDown={event => {
        backdropPressRef.current = event.target === event.currentTarget;
      }}
      onClick={event => {
        if (backdropPressRef.current && event.target === event.currentTarget) dismiss();
        backdropPressRef.current = false;
      }}
    >
      {content}
    </dialog>
  );
}
