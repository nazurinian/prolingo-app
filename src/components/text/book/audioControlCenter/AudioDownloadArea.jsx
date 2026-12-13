import { useNavigationLayer } from '../../../../services/navigation/appNavigation.js';
import React, { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import LocalMissingDownloadConfiguration from './LocalMissingDownloadConfiguration.jsx';
import {
  Download, Upload, ArrowLeft, Plus, Minus, ChevronDown, ChevronRight,
  CheckCircle2, AlertTriangle, Loader2, RefreshCcw, Save, BookmarkPlus, Layers, XCircle
} from 'lucide-react';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import { canonicalJsonStringify } from '../../../../domain/text/textCanonicalFingerprintDomain.js';
import { formatBookQaError, formatSignedHz, formatSignedPercent } from '../bookQaAudioUiUtils.js';
import CompactVoiceDropdown from './CompactVoiceDropdown.jsx';
import DownloadTargetTree from './DownloadTargetTree.jsx';
import SampleAuditionButton from './SampleAuditionButton.jsx';
import AvailableLocalAudioFilters from './AvailableLocalAudioFilters.jsx';
import PresetListFilters from './PresetListFilters.jsx';
import PresetDownloadTargets from './PresetDownloadTargets.jsx';
import PresetCompositionSummary from './PresetCompositionSummary.jsx';
import {
  B7_MAX_BATCHES,
  B7_ALL_REPRESENTATIONS,
  REPRESENTATION_LABELS,
  buildBookTargetHierarchy,
  buildCanonicalEdgeProfile,
  buildDirectVariantsFromHolders,
  collectAllTreeLeaves,
  createBlankBatchHolder,
  defaultLibraryFilters,
  describeLocalAudioProfiles,
  describePresetCoverage,
  describePresetDownloadEligibility,
  filterBookPresets,
  formatRecordedCoverage,
  filterLocalAudioProfiles,
  findHolderConflicts,
  formatChannelShort,
  formatCompactVoiceName,
  formatRenderVariantBadge,
  groupAvailableLocalAudio,
  groupLocalMissingTargets,
  groupEdgeVoicesByRegionList,
  getEligibleEdgeVoicesForChannel,
  getOtherBatchDuplicateMap,
  getRoleListForBook,
  hasHolderContent,
  isVoiceCompleteForContext,
  presetTargetKey,
  validateBatchHolderDraft
} from './audioControlCenterUtils.js';

const DEFAULT_REPS = B7_ALL_REPRESENTATIONS;
const PRESET_DOWNLOAD_MAX_JOBS = 8;
const PRESET_DOWNLOAD_PAGE_SIZE = 10;
const makePresetDownloadConfig = (recipe, route = null) => ({
  revision: recipe.revision, channels: route?.channels ?? ['text', 'meaning'],
  representations: route?.representations ?? DEFAULT_REPS, mode: 'all', targets: []
});
const downloadProgressPercent = progress => {
  if (progress?.total == null) return undefined;
  if (progress.remaining === 0 && ['finished', 'refreshing'].includes(progress.phase)) return 100;
  return progress.total ? Math.min(99, Math.floor(progress.processed / progress.total * 100)) : 0;
};
const leafKey = ({ representation, ownerUid }) => JSON.stringify([representation, ownerUid]);
const describeDownloadFailure = (workspace, target, edgeVoices) => {
  if (!target) return '';
  const card = workspace.blocks.find(row => row.uid === target.cardUid);
  const sentence = card?.segments.find(row => row.uid === target.segmentUid);
  const unit = card?.units?.find(row => row.id === sentence?.unitId);
  const unitIndex = card?.units?.indexOf(unit) ?? -1;
  const sentenceIndex = sentence && card.segments.filter(row => row.unitId === sentence.unitId).indexOf(sentence);
  const role = target.slot === 'mainTitle' ? 'Title' : target.kind === 'heading' ? 'Heading'
    : card?.blockType === 'conversation' ? sentence?.speaker || 'Full Conversation' : 'Narrator';
  const place = [role, card && (card.title || `Card ${workspace.blocks.indexOf(card) + 1}`),
    unit && (unit.label || `${unit.kind === 'turn' ? 'Turn' : 'Section'} ${unitIndex + 1}`),
    sentence && `Sentence ${sentenceIndex + 1}`].filter(Boolean).join(' · ');
  const voice = target.voiceId ? formatCompactVoiceName(target.voiceId, edgeVoices) : '';
  return [place, formatChannelShort(target.channel), voice].filter(Boolean).join(' · ');
};

const createHolders = () => Array.from({ length: B7_MAX_BATCHES }, (_, index) => createBlankBatchHolder(index));

const defaultConfiguration = (arrangement, batchCount, holders) => ({ arrangement, batchCount, holders });
const defaultConfigKey = ({ arrangement, batchCount, holders }) =>
  canonicalJsonStringify([arrangement, batchCount, holders.slice(0, batchCount).map(({ draft }) => draft)]);

const presetConfigKey = (ids, configs) => canonicalJsonStringify([...ids].sort().map(id => {
  const config = configs[id];
  return [id, config?.revision, config?.mode, [...(config?.channels ?? [])].sort(),
    [...(config?.representations ?? [])].sort(), config?.mode === 'selected' ? [...config.targets].sort() : []];
}));

const methodLabels = { default: 'Default download', preset: 'Preset download', 'local-missing': 'Local Missing download' };
const bookChanged = 'book-changed';

export default function AudioDownloadArea({
  connection,
  workspace,
  inventory,
  inventoryStatus,
  inventoryError,
  sessionRevision,
  coverageRevision,
  onReloadInventory,
  presets = [],
  edgeVoices = [],
  sampleAudition = null,
  currentBook,
  active,
  command,
  onConsumeCommand,
  onActivityChange,
  browserVoices,
  contextualRoute = null,
  onConsumeContextualRoute,
  onNavigateImport,
  onNavigatePlayer,
  onOpenPresetEditor,
  libraryFilters,
  onLibraryFiltersChange
}) {
  // Landing read-only EN / ID informational tab (B7 §2: NEVER mutates download channels or playback!)
  const [infoChannel, setInfoChannel] = useState('text');
  const [expandedProfiles, setExpandedProfiles] = useState({});
  const [presetFilters, setPresetFilters] = useState({});
  const [presetPage, setPresetPage] = useState(1);
  const [presetStage, setPresetStage] = useState('select');
  const presetHeadingRef = useRef(null);
  const approvalHeadingRef = useRef(null);
  const activityRef = useRef(null);
  const focusPresetStage = useRef(false);
  useEffect(() => {
    if (!focusPresetStage.current || !presetHeadingRef.current) return;
    focusPresetStage.current = false;
    presetHeadingRef.current.focus();
  }, [presetStage]);
  const changePresetStage = stage => {
    focusPresetStage.current = true;
    setPresetStage(stage);
  };
  const channelLibrary = inventory?.byChannel?.[infoChannel];
  const profileRows = useMemo(() => describeLocalAudioProfiles(channelLibrary, infoChannel, edgeVoices), [channelLibrary, infoChannel, edgeVoices]);
  const libraryState = libraryFilters?.[infoChannel] ?? defaultLibraryFilters;
  const { search, locale, format, status, render, sort } = libraryState;
  const filters = { search, locale, format, status, render, sort };

  // Download editor visibility (B7 §2 / B7-01: hidden until explicit Download Audio or contextual route!)
  const [holders, setHolders] = useState(createHolders);
  const [editorOpen, setEditorOpen] = useState(false);
  const [method, setMethod] = useState('default');
  const [localRoute, setLocalRoute] = useState(null);
  const [localChoices, setLocalChoices] = useState({});
  const [arrangement, setArrangement] = useState('single');
  const [batchCount, setBatchCount] = useState(1);
  const [activeBatchIdx, setActiveBatchIdx] = useState(0);
  const [focusedComboRole, setFocusedComboRole] = useState('narratorSplit');
  const [inspectAllTargets, setInspectAllTargets] = useState(false);
  const [selectedPresetIds, setSelectedPresetIds] = useState([]);
  const [presetConfigs, setPresetConfigs] = useState({});
  const [focusedPreset, setFocusedPreset] = useState(null);
  const [presetRoutes, setPresetRoutes] = useState({});
  const [defaultBaseline, setDefaultBaseline] = useState(() => defaultConfiguration('single', 1, createHolders()));
  const [presetBaseline, setPresetBaseline] = useState({ ids: [], configs: {}, routes: {} });
  const [parkedDraft, setParkedDraft] = useState(null);

  // Authoritative preview / execution / cancellation state
  const [previewState, setPreviewState] = useState(null); // { plan, kind: 'default'|'preset'|'context', totals, jobs }
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [execProgress, setExecProgress] = useState(null);
  const [execOutcome, setExecOutcome] = useState(null); // { status: 'completed'|'cancelled'|'failed'|'noop', committed, remaining, message }
  const [confirmDialog, setConfirmDialog] = useState(null); // { title, body, confirmLabel, onConfirm }
  const [presetSaveBusy, setPresetSaveBusy] = useState(false);
  useEffect(() => {
    if (active && previewState?.kind === 'preset') approvalHeadingRef.current?.focus();
  }, [active, previewState]);

  const abortRef = useRef(null);
  const reviewRevision = useRef(0);
  const invalidatePreview = useCallback(() => {
    reviewRevision.current++;
    setPreviewState(null);
    setPreviewError(null);
  }, []);
  useEffect(() => () => {
    reviewRevision.current++;
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);
  useEffect(() => {
    if (!currentBook) abortRef.current?.abort(bookChanged);
  }, [currentBook]);

  const hierarchy = useMemo(() => buildBookTargetHierarchy(workspace), [workspace]);
  const roleList = useMemo(() => getRoleListForBook(workspace), [workspace]);
  const allTreeLeaves = useMemo(() => collectAllTreeLeaves(hierarchy), [hierarchy]);
  const leafIds = useMemo(() => new Map(allTreeLeaves.map(leaf => [leafKey(leaf), leaf.id])), [allTreeLeaves]);
  const edgeCatalog = useMemo(() => edgeVoices.map(({ id, available, unavailable }) => ({ id, available, unavailable })), [edgeVoices]);
  const inventoryCurrent = inventoryStatus === 'ready' && inventory?.revision === sessionRevision && inventory?.coverageRevision === coverageRevision;
  const running = Boolean(execProgress);
  const progressPercent = downloadProgressPercent(execProgress);
  const projectedInventory = inventoryCurrent || running ? inventory : null;
  const projectionRevision = running ? (previewState?.plan.preview ?? previewState?.plan)?.revision : sessionRevision;
  const scope = useMemo(() => ({ workspaceId: workspace?.id, workspaceUid: workspace?.uid }), [workspace?.id, workspace?.uid]);
  const projection = useMemo(() => {
    if ((!active && !running) || method !== 'preset' || !editorOpen || !connection?.presetDownloads
      || !scope.workspaceUid || !(projectionRevision >= 0)) return null;
    return connection.presetDownloads.projectPresets({ scope, inventory: projectedInventory, edgeVoices: edgeCatalog, browserVoices, routes: presetRoutes });
  }, [active, running, connection, scope, method, editorOpen, projectionRevision, projectedInventory, edgeCatalog, browserVoices, presetRoutes]);
  const presetEligibility = useMemo(() => new Map([...(projection ?? [])].map(([id, model]) => [
    id, { ...model, ...describePresetDownloadEligibility(model, inventoryCurrent || running ? 'ready' : inventoryStatus === 'error' ? 'error' : 'checking') }
  ])), [projection, inventoryStatus, inventoryCurrent, running]);
  const chosenPresets = selectedPresetIds.filter(id => presets.some(({ recipe }) => recipe.packageId === id));
  const presetCoverage = useMemo(() => new Map(presets.map(row => [row.recipe.packageId,
    describePresetCoverage(row, projection?.get(row.recipe.packageId), inventoryCurrent ? 'ready' : inventoryStatus === 'error' ? 'error' : 'checking')
  ])), [presets, projection, inventoryCurrent, inventoryStatus]);
  const matchingPresets = filterBookPresets(presets, presetFilters, presetCoverage);
  const presetPageCount = Math.max(1, Math.ceil(matchingPresets.length / PRESET_DOWNLOAD_PAGE_SIZE));
  const visiblePresetPage = Math.min(presetPage, presetPageCount);
  const pagePresets = matchingPresets.slice((visiblePresetPage - 1) * PRESET_DOWNLOAD_PAGE_SIZE, visiblePresetPage * PRESET_DOWNLOAD_PAGE_SIZE);
  const activePresetId = chosenPresets.includes(focusedPreset) ? focusedPreset : chosenPresets[0];
  const currentConfig = presetConfigs[activePresetId];
  const currentRoute = presetRoutes[activePresetId];
  const presetChannels = currentConfig?.channels ?? [];
  const presetReps = currentConfig?.representations ?? [];
  const presetScopeMode = currentConfig?.mode;
  const presetSelections = useMemo(() => new Map(selectedPresetIds.map(id => {
    const config = presetConfigs[id];
    const model = presetEligibility.get(id);
    const picked = new Set(config?.targets);
    const allows = row => config?.representations.includes(row.representation) && config.channels.includes(row.channel);
    const eligible = (model?.rows ?? []).filter(row => allows(row) && row.status === 'missing');
    const rows = (presetRoutes[id] ? model?.rows : model?.compositionRows)?.filter(allows) ?? [];
    const targets = eligible.filter(row => config.mode === 'all' || picked.has(presetTargetKey(row)));
    const unselectedLanguage = config?.mode === 'selected' ? config.channels.find(channel =>
      eligible.some(row => row.channel === channel) && !targets.some(row => row.channel === channel)) : null;
    return [id, { rows, targets, unselectedLanguage }];
  })), [selectedPresetIds, presetConfigs, presetEligibility, presetRoutes]);
  const currentPresetRows = presetSelections.get(activePresetId)?.rows ?? [];
  const presetRequests = useMemo(() => selectedPresetIds.map(id => {
    const recipe = presets.find(item => item.recipe.packageId === id)?.recipe;
    const config = presetConfigs[id];
    const selection = presetSelections.get(id);
    const valid = recipe && config?.revision === recipe.revision && !presetEligibility.get(id)?.staleScope;
    const issue = !valid ? 'Review the updated preset scope.'
      : !config.channels.length ? 'Choose a language.' : !config.representations.length ? 'Choose an audio format.'
        : selection?.unselectedLanguage ? 'Select at least one ' + formatChannelShort(selection.unselectedLanguage) + ' target or turn off that language.'
          : !selection?.targets.length ? 'No eligible targets in this configuration. Change scope or deselect this preset.' : null;
    return { id, recipe, config, targets: selection?.targets ?? [], issue };
  }), [selectedPresetIds, presets, presetConfigs, presetSelections, presetEligibility]);
  const presetReviewBlocked = !presetRequests.length || presetRequests.some(request => request.issue);

  const activeHolders = useMemo(() => holders.slice(0, batchCount), [holders, batchCount]);
  const currentHolder = activeHolders[activeBatchIdx] || activeHolders[0];
  const currentDefault = defaultConfiguration(arrangement, batchCount, holders);
  const defaultDirty = defaultConfigKey(currentDefault) !== defaultConfigKey(defaultBaseline);
  const localDirty = Object.keys(localChoices).length > 0;
  const presetDirty = presetConfigKey(selectedPresetIds, presetConfigs) !== presetConfigKey(presetBaseline.ids, presetBaseline.configs);
  const dirtyMethods = [defaultDirty && 'default', presetDirty && 'preset', localDirty && 'local-missing'].filter(Boolean);
  const dirtyMethod = dirtyMethods.includes(method) ? method : dirtyMethods[0];
  const draftMethod = dirtyMethod || parkedDraft?.method;
  const draftLabel = draftMethod ? methodLabels[draftMethod] : null;
  const draftBatchCount = dirtyMethod === 'default' ? batchCount : parkedDraft?.configuration?.batchCount;
  const draftDetail = draftMethod === 'preset'
    ? (dirtyMethod ? selectedPresetIds : parkedDraft.ids)
      .map(id => presets.find(row => row.recipe.packageId === id)?.recipe.name ?? 'Removed preset').join(', ') || 'Preset selection changed'
    : draftMethod === 'default' ? `${draftBatchCount} download ${draftBatchCount === 1 ? 'batch' : 'batches'}`
      : 'Scoped recording and format choices';
  const localGroups = useMemo(() => localRoute ? groupLocalMissingTargets(localRoute, workspace) : [], [localRoute, workspace]);
  const localReviewBlocked = !localRoute || !localGroups.length || localGroups.some(group =>
    group.unresolved.some(representation => !localChoices[group.key]?.[representation]));

  const outcome = execOutcome && execOutcome.status !== 'noop' ? execOutcome : null;
  useLayoutEffect(() => {
    onActivityChange?.(workspace, { draft: draftLabel, running, outcome });
  }, [workspace, draftLabel, running, outcome, onActivityChange]);

  const restoreDefault = value => {
    setArrangement(value.arrangement);
    setBatchCount(value.batchCount);
    setHolders(value.holders);
    setActiveBatchIdx(0);
  };

  const captureDraft = kind => kind === 'default'
    ? { method: kind, configuration: currentDefault, baseline: defaultBaseline, batch: activeBatchIdx, role: focusedComboRole }
    : kind === 'preset'
      ? { method: kind, ids: selectedPresetIds, configs: presetConfigs, routes: presetRoutes, baseline: presetBaseline,
        focus: focusedPreset, stage: presetStage }
      : { method: kind, route: localRoute, choices: localChoices };

  const resumeDraft = () => {
    if (running || !draftMethod) return;
    if (dirtyMethod) setMethod(dirtyMethod);
    else if (parkedDraft) {
      setMethod(parkedDraft.method);
      if (parkedDraft.method === 'default') {
        restoreDefault(parkedDraft.configuration);
        setDefaultBaseline(parkedDraft.baseline);
        setActiveBatchIdx(parkedDraft.batch);
        setFocusedComboRole(parkedDraft.role);
      } else if (parkedDraft.method === 'preset') {
        setSelectedPresetIds(parkedDraft.ids);
        setPresetConfigs(parkedDraft.configs);
        setPresetRoutes(parkedDraft.routes);
        setPresetBaseline(parkedDraft.baseline);
        setFocusedPreset(parkedDraft.focus);
        setPresetStage(parkedDraft.stage);
      } else {
        setLocalRoute(parkedDraft.route);
        setLocalChoices(parkedDraft.choices);
      }
      setParkedDraft(null);
    }
    setEditorOpen(true);
    invalidatePreview();
  };

  const discardDraft = () => {
    if (dirtyMethod === 'default') restoreDefault(defaultBaseline);
    else if (dirtyMethod === 'preset') {
      setSelectedPresetIds(presetBaseline.ids);
      setPresetConfigs(presetBaseline.configs);
      setPresetRoutes(presetBaseline.routes);
      setFocusedPreset(null);
      setPresetStage(presetBaseline.ids.length ? 'configure' : 'select');
    } else if (dirtyMethod === 'local-missing') setLocalChoices({});
    else setParkedDraft(null);
    invalidatePreview();
  };

  const parkDraft = kind => {
    if (!dirtyMethods.includes(kind)) return true;
    if (parkedDraft) {
      setPreviewError({ message: 'Resume or discard the current download draft before opening a different scope.' });
      return false;
    }
    setParkedDraft(captureDraft(kind));
    return true;
  };

  // Each contextual entry starts with a clean baseline. Any existing draft of
  // that method remains resumable, and an execution owns its current scope.
  const applyDownloadRoute = route => {
    if (!workspace || running) return;
    if (route.view === 'default-blank') {
      openDefaultDownload();
      return;
    }
    const kind = route.view === 'preset' ? 'preset'
      : route.view === 'local-missing' ? 'local-missing' : 'default';
    if (kind === 'preset') {
      const model = connection.presetDownloads.projectPresets({ scope, inventory: projectedInventory,
        edgeVoices: edgeCatalog, route, packageId: route.packageContext.packageId }).get(route.packageContext.packageId);
      const eligibility = describePresetDownloadEligibility(model, inventoryCurrent ? 'ready' : inventoryStatus);
      if (!eligibility.selectable) {
        setPreviewError({ message: eligibility.label });
        return;
      }
    }
    if (!parkDraft(kind)) return;
    invalidatePreview();
    setMethod(kind);
    setEditorOpen(true);
    setExecOutcome(null);

    if (kind === 'local-missing') {
      setLocalRoute(route);
      setLocalChoices({});
      return;
    }
    if (kind === 'preset') {
      const recipe = route.packageContext;
      const ids = [recipe.packageId];
      const configs = { [recipe.packageId]: makePresetDownloadConfig(recipe, route) };
      const routes = { [recipe.packageId]: route };
      setPresetStage('configure');
      setPresetRoutes(routes);
      setPresetConfigs(configs);
      setSelectedPresetIds(ids);
      setFocusedPreset(recipe.packageId);
      setPresetBaseline({ ids, configs, routes });
      return;
    }

    const roleKey = route.focusOrigin?.roleKey;
    const nextArrangement = roleKey ? 'combination' : 'single';
    const nextHolders = createHolders();
    const { draft } = nextHolders[0];
    const channels = route.channels?.length ? route.channels : ['text'];
    draft.channels = [...channels];
    draft.representations = route.representations?.length ? [...route.representations] : ['split'];
    const profile = route.profile;
    if (profile && channels.length === 1) {
      const choice = { voiceId: profile.voiceId, rate: profile.rate ?? 0, pitch: profile.pitch ?? 0 };
      if (roleKey) draft.comboByChannel[channels[0]][roleKey] = choice;
      else draft.singleByChannel[channels[0]] = choice;
    } else for (const request of route.requirements ?? []) {
      const { channel, profile: exact } = request;
      if (exact && draft.singleByChannel[channel]) draft.singleByChannel[channel] = {
        voiceId: exact.voiceId, rate: exact.rate ?? 0, pitch: exact.pitch ?? 0
      };
    }
    const { cardId, segmentId, speakerId, selected } = route.scope ?? {};
    if (cardId || segmentId || speakerId || selected?.length) {
      draft.scopeMode = 'selected';
      draft.selectedOwners = allTreeLeaves.filter(leaf => {
        if (!draft.representations.includes(leaf.representation)) return false;
        if (segmentId) return leaf.owner.segmentId === segmentId;
        if (speakerId) return leaf.roleKey === `speaker:${speakerId}`;
        if (cardId) return leaf.owner.cardId === cardId;
        return selected?.some(row => (!row.cardId || row.cardId === leaf.owner.cardId)
          && (!row.segmentId || row.segmentId === leaf.owner.segmentId)
          && (!row.heading || row.heading === leaf.owner.heading));
      }).map(leaf => leaf.id);
    }
    const baseline = defaultConfiguration(nextArrangement, 1, nextHolders);
    setDefaultBaseline(baseline);
    restoreDefault(baseline);
    if (roleKey) setFocusedComboRole(roleKey);
  };

  const consumeRoute = useEffectEvent(route => {
    onConsumeContextualRoute?.();
    try { applyDownloadRoute(route); }
    catch (error) { setPreviewError(formatBookQaError(error)); }
  });
  useEffect(() => {
    if (contextualRoute) consumeRoute(contextualRoute);
  }, [contextualRoute]);

  useEffect(() => {
    if (active || running) return;
    setEditorOpen(false);
    setConfirmDialog(null);
    invalidatePreview();
  }, [active, running, invalidatePreview]); // Keep a running operation mounted across navigation.

  const consumeCommand = useEffectEvent(({ action }) => {
    onConsumeCommand?.();
    if (action === 'resume') resumeDraft();
    else if (action === 'show-activity') activityRef.current?.focus();
    else if (!running) handleReturnToLanding();
  });
  useEffect(() => {
    if (command && active) consumeCommand(command);
  }, [command, active]);

  const conflicts = useMemo(
    () => findHolderConflicts({ holders, batchCount, arrangement, workspace }),
    [holders, batchCount, arrangement, workspace]
  );

  const currentValidation = useMemo(
    () => validateBatchHolderDraft({ holder: currentHolder, arrangement, workspace, hierarchy, conflicts }),
    [currentHolder, arrangement, workspace, hierarchy, conflicts]
  );
  const invalidHolder = activeHolders.find(holder => !holder.savedSnapshot || holder.dirty
    || !validateBatchHolderDraft({ holder: { ...holder, draft: holder.savedSnapshot }, arrangement, workspace, hierarchy, conflicts }).valid);
  const holderReviewIssue = invalidHolder ? `Complete and save ${invalidHolder.label}.` : conflicts[0]?.message;

  const mutateHolderDraft = useCallback((idx, updater) => {
    setHolders(prev => prev.map((h, i) => {
      if (i !== idx) return h;
      const nextDraft = structuredClone(h.draft);
      updater(nextDraft);
      const baseline = h.savedSnapshot ?? defaultBaseline.holders[i].draft;
      return { ...h, draft: nextDraft, dirty: canonicalJsonStringify(nextDraft) !== canonicalJsonStringify(baseline) };
    }));
    invalidatePreview();
  }, [invalidatePreview, defaultBaseline]);

  const handleToggleChannel = ch => {
    mutateHolderDraft(activeBatchIdx, draft => {
      if (draft.channels.includes(ch)) {
        // B7 §3.3: Disabling excludes channel WITHOUT deleting its draft settings!
        draft.channels = draft.channels.filter(c => c !== ch);
      } else {
        draft.channels = ['text', 'meaning'].filter(c => c === ch || draft.channels.includes(c));
      }
    });
  };

  const handleStepBatchCount = delta => {
    if (delta > 0) {
      setBatchCount(prev => Math.min(B7_MAX_BATCHES, prev + delta));
      invalidatePreview();
      return;
    }
    const next = Math.max(1, batchCount + delta);
    if (next === batchCount) return;
    if (next < batchCount) {
      const removed = holders[next];
      if (hasHolderContent(removed)) {
        setConfirmDialog({
          title: `Remove ${removed.label}?`,
          body: `${removed.label} contains configured settings. Removing it will clear its staged download configuration.`,
          confirmLabel: `Remove ${removed.label}`,
          onConfirm: () => {
            setHolders(prev => prev.map((h, i) => (i === next ? createBlankBatchHolder(i) : h)));
            setBatchCount(next);
            if (activeBatchIdx >= next) setActiveBatchIdx(next - 1);
            invalidatePreview();
            setConfirmDialog(null);
          }
        });
        return;
      }
    }
    setBatchCount(next);
    if (activeBatchIdx >= next) setActiveBatchIdx(next - 1);
    invalidatePreview();
  };

  const handleArrangementChange = nextArr => {
    if (nextArr === arrangement) return;
    const hasConfigured = activeHolders.some(hasHolderContent);
    const apply = () => {
      setArrangement(nextArr);
      setHolders([0, 1, 2, 3].map(createBlankBatchHolder));
      setBatchCount(1);
      setActiveBatchIdx(0);
      invalidatePreview();
      setConfirmDialog(null);
    };
    if (hasConfigured) {
      setConfirmDialog({
        title: `Switch to ${nextArr === 'single' ? 'Single Voice' : 'Voice Combination'}?`,
        body: 'Switching arrangement clears the current staged batch configurations so voices and scopes stay cleanly separated.',
        confirmLabel: 'Switch Arrangement',
        onConfirm: apply
      });
    } else {
      apply();
    }
  };

  const handleSaveCurrentHolder = () => {
    if (!currentValidation.valid || !currentHolder.dirty && currentHolder.savedSnapshot) return;
    setHolders(prev => prev.map((h, i) => (
      i === activeBatchIdx
        ? { ...h, savedSnapshot: structuredClone(h.draft), dirty: false }
        : h
    )));
    invalidatePreview();
  };

  const handleDiscardCurrentEdits = () => {
    setHolders(prev => prev.map((h, i) => {
      if (i !== activeBatchIdx) return h;
      return h.savedSnapshot
        ? { ...h, draft: structuredClone(h.savedSnapshot), dirty: false }
        : defaultBaseline.holders[i];
    }));
    invalidatePreview();
  };

  const handleRemoveSavedHolder = idx => {
    const target = holders[idx];
    setConfirmDialog({
      title: `Clear ${target.label}?`,
      body: `Clear the saved configuration in ${target.label}?`,
      confirmLabel: 'Clear Configuration',
      onConfirm: () => {
        setHolders(prev => prev.map((h, i) => (i === idx ? createBlankBatchHolder(i) : h)));
        invalidatePreview();
        setConfirmDialog(null);
      }
    });
  };

  const handleReturnToLanding = () => {
    if (running) return;
    setEditorOpen(false);
    invalidatePreview();
    setConfirmDialog(null);
  };

  useNavigationLayer(active && editorOpen && !running, handleReturnToLanding, 'download', 25);
  useNavigationLayer(active && editorOpen && !running && Boolean(previewState), invalidatePreview, 'preview', 30);
  useNavigationLayer(active && Boolean(confirmDialog), () => setConfirmDialog(null), 'confirmation', 60);

  const openDefaultDownload = () => {
    if (!defaultDirty) {
      const baseline = defaultConfiguration('single', 1, createHolders());
      setDefaultBaseline(baseline);
      restoreDefault(baseline);
    }
    if (!presetDirty) {
      setPresetBaseline({ ids: [], configs: {}, routes: {} });
      setSelectedPresetIds([]);
      setPresetConfigs({});
      setPresetRoutes({});
      setFocusedPreset(null);
      setPresetStage('select');
    }
    setEditorOpen(true);
    setMethod('default');
    setExecOutcome(null);
    invalidatePreview();
  };

  const makeStamp = useCallback((review = reviewRevision.current) => ({
    expectedRevision: connection.session.getState().revision,
    expectedCoverageRevision: connection.audio.getCoverageRevision(),
    isCurrent: () => review === reviewRevision.current
      && connection.session.getState().view?.selection?.workspaceId === workspace?.id
  }), [connection, workspace?.id]);

  const updatePresetConfig = patch => {
    setPresetConfigs(previous => ({ ...previous, [activePresetId]: { ...previous[activePresetId], ...patch } }));
    invalidatePreview();
  };

  const refreshPresetConfig = (widen = false) => {
    const recipe = presets.find(row => row.recipe.packageId === activePresetId)?.recipe;
    if (!recipe || !currentConfig) return;
    try {
      const route = currentRoute && !widen ? connection.presetAudio.describeNavigation({ ...currentRoute, action: 'download',
        packageContext: { ...currentRoute.packageContext, revision: recipe.revision } }) : null;
      setPresetRoutes(previous => ({ ...previous, [activePresetId]: route }));
      updatePresetConfig(widen ? makePresetDownloadConfig(recipe) : { revision: recipe.revision, mode: 'selected', targets: [] });
    } catch (error) { setPreviewError(formatBookQaError(error)); }
  };

  // Run authoritative C2-HF1 Preview (Default or Preset)
  const handleRunPreview = async () => {
    if (!connection?.presetDownloads || !workspace) return;
    if ((method === 'default' && holderReviewIssue) || (method === 'local-missing' && localReviewBlocked)) return;
    if (method === 'preset' && (presetStage !== 'configure' || !inventoryCurrent || presetReviewBlocked || presetRequests.length > PRESET_DOWNLOAD_MAX_JOBS)) return;
    const stamp = makeStamp(++reviewRevision.current);
    setPreviewState(null);
    setPreviewLoading(true);
    setPreviewError(null);
    setExecOutcome(null);
    try {
      if (method === 'local-missing') {
        const edgeCatalog = edgeVoices.map(({ id, available, unavailable }) => ({ id, available, unavailable }));
        const optionsByChannel = Object.fromEntries(['text', 'meaning'].map(channel => [channel, { preferences: { edgeVoices: edgeCatalog } }]));
        const plan = await connection.presetDownloads.previewLocalMissing(localRoute, { choices: localChoices, optionsByChannel, ...stamp });
        if (!stamp.isCurrent()) return;
        const { totals, jobs } = plan.preview;
        setPreviewState({ plan, kind: 'local-missing', totals, jobs, isCurrent: stamp.isCurrent });
        if (totals.uniqueNewSynthesis === 0 && totals.reusable === 0 && totals.composable === 0 && totals.blocked === 0) {
          setExecOutcome({ status: 'noop', committed: 0, remaining: 0, message: 'All selected audio is already verified on this device.' });
        }
      } else if (method === 'default') {
        const rawVariants = buildDirectVariantsFromHolders({
          holders: activeHolders,
          arrangement,
          workspace,
          hierarchy,
          edgeVoices
        });
        const byHolder = Map.groupBy(rawVariants, job => job.holderId);
        const empty = activeHolders.find(holder => !byHolder.has(holder.id));
        if (empty) throw new Error(`${empty.label} has no eligible audio targets. Edit its configuration.`);
        const plan = await connection.presetDownloads.previewHolders({
          arrangement,
          holders: activeHolders.map(holder => byHolder.get(holder.id)),
          ...stamp
        });
        if (!stamp.isCurrent()) return;
        const totals = plan.preview.totals;
        setPreviewState({ plan, kind: 'default', totals, jobs: plan.preview.jobs, isCurrent: stamp.isCurrent });
        if (totals.uniqueNewSynthesis === 0 && totals.reusable === 0 && totals.composable === 0 && totals.blocked === 0) {
          setExecOutcome({
            status: 'noop',
            committed: 0,
            remaining: 0,
            message: 'Already available — all requested audio is verified on this device.'
          });
        }
      } else {
        const channels = [...new Set(presetRequests.flatMap(request => request.config.channels))];
        const representations = [...new Set(presetRequests.flatMap(request => request.config.representations))];
        const optionsByChannel = Object.fromEntries(channels.map(ch => [ch, { preferences: { edgeVoices: edgeCatalog } }]));
        const preview = await connection.presetDownloads.previewPresets({
          presets: presetRequests.map(({ id, config, targets }) => ({ packageId: id, revision: config.revision,
            targets, ...(presetRoutes[id] ? { route: presetRoutes[id] } : {}) })),
          scope,
          channels,
          representations,
          optionsByChannel,
          ...stamp
        });
        if (!stamp.isCurrent()) return;
        setPreviewState({ plan: preview, kind: 'preset', totals: preview.totals, jobs: preview.jobs, isCurrent: stamp.isCurrent });
        if (preview.totals.uniqueNewSynthesis === 0 && preview.totals.reusable === 0 && preview.totals.composable === 0 && preview.totals.blocked === 0) {
          setExecOutcome({
            status: 'noop',
            committed: 0,
            remaining: 0,
            message: preview.totals.logicalRequirements
              ? 'Already available — all recorded requirements for the selected preset(s) are ready.'
              : 'No recorded audio is requested by these presets in the selected scope.'
          });
        }
      }
    } catch (err) {
      if (stamp.isCurrent()) setPreviewError(formatBookQaError(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const approvedPlan = previewState?.plan?.preview ?? previewState?.plan;
  const previewCurrent = approvedPlan?.revision === sessionRevision && approvedPlan?.coverageRevision === coverageRevision;

  // Confirm the immutable batch. Keep receipt totals even when inventory refresh fails.
  const handleConfirmDownload = async () => {
    if (abortRef.current || !previewCurrent || !previewState?.isCurrent() || !connection?.presetDownloads || (previewState.kind === 'default' && holderReviewIssue)
      || (previewState.kind === 'local-missing' && localReviewBlocked)) return;
    const controller = new AbortController();
    abortRef.current = controller;
    let latest = { phase: 'starting', processed: 0, committed: 0 };
    setExecProgress(latest);
    setExecOutcome(null);
    setPreviewError(null);
    let result, stopped;
    try {
      result = await connection.presetDownloads.confirm(previewState.plan, {
        signal: controller.signal,
        onWorkProgress: progress => {
          latest = progress;
          if (abortRef.current === controller) setExecProgress(progress);
        }
      });
      stopped = result.stopped;
    } catch (error) { stopped = error; }
    if (abortRef.current !== controller) return;
    const committed = result?.work?.committed ?? latest.committed;
    const remaining = result?.work?.remaining ?? latest.remaining;
    const blocked = previewState.totals.blocked;
    const counts = `${committed} saved${remaining == null ? '' : ` · ${remaining} ${stopped?.reloadRequired ? 'pending verification or save' : 'remaining'}`}`;
    setPreviewState(null);
    setExecProgress({ ...latest, phase: 'refreshing' });
    const ownsBook = () => connection.session.getState().view?.selection?.workspaceId === workspace?.id;
    const interrupted = Boolean(stopped && (controller.signal.reason === bookChanged || !ownsBook()));
    let refreshFailed = false;
    try { refreshFailed = Boolean(ownsBook() && onReloadInventory && !await onReloadInventory()); }
    catch { refreshFailed = true; }
    if (abortRef.current !== controller) return;
    const target = stopped?.failedTarget;
    const targetReason = target && { provider: 'The voice provider could not generate this clip.',
      composition: 'The ordered recordings could not be composed.', 'invalid-audio': 'The audio bytes did not pass validation.' }[target.reason];
    const cancelled = stopped?.code === 'AUDIO_CANCELLED';
    const failed = Boolean(stopped || refreshFailed || blocked || remaining);
    const message = interrupted
      ? `Download stopped when you switched Books. ${counts}.${stopped.reloadRequired ? ' Refresh this Book to reconcile pending audio.' : ' Review remaining targets before downloading again.'}`
      : cancelled ? `Download cancelled. ${counts}.${stopped.reloadRequired ? ' Refresh the Book to reconcile pending audio.' : ''}`
      : stopped ? `${targetReason ?? (stopped.reloadRequired ? 'Download stopped. Refresh the Book to reconcile pending audio.'
        : 'Download stopped before all audio could be verified and saved.')} ${counts}.`
        : blocked || remaining ? `Download incomplete. ${counts}.${blocked ? ` ${blocked} requirements need attention.` : ''}`
          : refreshFailed ? `Audio saved. ${counts}.` : `Download complete. ${committed} verified audio ${committed === 1 ? 'item' : 'items'} saved.`;
    setExecOutcome({ status: cancelled ? 'cancelled' : failed ? 'failed' : 'completed', committed, remaining,
      message: `${message}${refreshFailed ? ' Verified inventory could not refresh.' : ''}`,
      targetLabel: describeDownloadFailure(workspace, target, edgeVoices), refreshFailed, interrupted, reloadRequired: stopped?.reloadRequired });
    if (!failed) {
      if (method === 'default') setDefaultBaseline(currentDefault);
      else if (method === 'preset') setPresetBaseline({ ids: selectedPresetIds, configs: presetConfigs, routes: presetRoutes });
      else setLocalChoices({});
    }
    setExecProgress(null);
    abortRef.current = null;
  };

  // Explicit Save Holder as Preset (B7 §7 / HF1 draftFromDirect -> Shared Preset Editor)
  const handleSaveHolderAsPreset = async holder => {
    if (!holder?.savedSnapshot || !connection?.presetDownloads || !workspace) return;
    if (connection?.presetDrafts?.get?.(workspace.uid)) {
      onOpenPresetEditor?.({
        packageId: null,
        originLabel: `Audio Download · ${holder.label}`,
        forceGuard: true,
        onRetryAfterDiscard: () => handleSaveHolderAsPreset(holder)
      });
      return;
    }
    setPresetSaveBusy(true);
    setPreviewError(null);
    try {
      const rawVariants = buildDirectVariantsFromHolders({
        holders: [holder],
        arrangement,
        workspace,
        hierarchy,
        edgeVoices
      });
      const plan = await connection.presetDownloads.previewHolders({
        arrangement,
        holders: [rawVariants],
        ...makeStamp()
      });
      const selections = plan.choices.map(choice => ({ id: choice.id }));
      const draft = await connection.presetDownloads.draftFromDirect(plan, {
        name: `${workspace.title} · ${holder.label}`,
        selections,
        scopeMode: holder.savedSnapshot.scopeMode
      });
      onOpenPresetEditor?.({
        packageId: null,
        existingDraft: draft,
        originLabel: `Audio Download · ${holder.label}`
      });
    } catch (err) {
      if (err?.code === 'PRESET_DRAFT_OPEN') {
        onOpenPresetEditor?.({
          packageId: null,
          originLabel: `Audio Download · ${holder.label}`,
          onRetryAfterDiscard: () => handleSaveHolderAsPreset(holder)
        });
        return;
      }
      setPreviewError(formatBookQaError(err));
    } finally {
      setPresetSaveBusy(false);
    }
  };

  // Build compact two-column dropdown options for a channel (+ optional roleMeta for Combination)
  const buildVoiceOptions = (ch, rate, pitch, roleMeta = null) => {
    const eligible = getEligibleEdgeVoicesForChannel(edgeVoices, workspace, ch);
    const precision = roleMeta?.key === 'narratorFull' ? 'full' : 'split';
    const dupMap = getOtherBatchDuplicateMap({
      holders,
      batchCount,
      currentIndex: activeBatchIdx,
      arrangement,
      workspace,
      channel: ch,
      roleKey: roleMeta?.key || null,
      precision
    });
    const evalReps = currentHolder.draft.representations.length
      ? currentHolder.draft.representations
      : (roleMeta?.representations || DEFAULT_REPS);

    const regionGroups = groupEdgeVoicesByRegionList(eligible, ch);
    return regionGroups.flatMap(({ regionLabel, voices: list }) => list.map(voice => {
      const canon = buildCanonicalEdgeProfile(workspace, ch, voice.id, rate, pitch, precision);
      const dupBatch = canon ? dupMap.get(canon.key) : null;
      const isComplete = !dupBatch && isVoiceCompleteForContext({
        inventory,
        inventoryStatus,
        workspace,
        channel: ch,
        voiceId: voice.id,
        rate,
        pitch,
        roleMeta,
        representations: evalReps
      });

      return {
        id: voice.id,
        label: formatCompactVoiceName(voice.id, edgeVoices),
        groupLabel: `Edge Neural · ${regionLabel}`,
        title: voice.id,
        disabled: Boolean(dupBatch || isComplete),
        statusText: dupBatch || (isComplete ? 'Ready' : ''),
        statusTone: dupBatch ? 'batch' : (isComplete ? 'ready' : '')
      };
    }));
  };

  // Contextual "Download Missing" from an Available Local Audio profile row (HF1 describeNavigation)
  const handleDownloadMissingProfile = profileEntry => {
    if (!connection?.presetAudio || !workspace) return;
    const ch = infoChannel;
    const prof = profileEntry.profile;
    const isFull = prof.derivationVersion !== null;
    try {
      const route = connection.presetAudio.describeNavigation({
        action: 'download',
        scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
        channels: [ch],
        representations: isFull ? ['full-paragraph'] : ['split'],
        profile: prof,
        focusOrigin: { area: 'download', profileKey: profileEntry.key }
      });
      applyDownloadRoute(route);
    } catch (err) {
      setPreviewError(formatBookQaError(err));
    }
  };

  // ==================== VIEW 1: AVAILABLE LOCAL AUDIO LANDING (B7 §2 / B7-01) ====================
  if (!currentBook) return null;
  if (!editorOpen) {
    const channelView = channelLibrary || { slots: [], profiles: [], missing: [], storedFull: [], compositions: [] };
    const filteredProfiles = filterLocalAudioProfiles(profileRows, filters, infoChannel);
    const groups = groupAvailableLocalAudio(filteredProfiles);
    const pageCount = Math.max(1, Math.ceil(groups.length / 10));
    const page = Math.min(libraryState.page ?? 1, pageCount);
    const visibleGroups = groups.slice((page - 1) * 10, page * 10);
    const changeLibrary = update => onLibraryFiltersChange(previous => ({ ...previous,
      [infoChannel]: { ...defaultLibraryFilters, ...previous[infoChannel], ...update }
    }));
    const totalProfilesAllChannels = (inventory?.byChannel?.text?.profiles?.length || 0)
      + (inventory?.byChannel?.meaning?.profiles?.length || 0);
    const hasAnyLocal = totalProfilesAllChannels > 0;
    const repairSlots = (channelView.slots || []).filter(s =>
      (s.stored || []).some(r => ['corrupt', 'stale', 'metadata-only', 'unverified-composition'].includes(r.status))
    );

    return (
      <div data-b7-download-landing="true" className="space-y-4">
        {draftLabel && <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          <div><h3 className="font-bold">Unfinished {draftLabel.toLowerCase()}</h3><p>{draftDetail} {'\u00b7'} This connected session</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={resumeDraft} className="min-h-8 rounded-lg border border-amber-400/80 dark:border-amber-600/80 bg-white/80 dark:bg-slate-900/60 px-2.5 font-bold text-amber-950 dark:text-amber-100 hover:bg-white dark:hover:bg-slate-900">Resume</button>
            <button type="button" onClick={discardDraft} className="min-h-8 rounded-lg px-2 font-semibold underline">Discard</button>
          </div>
        </section>}
        {execOutcome && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-2.5 text-xs text-slate-700 dark:text-slate-200">
          <p role="status" tabIndex={-1} ref={activityRef} data-b7-download-outcome={execOutcome.status}>{execOutcome.message}</p>
          {execOutcome.interrupted && !execOutcome.reloadRequired && <button type="button" className="min-h-8 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-2.5 font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400"
            onClick={() => setEditorOpen(true)}>Review Remaining</button>}
          <button type="button" onClick={() => setExecOutcome(null)} className="min-h-8 px-2 font-semibold underline">Dismiss</button>
        </div>}
        {previewError && <p role="alert" className="rounded-lg border border-rose-300 p-2.5 text-xs">{previewError.message}</p>}
        {/* Header + Always-Visible Primary Actions (D05 aligned surface) */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-3.5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">Available Local Audio</h3>
                <span className="rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                  {workspace?.title || 'Current Book'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verified saved recordings for this Book. Switch EN/ID to inspect without changing playback or download languages.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                data-b7-open-download-btn="true"
                onClick={openDefaultDownload}
                className={`min-h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download Audio
              </button>
              <button
                type="button"
                data-b7-import-shortcut-btn="true"
                onClick={() => onNavigateImport?.()}
                className={`min-h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Import Audio
              </button>
            </div>
          </div>

          {/* Read-only EN / ID informational tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div role="tablist" aria-label="Available Local Audio Language" className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
              {['text', 'meaning'].map(ch => {
                const active = infoChannel === ch;
                const count = inventory?.byChannel?.[ch]?.profiles?.length || 0;
                return (
                  <button
                    key={ch}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-b7-info-tab={ch}
                    onClick={() => setInfoChannel(ch)}
                    className={`min-h-8 px-3 rounded-lg text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {ch === 'text' ? 'EN' : 'ID'} {inventoryStatus === 'ready' ? `(${count})` : ''}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={inventoryStatus === 'checking'}
              onClick={() => onReloadInventory?.()}
              className="text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 inline-flex items-center gap-1"
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${inventoryStatus === 'checking' ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
          </div>

          {/* Checking / Error / Repair / Empty / Populated states */}
          {inventoryStatus === 'checking' && (
            <div role="status" className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-3 text-xs text-indigo-800 dark:text-indigo-200 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              Checking verified local audio recordings…
            </div>
          )}

          {inventoryError && (
            <div role="alert" className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                {inventoryError.message || 'Could not verify local audio recordings.'}
              </span>
              <button type="button" onClick={() => onReloadInventory?.()} className="font-bold underline">Retry</button>
            </div>
          )}

          {repairSlots.length > 0 && (
            <div role="status" className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 p-3 text-xs text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2">
              <span><strong>Needs attention:</strong> {repairSlots.length} recording slot{repairSlots.length === 1 ? '' : 's'} require repair or exact byte restoration.</span>
              <button type="button" onClick={() => onNavigateImport?.()} className="font-bold underline">Open Import Audio</button>
            </div>
          )}

          {inventoryStatus === 'ready' && !hasAnyLocal && !inventoryError && (
            <div data-b7-empty-library="true" className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/50 py-8 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">No local audio available</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Download new audio or import existing recordings.
              </p>
            </div>
          )}

          {inventoryStatus === 'ready' && hasAnyLocal && channelView.profiles.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/50 py-6 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              No verified {infoChannel === 'text' ? 'English (EN)' : 'Indonesian (ID)'} recordings saved yet.
            </div>
          )}

          {inventoryStatus === 'ready' && channelView.profiles.length > 0 && (
            <div className="space-y-2">
              <AvailableLocalAudioFilters channel={infoChannel} rows={profileRows} filters={filters} count={filteredProfiles.length}
                onChange={next => changeLibrary({ ...next, page: 1 })} />
              {filteredProfiles.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-600 dark:border-slate-600 dark:text-slate-300">
                No profiles match these filters. Change a filter or reset the filters to see your recordings.
              </p>}
              {groups.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300" data-hf4-library-pages>
                <span>{visibleGroups.length} of {groups.length} voices · Page {page} of {pageCount}</span>
                {pageCount > 1 && <div className="flex gap-2">
                  <button type="button" disabled={page === 1} onClick={() => changeLibrary({ page: page - 1 })} className={`min-h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}>Previous</button>
                  <button type="button" disabled={page === pageCount} onClick={() => changeLibrary({ page: page + 1 })} className={`min-h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}>Next</button>
                </div>}
              </div>}
              {visibleGroups.map(group => {
                const open = Boolean(libraryState.expanded?.[group.key]);
                const renderLabel = ({ rate, pitch }) => `${formatSignedPercent(rate)} / ${formatSignedHz(pitch)}`;
                return <section key={group.key} data-hf4-voice-group className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/55">
                  <button type="button" aria-expanded={open} onClick={() => changeLibrary({ expanded: { ...libraryState.expanded, [group.key]: !open } })}
                    className="flex min-h-8 w-full items-center gap-2 text-left text-xs font-bold">
                    {open ? <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}{group.name}
                  </button>
                  {!open && <ul className="space-y-0.5 pl-5 text-[11px] text-slate-600 dark:text-slate-300">
                    {group.variants.map(({ key, profile, profiles }) => <li key={key}>
                      {profile.rate === 0 && profile.pitch === 0 ? 'Default' : renderLabel(profile)}{': '}
                      {profiles.map(row => `${row.isFullProf ? 'Full' : 'Split'} ${Math.round(row.readyCount / row.totalApplicable * 100)}%`).join(' · ')}
                    </li>)}
                  </ul>}
                  {open && group.variants.map(({ key, profile, profiles }) => <div key={key} className="space-y-1.5 pl-1 sm:pl-5">
                    <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {profile.rate === 0 && profile.pitch === 0 ? 'Default render' : 'Custom render'} · {renderLabel(profile)}
                    </h4>
                    {profiles.map(({ entry, isFullProf, totalApplicable, readyCount, missingCount }) => {
                const prof = entry.profile;
                const isExp = Boolean(expandedProfiles[entry.key]);
                const repLabel = isFullProf ? 'Full Card' : 'Split / Headings';

                return (
                  <div key={entry.key} data-hf3-library-profile={entry.key} className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/55 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
                          {repLabel}
                        </span>
                        <span className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${
                          missingCount === 0
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        }`}>
                          {[formatRecordedCoverage(readyCount, totalApplicable), missingCount === 0 ? 'Ready' : 'Partial'].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <SampleAuditionButton
                          compact
                          sampleAudition={sampleAudition}
                          connection={connection}
                          workspace={workspace}
                          channel={infoChannel}
                          profileKey={entry.key}
                          label={`${formatCompactVoiceName(prof.voiceId, edgeVoices)} (${formatChannelShort(infoChannel)} · ${formatRenderVariantBadge(prof.rate, prof.pitch)})`}
                          inventory={inventory}
                          available={entry.readySlots.length > 0}
                          testId={`available-${infoChannel}-${prof.voiceId}`}
                        />
                        {missingCount > 0 && (
                          <button
                            type="button"
                            data-c4-available-missing-btn={entry.key}
                            onClick={() => handleDownloadMissingProfile(entry)}
                            className="min-h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                          >
                            Download Missing
                          </button>
                        )}
                        <button
                          type="button"
                          aria-expanded={isExp}
                          onClick={() => setExpandedProfiles(prev => ({ ...prev, [entry.key]: !prev[entry.key] }))}
                          className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
                        >
                          {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          Details
                        </button>
                      </div>
                    </div>

                    {isExp && (
                      <div className="border-t border-slate-200/70 dark:border-slate-700/70 pt-2 text-[11.5px] text-slate-600 dark:text-slate-300 space-y-1">
                        <div>
                          <strong>Verified slots:</strong> {readyCount} ready · <strong>Remaining:</strong> {missingCount} missing · <strong>Engine:</strong> Edge Neural ({prof.language})
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {['main-title', 'paragraph-heading', 'scene-heading', 'split', 'full-paragraph'].map(rep => {
                            const repReady = entry.readySlots.filter(s => s.representation === rep).length;
                            const repTotal = channelView.slots.filter(s => s.representation === rep).length;
                            if (!repTotal || (!isFullProf && rep === 'full-paragraph') || (isFullProf && rep !== 'full-paragraph')) return null;
                            return (
                              <span key={rep} className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10.5px]">
                                {REPRESENTATION_LABELS[rep]}: <strong>{formatRecordedCoverage(repReady, repTotal)}</strong>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
                    })}
                  </div>)}
                </section>;
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ==================== VIEW 2: EXPLICIT DOWNLOAD AUDIO WORKFLOW (B7 §§3–7) ====================
  const activeDraft = currentHolder.draft;
  const activeValidationError = activeDraft.channels.length > 0 && !currentValidation.valid ? currentValidation.errors : [];

  return (
    <div data-b7-download-editor="true" className="space-y-4">
      {/* Top Return + Method Selector (Default | Preset ONLY) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-b7-back-landing-btn="true"
            onClick={handleReturnToLanding}
            disabled={Boolean(execProgress)}
            className={`min-h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Available Local Audio
          </button>

          <div role="tablist" aria-label="Download Method" className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              role="tab"
              aria-selected={method !== 'preset'}
              data-b7-method-tab="default"
              disabled={Boolean(execProgress)}
              onClick={() => { if (method === 'preset') { setMethod('default'); setExecOutcome(null); invalidatePreview(); } }}
              className={`min-h-8 px-3 rounded-lg text-xs font-bold ${method !== 'preset' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
            >
              Default{defaultDirty && method !== 'default' ? ' · Draft' : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={method === 'preset'}
              data-b7-method-tab="preset"
              disabled={Boolean(execProgress)}
              onClick={() => { setMethod('preset'); setExecOutcome(null); invalidatePreview(); }}
              className={`min-h-8 px-3 rounded-lg text-xs font-bold ${method === 'preset' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
            >
              Preset
            </button>
          </div>
        </div>

        {method === 'default' && (
          <div role="tablist" aria-label="Default Arrangement" className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              role="tab"
              aria-selected={arrangement === 'single'}
              data-b7-arrangement-tab="single"
              onClick={() => handleArrangementChange('single')}
              className={`min-h-8 px-3 rounded-lg text-xs font-bold ${arrangement === 'single' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
            >
              Single Voice
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={arrangement === 'combination'}
              data-b7-arrangement-tab="combination"
              onClick={() => handleArrangementChange('combination')}
              className={`min-h-8 px-3 rounded-lg text-xs font-bold ${arrangement === 'combination' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
            >
              Voice Combination
            </button>
          </div>
        )}
      </div>

      {method === 'default' && localRoute && <button type="button" data-d1-resume-missing="true" disabled={Boolean(execProgress)}
        className="text-xs font-semibold underline" onClick={() => { setMethod('local-missing'); setExecOutcome(null); invalidatePreview(); }}>
        Return to selected missing scope
      </button>}
      {method === 'local-missing' && localRoute && <LocalMissingDownloadConfiguration groups={localGroups} choices={localChoices}
        workspace={workspace} edgeVoices={edgeVoices} reviewing={previewLoading} locked={Boolean(execProgress)}
        disabled={localReviewBlocked || previewLoading || Boolean(execProgress)} onReview={handleRunPreview}
        onConfigureOther={() => { setMethod('default'); setExecOutcome(null); invalidatePreview(); }}
        onChange={(key, choice) => {
          setLocalChoices(previous => {
            const updated = { ...previous };
            if (choice) updated[key] = choice;
            else delete updated[key];
            return updated;
          });
          setExecOutcome(null);
          invalidatePreview();
        }} />}

      {/* ==================== DEFAULT WORKFLOW: 1–4 BATCH HOLDERS + ONE SHARED EDITOR ==================== */}
      {method === 'default' && (
        <>
          <section className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-4 shadow-xs">
            {/* Step 1: Compact +/- Stepper (1–4) + Batch 1..4 Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Batches</span>
                <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  <button
                    type="button"
                    aria-label="Decrease batch count"
                    data-b7-count-minus="true"
                    disabled={batchCount <= 1}
                    onClick={() => handleStepBatchCount(-1)}
                    className="w-8 h-8 grid place-items-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-l-lg disabled:opacity-40"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span data-b7-count-value="true" className="w-8 text-center text-xs font-black text-slate-900 dark:text-white">
                    {batchCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase batch count"
                    data-b7-count-plus="true"
                    disabled={batchCount >= B7_MAX_BATCHES}
                    onClick={() => handleStepBatchCount(1)}
                    className="w-8 h-8 grid place-items-center text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-r-lg disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div role="tablist" aria-label="Download Batch Tabs" className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                {activeHolders.map((h, idx) => {
                  const active = idx === activeBatchIdx;
                  const saved = Boolean(h.savedSnapshot) && !h.dirty;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-b7-batch-tab={idx + 1}
                      onClick={() => { setActiveBatchIdx(idx); setInspectAllTargets(false); }}
                      className={`min-h-9 px-3 rounded-lg text-xs font-bold shrink-0 inline-flex items-center gap-1.5 border transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                        active
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      <span>{h.label}</span>
                      {saved && <CheckCircle2 className={`w-3.5 h-3.5 ${active ? 'text-emerald-200' : 'text-emerald-500'}`} aria-label="Saved" />}
                      {h.dirty && <span className={`w-2 h-2 rounded-full ${active ? 'bg-amber-300' : 'bg-amber-500'}`} title="Unsaved changes" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Independent Download Languages (EN / ID) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                1. Download Languages ({currentHolder.label})
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'text', label: 'English (EN)' },
                  { id: 'meaning', label: 'Indonesian (ID)' }
                ].map(lang => {
                  const checked = activeDraft.channels.includes(lang.id);
                  return (
                    <label
                      key={lang.id}
                      data-b7-lang-toggle={lang.id}
                      className={`min-h-9 px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                        checked
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleChannel(lang.id)}
                        className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      {lang.label}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Voice Configuration (ONLY for selected languages!) */}
            {activeDraft.channels.length > 0 && (
              <div className="space-y-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. Choose Voice{arrangement === 'combination' ? 's by Role' : ''}
                </div>

                {arrangement === 'single' ? (
                  <div className={`grid gap-3 ${activeDraft.channels.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                    {activeDraft.channels.map(ch => {
                      const cfg = activeDraft.singleByChannel[ch];
                      const options = buildVoiceOptions(ch, cfg.rate, cfg.pitch, null);
                      return (
                        <div key={ch} data-b7-voice-section={ch} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/35 p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${ch === 'text' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200' : 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200'}`}>
                              {ch === 'text' ? 'English (EN)' : 'Indonesian (ID)'}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">Edge Neural</span>
                          </div>

                          <CompactVoiceDropdown
                            label={`${currentHolder.label} ${formatChannelShort(ch)} Voice`}
                            testId={`single-${ch}`}
                            value={cfg.voiceId}
                            options={options}
                            placeholder={`Select ${formatChannelShort(ch)} voice…`}
                            onChange={voiceId => mutateHolderDraft(activeBatchIdx, d => { d.singleByChannel[ch].voiceId = voiceId; })}
                          />

                          {/* Render rate & pitch remain editable even when default options are Ready/disabled (B7 §5.1) */}
                          <div className="grid grid-cols-2 gap-2">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                              <span>Rate: <strong>{cfg.rate > 0 ? `+${cfg.rate}%` : `${cfg.rate}%`}</strong></span>
                              <input
                                type="range"
                                min={-50}
                                max={50}
                                step={5}
                                aria-label={`${formatChannelShort(ch)} render rate`}
                                data-b7-rate={ch}
                                value={cfg.rate}
                                onChange={e => mutateHolderDraft(activeBatchIdx, d => { d.singleByChannel[ch].rate = Number(e.target.value); })}
                                className="w-full accent-indigo-600"
                              />
                            </label>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 space-y-1">
                              <span>Pitch: <strong>{cfg.pitch > 0 ? `+${cfg.pitch} Hz` : `${cfg.pitch} Hz`}</strong></span>
                              <input
                                type="range"
                                min={-20}
                                max={20}
                                step={1}
                                aria-label={`${formatChannelShort(ch)} render pitch`}
                                data-b7-pitch={ch}
                                value={cfg.pitch}
                                onChange={e => mutateHolderDraft(activeBatchIdx, d => { d.singleByChannel[ch].pitch = Number(e.target.value); })}
                                className="w-full accent-indigo-600"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Voice Combination: Role overview + focused role editor (B7 §4.2) */
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {roleList.map(role => {
                        const active = focusedComboRole === role.key;
                        const assignedLabels = activeDraft.channels
                          .map(ch => activeDraft.comboByChannel[ch]?.[role.key]?.voiceId)
                          .filter(Boolean);
                        return (
                          <button
                            key={role.key}
                            type="button"
                            data-b7-combo-role={role.key}
                            onClick={() => setFocusedComboRole(role.key)}
                            className={`min-h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                              active
                                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span>{role.shortLabel}</span>
                            {assignedLabels.length > 0 && (
                              <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                {formatCompactVoiceName(assignedLabels[0], edgeVoices).split(' ')[0]}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {(() => {
                      const roleMeta = roleList.find(r => r.key === focusedComboRole) || roleList[0];
                      return (
                        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/80 bg-slate-50/50 dark:bg-slate-800/35 p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="text-xs text-slate-900 dark:text-white">{roleMeta.label}</strong>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">Configure only the roles you need for Selected targets</span>
                          </div>
                          <div className={`grid gap-3 ${activeDraft.channels.length === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                            {activeDraft.channels.map(ch => {
                              const cfg = activeDraft.comboByChannel[ch]?.[roleMeta.key] || { voiceId: '', rate: 0, pitch: 0 };
                              const options = buildVoiceOptions(ch, cfg.rate, cfg.pitch, roleMeta);
                              return (
                                <div key={ch} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-2.5 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${ch === 'text' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200' : 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200'}`}>
                                      {formatChannelShort(ch)}
                                    </span>
                                    {cfg.voiceId && (
                                      <button
                                        type="button"
                                        onClick={() => mutateHolderDraft(activeBatchIdx, d => { delete d.comboByChannel[ch][roleMeta.key]; })}
                                        className="text-[11px] font-semibold text-slate-400 hover:text-rose-600"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                  <CompactVoiceDropdown
                                    label={`${roleMeta.label} ${formatChannelShort(ch)} Voice`}
                                    testId={`combo-${roleMeta.key}-${ch}`}
                                    value={cfg.voiceId}
                                    options={options}
                                    placeholder={`Leave unconfigured or choose ${formatChannelShort(ch)} voice…`}
                                    onChange={voiceId => mutateHolderDraft(activeBatchIdx, d => {
                                      d.comboByChannel[ch][roleMeta.key] = { ...cfg, voiceId };
                                    })}
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                    <label className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                                      <span>Rate: <strong>{cfg.rate > 0 ? `+${cfg.rate}%` : `${cfg.rate}%`}</strong></span>
                                      <input
                                        type="range" min={-50} max={50} step={5} value={cfg.rate}
                                        onChange={e => mutateHolderDraft(activeBatchIdx, d => {
                                          d.comboByChannel[ch][roleMeta.key] = { ...cfg, rate: Number(e.target.value) };
                                        })}
                                        className="w-full accent-indigo-600"
                                      />
                                    </label>
                                    <label className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                                      <span>Pitch: <strong>{cfg.pitch > 0 ? `+${cfg.pitch} Hz` : `${cfg.pitch} Hz`}</strong></span>
                                      <input
                                        type="range" min={-20} max={20} step={1} value={cfg.pitch}
                                        onChange={e => mutateHolderDraft(activeBatchIdx, d => {
                                          d.comboByChannel[ch][roleMeta.key] = { ...cfg, pitch: Number(e.target.value) };
                                        })}
                                        className="w-full accent-indigo-600"
                                      />
                                    </label>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Step 4: Representations + All / Selected Targets */}
            {activeDraft.channels.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    3. Targets &amp; Audio Format
                  </div>
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                    <button
                      type="button"
                      data-b7-scope-mode="all"
                      onClick={() => mutateHolderDraft(activeBatchIdx, d => { d.scopeMode = 'all'; })}
                      className={`min-h-8 px-3 rounded-lg text-xs font-bold ${
                        activeDraft.scopeMode === 'all' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      All Missing
                    </button>
                    <button
                      type="button"
                      data-b7-scope-mode="selected"
                      onClick={() => mutateHolderDraft(activeBatchIdx, d => { d.scopeMode = 'selected'; })}
                      className={`min-h-8 px-3 rounded-lg text-xs font-bold ${
                        activeDraft.scopeMode === 'selected' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Selected
                    </button>
                  </div>
                </div>

                {/* Audio Representations (explicitly separate from All/Selected!) */}
                <div className="flex flex-wrap items-center gap-2">
                  {DEFAULT_REPS.map(rep => {
                    const checked = activeDraft.representations.includes(rep);
                    return (
                      <label key={rep} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          data-b7-rep-checkbox={rep}
                          checked={checked}
                          onChange={() => mutateHolderDraft(activeBatchIdx, d => {
                            d.representations = checked
                              ? d.representations.filter(r => r !== rep)
                              : [...d.representations, rep];
                          })}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        {REPRESENTATION_LABELS[rep]}
                      </label>
                    );
                  })}
                </div>

                {activeDraft.scopeMode === 'all' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>Includes all eligible missing items for the chosen format(s). Ready audio is skipped automatically.</span>
                    <button
                      type="button"
                      onClick={() => setInspectAllTargets(prev => !prev)}
                      className="font-bold text-indigo-600 dark:text-indigo-300 shrink-0"
                    >
                      {inspectAllTargets ? 'Hide targets' : 'Inspect targets'}
                    </button>
                  </div>
                )}

                {(activeDraft.scopeMode === 'selected' || (activeDraft.scopeMode === 'all' && inspectAllTargets)) && (
                  <DownloadTargetTree
                    workspace={workspace}
                    hierarchy={hierarchy}
                    channels={activeDraft.channels}
                    representations={activeDraft.representations}
                    arrangement={arrangement}
                    holderDraft={activeDraft}
                    inventory={inventory}
                    inventoryStatus={inventoryStatus}
                    selectedIds={activeDraft.selectedOwners}
                    readOnly={activeDraft.scopeMode === 'all'}
                    onChangeSelected={ids => mutateHolderDraft(activeBatchIdx, d => { d.selectedOwners = ids; })}
                  />
                )}
              </div>
            )}

            {/* Inline actionable guidance for missing required roles or duplicate conflicts */}
            {activeValidationError.length > 0 && (
              <div role="status" data-b7-validation-note="true" className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/35 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 space-y-0.5">
                {activeValidationError.map((msg, idx) => <div key={idx}>{msg}</div>)}
              </div>
            )}

            {/* Step 5: Save Configuration Footer (Stages holder ONLY — no download, no preset write!) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Save Configuration stages {currentHolder.label} into the Download Summary below.
              </span>
              <div className="flex items-center gap-2">
                {currentHolder.dirty && (
                  <button
                    type="button"
                    onClick={handleDiscardCurrentEdits}
                    className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Discard Edits
                  </button>
                )}
                <button
                  type="button"
                  data-b7-save-config-btn="true"
                  disabled={!currentValidation.valid || !currentHolder.dirty && Boolean(currentHolder.savedSnapshot)}
                  onClick={handleSaveCurrentHolder}
                  className={`min-h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  Save Configuration
                </button>
              </div>
            </div>
          </section>

          {/* Step 7: Single Bottom Download Summary (B7 §6 / B7-13 / D08) */}
          <section data-b7-download-summary="true" className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <h4 className="text-sm font-black text-slate-900 dark:text-white">Download Summary</h4>
              </div>
              {holderReviewIssue && (
                <span data-d2-holder-issue="true" role="status" className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  {holderReviewIssue}
                </span>
              )}
            </div>

            <div className="space-y-2">
              {activeHolders.map((h, idx) => {
                const snap = h.savedSnapshot;
                if (!snap) return (
                  <div
                    key={h.id}
                    data-b7-summary-row={idx + 1}
                    data-d2-summary-incomplete="true"
                    className="rounded-xl border border-dashed border-amber-300 dark:border-amber-700/80 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <strong className="text-slate-900 dark:text-white">{h.label}</strong>
                      <span className="rounded bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800 dark:text-amber-200">
                        Not configured
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        Complete and save {h.label}, or reduce Batches count.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveBatchIdx(idx)}
                      className="min-h-7 px-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-800 text-[11px] font-bold text-amber-800 dark:text-amber-200"
                    >
                      Configure
                    </button>
                  </div>
                );
                const langs = snap.channels.map(formatChannelShort).join(' + ');
                const voiceSummary = arrangement === 'single'
                  ? snap.channels.map(ch => {
                      const voice = snap.singleByChannel[ch];
                      return `${formatChannelShort(ch)}: ${formatCompactVoiceName(voice.voiceId, edgeVoices)} (${formatRenderVariantBadge(voice.rate, voice.pitch)})`;
                    }).join(' · ')
                  : snap.channels.map(ch => {
                      const entries = roleList.flatMap(role => {
                        const voice = snap.comboByChannel[ch]?.[role.key];
                        return voice?.voiceId ? [`${role.shortLabel}: ${formatCompactVoiceName(voice.voiceId, edgeVoices)} (${formatRenderVariantBadge(voice.rate, voice.pitch)})`] : [];
                      });
                      return `${formatChannelShort(ch)}: ${entries.join(', ')}`;
                    }).join(' · ');

                return (
                  <div key={h.id} data-b7-summary-row={idx + 1} className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/55 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-slate-900 dark:text-white">{h.label}</strong>
                        <span className="rounded bg-indigo-100 dark:bg-indigo-950/70 px-1.5 py-0.5 text-[10.5px] font-bold text-indigo-700 dark:text-indigo-200">{langs}</span>
                        <span className="rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">
                          {snap.scopeMode === 'all' ? 'All Missing' : `Selected (${snap.selectedOwners.length})`}
                        </span>
                        {h.dirty && <span className="rounded bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800 dark:text-amber-200">Unsaved edit</span>}
                      </div>
                      <details className="text-[11.5px] text-slate-600 dark:text-slate-300">
                        <summary className="cursor-pointer font-medium hover:text-slate-900 dark:hover:text-white">
                          {snap.representations.map(rep => REPRESENTATION_LABELS[rep]).join(', ')}
                        </summary>
                        <div className="mt-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/70 text-[11px] leading-relaxed">
                          {voiceSummary}
                        </div>
                      </details>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={presetSaveBusy || h.dirty}
                        onClick={() => handleSaveHolderAsPreset(h)}
                        className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-45"
                      >
                        <BookmarkPlus className="w-3 h-3" aria-hidden="true" />
                        Save as Preset
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveBatchIdx(idx)}
                        className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSavedHolder(idx)}
                        className="min-h-7 px-2 rounded-lg text-[11px] font-semibold text-slate-400 hover:text-rose-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              {holderReviewIssue && (
                <p role="status" className="mr-auto text-xs font-medium text-amber-700 dark:text-amber-300">
                  {holderReviewIssue}
                </p>
              )}
              <button
                type="button"
                data-b7-review-download-btn="true"
                disabled={Boolean(holderReviewIssue) || previewLoading || Boolean(execProgress)}
                onClick={handleRunPreview}
                className={`min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                {previewLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                Review &amp; Download Audio
              </button>
            </div>
          </section>
        </>
      )}

      {/* ==================== PRESET DOWNLOAD WORKFLOW (B7 §7 / B7-14) ==================== */}
      {method === 'preset' && (
        <fieldset disabled={running} data-b7-preset-download="true" data-hf4-preset-stage={presetStage}
          className="min-w-0 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/80 p-4 space-y-4 shadow-xs" aria-label="Download Saved Presets">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 ref={presetHeadingRef} tabIndex={-1} className="text-sm font-black text-slate-900 dark:text-white">{presetStage === 'select' ? 'Select Presets' : 'Configure Download'}</h3>
              {presetStage === 'configure' && <p className="text-xs text-slate-500 dark:text-slate-400">{chosenPresets.length} selected</p>}
            </div>
            {presetStage === 'configure' && <button type="button" data-hf4-preset-edit-selection disabled={previewLoading}
              className={`min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-600 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              onClick={() => { invalidatePreview(); setExecOutcome(null); changePresetStage('select'); }}>
              <ArrowLeft className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />Edit Selection
            </button>}
          </div>
          {presetStage === 'select' && (presets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No saved presets in this Book yet.</p>
              <button
                type="button"
                onClick={() => onOpenPresetEditor?.({ packageId: null, originLabel: 'Audio Download · Preset' })}
                className="min-h-9 px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold"
              >
                + Create Preset
              </button>
            </div>
          ) : (() => {
            const activeSelectedCount = chosenPresets.length;
            const atPresetLimit = activeSelectedCount >= PRESET_DOWNLOAD_MAX_JOBS;
            const exceedsPresetLimit = activeSelectedCount > PRESET_DOWNLOAD_MAX_JOBS;

            return (
              <div className="space-y-2">
                <PresetListFilters filters={presetFilters} onChange={filters => { setPresetFilters(filters); setPresetPage(1); }}
                  count={matchingPresets.length} selected={activeSelectedCount}
                  hidden={chosenPresets.filter(id => !pagePresets.some(row => row.recipe.packageId === id)).length}
                  onClearSelection={running ? undefined : () => { setSelectedPresetIds([]); invalidatePreview(); }} />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <span data-c4-preset-limit-counter="true" className="font-semibold">
                    Selected: <strong>{activeSelectedCount}</strong> / {PRESET_DOWNLOAD_MAX_JOBS} max presets per batch
                  </span>
                  {atPresetLimit && (
                    <span data-c4-preset-limit-notice="true" role="status" className="font-bold text-amber-700 dark:text-amber-300">
                      {exceedsPresetLimit
                        ? `Limit exceeded (${activeSelectedCount}/${PRESET_DOWNLOAD_MAX_JOBS}). Deselect presets to run at most ${PRESET_DOWNLOAD_MAX_JOBS} per batch.`
                        : `Maximum ${PRESET_DOWNLOAD_MAX_JOBS} presets per batch reached. Run additional presets in a second batch.`}
                    </span>
                  )}
                </div>
                {matchingPresets.length === 0 && <p className="text-xs text-slate-600 dark:text-slate-300">No saved presets match these filters.</p>}
                {pagePresets.map(({ recipe, sourceType: savedType }) => {
                  const eligibility = presetEligibility.get(recipe.packageId);
                  const sourceType = eligibility?.sourceType ?? savedType;
                  const checked = chosenPresets.includes(recipe.packageId);
                  const blockedByLimit = !checked && atPresetLimit;
                  const disabled = !checked && (!eligibility?.selectable || blockedByLimit);
                  const label = sourceType === 'live' ? 'Live Only · No download required' : sourceType === 'empty' ? 'Not configured'
                    : eligibility?.label;
                  const coverage = presetCoverage.get(recipe.packageId);
                  return (
                    <div key={recipe.packageId} className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                      disabled ? 'border-slate-200 dark:border-slate-800 opacity-70 bg-slate-50/50 dark:bg-slate-900/40' : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-800/35'
                    }`}>
                      <label className={`flex items-center gap-2.5 text-xs ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
                        <input
                          type="checkbox"
                          data-c4-preset-checkbox={recipe.packageId}
                          disabled={disabled}
                          checked={checked}
                          onChange={() => {
                            if (checked) setSelectedPresetIds(previous => previous.filter(id => id !== recipe.packageId));
                            else {
                              setSelectedPresetIds(previous => previous.length < PRESET_DOWNLOAD_MAX_JOBS ? [...previous, recipe.packageId] : previous);
                              setPresetConfigs(previous => previous[recipe.packageId] ? previous
                                : { ...previous, [recipe.packageId]: makePresetDownloadConfig(recipe, presetRoutes[recipe.packageId]) });
                              setFocusedPreset(recipe.packageId);
                            }
                            invalidatePreview();
                          }}
                          className="w-4 h-4 rounded text-emerald-600"
                        />
                        <span className="font-bold text-slate-900 dark:text-white">{recipe.name}</span>
                        <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                          sourceType === 'empty' ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' : sourceType === 'live'
                            ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200'
                            : sourceType === 'mixed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                        }`}>
                          {sourceType === 'mixed' ? 'Mixed · Recorded parts' : ['empty', 'live'].includes(sourceType) ? label : 'Recorded'}
                        </span>
                        {!['empty', 'live'].includes(sourceType) && label && <span className={`text-[11px] font-semibold ${eligibility?.ready
                          ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'}`}>{label}</span>}
                        {coverage?.count && <span className="text-[11px] text-slate-600 dark:text-slate-300">{coverage.count}</span>}
                      </label>
                      <button
                        type="button"
                        onClick={() => onOpenPresetEditor?.({ packageId: recipe.packageId, originLabel: `Audio Download · ${recipe.name}` })}
                        className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 hover:underline"
                      >
                        Edit Preset
                      </button>
                      <div className="basis-full">
                        <PresetCompositionSummary model={projection?.get(recipe.packageId)} inventoryStatus={inventoryCurrent ? 'ready' : inventoryStatus} />
                      </div>
                    </div>
                  );
                })}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                  {presetPageCount > 1 && <nav aria-label="Preset catalogue pages" className="flex flex-wrap items-center gap-2">
                    <button type="button" disabled={visiblePresetPage === 1} onClick={() => setPresetPage(visiblePresetPage - 1)}
                      className={`min-h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}>Previous</button>
                    <span>Page {visiblePresetPage} of {presetPageCount}</span>
                    <button type="button" disabled={visiblePresetPage === presetPageCount} onClick={() => setPresetPage(visiblePresetPage + 1)}
                      className={`min-h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}>Next</button>
                  </nav>}
                  <button type="button" data-hf4-preset-apply-selection disabled={!activeSelectedCount || exceedsPresetLimit}
                    onClick={() => changePresetStage('configure')}
                    className={`ml-auto min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}>
                    Apply Selection
                  </button>
                </div>
              </div>
            );
          })())}

          {presetStage === 'configure' && <>
          {currentConfig && <section aria-label="Preset download configuration" className="space-y-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/35 p-3.5">
            <div role="group" aria-label="Configure selected preset" className="flex flex-wrap gap-2">
              {presetRequests.map(({ id, recipe }) => <button key={id} type="button" data-hf2-preset-config-tab={id} aria-pressed={activePresetId === id}
                onClick={() => setFocusedPreset(id)} className={`min-h-8 rounded-lg border px-3 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  activePresetId === id
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-600'
                }`}>
                {recipe?.name ?? 'Removed preset'}
              </button>)}
            </div>
            {currentRoute && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Download scope from the link</span>
              <button type="button" data-b7-preset-use-all onClick={() => refreshPresetConfig(true)}
                className="min-h-8 font-bold text-indigo-700 dark:text-indigo-300 hover:underline">Use Book Scope</button>
            </div>}
            {(presetEligibility.get(activePresetId)?.staleScope || currentConfig.revision !== presetRequests.find(row => row.id === activePresetId)?.recipe?.revision)
              ? <button type="button" onClick={() => refreshPresetConfig()} className="min-h-8 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline">
                  Review updated preset scope
                </button>
              : <>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-y border-slate-200/80 dark:border-slate-700/70 py-2.5">
                  <div role="group" aria-label="Preset download languages" className="flex flex-wrap items-center gap-2">
                    {['text', 'meaning'].map(channel => {
                      const checked = presetChannels.includes(channel);
                      return <label key={channel} className={`inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        checked
                          ? 'border-indigo-400/90 dark:border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/45 text-indigo-900 dark:text-indigo-100'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}>
                        <input type="checkbox" data-hf2-preset-channel={channel} checked={checked}
                          className="h-3.5 w-3.5 rounded accent-indigo-600"
                          disabled={Boolean(currentRoute && !currentRoute.channels.includes(channel))}
                          onChange={() => updatePresetConfig({ channels: checked ? presetChannels.filter(c => c !== channel) : [...presetChannels, channel] })} />
                        {channel === 'text' ? 'English (EN)' : 'Indonesian (ID)'}
                      </label>;
                    })}
                  </div>
                  <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/80 p-0.5">
                    {['all', 'selected'].map(mode => <button key={mode} type="button" data-b7-preset-scope={mode}
                      aria-pressed={presetScopeMode === mode} onClick={() => updatePresetConfig({ mode })}
                      className={`min-h-8 rounded-lg px-3 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                        presetScopeMode === mode
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}>
                      {mode === 'all' ? 'All Missing' : 'Selected'}
                    </button>)}
                  </div>
                  <div role="group" aria-label="Preset audio representations" className="flex flex-wrap items-center gap-2">
                    {DEFAULT_REPS.map(rep => {
                      const checked = presetReps.includes(rep);
                      return <label key={rep} className={`inline-flex min-h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        checked
                          ? 'border-emerald-400/90 dark:border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}>
                        <input type="checkbox" data-hf2-preset-representation={rep} checked={checked}
                          className="h-3.5 w-3.5 rounded accent-emerald-600"
                          disabled={Boolean(currentRoute && !currentRoute.representations.includes(rep))}
                          onChange={() => updatePresetConfig({ representations: checked ? presetReps.filter(value => value !== rep) : [...presetReps, rep] })} />
                        {REPRESENTATION_LABELS[rep]}
                      </label>;
                    })}
                  </div>
                </div>
                <PresetDownloadTargets key={activePresetId} config={currentConfig} rows={currentPresetRows}
                  name={presetRequests.find(row => row.id === activePresetId)?.recipe?.name}
                  model={projection?.get(activePresetId)} inventoryStatus={inventoryCurrent ? 'ready' : inventoryStatus}
                  edgeVoices={edgeVoices} leafIds={leafIds} onTargetsChange={targets => updatePresetConfig({ targets })} />
              </>}
          </section>}
          {presetRequests.length > 0 && <div aria-label="Preset download summary" className="space-y-1 text-xs">
            <h4 className="font-bold">Download Summary</h4>
            <ul className="space-y-1">
              {presetRequests.map(({ id, recipe, config, issue, targets }) => <li key={id}>
                <strong>{recipe?.name ?? 'Removed preset'}</strong>
                <span className={issue ? 'ml-2 text-amber-800 dark:text-amber-200' : 'ml-2 text-slate-600 dark:text-slate-300'}>
                  {issue || `${config.channels.map(formatChannelShort).join(' / ')} · ${config.mode === 'all' ? 'All Missing' : 'Selected'} · ${targets.length} targets`}
                </span>
                {!recipe && <button type="button" onClick={() => { setSelectedPresetIds(previous => previous.filter(key => key !== id)); invalidatePreview(); }}
                  className="ml-2 font-semibold underline">Remove</button>}
              </li>)}
            </ul>
          </div>}
          <div className="flex justify-end">
            <button
              type="button"
              data-b7-preset-preview-btn="true"
              disabled={
                presetReviewBlocked || !inventoryCurrent
                || chosenPresets.length > PRESET_DOWNLOAD_MAX_JOBS
                || previewLoading
                || Boolean(execProgress)
              }
              onClick={handleRunPreview}
              className={`min-h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {previewLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Review Preset Download
            </button>
          </div>
          </>}
        </fieldset>
      )}

      {/* ==================== INTEGRATED COMPACT PREVIEW & CONFIRMATION (B7 §6) ==================== */}
      {previewError && (
        <div role="alert" className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
          {previewError.message}
        </div>
      )}

      {previewState && !execOutcome?.status?.includes('noop') && (
        <section data-b7-preview-card="true" className="rounded-2xl border-2 border-emerald-400/80 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/25 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 ref={approvalHeadingRef} tabIndex={-1} className="text-sm font-black text-slate-900 dark:text-white">Ready to Download</h4>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <strong>{previewState.totals.uniqueNewSynthesis}</strong> new audio clip{previewState.totals.uniqueNewSynthesis === 1 ? '' : 's'} to generate
                {previewState.totals.reusable > 0 ? ` · ${previewState.totals.reusable} reused` : ''}
                {previewState.totals.composable > 0 ? ` · ${previewState.totals.composable} composed` : ''}
                {previewState.totals.ready > 0 ? ` · ${previewState.totals.ready} already ready` : ''}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowTechnicalDetails(prev => !prev)}
              className="text-xs font-semibold text-indigo-700 dark:text-indigo-300"
            >
              {showTechnicalDetails ? 'Hide details' : 'Show details'}
            </button>
          </div>

          {previewState.kind === 'preset' && <ul aria-label="Download by language and voice" className="flex flex-wrap gap-1.5 text-xs">
            {[...Map.groupBy(previewState.jobs.flatMap(job => job.rows).filter(row =>
              ['synthesize', 'bind-existing', 'compose'].includes(row.action)), row => {
              const voice = row.request?.descriptor?.voiceId;
              return [formatChannelShort(row.channel), voice ? formatCompactVoiceName(voice, edgeVoices) : 'ordered Local voices',
                { synthesize: 'generate', 'bind-existing': 'reuse', compose: 'compose' }[row.action]].join(' · ');
            })].map(([label, rows]) => (
              <li key={label} className="rounded-md border border-slate-200/90 dark:border-slate-700/90 bg-white/85 dark:bg-slate-900/65 px-2 py-0.5 text-slate-700 dark:text-slate-200 tabular-nums">
                {label} · {rows.length}
              </li>
            ))}
          </ul>}

          {showTechnicalDetails && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Logical targets</div>
                <strong className="text-slate-900 dark:text-white">{previewState.totals.logicalRequirements}</strong>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Unique synthesis</div>
                <strong className="text-emerald-700 dark:text-emerald-300">{previewState.totals.uniqueNewSynthesis}</strong>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Reusable / Composed</div>
                <strong className="text-slate-900 dark:text-white">{previewState.totals.reusable} / {previewState.totals.composable}</strong>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500">Blocked / Live omitted</div>
                <strong className="text-slate-900 dark:text-white">{previewState.totals.blocked} / {previewState.totals.liveOmitted}</strong>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {!previewCurrent && !running && <p role="status" className="mr-auto text-xs text-amber-800 dark:text-amber-200">Book or inventory changed. Review again.</p>}
            <button type="button" disabled={running} onClick={invalidatePreview} className="min-h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold">
              Cancel
            </button>
            <button
              type="button"
              data-b7-confirm-download-btn="true"
              disabled={!previewCurrent || Boolean(execProgress || previewState.kind === 'default' && holderReviewIssue) || (previewState.totals.uniqueNewSynthesis === 0 && previewState.totals.reusable === 0 && previewState.totals.composable === 0)}
              onClick={handleConfirmDownload}
              className="min-h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <Download className="w-3.5 h-3.5" />
              Confirm Download
            </button>
          </div>
        </section>
      )}

      {/* Active Progress + Neutral Cancel */}
      {execProgress && (
        <div ref={activityRef} tabIndex={-1} data-b7-download-progress="true" className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-3 flex items-center gap-3">
          <div className="min-w-0 flex-1 space-y-1 text-xs text-indigo-800 dark:text-indigo-200">
            <p role="status">
              {execProgress.phase === 'refreshing' ? 'Refreshing verified audio…' : execProgress.phase === 'saving' ? 'Saving audio…'
                : execProgress.phase === 'verify-prerequisites' ? 'Verifying recorded inputs…' : 'Downloading audio…'}
              {progressPercent !== undefined && <span data-hf2-progress-percent className="ml-2 font-semibold tabular-nums">{progressPercent}%</span>}
            </p>
            <progress aria-label="Audio download progress" max={100}
              value={progressPercent}
              className="block h-1.5 w-full accent-indigo-600" />
            {execProgress.total != null && <p className="tabular-nums" data-b7-download-counts="true">
              {execProgress.processed}/{execProgress.total} processed · {execProgress.committed} saved · {execProgress.remaining} remaining
            </p>}
          </div>
          <button
            type="button"
            data-b7-cancel-download-btn="true"
            disabled={['finished', 'stopped', 'refreshing'].includes(execProgress.phase)}
            onClick={() => abortRef.current?.abort()}
            className="min-h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Honest Outcome Banner (Completed / Neutral Cancel / No-op / Failed + Retry) */}
      {execOutcome && (
        <div
          role="status"
          ref={activityRef}
          tabIndex={-1}
          data-b7-download-outcome={execOutcome.status}
          className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${
            execOutcome.status === 'completed' || execOutcome.status === 'noop'
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200'
              : execOutcome.status === 'cancelled'
                ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span className="flex items-center gap-2 font-semibold">
            {execOutcome.status === 'completed' || execOutcome.status === 'noop'
              ? <CheckCircle2 className="w-4 h-4 shrink-0" />
              : execOutcome.status === 'cancelled'
                ? <XCircle className="w-4 h-4 shrink-0" />
                : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{execOutcome.targetLabel && <span className="block">{execOutcome.targetLabel}</span>}{execOutcome.message}</span>
          </span>
          <div className="flex items-center gap-2">
            {(execOutcome.status === 'cancelled' || execOutcome.status === 'failed') && !execOutcome.reloadRequired && (
              <button
                type="button"
                data-b7-retry-btn="true"
                disabled={method === 'preset' && !execOutcome.refreshFailed && (presetReviewBlocked || !inventoryCurrent)}
                onClick={execOutcome.refreshFailed ? onReloadInventory : handleRunPreview}
                className="min-h-8 px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold"
              >
                {execOutcome.refreshFailed ? 'Refresh Inventory' : 'Retry Remaining'}
              </button>
            )}
            {execOutcome.status === 'completed' && (
              <button
                type="button"
                onClick={() => onNavigatePlayer?.()}
                className="min-h-8 px-3 rounded-lg border border-emerald-400 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
              >
                Open Player Settings →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scoped Confirmation Modal */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">{confirmDialog.title}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-300">{confirmDialog.body}</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setConfirmDialog(null)} className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
                Cancel
              </button>
              <button type="button" onClick={confirmDialog.onConfirm} className="min-h-9 px-3.5 rounded-lg bg-rose-600 text-white text-xs font-bold">
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
