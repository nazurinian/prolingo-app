import React, { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Package, Plus, Sparkles, Edit3, Copy, Trash2, AlertTriangle,
  RefreshCcw, Loader2, Save, Undo2, Lock, Unlock, Play, ChevronDown, ChevronRight, Layers,
  ArrowUp, ArrowDown, FolderSearch, Wand2
} from 'lucide-react';
import { EdgeVoiceOptgroups } from '../../common/GroupedVoiceSelect.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { BOOK_BODY_CHANNELS, bookAudioLanguage } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import {
  readBookAudioPackages,
  resolveBookPackageSlot,
  resolveBookPackageTts
} from '../../../domain/text/bookQaAudioPackageDomain.js';
import { getBookRecordedProfileKey } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import { captureBookBodyPackageProfiles } from '../../../domain/text/bookQaBodyAudioDomain.js';
import { captureBookHeadingPackageProfiles } from '../../../domain/text/bookQaHeadingAudioDomain.js';
import { getTextStructuredSpeakerRegistry } from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from '../../../domain/text/textCanonicalFingerprintDomain.js';
import { DEFAULT_EDGE_EN_VOICE_ID, DEFAULT_EDGE_ID_VOICE_ID } from '../../../constants/voiceConstants.js';
import BookQaSaveStatus from './BookQaSaveStatus.jsx';
import BookQaBilingualColumns from './BookQaBilingualColumns.jsx';
import BookQaExactProfilePicker from './BookQaExactProfilePicker.jsx';
import {
  applyAutoMatchBrowserPairings,
  browserIdentityKey,
  buildBookCatalogRequestKey,
  buildExactPackageProfile,
  copyNarratorSplitToFull,
  extractSerializableAudioChannelOptions,
  filterBrowserVoicesForChannel,
  formatBookChannelFullLabel,
  formatBookChannelLabel,
  formatBookQaError,
  formatEdgeVoiceFriendlyName,
  formatPackagePolicyLabel,
  formatRecordedProfileSummary,
  formatSignedHz,
  formatSignedPercent,
  matchEdgeVoiceToBrowser,
  narratorFullFollowsSplit,
  readDeviceBrowserVoiceInventory,
  toPlainBrowserIdentity,
  useDeviceBrowserVoiceInventory
} from './bookQaAudioUiUtils.js';

const NOOP_SUBSCRIBE = () => () => {};
const ZERO_SNAPSHOT = () => 0;

function MatchedBrowserVoices({ pairs }) {
  const labels = [...new Set(pairs.map(({ edgeVoiceId, browserName }) => `${edgeVoiceId} → ${browserName}`))];
  if (!labels.length) return null;
  return (
    <details className="text-[11px] text-slate-700 dark:text-slate-200">
      <summary className="cursor-pointer font-semibold">Matched Browser voices</summary>
      <ul className="ml-4 list-disc break-words">{labels.map(label => <li key={label}>{label}</li>)}</ul>
    </details>
  );
}

const SELECT_CLASS = `w-full min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`;
const INPUT_CLASS = `w-full min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-800 dark:text-slate-100 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`;

const POLICY_OPTIONS = Object.freeze([
  { id: 'auto', label: 'Auto (Matched Browser TTS, otherwise Skip)', value: 'auto' },
  { id: 'custom-tts', label: 'Custom Browser TTS', value: 'custom-tts' },
  { id: 'alternative-local', label: 'Alternative Local Recording', value: 'alternative-local' },
  { id: 'skip', label: 'Skip Missing', value: 'skip' },
  { id: 'chain-auto-alt', label: 'Chain: Auto TTS → Alternative Local → Skip', value: ['auto', 'alternative-local', 'skip'] },
  { id: 'chain-alt-custom', label: 'Chain: Alternative Local → Custom TTS → Skip', value: ['alternative-local', 'custom-tts', 'skip'] }
]);

const policyToSelectId = policy => {
  const key = JSON.stringify(policy ?? 'auto');
  return POLICY_OPTIONS.find(opt => JSON.stringify(opt.value) === key)?.id || 'auto';
};

const stripRecipeEnvelope = recipe => {
  if (!recipe) return null;
  const { name, narrator, heading, speakers, exceptions, policy } = recipe;
  return structuredClone({
    name,
    narrator: narrator || {},
    heading: heading || {},
    speakers: Array.isArray(speakers) ? speakers : [],
    exceptions: Array.isArray(exceptions) ? exceptions : [],
    policy: policy ?? 'auto'
  });
};

const cleanEmptyChannelMaps = recipe => {
  const next = structuredClone(recipe);
  const pruneRole = roleObj => {
    const out = {};
    for (const ch of BOOK_BODY_CHANNELS) {
      const chMap = roleObj?.[ch];
      if (!chMap) continue;
      const cleaned = {};
      for (const [slot, val] of Object.entries(chMap)) {
        if (val) cleaned[slot] = val;
      }
      if (Object.keys(cleaned).length > 0) out[ch] = cleaned;
    }
    return out;
  };
  next.narrator = pruneRole(next.narrator);
  next.heading = pruneRole(next.heading);
  next.speakers = (next.speakers || [])
    .map(sp => ({ speakerId: sp.speakerId, channels: pruneRole(sp.channels) }))
    .filter(sp => Object.keys(sp.channels).length > 0);
  next.exceptions = (next.exceptions || []).filter(Boolean);
  return next;
};

export default function BookQaPackagesPanel({
  ref,
  connection,
  workspace,
  sessionState,
  packagePlaybackState,
  activeAudioPackage,
  managedPackageId,
  onSelectManagedPackageId,
  optionsFor,
  getPackageAuditionOptions,
  packageDraftRequest,
  onConsumePackageDraftRequest,
  edgeVoices = [],
  onOpenGenerate,
  onDirtyStateChange,
  onBookQaRefresh,
  bookQaRefreshing = false
}) {
  const packageApi = connection?.packages || null;
  const playback = packagePlaybackState?.value || null;
  const isTtsOnly = playback?.source === 'tts-only';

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

  const deviceVoices = useDeviceBrowserVoiceInventory();

  const packages = useMemo(() => readBookAudioPackages(workspace).filter(recipe => recipe.recipeVersion !== 2), [workspace]);
  const speakers = useMemo(() => (workspace ? getTextStructuredSpeakerRegistry(workspace) : []), [workspace]);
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

  // Independent managed selection: defaults to managedPackageId if still present, else active, else first
  const managedRecipe = useMemo(() => {
    if (!packages.length) return null;
    if (managedPackageId) {
      const exact = packages.find(p => p.packageId === managedPackageId);
      if (exact) return exact;
    }
    if (activeAudioPackage) {
      const activeMatch = packages.find(p => p.packageId === activeAudioPackage.packageId);
      if (activeMatch) return activeMatch;
    }
    return packages[0];
  }, [packages, managedPackageId, activeAudioPackage]);

  // Explicit Edit Draft state
  const [editMode, setEditMode] = useState(false);
  const [draftMeta, setDraftMeta] = useState(null); // { packageId, revision, baseline, draft }
  const [editRoleTab, setEditRoleTab] = useState('narrator'); // 'narrator' | 'speakers' | 'headings' | 'exceptions'
  const [narratorSeparateFull, setNarratorSeparateFull] = useState({ text: false, meaning: false });
  const [rolePickerReq, setRolePickerReq] = useState(null); // { mode, roleKey, speakerId, channel, representation, scopeLabel, catalogScope, currentPin, currentPriority, opener }
  const [pendingTransition, setPendingTransition] = useState(null); // { reason, proceed }
  const handledDraftRequest = useRef(null);
  const draftWorkspace = useRef(workspace?.uid);

  const [createMode, setCreateMode] = useState(null); // null | 'current' | 'empty' | 'rename' | 'duplicate' | 'delete'
  const [nameInput, setNameInput] = useState('');
  const [createAutoMatch, setCreateAutoMatch] = useState(true);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationError, setMutationError] = useState(null);
  const [mutationNotice, setMutationNotice] = useState('');

  // Create from Existing (Adoption) state
  const [adoptOpen, setAdoptOpen] = useState(false);
  const [adoptBusy, setAdoptBusy] = useState(false);
  const [adoptError, setAdoptError] = useState(null);
  const [adoptPreview, setAdoptPreview] = useState(null);
  const [adoptSelections, setAdoptSelections] = useState({}); // slot -> suggestionId
  const [adoptName, setAdoptName] = useState('');
  const [adoptAutoMatch, setAdoptAutoMatch] = useState(true);
  const adoptHandleRef = useRef(null);
  const adoptAbortRef = useRef(null);

  // Add Sparse Exception inline draft builder
  const [excCardId, setExcCardId] = useState('');
  const [excChannel, setExcChannel] = useState('text');
  const [excRep, setExcRep] = useState('split');
  const [excSpeakerId, setExcSpeakerId] = useState('');
  const [excSegmentId, setExcSegmentId] = useState('');
  const [excVoiceId, setExcVoiceId] = useState(DEFAULT_EDGE_EN_VOICE_ID);
  const [excRate, setExcRate] = useState(0);
  const [excPitch, setExcPitch] = useState(0);

  // Coverage filter, selection & tree expansion (collapsed by default on narrow viewports)
  const [coverageFilter, setCoverageFilter] = useState('all'); // 'all' | 'missing' | 'missing-no-tts' | 'repair' | 'unassigned'
  const [selectedSlotKeys, setSelectedSlotKeys] = useState(() => new Set());
  const [expandedCards, setExpandedCards] = useState(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
    return isNarrow ? {} : (authoredCards[0] ? { [authoredCards[0].block.id]: true } : {});
  });

  // Authoritative verified coverage via connection.packages.verifyCoverage
  const [covReloadNonce, setCovReloadNonce] = useState(0);
  const [covState, setCovState] = useState({ key: null, loading: false, error: null, result: null });
  const covAbortRef = useRef(null);
  const covReqSeqRef = useRef(0);
  const covPromiseRef = useRef(null);

  const isDirty = useMemo(() => {
    if (!editMode || !draftMeta) return false;
    return canonicalJsonStringify(cleanEmptyChannelMaps(draftMeta.draft))
      !== canonicalJsonStringify(cleanEmptyChannelMaps(draftMeta.baseline));
  }, [editMode, draftMeta]);

  useEffect(() => {
    onDirtyStateChange?.(isDirty);
  }, [isDirty, onDirtyStateChange]);

  const settleCoverageRead = useCallback(async () => {
    const interrupted = Boolean(covAbortRef.current);
    if (interrupted) {
      covAbortRef.current.abort();
      setCovState(prev => (prev.loading ? { ...prev, loading: false } : prev));
    }
    const inflight = covPromiseRef.current;
    if (inflight) {
      try { await inflight; } catch { /* ignore */ }
    }
    return interrupted;
  }, []);

  useImperativeHandle(ref, () => ({
    isDirty: () => isDirty,
    requestTransition(reason, proceed) {
      if (!isDirty) {
        proceed?.();
        return;
      }
      setPendingTransition({ reason, proceed });
    },
    settleCoverageRead,
    triggerReload: () => setCovReloadNonce(n => n + 1)
  }), [isDirty, settleCoverageRead]);

  // Clear edit draft if workspace changes
  useEffect(() => {
    if (draftWorkspace.current === workspace?.uid) return;
    draftWorkspace.current = workspace?.uid;
    setEditMode(false);
    setDraftMeta(null);
    setPendingTransition(null);
    setSelectedSlotKeys(new Set());
    setCreateMode(null);
    setAdoptOpen(false);
    adoptHandleRef.current = null;
    setAdoptPreview(null);
  }, [workspace?.uid]);

  const serializableOptionsByChannel = useMemo(
    () => Object.fromEntries(BOOK_BODY_CHANNELS.map(ch => [ch, extractSerializableAudioChannelOptions(optionsFor?.(ch))])),
    [optionsFor]
  );

  const covRequestKey = useMemo(() => {
    if (!packageApi?.verifyCoverage || !workspace || !managedRecipe) return null;
    return buildBookCatalogRequestKey({
      connection,
      scope: {
        workspaceId: workspace.id,
        workspaceUid: workspace.uid,
        kind: `pkg:${managedRecipe.packageId}@${managedRecipe.revision}`,
        channels: BOOK_BODY_CHANNELS
      },
      channels: BOOK_BODY_CHANNELS,
      optionsByChannel: serializableOptionsByChannel,
      revision: sessionRevision,
      coverageRevision,
      reloadNonce: covReloadNonce
    }) + `|pb:${canonicalJsonStringify(playback)}`;
  }, [packageApi, workspace, managedRecipe, connection, serializableOptionsByChannel, sessionRevision, coverageRevision, covReloadNonce, playback]);

  const covLatestRef = useRef({});
  useLayoutEffect(() => {
    covLatestRef.current = {
      key: covRequestKey,
      packageApi,
      connection,
      workspace,
      managedRecipe,
      optionsByChannel: serializableOptionsByChannel,
      revision: sessionRevision,
      coverageRevision
    };
  }, [covRequestKey, packageApi, connection, workspace, managedRecipe, serializableOptionsByChannel, sessionRevision, coverageRevision]);

  useEffect(() => {
    if (!covRequestKey) return undefined;
    const latest = covLatestRef.current;
    if (!latest.packageApi?.verifyCoverage || !latest.workspace || !latest.managedRecipe) return undefined;
    const reqId = ++covReqSeqRef.current;
    const controller = new AbortController();
    covAbortRef.current = controller;

    const isStillCurrent = () => (
      !controller.signal.aborted
      && covReqSeqRef.current === reqId
      && covLatestRef.current.key === covRequestKey
      && latest.connection?.session?.getState?.().revision === latest.revision
      && (latest.connection?.audio?.getCoverageRevision?.() ?? 0) === latest.coverageRevision
    );

    setCovState({ key: covRequestKey, loading: true, error: null, result: null });
    const prevReq = covPromiseRef.current;
    const promise = Promise.resolve(prevReq).then(() => {
      if (!isStillCurrent()) return null;
      return latest.packageApi.verifyCoverage({
        packageId: latest.managedRecipe.packageId,
        recipeRevision: latest.managedRecipe.revision,
        scope: {
          workspaceId: latest.workspace.id,
          workspaceUid: latest.workspace.uid,
          channels: BOOK_BODY_CHANNELS
        },
        optionsByChannel: latest.optionsByChannel,
        expectedRevision: latest.revision,
        signal: controller.signal,
        isCurrent: isStillCurrent
      });
    }).then(result => {
      if (!isStillCurrent() || !result) return;
      if (result.revision !== latest.revision || result.coverageRevision !== latest.coverageRevision) return;
      setCovState({ key: covRequestKey, loading: false, error: null, result });
    }).catch(error => {
      if (!isStillCurrent() || error?.code === 'AUDIO_CANCELLED') return;
      setCovState({ key: covRequestKey, loading: false, error: formatBookQaError(error), result: null });
    }).finally(() => {
      if (covPromiseRef.current === promise) covPromiseRef.current = null;
      if (covAbortRef.current === controller) covAbortRef.current = null;
    });
    covPromiseRef.current = promise;

    return () => { controller.abort(); };
  }, [covRequestKey]);

  const visibleCov = covState.key === covRequestKey ? covState.result : null;
  const covLoading = Boolean(covRequestKey && (covState.key !== covRequestKey || covState.loading));
  const covError = covState.key === covRequestKey ? covState.error : null;
  const coverageCount = value => visibleCov ? value : '—';

  // Derive separated Exact Recording Coverage vs Predicted Playability from verified native slots + actual device voices
  const coverageAnalysis = useMemo(() => {
    const empty = {
      splitTotal: 0, exactReady: 0, missingOrStale: 0, blockedOrRepair: 0, unassigned: 0,
      fullTotal: 0, fullReady: 0, headingTotal: 0, headingReady: 0,
      playExactReady: 0, playAltReady: 0, playTtsUsable: 0, playChecking: 0, playUnavailTts: 0, playSkip: 0,
      missingNoUsableTtsItems: [],
      missingAllItems: [],
      slotsByKey: new Map()
    };
    if (!visibleCov?.slots || !workspace || !managedRecipe) return empty;

    const managedPlayback = playback?.source === 'tts-only' || playback?.packageId === managedRecipe.packageId ? playback : null;
    const pkgCtx = {
      workspaceUid: workspace.uid,
      packageId: managedRecipe.packageId,
      revision: managedRecipe.revision,
      playback: managedPlayback
    };

    const cardMap = new Map(authoredCards.map(c => [c.block.id, c]));
    const segMap = new Map();
    for (const c of authoredCards) {
      for (const u of c.units) {
        for (const s of u.segments) segMap.set(s.id, { card: c, unit: u, segment: s });
      }
    }

    for (const slot of visibleCov.slots) {
      const rep = slot.representation;
      const isFull = String(rep).startsWith('full-');
      const isHeading = ['main-title', 'paragraph-heading', 'scene-heading'].includes(rep);
      const isSplit = rep === 'split';
      const genStatus = slot.generation?.status || null;
      const blocker = slot.generationBlocker || null;

      let exactKind = 'missing';
      if (genStatus === 'ready') exactKind = 'exact';
      else if (blocker === 'unassigned') exactKind = 'unassigned';
      else if (blocker || ['corrupt', 'metadata-only', 'conflict', 'unverified-composition', 'reconciliation-required'].includes(genStatus)) exactKind = 'repair';
      else exactKind = 'missing';

      if (isSplit) {
        empty.splitTotal += 1;
        if (exactKind === 'exact') empty.exactReady += 1;
        else if (exactKind === 'unassigned') empty.unassigned += 1;
        else if (exactKind === 'repair') empty.blockedOrRepair += 1;
        else empty.missingOrStale += 1;
      } else if (isFull) {
        empty.fullTotal += 1;
        if (exactKind === 'exact') empty.fullReady += 1;
      } else if (isHeading) {
        empty.headingTotal += 1;
        if (exactKind === 'exact') empty.headingReady += 1;
      }

      // Full Cards can fall back to per-Sentence playback. The exact recording count above is independent.
      let playCategory = isFull ? (managedPlayback?.source !== 'tts-only' && slot.representationStatus === 'ready'
        ? exactKind === 'exact' ? 'exact' : 'alt' : 'split-fallback') : 'skip';
      let ttsStatus = null;
      const hasAltReady = (slot.permittedAlternates || []).some(a => a.status === 'ready');

      if (isSplit || isHeading) {
        const segInfo = slot.segmentId ? segMap.get(slot.segmentId) : null;
        const cardInfo = slot.cardId ? cardMap.get(slot.cardId) : null;
        const resolved = resolveBookPackageSlot(
          workspace,
          cardInfo?.block || null,
          segInfo?.segment || null,
          slot.channel,
          isHeading ? 'heading' : 'split',
          { packageContext: pkgCtx, preferences: serializableOptionsByChannel[slot.channel]?.preferences || {} }
        );
        const policySteps = resolved?.policy || ['skip'];
        const language = bookAudioLanguage(workspace, slot.channel);
        const audition = getPackageAuditionOptions?.({
          block: cardInfo?.block, segment: segInfo?.segment, channel: slot.channel, heading: isHeading
        });
        const speech = new Map(policySteps.filter(step => step === 'auto' || step === 'custom-tts').map(step => [
          step, resolveBookPackageTts(resolved, step, deviceVoices.voices, {
            name: audition?.name ?? null, rate: audition?.rate ?? 1, language, loaded: deviceVoices.loaded
          }).status
        ]));
        const speechStates = [...speech.values()];
        ttsStatus = ['available', 'checking', 'ambiguous', 'unpaired', 'unavailable'].find(state => speechStates.includes(state)) ?? null;
        const readyExact = resolved?.mode !== 'tts-only' && exactKind === 'exact';
        const firstUsable = policySteps.find(step => step === 'alternative-local' ? hasAltReady : speech.get(step) === 'available');
        playCategory = readyExact ? 'exact' : firstUsable === 'alternative-local' ? 'alt' : firstUsable ? 'tts'
          : ttsStatus === 'checking' ? 'checking' : ttsStatus ? 'unavailable-tts' : 'skip';

        if (isSplit) {
          if (playCategory === 'exact') empty.playExactReady += 1;
          else if (playCategory === 'alt') empty.playAltReady += 1;
          else if (playCategory === 'tts') empty.playTtsUsable += 1;
          else if (playCategory === 'checking') empty.playChecking += 1;
          else if (playCategory === 'unavailable-tts') empty.playUnavailTts += 1;
          else empty.playSkip += 1;
        }
      }

      const key = `${rep}|${slot.ownerUid}|${slot.channel}`;
      const entry = { slot, exactKind, playCategory, ttsStatus, hasAltReady };
      empty.slotsByKey.set(key, entry);

      // Build native scope items for Split missing & Missing without usable TTS
      if (isSplit && exactKind !== 'exact' && exactKind !== 'unassigned') {
        const segInfo = slot.segmentId ? segMap.get(slot.segmentId) : null;
        if (segInfo) {
          const item = {
            cardId: segInfo.card.block.id,
            cardUid: segInfo.card.block.uid,
            segmentId: segInfo.segment.id,
            segmentUid: segInfo.segment.uid,
            channels: [slot.channel],
            representations: ['split']
          };
          empty.missingAllItems.push(item);
          if (ttsStatus !== 'available') {
            empty.missingNoUsableTtsItems.push(item);
          }
        }
      }
    }
    return empty;
  }, [visibleCov, workspace, managedRecipe, playback, authoredCards, serializableOptionsByChannel, deviceVoices, getPackageAuditionOptions]);

  const controlsDisabled = Boolean(mutationBusy || sessionState?.pending || sessionState?.disposed || bookQaRefreshing);

  const dispatchPackageCommand = async (audioPackagePayload, successMsg) => {
    if (!connection?.session || !workspace) return { ok: false };
    const expectedRevision = connection.session.getState().revision;
    setMutationBusy(true);
    setMutationError(null);
    setMutationNotice('');
    let retryCoverage = false;
    try {
      retryCoverage = await settleCoverageRead();
      const res = await connection.session.dispatch(
        {
          type: 'document.update',
          payload: {
            id: workspace.id,
            audioPackage: { workspaceUid: workspace.uid, ...audioPackagePayload }
          }
        },
        { expectedRevision }
      );
      if (!res?.ok) {
        setMutationError(formatBookQaError(res?.error || { message: 'Package update was rejected.' }));
        return { ok: false, error: res?.error };
      }
      if (successMsg) setMutationNotice(successMsg);
      retryCoverage = true;
      return { ok: true, res };
    } catch (error) {
      setMutationError(formatBookQaError(error));
      return { ok: false, error };
    } finally {
      if (retryCoverage) setCovReloadNonce(n => n + 1);
      setMutationBusy(false);
    }
  };

  const captureCurrentRecipe = name => {
    const body = captureBookBodyPackageProfiles(workspace, serializableOptionsByChannel);
    return cleanEmptyChannelMaps({
      name, policy: 'auto', narrator: body.narrator || {}, speakers: body.speakers || [],
      exceptions: body.exceptions || [], heading: captureBookHeadingPackageProfiles(workspace, serializableOptionsByChannel) || {}
    });
  };
  const createPairingPreview = createMode === 'current' && workspace && createAutoMatch
    ? applyAutoMatchBrowserPairings(captureCurrentRecipe(nameInput), deviceVoices).details.filter(item => item.status === 'matched') : [];

  const handleCreatePackage = async mode => {
    const trimmed = nameInput.trim();
    if (!trimmed || !workspace) return;
    const packageId = crypto.randomUUID();
    let recipe;
    let pairedSummary = '';
    try {
      if (mode === 'empty') {
        recipe = { name: trimmed, policy: 'auto', narrator: {}, heading: {}, speakers: [], exceptions: [] };
      } else {
        recipe = captureCurrentRecipe(trimmed);
        if (createAutoMatch) {
          const matched = applyAutoMatchBrowserPairings(recipe, readDeviceBrowserVoiceInventory(deviceVoices.loaded));
          recipe = matched.recipe;
          if (matched.matchedCount > 0) {
            pairedSummary = ` · ${matched.matchedCount} installed Browser voice${matched.matchedCount === 1 ? '' : 's'} paired for Auto TTS`;
          }
        }
      }
    } catch (error) {
      setMutationError(formatBookQaError(error));
      return;
    }
    const { ok } = await dispatchPackageCommand(
      { action: 'create', packageId, recipe },
      `Created Audio Package "${trimmed}"${pairedSummary} (inactive until activated for playback).`
    );
    if (ok) {
      setCreateMode(null);
      setNameInput('');
      onSelectManagedPackageId?.(packageId);
    }
  };

  const handleRenamePackage = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed || !managedRecipe) return;
    const base = stripRecipeEnvelope(managedRecipe);
    const { ok } = await dispatchPackageCommand(
      {
        action: 'update',
        packageId: managedRecipe.packageId,
        expectedRecipeRevision: managedRecipe.revision,
        recipe: { ...base, name: trimmed }
      },
      `Renamed recipe to "${trimmed}".`
    );
    if (ok) {
      setCreateMode(null);
      setNameInput('');
    }
  };

  const handleDuplicatePackage = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed || !managedRecipe) return;
    const newId = crypto.randomUUID();
    const { ok } = await dispatchPackageCommand(
      {
        action: 'duplicate',
        packageId: managedRecipe.packageId,
        expectedRecipeRevision: managedRecipe.revision,
        recipe: { packageId: newId, name: trimmed }
      },
      `Duplicated recipe "${trimmed}" without copying audio bytes.`
    );
    if (ok) {
      setCreateMode(null);
      setNameInput('');
      onSelectManagedPackageId?.(newId);
    }
  };

  const handleDeletePackage = async () => {
    if (!managedRecipe) return;
    const targetId = managedRecipe.packageId;
    const targetName = managedRecipe.name;
    const { ok } = await dispatchPackageCommand(
      {
        action: 'delete',
        packageId: targetId,
        expectedRecipeRevision: managedRecipe.revision
      },
      `Deleted recipe "${targetName}". All stored recordings were preserved.`
    );
    if (ok) {
      setCreateMode(null);
      if (packageApi?.reconcilePlayback) packageApi.reconcilePlayback(workspace.uid);
      if (managedPackageId === targetId) onSelectManagedPackageId?.(null);
    }
  };

  // Explicit Edit Draft lifecycle
  const enterEdit = useCallback((recipe, applyDraft, initialTab = null) => {
    const baseline = stripRecipeEnvelope(recipe);
    const draft = structuredClone(baseline);
    applyDraft?.(draft);
    setNarratorSeparateFull(Object.fromEntries(BOOK_BODY_CHANNELS.map(ch => [
      ch, !narratorFullFollowsSplit(workspace, ch, draft.narrator?.[ch])
    ])));
    const canNarrator = Boolean(workspace && ['paragraph', 'mixed'].includes(workspace.documentType));
    const resolvedTab = typeof initialTab === 'string' && ['narrator', 'speakers', 'headings', 'exceptions'].includes(initialTab)
      ? initialTab
      : (canNarrator ? 'narrator' : speakers.length > 0 ? 'speakers' : 'headings');
    setEditRoleTab(resolvedTab);
    setDraftMeta({
      packageId: recipe.packageId,
      revision: recipe.revision,
      baseline,
      draft
    });
    setEditMode(true);
    setMutationError(null);
    setMutationNotice('');
  }, [workspace, speakers.length]);
  const handleEnterEdit = (initialTab = null) => { if (managedRecipe) enterEdit(managedRecipe, null, initialTab); };

  useEffect(() => {
    if (!packageDraftRequest || handledDraftRequest.current === packageDraftRequest) return;
    handledDraftRequest.current = packageDraftRequest;
    onConsumePackageDraftRequest?.(packageDraftRequest);
    const { workspaceUid, packageId, revision, target, capture } = packageDraftRequest;
    const recipe = packages.find(item => item.packageId === packageId && item.revision === revision);
    const card = target && authoredCards.find(item => item.block.id === target.cardId && item.block.uid === target.cardUid);
    const sentenceValid = !target?.segmentId || card?.units.some(unit => unit.id === target.unitId && unit.uid === target.unitUid
      && unit.segments.some(segment => segment.id === target.segmentId && segment.uid === target.segmentUid));
    if (!recipe || workspace?.uid !== workspaceUid || (target && (!card || !sentenceValid))
      || (capture?.speakerId && !speakers.some(speaker => speaker.id === capture.speakerId))) {
      setMutationError({ code: 'STALE_AUDIO_PACKAGE', message: 'The package or selected content changed. Open a fresh draft from its current scope.' });
      return;
    }
    onSelectManagedPackageId?.(packageId);
    if (target) {
      const existing = recipe.exceptions.find(item => item.cardUid === target.cardUid && item.segmentUid === target.segmentUid
        && (target.segmentUid || !item.speakerId) && item.channel === 'text' && item.representation === 'split');
      setExcCardId(card.block.id);
      setExcRep(target.segmentId ? 'sentence' : 'split');
      setExcSegmentId(target.segmentId || '');
      setExcSpeakerId('');
      setExcChannel('text');
      setExcVoiceId(existing?.assignment.profile.voiceId ?? DEFAULT_EDGE_EN_VOICE_ID);
      setExcRate(existing?.assignment.profile.rate ?? 0);
      setExcPitch(existing?.assignment.profile.pitch ?? 0);
    }
    const targetTab = target ? 'exceptions'
      : capture?.role === 'heading' ? 'headings'
        : capture?.role === 'speaker' ? 'speakers'
          : capture?.role === 'narrator' ? 'narrator' : null;
    enterEdit(recipe, capture && (draft => {
      const { role, speakerId, channel, assignments } = capture;
      let roleDraft = draft[role];
      if (role === 'speaker') {
        let speaker = draft.speakers.find(item => item.speakerId === speakerId);
        if (!speaker) {
          speaker = { speakerId, channels: {} };
          draft.speakers.push(speaker);
        }
        roleDraft = speaker.channels;
      }
      roleDraft[channel] ??= {};
      for (const [rep, assignment] of Object.entries(assignments)) {
        const previous = roleDraft[channel][rep];
        const alternatives = previous?.alternatives?.filter(profile => canonicalJsonStringify(profile) !== canonicalJsonStringify(assignment.profile));
        roleDraft[channel][rep] = { ...assignment, ...(previous?.policy ? { policy: previous.policy } : {}),
          ...(alternatives?.length ? { alternatives } : {}) };
      }
    }), targetTab);
    if (target) requestAnimationFrame(() => document.querySelector('[data-book-qa-package-exception-editor]')?.scrollIntoView({ block: 'nearest' }));
  }, [packageDraftRequest, packages, workspace?.uid, authoredCards, speakers, onSelectManagedPackageId, onConsumePackageDraftRequest, enterEdit]);

  const handleDiscardEdit = () => {
    setEditMode(false);
    setDraftMeta(null);
    setPendingTransition(null);
    setMutationNotice('Discarded unsaved recipe draft.');
  };

  const handleSaveEdit = async () => {
    if (!draftMeta) return false;
    const cleaned = cleanEmptyChannelMaps(draftMeta.draft);
    if (!cleaned.name?.trim()) {
      setMutationError({ code: 'INVALID_AUDIO_PACKAGE', message: 'Recipe name cannot be empty.' });
      return false;
    }
    const { ok } = await dispatchPackageCommand(
      {
        action: 'update',
        packageId: draftMeta.packageId,
        expectedRecipeRevision: draftMeta.revision,
        recipe: { ...cleaned, name: cleaned.name.trim() }
      },
      `Saved recipe "${cleaned.name.trim()}".`
    );
    if (ok) {
      setEditMode(false);
      setDraftMeta(null);
      return true;
    }
    // Preserve dirty draft on failure / STALE_AUDIO_PACKAGE
    return false;
  };

  const updateDraft = updater => {
    setDraftMeta(prev => {
      if (!prev) return prev;
      const next = structuredClone(prev.draft);
      updater(next);
      return { ...prev, draft: next };
    });
  };

  // Create from Existing (Adoption preview + confirm)
  const handlePreviewAdoption = async () => {
    if (!packageApi?.previewAdoption || !workspace || adoptBusy) return;
    adoptAbortRef.current?.abort();
    const controller = new AbortController();
    adoptAbortRef.current = controller;
    const expectedRevision = sessionRevision;
    const expectedCoverageRevision = coverageRevision;
    setAdoptOpen(true);
    setAdoptBusy(true);
    setAdoptError(null);
    setAdoptPreview(null);
    adoptHandleRef.current = null;
    try {
      await settleCoverageRead();
      const hasPara = authoredCards.some(c => c.block.blockType === 'paragraph');
      const hasConv = authoredCards.some(c => c.block.blockType === 'conversation');
      const reps = ['split', 'main-title'];
      if (hasPara) reps.push('full-paragraph', 'paragraph-heading');
      if (hasConv) reps.push('scene-heading');
      const preview = await packageApi.previewAdoption({
        scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
        channels: BOOK_BODY_CHANNELS,
        representations: reps,
        expectedRevision,
        expectedCoverageRevision,
        isCurrent: () => !controller.signal.aborted && getSessionRevision() === expectedRevision && getCoverageRevision() === expectedCoverageRevision,
        signal: controller.signal
      });
      adoptHandleRef.current = preview;
      setAdoptPreview(preview);
      // Pre-select the suggestion with highest verified evidence per slot (user still explicitly confirms!)
      const defaults = {};
      const bySlot = new Map();
      for (const s of preview.suggestions || []) {
        const list = bySlot.get(s.slot) || [];
        list.push(s);
        bySlot.set(s.slot, list);
      }
      for (const [slot, list] of bySlot.entries()) {
        list.sort((a, b) => (b.evidence?.length ?? 0) - (a.evidence?.length ?? 0));
        defaults[slot] = list[0].id;
      }
      setAdoptSelections(defaults);
      setAdoptName(`${workspace.title} · Existing Cast`);
    } catch (error) {
      if (error?.code !== 'AUDIO_CANCELLED') setAdoptError(formatBookQaError(error));
    } finally {
      if (adoptAbortRef.current === controller) adoptAbortRef.current = null;
      setAdoptBusy(false);
    }
  };

  const buildAdoptionPairings = inventory => {
    if (!adoptPreview?.suggestions?.length || !inventory.loaded) return { matched: 0, total: 0, browserBySelection: {} };
    const selectedIds = new Set(Object.values(adoptSelections).filter(Boolean));
    const browserBySelection = {};
    let matched = 0;
    let total = 0;
    for (const sug of adoptPreview.suggestions) {
      if (!selectedIds.has(sug.id)) continue;
      total += 1;
      const res = matchEdgeVoiceToBrowser(sug.profile?.voiceId, sug.channel, inventory);
      if (res.matched && res.identity) {
        matched += 1;
        browserBySelection[sug.id] = {
          identity: res.identity,
          method: 'confirmed',
          providerVoiceId: sug.profile.voiceId
        };
      }
    }
    return { matched, total, browserBySelection };
  };
  const adoptAutoMatchSummary = buildAdoptionPairings(deviceVoices);

  const handleConfirmAdoption = async () => {
    const handle = adoptHandleRef.current;
    const selectedIds = Object.values(adoptSelections).filter(Boolean);
    if (!packageApi?.confirmAdoption || !handle || !selectedIds.length || !adoptName.trim() || adoptBusy) return;
    setAdoptBusy(true);
    setAdoptError(null);
    try {
      const packageId = crypto.randomUUID();
      const actualMatches = adoptAutoMatch && buildAdoptionPairings(readDeviceBrowserVoiceInventory(deviceVoices.loaded));
      const browserBySelection = actualMatches?.matched ? actualMatches.browserBySelection : null;
      const result = await packageApi.confirmAdoption(handle, {
        packageId,
        name: adoptName.trim(),
        selections: selectedIds,
        ...(browserBySelection ? { browserBySelection } : {})
      });
      if (result && result.ok === false) {
        setAdoptError(formatBookQaError(result.error || { message: 'Adoption failed.' }));
        return;
      }
      adoptHandleRef.current = null;
      setAdoptOpen(false);
      setAdoptPreview(null);
      onSelectManagedPackageId?.(packageId);
      const pairedNote = browserBySelection
        ? ` · ${actualMatches.matched} Browser voice${actualMatches.matched === 1 ? '' : 's'} paired for Auto TTS`
        : '';
      setMutationNotice(`Created Audio Package "${adoptName.trim()}" from verified existing recordings${pairedNote} (not auto-activated).`);
      setCovReloadNonce(n => n + 1);
    } catch (error) {
      setAdoptError(formatBookQaError(error));
    } finally {
      setAdoptBusy(false);
    }
  };

  const handleActivateManaged = async () => {
    if (!packageApi || !workspace || !managedRecipe || isTtsOnly) return;
    try {
      await packageApi.updatePlayback(workspace.uid, { packageId: managedRecipe.packageId });
      setMutationNotice(`Activated "${managedRecipe.name}" for playback.`);
    } catch (error) {
      setMutationError(formatBookQaError(error));
    }
  };

  const handleResumeLocalAndActivate = async () => {
    if (!packageApi || !workspace || !managedRecipe) return;
    try {
      await packageApi.resumeLocalAndActivate(workspace.uid, managedRecipe.packageId);
      setMutationNotice(`Switched to Local playback and activated "${managedRecipe.name}".`);
    } catch (error) {
      setMutationError(formatBookQaError(error));
    }
  };

  const handleSelectPackageRow = pkgId => {
    if (pkgId === managedRecipe?.packageId) return;
    const proceed = () => {
      setEditMode(false);
      setDraftMeta(null);
      setCreateMode(null);
      setSelectedSlotKeys(new Set());
      onSelectManagedPackageId?.(pkgId);
    };
    if (isDirty) {
      setPendingTransition({ reason: 'switching inspected package', proceed });
      return;
    }
    proceed();
  };

  const openManagedGenerate = (extra = {}) => {
    if (!managedRecipe || !workspace) return;
    onOpenGenerate?.({
      origin: 'packages',
      packageContext: {
        workspaceUid: workspace.uid,
        packageId: managedRecipe.packageId,
        revision: managedRecipe.revision
      },
      packageName: managedRecipe.name,
      initialMode: 'package',
      ...extra
    });
  };

  const buildSelectedUnionItems = () => {
    const items = [];
    for (const key of selectedSlotKeys) {
      const entry = coverageAnalysis.slotsByKey.get(key);
      if (!entry?.slot) continue;
      const { slot } = entry;
      if (slot.representation === 'main-title') {
        items.push({ heading: 'main-title', channels: [slot.channel], representations: ['main-title'] });
      } else if (slot.segmentId && slot.cardId && slot.cardUid) {
        const card = authoredCards.find(c => c.block.id === slot.cardId);
        const seg = card?.segments.find(s => s.id === slot.segmentId);
        if (seg) {
          items.push({
            cardId: card.block.id,
            cardUid: card.block.uid,
            segmentId: seg.id,
            segmentUid: seg.uid,
            channels: [slot.channel],
            representations: ['split']
          });
        }
      } else if (slot.cardId && slot.cardUid) {
        items.push({
          cardId: slot.cardId,
          cardUid: slot.cardUid,
          channels: [slot.channel],
          representations: [slot.representation]
        });
      }
    }
    return items;
  };

  const handleAutoMatchDraft = () => {
    if (!draftMeta?.draft) return;
    const result = applyAutoMatchBrowserPairings(draftMeta.draft, deviceVoices, { onlyUnpaired: false });
    if (!result.recipe) return;
    setDraftMeta(prev => (prev ? { ...prev, draft: result.recipe } : prev));
    if (result.matchedCount > 0) {
      setMutationNotice(`Auto-matched ${result.matchedCount} role${result.matchedCount === 1 ? '' : 's'} to installed Browser voices${result.unmatchedCount > 0 ? ` (${result.unmatchedCount} unmatched — choose manually or use recordings)` : ''}. Save Package to apply.`);
    } else {
      setMutationNotice('No additional unique installed Browser voice matches found on this device.');
    }
  };

  const applyDraftRoleAssignment = (draft, { roleKey, speakerId, channel, representation }, updater) => {
    if (roleKey === 'heading') {
      const current = draft.heading?.[channel]?.heading ?? null;
      const next = updater(current);
      draft.heading[channel] = next ? { heading: next } : {};
      return;
    }
    if (roleKey === 'narrator') {
      if (!draft.narrator[channel]) draft.narrator[channel] = {};
      const current = draft.narrator[channel][representation] ?? null;
      const next = updater(current);
      if (next) draft.narrator[channel][representation] = next;
      else delete draft.narrator[channel][representation];
      if (representation === 'split' && !narratorSeparateFull[channel]) {
        const full = copyNarratorSplitToFull(workspace, channel, next);
        if (full) draft.narrator[channel].full = full;
        else delete draft.narrator[channel].full;
      }
      return;
    }
    let sp = (draft.speakers || []).find(s => s.speakerId === speakerId);
    const current = sp?.channels?.[channel]?.split ?? null;
    const next = updater(current);
    if (!sp && next) {
      sp = { speakerId, channels: {} };
      draft.speakers.push(sp);
    }
    if (sp) {
      if (!sp.channels[channel]) sp.channels[channel] = {};
      if (next) sp.channels[channel].split = next;
      else delete sp.channels[channel].split;
    }
  };

  const handleRolePickerSelect = pickedProfile => {
    if (!rolePickerReq || !pickedProfile || !workspace) return;
    const { mode, roleKey, speakerId, channel, representation } = rolePickerReq;
    if (roleKey === 'exception') {
      setExcVoiceId(pickedProfile.voiceId);
      setExcRate(pickedProfile.rate ?? 0);
      setExcPitch(pickedProfile.pitch ?? 0);
      setRolePickerReq(null);
      return;
    }
    const compatProfile = buildExactPackageProfile(workspace, channel, representation, pickedProfile);
    if (!compatProfile) {
      setRolePickerReq(null);
      return;
    }
    updateDraft(draft => {
      applyDraftRoleAssignment(draft, { roleKey, speakerId, channel, representation }, current => {
        if (mode === 'package-alternative') {
          if (!current?.profile) return current;
          const primaryKey = getBookRecordedProfileKey(current.profile);
          const pickedKey = getBookRecordedProfileKey(compatProfile);
          const existing = Array.isArray(current.alternatives) ? current.alternatives : [];
          if (!pickedKey || pickedKey === primaryKey || existing.some(a => getBookRecordedProfileKey(a) === pickedKey) || existing.length >= 8) {
            return current;
          }
          return { ...current, alternatives: [...existing, compatProfile] };
        }
        const next = { profile: compatProfile };
        if (current?.browser && current.browser.providerVoiceId === compatProfile.voiceId) {
          next.browser = current.browser;
        }
        if (current?.alternatives?.length) {
          const pickedKey = getBookRecordedProfileKey(compatProfile);
          const kept = current.alternatives.filter(a => getBookRecordedProfileKey(a) !== pickedKey);
          if (kept.length) next.alternatives = kept;
        }
        if (current?.policy) next.policy = current.policy;
        return next;
      });
    });
    setRolePickerReq(null);
  };

  const buildRoleCatalogScope = (roleKey, speakerId, channel) => {
    if (!workspace) return null;
    if (roleKey === 'narrator') return { workspaceId: workspace.id, workspaceUid: workspace.uid, kind: 'paragraph', channels: [channel] };
    if (roleKey === 'speaker' && speakerId) return { workspaceId: workspace.id, workspaceUid: workspace.uid, kind: 'conversation', speakerId, channels: [channel] };
    return { workspaceId: workspace.id, workspaceUid: workspace.uid, channels: [channel] };
  };

  const renderRoleDraftEditor = ({ roleKey, speakerId = null, channel, representation = 'split', title }) => {
    if (!draftMeta?.draft) return null;
    const isMeaning = channel === 'meaning';
    const language = bookAudioLanguage(workspace, channel);
    const channelBrowserVoices = filterBrowserVoicesForChannel(deviceVoices.voices, language);

    const getAssignment = () => {
      if (roleKey === 'heading') return draftMeta.draft.heading?.[channel]?.heading ?? null;
      if (roleKey === 'narrator') return draftMeta.draft.narrator?.[channel]?.[representation] ?? null;
      const sp = (draftMeta.draft.speakers || []).find(s => s.speakerId === speakerId);
      return sp?.channels?.[channel]?.split ?? null;
    };

    const setAssignment = nextVal => {
      updateDraft(draft => {
        applyDraftRoleAssignment(draft, { roleKey, speakerId, channel, representation }, () => nextVal);
      });
    };

    const current = getAssignment();
    const isFollowNarrator = roleKey === 'heading' && current?.mode === 'follow-narrator';
    const narratorHasChannel = Boolean(draftMeta.draft.narrator?.[channel]?.split || draftMeta.draft.narrator?.[channel]?.full);
    const headingMode = isFollowNarrator ? 'follow-narrator' : current?.profile ? 'custom' : 'unassigned';
    const currentVoiceId = current?.profile?.voiceId || '';
    const currentRate = current?.profile?.rate ?? 0;
    const currentPitch = current?.profile?.pitch ?? 0;
    const currentBrowserKey = browserIdentityKey(current?.browser?.identity);
    const alternatives = Array.isArray(current?.alternatives) ? current.alternatives : [];

    const applyProfile = (voiceId, rate, pitch) => {
      if (!voiceId) {
        setAssignment(null);
        return;
      }
      const profile = buildExactPackageProfile(workspace, channel, representation, { voiceId, rate, pitch });
      if (!profile) return;
      const next = { profile };
      if (current?.browser && current.browser.providerVoiceId === profile.voiceId) next.browser = current.browser;
      if (current?.alternatives?.length) {
        const pickedKey = getBookRecordedProfileKey(profile);
        const kept = current.alternatives.filter(a => getBookRecordedProfileKey(a) !== pickedKey);
        if (kept.length) next.alternatives = kept;
      }
      if (current?.policy) next.policy = current.policy;
      setAssignment(next);
    };

    const moveAlternative = (idx, delta) => {
      const target = idx + delta;
      if (!current || target < 0 || target >= alternatives.length) return;
      const copy = [...alternatives];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      setAssignment({ ...current, alternatives: copy });
    };

    const removeAlternative = idx => {
      if (!current) return;
      const nextAlts = alternatives.filter((_, i) => i !== idx);
      const next = { ...current };
      if (nextAlts.length) next.alternatives = nextAlts;
      else delete next.alternatives;
      setAssignment(next);
    };

    const openRolePicker = (mode, opener) => {
      setRolePickerReq({
        mode,
        roleKey,
        speakerId,
        channel,
        representation,
        scopeLabel: title,
        catalogScope: buildRoleCatalogScope(roleKey, speakerId, channel),
        representationFilter: representation === 'heading' ? 'heading' : representation === 'full' ? 'full' : 'split',
        currentPin: current?.profile || null,
        currentPriority: alternatives,
        opener
      });
    };

    const showVoiceControls = !isFollowNarrator && (roleKey !== 'heading' || headingMode === 'custom');

    return (
      <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 p-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">{title}</span>
            <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-black text-slate-600 dark:text-slate-300 shrink-0">
              {formatBookChannelLabel(channel)}
            </span>
          </div>
          {!isFollowNarrator && (
            <button
              type="button"
              data-book-qa-pkg-pick-existing={`${roleKey}${speakerId ? `-${speakerId}` : ''}-${representation}-${channel}`}
              onClick={event => openRolePicker('package-primary', event.currentTarget)}
              className={`min-h-7 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 px-2 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1 shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <FolderSearch className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Pick Existing</span>
            </button>
          )}
        </div>

        {roleKey === 'heading' && (
          <label className="block space-y-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Heading Authority</span>
            <select
              aria-label={`Heading authority ${formatBookChannelLabel(channel)}`}
              data-book-qa-pkg-heading-mode={channel}
              value={headingMode}
              onChange={e => {
                const mode = e.target.value;
                if (mode === 'unassigned') setAssignment(null);
                else if (mode === 'follow-narrator') setAssignment({ mode: 'follow-narrator' });
                else applyProfile(isMeaning ? DEFAULT_EDGE_ID_VOICE_ID : DEFAULT_EDGE_EN_VOICE_ID, 0, 0);
              }}
              className={SELECT_CLASS}
            >
              <option value="custom">Concrete Heading Profile (Independent of Narrator)</option>
              <option value="follow-narrator">Follow Package Narrator</option>
              <option value="unassigned">Unassigned</option>
            </select>
            {isFollowNarrator && !narratorHasChannel && (
              <p
                data-book-qa-pkg-heading-unassigned={channel}
                className="text-[10px] font-semibold text-amber-700 dark:text-amber-300"
              >
                Linked Narrator ({formatBookChannelLabel(channel)}) is currently Unassigned — Heading will resolve as Unassigned until Narrator is assigned or you pick a Concrete Heading Profile.
              </p>
            )}
            {headingMode === 'unassigned' && (
              <p
                data-book-qa-pkg-heading-unassigned={channel}
                className="text-[10px] text-slate-500 dark:text-slate-400"
              >
                No heading recording voice assigned for {formatBookChannelLabel(channel)}. Choose Concrete Heading Profile or Follow Package Narrator above, or use Pick Existing.
              </p>
            )}
          </label>
        )}

        {showVoiceControls && (
          <>
            <label className="block space-y-1">
              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Primary Recording Voice</span>
              <select
                aria-label={`${title} ${formatBookChannelLabel(channel)} Edge voice`}
                data-book-qa-pkg-role-voice={`${roleKey}${speakerId ? `-${speakerId}` : ''}-${representation}-${channel}`}
                value={currentVoiceId}
                onChange={e => applyProfile(e.target.value, currentRate, currentPitch)}
                className={SELECT_CLASS}
              >
                <option value="">— Unassigned (leave empty) —</option>
                <EdgeVoiceOptgroups voices={edgeVoices} language={isMeaning ? 'id' : 'en'} selectedVoiceId={currentVoiceId} />
              </select>
            </label>

            {roleKey === 'narrator' && representation === 'split' && (
              <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  data-book-qa-pkg-narrator-same-full={channel}
                  checked={!narratorSeparateFull[channel]}
                  disabled={narratorSeparateFull[channel] && !current?.profile}
                  onChange={e => {
                    const useSame = e.target.checked;
                    setNarratorSeparateFull(prev => ({ ...prev, [channel]: !useSame }));
                    if (useSame && current?.profile) {
                      updateDraft(draft => {
                        const full = copyNarratorSplitToFull(workspace, channel, current);
                        if (full) draft.narrator[channel].full = full;
                      });
                    }
                  }}
                  className="rounded accent-indigo-600"
                />
                <span>Full Paragraph Card uses same voice as Split</span>
              </label>
            )}

            {current?.profile && (
              <>
                <details className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
                  <summary className="cursor-pointer text-[10px] font-bold text-slate-600 dark:text-slate-300 select-none">
                    Render Fine-Tuning ({formatSignedPercent(currentRate)} / {formatSignedHz(currentPitch)})
                  </summary>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="text-[10px] text-slate-600 dark:text-slate-300 space-y-0.5">
                      <span>Render Rate ({formatSignedPercent(currentRate)})</span>
                      <input
                        type="range"
                        min={-50}
                        max={50}
                        step={5}
                        value={currentRate}
                        onChange={e => applyProfile(currentVoiceId, Number(e.target.value), currentPitch)}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                    <label className="text-[10px] text-slate-600 dark:text-slate-300 space-y-0.5">
                      <span>Render Pitch ({formatSignedHz(currentPitch)})</span>
                      <input
                        type="range"
                        min={-20}
                        max={20}
                        step={2}
                        value={currentPitch}
                        onChange={e => applyProfile(currentVoiceId, currentRate, Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                    </label>
                  </div>
                </details>

                {/* Ordered Alternative Local Recordings (0..8) */}
                <div
                  data-book-qa-pkg-alternatives={`${roleKey}${speakerId ? `-${speakerId}` : ''}-${representation}-${channel}`}
                  className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-800/30 p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      Alternative Local Recordings ({alternatives.length}/8)
                    </span>
                    <button
                      type="button"
                      disabled={alternatives.length >= 8}
                      data-book-qa-pkg-add-alt={`${roleKey}${speakerId ? `-${speakerId}` : ''}-${representation}-${channel}`}
                      onClick={event => openRolePicker('package-alternative', event.currentTarget)}
                      className={`min-h-6 rounded border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 px-2 text-[10px] font-bold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Add Existing</span>
                    </button>
                  </div>
                  {alternatives.length > 0 ? (
                    <ul className="space-y-1">
                      {alternatives.map((alt, idx) => (
                        <li
                          key={getBookRecordedProfileKey(alt) || idx}
                          className="flex items-center justify-between gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[10px]"
                        >
                          <span className="min-w-0 flex-1 truncate font-medium text-slate-700 dark:text-slate-200">
                            <span className="font-mono text-slate-400 mr-1">{idx + 1}.</span>
                            {formatRecordedProfileSummary(alt, edgeVoices)}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              aria-label={`Move alternative ${idx + 1} up`}
                              onClick={() => moveAlternative(idx, -1)}
                              className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-indigo-600 disabled:opacity-35"
                            >
                              <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === alternatives.length - 1}
                              aria-label={`Move alternative ${idx + 1} down`}
                              onClick={() => moveAlternative(idx, 1)}
                              className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-indigo-600 disabled:opacity-35"
                            >
                              <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove alternative ${idx + 1}`}
                              onClick={() => removeAlternative(idx)}
                              className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-red-600"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Optional backup recordings played in order when Alternative Local fallback is enabled.
                    </p>
                  )}
                </div>

                {/* Confirmed Browser Identity Pairing for Auto TTS */}
                <label className="block space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Paired Browser Voice (for Auto TTS fallback)
                  </span>
                  <select
                    aria-label={`${title} ${formatBookChannelLabel(channel)} confirmed browser voice`}
                    data-book-qa-pkg-role-browser={`${roleKey}${speakerId ? `-${speakerId}` : ''}-${representation}-${channel}`}
                    value={currentBrowserKey}
                    onChange={e => {
                      const val = e.target.value;
                      const picked = channelBrowserVoices.find(v => browserIdentityKey(toPlainBrowserIdentity(v)) === val);
                      const next = { ...current };
                      if (picked) {
                        next.browser = {
                          identity: toPlainBrowserIdentity(picked),
                          method: 'confirmed',
                          providerVoiceId: current.profile.voiceId
                        };
                      } else {
                        delete next.browser;
                      }
                      setAssignment(next);
                    }}
                    className={SELECT_CLASS}
                  >
                    <option value="">None (Auto TTS Unavailable on missing exact)</option>
                    {current?.browser?.identity && !channelBrowserVoices.some(v => browserIdentityKey(toPlainBrowserIdentity(v)) === currentBrowserKey) && (
                      <option value={currentBrowserKey}>
                        Saved: {current.browser.identity.name} ({current.browser.identity.lang}) — Unavailable on this device
                      </option>
                    )}
                    {channelBrowserVoices.map(v => {
                      const id = toPlainBrowserIdentity(v);
                      const k = browserIdentityKey(id);
                      return (
                        <option key={k} value={k}>
                          {v.name} ({v.lang})
                        </option>
                      );
                    })}
                  </select>
                </label>
              </>
            )}
          </>
        )}
      </div>
    );
  };

  if (!workspace || !packageApi) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Connect to an authorized Book QA v2 Workspace to manage Audio Packages.
      </div>
    );
  }

  const isManagedActive = Boolean(managedRecipe && activeAudioPackage && managedRecipe.packageId === activeAudioPackage.packageId);

  return (
    <div data-book-qa-packages-panel="true" className="space-y-4">
      {rolePickerReq && (
        <BookQaExactProfilePicker
          open
          mode={rolePickerReq.mode}
          scopeLabel={rolePickerReq.scopeLabel}
          channel={rolePickerReq.channel}
          connection={connection}
          workspace={workspace}
          catalogScope={rolePickerReq.catalogScope}
          optionsFor={optionsFor}
          edgeVoices={edgeVoices}
          currentPin={rolePickerReq.currentPin}
          currentPriority={rolePickerReq.currentPriority}
          packageContext={managedRecipe ? {
            workspaceUid: workspace.uid,
            packageId: managedRecipe.packageId,
            revision: managedRecipe.revision
          } : null}
          representationFilter={rolePickerReq.representationFilter}
          onSelectProfile={handleRolePickerSelect}
          onRefreshLibrary={onBookQaRefresh}
          opener={rolePickerReq.opener}
          onClose={() => setRolePickerReq(null)}
        />
      )}
      {/* Unsaved Draft Guard Dialog Banner */}
      {pendingTransition && (
        <div
          role="alertdialog"
          aria-label="Unsaved package recipe draft"
          data-book-qa-pkg-dirty-guard="true"
          className="rounded-xl border-2 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 p-3 text-xs text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2"
        >
          <p className="font-bold">
            You have unsaved recipe edits in “{draftMeta?.draft?.name}”. Save or discard before {pendingTransition.reason}?
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={async () => {
                const saved = await handleSaveEdit();
                if (saved) {
                  const fn = pendingTransition.proceed;
                  setPendingTransition(null);
                  fn?.();
                }
              }}
              className={`min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 text-[11px] font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Save &amp; Continue
            </button>
            <button
              type="button"
              data-book-qa-pkg-dirty-discard="true"
              onClick={() => {
                const fn = pendingTransition.proceed;
                handleDiscardEdit();
                fn?.();
              }}
              className={`min-h-8 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 text-[11px] font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Discard Draft
            </button>
            <button
              type="button"
              onClick={() => setPendingTransition(null)}
              className={`min-h-8 rounded-lg px-2 text-[11px] font-semibold underline ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Stay
            </button>
          </div>
        </div>
      )}

      {/* Error / Status Banners */}
      {mutationError && (
        <div
          role="alert"
          data-book-qa-pkg-error={mutationError.code || 'ERROR'}
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-xs text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">{mutationError.code || 'Package Error'}</p>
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
              className={`min-h-8 rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh Library</span>
            </button>
          )}
        </div>
      )}

      <BookQaSaveStatus
        pending={mutationBusy}
        notice={mutationError ? '' : mutationNotice}
        onDismiss={() => setMutationNotice('')}
        data-book-qa-pkg-status={mutationNotice && !mutationError ? 'true' : undefined}
      />

      {/* Top Action Bar & Create Flows */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Package className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>Audio Packages ({packages.length}/16)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Named Workspace recipes referencing verified audio profiles (zero copied bytes). Selecting a package here inspects or edits it without changing active playback.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={controlsDisabled || packages.length >= 16}
              data-book-qa-pkg-create-current="true"
              onClick={() => {
                setCreateMode('current');
                setNameInput(`${workspace.title} Cast`);
              }}
              className={`min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>From Current Settings</span>
            </button>
            <button
              type="button"
              disabled={controlsDisabled || packages.length >= 16}
              data-book-qa-pkg-create-existing="true"
              onClick={() => { void handlePreviewAdoption(); }}
              className={`min-h-8 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 px-2.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create from Existing</span>
            </button>
            <button
              type="button"
              disabled={controlsDisabled || packages.length >= 16}
              data-book-qa-pkg-create-empty="true"
              onClick={() => {
                setCreateMode('empty');
                setNameInput('Empty Package Draft');
              }}
              className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              + Empty Recipe
            </button>
          </div>
        </div>

        {/* Inline Create / Rename / Duplicate / Delete Form */}
        {createMode && (
          <div
            data-book-qa-pkg-action-form={createMode}
            className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex flex-wrap items-end gap-2"
          >
            {createMode === 'delete' ? (
              <>
                <p className="text-xs font-semibold text-red-800 dark:text-red-200 flex-1 min-w-[200px]">
                  Delete recipe “{managedRecipe?.name}”? Stored audio recordings are never deleted.
                  {isManagedActive ? ' Active playback will clear to no-package A4 defaults.' : ''}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-confirm-delete="true"
                    onClick={() => { void handleDeletePackage(); }}
                    className={`min-h-8 rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Confirm Delete Recipe
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode(null)}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex-1 min-w-[200px] space-y-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                      {createMode === 'current' ? 'New Audio Package Name (captures current Workspace recording targets)'
                        : createMode === 'empty' ? 'New Blank Package Name (incomplete roles remain Unassigned)'
                          : createMode === 'rename' ? `Rename "${managedRecipe?.name}"`
                            : `Duplicate "${managedRecipe?.name}" as`}
                    </span>
                    <input
                      type="text"
                      maxLength={128}
                      data-book-qa-pkg-name-input="true"
                      value={nameInput}
                      onChange={e => setNameInput(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </label>
                  {createMode === 'current' && (
                    <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-book-qa-pkg-create-automatch="true"
                        checked={createAutoMatch}
                        onChange={e => setCreateAutoMatch(e.target.checked)}
                        className="rounded accent-indigo-600"
                      />
                      <span>Auto-pair installed Browser voices for Auto TTS (when uniquely matched on this device)</span>
                    </label>
                  )}
                  <MatchedBrowserVoices pairs={createPairingPreview} />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={controlsDisabled || !nameInput.trim()}
                    data-book-qa-pkg-form-submit="true"
                    onClick={() => {
                      if (createMode === 'current' || createMode === 'empty') void handleCreatePackage(createMode);
                      else if (createMode === 'rename') void handleRenamePackage();
                      else if (createMode === 'duplicate') void handleDuplicatePackage();
                    }}
                    className={`min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode(null)}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Create from Existing (Adoption Preview & Explicit Confirmation) */}
        {adoptOpen && (
          <div
            data-book-qa-pkg-adopt-panel="true"
            className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-black text-emerald-900 dark:text-emerald-100">
                Create Package from Existing Verified Recordings
              </h4>
              <button
                type="button"
                onClick={() => { adoptAbortRef.current?.abort(); setAdoptOpen(false); }}
                className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 underline"
              >
                Close
              </button>
            </div>
            {adoptBusy && !adoptPreview && (
              <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Scanning verified stored recordings…</span>
              </p>
            )}
            {adoptError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-300 font-semibold">{adoptError.message}</p>
            )}
            {adoptPreview && (
              <>
                {adoptPreview.suggestions.length === 0 ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    No verified stored recordings found in this Workspace yet. Generate recordings first or create a package from current settings.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">New Audio Package Name</span>
                      <input
                        type="text"
                        maxLength={128}
                        data-book-qa-adopt-name="true"
                        value={adoptName}
                        onChange={e => setAdoptName(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </label>
                    <div className="space-y-2 max-h-64 overflow-y-auto overscroll-contain pr-0.5">
                      {(() => {
                        const slotMap = adoptPreview.suggestions.reduce((map, s) => {
                          const arr = map.get(s.slot) || [];
                          arr.push(s);
                          map.set(s.slot, arr);
                          return map;
                        }, new Map());
                        const groups = [
                          { id: 'narrator', title: 'Narrator', entries: [] },
                          { id: 'speaker', title: 'Speakers', entries: [] },
                          { id: 'heading', title: 'Title & Headings', entries: [] }
                        ];
                        for (const entry of slotMap.entries()) {
                          const role = entry[1][0]?.role;
                          const target = groups.find(g => g.id === role) || groups[2];
                          target.entries.push(entry);
                        }
                        return groups.filter(g => g.entries.length > 0).map(group => (
                          <div key={group.id} className="space-y-1.5">
                            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                              {group.title}
                            </p>
                            {group.entries.map(([slot, list]) => {
                              const first = list[0];
                              const spLabel = first.speakerId ? (speakers.find(sp => sp.id === first.speakerId)?.label || first.speakerId) : (first.role === 'narrator' ? 'Narrator' : 'Headings');
                              const repLabel = first.representation === 'full' ? 'Full Paragraph' : first.representation === 'heading' ? 'Heading' : 'Split Sentences';
                              return (
                                <div key={slot} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 space-y-1">
                                  <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                                    {spLabel} · {formatBookChannelLabel(first.channel)} · {repLabel}
                                  </p>
                                  <div className="space-y-1">
                                    {list.map(sug => (
                                      <label key={sug.id} className="flex items-center gap-2 text-[11px] cursor-pointer">
                                        <input
                                          type="radio"
                                          name={`adopt-${slot}`}
                                          checked={adoptSelections[slot] === sug.id}
                                          onChange={() => setAdoptSelections(prev => ({ ...prev, [slot]: sug.id }))}
                                        />
                                        <span className="font-semibold">{formatRecordedProfileSummary(sug.profile, edgeVoices)}</span>
                                        <span className="text-[10px] text-emerald-700 dark:text-emerald-300">
                                          ({sug.evidence?.length ?? 0} verified clip{sug.evidence?.length === 1 ? '' : 's'})
                                        </span>
                                      </label>
                                    ))}
                                    <label className="flex items-center gap-2 text-[11px] text-slate-500 cursor-pointer">
                                      <input
                                        type="radio"
                                        name={`adopt-${slot}`}
                                        checked={!adoptSelections[slot]}
                                        onChange={() => setAdoptSelections(prev => { const next = { ...prev }; delete next[slot]; return next; })}
                                      />
                                      <span>Leave Unassigned</span>
                                    </label>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ));
                      })()}
                    </div>
                    <label className="flex items-center gap-2 rounded-lg border border-indigo-200/80 dark:border-indigo-800/80 bg-white/80 dark:bg-slate-900/60 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-book-qa-adopt-automatch="true"
                        checked={adoptAutoMatch}
                        onChange={e => setAdoptAutoMatch(e.target.checked)}
                        className="rounded accent-indigo-600"
                      />
                      <span>
                        Auto-pair installed Browser voices for Auto TTS{' '}
                        <strong className="text-indigo-700 dark:text-indigo-300">
                          ({deviceVoices.loaded
                            ? `${adoptAutoMatchSummary.matched}/${adoptAutoMatchSummary.total} selected role${adoptAutoMatchSummary.total === 1 ? '' : 's'} matched on this device`
                            : 'checking installed voices…'})
                        </strong>
                      </span>
                    </label>
                    {adoptAutoMatch && <MatchedBrowserVoices pairs={Object.values(adoptAutoMatchSummary.browserBySelection).map(
                      pair => ({ edgeVoiceId: pair.providerVoiceId, browserName: pair.identity.name }))} />}
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={adoptBusy || !adoptName.trim() || Object.values(adoptSelections).filter(Boolean).length === 0}
                        data-book-qa-adopt-confirm="true"
                        onClick={() => { void handleConfirmAdoption(); }}
                        className={`min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-xs font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        Confirm &amp; Create Package
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Named Package List */}
        {packages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-1">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No Audio Packages in this Workspace yet</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Standard A4 Book audio settings remain active until you create and activate a package.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2" data-book-qa-pkg-list="true">
            {packages.map(pkg => {
              const isManaged = managedRecipe?.packageId === pkg.packageId;
              const isActive = activeAudioPackage?.packageId === pkg.packageId;
              return (
                <button
                  key={pkg.packageId}
                  type="button"
                  data-book-qa-pkg-item={pkg.packageId}
                  aria-current={isManaged ? 'true' : undefined}
                  onClick={() => handleSelectPackageRow(pkg.packageId)}
                  className={`rounded-xl border p-3 text-left transition-colors space-y-1.5 ${SHARED_CONTROL_TOKENS.focusRing} ${
                    isManaged
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{pkg.name}</span>
                    <span className="shrink-0 rounded bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
                      v{pkg.revision}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {isActive && (
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold inline-flex items-center gap-1 ${
                        isTtsOnly
                          ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          : 'bg-indigo-600 text-white'
                      }`}>
                        {isTtsOnly ? <Lock className="w-2.5 h-2.5" aria-hidden="true" /> : <Play className="w-2.5 h-2.5" aria-hidden="true" />}
                        <span>{isTtsOnly ? 'Retained (Locked)' : 'Active Playback'}</span>
                      </span>
                    )}
                    {isManaged && (
                      <span className="rounded-full bg-indigo-100 dark:bg-indigo-900/60 px-2 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-200">
                        Inspecting
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[9px] font-semibold text-slate-600 dark:text-slate-300">
                      {formatPackagePolicyLabel(pkg.policy)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Managed Package Detail, Explicit Edit Mode & Verified Coverage */}
      {managedRecipe && (
        <section
          data-book-qa-pkg-detail={managedRecipe.packageId}
          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 p-4 space-y-4"
        >
          {/* Independent Playback vs Management Notice */}
          {(!isManagedActive || isTtsOnly) && (
            <div
              data-book-qa-pkg-activation-banner="true"
              className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-indigo-950 dark:text-indigo-100">
                Inspecting <strong>{managedRecipe.name}</strong>. Active Playback:{' '}
                <strong>{activeAudioPackage ? activeAudioPackage.name : 'None (A4 Default)'}</strong>
                {isTtsOnly ? ' (locked & inactive in Browser TTS Only)' : ''}.
              </span>
              <div className="flex items-center gap-1.5">
                {!isManagedActive && !isTtsOnly && (
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-activate-btn="true"
                    onClick={handleActivateManaged}
                    className={`min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[11px] font-bold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Set Active for Playback</span>
                  </button>
                )}
                {isTtsOnly && (
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-resume-activate="true"
                    onClick={handleResumeLocalAndActivate}
                    className={`min-h-8 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-2.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Unlock className="w-3 h-3" aria-hidden="true" />
                    <span>Resume Local &amp; Activate</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Package Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/80 pb-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-black text-slate-900 dark:text-white">{managedRecipe.name}</h4>
                <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  rev #{managedRecipe.revision}
                </span>
                {isDirty && (
                  <span
                    data-book-qa-pkg-modified-badge="true"
                    className="rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200"
                  >
                    Modified (Unsaved)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Default missing policy: <strong>{formatPackagePolicyLabel(managedRecipe.policy)}</strong> · {managedRecipe.exceptions.length} sparse exception{managedRecipe.exceptions.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {editMode ? (
                <>
                  <button
                    type="button"
                    disabled={controlsDisabled || !isDirty}
                    data-book-qa-pkg-save-btn="true"
                    onClick={() => { void handleSaveEdit(); }}
                    className={`min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save Recipe</span>
                  </button>
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-discard-btn="true"
                    onClick={handleDiscardEdit}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Discard</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-edit-btn="true"
                    onClick={() => handleEnterEdit()}
                    className={`min-h-8 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Package</span>
                  </button>
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-rename-btn="true"
                    onClick={() => { setCreateMode('rename'); setNameInput(managedRecipe.name); }}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    disabled={controlsDisabled || packages.length >= 16}
                    data-book-qa-pkg-duplicate-btn="true"
                    onClick={() => { setCreateMode('duplicate'); setNameInput(`${managedRecipe.name} (Copy)`); }}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-delete-btn="true"
                    onClick={() => setCreateMode('delete')}
                    className={`min-h-8 rounded-lg border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 px-2.5 text-[11px] font-semibold text-red-700 dark:text-red-300 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* EXPLICIT EDIT MODE FORM (Compact Role Tabs + Pick Existing + Alternatives + Auto-Match) */}
          {editMode && draftMeta?.draft && (
            <div
              data-book-qa-pkg-edit-form="true"
              className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-950/15 p-3.5 space-y-3.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Package Name</span>
                  <input
                    type="text"
                    maxLength={128}
                    data-book-qa-pkg-edit-name="true"
                    value={draftMeta.draft.name}
                    onChange={e => updateDraft(d => { d.name = e.target.value; })}
                    className={INPUT_CLASS}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Default Missing Policy</span>
                  <select
                    aria-label="Default missing policy"
                    data-book-qa-pkg-edit-policy="true"
                    value={policyToSelectId(draftMeta.draft.policy)}
                    onChange={e => {
                      const opt = POLICY_OPTIONS.find(o => o.id === e.target.value);
                      if (opt) updateDraft(d => { d.policy = opt.value; });
                    }}
                    className={SELECT_CLASS}
                  >
                    {POLICY_OPTIONS.map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Compact Role Tabs + 1-Click Auto-Match Installed Voices */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-indigo-200/70 dark:border-indigo-800/70 py-2">
                <div role="tablist" aria-label="Package role editor sections" className="flex flex-wrap items-center gap-1">
                  {[
                    ...(['paragraph', 'mixed'].includes(workspace.documentType) ? [{ id: 'narrator', label: 'Narrator' }] : []),
                    ...(speakers.length > 0 ? [{ id: 'speakers', label: `Speakers (${speakers.length})` }] : []),
                    { id: 'headings', label: 'Title & Headings' },
                    { id: 'exceptions', label: `Card Exceptions (${draftMeta.draft.exceptions.length})` }
                  ].map(tab => {
                    const active = editRoleTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-book-qa-pkg-edit-role-tab={tab.id}
                        onClick={() => setEditRoleTab(tab.id)}
                        className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={!deviceVoices.loaded}
                  data-book-qa-pkg-auto-match-btn="true"
                  onClick={handleAutoMatchDraft}
                  title="Pair each assigned Edge voice with its uniquely matched installed Browser voice for Auto TTS"
                  className={`min-h-8 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 px-2.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Auto-Match Installed Voices</span>
                </button>
              </div>

              {/* Role Tab Content: Narrator */}
              {editRoleTab === 'narrator' && ['paragraph', 'mixed'].includes(workspace.documentType) && (
                <div className="space-y-2.5">
                  <BookQaBilingualColumns
                    ariaLabel="Narrator split profiles"
                    enContent={renderRoleDraftEditor({ roleKey: 'narrator', channel: 'text', representation: 'split', title: 'Narrator · Split Sentences' })}
                    idContent={renderRoleDraftEditor({ roleKey: 'narrator', channel: 'meaning', representation: 'split', title: 'Narrator · Split Sentences' })}
                  />
                  {(narratorSeparateFull.text || narratorSeparateFull.meaning) && (
                    <BookQaBilingualColumns
                      ariaLabel="Narrator full paragraph profiles"
                      enContent={narratorSeparateFull.text
                        ? renderRoleDraftEditor({ roleKey: 'narrator', channel: 'text', representation: 'full', title: 'Narrator · Full Paragraph Card' })
                        : <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-3 text-[11px] text-slate-500 dark:text-slate-400">EN Full Paragraph Card follows Split Narrator.</div>}
                      idContent={narratorSeparateFull.meaning
                        ? renderRoleDraftEditor({ roleKey: 'narrator', channel: 'meaning', representation: 'full', title: 'Narrator · Full Paragraph Card' })
                        : <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-3 text-[11px] text-slate-500 dark:text-slate-400">ID Full Paragraph Card follows Split Narrator.</div>}
                    />
                  )}
                </div>
              )}

              {/* Role Tab Content: Speakers */}
              {editRoleTab === 'speakers' && speakers.length > 0 && (
                <div className="space-y-2.5">
                  {speakers.map(sp => (
                    <BookQaBilingualColumns
                      key={sp.id}
                      ariaLabel={`${sp.label} profiles`}
                      enContent={renderRoleDraftEditor({ roleKey: 'speaker', speakerId: sp.id, channel: 'text', representation: 'split', title: `Speaker · ${sp.label}` })}
                      idContent={renderRoleDraftEditor({ roleKey: 'speaker', speakerId: sp.id, channel: 'meaning', representation: 'split', title: `Speaker · ${sp.label}` })}
                    />
                  ))}
                </div>
              )}

              {/* Role Tab Content: Title & Headings */}
              {editRoleTab === 'headings' && (
                <div className="space-y-2">
                  <BookQaBilingualColumns
                    ariaLabel="Heading role profiles"
                    enContent={renderRoleDraftEditor({ roleKey: 'heading', channel: 'text', representation: 'heading', title: 'Main Title & Card Headings' })}
                    idContent={renderRoleDraftEditor({ roleKey: 'heading', channel: 'meaning', representation: 'heading', title: 'Main Title & Card Headings' })}
                  />
                </div>
              )}

              {/* Role Tab Content: Sparse Content Exceptions (Explicit Draft Only — RF08) */}
              {editRoleTab === 'exceptions' && (
              <div className="space-y-2">
                <h5 className="text-xs font-black text-slate-900 dark:text-white">
                  Card &amp; Sentence Exceptions ({draftMeta.draft.exceptions.length})
                </h5>
                {draftMeta.draft.exceptions.length > 0 && (
                  <ul className="space-y-1">
                    {draftMeta.draft.exceptions.map((ex, idx) => {
                      const card = authoredCards.find(c => c.block.id === ex.cardId && c.block.uid === ex.cardUid);
                      const staleOwner = !card || (ex.segmentId && !card.segments.some(s => s.id === ex.segmentId && s.uid === ex.segmentUid));
                      return (
                        <li key={idx} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span>
                            <strong>{card?.title || ex.cardId}</strong>
                            {ex.segmentId ? ` · Sentence` : ex.speakerId ? ` · ${speakers.find(s => s.id === ex.speakerId)?.label || ex.speakerId}` : ''}
                            {' · '}{formatBookChannelLabel(ex.channel)} ({ex.representation}) → {formatRecordedProfileSummary(ex.assignment?.profile, edgeVoices)}
                            {staleOwner && <span className="ml-1.5 rounded bg-amber-100 text-amber-800 px-1.5 py-0.25 text-[9px] font-bold">Stale owner</span>}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateDraft(d => { d.exceptions.splice(idx, 1); })}
                            className="text-[10px] font-bold text-red-600 hover:underline"
                          >
                            {staleOwner ? 'Prune' : 'Remove'}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {authoredCards.length > 0 && (
                  <div data-book-qa-package-exception-editor="true" className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-900/50 p-2.5 grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">Card</span>
                      <select
                        value={excCardId || authoredCards[0].block.id}
                        onChange={e => { setExcCardId(e.target.value); setExcSegmentId(''); setExcSpeakerId(''); setExcRep('split'); }}
                        className={SELECT_CLASS}
                      >
                        {authoredCards.map(c => <option key={c.block.id} value={c.block.id}>{c.title}</option>)}
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">Channel</span>
                      <select
                        value={excChannel}
                        onChange={e => {
                          const ch = e.target.value;
                          setExcChannel(ch);
                          setExcVoiceId(ch === 'meaning' ? DEFAULT_EDGE_ID_VOICE_ID : DEFAULT_EDGE_EN_VOICE_ID);
                        }}
                        className={SELECT_CLASS}
                      >
                        <option value="text">EN</option>
                        <option value="meaning">ID</option>
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">Scope</span>
                      <select value={excRep} onChange={e => { setExcRep(e.target.value); setExcSpeakerId(''); }} className={SELECT_CLASS}>
                        <option value="split">Card Split</option>
                        <option value="sentence">Sentence Split</option>
                        <option value="heading">Card Heading</option>
                        {(authoredCards.find(item => item.block.id === excCardId) ?? authoredCards[0]).block.blockType === 'paragraph'
                          && <option value="full">Full Paragraph Card</option>}
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">Edge Voice</span>
                      <select value={excVoiceId} onChange={e => setExcVoiceId(e.target.value)} className={SELECT_CLASS}>
                        <EdgeVoiceOptgroups voices={edgeVoices} language={excChannel === 'meaning' ? 'id' : 'en'} selectedVoiceId={excVoiceId} />
                      </select>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-book-qa-pkg-exc-pick-existing="true"
                        onClick={event => {
                          const card = authoredCards.find(c => c.block.id === (excCardId || authoredCards[0].block.id));
                          if (!card) return;
                          const seg = excRep === 'sentence' ? card.segments.find(s => s.id === excSegmentId) : null;
                          setRolePickerReq({
                            mode: 'package-primary',
                            roleKey: 'exception',
                            speakerId: excSpeakerId || null,
                            channel: excChannel,
                            representation: excRep === 'sentence' ? 'split' : excRep,
                            scopeLabel: `${card.title} Exception`,
                            catalogScope: {
                              workspaceId: workspace.id,
                              workspaceUid: workspace.uid,
                              cardId: card.block.id,
                              cardUid: card.block.uid,
                              ...(seg ? { segmentId: seg.id, segmentUid: seg.uid } : {}),
                              ...(excSpeakerId ? { speakerId: excSpeakerId } : {}),
                              channels: [excChannel]
                            },
                            representationFilter: excRep === 'heading' ? 'heading' : excRep === 'full' ? 'full' : 'split',
                            currentPin: buildExactPackageProfile(workspace, excChannel, excRep === 'sentence' ? 'split' : excRep, { voiceId: excVoiceId, rate: excRate, pitch: excPitch }),
                            currentPriority: [],
                            opener: event.currentTarget
                          });
                        }}
                        className={`min-h-8 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        Pick Existing
                      </button>
                      <button
                        type="button"
                        data-book-qa-pkg-add-exception="true"
                        onClick={() => {
                          const card = authoredCards.find(c => c.block.id === (excCardId || authoredCards[0].block.id));
                          if (!card) return;
                          const rep = excRep === 'sentence' ? 'split' : excRep;
                          const profile = buildExactPackageProfile(workspace, excChannel, rep, { voiceId: excVoiceId, rate: excRate, pitch: excPitch });
                          if (!profile) return;
                          const ex = {
                            cardId: card.block.id,
                            cardUid: card.block.uid,
                            channel: excChannel,
                            representation: rep,
                            assignment: { profile }
                          };
                          if (excRep === 'sentence') {
                            const seg = card.segments.find(s => s.id === excSegmentId);
                            const unit = seg && card.units.find(u => u.id === seg.unitId);
                            if (!seg || !unit) return;
                            ex.unitId = unit.id;
                            ex.unitUid = unit.uid;
                            ex.segmentId = seg.id;
                            ex.segmentUid = seg.uid;
                          } else if (rep === 'split' && card.block.blockType === 'conversation' && excSpeakerId) {
                            ex.speakerId = excSpeakerId;
                          }
                          updateDraft(d => {
                            d.exceptions = d.exceptions.filter(item => !(
                              item.cardId === ex.cardId && item.channel === ex.channel && item.representation === ex.representation
                              && (item.segmentId ?? null) === (ex.segmentId ?? null) && (item.speakerId ?? null) === (ex.speakerId ?? null)
                            ));
                            d.exceptions.push(ex);
                          });
                        }}
                        className={`min-h-8 flex-1 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        + Add
                      </button>
                    </div>
                    {excRep === 'sentence' && <label className="space-y-0.5 sm:col-span-2">
                      <span className="text-[10px] font-semibold text-slate-500">Sentence</span>
                      <select value={excSegmentId} onChange={e => setExcSegmentId(e.target.value)} className={SELECT_CLASS}>
                        <option value="">Select a Sentence</option>
                        {(authoredCards.find(item => item.block.id === excCardId) ?? authoredCards[0]).segments.map(segment =>
                          <option key={segment.uid} value={segment.id}>{segment[excChannel] || segment.text || segment.meaning}</option>)}
                      </select>
                    </label>}
                    {excRep === 'split' && (authoredCards.find(item => item.block.id === excCardId) ?? authoredCards[0]).block.blockType === 'conversation'
                      && <label className="space-y-0.5">
                        <span className="text-[10px] font-semibold text-slate-500">Speaker</span>
                        <select value={excSpeakerId} onChange={e => setExcSpeakerId(e.target.value)} className={SELECT_CLASS}>
                          <option value="">All Speakers</option>
                          {speakers.map(speaker => <option key={speaker.id} value={speaker.id}>{speaker.label}</option>)}
                        </select>
                      </label>}
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">Render rate (%)</span>
                      <input type="number" min="-50" max="50" value={excRate} onChange={e => setExcRate(Number(e.target.value))} className={INPUT_CLASS} />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500">Pitch (Hz)</span>
                      <input type="number" min="-20" max="20" value={excPitch} onChange={e => setExcPitch(Number(e.target.value))} className={INPUT_CLASS} />
                    </label>
                  </div>
                )}
              </div>
              )}
            </div>
          )}

          {/* SEPARATED VERIFIED EXACT COVERAGE VS PREDICTED PLAYABILITY (§06, C2-03) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-black text-slate-900 dark:text-white">
                Verified Package Coverage vs. Predicted Playability
              </h5>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={covLoading}
                  onClick={() => setCovReloadNonce(n => n + 1)}
                  className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <RefreshCcw className={`w-3 h-3 ${covLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Reverify</span>
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled}
                  data-book-qa-pkg-complete-all="true"
                  onClick={() => openManagedGenerate({ initialScopeMode: 'workspace' })}
                  className={`min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-[11px] font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Complete Missing ({coverageCount(coverageAnalysis.missingOrStale + coverageAnalysis.blockedOrRepair)})</span>
                </button>
                {coverageAnalysis.missingNoUsableTtsItems.length > 0 && (
                  <button
                    type="button"
                    disabled={controlsDisabled}
                    data-book-qa-pkg-complete-no-tts="true"
                    onClick={() => openManagedGenerate({
                      selectedItems: coverageAnalysis.missingNoUsableTtsItems,
                      selectionLabel: `Missing Without Usable Device TTS (${coverageAnalysis.missingNoUsableTtsItems.length})`
                    })}
                    className={`min-h-8 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 text-[11px] font-bold text-amber-800 dark:text-amber-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Missing w/o Usable TTS ({coverageAnalysis.missingNoUsableTtsItems.length})
                  </button>
                )}
              </div>
            </div>

            {covError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/35 dark:text-red-200">
                {covError.message}
              </p>
            )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" aria-busy={covLoading}>
                <div
                  data-book-qa-pkg-exact-coverage="true"
                  className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3 space-y-1.5"
                >
                  <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Exact Recording Coverage (Verified Native Bytes)
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200 px-2 py-0.5">
                      Split Exact: {coverageCount(coverageAnalysis.exactReady)}/{coverageCount(coverageAnalysis.splitTotal)}
                    </span>
                    <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 px-2 py-0.5">
                      Missing/Stale: {coverageCount(coverageAnalysis.missingOrStale)}
                    </span>
                    {coverageAnalysis.blockedOrRepair > 0 && (
                      <span className="rounded-full bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-200 px-2 py-0.5">
                        Blocked/Repair: {coverageAnalysis.blockedOrRepair}
                      </span>
                    )}
                    {coverageAnalysis.unassigned > 0 && (
                      <span className="rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 px-2 py-0.5">
                        Unassigned: {coverageAnalysis.unassigned}
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2 py-0.5">
                      Full Cards: {coverageCount(coverageAnalysis.fullReady)}/{coverageCount(coverageAnalysis.fullTotal)}
                    </span>
                    {coverageAnalysis.headingTotal > 0 && (
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2 py-0.5">
                        Headings: {coverageAnalysis.headingReady}/{coverageAnalysis.headingTotal}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  data-book-qa-pkg-playability="true"
                  className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-1.5"
                >
                  <p className="text-[10px] font-black uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                    {isTtsOnly || playback?.packageId === managedRecipe.packageId ? 'Predicted Playability' : 'Predicted Playability if Activated'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span data-book-qa-pkg-play-exact={visibleCov ? coverageAnalysis.playExactReady : undefined} className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 px-2 py-0.5">
                      Exact Local: {coverageCount(coverageAnalysis.playExactReady)}
                    </span>
                    <span className="rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-200 px-2 py-0.5">
                      Alt Local: {coverageCount(coverageAnalysis.playAltReady)}
                    </span>
                    <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 px-2 py-0.5">
                      Usable TTS: {coverageCount(coverageAnalysis.playTtsUsable)}
                    </span>
                    {coverageAnalysis.playChecking > 0 && (
                      <span className="rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-0.5">
                        Checking Voices: {coverageAnalysis.playChecking}
                      </span>
                    )}
                    {coverageAnalysis.playUnavailTts > 0 && (
                      <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 px-2 py-0.5">
                        Unavailable TTS: {coverageAnalysis.playUnavailTts}
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5">
                      Skip: {coverageCount(coverageAnalysis.playSkip)}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Transient Core2 Full Unit composition eligibility is inspected separately in the Recordings subview and never counts toward Full Card exact coverage.
                  </p>
                </div>
              </div>
            <p role="status" className="min-h-4 text-[11px] text-slate-500 dark:text-slate-400">
              {covLoading && 'Verifying exact native bindings and package coverage…'}
            </p>

            {/* Compact Cast Summary */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3 space-y-2">
              <h6 className="text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Cast Targets ({managedRecipe.name})
              </h6>
              <BookQaBilingualColumns
                ariaLabel="Package cast summary"
                enContent={renderCastSummaryColumn('text')}
                idContent={renderCastSummaryColumn('meaning')}
              />
            </div>

            {/* Expandable Coverage Hierarchy Tree (Card -> Unit -> Sentence) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'missing', label: 'Missing / Stale' },
                    { id: 'missing-no-tts', label: 'No Usable TTS' },
                    { id: 'repair', label: 'Blocked / Repair' },
                    { id: 'unassigned', label: 'Unassigned' }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCoverageFilter(f.id)}
                      className={`min-h-7 rounded-lg border px-2 text-[10px] font-bold ${SHARED_CONTROL_TOKENS.focusRing} ${
                        coverageFilter === f.id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!visibleCov}
                    onClick={() => {
                      const next = new Set();
                      for (const [k, entry] of coverageAnalysis.slotsByKey.entries()) {
                        if (entry.slot.representation === 'split' && entry.exactKind !== 'exact' && entry.exactKind !== 'unassigned') {
                          next.add(k);
                        }
                      }
                      setSelectedSlotKeys(next);
                    }}
                    className={`min-h-7 rounded-lg border border-slate-200 dark:border-slate-700 px-2 text-[10px] font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Select Missing
                  </button>
                  {selectedSlotKeys.size > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={!visibleCov}
                        data-book-qa-pkg-gen-selected="true"
                        onClick={() => {
                          const items = buildSelectedUnionItems();
                          if (items.length) {
                            openManagedGenerate({
                              selectedItems: items,
                              selectionLabel: `Selected Coverage Items (${items.length})`
                            });
                          }
                        }}
                        className={`min-h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 text-[10px] font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        Generate Selected ({selectedSlotKeys.size})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedSlotKeys(new Set())}
                        className="text-[10px] font-semibold text-slate-500 underline"
                      >
                        Clear
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1.5" data-book-qa-pkg-coverage-tree="true">
                {authoredCards.map(card => {
                  const isOpen = Boolean(expandedCards[card.block.id]);
                  let cardExact = 0;
                  let cardTotal = 0;
                  const matchingUnits = [];
                  for (const unit of card.units) {
                    const rows = [];
                    for (const seg of unit.segments) {
                      for (const ch of BOOK_BODY_CHANNELS) {
                        const key = `split|${seg.uid}|${ch}`;
                        const entry = coverageAnalysis.slotsByKey.get(key);
                        if (!entry) continue;
                        cardTotal += 1;
                        if (entry.exactKind === 'exact') cardExact += 1;
                        const pass = coverageFilter === 'all'
                          || (coverageFilter === 'missing' && entry.exactKind === 'missing')
                          || (coverageFilter === 'missing-no-tts' && entry.exactKind !== 'exact' && entry.ttsStatus !== 'available')
                          || (coverageFilter === 'repair' && entry.exactKind === 'repair')
                          || (coverageFilter === 'unassigned' && entry.exactKind === 'unassigned');
                        if (pass) rows.push({ key, seg, ch, entry });
                      }
                    }
                    if (rows.length) matchingUnits.push({ unit, rows });
                  }
                  if (coverageFilter !== 'all' && matchingUnits.length === 0) return null;

                  return (
                    <div key={card.block.id} className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/90 dark:bg-slate-900/60 px-3 py-2">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setExpandedCards(prev => ({ ...prev, [card.block.id]: !prev[card.block.id] }))}
                          className={`flex-1 min-w-0 flex items-center gap-1.5 text-left text-xs font-bold text-slate-800 dark:text-slate-100 ${SHARED_CONTROL_TOKENS.focusRing}`}
                        >
                          {isOpen ? <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                          <span className="truncate">{card.index + 1}. {card.title}</span>
                          <span className="rounded bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.25 text-[9px] font-bold uppercase text-slate-600 dark:text-slate-300">
                            {card.block.blockType}
                          </span>
                        </button>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            cardTotal > 0 && cardExact === cardTotal
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                          }`}>
                            {cardExact}/{cardTotal} Exact
                          </span>
                          <button
                            type="button"
                            onClick={() => openManagedGenerate({ initialScopeMode: 'card', initialCardId: card.block.id })}
                            className={`min-h-7 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 px-2 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                          >
                            Complete Card
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="p-2.5 space-y-2 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/40">
                          {matchingUnits.map(({ unit, rows }, uIdx) => (
                            <div key={unit.id} className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 p-2 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  {card.block.blockType === 'conversation' ? `Turn ${uIdx + 1}` : `Section ${uIdx + 1}`}
                                  {unit.title ? ` · ${unit.title}` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openManagedGenerate({
                                    initialScopeMode: 'unit',
                                    initialCardId: card.block.id,
                                    initialUnitId: unit.id
                                  })}
                                  className={`min-h-6 rounded border border-emerald-300 dark:border-emerald-700 px-2 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
                                >
                                  Complete {card.block.blockType === 'conversation' ? 'Turn (Split)' : 'Section'}
                                </button>
                              </div>
                              <ul className="space-y-1">
                                {rows.map(({ key, seg, ch, entry }) => {
                                  const text = String(seg[ch] || '').trim();
                                  return (
                                    <li key={key} data-book-qa-package-sentence-slot={key} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50/80 dark:bg-slate-800/50 px-2 py-1 text-[11px]">
                                      <label className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={selectedSlotKeys.has(key)}
                                          onChange={e => setSelectedSlotKeys(prev => {
                                            const next = new Set(prev);
                                            if (e.target.checked) next.add(key);
                                            else next.delete(key);
                                            return next;
                                          })}
                                        />
                                        <span className="rounded bg-slate-200 dark:bg-slate-700 px-1 text-[9px] font-black">
                                          {formatBookChannelLabel(ch)}
                                        </span>
                                        <span className="truncate text-slate-700 dark:text-slate-200">
                                          {text || '(blank)'}
                                        </span>
                                      </label>
                                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold shrink-0 ${
                                        entry.exactKind === 'exact'
                                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                                          : entry.exactKind === 'repair'
                                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-200'
                                            : entry.exactKind === 'unassigned'
                                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200'
                                              : entry.playCategory === 'alt'
                                                ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                                                : entry.playCategory === 'tts'
                                                  ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                                      }`}>
                                        {entry.exactKind === 'exact' ? 'Exact Ready'
                                          : entry.exactKind === 'repair' ? 'Blocked / Repair'
                                            : entry.exactKind === 'unassigned' ? 'Unassigned'
                                              : 'Missing'}
                                      </span>
                                      <span data-book-qa-package-play-category={entry.playCategory} data-book-qa-package-tts-status={entry.ttsStatus ?? 'disabled'}
                                        className="text-[10px] text-slate-600 dark:text-slate-300">
                                        {{ exact: 'Exact Local', alt: 'Alt Local', tts: 'Usable TTS', checking: 'Checking TTS',
                                          'unavailable-tts': { unpaired: 'No Paired Voice', ambiguous: 'Ambiguous Voice' }[entry.ttsStatus]
                                            ?? 'TTS Unavailable', skip: 'Skip' }[entry.playCategory]}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );

  function renderCastSummaryColumn(channel) {
    const headingEntry = managedRecipe?.heading?.[channel]?.heading || null;
    const narratorSplit = managedRecipe?.narrator?.[channel]?.split || null;
    const headingDisplay = headingEntry?.mode === 'follow-narrator'
      ? (narratorSplit ? `Follows Narrator (${formatEdgeVoiceFriendlyName(narratorSplit.profile.voiceId, edgeVoices)})` : 'Follows Narrator (Unassigned!)')
      : headingEntry?.profile
        ? formatRecordedProfileSummary(headingEntry.profile, edgeVoices)
        : 'Unassigned';

    return (
      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{formatBookChannelFullLabel(channel)}</p>
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Title &amp; Headings</span>
          <span className="font-bold text-slate-900 dark:text-white truncate">{headingDisplay}</span>
        </div>
        {['paragraph', 'mixed'].includes(workspace.documentType) && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">Narrator</span>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-slate-900 dark:text-white truncate">
                {narratorSplit?.profile ? formatRecordedProfileSummary(narratorSplit.profile, edgeVoices) : 'Unassigned'}
              </span>
              {narratorSplit?.alternatives?.length > 0 && (
                <span className="rounded bg-teal-100 dark:bg-teal-950/60 px-1.5 py-0.5 text-[9px] font-bold text-teal-800 dark:text-teal-200 shrink-0">
                  +{narratorSplit.alternatives.length} alt
                </span>
              )}
              <button
                type="button"
                onClick={() => openManagedGenerate({ initialScopeMode: 'role-narrator', initialChannelMode: channel })}
                className="rounded border border-emerald-300 dark:border-emerald-700 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0"
              >
                Complete
              </button>
            </div>
          </div>
        )}
        {speakers.map(sp => {
          const entry = managedRecipe?.speakers?.find(item => item.speakerId === sp.id)?.channels?.[channel]?.split || null;
          return (
            <div key={sp.id} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">{sp.label}</span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-slate-900 dark:text-white truncate">
                  {entry?.profile ? formatRecordedProfileSummary(entry.profile, edgeVoices) : 'Unassigned'}
                </span>
                {entry?.alternatives?.length > 0 && (
                  <span className="rounded bg-teal-100 dark:bg-teal-950/60 px-1.5 py-0.5 text-[9px] font-bold text-teal-800 dark:text-teal-200 shrink-0">
                    +{entry.alternatives.length} alt
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => openManagedGenerate({ initialScopeMode: 'role-speaker', initialSpeakerId: sp.id, initialChannelMode: channel })}
                  className="rounded border border-emerald-300 dark:border-emerald-700 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0"
                >
                  Complete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
}
