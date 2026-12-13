import { useNavigationLayer } from '../../../../services/navigation/appNavigation.js';
import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown, ChevronRight, Volume2, HardDrive, Sparkles, Plus,
  SlidersHorizontal, Trash2, Copy, Edit3, Zap, Download
} from 'lucide-react';
import { bookBrowserVoiceIdentity, bookBrowserVoiceKey, getBookPresetSourceType, readBookPackageBrowserVoice } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { hasBookExplicitOverrideChange } from '../../../../domain/text/bookQaPresetPlaybackDomain.js';
import { resolveDefaultBookBrowserVoice } from '../../../../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { getBookRecordedProfileKey } from '../../../../domain/text/bookQaRecordedProfileDomain.js';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import { usePresentationOverlayFocus } from '../../presentation/usePresentationOverlayFocus.js';
import { formatBookQaError } from '../bookQaAudioUiUtils.js';
import SampleAuditionButton from './SampleAuditionButton.jsx';
import BookReadingControls from './BookReadingControls.jsx';
import { PlaybackResetReview, BookPlaybackSpeed, BookRepresentationChoice, BookSystemSummary, PresetActivationReview } from './BookPlaybackSystemControls.jsx';
import PresetCompositionSummary from './PresetCompositionSummary.jsx';
import BookLocalCoverage from './BookLocalCoverage.jsx';
import PresetListFilters from './PresetListFilters.jsx';
import {
  B7_ALL_REPRESENTATIONS,
  describePresetCoverage,
  describePresetDownloadEligibility,
  filterBookPresets,
  formatChannelShort,
  formatCompactVoiceName,
  formatLiveVoiceOptionLabel,
  formatPresetSourceLabel,
  formatRenderVariantBadge,
  getLocalPlaybackProfiles,
  getRoleListForBook,
  readPresetRoleSlot,
  groupLiveVoicesByEngineAndRegion,
  groupLocalProfilesByRegion,
  reviewBookPresetActivation,
  selectBookPlaybackSystem,
  summarizeBrowserEnvironment
} from './audioControlCenterUtils.js';

const findEntry = (entries = [], scope, channel, representation = undefined, speakerId = undefined) => (
  entries.find(e => (
    e.scope === scope
    && e.channel === channel
    && (representation === undefined ? true : e.representation === representation)
    && (speakerId === undefined ? true : e.speakerId === speakerId)
  )) || null
);
const voiceIdentity = bookBrowserVoiceIdentity;
const voiceKey = bookBrowserVoiceKey;
const overrideBanks = (applied) => ({ full: {}, part: {}, ...(applied ? { [applied.mode]: applied.choices } : {}) });

/**
 * Area 1: Player Settings (B7 §1 + B6 §3)
 * - Subview A: Playback System & Presets (3 independently expandable boxes: Browser TTS, Local Audio, Preset)
 * - Subview B: Playback Behaviour (sequence, repeat, Full/Split, titles/headings, local listening speed, delays)
 */
export default function PlayerSettingsArea({
  connection,
  workspace,
  presetAudioState,
  readiness,
  packagePlaybackState,
  inventory,
  inventoryStatus,
  playbackPreferences,
  onUpdatePlaybackBehaviour,
  representationLocked,
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  edgeVoices = [],
  sampleAudition = null,
  uiState = null,
  onUiStateChange = null,
  onNavigateTts,
  onNavigateDownloadRoute,
  onOpenDefaultDownload,
  onReloadInventory,
  onOpenPresetEditor,
  openDraft = null,
  onResumeDraft = null,
  onDiscardDraft = null
}) {
  const [localSubview, setLocalSubview] = useState('system'); // 'system' | 'behaviour'
  const [localExpanded, setLocalExpanded] = useState(null);
  const [localExpandedPresets, setLocalExpandedPresets] = useState({});
  const [localRoleFocusState, setLocalRoleFocusState] = useState('narratorSplit');
  const subview = uiState?.subview ?? localSubview;
  const system = presetAudioState?.system || 'legacy';
  const expanded = (uiState ? uiState.expanded : localExpanded) ?? { [system]: true };
  const expandedPresets = uiState?.expandedPresets ?? localExpandedPresets;
  const localRoleFocus = uiState?.localRoleFocus ?? localRoleFocusState;
  const setSubview = next => {
    const val = typeof next === 'function' ? next(subview) : next;
    setLocalSubview(val);
    onUiStateChange?.(prev => ({ ...prev, subview: val }));
  };
  const setExpanded = updater => {
    const next = typeof updater === 'function' ? updater(expanded) : updater;
    setLocalExpanded(next);
    onUiStateChange?.(prev => ({ ...prev, expanded: next }));
  };
  const setExpandedPresets = updater => {
    const next = typeof updater === 'function' ? updater(expandedPresets) : updater;
    setLocalExpandedPresets(next);
    onUiStateChange?.(prev => ({ ...prev, expandedPresets: next }));
  };
  const setLocalRoleFocus = next => {
    const val = typeof next === 'function' ? next(localRoleFocus) : next;
    setLocalRoleFocusState(val);
    onUiStateChange?.(prev => ({ ...prev, localRoleFocus: val }));
  };
  const [showAdvancedDelays, setShowAdvancedDelays] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [modal, setModal] = useState(null); // { type: 'activate'|'rename'|'delete'|'override', preset, ... }
  const [modalInput, setModalInput] = useState('');
  const [modalBusy, setModalBusy] = useState(false);
  const [presetFilters, setPresetFilters] = useState({});

  const banks = presetAudioState?.banks || null;
  const presets = presetAudioState?.presets || [];
  const activePresetRow = presets.find(p => p.active) || null;
  const presetProjection = useMemo(() => workspace && expanded.preset ? connection.presetDownloads.projectPresets({
    scope: { workspaceId: workspace.id, workspaceUid: workspace.uid }, inventory, edgeVoices, browserVoices: readiness.voices
  }) : null, [connection, edgeVoices, expanded.preset, inventory, readiness.voices, workspace]);
  const presetCoverage = new Map(presets.map(row => [row.recipe.packageId,
    describePresetCoverage(row, presetProjection?.get(row.recipe.packageId), inventoryStatus)]));
  const matchingPresets = filterBookPresets(presets, presetFilters, presetCoverage);
  const playback = packagePlaybackState?.value;
  const roleList = useMemo(() => getRoleListForBook(workspace), [workspace]);
  const envLabel = useMemo(() => summarizeBrowserEnvironment(), []);

  const browserConfig = banks?.browser || { selected: 'single', single: { entries: [] }, combination: { entries: [] } };
  const localConfig = banks?.local || { selected: 'single', single: { entries: [], followOrdinaryTts: false, followOrdinaryTtsWhenUnassigned: false }, combination: { entries: [], followOrdinaryTts: false, followOrdinaryTtsWhenUnassigned: false } };
  const localArr = localConfig.selected || 'single';
  const activeLocalBank = localConfig[localArr] || { entries: [] };

  const enProfiles = useMemo(() => inventoryStatus === 'ready' ? getLocalPlaybackProfiles(inventory, workspace, 'text') : [], [inventory, inventoryStatus, workspace]);
  const idProfiles = useMemo(() => inventoryStatus === 'ready' ? getLocalPlaybackProfiles(inventory, workspace, 'meaning') : [], [inventory, inventoryStatus, workspace]);
  const totalVerifiedProfiles = enProfiles.length + idProfiles.length;
  const focusedLocalRole = roleList.find(role => role.key === localRoleFocus) || roleList[0];
  const roleProfiles = useMemo(() => Object.fromEntries(['text', 'meaning'].map(channel => [channel,
    inventoryStatus === 'ready' ? getLocalPlaybackProfiles(inventory, workspace, channel, focusedLocalRole) : []
  ])), [inventory, inventoryStatus, workspace, focusedLocalRole]);

  const allLiveVoices = readiness.voices;
  const checkingBrowser = readiness.browser.status === 'checking';
  const states = { browser: readiness.browser.status, local: readiness.local, preset: readiness.preset };
  const [localHelp, setLocalHelp] = useState('');
  const resetSettings = which => setModal({ type: 'reset', system: which, expected: packagePlaybackState });
  const handleReset = () => {
    setModalBusy(true);
    void runAction(async () => {
      await connection.presetAudio.resetConfiguration(workspace.uid, modal.system, modal.expected);
      if (system === modal.system) setExpanded({ browser: true });
      setLocalHelp('');
    }, 'Playback settings reset for your next Play.').finally(() => {
      setModal(null);
      setModalBusy(false);
    });
  };
  const renderReset = (which, disabled = false) => <button type="button" data-hf3-reset-system={which}
    disabled={modalBusy || disabled} onClick={() => resetSettings(which)}
    className="min-h-8 text-xs font-semibold text-indigo-700 dark:text-indigo-300 enabled:hover:underline disabled:opacity-45">Reset to Default</button>;
  const systemLabel = (which, label) => system !== which ? `Use ${label}`
    : states[which] === 'ready' ? '● Active' : states[which] === 'checking' ? 'Checking…' : 'Selected · Unavailable';

  const speedFor = (which, preset) => <BookPlaybackSpeed key={`${workspace?.uid}:${which}:${preset?.recipe.packageId ?? ''}`}
    system={which} preset={preset} connection={connection} workspace={workspace} playback={playback} playbackPreferences={playbackPreferences} disabled={states[which] !== 'ready' || modalBusy}
    availableChannels={which === 'browser' ? readiness.browser.channels : undefined}
    onEditPreset={recipe => onOpenPresetEditor?.({ packageId: recipe.packageId, originLabel: 'Player Settings · Playback Speed' })} />;

  const runAction = async (fn, successText = '') => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await fn();
      if (successText) setStatusMsg(successText);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message || 'Action failed.');
    }
  };

  const handleSelectSystem = nextSystem => {
    if (modalBusy || !connection?.ordinaryPlayback || !workspace || !playback) return;
    if (states[nextSystem] !== 'ready' || nextSystem === system) {
      setExpanded(previous => ({ ...previous, [nextSystem]: true }));
      if (nextSystem === 'local' && states.local === 'unavailable' && totalVerifiedProfiles) {
        setLocalHelp('Select a verified recording for the current arrangement.');
      }
      return;
    }
    setLocalHelp('');
    setModalBusy(true);
    void runAction(async () => {
      if (nextSystem === 'preset') {
        await connection.presetPlayback.activateRemembered({ workspaceId: workspace.id, workspaceUid: workspace.uid });
      } else {
        await selectBookPlaybackSystem(connection, workspace, nextSystem, playback);
      }
      setExpanded({ [nextSystem]: true });
      setStatusMsg(`Playback system changed for the next Play.`);
    }).finally(() => setModalBusy(false));
  };

  const renderProfileSelectOptions = (pool, channel, includeReadyCount = false) => {
    const groups = groupLocalProfilesByRegion(pool, channel, edgeVoices);
    if (groups.length <= 1) {
      return pool.map(p => (
        <option key={p.key} value={p.key}>
          {formatCompactVoiceName(p.profile.voiceId, edgeVoices)} · {formatRenderVariantBadge(p.profile.rate, p.profile.pitch)}
          {includeReadyCount ? ` (${p.readySlots.length} ready)` : ''}
        </option>
      ));
    }
    return groups.map(({ regionLabel, profiles }) => (
      <optgroup key={regionLabel} label={`Edge Neural · ${regionLabel}`}>
        {profiles.map(p => (
          <option key={p.key} value={p.key}>
            {formatCompactVoiceName(p.profile.voiceId, edgeVoices)} · {formatRenderVariantBadge(p.profile.rate, p.profile.pitch)}
            {includeReadyCount ? ` (${p.readySlots.length} ready)` : ''}
          </option>
        ))}
      </optgroup>
    ));
  };

  const handleLocalArrangement = nextArr => {
    if (!connection?.ordinaryPlayback || !workspace || nextArr === localArr) return;
    void runAction(async () => {
      await connection.ordinaryPlayback.dispatch(workspace.uid, {
        type: 'select-arrangement',
        system: 'local',
        arrangement: nextArr,
        expected: localArr
      });
    });
  };

  const handleSelectLocalSingle = (channel, profileKey) => {
    if (!connection?.ordinaryPlayback || !workspace) return;
    const pool = channel === 'text' ? enProfiles : idProfiles;
    const picked = pool.find(p => p.key === profileKey)?.profile || null;
    if (profileKey && !picked) {
      setErrorMsg('Choose a verified recording profile for this language.');
      return;
    }
    const currentEntries = (localConfig.single.entries || []).filter(e => e.channel === channel);
    const representations = picked ? (picked.derivationVersion !== null ? ['full'] : ['split', 'heading']) : [];
    const nextRows = representations.map(representation => ({ scope: 'all', channel, representation, value: picked }));
    void runAction(async () => {
      await connection.ordinaryPlayback.dispatch(workspace.uid, {
        type: 'replace-single-channel',
        system: 'local',
        arrangement: 'single',
        channel,
        expected: currentEntries,
        value: nextRows
      });
    });
  };

  const handleSelectLocalComboRole = (roleMeta, channel, profileKey) => {
    if (!connection?.ordinaryPlayback || !workspace) return;
    const pool = roleMeta === focusedLocalRole ? roleProfiles[channel] : [];
    const picked = pool.find(p => p.key === profileKey)?.profile || null;
    if (profileKey && !picked) {
      setErrorMsg('Choose a verified recording profile for this role and language.');
      return;
    }
    const target = roleMeta.kind === 'title' || roleMeta.kind === 'heading'
      ? { scope: 'heading', channel, representation: 'heading' }
      : roleMeta.key === 'narratorSplit'
        ? { scope: 'narrator', channel, representation: 'split' }
        : roleMeta.key === 'narratorFull'
          ? { scope: 'narrator', channel, representation: 'full' }
          : { scope: 'speaker', speakerId: roleMeta.speakerId, channel, representation: 'split' };
    const existing = findEntry(localConfig.combination.entries, target.scope, channel, target.representation, target.speakerId);
    void runAction(async () => {
      await connection.ordinaryPlayback.dispatch(workspace.uid, {
        type: 'set-entry',
        system: 'local',
        arrangement: 'combination',
        target,
        expected: existing?.value ?? null,
        value: picked
      });
    });
  };

  const handleToggleLocalFallback = (type, currentBool) => {
    if (!connection?.ordinaryPlayback || !workspace) return;
    void runAction(async () => {
      await connection.ordinaryPlayback.dispatch(workspace.uid, {
        type,
        system: 'local',
        arrangement: localArr,
        expected: Boolean(currentBool),
        value: !currentBool
      });
    });
  };

  const handleRouteLocalMissing = localTargets => void runAction(() => {
    const route = connection.presetAudio.describeNavigation({ action: 'download',
      scope: { workspaceId: workspace.id, workspaceUid: workspace.uid }, localTargets,
      focusOrigin: { area: 'player', section: 'local' } });
    onNavigateDownloadRoute?.(route, '[data-d1-local-missing="true"]');
  });

  const handleStartActivate = async recipe => {
    if (!workspace || !recipe) return;
    const sourceType = getBookPresetSourceType(recipe);
    if (sourceType === 'empty') {
      setErrorMsg('Empty preset draft cannot be activated. Add at least one voice first.');
      return;
    }
    setModalBusy(true);
    setErrorMsg('');
    try {
      const preview = await reviewBookPresetActivation(connection, workspace, recipe);
      const model = presetProjection?.get(recipe.packageId) ?? connection.presetDownloads.projectPresets({
        scope: preview.scope, packageId: recipe.packageId, inventory, edgeVoices, browserVoices: readiness.voices
      }).get(recipe.packageId);
      setModal({ type: 'activate', recipe, preview, model });
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    } finally {
      setModalBusy(false);
    }
  };

  const handleConfirmActivate = async () => {
    if (!modal?.preview) return;
    setModalBusy(true);
    try {
      await connection.presetPlayback.activate(modal.preview);
      setExpanded({ preset: true });
      setStatusMsg(`Activated "${modal.recipe.name}" (applies on next Play).`);
      setModal(null);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
      setModal(null);
    } finally {
      setModalBusy(false);
    }
  };

  const handleConfirmRename = async () => {
    const trimmed = modalInput.trim();
    if (!trimmed || !modal?.recipe || trimmed === modal.recipe.name) return;
    setModalBusy(true);
    try {
      const result = await connection.presetAudio.mutate({
        workspaceUid: workspace.uid,
        action: 'rename',
        packageId: modal.recipe.packageId,
        expectedRecipeRevision: modal.recipe.revision,
        expectedRevision: connection.session.getState().revision,
        recipe: { name: trimmed }
      });
      if (!result.ok) throw result.error;
      setStatusMsg(`Renamed preset to "${trimmed}".`);
      setModal(null);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    } finally {
      setModalBusy(false);
    }
  };

  const handleDuplicatePreset = recipe => {
    void runAction(async () => {
      const result = await connection.presetAudio.mutate({
        workspaceUid: workspace.uid,
        action: 'duplicate',
        packageId: recipe.packageId,
        expectedRecipeRevision: recipe.revision,
        expectedRevision: connection.session.getState().revision,
        recipe: { packageId: crypto.randomUUID() }
      });
      if (!result.ok) throw result.error;
    }, `Duplicated "${recipe.name}" as inactive copy.`);
  };

  const handleConfirmDelete = async () => {
    if (!modal?.recipe) return;
    setModalBusy(true);
    try {
      const result = await connection.presetAudio.mutate({
        workspaceUid: workspace.uid,
        action: 'delete',
        packageId: modal.recipe.packageId,
        expectedRecipeRevision: modal.recipe.revision,
        expectedRevision: connection.session.getState().revision,
        confirmed: true
      });
      if (!result.ok) throw result.error;
      setStatusMsg(`Deleted preset recipe "${modal.recipe.name}". Saved audio recordings were kept.`);
      setModal(null);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    } finally {
      setModalBusy(false);
    }
  };

  const overrideContext = recipe => ({ workspaceUid: workspace.uid, packageId: recipe.packageId, revision: recipe.revision });
  const overrideDialogRef = useRef(null);
  const closePlayerReview = () => {
    if (!modalBusy) { setModal(null); setErrorMsg(''); }
  };
  const reviewingPlayback = ['override', 'activate', 'reset'].includes(modal?.type);
  useNavigationLayer(Boolean(modal && !reviewingPlayback), closePlayerReview, 'preset', 35);
  usePresentationOverlayFocus({ open: reviewingPlayback, priority: 35, panelRef: overrideDialogRef, onClose: closePlayerReview });
  const overrideRoles = roleList.filter(role => role.key !== 'narratorFull').map(role => role.key === 'narratorSplit'
    ? { key: 'narrator', shortLabel: 'Narrator' } : role);
  const overrideBank = activePresetRow?.recipe.recipeVersion === 2
    ? connection.presetPlayback.readExplicitOverride(overrideContext(activePresetRow.recipe)) : null;
  const overrideSummary = (choices, counts) => Object.entries(choices).flatMap(([role, channels]) => {
    const voices = Object.entries(channels).map(([channel, live]) => `${formatChannelShort(channel)} ${formatLiveVoiceOptionLabel(live.identity, allLiveVoices)}`
      + (counts ? ` (${counts[role][channel]})` : ''));
    const label = role === 'all' ? 'Full · All roles' : overrideRoles.find(row => row.key === role)?.shortLabel ?? role;
    return voices.length ? [<li key={role}><strong>{label}</strong> · {voices.join(' · ')}</li>] : [];
  });

  const handleStartRoleOverride = (recipe, clear = false) => {
    const { base, applied } = connection.presetPlayback.readExplicitOverride(overrideContext(recipe));
    setErrorMsg('');
    setModal({
      type: 'override', recipe, base, applied,
      role: overrideRoles[0]?.key,
      channel: 'text',
      mode: applied?.mode ?? 'full',
      banks: overrideBanks(clear ? null : applied),
      preview: null
    });
  };

  const handlePreviewOverride = async () => {
    if (!modal || !workspace) return;
    setModalBusy(true);
    setErrorMsg('');
    try {
      const preview = await connection.presetPlayback.previewExplicitOverride({
        packageContext: overrideContext(modal.recipe), base: modal.base, mode: modal.mode, choices: modal.banks[modal.mode]
      });
      setModal(prev => prev === modal ? { ...prev, preview } : prev);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    } finally {
      setModalBusy(false);
    }
  };

  const handleApplyOverride = async () => {
    if (!modal?.preview) return;
    setModalBusy(true);
    try {
      const applied = await connection.presetPlayback.applyExplicitOverride(modal.preview);
      setStatusMsg(overrideSummary(applied.choices).length ? 'Temporary override applied for the next Play.' : 'Temporary overrides cleared.');
      setModal(null);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    } finally {
      setModalBusy(false);
    }
  };

  const handleRoutePresetDownload = recipe => {
    if (!describePresetDownloadEligibility(presetProjection?.get(recipe.packageId), inventoryStatus).selectable) return;
    try {
      const route = connection.presetAudio.describeNavigation({
        action: 'download',
        scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
        channels: ['text', 'meaning'],
        representations: B7_ALL_REPRESENTATIONS,
        packageContext: { workspaceUid: workspace.uid, packageId: recipe.packageId, revision: recipe.revision },
        focusOrigin: { area: 'player', packageId: recipe.packageId }
      });
      onNavigateDownloadRoute?.(route, `[data-c4-preset-download-link="${recipe.packageId}"]`);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    }
  };

  const overrideRole = modal?.mode === 'full' ? 'all' : modal?.role;
  const overrideChoices = modal?.banks?.[modal.mode];
  const overrideEdits = modal?.type === 'override' && hasBookExplicitOverrideChange(modal.applied, modal.mode, overrideChoices);
  const currentOverrideVoice = overrideChoices?.[overrideRole]?.[modal.channel]?.identity;
  const overrideVoices = modal?.type === 'override' ? (modal.channel === 'meaning' ? indonesianBrowserVoices : englishBrowserVoices) : [];
  const suggestedOverrideVoice = modal?.type === 'override'
    ? resolveDefaultBookBrowserVoice(workspace, modal.channel, overrideVoices) : null;
  const updateOverrideVoice = voice => setModal(previous => {
    const channels = { ...overrideChoices[overrideRole] };
    if (voice) channels[modal.channel] = { identity: voiceIdentity(voice), rate: 1, pitch: 1 };
    else delete channels[modal.channel];
    const choices = { ...overrideChoices };
    if (Object.keys(channels).length) choices[overrideRole] = channels;
    else delete choices[overrideRole];
    return { ...previous, preview: null, banks: { ...previous.banks, [previous.mode]: choices } };
  });

  const renderPresetCard = ({ recipe, arrangement: pArr, sourceType, active }) => {
    const coverage = presetCoverage.get(recipe.packageId);
    const model = presetProjection?.get(recipe.packageId);
    const download = describePresetDownloadEligibility(model, inventoryStatus);
    const isExp = active || Boolean(expandedPresets[recipe.packageId]);
    const isV2 = recipe.recipeVersion === 2;
    const hasOpenDraftForRow = Boolean(openDraft?.packageId && openDraft.packageId === recipe.packageId);
    return (
      <div
        key={recipe.packageId}
        data-hf2-preset-card={recipe.packageId}
        data-d2-preset-draft-row={hasOpenDraftForRow ? 'existing' : undefined}
        className={`rounded-xl border bg-white dark:bg-slate-800/80 p-3 space-y-2.5 ${
          hasOpenDraftForRow
            ? 'border-amber-400 dark:border-amber-600'
            : active
              ? 'border-indigo-400 dark:border-indigo-500'
              : 'border-slate-200 dark:border-slate-700/80'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <strong className="text-slate-900 dark:text-white">{recipe.name}</strong>
            <span className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
              sourceType === 'live'
                ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200'
                : sourceType === 'mixed'
                  ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : sourceType === 'empty'
                    ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
            }`}>
              {formatPresetSourceLabel(recipe)}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">{pArr === 'single' ? 'Single' : 'Combination'}</span>
            {coverage?.count && model?.scoped && <span className="text-[11px] text-slate-600 dark:text-slate-300">Download scope · {coverage.count} · {coverage.label}</span>}
            {!isV2 && <span className="rounded bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300">Legacy</span>}
            {active && <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Active</span>}
            {hasOpenDraftForRow && (
              <span className="rounded bg-amber-200/85 dark:bg-amber-900/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-100">
                Unsaved edits
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasOpenDraftForRow && (
              <>
                <button
                  type="button"
                  data-d2-draft-continue="true"
                  onClick={() => onResumeDraft?.()}
                  className="min-h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
                >
                  Continue Editing
                </button>
                <button
                  type="button"
                  data-d2-draft-discard="true"
                  onClick={() => setModal({ type: 'discard-draft', draftName: recipe.name, isExisting: true })}
                  className="min-h-7 px-2 rounded-lg border border-rose-300 dark:border-rose-800 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                >
                  Discard Edits
                </button>
              </>
            )}
            {!active && (
              <button
                type="button"
                disabled={sourceType === 'empty' || modalBusy}
                onClick={() => void handleStartActivate(recipe)}
                className="min-h-7 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-40"
              >
                Activate
              </button>
            )}
            {isV2 && !hasOpenDraftForRow && (
              <button
                type="button"
                onClick={() => onOpenPresetEditor?.({ packageId: recipe.packageId, originLabel: `Player Settings · ${recipe.name}` })}
                className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
              >
                Edit
              </button>
            )}
            {!active && <button
              type="button"
              aria-expanded={isExp}
              onClick={() => setExpandedPresets(prev => ({ ...prev, [recipe.packageId]: !prev[recipe.packageId] }))}
              className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300"
            >
              {isExp ? 'Hide' : 'Details'}
            </button>}
          </div>
        </div>
        <PresetCompositionSummary model={model} inventoryStatus={inventoryStatus} />

        {isExp && (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 space-y-2.5 text-xs">
            {active && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {roleList.map(role => {
                const voices = ['text', 'meaning'].flatMap(channel => {
                  const slot = readPresetRoleSlot(recipe, role, channel);
                  const label = slot?.live ? formatLiveVoiceOptionLabel(slot.live.identity, allLiveVoices)
                    : slot?.profile ? formatCompactVoiceName(slot.profile.voiceId, edgeVoices)
                    : slot?.mode === 'follow-narrator' ? 'Follows Narrator' : null;
                  return label ? [formatChannelShort(channel) + ' ' + label] : [];
                });
                return voices.length ? <span key={role.key}><strong>{role.shortLabel}</strong> {voices.join(' / ')}</span> : null;
              })}
              {recipe.exceptions.length > 0 && <span>{recipe.exceptions.length} scoped assignments</span>}
            </div>}
            {/* Temporary Playback Override Strip (Active V2 preset only) */}
            {active && isV2 && sourceType !== 'empty' && (
              <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11.5px] text-slate-700 dark:text-slate-200">
                  <strong>Temporary Override</strong>
                  {overrideBank?.applied ? <ul>{overrideSummary(overrideBank.applied.choices)}</ul> : ' · None'}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStartRoleOverride(recipe)}
                    className="min-h-7 px-2.5 rounded-lg bg-amber-500/20 border border-amber-400 text-amber-800 dark:text-amber-200 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3" />
                    {overrideBank?.applied ? 'Edit Override' : 'Temporary Override'}
                  </button>
                  {overrideBank?.applied && (
                    <button
                      type="button"
                      onClick={() => handleStartRoleOverride(recipe, true)}
                      className="min-h-7 px-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-semibold"
                    >
                      Clear All
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setModalInput(recipe.name); setModal({ type: 'rename', recipe }); }}
                  className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" /> Rename
                </button>
                <button
                  type="button"
                  onClick={() => handleDuplicatePreset(recipe)}
                  className="min-h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'delete', recipe })}
                  className="min-h-7 px-2 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>

              {sourceType !== 'live' && sourceType !== 'empty' && (
                <button
                  type="button"
                  data-c4-preset-download-link={recipe.packageId}
                  disabled={!download.selectable}
                  onClick={() => handleRoutePresetDownload(recipe)}
                  className="min-h-7 px-2.5 rounded-lg bg-emerald-600 enabled:hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  {download.selectable ? 'View in Audio Download →' : download.label}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div data-b7-player-area="true" className="space-y-4">
      {/* Subview Switcher + Non-Shifting Status Line (D02) */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-9">
        <div role="tablist" aria-label="Player Settings Views" className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={subview === 'system'}
            data-b7-player-subview="system"
            onClick={() => setSubview('system')}
            className={`min-h-8 px-3 rounded-lg text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing} ${subview === 'system' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Playback System &amp; Presets
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subview === 'behaviour'}
            data-b7-player-subview="behaviour"
            onClick={() => setSubview('behaviour')}
            className={`min-h-8 px-3 rounded-lg text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing} ${subview === 'behaviour' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Playback Behaviour
          </button>
        </div>
        {statusMsg ? (
          <span
            role="status"
            data-d2-player-status="true"
            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
          >
            {statusMsg}
          </span>
        ) : (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Expand any card to inspect without switching active playback.
          </span>
        )}
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 p-3 text-xs text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {subview === 'behaviour' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                Sequence &amp; Reading Mode
              </div>
              <div className="space-y-2.5 text-xs">
                {playbackPreferences?.bookReading ? <BookReadingControls settings={playbackPreferences.bookReading}
                  update={onUpdatePlaybackBehaviour} disabled={representationLocked} /> : <div>
                  <div className="text-[11px] font-bold text-slate-500 mb-1">Language Sequence</div>
                  <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                    {[
                      { id: 'text-only', label: 'EN Only' },
                      { id: 'meaning-only', label: 'ID Only' },
                      { id: 'text-then-meaning', label: 'EN → ID' },
                      { id: 'meaning-then-text', label: 'ID → EN' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdatePlaybackBehaviour?.({ playbackChannelMode: opt.id })}
                        className={`min-h-8 px-2.5 rounded-lg font-bold ${
                          playbackPreferences?.playbackChannelMode === opt.id ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>}
                {!playbackPreferences?.bookReading && <BookRepresentationChoice value={playbackPreferences?.playbackRepresentationMode}
                  onChange={onUpdatePlaybackBehaviour} disabled={representationLocked} />}
                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={playbackPreferences?.readMainTitle !== false}
                      onChange={e => onUpdatePlaybackBehaviour?.({ readMainTitle: e.target.checked })}
                    />
                    Read Main Title
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={playbackPreferences?.readHeadings !== false}
                      onChange={e => onUpdatePlaybackBehaviour?.({ readHeadings: e.target.checked })}
                    />
                    Read Headings
                  </label>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
              <div className="font-black text-slate-900 dark:text-white">Repeat</div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1">Repeat Mode</div>
                <div className="inline-flex gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                  {[
                    { id: 'off', label: 'Off' },
                    { id: 'once', label: '1×' },
                    { id: 'all', label: 'Loop' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdatePlaybackBehaviour?.({ repeatMode: opt.id })}
                      className={`min-h-8 px-3 rounded-lg font-bold ${
                        (playbackPreferences?.repeatMode || 'off') === opt.id ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-slate-900 dark:text-white">Step Delays</strong>
              <button
                type="button"
                onClick={() => setShowAdvancedDelays(prev => !prev)}
                className="text-indigo-600 dark:text-indigo-300 font-bold"
              >
                {showAdvancedDelays ? 'Hide' : 'Configure Delays'}
              </button>
            </div>
            {showAdvancedDelays && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {[
                  { key: 'delayBetweenLanguagesMs', label: 'EN → ID Pause' },
                  { key: 'delayBetweenSentencesMs', label: 'Between Sentences' },
                  { key: 'delayBetweenCardsMs', label: 'Between Cards' }
                ].map(item => {
                  const val = playbackPreferences?.[item.key] ?? 400;
                  return (
                    <label key={item.key} className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 space-y-1">
                      <div className="flex justify-between font-semibold">
                        <span>{item.label}</span>
                        <span>{val} ms</span>
                      </div>
                      <input
                        type="range" min={0} max={2500} step={50} value={val}
                        onChange={e => onUpdatePlaybackBehaviour?.({ [item.key]: Number(e.target.value) })}
                        className="w-full accent-indigo-600"
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-3">
          {/* 1. BROWSER TTS (Independently Expandable Read-Only Overview) */}
          <section
            data-b7-system-box="browser"
            className={`rounded-2xl border bg-white dark:bg-slate-800/80 overflow-hidden transition-colors ${
              system === 'browser' ? 'border-purple-400 dark:border-purple-500 shadow-xs' : 'border-slate-200 dark:border-slate-700/80'
            }`}
          >
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-b7-activate-system="browser"
                  disabled={modalBusy}
                  aria-pressed={system === 'browser'}
                  onClick={() => handleSelectSystem('browser')}
                  className={`min-h-8 min-w-[8.25rem] px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                    system === 'browser'
                      ? 'border-transparent bg-purple-600 text-white cursor-default'
                      : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 enabled:hover:border-purple-400'
                  }`}
                >
                  {systemLabel('browser', 'Browser TTS')}
                </button>
                <Volume2 className="w-4 h-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                <strong className="text-sm text-slate-900 dark:text-white">Browser TTS</strong>
                <span className="rounded-md bg-purple-100 dark:bg-purple-950/60 px-2 py-0.5 text-[10.5px] font-bold text-purple-800 dark:text-purple-200">
                  Live TTS · {envLabel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-c4-edit-tts-btn="true"
                  onClick={() => onNavigateTts?.(null, '[data-c4-edit-tts-btn="true"]')}
                  className={`min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-indigo-600 dark:text-indigo-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Edit in Audio TTS →
                </button>
                <button
                  type="button"
                  aria-expanded={Boolean(expanded.browser)}
                  data-b7-expand-system="browser"
                  onClick={() => setExpanded(prev => ({ ...prev, browser: !prev.browser }))}
                  className={`min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  {expanded.browser ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  {expanded.browser ? 'Hide' : 'Inspect'}
                </button>
              </div>
            </div>

            {presetAudioState && <div className="px-4 pb-2.5"><BookSystemSummary system="browser" state={presetAudioState}
              readiness={readiness} edgeVoices={edgeVoices} /></div>}

            {expanded.browser && (
              <div className="border-t border-slate-100 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/45 px-4 py-3 space-y-2.5 text-xs">
                {states.browser === 'ready' ? speedFor('browser') : <p role="status" className="font-semibold text-slate-600 dark:text-slate-300">{checkingBrowser ? 'Checking browser voices…' : 'No compatible voice is available for the current Browser TTS setup.'}</p>}
                <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                  <span>
                    Arrangement: <strong>{browserConfig.selected === 'single' ? 'Single Voice' : 'Voice Combination'}</strong> · {checkingBrowser ? 'Checking browser voices…' : <>Detected voices: <strong>{englishBrowserVoices.length} EN</strong> · <strong>{indonesianBrowserVoices.length} ID</strong></>}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {['text', 'meaning'].map(ch => {
                    const entry = browserConfig.selected === 'single'
                      ? findEntry(browserConfig.single.entries, 'all', ch)
                      : findEntry(browserConfig.combination.entries, 'narrator', ch, 'split');
                    const inherited = !entry && browserConfig.selected === 'single';
                    const voice = entry?.value?.voice ?? (inherited ? resolveDefaultBookBrowserVoice(workspace, ch, allLiveVoices) : null);
                    const compactVoice = voice ? formatLiveVoiceOptionLabel(voice, allLiveVoices) : '';
                    const unavailable = entry && !checkingBrowser && readBookPackageBrowserVoice(voice, allLiveVoices, { loaded: true }).status !== 'available';
                    return (
                      <button
                        key={ch}
                        type="button"
                        data-c4-player-tts-link={ch}
                        title={voice?.name || undefined}
                        onClick={() => onNavigateTts?.('narratorSplit', `[data-c4-player-tts-link="${ch}"]`)}
                        className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 p-2.5 text-left flex items-center justify-between gap-2 hover:border-purple-400 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <div className="min-w-0">
                          <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">{formatChannelShort(ch)} {inherited ? 'Browser default' : 'Intended Voice'}</div>
                          <strong className="text-slate-900 dark:text-white truncate block">{compactVoice || (checkingBrowser ? 'Checking…' : inherited ? 'Voice unavailable' : 'Not set in Audio TTS')}</strong>
                          {unavailable && <span className="text-amber-800 dark:text-amber-200">Unavailable here</span>}
                        </div>
                        <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-300 shrink-0">Open →</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 2. LOCAL AUDIO (Independently Expandable Manual Single/Combination Selection) */}
          <section
            data-b7-system-box="local"
            className={`rounded-2xl border bg-white dark:bg-slate-800/80 overflow-hidden transition-colors ${
              system === 'local' ? 'border-emerald-400 dark:border-emerald-500 shadow-xs' : 'border-slate-200 dark:border-slate-700/80'
            }`}
          >
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-b7-activate-system="local"
                  disabled={modalBusy}
                  aria-pressed={system === 'local'}
                  onClick={() => handleSelectSystem('local')}
                  className={`min-h-8 min-w-[8.25rem] px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                    system === 'local'
                      ? 'border-transparent bg-emerald-600 text-white cursor-default'
                      : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 enabled:hover:border-emerald-400'
                  }`}
                >
                  {systemLabel('local', 'Local Audio')}
                </button>
                <HardDrive className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <strong className="text-sm text-slate-900 dark:text-white">Local Audio</strong>
                <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 dark:text-emerald-200">
                  {inventoryStatus === 'checking' ? 'Checking…' : totalVerifiedProfiles > 0 ? `${totalVerifiedProfiles} verified profile${totalVerifiedProfiles === 1 ? '' : 's'}` : 'No local audio'}
                </span>
              </div>
              <button
                type="button"
                aria-expanded={Boolean(expanded.local)}
                data-b7-expand-system="local"
                onClick={() => setExpanded(prev => ({ ...prev, local: !prev.local }))}
                className={`min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                {expanded.local ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                {expanded.local ? 'Hide' : 'Select Voices'}
              </button>
            </div>

            {presetAudioState && <div className="px-4 pb-2.5"><BookSystemSummary system="local" state={presetAudioState}
              readiness={readiness} edgeVoices={edgeVoices} /></div>}

            {expanded.local && (
              <div className="border-t border-slate-100 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/45 px-4 py-3 space-y-3 text-xs">
                {localHelp && <p role="status" className="text-amber-800 dark:text-amber-200">{localHelp}</p>}
                {inventoryStatus === 'ready' && totalVerifiedProfiles === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-center space-y-2">
                    <p className="font-bold text-slate-800 dark:text-slate-100">No verified local recordings available yet.</p>
                    <button type="button" onClick={onOpenDefaultDownload} className="min-h-8 font-bold text-indigo-700 dark:text-indigo-300">Download Audio</button>
                  </div>
                )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                    <div role="tablist" aria-label="Local Audio Arrangement" className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-0.5">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={localArr === 'single'}
                        onClick={() => handleLocalArrangement('single')}
                        className={`min-h-8 px-3 rounded-lg font-bold ${localArr === 'single' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                      >
                        Single Voice
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={localArr === 'combination'}
                        onClick={() => handleLocalArrangement('combination')}
                        className={`min-h-8 px-3 rounded-lg font-bold ${localArr === 'combination' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
                      >
                        Voice Combination
                      </button>
                    </div>
                    {renderReset('local', !banks?.local && !playback?.rates.some(row => row.scope === 'global'))}
                    </div>

                    {localArr === 'single' ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {[
                          { ch: 'text', label: 'English (EN)', pool: enProfiles },
                          { ch: 'meaning', label: 'Indonesian (ID)', pool: idProfiles }
                        ].map(({ ch, label, pool }) => {
                          const current = findEntry(localConfig.single.entries, 'all', ch)?.value;
                          const currentKey = current ? getBookRecordedProfileKey(current) : '';
                          const verifiedMatch = currentKey ? pool.find(p => p.key === currentKey && p.readySlots?.length > 0) : null;
                          const sampleLabel = current
                            ? `${formatCompactVoiceName(current.voiceId, edgeVoices)} (${formatChannelShort(ch)} · ${formatRenderVariantBadge(current.rate, current.pitch)})`
                            : '';
                          return (
                            <div key={ch} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <span className="font-bold text-slate-800 dark:text-slate-100">{label}</span>
                                <div className="flex items-center gap-1.5">
                                  <SampleAuditionButton
                                    compact
                                    sampleAudition={sampleAudition}
                                    connection={connection}
                                    workspace={workspace}
                                    channel={ch}
                                    profileKey={currentKey}
                                    label={sampleLabel}
                                    inventory={inventory}
                                    readySlots={verifiedMatch?.readySlots}
                                    available={Boolean(verifiedMatch)}
                                    unavailableReason={current ? 'No verified local recording saved for this exact profile' : 'Select a verified local voice first'}
                                    testId={`player-local-single-${ch}`}
                                  />
                                </div>
                              </div>
                              <select
                                aria-label={`Local Single ${label}`}
                                value={currentKey || ''}
                                onChange={e => handleSelectLocalSingle(ch, e.target.value)}
                                className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-semibold"
                              >
                                <option value="">— Not Selected —</option>
                                {currentKey && !verifiedMatch && (
                                  <option value={currentKey} disabled>{sampleLabel} · Unavailable</option>
                                )}
                                {renderProfileSelectOptions(pool, ch, true)}
                              </select>
                              {currentKey && !verifiedMatch && (
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  Saved voice is unavailable here — choose a verified voice or select Not Selected.
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {roleList.map(r => (
                            <button
                              key={r.key}
                              type="button"
                              onClick={() => setLocalRoleFocus(r.key)}
                              className={`min-h-8 px-2.5 rounded-lg border font-semibold ${
                                localRoleFocus === r.key
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {r.shortLabel}
                            </button>
                          ))}
                        </div>
                        {(() => {
                          const rm = focusedLocalRole;
                          return (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 p-3">
                              {[
                                { ch: 'text', label: 'EN' },
                                { ch: 'meaning', label: 'ID' }
                              ].map(({ ch, label }) => {
                                const scope = rm.kind === 'title' || rm.kind === 'heading' ? 'heading' : rm.kind === 'speaker' ? 'speaker' : 'narrator';
                                const rep = rm.kind === 'title' || rm.kind === 'heading' ? 'heading' : rm.key === 'narratorFull' ? 'full' : 'split';
                                const existing = findEntry(localConfig.combination.entries, scope, ch, rep, rm.speakerId)?.value;
                                const key = existing ? getBookRecordedProfileKey(existing) : '';
                                const compatPool = roleProfiles[ch];
                                const verifiedMatch = key ? compatPool.find(p => p.key === key && p.readySlots?.length > 0) : null;
                                const sampleLabel = existing
                                  ? `${formatCompactVoiceName(existing.voiceId, edgeVoices)} (${label} · ${formatRenderVariantBadge(existing.rate, existing.pitch)})`
                                  : '';
                                return (
                                  <div key={ch} className="space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                                      <span className="text-[11px] font-bold text-slate-500">{rm.shortLabel} · {label}</span>
                                      <div className="flex items-center gap-1.5">
                                        <SampleAuditionButton
                                          compact
                                          sampleAudition={sampleAudition}
                                          connection={connection}
                                          workspace={workspace}
                                          channel={ch}
                                          profileKey={key}
                                          label={sampleLabel}
                                          inventory={inventory}
                                          readySlots={verifiedMatch?.readySlots}
                                          sampleScope={rm.key}
                                          available={Boolean(verifiedMatch)}
                                          unavailableReason={existing ? 'No verified local recording saved for this exact profile' : 'Select a verified local voice first'}
                                          testId={`player-local-combo-${rm.key}-${ch}`}
                                        />
                                      </div>
                                    </div>
                                    <select
                                      aria-label={`Local Combination ${rm.shortLabel} ${label}`}
                                      value={key || ''}
                                      onChange={e => handleSelectLocalComboRole(rm, ch, e.target.value)}
                                      className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-semibold"
                                    >
                                      <option value="">— Unassigned —</option>
                                      {key && !verifiedMatch && (
                                        <option value={key} disabled>{sampleLabel} · Unavailable</option>
                                      )}
                                      {renderProfileSelectOptions(compatPool, ch, false)}
                                    </select>
                                    {key && !verifiedMatch && (
                                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                        Saved voice is unavailable for {rm.shortLabel} — select a verified voice or Unassigned.
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                        {['title', 'heading'].includes(focusedLocalRole.kind) && (
                          <p className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/60 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                            Title and Headings share one saved voice per language. Each list shows verified recordings for its own scope.
                          </p>
                        )}
                      </div>
                    )}

                    {speedFor('local')}
                    {/* Explicit Missing & Unassigned Fallback Toggles (B6 §3/§7) */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2">
                      <div className="font-bold text-slate-800 dark:text-slate-100">
                        Fallback When Local Audio Is Unavailable (Reads Ordinary TTS {localArr === 'single' ? 'Single Voice' : 'Voice Combination'})
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeLocalBank.followOrdinaryTts)}
                            onChange={() => handleToggleLocalFallback('set-fallback', activeLocalBank.followOrdinaryTts)}
                          />
                          <span>Use Ordinary TTS when selected recording is missing</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(activeLocalBank.followOrdinaryTtsWhenUnassigned)}
                            onChange={() => handleToggleLocalFallback('set-unassigned', activeLocalBank.followOrdinaryTtsWhenUnassigned)}
                          />
                          <span>Use Ordinary TTS for unassigned roles</span>
                        </label>
                      </div>
                    </div>
                {workspace && <BookLocalCoverage key={workspace.uid} workspace={workspace} bank={activeLocalBank} inventory={inventory}
                  inventoryStatus={inventoryStatus} onOpenDownload={handleRouteLocalMissing} onReloadInventory={onReloadInventory} />}
              </div>
            )}
          </section>

          {/* 3. PRESET (Independently Expandable Read/List, CRUD, Activation, V2 Override) */}
          <section
            data-b7-system-box="preset"
            className={`rounded-2xl border bg-white dark:bg-slate-800/80 overflow-hidden transition-colors ${
              system === 'preset' ? 'border-indigo-400 dark:border-indigo-500 shadow-xs' : 'border-slate-200 dark:border-slate-700/80'
            }`}
          >
            <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-b7-activate-system="preset"
                  disabled={modalBusy}
                  aria-pressed={system === 'preset'}
                  onClick={() => handleSelectSystem('preset')}
                  className={`min-h-8 min-w-[8.25rem] px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center transition-colors disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                    system === 'preset'
                      ? 'border-transparent bg-indigo-600 text-white cursor-default'
                      : 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 enabled:hover:border-indigo-400'
                  }`}
                >
                  {systemLabel('preset', 'Preset')}
                </button>
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <strong className="text-sm text-slate-900 dark:text-white">Preset</strong>
                {activePresetRow ? (
                  <span className="rounded-md bg-indigo-100 dark:bg-indigo-950/70 px-2 py-0.5 text-[10.5px] font-bold text-indigo-800 dark:text-indigo-200">
                    {activePresetRow.recipe.name}
                  </span>
                ) : (
                  <span className="text-xs text-slate-500 dark:text-slate-400">{presets.length} saved</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-b7-create-preset-btn="true"
                  onClick={() => onOpenPresetEditor?.({ packageId: null, originLabel: 'Player Settings · Create Preset' })}
                  className={`min-h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Preset
                </button>
                <button
                  type="button"
                  aria-expanded={Boolean(expanded.preset)}
                  data-b7-expand-system="preset"
                  onClick={() => setExpanded(prev => ({ ...prev, preset: !prev.preset }))}
                  className={`min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  {expanded.preset ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  {expanded.preset ? 'Hide' : 'Inspect'}
                </button>
              </div>
            </div>

            {presetAudioState && <div className="px-4 pb-2.5"><BookSystemSummary system="preset" state={presetAudioState}
              readiness={readiness} edgeVoices={edgeVoices} /></div>}

            {expanded.preset && (
              <div className="border-t border-slate-100 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/45 px-4 py-3 space-y-2.5">
                {activePresetRow && speedFor('preset', activePresetRow)}
                {activePresetRow && <section data-hf2-active-preset className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold">Active Preset</h4>
                    {renderReset('preset')}
                  </div>
                  {renderPresetCard(activePresetRow)}
                </section>}
                {!activePresetRow && presetAudioState?.lastPresetId && <div className="flex justify-end">{renderReset('preset')}</div>}
                {states.preset !== 'ready' && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">
                  {states.preset === 'checking' ? 'Checking the remembered preset…' : activePresetRow ? 'Review the active preset to check its current playback.' : 'Choose and review a playable preset below.'}
                  {states.preset === 'unavailable' && activePresetRow && <button type="button" disabled={modalBusy}
                    onClick={() => void handleStartActivate(activePresetRow.recipe)}
                    className="ml-2 min-h-8 font-semibold text-indigo-700 dark:text-indigo-300 enabled:hover:underline disabled:opacity-45">Review preset</button>}
                </p>}
                <h4 className={`text-sm font-bold ${activePresetRow ? 'border-t border-slate-200 pt-2 dark:border-slate-700' : ''}`}>Preset List <span className="text-xs font-medium text-slate-500">({presets.length})</span></h4>
                {presets.length > 0 && <PresetListFilters filters={presetFilters} onChange={setPresetFilters} count={matchingPresets.length} />}
                {activePresetRow && matchingPresets.includes(activePresetRow) && <p className="text-xs text-slate-500">{activePresetRow.recipe.name} · Active above</p>}

                {/* D01: Visible resumable new unpublished draft row (never activatable or counted as saved) */}
                {openDraft && !openDraft.packageId && (
                  <div
                    data-d2-preset-draft-row="new"
                    className="rounded-xl border border-dashed border-amber-400 dark:border-amber-600 bg-amber-50/80 dark:bg-amber-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <strong className="text-slate-900 dark:text-white truncate">
                        {openDraft.recipe?.name?.trim() || 'Untitled Preset'}
                      </strong>
                      <span className="rounded bg-amber-200/80 dark:bg-amber-900/70 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-900 dark:text-amber-100">
                        Draft · Not saved
                      </span>
                      <span className="rounded bg-slate-200/70 dark:bg-slate-700 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200">
                        {formatPresetSourceLabel(openDraft.recipe)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-d2-draft-continue="true"
                        onClick={() => onResumeDraft?.()}
                        className={`min-h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        Continue Editing
                      </button>
                      <button
                        type="button"
                        data-d2-draft-discard="true"
                        onClick={() => setModal({ type: 'discard-draft', draftName: openDraft.recipe?.name?.trim() || 'Untitled Preset', isExisting: false })}
                        className={`min-h-7 px-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-[11px] font-semibold text-rose-700 dark:text-rose-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                )}

                {presets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 py-6 px-4 text-center space-y-2">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {openDraft && !openDraft.packageId
                        ? 'No saved presets yet — you have an unsaved draft above.'
                        : 'No presets saved for this Book yet.'}
                    </p>
                    {openDraft && !openDraft.packageId ? (
                      <button
                        type="button"
                        onClick={() => onResumeDraft?.()}
                        className="min-h-8 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                      >
                        Continue Editing Draft
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenPresetEditor?.({ packageId: null, originLabel: 'Player Settings · Create Preset' })}
                        className="min-h-8 px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold"
                      >
                        + Create Preset
                      </button>
                    )}
                  </div>
                ) : (
                  matchingPresets.length ? matchingPresets.filter(row => !row.active).map(renderPresetCard)
                    : <p className="text-xs text-slate-600 dark:text-slate-300">No saved presets match these filters.</p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modals: Activate Preview, Rename, Delete, Role Override */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby={modal.type === 'override' ? 'book-temporary-override-title' : undefined}
            aria-label={modal.type === 'activate' ? 'Review preset activation' : modal.type === 'reset' ? 'Reset playback settings' : undefined}
            ref={reviewingPlayback ? overrideDialogRef : undefined} tabIndex={reviewingPlayback ? -1 : undefined}
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl text-xs">
            {modal.type === 'activate' && (
              <PresetActivationReview recipe={modal.recipe} preview={modal.preview} model={modal.model} inventoryStatus={inventoryStatus} pending={modalBusy}
                onCancel={() => setModal(null)} onConfirm={handleConfirmActivate} />
            )}
            {modal.type === 'reset' && <PlaybackResetReview system={modal.system} pending={modalBusy} onCancel={() => setModal(null)} onConfirm={handleReset} />}

            {modal.type === 'rename' && (
              <>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">Rename Preset</h4>
                <input
                  type="text"
                  value={modalInput}
                  onChange={e => setModalInput(e.target.value)}
                  className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 font-semibold"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">Cancel</button>
                  <button type="button" disabled={!modalInput.trim() || modalInput.trim() === modal.recipe.name || modalBusy} onClick={handleConfirmRename} className="min-h-9 px-4 rounded-lg bg-indigo-600 text-white font-bold disabled:opacity-45">
                    Save Name
                  </button>
                </div>
              </>
            )}

            {modal.type === 'delete' && (
              <>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">Delete Preset &ldquo;{modal.recipe.name}&rdquo;?</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  <strong>Saved audio recordings are never deleted.</strong> Only this named preset configuration will be removed.
                </p>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">Cancel</button>
                  <button type="button" disabled={modalBusy} onClick={handleConfirmDelete} className="min-h-9 px-4 rounded-lg bg-rose-600 text-white font-bold">
                    Delete Preset
                  </button>
                </div>
              </>
            )}

            {modal.type === 'discard-draft' && (
              <>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  {modal.isExisting ? `Discard unsaved edits to "${modal.draftName}"?` : `Discard draft "${modal.draftName}"?`}
                </h4>
                <p className="text-slate-600 dark:text-slate-300">
                  {modal.isExisting
                    ? 'Unsaved edits will be discarded. The existing saved preset remains untouched.'
                    : 'This unpublished preset draft will be removed. No saved presets or recordings are affected.'}
                </p>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-d2-confirm-discard-draft="true"
                    onClick={() => {
                      onDiscardDraft?.();
                      setModal(null);
                    }}
                    className="min-h-9 px-4 rounded-lg bg-rose-600 text-white font-bold"
                  >
                    {modal.isExisting ? 'Discard Edits' : 'Discard Draft'}
                  </button>
                </div>
              </>
            )}

            {modal.type === 'override' && (
              <>
                <h4 id="book-temporary-override-title" className="text-sm font-black text-slate-900 dark:text-white">Temporary Override</h4>
                <p className="text-slate-600 dark:text-slate-300">
                  Temporarily replace recordings, live voices or unconfigured slots in &ldquo;{modal.recipe.name}&rdquo;.
                </p>
                <fieldset disabled={modalBusy} className="min-w-0 space-y-2">
                  <div role="group" aria-label="Override mode" className="inline-flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    {['full', 'part'].map(mode => (
                      <button key={mode} type="button" aria-pressed={mode === modal.mode}
                        onClick={() => setModal({ ...modal, mode, preview: null })}
                        className={`min-h-7 rounded-md px-3 font-bold ${SHARED_CONTROL_TOKENS.focusRing} ${mode === modal.mode ? 'bg-indigo-600 text-white' : ''}`}>
                        {mode === 'full' ? 'Full' : 'Part'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <div role="group" aria-label="Override language" className="inline-flex shrink-0 gap-1">
                      {['text', 'meaning'].map(channel => (
                        <button key={channel} type="button" aria-pressed={channel === modal.channel}
                          onClick={() => setModal({ ...modal, channel })}
                          className={`min-h-9 rounded-lg border border-slate-300 px-2.5 font-bold dark:border-slate-700 ${SHARED_CONTROL_TOKENS.focusRing} ${channel === modal.channel ? 'bg-indigo-600 text-white' : ''}`}>
                          {formatChannelShort(channel)}
                        </button>
                      ))}
                    </div>
                      <select aria-label="Override role" disabled={modal.mode === 'full'}
                        value={modal.mode === 'full' ? 'all' : modal.role} onChange={e => setModal({ ...modal, role: e.target.value })}
                        className="min-h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2 font-semibold disabled:opacity-65 dark:border-slate-700 dark:bg-slate-800">
                        <option value="all" disabled>All Audio Roles</option>
                        {overrideRoles.map(role => <option key={role.key} value={role.key}>{role.shortLabel}</option>)}
                      </select>
                  </div>
                  <label className="block space-y-1">
                    <span className="font-bold text-slate-600 dark:text-slate-300">Temporary live voice</span>
                    <select value={currentOverrideVoice ? voiceKey(currentOverrideVoice) : ''}
                      onChange={e => {
                        const voice = overrideVoices.find(candidate => voiceKey(candidate) === e.target.value);
                        if (voice || !e.target.value) updateOverrideVoice(voice);
                      }}
                      className="min-h-9 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 font-semibold dark:border-slate-700 dark:bg-slate-800">
                      <option value="">No Override</option>
                      {currentOverrideVoice && !overrideVoices.some(voice => voiceKey(voice) === voiceKey(currentOverrideVoice)) && (
                        <option value={voiceKey(currentOverrideVoice)} disabled>Unavailable · {currentOverrideVoice.name}</option>
                      )}
                      {groupLiveVoicesByEngineAndRegion(overrideVoices, modal.channel).map(({ flatLabel, voices }) => (
                        <optgroup key={flatLabel} label={flatLabel}>
                          {voices.map(voice => <option key={voiceKey(voice)} value={voiceKey(voice)} title={voice.name}>
                            {formatLiveVoiceOptionLabel(voice, allLiveVoices)}
                          </option>)}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  {!currentOverrideVoice && suggestedOverrideVoice && (
                    <button type="button" onClick={() => updateOverrideVoice(suggestedOverrideVoice)}
                      className="min-h-7 rounded-md px-1 font-bold text-indigo-700 dark:text-indigo-300">
                      Use suggested voice · {formatLiveVoiceOptionLabel(suggestedOverrideVoice, allLiveVoices)}
                    </button>
                  )}
                  {!overrideVoices.length && <p className="text-amber-800 dark:text-amber-200">No compatible browser voices available.</p>}
                </fieldset>
                <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
                  <strong>{modal.preview ? 'Review affected slots' : 'Selected Overrides'}</strong>
                  {overrideSummary(overrideChoices).length
                    ? <ul className="mt-1 max-h-24 space-y-0.5 overflow-y-auto">{overrideSummary(overrideChoices, modal.preview?.counts)}</ul>
                    : <p className="mt-1">None{modal.applied ? ' · Apply to clear current overrides.' : ''}</p>}
                  {modal.applied && modal.applied.mode !== modal.mode && (
                    <p className="mt-1">Applying {modal.mode === 'full' ? 'Full' : 'Part'} replaces the current {modal.applied.mode === 'full' ? 'Full' : 'Part'} choices.</p>
                  )}
                </div>
                {errorMsg && <p role="alert" className="text-rose-700 dark:text-rose-300">{errorMsg}</p>}
                <div className="flex justify-end gap-2">
                  <button type="button" disabled={modalBusy} onClick={closePlayerReview}
                    className="min-h-9 rounded-lg border border-slate-200 px-3 font-semibold dark:border-slate-700">Cancel</button>
                  {!modal.preview ? (
                    <button type="button" disabled={modalBusy || !overrideEdits}
                      onClick={handlePreviewOverride} className="min-h-9 rounded-lg bg-indigo-600 px-3.5 font-bold text-white disabled:opacity-50">Review</button>
                  ) : (
                    <button type="button" disabled={modalBusy} onClick={handleApplyOverride}
                      className="min-h-9 rounded-lg bg-indigo-600 px-3.5 font-bold text-white disabled:opacity-50">Apply</button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
