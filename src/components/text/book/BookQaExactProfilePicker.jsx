import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, ChevronDown, ChevronRight, Loader2, RefreshCcw, ShieldCheck, AlertTriangle, X, Layers
} from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { getBookRecordedProfileKey } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import {
  formatBookChannelLabel,
  formatBookQaError,
  formatEdgeVoiceFriendlyName,
  formatRecordedProfileSummary,
  formatRecordedProfileTechnicalTuple,
  formatSignedHz,
  formatSignedPercent
} from './bookQaAudioUiUtils.js';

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
  onSelectProfile,
  onClearPin = null,
  onRefreshLibrary = null,
  onClose
}) {
  const [requestState, setRequestState] = useState({ key: null, status: 'idle', catalog: null, error: null });
  const [expandedTechKeys, setExpandedTechKeys] = useState({});
  const [reloadNonce, setReloadNonce] = useState(0);
  const activeRequestRef = useRef(0);
  const controllerRef = useRef(null);

  const sessionState = connection?.session?.getState?.() || null;
  const sessionRevision = sessionState?.revision ?? null;
  const sessionDisposed = Boolean(sessionState?.disposed);
  const scopeReady = Boolean(connection?.audio?.verifyProfileCatalog && catalogScope?.workspaceId && catalogScope?.workspaceUid);

  const requestKey = open && scopeReady && !sessionDisposed
    ? `${catalogScope.workspaceUid}:${catalogScope.kind || ''}:${catalogScope.speakerId || ''}:${channel}:${sessionRevision}:${reloadNonce}`
    : null;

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
    const expectedRevision = connection.session.getState().revision;
    const coverageRevision = connection.audio.getCoverageRevision();
    const isCurrent = () => (
      !controller.signal.aborted
      && requestId === activeRequestRef.current
      && !connection.session.getState()?.disposed
      && connection.session.getState()?.revision === expectedRevision
      && connection.audio.getCoverageRevision() === coverageRevision
    );

    const optionsByChannel = { [channel]: optionsFor ? optionsFor(channel) : {} };

    void connection.audio.verifyProfileCatalog({
      expectedRevision,
      isCurrent,
      signal: controller.signal,
      scope: catalogScope,
      optionsByChannel
    }).then(result => {
      if (!isCurrent()) return;
      controllerRef.current = null;
      setRequestState({ key: requestKey, status: 'ready', catalog: result, error: null });
    }).catch(err => {
      if (requestId !== activeRequestRef.current) return;
      controllerRef.current = null;
      const formatted = formatBookQaError(err);
      setRequestState({
        key: requestKey,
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
  }, [requestKey, connection, catalogScope, channel, optionsFor, cancelInFlight]);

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

  const slotTotals = useMemo(() => {
    const slots = (catalog?.slots || []).filter(slot => slot.channel === channel);
    const splitSlots = slots.filter(slot => slot.representation === 'split');
    const fullSlots = slots.filter(slot => String(slot.representation || '').startsWith('full'));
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
      issueCounts
    };
  }, [catalog, channel]);

  const channelProfiles = useMemo(() => {
    const profiles = catalog?.profiles || [];
    return profiles
      .map(entry => {
        const splitReady = (entry.readySlots || []).filter(slot => slot.channel === channel && slot.representation === 'split').length;
        const fullReady = (entry.readySlots || []).filter(slot => slot.channel === channel && String(slot.representation || '').startsWith('full')).length;
        return {
          ...entry,
          splitReady,
          fullReady,
          isCurrentPin: Boolean(currentPinKey && entry.key === currentPinKey),
          inPriority: priorityKeys.has(entry.key)
        };
      })
      .filter(entry => entry.splitReady > 0 || entry.fullReady > 0);
  }, [catalog, channel, currentPinKey, priorityKeys]);

  if (!open) return null;

  const preferredRecording = currentPin || (currentPriority?.[0] ?? null);
  const permittedAlternatives = currentPin
    ? (currentPriority || []).filter(item => getBookRecordedProfileKey(item) !== currentPinKey)
    : (currentPriority || []).slice(1);

  const toggleTech = key => setExpandedTechKeys(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <section
      data-book-qa-profile-picker="true"
      data-book-qa-profile-picker-mode={mode}
      aria-label={`Exact Recorded Profile Picker for ${scopeLabel}`}
      className="rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 shadow-lg p-3.5 sm:p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
            {mode === 'pin' ? 'Choose Exact Recorded Profile Pin' : 'Add Exact Recorded Profile to Priority'}
          </p>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {scopeLabel} · {formatBookChannelLabel(channel)}
          </h4>
        </div>
        <button
          type="button"
          onClick={() => {
            cancelInFlight();
            onClose?.();
          }}
          aria-label="Close Exact Recorded Profile Picker"
          className={`h-9 w-9 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Distinct 3-zone policy context: Edge Target vs Preferred Recording vs Permitted Alternatives */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-2.5 space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Edge Recording Target
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
            {currentGenerationTarget?.voiceId
              ? `${formatEdgeVoiceFriendlyName(currentGenerationTarget.voiceId, edgeVoices)} · ${
                (currentGenerationTarget.rate || 0) === 0 && (currentGenerationTarget.pitch || 0) === 0
                  ? 'Default render'
                  : `${formatSignedPercent(currentGenerationTarget.rate)} / ${formatSignedHz(currentGenerationTarget.pitch)}`
              }`
              : 'Default'}
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/80 bg-indigo-50/50 dark:bg-indigo-950/30 p-2.5 space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
            Preferred Exact Recording
          </p>
          <p className="font-semibold text-slate-800 dark:text-slate-100 break-words">
            {preferredRecording ? formatRecordedProfileSummary(preferredRecording, edgeVoices) : 'Follows recording target'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-2.5 space-y-0.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Permitted Local Alternatives
          </p>
          <p className="font-semibold text-slate-700 dark:text-slate-200 break-words">
            {permittedAlternatives.length > 0
              ? `${permittedAlternatives.length} ordered fallback${permittedAlternatives.length === 1 ? '' : 's'}`
              : 'None configured'}
          </p>
        </div>
      </div>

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
                onClick={cancelInFlight}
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
              const alreadySelected = mode === 'pin' ? entry.isCurrentPin : entry.inPriority;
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
                            Pinned
                          </span>
                        )}
                        {entry.inPriority && !entry.isCurrentPin && (
                          <span className="rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-0.5 text-[10px] font-bold">
                            In Priority
                          </span>
                        )}
                      </div>

                      {/* Exact Split vs Full slot counts — never implying full-Workspace availability from 1 Sentence */}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <span
                          data-book-qa-picker-split-count="true"
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/80 px-2 py-0.5 font-semibold text-emerald-800 dark:text-emerald-300"
                        >
                          <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Split: {entry.splitReady}/{slotTotals.splitTotal} Sentences ready</span>
                        </span>
                        {slotTotals.fullTotal > 0 && (
                          <span
                            data-book-qa-picker-full-count="true"
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300"
                          >
                            Full: {entry.fullReady}/{slotTotals.fullTotal} Cards ready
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
                        {alreadySelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        <span>
                          {mode === 'pin'
                            ? (alreadySelected ? 'Current Pin' : 'Select Pin')
                            : (alreadySelected ? 'Added' : 'Add to Priority')}
                        </span>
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
}
