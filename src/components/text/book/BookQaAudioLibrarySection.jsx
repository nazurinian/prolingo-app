import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  CheckCircle2, AlertTriangle, RefreshCcw, Sparkles, Play, Wrench,
  Layers, ChevronDown, ChevronRight, XCircle, Loader2, Eye, Volume2
} from 'lucide-react';
import { BOOK_BODY_CHANNELS } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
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

const REPRESENTATION_META = Object.freeze({
  split: { label: 'Split Sentences', short: 'Split' },
  'full-paragraph': { label: 'Full Paragraph Cards', short: 'Full Paragraph' },
  'full-conversation': { label: 'Full Conversation Cards', short: 'Full Conversation' },
  'main-title': { label: 'Main Title', short: 'Main Title' },
  'paragraph-heading': { label: 'Paragraph Headings', short: 'Paragraph Heading' },
  'scene-heading': { label: 'Conversation Headings', short: 'Conversation Heading' }
});

const PHASE_LABELS = Object.freeze({
  confirming: 'Confirming plan against current library…',
  edge: 'Generating Edge recordings…',
  'verify-prerequisites': 'Verifying Split prerequisites…',
  compose: 'Composing Full Conversation recordings…',
  complete: 'Generation complete'
});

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
      return {
        badge: 'Missing Split inputs',
        tone: 'amber',
        detail: 'One or more Sentences in this Unit do not have verified Split recordings yet.'
      };
    case 'unavailable-unit-input':
      return {
        badge: 'Unavailable Split bytes',
        tone: 'red',
        detail: 'Committed Split recordings exist in metadata but audio bytes need repair or regeneration.'
      };
    case 'unequal-speed':
    case 'mixed-unit-rate':
      return {
        badge: 'Mixed effective speeds',
        tone: 'amber',
        detail: 'Sentences in this Unit resolve to different playback speeds, so playback uses Split sentences.'
      };
    case 'no-content':
      return {
        badge: 'No audible content',
        tone: 'neutral',
        detail: 'This channel has no spoken text in this Unit.'
      };
    case 'source-disabled':
    case 'tts-only':
      return {
        badge: 'Browser TTS Only',
        tone: 'neutral',
        detail: 'Local recorded playback is disabled while Source is set to Browser TTS Only.'
      };
    case 'resource-limit':
    case 'unsupported-unit-composition':
      return {
        badge: 'Limit exceeded',
        tone: 'amber',
        detail: 'This Unit exceeds runtime composition safety limits; playback uses Split sentences.'
      };
    default:
      return {
        badge: String(runtime.status || 'Unavailable').replaceAll('-', ' '),
        tone: 'amber',
        detail: runtime.reason || ''
      };
  }
};

const formatListeningZipStatus = listeningZip => {
  if (!listeningZip) return { badge: 'Not checked', tone: 'neutral', detail: '' };
  switch (listeningZip.status) {
    case 'eligible':
      return {
        badge: 'Eligible for Listening ZIP (1×)',
        tone: 'emerald',
        detail: 'All required Split inputs are verified at 1.0× speed for Listening ZIP Unit WAV export.'
      };
    case 'unsupported-unit-rate':
      return {
        badge: 'Requires 1× for Listening ZIP',
        tone: 'amber',
        detail: 'Listening ZIP Unit WAV export requires 1.0× playback speed (unlike runtime playback which supports uniform non-1× speeds).'
      };
    case 'missing-unit-input':
      return {
        badge: 'Missing Split inputs',
        tone: 'amber',
        detail: 'Generate missing Split recordings first before exporting Unit WAVs.'
      };
    case 'unavailable-unit-input':
      return {
        badge: 'Unavailable Split bytes',
        tone: 'red',
        detail: 'Repair or regenerate unavailable Split recordings before exporting.'
      };
    case 'no-content':
      return {
        badge: 'No audible content',
        tone: 'neutral',
        detail: 'No spoken content on this channel for this Unit.'
      };
    default:
      return {
        badge: String(listeningZip.status || 'Unavailable').replaceAll('-', ' '),
        tone: 'amber',
        detail: ''
      };
  }
};

const badgeToneClass = tone => {
  if (tone === 'emerald') return 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800';
  if (tone === 'red') return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800';
  if (tone === 'amber') return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800';
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
};

const formatRowActionLabel = row => {
  if (row.action === 'synthesize') return row.prerequisiteFor?.length ? 'Generate Split prerequisite' : 'Generate via Edge';
  if (row.action === 'bind-existing') return 'Reuse verified audio bytes';
  if (row.action === 'compose') return 'Compose locally from Split';
  if (row.action === 'blocked') {
    if (row.reason === 'generation-profile-mismatch') return 'Blocked · Off-target pin';
    if (row.reason === 'exact-byte-repair') return 'Blocked · Exact-byte repair required';
    if (row.reason === 'blocked-split-prerequisite') return 'Blocked · Split prerequisite blocked';
    if (row.reason === 'unsupported-composition-rate') return 'Blocked · Requires 1× speed';
    if (row.reason === 'BOOK_MAIN_TITLE_REQUIRED') return 'Blocked · Main Title required';
    return `Blocked · ${String(row.reason || 'policy').replaceAll('-', ' ')}`;
  }
  if (row.action === 'none') {
    if (row.status === 'ready') return 'Already verified';
    if (row.status === 'no-content') return 'Blank optional (excluded)';
    if (row.reason) return `Skipped · ${String(row.reason).replaceAll('-', ' ')}`;
    return 'No action needed';
  }
  return String(row.action || row.status || 'Pending').replaceAll('-', ' ');
};

const formatRowStatusLabel = status => {
  const map = {
    ready: 'Ready',
    missing: 'Missing',
    'other-profile': 'Other profile stored',
    'metadata-only': 'Metadata only (bytes missing)',
    corrupt: 'Corrupt bytes',
    stale: 'Stale',
    'no-content': 'Blank optional',
    unsupported: 'Unsupported'
  };
  return map[status] || String(status || '').replaceAll('-', ' ');
};

export default function BookQaAudioLibrarySection({
  ref,
  connection,
  workspace,
  sessionState,
  playbackPreferences,
  optionsFor,
  bookBodyCoverage,
  onBookQaRefresh,
  bookQaRefreshing = false
}) {
  // Reactive session & coverage revisions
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

  // Active Workspace cards & units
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
  const segmentById = useMemo(() => {
    const map = new Map();
    for (const card of authoredCards) {
      for (const seg of card.segments) map.set(seg.id, { seg, card });
    }
    return map;
  }, [authoredCards]);

  // 1. Active Workspace automatic Split summary (exact same source as Sidebar & Studio Header)
  const splitSummary = useMemo(
    () => summarizeActiveWorkspaceSplitCoverage(workspace, bookBodyCoverage),
    [workspace, bookBodyCoverage]
  );

  // 2. Scoped Catalog Inspection state (PA-RF02 fenced)
  const [catalogScopeMode, setCatalogScopeMode] = useState('workspace'); // 'workspace' | 'card'
  const [catalogCardId, setCatalogCardId] = useState('');
  const [catalogReloadNonce, setCatalogReloadNonce] = useState(0);
  const [catalogState, setCatalogState] = useState({ key: null, loading: false, error: null, result: null });

  const effectiveCatalogCard = useMemo(() => {
    if (catalogCardId && cardById.has(catalogCardId)) return cardById.get(catalogCardId);
    return authoredCards[0] || null;
  }, [catalogCardId, cardById, authoredCards]);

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
    return {
      workspaceId: workspace.id,
      workspaceUid: workspace.uid,
      channels: BOOK_BODY_CHANNELS
    };
  }, [workspace, catalogScopeMode, effectiveCatalogCard]);

  const catalogRequestKey = useMemo(() => {
    if (!connection?.audio?.verifyProfileCatalog || !catalogScope) return null;
    return buildBookCatalogRequestKey({
      connection,
      scope: catalogScope,
      channels: BOOK_BODY_CHANNELS,
      optionsByChannel: serializableOptionsByChannel,
      revision: sessionRevision,
      coverageRevision,
      reloadNonce: catalogReloadNonce
    });
  }, [connection, catalogScope, serializableOptionsByChannel, sessionRevision, coverageRevision, catalogReloadNonce]);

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
      try { await inflight; } catch { /* ignore aborted catalog read */ }
    }
  }, []);

  useImperativeHandle(ref, () => ({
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

  const [previewBusy, setPreviewBusy] = useState(false);
  const [executeBusy, setExecuteBusy] = useState(false);
  const [repairBusyRowId, setRepairBusyRowId] = useState(null);
  const audioOpActive = previewBusy || executeBusy || Boolean(repairBusyRowId);

  useEffect(() => {
    if (!catalogRequestKey || audioOpActive || catalogPaused || catalogTransitionRef.current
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
    // A cancelled request can still hold the audio lock. Keep its settlement
    // in the chain so a newer request cannot hide it from a transition.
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
  }, [catalogRequestKey, audioOpActive, catalogPaused]);

  const visibleCatalog = catalogState.key === catalogRequestKey ? catalogState.result : null;
  const catalogLoading = Boolean(catalogRequestKey && !audioOpActive && catalogState.loading);
  const catalogError = catalogState.key === catalogRequestKey ? catalogState.error : null;

  const catalogPolicyByChannel = useMemo(() => ({
    text: visibleCatalog ? summarizeBookCatalogPolicy(visibleCatalog, 'text', audioSourceMode) : null,
    meaning: visibleCatalog ? summarizeBookCatalogPolicy(visibleCatalog, 'meaning', audioSourceMode) : null
  }), [visibleCatalog, audioSourceMode]);

  // 3. Full Section / Turn Eligibility Inspector (Core2 verifyFullUnitEligibility ONLY — never prepareFullUnit!)
  const [eligCardId, setEligCardId] = useState('');
  const [eligUnitId, setEligUnitId] = useState('');
  const [eligState, setEligState] = useState({ key: null, loading: false, error: null, result: null });
  const eligAbortRef = useRef(null);

  const effectiveEligCard = useMemo(() => {
    if (eligCardId && cardById.has(eligCardId)) return cardById.get(eligCardId);
    return authoredCards[0] || null;
  }, [eligCardId, cardById, authoredCards]);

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

  const eligKey = useMemo(() => buildBookCatalogRequestKey({
    connection,
    scope: eligTarget,
    channels: BOOK_BODY_CHANNELS,
    optionsByChannel: serializableOptionsByChannel,
    revision: sessionRevision,
    coverageRevision
  }), [connection, eligTarget, serializableOptionsByChannel, sessionRevision, coverageRevision]);

  const eligSelection = useMemo(() => ({ key: eligKey }), [eligKey]);
  useLayoutEffect(() => () => { eligAbortRef.current?.abort(); }, [eligSelection]);

  const handleCheckUnitEligibility = async () => {
    if (!connection?.audio?.verifyFullUnitEligibility || !eligTarget || !eligKey) return;
    eligAbortRef.current?.abort();
    const controller = new AbortController();
    eligAbortRef.current = controller;
    const isCurrent = () => !controller.signal.aborted
      && getSessionRevision() === sessionRevision && getCoverageRevision() === coverageRevision;
    setEligState({ key: eligSelection, loading: true, error: null, result: null });
    try {
      const result = await connection.audio.verifyFullUnitEligibility({
        target: eligTarget,
        channels: BOOK_BODY_CHANNELS,
        optionsByChannel: serializableOptionsByChannel,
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

  // 4. Scoped Generate Missing Workflow (Core3 previewGenerateMissing + executeGenerateMissing)
  const [genScopeMode, setGenScopeMode] = useState('workspace'); // 'workspace' | 'card' | 'sentence' | 'main-title' | 'card-heading'
  const [genCardId, setGenCardId] = useState('');
  const [genSegmentId, setGenSegmentId] = useState('');
  const [genChannelMode, setGenChannelMode] = useState('both'); // 'both' | 'text' | 'meaning'
  const [genSelectedReps, setGenSelectedReps] = useState([
    'split', 'full-paragraph', 'full-conversation', 'main-title', 'paragraph-heading', 'scene-heading'
  ]);

  const effectiveGenCard = useMemo(() => {
    if (genCardId && cardById.has(genCardId)) return cardById.get(genCardId);
    return authoredCards[0] || null;
  }, [genCardId, cardById, authoredCards]);

  const effectiveGenSegment = useMemo(() => {
    if (!effectiveGenCard) return null;
    if (genSegmentId && effectiveGenCard.segments.some(s => s.id === genSegmentId)) {
      return effectiveGenCard.segments.find(s => s.id === genSegmentId) || null;
    }
    return effectiveGenCard.segments[0] || null;
  }, [effectiveGenCard, genSegmentId]);

  const availableRepresentations = useMemo(() => {
    if (genScopeMode === 'sentence') return ['split'];
    if (genScopeMode === 'main-title') return ['main-title'];
    if (genScopeMode === 'card-heading') {
      if (!effectiveGenCard) return ['paragraph-heading'];
      return [effectiveGenCard.block.blockType === 'conversation' ? 'scene-heading' : 'paragraph-heading'];
    }
    if (genScopeMode === 'card') {
      if (!effectiveGenCard) return ['split'];
      return effectiveGenCard.block.blockType === 'conversation'
        ? ['split', 'full-conversation', 'scene-heading']
        : ['split', 'full-paragraph', 'paragraph-heading'];
    }
    // workspace
    const hasPara = authoredCards.some(c => c.block.blockType === 'paragraph');
    const hasConv = authoredCards.some(c => c.block.blockType === 'conversation');
    const list = ['split'];
    if (hasPara) list.push('full-paragraph');
    if (hasConv) list.push('full-conversation');
    list.push('main-title');
    if (hasPara) list.push('paragraph-heading');
    if (hasConv) list.push('scene-heading');
    return list;
  }, [genScopeMode, effectiveGenCard, authoredCards]);

  const effectiveReps = useMemo(() => {
    if (genScopeMode === 'sentence' || genScopeMode === 'main-title' || genScopeMode === 'card-heading') {
      return availableRepresentations;
    }
    const filtered = genSelectedReps.filter(rep => availableRepresentations.includes(rep));
    return filtered;
  }, [genScopeMode, genSelectedReps, availableRepresentations]);

  const effectiveChannels = useMemo(
    () => (genChannelMode === 'both' ? ['text', 'meaning'] : [genChannelMode]),
    [genChannelMode]
  );

  // Exact immutable preview handle — NEVER cloned or serialized!
  const previewHandleRef = useRef(null);
  const [previewMeta, setPreviewMeta] = useState(null);
  const [genError, setGenError] = useState(null);
  const [genNotice, setGenNotice] = useState('');
  const [genProgress, setGenProgress] = useState(null);
  const [genResult, setGenResult] = useState(null);
  const [repairFeedback, setRepairFeedback] = useState(null);
  const [showAdvancedProofs, setShowAdvancedProofs] = useState(false);
  const genAbortRef = useRef(null);
  const previewAbortRef = useRef(null);
  const mountedRef = useRef(true);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      genAbortRef.current?.abort();
    };
  }, [connection]);

  const currentGenerateScopePayload = useMemo(() => {
    if (!workspace) return null;
    if (genScopeMode === 'workspace' || genScopeMode === 'main-title') {
      return {
        scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
        label: genScopeMode === 'main-title' ? `Main Title · ${workspace.title}` : `Workspace · ${workspace.title}`
      };
    }
    if ((genScopeMode === 'card' || genScopeMode === 'card-heading') && effectiveGenCard) {
      return {
        scope: {
          workspaceId: workspace.id,
          workspaceUid: workspace.uid,
          cardId: effectiveGenCard.block.id,
          cardUid: effectiveGenCard.block.uid
        },
        label: genScopeMode === 'card-heading'
          ? `Card Heading · ${effectiveGenCard.title}`
          : `Card · ${effectiveGenCard.title}`
      };
    }
    if (genScopeMode === 'sentence' && effectiveGenCard && effectiveGenSegment) {
      return {
        scope: {
          workspaceId: workspace.id,
          workspaceUid: workspace.uid,
          cardId: effectiveGenCard.block.id,
          cardUid: effectiveGenCard.block.uid,
          segmentId: effectiveGenSegment.id,
          segmentUid: effectiveGenSegment.uid
        },
        label: `Sentence · ${String(effectiveGenSegment.text || effectiveGenSegment.meaning || effectiveGenSegment.id).slice(0, 48)}`
      };
    }
    return null;
  }, [workspace, genScopeMode, effectiveGenCard, effectiveGenSegment]);

  // Core3 pane authority key: captures connection, active Workspace, narrowed owner,
  // channels, representations, and generation/playback options — intentionally stable
  // across accepted audio-only publications during execution (Core3 fences revisions separately).
  const generationPaneKey = useMemo(() => {
    if (!connection || !currentGenerateScopePayload) return null;
    return `${buildBookCatalogRequestKey({
      connection,
      scope: { ...currentGenerateScopePayload.scope, kind: genScopeMode },
      channels: effectiveChannels,
      optionsByChannel: serializableOptionsByChannel,
      revision: 0,
      coverageRevision: 0,
      reloadNonce: 0
    })}|reps:${effectiveReps.join(',')}`;
  }, [connection, currentGenerateScopePayload, genScopeMode, effectiveChannels, effectiveReps, serializableOptionsByChannel]);

  const generationPaneKeyRef = useRef(generationPaneKey);
  useLayoutEffect(() => {
    generationPaneKeyRef.current = generationPaneKey;
  }, [generationPaneKey]);

  const clearPreviewHandle = useCallback(() => {
    previewHandleRef.current = null;
    setPreviewMeta(null);
  }, []);

  const previewMatchesPane = Boolean(previewMeta && previewMeta.paneKey === generationPaneKey
    && previewMeta.revision === sessionRevision && previewMeta.coverageRevision === coverageRevision);
  const visiblePreview = previewMatchesPane ? previewMeta : null;
  const discardObsoletePreview = useCallback(() => {
    clearPreviewHandle();
    setGenError({ code: 'AUDIO_PLAN_STALE', message: 'The library, scope, or audio settings changed. Preview Generate Missing again.' });
  }, [clearPreviewHandle]);

  useLayoutEffect(() => () => { previewAbortRef.current?.abort(); }, [generationPaneKey, sessionRevision, coverageRevision]);
  useEffect(() => {
    if (previewMeta && !previewMatchesPane && !repairBusyRowId) discardObsoletePreview();
  }, [previewMeta, previewMatchesPane, repairBusyRowId, discardObsoletePreview]);

  const handlePreviewGenerateMissing = async () => {
    if (!connection?.audio?.previewGenerateMissing || !workspace || audioOpActive || previewAbortRef.current || catalogTransitionRef.current) return;
    if (!effectiveReps.length) {
      setGenError({ code: 'INVALID_AUDIO_SCOPE', reloadRequired: false, message: 'Select at least one representation to preview.' });
      return;
    }
    const built = currentGenerateScopePayload;
    const capturedPaneKey = generationPaneKey;
    if (!built || !capturedPaneKey) return;
    const controller = new AbortController();
    previewAbortRef.current = controller;
    const expectedRevision = sessionRevision;
    const expectedCoverageRevision = coverageRevision;
    // Core3 advances its own stamps after accepted commits. Its retained
    // predicate only checks pane authority, including during execution.
    const isPaneCurrent = () => mountedRef.current && generationPaneKeyRef.current === capturedPaneKey;
    const isPreviewCurrent = () => !controller.signal.aborted && isPaneCurrent()
      && getSessionRevision() === expectedRevision && getCoverageRevision() === expectedCoverageRevision;
    setPreviewBusy(true);
    setGenError(null);
    setGenNotice('');
    setGenResult(null);
    setGenProgress(null);
    setRepairFeedback(null);
    previewHandleRef.current = null;
    setPreviewMeta(null);

    try {
      await settleCatalogRead();
      if (catalogTransitionRef.current || !isPreviewCurrent()) return;
      const preview = await connection.audio.previewGenerateMissing({
        scope: built.scope,
        channels: effectiveChannels,
        representations: effectiveReps,
        optionsByChannel: serializableOptionsByChannel,
        expectedRevision,
        expectedCoverageRevision,
        signal: controller.signal,
        isCurrent: isPaneCurrent
      });
      if (!isPreviewCurrent()) return;
      // Preserve exact immutable handle reference verbatim!
      previewHandleRef.current = preview;
      setPreviewMeta({
        summary: preview.summary,
        rows: preview.rows || [],
        revision: preview.revision ?? expectedRevision,
        coverageRevision: preview.coverageRevision ?? expectedCoverageRevision,
        paneKey: capturedPaneKey,
        scopeLabel: built.label
      });
    } catch (error) {
      if (!isPreviewCurrent() || error?.code === 'AUDIO_CANCELLED') return;
      setGenError(formatBookQaError(error));
    } finally {
      if (previewAbortRef.current === controller) {
        previewAbortRef.current = null;
        setPreviewBusy(false);
      }
    }
  };

  const handleExecuteGenerateMissing = async () => {
    const handle = previewHandleRef.current;
    if (!connection?.audio?.executeGenerateMissing || !handle || !previewMeta || audioOpActive || genAbortRef.current
      || catalogTransitionRef.current) return;
    const canConfirm = () => mountedRef.current && previewMeta.paneKey === generationPaneKeyRef.current
      && previewMeta.revision === getSessionRevision() && previewMeta.coverageRevision === getCoverageRevision()
      && previewHandleRef.current === handle;
    if (!canConfirm()) {
      discardObsoletePreview();
      return;
    }
    const controller = new AbortController();
    genAbortRef.current = controller;
    setExecuteBusy(true);
    setGenError(null);
    setGenNotice('');
    setGenResult(null);
    setGenProgress({ phase: 'confirming', committed: 0, alreadyAvailable: 0, completedCompositions: 0, remainingPlanned: previewMeta?.summary?.missingExact ?? 0 });

    try {
      await settleCatalogRead();
      if (controller.signal.aborted || catalogTransitionRef.current) {
        setGenProgress(null);
        return;
      }
      if (!canConfirm()) {
        discardObsoletePreview();
        setGenProgress(null);
        return;
      }
      clearPreviewHandle();
      const result = await connection.audio.executeGenerateMissing(handle, {
        signal: controller.signal,
        onProgress: progress => {
          if (!controller.signal.aborted) setGenProgress({ ...progress });
        }
      });
      setGenResult(result);
      setGenProgress(prev => ({
        ...(prev || {}),
        phase: result.phase || 'complete',
        committed: result.committed ?? prev?.committed ?? 0,
        alreadyAvailable: result.alreadyAvailable ?? prev?.alreadyAvailable ?? 0,
        completedCompositions: result.completedCompositions ?? prev?.completedCompositions ?? 0,
        remainingPlanned: result.remainingPlanned ?? 0
      }));
      if (result.stopped) {
        const formatted = formatBookQaError(result.stopped);
        setGenError({
          ...formatted,
          operationId: result.stopped.operationId || null,
          reloadRequired: Boolean(result.stopped.reloadRequired || formatted.reloadRequired)
        });
      } else {
        setGenNotice(
          `Generation complete: ${result.committed ?? 0} recording${result.committed === 1 ? '' : 's'} committed`
          + `${result.completedCompositions ? `, ${result.completedCompositions} Full composition${result.completedCompositions === 1 ? '' : 's'} created` : ''}`
          + `${result.alreadyAvailable ? `, ${result.alreadyAvailable} already verified` : ''}.`
        );
      }
      setCatalogReloadNonce(n => n + 1);
    } catch (error) {
      const formatted = formatBookQaError(error);
      setGenError({
        ...formatted,
        operationId: error?.operationId || null,
        reloadRequired: Boolean(error?.reloadRequired || formatted.reloadRequired)
      });
    } finally {
      if (genAbortRef.current === controller) genAbortRef.current = null;
      setExecuteBusy(false);
    }
  };

  const handleCancelGenerate = () => {
    genAbortRef.current?.abort();
  };

  // 5. Contextual Exact-Byte Repair (`connection.audio.repair(row.request, blob)`)
  const handleRepairRowFile = async (row, file) => {
    if (!connection?.audio?.repair || !row?.request || !file || repairBusyRowId || executeBusy || catalogTransitionRef.current) return;
    setRepairBusyRowId(row.id);
    setRepairFeedback(null);
    setGenError(null);
    await settleCatalogRead();
    try {
      if (catalogTransitionRef.current) return;
      const res = await connection.audio.repair(row.request, file);
      setRepairFeedback({
        ok: true,
        rowId: row.id,
        message: res?.status === 'repaired'
          ? 'Exact audio bytes verified by SHA-256 and restored into isolated storage.'
          : 'Committed audio bytes are already verified and ready.'
      });
      clearPreviewHandle();
      setCatalogReloadNonce(n => n + 1);
    } catch (error) {
      setRepairFeedback({
        ok: false,
        rowId: row.id,
        code: error?.code || 'REPAIR_FAILED',
        message: formatBookQaError(error)?.message || String(error)
      });
    } finally {
      setRepairBusyRowId(null);
    }
  };

  const formatRowOwnerLabel = row => {
    if (row.representation === 'main-title') return workspace?.title || 'Main Title';
    if (row.segmentId && segmentById.has(row.segmentId)) {
      const { seg, card } = segmentById.get(row.segmentId);
      const snippet = String(seg.text || seg.meaning || '').trim();
      return `${card.title} · ${snippet ? (snippet.length > 42 ? `${snippet.slice(0, 42)}…` : snippet) : 'Sentence'}`;
    }
    if (row.cardId && cardById.has(row.cardId)) {
      return cardById.get(row.cardId).title;
    }
    return REPRESENTATION_META[row.representation]?.short || row.representation;
  };

  const controlsDisabled = Boolean(catalogPaused || sessionState?.pending || sessionState?.readOnly || sessionState?.disposed);

  if (!workspace) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Select an active Workspace to inspect Audio Library coverage, Full Unit eligibility, or Generate Missing recordings.
      </div>
    );
  }

  const visibleEligibility = eligState.key === eligSelection ? eligState : null;
  const visibleEligResult = visibleEligibility?.result;

  return (
    <div data-book-qa-audio-library="true" className="space-y-4">
      {/* 1. Active Workspace Coverage Summary (authoritative Split readiness projection) */}
      <section
        aria-label="Active Workspace Split coverage summary"
        data-book-qa-library-split-summary="true"
        className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Active Workspace Audio Coverage
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scoped strictly to <strong>{workspace.title}</strong>. Opening this view verifies stored local recordings only and never triggers TTS generation automatically.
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
            <p className="mt-0.5 text-lg font-black text-emerald-900 dark:text-emerald-100" data-book-qa-lib-stat="split-ready">
              {splitSummary.ready}
            </p>
            <p className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80">of {splitSummary.total} non-blank</p>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Split Missing</p>
            <p className="mt-0.5 text-lg font-black text-slate-900 dark:text-white" data-book-qa-lib-stat="split-missing">
              {splitSummary.missing}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">not yet recorded</p>
          </div>
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/30 p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Needs Attention</p>
            <p className="mt-0.5 text-lg font-black text-amber-900 dark:text-amber-100" data-book-qa-lib-stat="split-attention">
              {splitSummary.attention}
            </p>
            <p className="text-[10px] text-amber-700/80 dark:text-amber-300/80">stale / corrupt / bytes missing</p>
          </div>
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Playback Source</p>
            <p className="mt-0.5 text-xs font-black text-indigo-900 dark:text-indigo-100">
              {audioSourceMode === 'tts-only' ? 'Browser TTS Only' : audioSourceMode === 'custom-local' ? 'Custom Local Voice' : 'Local First'}
            </p>
            <p className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80">
              {splitSummary.verifying > 0 ? `${splitSummary.verifying} verifying…` : 'Blank optional excluded'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Authoritative Playback Policy & Verified Stored Recordings Catalog */}
      <section
        aria-label="Verified stored recordings and playback policy"
        data-book-qa-library-catalog="true"
        className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Playback Policy &amp; Verified Stored Recordings
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Separates preferred exact playback, other permitted local recordings, verified stored inventory, and Full Card readiness.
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
            <span>Verifying stored recordings and effective playback policy…</span>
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
                  return {
                    ...entry,
                    splitReady,
                    fullReady,
                    totalReady: splitReady + fullReady
                  };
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
                              ? `${formatProfileSummary(policy.preferred.groups[0].profile)} (${policy.preferred.groups[0].readyCount}/${policy.preferred.groups[0].count} ready)`
                              : policy.preferred.state === 'mixed'
                                ? `Mixed (${policy.preferred.groups.length} profiles across ${policy.slotCount} slots)`
                                : 'No exact local voice active'}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">Other permitted local:</span>
                        <span className="font-semibold text-right text-slate-700 dark:text-slate-200">
                          {policy.permittedAlternates.state === 'disabled-custom-local'
                            ? 'None (Custom Local blocks fallbacks)'
                            : policy.permittedAlternates.state === 'disabled-tts-only'
                              ? 'Disabled (Browser TTS Only)'
                              : policy.permittedAlternates.groups.length > 0
                                ? policy.permittedAlternates.groups.slice(0, 2).map(g => `${formatProfileSummary(g.profile)} (${g.readyCount}/${g.count})`).join(', ')
                                : 'None'}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400 shrink-0">Edge generation target:</span>
                        <span className="font-semibold text-right text-slate-800 dark:text-slate-100">
                          {policy.generation.groups.length === 0
                            ? 'None'
                            : policy.generation.mixed
                              ? `Mixed (${policy.generation.groups.length} targets)`
                              : formatProfileSummary(policy.generation.groups[0].profile)}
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
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {formatProfileSummary(entry.profile)}
                                </span>
                                {entry.isGenerationTarget && (
                                  <span className="rounded bg-indigo-100 dark:bg-indigo-950/60 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-200">
                                    Generation target
                                  </span>
                                )}
                              </div>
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
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No audible content in this scope on {formatBookChannelLabel(ch)}.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Full Section / Turn Eligibility Inspector (Core2 verifyFullUnitEligibility ONLY) */}
      <section
        aria-label="Full Section and Turn eligibility"
        data-book-qa-unit-eligibility="true"
        className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-indigo-500" aria-hidden="true" />
              <span>Full Section / Turn Eligibility</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Checks read-only eligibility without creating runtime audio caches. Separates <strong>Runtime Full Unit playback</strong> (supports uniform non-1× speeds) from <strong>Listening ZIP export</strong> (requires 1×).
            </p>
          </div>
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
                  onChange={e => {
                    setEligCardId(e.target.value);
                    setEligUnitId('');
                  }}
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
                {visibleEligibility?.error.message}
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

                      {/* Runtime Full Unit Playback */}
                      <div className="space-y-1" data-book-qa-unit-runtime-status={row.runtime?.status || 'unknown'}>
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Runtime Full Unit Playback:</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeToneClass(runtimeInfo.tone)}`}>
                            {runtimeInfo.badge}
                          </span>
                        </div>
                        {runtimeInfo.detail && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{runtimeInfo.detail}</p>
                        )}
                      </div>

                      {/* Listening ZIP 1x Export */}
                      <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1" data-book-qa-unit-zip-status={row.listeningZip?.status || 'unknown'}>
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Listening ZIP Unit WAV:</span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeToneClass(zipInfo.tone)}`}>
                            {zipInfo.badge}
                          </span>
                        </div>
                        {zipInfo.detail && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">{zipInfo.detail}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>

      {/* 4. Scoped Generate Missing Workflow (Core3 Preview -> Confirm -> Execute / Cancel) */}
      <section
        aria-label="Scoped Generate Missing workflow"
        data-book-qa-generate-missing="true"
        className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/70 bg-white dark:bg-slate-800/75 p-4 space-y-3.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>Generate Missing Recordings</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview exact missing recordings, required Split prerequisites, physical reuse, and blocked items before starting generation.
            </p>
          </div>
        </div>

        {/* Scope & Channel Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Target Scope</span>
            <select
              aria-label="Generate Missing scope"
              data-book-qa-gen-scope="true"
              disabled={previewBusy || executeBusy}
              value={genScopeMode}
              onChange={e => {
                setGenScopeMode(e.target.value);
                clearPreviewHandle();
              }}
              className={SELECT_CLASS}
            >
              <option value="workspace">Whole Active Workspace</option>
              {authoredCards.length > 0 && <option value="card">Selected Card</option>}
              {authoredCards.length > 0 && <option value="sentence">Selected Sentence</option>}
              <option value="main-title">Individual Main Title</option>
              {authoredCards.length > 0 && <option value="card-heading">Individual Card Heading</option>}
            </select>
          </label>

          {(genScopeMode === 'card' || genScopeMode === 'sentence' || genScopeMode === 'card-heading') && effectiveGenCard && (
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Card</span>
              <select
                aria-label="Generate Missing Card"
                data-book-qa-gen-card="true"
                disabled={previewBusy || executeBusy}
                value={effectiveGenCard.block.id}
                onChange={e => {
                  setGenCardId(e.target.value);
                  setGenSegmentId('');
                  clearPreviewHandle();
                }}
                className={SELECT_CLASS}
              >
                {authoredCards.map((c, idx) => (
                  <option key={c.block.id} value={c.block.id}>{idx + 1}. {c.title}</option>
                ))}
              </select>
            </label>
          )}

          {genScopeMode === 'sentence' && effectiveGenCard && (
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Sentence</span>
              <select
                aria-label="Generate Missing Sentence"
                data-book-qa-gen-segment="true"
                disabled={previewBusy || executeBusy}
                value={effectiveGenSegment?.id || ''}
                onChange={e => {
                  setGenSegmentId(e.target.value);
                  clearPreviewHandle();
                }}
                className={SELECT_CLASS}
              >
                {effectiveGenCard.segments.map((seg, idx) => (
                  <option key={seg.id} value={seg.id}>
                    {idx + 1}. {String(seg.text || seg.meaning || seg.id).slice(0, 56)}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Channels</span>
            <select
              aria-label="Generate Missing channels"
              data-book-qa-gen-channels="true"
              disabled={previewBusy || executeBusy}
              value={genChannelMode}
              onChange={e => {
                setGenChannelMode(e.target.value);
                clearPreviewHandle();
              }}
              className={SELECT_CLASS}
            >
              <option value="both">EN + ID (Bilingual)</option>
              <option value="text">EN only</option>
              <option value="meaning">ID only</option>
            </select>
          </label>
        </div>

        {/* Representation Checkboxes */}
        {availableRepresentations.length > 1 && (
          <fieldset className="space-y-1.5">
            <legend className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Representations</legend>
            <div className="flex flex-wrap gap-2">
              {availableRepresentations.map(rep => {
                const checked = effectiveReps.includes(rep);
                return (
                  <label
                    key={rep}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none ${
                      checked
                        ? 'border-indigo-300 bg-indigo-50/70 text-indigo-800 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      data-book-qa-gen-rep={rep}
                      disabled={previewBusy || executeBusy}
                      checked={checked}
                      onChange={e => {
                        clearPreviewHandle();
                        setGenSelectedReps(prev => (
                          e.target.checked
                            ? Array.from(new Set([...prev, rep]))
                            : prev.filter(item => item !== rep)
                        ));
                      }}
                    />
                    <span>{REPRESENTATION_META[rep]?.label || rep}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={controlsDisabled || audioOpActive || !effectiveReps.length}
            data-book-qa-preview-generate="true"
            onClick={handlePreviewGenerateMissing}
            className={`min-h-9 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-3.5 text-xs font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            {previewBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Layers className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>Preview Generate Missing</span>
          </button>

          {executeBusy && (
            <button
              type="button"
              data-book-qa-cancel-generate="true"
              onClick={handleCancelGenerate}
              className={`min-h-9 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 px-3.5 text-xs font-bold text-red-700 dark:text-red-200 inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel Generation</span>
            </button>
          )}
        </div>

        {/* Error & Status Feedback */}
        {genError && (
          <div
            role="alert"
            data-book-qa-gen-error={genError.code || 'ERROR'}
            data-book-qa-preview-stale-warning={genError.code === 'AUDIO_PLAN_STALE' ? 'true' : undefined}
            className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-xs text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-bold">{genError.code || 'Generation Error'}</p>
                <p>{genError.message}</p>
              </div>
            </div>
            {genError.reloadRequired && typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing}
                onClick={() => {
                  setGenError(null);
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

        {genNotice && !genError && (
          <div
            role="status"
            data-book-qa-gen-status="true"
            className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{genNotice}</span>
            </span>
            <button type="button" onClick={() => setGenNotice('')} className="text-[11px] font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        {repairFeedback && (
          <div
            role={repairFeedback.ok ? 'status' : 'alert'}
            data-book-qa-repair-status={repairFeedback.ok ? 'ok' : (repairFeedback.code || 'error')}
            className={`rounded-xl border p-2.5 text-xs flex items-center justify-between gap-2 ${
              repairFeedback.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200'
                : 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/35 dark:text-red-200'
            }`}
          >
            <span>{repairFeedback.message}</span>
            <button type="button" onClick={() => setRepairFeedback(null)} className="text-[11px] font-semibold underline">Dismiss</button>
          </div>
        )}

        {/* Live Execution Progress */}
        {(executeBusy || genProgress) && (
          <div
            data-book-qa-gen-progress="true"
            data-book-qa-gen-phase={genProgress?.phase || ''}
            className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-indigo-900 dark:text-indigo-200 inline-flex items-center gap-1.5">
                {executeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />}
                <span>{PHASE_LABELS[genProgress?.phase] || genProgress?.phase || 'Running…'}</span>
              </span>
              <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                Committed: {genProgress?.committed ?? 0} · Composed: {genProgress?.completedCompositions ?? 0} · Remaining: {genProgress?.remainingPlanned ?? 0}
              </span>
            </div>
            {genResult?.batches?.length > 0 && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Committed in {genResult.batches.length} verified batch{genResult.batches.length === 1 ? '' : 'es'}.
                {genResult.stopped ? ` Stopped early (${genResult.stopped.code}); committed recordings were preserved.` : ''}
              </p>
            )}
          </div>
        )}

        {/* Preview Confirmation Panel */}
        {visiblePreview && (
          <div
            data-book-qa-gen-preview="true"
            className="rounded-xl border-2 border-indigo-200 dark:border-indigo-800 bg-slate-50/80 dark:bg-slate-900/60 p-3.5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-white">
                  Generation Preview · {visiblePreview.scopeLabel}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Review all exact obligations, prerequisites, reuse, and blocked items before confirming.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={executeBusy}
                  onClick={clearPreviewHandle}
                  className={`min-h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled || audioOpActive || (
                    (visiblePreview.summary.edgeBindings || 0) === 0
                    && (visiblePreview.summary.compositions || 0) === 0
                  )}
                  data-book-qa-confirm-generate="true"
                  onClick={handleExecuteGenerateMissing}
                  className={`min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Confirm &amp; Generate</span>
                </button>
              </div>
            </div>

            {/* Required Split Prerequisite Disclosure */}
            {(visiblePreview.summary.prerequisites || 0) > 0 && (
              <div
                data-book-qa-prereq-disclosure="true"
                className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/35 px-3 py-2 text-[11px] text-indigo-900 dark:text-indigo-200"
              >
                <strong>Split prerequisites included:</strong> Generating Full Conversation audio requires{' '}
                <strong>{visiblePreview.summary.prerequisites}</strong> missing Split sentence recording{visiblePreview.summary.prerequisites === 1 ? '' : 's'} first, which will be generated and verified before local Full composition.
              </div>
            )}

            {/* Summary Metric Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Already Verified</span>
                <strong className="text-sm text-emerald-700 dark:text-emerald-300" data-book-qa-preview-count="alreadyAvailable">
                  {visiblePreview.summary.alreadyAvailable ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Missing Exact</span>
                <strong className="text-sm text-slate-900 dark:text-white" data-book-qa-preview-count="missingExact">
                  {visiblePreview.summary.missingExact ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Edge Synthesis</span>
                <strong className="text-sm text-indigo-700 dark:text-indigo-300" data-book-qa-preview-count="estimatedUniqueEdgeSynthesis">
                  {visiblePreview.summary.estimatedUniqueEdgeSynthesis ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Full Compositions</span>
                <strong className="text-sm text-indigo-700 dark:text-indigo-300" data-book-qa-preview-count="compositions">
                  {visiblePreview.summary.compositions ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Split Prerequisites</span>
                <strong className="text-sm text-slate-800 dark:text-slate-100" data-book-qa-preview-count="prerequisites">
                  {visiblePreview.summary.prerequisites ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Physical Reuse</span>
                <strong className="text-sm text-slate-800 dark:text-slate-100" data-book-qa-preview-count="verifiedPhysicalReuse">
                  {visiblePreview.summary.verifiedPhysicalReuse ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Blocked</span>
                <strong className={`text-sm ${(visiblePreview.summary.blocked || 0) > 0 ? 'text-red-700 dark:text-red-300' : 'text-slate-800 dark:text-slate-100'}`} data-book-qa-preview-count="blocked">
                  {visiblePreview.summary.blocked ?? 0}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5">
                <span className="text-slate-500 dark:text-slate-400 block">Blank / Other Profiles</span>
                <strong className="text-sm text-slate-700 dark:text-slate-200" data-book-qa-preview-count="otherAndBlank">
                  {visiblePreview.summary.noContent ?? 0} blank · {visiblePreview.summary.otherVerified ?? 0} other
                </strong>
              </div>
            </div>

            {/* Per-Row Preview Breakdown & Contextual Exact-Byte Repair */}
            <div className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-slate-200/70 dark:divide-slate-700/80 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80">
              {visiblePreview.rows.map(row => {
                const repairable = Boolean(
                  row.request
                  && (row.status === 'metadata-only' || row.status === 'corrupt' || row.reason === 'exact-byte-repair')
                );
                const isBlocked = row.action === 'blocked';
                const isReady = row.action === 'none' && row.status === 'ready';
                const isNeutral = row.action === 'none' && row.status !== 'ready';
                return (
                  <div
                    key={row.id}
                    data-book-qa-preview-row={row.id}
                    data-book-qa-preview-row-action={row.action}
                    data-book-qa-preview-row-reason={row.reason || ''}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-600 dark:text-slate-300">
                          {formatBookChannelLabel(row.channel)}
                        </span>
                        <span className="rounded bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-200">
                          {REPRESENTATION_META[row.representation]?.short || row.representation}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {formatRowOwnerLabel(row)}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Status: {formatRowStatusLabel(row.status)}
                        {row.otherVerifiedFingerprints?.length > 0 ? ` · ${row.otherVerifiedFingerprints.length} other verified profile stored` : ''}
                        {row.prerequisiteFor?.length > 0 ? ' · Required Split prerequisite' : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        isReady ? badgeToneClass('emerald')
                          : isBlocked ? badgeToneClass('red')
                            : isNeutral ? badgeToneClass('neutral')
                              : badgeToneClass('amber')
                      }`}>
                        {formatRowActionLabel(row)}
                      </span>

                      {repairable && (
                        <label
                          data-book-qa-contextual-repair={row.id}
                          className={`min-h-7 rounded-lg border border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 text-[10px] font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1 cursor-pointer hover:bg-amber-100 ${
                            repairBusyRowId ? 'opacity-45 pointer-events-none' : ''
                          }`}
                        >
                          <Wrench className="w-3 h-3" aria-hidden="true" />
                          <span>{repairBusyRowId === row.id ? 'Repairing…' : 'Repair Exact Bytes'}</span>
                          <input
                            type="file"
                            accept="audio/mpeg,audio/wav,.mp3,.wav"
                            className="sr-only"
                            disabled={Boolean(repairBusyRowId || executeBusy)}
                            onChange={e => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (file) void handleRepairRowFile(row, file);
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Collapsed Advanced · Technical RF & Byte Proofs */}
        {(visiblePreview || genResult || genError?.operationId) && (
          <div className="border-t border-slate-200/80 dark:border-slate-700/80 pt-2">
            <button
              type="button"
              aria-expanded={showAdvancedProofs}
              data-book-qa-library-advanced-toggle="true"
              onClick={() => setShowAdvancedProofs(prev => !prev)}
              className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-indigo-600 inline-flex items-center gap-1"
            >
              {showAdvancedProofs ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>Advanced · Technical RF &amp; Byte Proofs</span>
            </button>

            {showAdvancedProofs && (
              <div
                data-book-qa-library-advanced-panel="true"
                className="mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-3 space-y-2 text-[11px] font-mono text-slate-600 dark:text-slate-300 overflow-x-auto"
              >
                {genError?.operationId && (
                  <p data-book-qa-stopped-operation-id={genError.operationId}>
                    Stopped operationId: {genError.operationId}
                  </p>
                )}
                {genResult?.batches?.length > 0 && (
                  <p>
                    Committed batch journal entries: {genResult.batches.map(b => b.operationId || b.id || 'batch').join(', ')}
                  </p>
                )}
                {visiblePreview && (
                  <div className="space-y-1">
                    <p>Preview revision: {visiblePreview.revision} · Coverage revision: {visiblePreview.coverageRevision}</p>
                    {visiblePreview.rows.slice(0, 20).map(row => (
                      <p key={row.id} className="break-all">
                        {row.representation}/{row.channel} · {row.fingerprint || 'no-fingerprint'} · {row.status}/{row.action}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
