import { useNavigationLayer } from '../../../services/navigation/appNavigation.js';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  X, Sparkles, Plus, Trash2, Play, XCircle, CheckCircle2, AlertTriangle,
  RefreshCcw, Loader2, Wrench, Layers, ChevronDown, ChevronRight
} from 'lucide-react';
import { EdgeVoiceOptgroups } from '../../common/GroupedVoiceSelect.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { BOOK_BODY_CHANNELS } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { readBookAudioPackages } from '../../../domain/text/bookQaAudioPackageDomain.js';
import { getTextStructuredSpeakerRegistry } from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { DEFAULT_EDGE_EN_VOICE_ID, DEFAULT_EDGE_ID_VOICE_ID } from '../../../constants/voiceConstants.js';
import {
  buildBookCatalogRequestKey,
  extractSerializableAudioChannelOptions,
  formatBookChannelLabel,
  formatBookQaError,
  formatEdgeVoiceFriendlyName,
  formatSignedHz,
  formatSignedPercent
} from './bookQaAudioUiUtils.js';

const NOOP_SUBSCRIBE = () => () => {};
const ZERO_SNAPSHOT = () => 0;
const MAX_BATCH_JOBS = 8;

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
  confirming: 'Confirming plan against durable library…',
  edge: 'Generating Edge recordings…',
  'verify-prerequisites': 'Verifying Split prerequisites…',
  compose: 'Composing Full Conversation recordings…',
  complete: 'Generation complete'
});

const ORIGIN_LABELS = Object.freeze({
  workspace: 'Workspace Audio',
  quick: 'Quick Audio',
  packages: 'Packages & Library',
  recordings: 'Recordings',
  cards: 'Cards Audio'
});

const isPointerOutsideRect = (event, rect) => (
  event.clientX < rect.left
  || event.clientX > rect.right
  || event.clientY < rect.top
  || event.clientY > rect.bottom
);

const formatRowActionLabel = row => {
  if (row.action === 'synthesize') return row.prerequisiteFor?.length ? 'Generate Split prerequisite' : 'Generate via Edge';
  if (row.action === 'bind-existing') return 'Reuse verified audio bytes';
  if (row.action === 'compose') return 'Compose locally from Split';
  if (row.action === 'blocked') {
    if (row.reason === 'unreproducible-profile') return 'Blocked · Unavailable Edge voice';
    if (row.reason === 'unassigned') return 'Blocked · Unassigned role';
    if (row.reason === 'exact-byte-repair') return 'Blocked · Exact-byte repair required';
    if (row.reason === 'blocked-split-prerequisite') return 'Blocked · Split prerequisite blocked';
    if (row.reason === 'generation-profile-mismatch') return 'Blocked · Off-target pin';
    return `Blocked · ${String(row.reason || 'policy').replaceAll('-', ' ')}`;
  }
  if (row.action === 'none') {
    if (row.status === 'ready') return 'Already verified';
    if (row.status === 'no-content') return 'Blank optional';
    return row.reason ? `Skipped · ${String(row.reason).replaceAll('-', ' ')}` : 'No action needed';
  }
  return String(row.action || row.status || 'Pending');
};

const createJob = ({ id, mode, enVoiceId, idVoiceId, rate = 0, pitch = 0 }) => ({
  id,
  mode, // 'package' | 'current' | 'custom'
  enVoiceId: enVoiceId || DEFAULT_EDGE_EN_VOICE_ID,
  idVoiceId: idVoiceId || DEFAULT_EDGE_ID_VOICE_ID,
  enRate: rate,
  enPitch: pitch,
  idRate: rate,
  idPitch: pitch
});

export default function BookQaGenerateModal({
  open,
  request,
  onClose,
  connection,
  workspace,
  generationPreferences,
  optionsFor,
  edgeVoices = [],
  onBeforeAudioOp = null,
  onAfterAudioComplete = null,
  onBookQaRefresh = null,
  bookQaRefreshing = false
}) {
  const dialogRef = useRef(null);
  const pointerDownBackdropRef = useRef(false);
  const mountedRef = useRef(true);
  const openRef = useRef(open);
  openRef.current = open;

  // Capture origin & package context once per request so background changes never retarget
  const capturedOrigin = request?.origin || 'workspace';
  const capturedPackageContext = request?.packageContext || null;
  const capturedPackageName = request?.packageName || null;
  const capturedSelectedItems = request?.selectedItems || null;
  const capturedSelectionLabel = request?.selectionLabel || null;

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

  const speakers = useMemo(() => (workspace ? getTextStructuredSpeakerRegistry(workspace) : []), [workspace]);
  const cardById = useMemo(() => new Map(authoredCards.map(item => [item.block.id, item])), [authoredCards]);
  const segmentById = useMemo(() => {
    const map = new Map();
    for (const card of authoredCards) {
      for (const seg of card.segments) map.set(seg.id, { seg, card });
    }
    return map;
  }, [authoredCards]);

  const defaultEnVoice = generationPreferences?.edgeTextVoiceId || DEFAULT_EDGE_EN_VOICE_ID;
  const defaultIdVoice = generationPreferences?.edgeMeaningVoiceId || DEFAULT_EDGE_ID_VOICE_ID;
  const defaultRate = Number(generationPreferences?.edgeRate ?? 0);
  const defaultPitch = Number(generationPreferences?.edgePitch ?? 0);

  const initialScopeMode = capturedSelectedItems?.length
    ? 'selected'
    : request?.initialScopeMode || 'workspace';

  const [scopeMode, setScopeMode] = useState(initialScopeMode);
  const [selectedRoleSpeakerId, setSelectedRoleSpeakerId] = useState(request?.initialSpeakerId || speakers[0]?.id || '');
  const [selectedCardId, setSelectedCardId] = useState(request?.initialCardId || authoredCards[0]?.block.id || '');
  const [selectedUnitId, setSelectedUnitId] = useState(request?.initialUnitId || '');
  const [selectedSegmentId, setSelectedSegmentId] = useState(request?.initialSegmentId || '');
  const [channelMode, setChannelMode] = useState(request?.initialChannelMode || 'both');
  const [selectedReps, setSelectedReps] = useState(
    () => request?.initialRepresentations || ['split']
  );

  const initialJobMode = request?.initialMode
    || (capturedPackageContext ? 'package' : (capturedOrigin === 'recordings' ? 'custom' : 'current'));

  const [jobs, setJobs] = useState(() => [
    createJob({
      id: 'job-1',
      mode: initialJobMode,
      enVoiceId: defaultEnVoice,
      idVoiceId: defaultIdVoice,
      rate: defaultRate,
      pitch: defaultPitch
    })
  ]);

  const [previewBusy, setPreviewBusy] = useState(false);
  const [executeBusy, setExecuteBusy] = useState(false);
  const [repairBusyRowId, setRepairBusyRowId] = useState(null);
  const [previewMeta, setPreviewMeta] = useState(null);
  const [genError, setGenError] = useState(null);
  const [genNotice, setGenNotice] = useState('');
  const [genProgress, setGenProgress] = useState(null);
  const [genResult, setGenResult] = useState(null);
  const [repairFeedback, setRepairFeedback] = useState(null);
  const [expandedJobs, setExpandedJobs] = useState({ 0: true });

  // Exact immutable preview handle stored verbatim — NEVER cloned or mutated!
  const previewHandleRef = useRef(null);
  const previewAbortRef = useRef(null);
  const autoPreviewTimerRef = useRef(null);
  const autoPreviewStampRef = useRef(null);
  const genAbortRef = useRef(null);
  const jobSeqRef = useRef(2);

  const capturedPackageRecipe = useMemo(() => {
    if (!capturedPackageContext?.packageId || !workspace) return null;
    return readBookAudioPackages(workspace).find(p => p.packageId === capturedPackageContext.packageId) || null;
  }, [capturedPackageContext?.packageId, workspace]);
  const stalePackageCapture = Boolean(capturedPackageContext && (capturedPackageContext.workspaceUid !== workspace?.uid
    || capturedPackageContext.revision !== capturedPackageRecipe?.revision));

  const packageCastSummary = useMemo(() => {
    if (!capturedPackageRecipe || stalePackageCapture) return '';
    const parts = [];
    const narEn = capturedPackageRecipe.narrator?.text?.split?.profile?.voiceId;
    const narId = capturedPackageRecipe.narrator?.meaning?.split?.profile?.voiceId;
    if (narEn || narId) {
      parts.push(`Narrator: ${narEn ? formatEdgeVoiceFriendlyName(narEn, edgeVoices) : '—'} / ${narId ? formatEdgeVoiceFriendlyName(narId, edgeVoices) : '—'}`);
    }
    const assignedSpeakers = (capturedPackageRecipe.speakers || []).filter(sp => sp?.channels?.text?.split?.profile || sp?.channels?.meaning?.split?.profile).length;
    if (assignedSpeakers > 0) {
      parts.push(`${assignedSpeakers} Speaker${assignedSpeakers === 1 ? '' : 's'} assigned`);
    }
    const headEn = capturedPackageRecipe.heading?.text?.heading;
    const headId = capturedPackageRecipe.heading?.meaning?.heading;
    if (headEn?.mode === 'follow-narrator' || headId?.mode === 'follow-narrator') {
      parts.push('Headings: Follow Narrator');
    } else if (headEn?.profile || headId?.profile) {
      parts.push('Headings: Custom');
    }
    return parts.join(' · ');
  }, [capturedPackageRecipe, edgeVoices, stalePackageCapture]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (open && !dialog.open) {
      try { dialog.showModal(); } catch { /* ignore */ }
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return undefined;
  }, [open]);

  useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (autoPreviewTimerRef.current) {
        clearTimeout(autoPreviewTimerRef.current);
        autoPreviewTimerRef.current = null;
      }
      previewAbortRef.current?.abort();
      genAbortRef.current?.abort();
    };
  }, [connection]);

  const effectiveCard = useMemo(() => (
    (selectedCardId && cardById.has(selectedCardId)) ? cardById.get(selectedCardId) : (authoredCards[0] || null)
  ), [selectedCardId, cardById, authoredCards]);

  const effectiveUnit = useMemo(() => {
    if (!effectiveCard) return null;
    if (selectedUnitId && effectiveCard.units.some(u => u.id === selectedUnitId)) {
      return effectiveCard.units.find(u => u.id === selectedUnitId) || null;
    }
    return effectiveCard.units[0] || null;
  }, [effectiveCard, selectedUnitId]);

  const effectiveSegment = useMemo(() => {
    if (!effectiveCard) return null;
    if (selectedSegmentId && effectiveCard.segments.some(s => s.id === selectedSegmentId)) {
      return effectiveCard.segments.find(s => s.id === selectedSegmentId) || null;
    }
    return effectiveCard.segments[0] || null;
  }, [effectiveCard, selectedSegmentId]);

  const effectiveSpeakerId = useMemo(() => {
    if (selectedRoleSpeakerId && speakers.some(s => s.id === selectedRoleSpeakerId)) return selectedRoleSpeakerId;
    return speakers[0]?.id || '';
  }, [selectedRoleSpeakerId, speakers]);

  const availableRepresentations = useMemo(() => {
    if (scopeMode === 'selected' && capturedSelectedItems?.length) {
      const union = new Set();
      for (const item of capturedSelectedItems) {
        if (Array.isArray(item.representations)) {
          item.representations.forEach(r => union.add(r));
        } else if (item.heading === 'main-title') {
          union.add('main-title');
        } else if (item.segmentId || item.unitId || item.role === 'speaker') {
          union.add('split');
        } else {
          union.add('split');
        }
      }
      return union.size ? [...union] : ['split'];
    }
    if (scopeMode === 'sentence' || scopeMode === 'unit' || scopeMode === 'role-speaker') return ['split'];
    if (scopeMode === 'main-title') return ['main-title'];
    if (scopeMode === 'role-narrator') return ['split', 'full-paragraph'];
    if (scopeMode === 'card') {
      if (!effectiveCard) return ['split'];
      return effectiveCard.block.blockType === 'conversation'
        ? ['split', 'full-conversation', 'scene-heading']
        : ['split', 'full-paragraph', 'paragraph-heading'];
    }
    const hasPara = authoredCards.some(c => c.block.blockType === 'paragraph');
    const hasConv = authoredCards.some(c => c.block.blockType === 'conversation');
    const list = ['split'];
    if (hasPara) list.push('full-paragraph');
    if (hasConv) list.push('full-conversation');
    list.push('main-title');
    if (hasPara) list.push('paragraph-heading');
    if (hasConv) list.push('scene-heading');
    return list;
  }, [scopeMode, capturedSelectedItems, effectiveCard, authoredCards]);

  const effectiveReps = useMemo(() => {
    if (['sentence', 'unit', 'role-speaker', 'main-title', 'selected'].includes(scopeMode)) {
      return availableRepresentations;
    }
    return selectedReps.filter(rep => availableRepresentations.includes(rep));
  }, [scopeMode, selectedReps, availableRepresentations]);

  const effectiveChannels = useMemo(
    () => (channelMode === 'both' ? ['text', 'meaning'] : [channelMode]),
    [channelMode]
  );

  // Strip packageContext from channel options (captureBookGenerateMissing enforces boundary placement)
  const cleanOptionsByChannel = useMemo(() => Object.fromEntries(
    BOOK_BODY_CHANNELS.map(channel => {
      const serial = extractSerializableAudioChannelOptions(optionsFor?.(channel));
      return [channel, serial];
    })
  ), [optionsFor]);

  const builtScope = useMemo(() => {
    if (!workspace) return null;
    const base = { workspaceId: workspace.id, workspaceUid: workspace.uid };
    if (scopeMode === 'selected' && capturedSelectedItems?.length) {
      return {
        scope: { ...base, selected: capturedSelectedItems },
        label: capturedSelectionLabel || `Selected Items (${capturedSelectedItems.length})`
      };
    }
    if (scopeMode === 'workspace') return { scope: base, label: `Whole Workspace · ${workspace.title}` };
    if (scopeMode === 'main-title') return { scope: { ...base, heading: 'main-title' }, label: `Main Title · ${workspace.title}` };
    if (scopeMode === 'role-narrator') return { scope: { ...base, role: 'narrator' }, label: 'Role · Narrator (Paragraphs)' };
    if (scopeMode === 'role-speaker' && effectiveSpeakerId) {
      const sp = speakers.find(s => s.id === effectiveSpeakerId);
      return { scope: { ...base, role: 'speaker', speakerId: effectiveSpeakerId }, label: `Speaker · ${sp?.label || effectiveSpeakerId}` };
    }
    if (scopeMode === 'card' && effectiveCard) {
      return {
        scope: { ...base, cardId: effectiveCard.block.id, cardUid: effectiveCard.block.uid },
        label: `Card · ${effectiveCard.title}`
      };
    }
    if (scopeMode === 'unit' && effectiveCard && effectiveUnit) {
      return {
        scope: {
          ...base,
          cardId: effectiveCard.block.id,
          cardUid: effectiveCard.block.uid,
          unitId: effectiveUnit.id,
          unitUid: effectiveUnit.uid
        },
        label: `${effectiveCard.block.blockType === 'conversation' ? 'Turn' : 'Section'} · ${effectiveCard.title}`
      };
    }
    if (scopeMode === 'sentence' && effectiveCard && effectiveSegment) {
      return {
        scope: {
          ...base,
          cardId: effectiveCard.block.id,
          cardUid: effectiveCard.block.uid,
          segmentId: effectiveSegment.id,
          segmentUid: effectiveSegment.uid
        },
        label: `Sentence · ${String(effectiveSegment.text || effectiveSegment.meaning || effectiveSegment.id).slice(0, 48)}`
      };
    }
    return null;
  }, [workspace, scopeMode, capturedSelectedItems, capturedSelectionLabel, effectiveSpeakerId, speakers, effectiveCard, effectiveUnit, effectiveSegment]);

  // Pane authority key — intentionally excludes sessionRevision/coverageRevision so
  // multi-job batches advancing their own attributable revision stay current!
  const paneKey = useMemo(() => {
    if (!connection || !builtScope) return null;
    const baseKey = buildBookCatalogRequestKey({
      connection,
      scope: { workspaceId: builtScope.scope.workspaceId, workspaceUid: builtScope.scope.workspaceUid, kind: scopeMode },
      channels: effectiveChannels,
      optionsByChannel: cleanOptionsByChannel,
      revision: 0,
      coverageRevision: 0,
      reloadNonce: 0
    });
    return JSON.stringify({
      baseKey,
      origin: capturedOrigin,
      packageContext: capturedPackageContext,
      scope: builtScope.scope,
      reps: effectiveReps,
      jobs
    });
  }, [connection, builtScope, scopeMode, effectiveChannels, cleanOptionsByChannel, capturedOrigin, capturedPackageContext, effectiveReps, jobs]);

  const paneKeyRef = useRef(paneKey);
  useLayoutEffect(() => { paneKeyRef.current = paneKey; }, [paneKey]);

  const clearPreview = useCallback(() => {
    previewHandleRef.current = null;
    setPreviewMeta(null);
  }, []);

  const previewMatchesCurrent = Boolean(
    !stalePackageCapture && previewMeta
    && previewMeta.paneKey === paneKey
    && previewMeta.revision === sessionRevision
    && previewMeta.coverageRevision === coverageRevision
  );
  const visiblePreview = previewMatchesCurrent ? previewMeta : null;

  useEffect(() => {
    if (previewMeta && !previewMatchesCurrent && !executeBusy && !repairBusyRowId) {
      const revisionDrifted = previewMeta.paneKey === paneKey
        && (previewMeta.revision !== sessionRevision || previewMeta.coverageRevision !== coverageRevision);
      clearPreview();
      if (revisionDrifted) {
        setGenError({
          code: 'AUDIO_PLAN_STALE',
          message: 'Library state changed. Wait for a fresh preview before confirming.'
        });
      }
    }
  }, [previewMeta, previewMatchesCurrent, paneKey, sessionRevision, coverageRevision, executeBusy, repairBusyRowId, clearPreview]);

  const buildJobRequestPayload = useCallback(job => {
    const base = {
      scope: builtScope.scope,
      channels: effectiveChannels,
      representations: effectiveReps,
      optionsByChannel: cleanOptionsByChannel
    };
    if (job.mode === 'package' && capturedPackageContext) {
      return { ...base, packageContext: capturedPackageContext };
    }
    if (job.mode === 'custom') {
      const customProfilesByChannel = Object.fromEntries(effectiveChannels.map(ch => [
        ch,
        ch === 'meaning'
          ? { voiceId: job.idVoiceId, rate: Math.trunc(Number(job.idRate) || 0), pitch: Math.trunc(Number(job.idPitch) || 0) }
          : { voiceId: job.enVoiceId, rate: Math.trunc(Number(job.enRate) || 0), pitch: Math.trunc(Number(job.enPitch) || 0) }
      ]));
      return {
        ...base,
        ...(capturedPackageContext ? { packageContext: capturedPackageContext } : {}),
        customProfilesByChannel
      };
    }
    return base;
  }, [builtScope, effectiveChannels, effectiveReps, cleanOptionsByChannel, capturedPackageContext]);

  const handlePreview = useCallback(async ({ clearResult = true } = {}) => {
    if (!connection?.audio || !builtScope || executeBusy || stalePackageCapture) return;
    if (autoPreviewTimerRef.current) {
      clearTimeout(autoPreviewTimerRef.current);
      autoPreviewTimerRef.current = null;
    }
    // Abort any superseded in-flight preview cleanly
    previewAbortRef.current?.abort();

    if (!effectiveReps.length) {
      clearPreview();
      setGenError({ code: 'INVALID_AUDIO_SCOPE', message: 'Select at least one representation to preview.' });
      return;
    }
    const capturedKey = paneKey;
    const expectedRevision = getSessionRevision();
    const expectedCoverageRevision = getCoverageRevision();
    autoPreviewStampRef.current = { paneKey: capturedKey, revision: expectedRevision, coverageRevision: expectedCoverageRevision };
    const controller = new AbortController();
    previewAbortRef.current = controller;

    // C2-04: Do NOT compare initial revision in isCurrent (service fences its own receipts)
    const isPaneCurrent = () => mountedRef.current && openRef.current && paneKeyRef.current === capturedKey;
    const isPreviewStillFresh = () => !controller.signal.aborted && isPaneCurrent()
      && getSessionRevision() === expectedRevision && getCoverageRevision() === expectedCoverageRevision;

    setPreviewBusy(true);
    setGenError(previous => clearResult || previous?.code === 'AUDIO_PLAN_STALE' ? null : previous);
    if (clearResult) {
      setGenNotice('');
      setGenResult(null);
      setGenProgress(null);
    }
    setRepairFeedback(null);
    clearPreview();

    try {
      await onBeforeAudioOp?.();
      if (!isPreviewStillFresh()) return;

      const isBatch = jobs.length > 1;
      const payloads = jobs.map(buildJobRequestPayload);
      const preview = isBatch
        ? await connection.audio.previewGenerationBatch({
          jobs: payloads,
          expectedRevision,
          expectedCoverageRevision,
          isCurrent: isPaneCurrent,
          signal: controller.signal
        })
        : await connection.audio.previewGenerateMissing({
          ...payloads[0],
          expectedRevision,
          expectedCoverageRevision,
          isCurrent: isPaneCurrent,
          signal: controller.signal
        });

      if (!isPreviewStillFresh()) return;
      // Preserve exact immutable handle verbatim
      previewHandleRef.current = preview;
      const normalizedJobs = isBatch ? preview.jobs : [{
        scope: preview.scope,
        channels: preview.channels,
        representations: preview.representations,
        packageContext: preview.packageContext,
        customProfilesByChannel: preview.customProfilesByChannel,
        rows: preview.rows || [],
        summary: preview.summary
      }];
      setPreviewMeta({
        isBatch,
        jobs: normalizedJobs,
        revision: preview.revision ?? expectedRevision,
        coverageRevision: preview.coverageRevision ?? expectedCoverageRevision,
        paneKey: capturedKey,
        scopeLabel: builtScope.label
      });
    } catch (error) {
      if (!isPreviewStillFresh() || error?.code === 'AUDIO_CANCELLED') return;
      // Keep an execution or repair failure visible during background rechecks.
      setGenError(previous => clearResult || !previous ? formatBookQaError(error) : previous);
    } finally {
      if (previewAbortRef.current === controller) {
        previewAbortRef.current = null;
        setPreviewBusy(false);
      }
    }
  }, [connection, builtScope, executeBusy, effectiveReps.length, paneKey, getSessionRevision, getCoverageRevision, clearPreview, onBeforeAudioOp, jobs, buildJobRequestPayload, stalePackageCapture]);

  const handlePreviewRef = useRef(handlePreview);
  useLayoutEffect(() => { handlePreviewRef.current = handlePreview; }, [handlePreview]);

  // Automatic debounced preview on modal open & whenever paneKey (scope/channels/reps/jobs) changes!
  // Never auto-executes synthesis; Confirm & Generate always requires an explicit click.
  useEffect(() => {
    if (!open || !paneKey || !connection?.audio || !builtScope || executeBusy || repairBusyRowId) return undefined;
    const previous = autoPreviewStampRef.current;
    if (stalePackageCapture) {
      previewAbortRef.current?.abort();
      clearPreview();
      setGenError({ code: 'STALE_AUDIO_PACKAGE', message: 'This Audio Package changed. Reopen Generate Audio to review its current recipe.' });
      return undefined;
    }
    if (previous?.paneKey === paneKey && previous.revision === sessionRevision && previous.coverageRevision === coverageRevision) return undefined;

    if (!effectiveReps.length) {
      autoPreviewStampRef.current = { paneKey, revision: sessionRevision, coverageRevision };
      previewAbortRef.current?.abort();
      clearPreview();
      setGenError({ code: 'INVALID_AUDIO_SCOPE', message: 'Select at least one representation to preview.' });
      return undefined;
    }

    // Abort superseded preview immediately so stale handle is never clickable during debounce
    previewAbortRef.current?.abort();
    clearPreview();

    autoPreviewTimerRef.current = setTimeout(() => {
      autoPreviewTimerRef.current = null;
      void handlePreviewRef.current?.({ clearResult: previous?.paneKey !== paneKey });
    }, 150);

    return () => {
      if (autoPreviewTimerRef.current) {
        clearTimeout(autoPreviewTimerRef.current);
        autoPreviewTimerRef.current = null;
      }
    };
  }, [open, paneKey, connection, builtScope, effectiveReps.length, sessionRevision, coverageRevision, executeBusy, repairBusyRowId, stalePackageCapture, clearPreview]);

  const handleConfirmGenerate = async () => {
    const handle = previewHandleRef.current;
    if (!connection?.audio || !handle || !previewMeta || previewBusy || executeBusy || stalePackageCapture) return;
    if (previewMeta.paneKey !== paneKeyRef.current
      || previewMeta.revision !== getSessionRevision()
      || previewMeta.coverageRevision !== getCoverageRevision()) {
      clearPreview();
      setGenError({ code: 'AUDIO_PLAN_STALE', message: 'State changed after preview. Preview again before generating.' });
      return;
    }

    const isBatch = previewMeta.isBatch;
    const totalMissing = previewMeta.jobs.reduce((sum, j) => sum + (j.summary?.edgeBindings ?? 0) + (j.summary?.compositions ?? 0), 0);
    const controller = new AbortController();
    // Confirmation consumes a one-time handle. Cancellation can leave revisions equal.
    autoPreviewStampRef.current = { paneKey: paneKeyRef.current };
    genAbortRef.current = controller;
    setExecuteBusy(true);
    setGenError(null);
    setGenNotice('');
    setGenResult(null);
    setGenProgress({
      jobIndex: 0,
      jobCount: previewMeta.jobs.length,
      phase: 'confirming',
      committed: 0,
      alreadyAvailable: 0,
      completedCompositions: 0,
      remainingPlanned: totalMissing
    });

    try {
      await onBeforeAudioOp?.();
      if (controller.signal.aborted) {
        throw Object.assign(new Error('Audio generation cancelled'), { code: 'AUDIO_CANCELLED' });
      }
      clearPreview();
      const result = isBatch
        ? await connection.audio.executeGenerationBatch(handle, {
          signal: controller.signal,
          onProgress: progress => {
            if (!controller.signal.aborted) {
              setGenProgress({ ...progress, jobCount: previewMeta.jobs.length });
            }
          }
        })
        : await connection.audio.executeGenerateMissing(handle, {
          signal: controller.signal,
          onProgress: progress => {
            if (!controller.signal.aborted) {
              setGenProgress({ ...progress, jobIndex: 0, jobCount: 1 });
            }
          }
        });

      setGenResult({ isBatch, result });
      const committed = result.committed ?? 0;
      const stopped = result.stopped || null;
      if (stopped) {
        const formatted = formatBookQaError(stopped);
        setGenError({
          ...formatted,
          operationId: stopped.operationId || null,
          reloadRequired: Boolean(stopped.reloadRequired || formatted.reloadRequired)
        });
      } else {
        setGenNotice(
          isBatch
            ? `Batch complete across ${result.jobs?.length ?? 0} job${result.jobs?.length === 1 ? '' : 's'}: ${committed} recording${committed === 1 ? '' : 's'} committed.`
            : `Generation complete: ${committed} recording${committed === 1 ? '' : 's'} committed`
              + `${result.completedCompositions ? `, ${result.completedCompositions} Full composition${result.completedCompositions === 1 ? '' : 's'} created` : ''}`
              + `${result.alreadyAvailable ? `, ${result.alreadyAvailable} already verified` : ''}.`
        );
      }
      onAfterAudioComplete?.();
    } catch (error) {
      const formatted = formatBookQaError(error);
      setGenError({
        ...formatted,
        operationId: error?.operationId || null,
        reloadRequired: Boolean(error?.reloadRequired || formatted.reloadRequired)
      });
    } finally {
      if (genAbortRef.current === controller) genAbortRef.current = null;
      setGenProgress(null);
      setExecuteBusy(false);
    }
  };

  const handleRepairRowFile = async (row, file) => {
    if (!connection?.audio?.repair || !row?.request || !file || repairBusyRowId || executeBusy) return;
    setRepairBusyRowId(row.id);
    setRepairFeedback(null);
    setGenError(null);
    try {
      await onBeforeAudioOp?.();
      const res = await connection.audio.repair(row.request, file);
      setRepairFeedback({
        ok: true,
        rowId: row.id,
        message: res?.status === 'repaired'
          ? 'Exact audio bytes verified by SHA-256 and restored into isolated storage.'
          : 'Committed audio bytes are already verified and ready.'
      });
      clearPreview();
      onAfterAudioComplete?.();
    } catch (error) {
      setRepairFeedback({
        ok: false,
        rowId: row.id,
        message: formatBookQaError(error)?.message || String(error)
      });
    } finally {
      setRepairBusyRowId(null);
    }
  };

  const handleAddVariant = () => {
    if (jobs.length >= MAX_BATCH_JOBS || executeBusy) return;
    const nextId = `job-${jobSeqRef.current++}`;
    const last = jobs[jobs.length - 1];
    setJobs(prev => [
      ...prev,
      createJob({
        id: nextId,
        mode: 'custom',
        enVoiceId: last?.enVoiceId || defaultEnVoice,
        idVoiceId: last?.idVoiceId || defaultIdVoice,
        rate: last?.enRate ?? 0,
        pitch: last?.enPitch ?? 0
      })
    ]);
  };

  const updateJob = (jobId, patch) => {
    setJobs(prev => prev.map(j => (j.id === jobId ? { ...j, ...patch } : j)));
  };

  const removeJob = jobId => {
    setJobs(prev => (prev.length > 1 ? prev.filter(j => j.id !== jobId) : prev));
  };

  const formatRowOwnerLabel = row => {
    if (row.representation === 'main-title') return workspace?.title || 'Main Title';
    if (row.segmentId && segmentById.has(row.segmentId)) {
      const { seg, card } = segmentById.get(row.segmentId);
      const snippet = String(seg.text || seg.meaning || '').trim();
      return `${card.title} · ${snippet.length > 40 ? `${snippet.slice(0, 40)}…` : (snippet || 'Sentence')}`;
    }
    if (row.cardId && cardById.has(row.cardId)) return cardById.get(row.cardId).title;
    return REPRESENTATION_META[row.representation]?.short || row.representation;
  };

  const handleClose = () => {
    if (executeBusy) {
      genAbortRef.current?.abort();
      return;
    }
    previewAbortRef.current?.abort();
    onClose?.();
  };

  useNavigationLayer(open, handleClose, 'generate', 40);

  const totalPlannedOps = visiblePreview
    ? visiblePreview.jobs.reduce((sum, j) => sum + (j.summary?.edgeBindings ?? 0) + (j.summary?.compositions ?? 0), 0)
    : 0;

  return (
    <dialog
      ref={dialogRef}
      closedby={executeBusy ? 'none' : 'any'}
      aria-labelledby="book-qa-shared-gen-title"
      data-book-qa-generate-modal="true"
      data-book-qa-generate-origin={capturedOrigin}
      onCancel={event => {
        event.preventDefault();
        handleClose();
      }}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        if (open) onClose?.();
      }}
      onPointerDown={event => {
        const dialog = dialogRef.current;
        if (!dialog || event.target !== dialog) { pointerDownBackdropRef.current = false; return; }
        pointerDownBackdropRef.current = isPointerOutsideRect(event, dialog.getBoundingClientRect());
      }}
      onPointerUp={event => {
        const dialog = dialogRef.current;
        if (!pointerDownBackdropRef.current || !dialog || event.target !== dialog) { pointerDownBackdropRef.current = false; return; }
        pointerDownBackdropRef.current = false;
        if (isPointerOutsideRect(event, dialog.getBoundingClientRect())) handleClose();
      }}
      className="prolingo-modal-dialog open:flex open:flex-col m-0 sm:m-auto h-[100dvh] w-screen max-h-[100dvh] max-w-none sm:h-auto sm:max-h-[90dvh] sm:w-[min(94vw,860px)] sm:rounded-2xl border-0 sm:border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 shadow-2xl overflow-hidden"
    >
      {/* Header (Green Recording Authority) */}
      <header className="flex-shrink-0 border-b border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="book-qa-shared-gen-title" className="text-sm sm:text-base font-black text-emerald-950 dark:text-emerald-100 inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Generate Audio</span>
            </h1>
            <span
              data-book-qa-generate-origin-badge="true"
              className="rounded-full border border-emerald-300 dark:border-emerald-700 bg-white/80 dark:bg-slate-900/70 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200"
            >
              {ORIGIN_LABELS[capturedOrigin] || capturedOrigin} · {capturedPackageContext ? 'Package context' : 'Explicit recording settings'}
            </span>
          </div>
          <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 truncate">
            {capturedPackageContext
              ? `Captured Audio Package: ${capturedPackageName || capturedPackageContext.packageId.slice(0, 8)} (rev #${capturedPackageContext.revision}) · Never retargets while open`
              : `Captured Workspace: ${workspace?.title || 'None'} · Explicit recording settings`}
          </p>
        </div>
        <button
          type="button"
          disabled={executeBusy}
          onClick={handleClose}
          aria-label="Close Generate Audio"
          data-book-qa-generate-close="true"
          className={`h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Close</span>
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-4 space-y-4">
        {/* 1. Scope & Channels */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Target Scope</span>
              <select
                aria-label="Generation target scope"
                data-book-qa-gen-scope="true"
                disabled={executeBusy}
                value={scopeMode}
                onChange={e => setScopeMode(e.target.value)}
                className={SELECT_CLASS}
              >
                {capturedSelectedItems?.length > 0 && (
                  <option value="selected">{capturedSelectionLabel || `Selected Items (${capturedSelectedItems.length})`}</option>
                )}
                <option value="workspace">Whole Workspace ({workspace?.title})</option>
                {['paragraph', 'mixed'].includes(workspace?.documentType) && (
                  <option value="role-narrator">Role · Narrator (Paragraphs)</option>
                )}
                {speakers.length > 0 && (
                  <option value="role-speaker">Role · Specific Speaker</option>
                )}
                {authoredCards.length > 0 && <option value="card">Single Card</option>}
                {authoredCards.some(c => c.units.length > 0) && <option value="unit">Single Section / Turn (Split)</option>}
                {authoredCards.some(c => c.segments.length > 0) && <option value="sentence">Single Sentence</option>}
                <option value="main-title">Main Title Only</option>
              </select>
            </label>

            {scopeMode === 'role-speaker' && speakers.length > 0 && (
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Speaker</span>
                <select
                  aria-label="Generation speaker"
                  disabled={executeBusy}
                  value={effectiveSpeakerId}
                  onChange={e => setSelectedRoleSpeakerId(e.target.value)}
                  className={SELECT_CLASS}
                >
                  {speakers.map(sp => (
                    <option key={sp.id} value={sp.id}>{sp.label}</option>
                  ))}
                </select>
              </label>
            )}

            {['card', 'unit', 'sentence'].includes(scopeMode) && effectiveCard && (
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Card</span>
                <select
                  aria-label="Generation card"
                  disabled={executeBusy}
                  value={effectiveCard.block.id}
                  onChange={e => {
                    setSelectedCardId(e.target.value);
                    setSelectedUnitId('');
                    setSelectedSegmentId('');
                  }}
                  className={SELECT_CLASS}
                >
                  {authoredCards.map((c, idx) => (
                    <option key={c.block.id} value={c.block.id}>{idx + 1}. {c.title}</option>
                  ))}
                </select>
              </label>
            )}

            {scopeMode === 'unit' && effectiveCard && (
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {effectiveCard.block.blockType === 'conversation' ? 'Turn (Generates Split)' : 'Section (Generates Split)'}
                </span>
                <select
                  aria-label="Generation unit"
                  disabled={executeBusy}
                  value={effectiveUnit?.id || ''}
                  onChange={e => setSelectedUnitId(e.target.value)}
                  className={SELECT_CLASS}
                >
                  {effectiveCard.units.map((u, idx) => (
                    <option key={u.id} value={u.id}>
                      {effectiveCard.block.blockType === 'conversation' ? `Turn ${idx + 1}` : `Section ${idx + 1}`}
                      {u.title ? ` · ${u.title}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {scopeMode === 'sentence' && effectiveCard && (
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Sentence</span>
                <select
                  aria-label="Generation sentence"
                  disabled={executeBusy}
                  value={effectiveSegment?.id || ''}
                  onChange={e => setSelectedSegmentId(e.target.value)}
                  className={SELECT_CLASS}
                >
                  {effectiveCard.segments.map((seg, idx) => (
                    <option key={seg.id} value={seg.id}>
                      {idx + 1}. {String(seg.text || seg.meaning || seg.id).slice(0, 48)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Channels</span>
              <select
                aria-label="Generation channels"
                data-book-qa-gen-channels="true"
                disabled={executeBusy}
                value={channelMode}
                onChange={e => setChannelMode(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="both">EN + ID (Bilingual)</option>
                <option value="text">EN only</option>
                <option value="meaning">ID only</option>
              </select>
            </label>
          </div>

          {/* Applicable Native Representations */}
          {!['sentence', 'unit', 'role-speaker', 'main-title', 'selected'].includes(scopeMode) ? (
            <fieldset className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Representations</legend>
                {availableRepresentations.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      disabled={executeBusy}
                      data-book-qa-gen-rep-preset="split"
                      onClick={() => setSelectedReps(['split'])}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-300"
                    >
                      Split only
                    </button>
                    <button
                      type="button"
                      disabled={executeBusy}
                      data-book-qa-gen-rep-preset="all"
                      onClick={() => setSelectedReps([...availableRepresentations])}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-300"
                    >
                      All ({availableRepresentations.length})
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableRepresentations.map(rep => {
                  const checked = effectiveReps.includes(rep);
                  return (
                    <label
                      key={rep}
                      className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none ${
                        checked
                          ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        data-book-qa-gen-rep={rep}
                        disabled={executeBusy}
                        checked={checked}
                        onChange={e => setSelectedReps(prev => (
                          e.target.checked
                            ? Array.from(new Set([...prev, rep]))
                            : prev.filter(item => item !== rep)
                        ))}
                      />
                      <span>{REPRESENTATION_META[rep]?.label || rep}</span>
                    </label>
                  );
                })}
              </div>
              {effectiveReps.includes('full-conversation') && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Full Conversation Cards require verified 1× Split prerequisites; missing Split sentences are disclosed and planned automatically in preview.
                </p>
              )}
            </fieldset>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Native targets: <strong>{effectiveReps.map(r => REPRESENTATION_META[r]?.short || r).join(', ')}</strong>.
              {scopeMode === 'unit' ? ' Completing a Section/Turn generates its required native Split sentence recordings (no permanent Full Turn files).' : ''}
            </p>
          )}
        </section>

        {/* 2. Independent Batch Variant Jobs (1..8) */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>Generation Jobs ({jobs.length}/{MAX_BATCH_JOBS})</span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Add variants to clone the selected scope with independent voice, render rate, and pitch. Jobs execute sequentially under durable revision fences.
              </p>
            </div>
            <button
              type="button"
              disabled={executeBusy || jobs.length >= MAX_BATCH_JOBS}
              data-book-qa-gen-add-variant="true"
              onClick={handleAddVariant}
              className={`min-h-8 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 px-2.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Variant</span>
            </button>
          </div>

          <div className="space-y-2">
            {jobs.map((job, idx) => (
              <div
                key={job.id}
                data-book-qa-gen-job={idx}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-2.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-black text-emerald-800 dark:text-emerald-200">
                      Job {idx + 1}
                    </span>
                    <select
                      aria-label={`Job ${idx + 1} voice profile source`}
                      data-book-qa-gen-job-mode={idx}
                      disabled={executeBusy}
                      value={job.mode}
                      onChange={e => updateJob(job.id, { mode: e.target.value })}
                      className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-xs font-semibold"
                    >
                      {capturedPackageContext && (
                        <option value="package">Saved Package Targets ({capturedPackageName || 'Audio Package'})</option>
                      )}
                      {!capturedPackageContext && (
                        <option value="current">Current Workspace Recording Settings</option>
                      )}
                      <option value="custom">Custom / Alternative Edge Profile</option>
                    </select>
                  </div>
                  {jobs.length > 1 && (
                    <button
                      type="button"
                      disabled={executeBusy}
                      aria-label={`Remove job ${idx + 1}`}
                      onClick={() => removeJob(job.id)}
                      className={`h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-red-600 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {job.mode === 'package' && packageCastSummary && (
                  <p
                    data-book-qa-gen-package-summary="true"
                    className="text-[11px] text-slate-600 dark:text-slate-300 pt-0.5"
                  >
                    {packageCastSummary}
                  </p>
                )}

                {job.mode === 'custom' && (
                  <div className="space-y-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                    {capturedPackageContext && (
                      <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                        Different-profile generation saves as an Alternative Recording. Any exact gap in {capturedPackageName || 'the recipe'} stays open; use explicit Edit Package to adopt exceptions.
                      </p>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {effectiveChannels.includes('text') && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 space-y-1.5">
                          <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">EN Variant Target</span>
                          <select
                            aria-label={`Job ${idx + 1} EN Edge voice`}
                            data-book-qa-gen-job-voice={`${idx}-text`}
                            disabled={executeBusy}
                            value={job.enVoiceId}
                            onChange={e => updateJob(job.id, { enVoiceId: e.target.value })}
                            className={SELECT_CLASS}
                          >
                            <EdgeVoiceOptgroups voices={edgeVoices} language="en" selectedVoiceId={job.enVoiceId} />
                          </select>
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="text-[10px] text-slate-600 dark:text-slate-300 space-y-0.5">
                              <span>Rate ({formatSignedPercent(job.enRate)})</span>
                              <input
                                type="range"
                                min={-50}
                                max={50}
                                step={5}
                                data-book-qa-gen-job-rate={`${idx}-text`}
                                disabled={executeBusy}
                                value={job.enRate}
                                onChange={e => updateJob(job.id, { enRate: Number(e.target.value) })}
                                className="w-full accent-emerald-600"
                              />
                            </label>
                            <label className="text-[10px] text-slate-600 dark:text-slate-300 space-y-0.5">
                              <span>Pitch ({formatSignedHz(job.enPitch)})</span>
                              <input
                                type="range"
                                min={-20}
                                max={20}
                                step={2}
                                data-book-qa-gen-job-pitch={`${idx}-text`}
                                disabled={executeBusy}
                                value={job.enPitch}
                                onChange={e => updateJob(job.id, { enPitch: Number(e.target.value) })}
                                className="w-full accent-emerald-600"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                      {effectiveChannels.includes('meaning') && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 space-y-1.5">
                          <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-300">ID Variant Target</span>
                          <select
                            aria-label={`Job ${idx + 1} ID Edge voice`}
                            data-book-qa-gen-job-voice={`${idx}-meaning`}
                            disabled={executeBusy}
                            value={job.idVoiceId}
                            onChange={e => updateJob(job.id, { idVoiceId: e.target.value })}
                            className={SELECT_CLASS}
                          >
                            <EdgeVoiceOptgroups voices={edgeVoices} language="id" selectedVoiceId={job.idVoiceId} />
                          </select>
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="text-[10px] text-slate-600 dark:text-slate-300 space-y-0.5">
                              <span>Rate ({formatSignedPercent(job.idRate)})</span>
                              <input
                                type="range"
                                min={-50}
                                max={50}
                                step={5}
                                data-book-qa-gen-job-rate={`${idx}-meaning`}
                                disabled={executeBusy}
                                value={job.idRate}
                                onChange={e => updateJob(job.id, { idRate: Number(e.target.value) })}
                                className="w-full accent-emerald-600"
                              />
                            </label>
                            <label className="text-[10px] text-slate-600 dark:text-slate-300 space-y-0.5">
                              <span>Pitch ({formatSignedHz(job.idPitch)})</span>
                              <input
                                type="range"
                                min={-20}
                                max={20}
                                step={2}
                                data-book-qa-gen-job-pitch={`${idx}-meaning`}
                                disabled={executeBusy}
                                value={job.idPitch}
                                onChange={e => updateJob(job.id, { idPitch: Number(e.target.value) })}
                                className="w-full accent-emerald-600"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Feedback / Errors / Progress */}
        {genError && (
          <div
            role={genError.code === 'AUDIO_CANCELLED' ? 'status' : 'alert'}
            data-book-qa-gen-error={genError.code || 'ERROR'}
            className={`rounded-xl border p-3 text-xs flex flex-wrap items-center justify-between gap-2 ${genError.code === 'AUDIO_CANCELLED'
              ? 'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 text-red-800 dark:text-red-200'}`}
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-bold">{genError.code === 'AUDIO_CANCELLED' ? 'Generation cancelled' : genError.code || 'Generation stopped'}</p>
                <p>{genError.message}</p>
                {genResult?.result?.committed > 0 && (
                  <p>Recordings committed before stopping: {genResult.result.committed}. Review a fresh preview to continue.</p>
                )}
                {genError.operationId && (
                  <p className="font-mono text-[10px] mt-0.5">Operation ID: {genError.operationId}</p>
                )}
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
                className={`min-h-8 rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Refresh Library</span>
              </button>
            )}
          </div>
        )}

        {genNotice && (
          <div
            role="status"
            data-book-qa-gen-status="true"
            className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{genNotice}</span>
          </div>
        )}

        {repairFeedback && (
          <div
            role={repairFeedback.ok ? 'status' : 'alert'}
            className={`rounded-xl border px-3 py-2 text-xs ${
              repairFeedback.ok
                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
                : 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200'
            }`}
          >
            {repairFeedback.message}
          </div>
        )}

        {genProgress && (
          <div
            data-book-qa-gen-progress="true"
            className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 space-y-1.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-indigo-900 dark:text-indigo-100 inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>
                  {genProgress.jobCount > 1 ? `Job ${(genProgress.jobIndex ?? 0) + 1}/${genProgress.jobCount} · ` : ''}
                  {PHASE_LABELS[genProgress.phase] || genProgress.phase}
                </span>
              </span>
              <span className="font-mono text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
                Committed: {genProgress.committed ?? 0} · Composed: {genProgress.completedCompositions ?? 0} · Remaining: {genProgress.remainingPlanned ?? 0}
              </span>
            </div>
          </div>
        )}
        {genResult?.isBatch && Array.isArray(genResult.result?.jobs) && (
          <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            {genResult.result.jobs.map((jr, idx) => (
              <p key={idx}>
                Job {idx + 1}: {jr.committed ?? 0} committed · {jr.alreadyAvailable ?? 0} already verified
                {jr.stopped ? ` · Stopped (${jr.stopped.code})` : ''}
              </p>
            ))}
          </div>
        )}

        {/* 3. Automatic Live Preview Indicator + Immutable Per-Job Preview Results */}
        {previewBusy && !visiblePreview && (
          <div
            role="status"
            data-book-qa-gen-auto-preview-busy="true"
            className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20 px-3.5 py-3 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
          >
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>Checking verified recordings and building generation preview…</span>
          </div>
        )}

        {visiblePreview && (
          <section
            data-book-qa-gen-preview="true"
            className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/15 p-3 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-black text-emerald-950 dark:text-emerald-100">
                  Verified Preview · {visiblePreview.scopeLabel}
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Locked to Text rev #{visiblePreview.revision} · Coverage rev #{visiblePreview.coverageRevision}. Single-use service preview handle.
                </p>
              </div>
            </div>

            {visiblePreview.jobs.map((jobPreview, idx) => {
              const s = jobPreview.summary || {};
              const rows = jobPreview.rows || [];
              const expanded = Boolean(expandedJobs[idx]);
              const altCount = rows.filter(r => r.recordingIntent === 'alternative').length;
              return (
                <div
                  key={idx}
                  data-book-qa-gen-preview-job={idx}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-2.5 space-y-2"
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpandedJobs(prev => ({ ...prev, [idx]: !prev[idx] }))}
                    className={`w-full flex flex-wrap items-center justify-between gap-2 text-left text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {expanded ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>
                        Job {idx + 1} · {jobPreview.customProfilesByChannel
                          ? `Custom (${Object.entries(jobPreview.customProfilesByChannel).map(([ch, p]) => `${formatBookChannelLabel(ch)}: ${formatEdgeVoiceFriendlyName(p.voiceId, edgeVoices)} ${formatSignedPercent(p.rate)}`).join(' · ')})`
                          : (capturedPackageName || 'Current Targets')}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-emerald-800 dark:text-emerald-200">
                        Synth: {s.estimatedUniqueEdgeSynthesis ?? 0}
                      </span>
                      <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 text-indigo-800 dark:text-indigo-200">
                        Reuse: {s.verifiedPhysicalReuse ?? 0}
                      </span>
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                        Ready: {s.alreadyAvailable ?? 0}
                      </span>
                      {(s.compositions ?? 0) > 0 && (
                        <span className="rounded-full bg-teal-100 dark:bg-teal-950/60 px-2 py-0.5 text-teal-800 dark:text-teal-200">
                          Compose Full: {s.compositions}
                        </span>
                      )}
                      {(s.blocked ?? 0) > 0 && (
                        <span className="rounded-full bg-red-100 dark:bg-red-950/60 px-2 py-0.5 text-red-700 dark:text-red-200">
                          Blocked: {s.blocked}
                        </span>
                      )}
                    </span>
                  </button>

                  {altCount > 0 && (
                    <p
                      data-book-qa-gen-alt-disclosure="true"
                      className="rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 px-2 py-1 text-[10px] font-semibold text-amber-800 dark:text-amber-200"
                    >
                      {altCount} row{altCount === 1 ? '' : 's'} target an Alternative Recording — exact package coverage gaps remain open.
                    </p>
                  )}

                  {expanded && (
                    <ul className="max-h-56 overflow-y-auto overscroll-contain space-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                      {rows.map(row => (
                        <li
                          key={row.id}
                          data-book-qa-gen-row-action={row.action}
                          className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/60 px-2.5 py-1.5 text-[11px] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.25 text-[9px] font-black mr-1.5">
                              {formatBookChannelLabel(row.channel)}
                            </span>
                            <span className="font-semibold text-slate-800 dark:text-slate-100">{formatRowOwnerLabel(row)}</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 ml-1.5">
                              ({REPRESENTATION_META[row.representation]?.short || row.representation})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              row.action === 'blocked'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-200'
                                : row.action === 'synthesize' || row.action === 'compose'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                                  : row.action === 'bind-existing'
                                    ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}>
                              {formatRowActionLabel(row)}
                            </span>
                            {row.reason === 'exact-byte-repair' && row.request && (
                              <label className={`min-h-7 rounded-md border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 px-2 text-[10px] font-bold text-red-700 dark:text-red-300 inline-flex items-center gap-1 cursor-pointer ${SHARED_CONTROL_TOKENS.focusRing}`}>
                                <Wrench className="w-3 h-3" aria-hidden="true" />
                                <span>{repairBusyRowId === row.id ? 'Repairing…' : 'Repair Bytes'}</span>
                                <input
                                  type="file"
                                  accept=".mp3,.wav,audio/*"
                                  disabled={Boolean(repairBusyRowId) || executeBusy}
                                  className="sr-only"
                                  onChange={e => {
                                    const f = e.target.files?.[0];
                                    e.target.value = '';
                                    if (f) void handleRepairRowFile(row, f);
                                  }}
                                />
                              </label>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>

      {/* Footer Actions */}
      <footer className="flex-shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {executeBusy
            ? 'Cancel preserves already-committed recordings. No background queue.'
            : previewBusy
              ? 'Updating preview automatically…'
              : 'Preview updates automatically. Confirm & Generate starts synthesis.'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {executeBusy ? (
            <button
              type="button"
              data-book-qa-gen-cancel="true"
              onClick={() => genAbortRef.current?.abort()}
              className={`min-h-9 rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/40 px-3 text-xs font-bold text-red-700 dark:text-red-200 inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel Remaining</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={!builtScope || !effectiveReps.length || stalePackageCapture}
                data-book-qa-gen-preview-btn="true"
                onClick={() => { void handlePreview(); }}
                className={`min-h-9 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 px-3 text-xs font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                {previewBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>Refresh Preview</span>
              </button>
              <button
                type="button"
                disabled={!visiblePreview || totalPlannedOps === 0 || previewBusy}
                data-book-qa-gen-confirm-btn="true"
                onClick={() => { void handleConfirmGenerate(); }}
                className={`min-h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Confirm &amp; Generate{visiblePreview ? ` (${totalPlannedOps})` : ''}</span>
              </button>
            </>
          )}
        </div>
      </footer>
    </dialog>
  );
}
