import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  CheckCircle2, RefreshCcw, Sparkles, Package, Music2, Loader2, Eye, Volume2
} from 'lucide-react';
import { BOOK_BODY_CHANNELS } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import BookQaPackagesPanel from './BookQaPackagesPanel.jsx';
import {
  buildBookCatalogRequestKey,
  extractSerializableAudioChannelOptions,
  formatBookChannelLabel,
  formatBookQaError,
  formatRecordedProfileSummary as formatProfileSummary,
  summarizeActiveWorkspaceSplitCoverage,
  summarizeBookCatalogPolicy
} from './bookQaAudioUiUtils.js';

const NOOP_SUBSCRIBE = () => () => {};
const ZERO_SNAPSHOT = () => 0;

const SELECT_CLASS = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`;

const formatRuntimeStatus = runtime => {
  if (!runtime) return { badge: 'Not checked', tone: 'neutral', detail: '' };
  switch (runtime.status) {
    case 'eligible': {
      const effectiveRate = Number(runtime.rate ?? runtime.playbackRate ?? 1);
      const segCount = runtime.segmentCount ?? runtime.inputs?.length ?? 0;
      return {
        badge: 'Eligible for composition',
        tone: 'emerald',
        detail: `Runtime playback can compose ${segCount} verified Split recording${segCount === 1 ? '' : 's'} on demand at uniform ${effectiveRate.toFixed(2).replace(/\.?0+$/, '')}× speed without modifying saved audio.`
      };
    }
    case 'missing-unit-input':
      return { badge: 'Missing Split inputs', tone: 'amber', detail: 'One or more Sentences in this Unit do not have verified Split recordings yet.' };
    case 'unavailable-unit-input':
      return { badge: 'Unavailable Split bytes', tone: 'red', detail: 'Committed Split recordings exist in metadata but audio bytes need repair or regeneration.' };
    case 'unequal-speed':
    case 'mixed-unit-rate':
      return { badge: 'Mixed effective speeds', tone: 'amber', detail: 'Sentences in this Unit resolve to different playback speeds, so playback uses Split sentences.' };
    case 'no-content':
      return { badge: 'No audible content', tone: 'neutral', detail: 'This channel has no spoken text in this Unit.' };
    case 'source-disabled':
    case 'tts-only':
      return { badge: 'Browser TTS Only', tone: 'neutral', detail: 'Local recorded playback is disabled while Source is set to Browser TTS Only.' };
    case 'resource-limit':
    case 'unsupported-unit-composition':
      return { badge: 'Limit exceeded', tone: 'amber', detail: 'This Unit exceeds runtime composition safety limits; playback uses Split sentences.' };
    default:
      return { badge: String(runtime.status || 'Unavailable').replaceAll('-', ' '), tone: 'amber', detail: runtime.reason || '' };
  }
};

const formatListeningZipStatus = listeningZip => {
  if (!listeningZip) return { badge: 'Not checked', tone: 'neutral', detail: '' };
  switch (listeningZip.status) {
    case 'eligible':
      return { badge: 'Eligible for Listening ZIP (1×)', tone: 'emerald', detail: 'All required Split inputs are verified at 1.0× speed for Listening ZIP Unit WAV export.' };
    case 'unsupported-unit-rate':
      return { badge: 'Requires 1× for Listening ZIP', tone: 'amber', detail: 'Listening ZIP Unit WAV export requires 1.0× playback speed (unlike runtime playback which supports uniform non-1× speeds).' };
    case 'missing-unit-input':
      return { badge: 'Missing Split inputs', tone: 'amber', detail: 'Generate missing Split recordings first before exporting Unit WAVs.' };
    case 'unavailable-unit-input':
      return { badge: 'Unavailable Split bytes', tone: 'red', detail: 'Repair or regenerate unavailable Split recordings before exporting.' };
    case 'no-content':
      return { badge: 'No audible content', tone: 'neutral', detail: 'No spoken content on this channel for this Unit.' };
    default:
      return { badge: String(listeningZip.status || 'Unavailable').replaceAll('-', ' '), tone: 'amber', detail: '' };
  }
};

const badgeToneClass = tone => {
  if (tone === 'emerald') return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800';
  if (tone === 'red') return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800';
  if (tone === 'amber') return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800';
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
};

export default function BookQaAudioLibrarySection({
  ref,
  connection,
  workspace,
  sessionState,
  packagePlaybackState = null,
  activeAudioPackage = null,
  managedPackageId = null,
  onSelectManagedPackageId = null,
  playbackPreferences,
  optionsFor,
  getPackageAuditionOptions,
  packageDraftRequest,
  onConsumePackageDraftRequest,
  edgeVoices = [],
  bookBodyCoverage,
  onOpenGenerate = null,
  onPackagesDirtyChange = null,
  onBookQaRefresh,
  bookQaRefreshing = false
}) {
  // Default subview: Packages; Secondary subview: Recordings (§02, C2-01)
  const [subview, setSubview] = useState('packages');
  const packagesPanelRef = useRef(null);

  const subscribeSession = useCallback(
    listener => (connection?.session?.subscribe ? connection.session.subscribe(listener) : NOOP_SUBSCRIBE()),
    [connection]
  );
  const getSessionRevision = useCallback(
    () => (connection?.session?.getState ? connection.session.getState().revision : 0),
    [connection]
  );
  const sessionRevision = useSyncExternalStore(subscribeSession, getSessionRevision, ZERO_SNAPSHOT);

  const subscribeCoverage = useCallback(
    listener => (connection?.audio?.subscribeCoverage ? connection.audio.subscribeCoverage(listener) : NOOP_SUBSCRIBE()),
    [connection]
  );
  const getCoverageRevision = useCallback(
    () => (connection?.audio?.getCoverageRevision ? connection.audio.getCoverageRevision() : 0),
    [connection]
  );
  const coverageRevision = useSyncExternalStore(subscribeCoverage, getCoverageRevision, ZERO_SNAPSHOT);

  const audioSourceMode = playbackPreferences?.audioSourceMode || 'local-first';

  const authoredCards = useMemo(() => {
    const blocks = Array.isArray(workspace?.blocks) ? workspace.blocks : [];
    return blocks
      .filter(block => ['paragraph', 'conversation'].includes(block?.blockType))
      .map((block, index) => ({
        block,
        index,
        title: block?.metadata?.bookHeadingV1?.en || block?.title || `Card ${index + 1}`,
        units: Array.isArray(block.units) ? block.units : [],
        segments: Array.isArray(block.segments) ? block.segments : []
      }));
  }, [workspace]);

  const cardById = useMemo(() => new Map(authoredCards.map(item => [item.block.id, item])), [authoredCards]);
  const splitSummary = useMemo(
    () => summarizeActiveWorkspaceSplitCoverage(workspace, bookBodyCoverage),
    [workspace, bookBodyCoverage]
  );

  // Recordings Subview: Scoped Verified Catalog Inspection
  const [catalogScopeMode, setCatalogScopeMode] = useState('workspace');
  const [catalogCardId, setCatalogCardId] = useState('');
  const [catalogReloadNonce, setCatalogReloadNonce] = useState(0);
  const [catalogState, setCatalogState] = useState({ key: null, loading: false, error: null, result: null });

  const effectiveCatalogCard = useMemo(() => (
    (catalogCardId && cardById.has(catalogCardId)) ? cardById.get(catalogCardId) : (authoredCards[0] || null)
  ), [catalogCardId, cardById, authoredCards]);

  const serializableOptionsByChannel = useMemo(
    () => Object.fromEntries(BOOK_BODY_CHANNELS.map(channel => [
      channel, extractSerializableAudioChannelOptions(optionsFor?.(channel))
    ])),
    [optionsFor]
  );

  const catalogScope = useMemo(() => {
    if (!workspace) return null;
    if (catalogScopeMode === 'card' && effectiveCatalogCard) {
      return {
        workspaceId: workspace.id,
        workspaceUid: workspace.uid,
        cardId: effectiveCatalogCard.block.id,
        cardUid: effectiveCatalogCard.block.uid,
        channels: BOOK_BODY_CHANNELS
      };
    }
    return { workspaceId: workspace.id, workspaceUid: workspace.uid, channels: BOOK_BODY_CHANNELS };
  }, [workspace, catalogScopeMode, effectiveCatalogCard]);

  const catalogRequestKey = useMemo(() => {
    if (subview !== 'recordings' || !connection?.audio?.verifyProfileCatalog || !catalogScope) return null;
    return buildBookCatalogRequestKey({
      connection,
      scope: catalogScope,
      channels: BOOK_BODY_CHANNELS,
      optionsByChannel: serializableOptionsByChannel,
      revision: sessionRevision,
      coverageRevision,
      reloadNonce: catalogReloadNonce
    });
  }, [subview, connection, catalogScope, serializableOptionsByChannel, sessionRevision, coverageRevision, catalogReloadNonce]);

  const catalogLatestRef = useRef({ key: null, connection: null, scope: null, optionsByChannel: null, revision: 0, coverageRevision: 0 });
  useLayoutEffect(() => {
    catalogLatestRef.current = {
      key: catalogRequestKey,
      connection,
      scope: catalogScope,
      optionsByChannel: serializableOptionsByChannel,
      revision: sessionRevision,
      coverageRevision
    };
  }, [catalogRequestKey, connection, catalogScope, serializableOptionsByChannel, sessionRevision, coverageRevision]);

  const catalogReqSeqRef = useRef(0);
  const catalogAbortRef = useRef(null);
  const catalogPromiseRef = useRef(null);
  const catalogResolvedKeyRef = useRef(null);
  const catalogTransitionRef = useRef(null);
  const [catalogPaused, setCatalogPaused] = useState(false);

  const settleCatalogRead = useCallback(async () => {
    if (catalogAbortRef.current) {
      catalogAbortRef.current.abort();
      setCatalogState(prev => (prev.loading ? { ...prev, loading: false } : prev));
    }
    const inflight = catalogPromiseRef.current;
    if (inflight) {
      try { await inflight; } catch { /* ignore */ }
    }
    if (packagesPanelRef.current?.settleCoverageRead) {
      await packagesPanelRef.current.settleCoverageRead();
    }
  }, []);

  useImperativeHandle(ref, () => ({
    isDirty: () => Boolean(packagesPanelRef.current?.isDirty?.()),
    requestTransition(reason, proceed) {
      if (packagesPanelRef.current?.isDirty?.()) {
        packagesPanelRef.current.requestTransition(reason, proceed);
        return;
      }
      proceed?.();
    },
    settleReads: settleCatalogRead,
    triggerReload() {
      setCatalogReloadNonce(n => n + 1);
      packagesPanelRef.current?.triggerReload?.();
    },
    async settleForTransition(complete) {
      const transition = {};
      catalogTransitionRef.current = transition;
      setCatalogPaused(true);
      await settleCatalogRead();
      if (catalogTransitionRef.current !== transition || complete()) return;
      catalogTransitionRef.current = null;
      setCatalogPaused(false);
    }
  }), [settleCatalogRead]);

  useEffect(() => {
    if (!catalogRequestKey || catalogPaused || catalogTransitionRef.current
      || catalogResolvedKeyRef.current === catalogRequestKey) return undefined;
    const latest = catalogLatestRef.current;
    if (!latest.connection?.audio?.verifyProfileCatalog || !latest.scope) return undefined;
    const reqId = ++catalogReqSeqRef.current;
    const controller = new AbortController();
    catalogAbortRef.current = controller;

    const isStillCurrent = () => (
      !controller.signal.aborted
      && !catalogTransitionRef.current
      && catalogReqSeqRef.current === reqId
      && catalogLatestRef.current.key === catalogRequestKey
      && latest.connection.session?.getState?.().revision === latest.revision
      && (latest.connection.audio?.getCoverageRevision?.() ?? 0) === latest.coverageRevision
    );

    setCatalogState({ key: catalogRequestKey, loading: true, error: null, result: null });
    const previousRequest = catalogPromiseRef.current;
    const reqPromise = Promise.resolve(previousRequest).then(() => {
      if (!isStillCurrent()) return null;
      return latest.connection.audio.verifyProfileCatalog({
        scope: latest.scope,
        optionsByChannel: latest.optionsByChannel,
        expectedRevision: latest.revision,
        signal: controller.signal,
        isCurrent: isStillCurrent
      });
    }).then(result => {
      if (!isStillCurrent()) return;
      if (result?.revision !== latest.revision || result?.coverageRevision !== latest.coverageRevision) return;
      catalogResolvedKeyRef.current = catalogRequestKey;
      setCatalogState({ key: catalogRequestKey, loading: false, error: null, result });
    }).catch(error => {
      if (!isStillCurrent() || error?.code === 'AUDIO_CANCELLED') return;
      setCatalogState({ key: catalogRequestKey, loading: false, error: formatBookQaError(error), result: null });
    }).finally(() => {
      if (catalogPromiseRef.current === reqPromise) catalogPromiseRef.current = null;
      if (catalogAbortRef.current === controller) catalogAbortRef.current = null;
    });
    catalogPromiseRef.current = reqPromise;

    return () => { controller.abort(); };
  }, [catalogRequestKey, catalogPaused]);

  const visibleCatalog = catalogState.key === catalogRequestKey ? catalogState.result : null;
  const catalogLoading = Boolean(catalogRequestKey && catalogState.loading);
  const catalogError = catalogState.key === catalogRequestKey ? catalogState.error : null;

  const catalogPolicyByChannel = useMemo(() => ({
    text: visibleCatalog ? summarizeBookCatalogPolicy(visibleCatalog, 'text', audioSourceMode) : null,
    meaning: visibleCatalog ? summarizeBookCatalogPolicy(visibleCatalog, 'meaning', audioSourceMode) : null
  }), [visibleCatalog, audioSourceMode]);

  // Core2 Transient Full Section / Turn Eligibility Inspector (verifyFullUnitEligibility ONLY)
  const [eligCardId, setEligCardId] = useState('');
  const [eligUnitId, setEligUnitId] = useState('');
  const [eligState, setEligState] = useState({ key: null, loading: false, error: null, result: null });
  const eligAbortRef = useRef(null);

  const effectiveEligCard = useMemo(() => (
    (eligCardId && cardById.has(eligCardId)) ? cardById.get(eligCardId) : (authoredCards[0] || null)
  ), [eligCardId, cardById, authoredCards]);

  const effectiveEligUnit = useMemo(() => {
    if (!effectiveEligCard) return null;
    if (eligUnitId && effectiveEligCard.units.some(u => u.id === eligUnitId)) {
      return effectiveEligCard.units.find(u => u.id === eligUnitId) || null;
    }
    return effectiveEligCard.units[0] || null;
  }, [effectiveEligCard, eligUnitId]);

  const eligTarget = useMemo(() => {
    if (!workspace || !effectiveEligCard || !effectiveEligUnit) return null;
    return {
      workspaceId: workspace.id,
      workspaceUid: workspace.uid,
      cardId: effectiveEligCard.block.id,
      cardUid: effectiveEligCard.block.uid,
      unitId: effectiveEligUnit.id,
      unitUid: effectiveEligUnit.uid
    };
  }, [workspace, effectiveEligCard, effectiveEligUnit]);

  const unitPackageContext = useMemo(() => {
    const playback = packagePlaybackState?.value;
    if (!activeAudioPackage || playback?.packageId !== activeAudioPackage.packageId || activeAudioPackage.workspaceUid !== workspace?.uid) return null;
    const { source, policy, policies, rates } = playback;
    return { workspaceUid: workspace.uid, packageId: activeAudioPackage.packageId, revision: activeAudioPackage.revision,
      playback: { source, policy, policies, rates } };
  }, [activeAudioPackage, workspace?.uid, packagePlaybackState?.value]);
  const eligKey = subview === 'recordings' ? buildBookCatalogRequestKey({
    connection,
    scope: eligTarget,
    channels: BOOK_BODY_CHANNELS,
    optionsByChannel: serializableOptionsByChannel,
    unitPackageContext,
    revision: sessionRevision,
    coverageRevision
  }) : null;

  const eligSelection = useMemo(() => ({ key: eligKey }), [eligKey]);
  useLayoutEffect(() => () => { eligAbortRef.current?.abort(); }, [eligSelection]);

  const handleCheckUnitEligibility = async () => {
    if (!connection?.audio?.verifyFullUnitEligibility || !eligTarget || !eligKey) return;
    eligAbortRef.current?.abort();
    const controller = new AbortController();
    eligAbortRef.current = controller;
    const playbackStamp = connection.packages?.getPlayback(eligTarget.workspaceUid);
    const isCurrent = () => !controller.signal.aborted
      && eligAbortRef.current === controller
      && connection.packages?.getPlayback(eligTarget.workspaceUid) === playbackStamp
      && getSessionRevision() === sessionRevision && getCoverageRevision() === coverageRevision;
    setEligState({ key: eligSelection, loading: true, error: null, result: null });
    try {
      const result = await connection.audio.verifyFullUnitEligibility({
        target: eligTarget,
        channels: BOOK_BODY_CHANNELS,
        optionsByChannel: unitPackageContext ? Object.fromEntries(BOOK_BODY_CHANNELS.map(channel => [channel, {
          ...serializableOptionsByChannel[channel], packageContext: unitPackageContext
        }])) : serializableOptionsByChannel,
        expectedRevision: sessionRevision,
        signal: controller.signal,
        isCurrent
      });
      if (!isCurrent()) return;
      const stampedResult = result.revision === sessionRevision && result.coverageRevision === coverageRevision ? result : null;
      setEligState({ key: eligSelection, loading: false, error: null, result: stampedResult });
    } catch (error) {
      if (!isCurrent()) return;
      setEligState({
        key: eligSelection, loading: false,
        error: error?.code === 'AUDIO_CANCELLED' ? null : formatBookQaError(error), result: null
      });
    } finally {
      if (eligAbortRef.current === controller) eligAbortRef.current = null;
    }
  };

  const handleSwitchSubview = next => {
    if (next === subview) return;
    if (subview === 'packages' && packagesPanelRef.current?.isDirty?.()) {
      packagesPanelRef.current.requestTransition(`switching to ${next === 'recordings' ? 'Recordings' : 'Packages'}`, () => {
        setSubview(next);
      });
      return;
    }
    setSubview(next);
  };

  if (!workspace) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Select an active Workspace to manage Audio Packages, inspect Recordings, or generate audio.
      </div>
    );
  }

  const visibleEligibility = eligState.key === eligSelection ? eligState : null;
  const visibleEligResult = visibleEligibility?.result;

  return (
    <div data-book-qa-audio-library="true" data-book-qa-library-subview={subview} className="space-y-4">
      {/* Subview Segmented Bar: Packages (default) | Recordings (secondary) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Packages and Library subviews"
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/90 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subview === 'packages'}
            data-book-qa-lib-subview-btn="packages"
            onClick={() => handleSwitchSubview('packages')}
            className={`min-h-8 rounded-lg px-3 text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
              subview === 'packages'
                ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Packages</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subview === 'recordings'}
            data-book-qa-lib-subview-btn="recordings"
            onClick={() => handleSwitchSubview('recordings')}
            className={`min-h-8 rounded-lg px-3 text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
              subview === 'recordings'
                ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Music2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Recordings</span>
          </button>
        </div>

        {subview === 'recordings' && typeof onOpenGenerate === 'function' && (
          <button
            type="button"
            data-book-qa-recordings-generate-btn="true"
            onClick={() => onOpenGenerate({
              origin: 'recordings',
              packageContext: null,
              initialMode: 'custom',
              initialScopeMode: 'workspace'
            })}
            className={`min-h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Generate Audio (Explicit Settings)…</span>
          </button>
        )}
      </div>

      {/* DEFAULT SUBVIEW: PACKAGES */}
      {subview === 'packages' && (
        <BookQaPackagesPanel
          ref={packagesPanelRef}
          connection={connection}
          workspace={workspace}
          sessionState={sessionState}
          packagePlaybackState={packagePlaybackState}
          activeAudioPackage={activeAudioPackage}
          managedPackageId={managedPackageId}
          onSelectManagedPackageId={onSelectManagedPackageId}
          optionsFor={optionsFor}
          getPackageAuditionOptions={getPackageAuditionOptions}
          packageDraftRequest={packageDraftRequest}
          onConsumePackageDraftRequest={onConsumePackageDraftRequest}
          edgeVoices={edgeVoices}
          onOpenGenerate={onOpenGenerate}
          onDirtyStateChange={onPackagesDirtyChange}
          onBookQaRefresh={onBookQaRefresh}
          bookQaRefreshing={bookQaRefreshing}
        />
      )}

      {/* SECONDARY SUBVIEW: RECORDINGS (Verified Inventory, Core2 Eligibility & Free Generation) */}
      {subview === 'recordings' && (
        <div className="space-y-4" data-book-qa-recordings-subview="true">
          {/* 1. Active Workspace Split Summary */}
          <section
            aria-label="Active Workspace Split coverage summary"
            data-book-qa-library-split-summary="true"
            className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Verified Recordings Inventory · {workspace.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inspect stored audio profiles, Core2 transient Full Unit eligibility, or launch free generation with explicit recording targets.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{splitSummary.ready}/{splitSummary.total} Split ready</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Split Ready</p>
                <p className="mt-0.5 text-lg font-black text-emerald-900 dark:text-emerald-100" data-book-qa-lib-stat="split-ready">{splitSummary.ready}</p>
                <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80">of {splitSummary.total} non-blank</p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Split Missing</p>
                <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white" data-book-qa-lib-stat="split-missing">{splitSummary.missing}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">no recording reference</p>
                {splitSummary.otherProfile > 0 && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400" data-book-qa-lib-stat="split-other-profile">
                    {splitSummary.otherProfile} more have another profile. Check Verified Stored Profiles for playable recordings.
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Needs Attention</p>
                <p className="mt-0.5 text-lg font-black text-amber-900 dark:text-amber-100" data-book-qa-lib-stat="split-attention">{splitSummary.attention}</p>
                <p className="text-[10px] text-amber-700/80 dark:text-amber-300/80">stale / corrupt / repair</p>
              </div>
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Active Authority</p>
                <p className="mt-0.5 text-xs font-black text-indigo-900 dark:text-indigo-100 truncate">
                  {activeAudioPackage ? activeAudioPackage.name : 'No Package (A4)'}
                </p>
                <p className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80">
                  {splitSummary.verifying > 0 ? `${splitSummary.verifying} verifying…` : 'Blank optional excluded'}
                  {splitSummary.unverified > 0 && ` · ${splitSummary.unverified} unconfigured or unverified`}
                </p>
              </div>
            </div>
          </section>

          {/* 2. Verified Stored Recordings Catalog */}
          <section
            aria-label="Verified stored recordings and playback policy"
            data-book-qa-library-catalog="true"
            className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Verified Stored Profiles &amp; Policy
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Stored verified audio profiles across EN and ID in this scope.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  aria-label="Catalog inspection scope"
                  value={catalogScopeMode}
                  onChange={e => setCatalogScopeMode(e.target.value)}
                  className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold"
                >
                  <option value="workspace">Active Workspace</option>
                  {authoredCards.length > 0 && <option value="card">Single Card</option>}
                </select>
                {catalogScopeMode === 'card' && effectiveCatalogCard && (
                  <select
                    aria-label="Catalog inspection card"
                    value={effectiveCatalogCard.block.id}
                    onChange={e => setCatalogCardId(e.target.value)}
                    className="min-h-8 max-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold"
                  >
                    {authoredCards.map((c, idx) => (
                      <option key={c.block.id} value={c.block.id}>{idx + 1}. {c.title}</option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  disabled={catalogLoading || catalogPaused}
                  onClick={() => setCatalogReloadNonce(n => n + 1)}
                  className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <RefreshCcw className={`w-3.5 h-3.5 ${catalogLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Verify</span>
                </button>
              </div>
            </div>

            {catalogError && (
              <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-2.5 text-xs text-red-700 dark:text-red-200">
                {catalogError.code ? `${catalogError.code}: ` : ''}{catalogError.message}
              </div>
            )}

            {catalogLoading ? (
              <div className="flex items-center gap-2 py-4 text-xs text-slate-500 dark:text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-500" aria-hidden="true" />
                <span>Verifying stored recordings…</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {BOOK_BODY_CHANNELS.map(ch => {
                  const policy = catalogPolicyByChannel[ch];
                  const chSlots = (visibleCatalog?.slots || []).filter(slot => slot.channel === ch);
                  const splitExpected = chSlots.filter(slot => slot.representation === 'split').length;
                  const fullExpected = chSlots.filter(slot => String(slot.representation || '').startsWith('full')).length;
                  const channelProfiles = (visibleCatalog?.profiles || [])
                    .map(entry => {
                      const splitReady = (entry.readySlots || []).filter(slot => slot.channel === ch && slot.representation === 'split').length;
                      const fullReady = (entry.readySlots || []).filter(slot => slot.channel === ch && String(slot.representation || '').startsWith('full')).length;
                      return { ...entry, splitReady, fullReady, totalReady: splitReady + fullReady };
                    })
                    .filter(entry => entry.totalReady > 0)
                    .sort((a, b) => b.totalReady - a.totalReady);

                  return (
                    <div
                      key={ch}
                      data-book-qa-library-channel={ch}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-1.5">
                        <span className="text-xs font-black text-slate-900 dark:text-white">
                          {formatBookChannelLabel(ch)} · {ch === 'text' ? 'English' : 'Indonesian'}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {channelProfiles.length} stored {channelProfiles.length === 1 ? 'profile' : 'profiles'}
                        </span>
                      </div>

                      {policy && policy.slotCount > 0 ? (
                        <div className="space-y-1.5 text-[11px]">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-slate-500 dark:text-slate-400 shrink-0">Preferred exact playback:</span>
                            <span className="font-semibold text-right text-slate-800 dark:text-slate-100">
                              {policy.preferred.state === 'disabled-tts-only'
                                ? 'Disabled (Browser TTS Only)'
                                : policy.preferred.state === 'uniform' && policy.preferred.groups[0]
                                  ? `${formatProfileSummary(policy.preferred.groups[0].profile, edgeVoices)} (${policy.preferred.groups[0].readyCount}/${policy.preferred.groups[0].count} ready)`
                                  : policy.preferred.state === 'mixed'
                                    ? `Mixed (${policy.preferred.groups.length} profiles across ${policy.slotCount} slots)`
                                    : 'No exact local voice active'}
                            </span>
                          </div>
                          {channelProfiles.length > 0 ? (
                            <ul className="pt-1.5 space-y-1 border-t border-slate-200/70 dark:border-slate-800">
                              {channelProfiles.map(entry => (
                                <li
                                  key={entry.key}
                                  data-book-qa-library-stored-profile={entry.key}
                                  className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 px-2.5 py-1.5"
                                >
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {formatProfileSummary(entry.profile, edgeVoices)}
                                  </span>
                                  <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                    Split: {entry.splitReady}/{splitExpected} Sentences ready
                                    {fullExpected > 0 ? ` · Full Cards: ${entry.fullReady}/${fullExpected} ready` : ''}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="pt-1 text-[11px] text-slate-500 dark:text-slate-400 italic">
                              No verified stored recordings on {formatBookChannelLabel(ch)} in this scope yet.
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">No audible content on {formatBookChannelLabel(ch)}.</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Transient Core2 Full Section / Turn Eligibility Inspector */}
          <section
            aria-label="Full Section and Turn eligibility"
            data-book-qa-unit-eligibility="true"
            className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3"
          >
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-indigo-500" aria-hidden="true" />
                <span>Full Section / Turn Eligibility (Transient Core2 Composition)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Checks read-only ephemeral composition eligibility without adding to exact Full Card recording coverage.
              </p>
            </div>

            {authoredCards.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">Add a Paragraph or Conversation Card to inspect Unit eligibility.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Card</span>
                    <select
                      aria-label="Eligibility Card"
                      value={effectiveEligCard?.block.id || ''}
                      onChange={e => { setEligCardId(e.target.value); setEligUnitId(''); }}
                      className={SELECT_CLASS}
                    >
                      {authoredCards.map((c, idx) => (
                        <option key={c.block.id} value={c.block.id}>{idx + 1}. {c.title} ({c.block.blockType})</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {effectiveEligCard?.block.blockType === 'conversation' ? 'Turn' : 'Section'}
                    </span>
                    <select
                      aria-label="Eligibility Unit"
                      value={effectiveEligUnit?.id || ''}
                      onChange={e => setEligUnitId(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      {(effectiveEligCard?.units || []).map((unit, idx) => (
                        <option key={unit.id} value={unit.id}>
                          {effectiveEligCard.block.blockType === 'conversation' ? `Turn ${idx + 1}` : `Section ${idx + 1}`}
                          {unit.title ? ` · ${unit.title}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    disabled={visibleEligibility?.loading || !effectiveEligUnit}
                    data-book-qa-check-unit-eligibility="true"
                    onClick={handleCheckUnitEligibility}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    {visibleEligibility?.loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                    <span>Check Unit Eligibility</span>
                  </button>
                </div>

                {visibleEligibility?.error && (
                  <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-2.5 text-xs text-red-700 dark:text-red-200">
                    {visibleEligibility.error.message}
                  </div>
                )}

                {visibleEligResult && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-book-qa-unit-eligibility-results="true">
                    {visibleEligResult.rows.map(row => {
                      const runtimeInfo = formatRuntimeStatus(row.runtime);
                      const zipInfo = formatListeningZipStatus(row.listeningZip);
                      return (
                        <div
                          key={row.channel}
                          data-book-qa-unit-eligibility-channel={row.channel}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2"
                        >
                          <p className="text-xs font-black text-slate-900 dark:text-white">
                            {formatBookChannelLabel(row.channel)} · {row.channel === 'text' ? 'English' : 'Indonesian'}
                          </p>
                          <div className="space-y-1" data-book-qa-unit-runtime-status={row.runtime?.status || 'unknown'}>
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Runtime Full Unit:</span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeToneClass(runtimeInfo.tone)}`}>{runtimeInfo.badge}</span>
                            </div>
                            {runtimeInfo.detail && <p className="text-[11px] text-slate-500 dark:text-slate-400">{runtimeInfo.detail}</p>}
                          </div>
                          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1" data-book-qa-unit-zip-status={row.listeningZip?.status || 'unknown'}>
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                {unitPackageContext ? 'Active package · Unit WAV check' : 'Listening ZIP Unit WAV'}
                              </span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeToneClass(zipInfo.tone)}`}>{zipInfo.badge}</span>
                            </div>
                            {zipInfo.detail && <p className="text-[11px] text-slate-500 dark:text-slate-400">{zipInfo.detail}</p>}
                            {unitPackageContext && <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Export &amp; Backup assembles 1× Unit WAVs from this active Audio Package when selected (or from Standard Workspace defaults).
                            </p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
