import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  Headphones, Mic, Lock, Unlock, Volume2, Sparkles, AlertTriangle, CheckCircle2,
  ChevronDown, ChevronRight, ArrowDownLeft, FolderSearch, Save, Undo2, Layers, Edit3, RefreshCcw
} from 'lucide-react';
import CommitOnReleaseRange from '../../common/CommitOnReleaseRange.jsx';
import { EdgeVoiceOptgroups } from '../../common/GroupedVoiceSelect.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { BOOK_BODY_CHANNELS, bookAudioLanguage } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { isBookBodyAudioCard } from '../../../domain/text/bookQaAudioDomain.js';
import { getBookRecordedProfileKey } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import { DEFAULT_EDGE_EN_VOICE_ID, DEFAULT_EDGE_ID_VOICE_ID, isEdgeVoiceUnavailable } from '../../../constants/voiceConstants.js';
import {
  readBookPackageBrowserVoice,
  resolveBookPackageLocalRate,
  resolveBookPackageSlot,
  resolveBookPackageTts
} from '../../../domain/text/bookQaAudioPackageDomain.js';
import {
  buildTextStructuredSegmentSpeakerIdentityMetadata,
  getTextStructuredSpeakerRegistry
} from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from '../../../domain/text/textCanonicalFingerprintDomain.js';
import BookQaBilingualColumns from './BookQaBilingualColumns.jsx';
import BookQaExactProfilePicker from './BookQaExactProfilePicker.jsx';
import {
  auditionBrowserSpeech,
  browserIdentityKey,
  buildExactPackageProfile,
  filterBrowserVoicesForChannel,
  formatBookChannelFullLabel,
  formatBookChannelLabel,
  formatBookQaError,
  formatBookSpeed,
  formatEdgeVoiceFriendlyName,
  formatPackagePolicyLabel,
  formatRecordedProfileSummary,
  formatSignedHz,
  formatSignedPercent,
  getPackagePlaybackModeKey,
  matchBrowserVoiceToEdge,
  narratorFullFollowsSplit,
  removeScopedPrefEntry,
  readDeviceBrowserVoiceInventory,
  toPlainBrowserIdentity,
  upsertScopedPrefEntry,
  useDeviceBrowserVoiceInventory
} from './bookQaAudioUiUtils.js';

const SELECT_CLASS = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`;

const WORKSPACE_MISSING_OPTIONS = Object.freeze([
  { id: 'auto', label: 'Auto-Matched Browser TTS', value: 'auto', desc: 'Speak missing lines with the package’s paired Browser voice and aligned speed.' },
  { id: 'custom-tts', label: 'Custom Browser TTS', value: 'custom-tts', desc: 'Use your own unlocked Browser voice and speed when a recording is missing.' },
  { id: 'alternative-local', label: 'Alternative Local Recording', value: 'alternative-local', desc: 'Fall back to the package’s ordered Alternative Local Recordings before skipping.' },
  { id: 'skip', label: 'Skip Missing', value: 'skip', desc: 'Play verified exact recordings and skip missing items.' },
  { id: 'chain-auto-alt', label: 'Chain: Auto TTS → Alt Local → Skip', value: ['auto', 'alternative-local', 'skip'], desc: 'Try Auto-Matched Browser TTS first, then Alternative Local Recordings, then skip.' },
  { id: 'chain-alt-custom', label: 'Chain: Alt Local → Custom TTS → Skip', value: ['alternative-local', 'custom-tts', 'skip'], desc: 'Try Alternative Local Recordings first, then Custom Browser TTS, then skip.' }
]);

const SCOPED_POLICY_OPTIONS = Object.freeze([
  { id: 'inherit', label: 'Inherit Package Policy', value: null },
  { id: 'auto', label: 'Auto-Matched Browser TTS', value: 'auto' },
  { id: 'custom-tts', label: 'Custom Browser TTS', value: 'custom-tts' },
  { id: 'alternative-local', label: 'Alternative Local Recording', value: 'alternative-local' },
  { id: 'skip', label: 'Skip Missing', value: 'skip' },
  { id: 'chain-alt-custom', label: 'Chain: Alt Local → Custom TTS → Skip', value: ['alternative-local', 'custom-tts', 'skip'] }
]);

const AUDITION_SAMPLE = Object.freeze({
  text: 'James woke up earlier than usual because he was travelling to London.',
  meaning: 'James bangun lebih awal dari biasanya karena pagi itu ia akan bepergian ke London.'
});

const policyToOptionId = policy => {
  const key = JSON.stringify(policy ?? 'auto');
  return WORKSPACE_MISSING_OPTIONS.find(opt => JSON.stringify(opt.value) === key)?.id || 'saved';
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

export default function BookQaPackageWorkspacePanel({
  ref,
  connection,
  workspace,
  activeAudioPackage: selectedAudioPackage,
  packagePlaybackState,
  generationPreferences,
  optionsFor,
  getPackageAuditionOptions,
  edgeVoices = [],
  onOpenGenerate,
  onOpenPackageDraft,
  onDirtyStateChange,
  onBookQaRefresh,
  bookQaRefreshing = false,
  initialCardTarget = null,
  onConsumeCardTarget,
  disabled = false
}) {
  const versionedPreset = selectedAudioPackage?.recipeVersion === 2 ? selectedAudioPackage : null;
  const activeAudioPackage = versionedPreset ? null : selectedAudioPackage;
  const packageApi = connection?.packages || null;
  const playback = packagePlaybackState?.value || null;
  const deviceVoices = useDeviceBrowserVoiceInventory();
  const exceptionsBoxRef = useRef(null);

  const canHaveNarrator = Boolean(workspace && ['paragraph', 'mixed'].includes(workspace.documentType));
  const speakers = useMemo(() => (workspace ? getTextStructuredSpeakerRegistry(workspace) : []), [workspace]);
  const authoredCards = useMemo(() => {
    if (!workspace?.blocks) return [];
    return workspace.blocks
      .filter(b => isBookBodyAudioCard(b))
      .map((block, index) => ({
        block,
        index,
        title: block.title || block.heading || `${block.blockType === 'conversation' ? 'Conversation' : 'Paragraph'} Card ${index + 1}`,
        units: Array.isArray(block.units) ? block.units : [],
        segments: block.segments || []
      }));
  }, [workspace]);

  const scopeTabs = useMemo(() => {
    const list = [];
    if (canHaveNarrator) {
      list.push({ id: 'narrator', scope: 'narrator', role: 'narrator', label: 'Narrator', speakerId: null });
    }
    for (const sp of speakers) {
      list.push({ id: `speaker:${sp.id}`, scope: 'speaker', role: 'speaker', label: sp.label, speakerId: sp.id });
    }
    list.push({ id: 'heading', scope: 'heading', role: 'heading', label: 'Title & Headings', speakerId: null });
    return list;
  }, [canHaveNarrator, speakers]);

  const [selectedScopeId, setSelectedScopeId] = useState(() => (canHaveNarrator ? 'narrator' : 'heading'));
  const [speedPreviews, setSpeedPreviews] = useState({});
  const [ttsSpeedPreviews, setTtsSpeedPreviews] = useState({});
  const [followPreview, setFollowPreview] = useState(null);
  const [feedback, setFeedback] = useState(null); // { tone: 'error'|'ok', message, reloadRequired? }

  // Inline Package Cast / Capture / Exceptions Draft (Eliminates cross-tab teleports!)
  const [inlineDraft, setInlineDraft] = useState(null); // { packageId, revision, baseline, draft }
  const [savingDraft, setSavingDraft] = useState(false);
  const [pendingTransition, setPendingTransition] = useState(null); // { label, onProceed }
  const [pickerReq, setPickerReq] = useState(null);

  // Inline Card & Sentence Exceptions drawer state
  const [exceptionsOpen, setExceptionsOpen] = useState(() => Boolean(initialCardTarget));
  const [excCardId, setExcCardId] = useState(() => initialCardTarget?.cardId || '');
  const [excChannel, setExcChannel] = useState('text');
  const [excRep, setExcRep] = useState('split');
  const [excSegmentId, setExcSegmentId] = useState('');
  const [excSpeakerId, setExcSpeakerId] = useState('');
  const [excVoiceId, setExcVoiceId] = useState(DEFAULT_EDGE_EN_VOICE_ID);
  const [excRate, setExcRate] = useState(0);
  const [excPitch, setExcPitch] = useState(0);

  const isDirty = useMemo(() => Boolean(
    inlineDraft && canonicalJsonStringify(inlineDraft.baseline) !== canonicalJsonStringify(inlineDraft.draft)
  ), [inlineDraft]);

  useEffect(() => {
    onDirtyStateChange?.(isDirty);
  }, [isDirty, onDirtyStateChange]);

  const draftRecipe = inlineDraft?.workspaceUid === workspace?.uid && inlineDraft
    ? packageApi?.list(workspace.uid).find(recipe => recipe.packageId === inlineDraft.packageId) : null;
  const draftConflict = isDirty && draftRecipe?.revision !== inlineDraft.revision;
  const draftForOtherPackage = isDirty && inlineDraft.packageId !== activeAudioPackage?.packageId;
  // A cross-tab switch changes listening authority, while an existing draft keeps its owner.
  useEffect(() => {
    if (inlineDraft && !isDirty && (inlineDraft.packageId !== activeAudioPackage?.packageId
      || inlineDraft.revision !== activeAudioPackage?.revision)) {
      setInlineDraft(null);
    }
  }, [activeAudioPackage?.packageId, activeAudioPackage?.revision, inlineDraft, isDirty]);
  useEffect(() => {
    setFollowPreview(null);
    setPickerReq(null);
  }, [workspace?.uid, activeAudioPackage?.packageId]);

  // Open & focus inline Card Exceptions when triggered from Reader Card Audio Settings
  const focusCardExceptions = useCallback(cardTarget => {
    if (!cardTarget) return;
    setExceptionsOpen(true);
    if (cardTarget.cardId) {
      setExcCardId(cardTarget.cardId);
      setExcSegmentId('');
      setExcSpeakerId('');
      setExcRep('split');
    }
    requestAnimationFrame(() => {
      exceptionsBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, []);

  useEffect(() => {
    if (!initialCardTarget) return;
    focusCardExceptions(initialCardTarget);
    onConsumeCardTarget?.(initialCardTarget);
  }, [initialCardTarget, focusCardExceptions, onConsumeCardTarget]);

  useImperativeHandle(ref, () => ({
    isDirty: () => isDirty,
    requestTransition: (label, onProceed) => {
      if (!isDirty) {
        onProceed?.();
        return;
      }
      if (!savingDraft) setPendingTransition({ label, onProceed });
    },
    selectCard: cardTarget => focusCardExceptions(cardTarget)
  }), [isDirty, savingDraft, focusCardExceptions]);

  const effectiveRecipe = inlineDraft?.packageId === activeAudioPackage?.packageId && inlineDraft
    ? inlineDraft.draft : activeAudioPackage;
  const activeScope = scopeTabs.find(t => t.id === selectedScopeId) || scopeTabs[0];
  const isTtsOnly = playback?.source === 'tts-only';
  const effectivePolicy = playback?.policy ?? activeAudioPackage?.policy ?? 'auto';
  const currentMissingOptId = policyToOptionId(effectivePolicy);
  const currentMissingMeta = WORKSPACE_MISSING_OPTIONS.find(o => o.id === currentMissingOptId);
  const modeKey = getPackagePlaybackModeKey(playback, activeAudioPackage);

  const stageDraftUpdate = updater => {
    if (!activeAudioPackage) return false;
    if (draftForOtherPackage || draftConflict) {
      setFeedback({ tone: 'error', message: 'Resolve the staged package draft before editing this cast.' });
      return false;
    }
    setInlineDraft(prev => {
      const baseMeta = prev && prev.packageId === activeAudioPackage.packageId
        ? prev
        : {
          packageId: activeAudioPackage.packageId,
          workspaceUid: workspace.uid,
          revision: activeAudioPackage.revision,
          baseline: stripRecipeEnvelope(activeAudioPackage),
          draft: stripRecipeEnvelope(activeAudioPackage)
        };
      const nextDraft = structuredClone(baseMeta.draft);
      updater(nextDraft);
      return { ...baseMeta, draft: nextDraft };
    });
    return true;
  };

  const handleDiscardInlineDraft = () => {
    setInlineDraft(null);
    setPendingTransition(null);
    setFeedback({ tone: 'ok', message: 'Discarded staged package changes.' });
  };

  const handleSaveInlineDraft = async () => {
    if (!inlineDraft || !isDirty || draftConflict || !connection?.session || !workspace || savingDraft) return false;
    setSavingDraft(true);
    setFeedback(null);
    try {
      const expectedRevision = connection.session.getState().revision;
      const cleaned = cleanEmptyChannelMaps(inlineDraft.draft);
      const res = await connection.session.dispatch(
        {
          type: 'document.update',
          payload: {
            id: workspace.id,
            audioPackage: {
              workspaceUid: workspace.uid,
              action: 'update',
              packageId: inlineDraft.packageId,
              expectedRecipeRevision: inlineDraft.revision,
              recipe: cleaned
            }
          }
        },
        { expectedRevision }
      );
      if (!res?.ok) {
        const formatted = formatBookQaError(res?.error || { message: 'Unable to save Audio Package changes.' });
        setFeedback({ tone: 'error', message: formatted.message, reloadRequired: formatted.reloadRequired });
        return false;
      }
      setInlineDraft(null);
      setPendingTransition(null);
      setFeedback({ tone: 'ok', message: `Saved changes to Audio Package "${draftRecipe.name}".` });
      return true;
    } catch (error) {
      const formatted = formatBookQaError(error);
      setFeedback({ tone: 'error', message: formatted.message, reloadRequired: formatted.reloadRequired });
      return false;
    } finally {
      setSavingDraft(false);
    }
  };

  const applyPlaybackPatch = async (patch, okMsg = '') => {
    if (!packageApi || !workspace || disabled) return;
    setFeedback(null);
    try {
      await packageApi.updatePlayback(workspace.uid, patch);
      if (okMsg) setFeedback({ tone: 'ok', message: okMsg });
    } catch (error) {
      setFeedback({ tone: 'error', message: error?.message || 'Unable to update package playback control.' });
    }
  };

  const resolveScopeAudio = (channel, currentPlayback = playback) => {
    if (!workspace || !activeAudioPackage) return null;
    const isHeading = activeScope.role === 'heading';
    const isSpeaker = activeScope.role === 'speaker';
    const syntheticBlock = isHeading
      ? null
      : { id: '__ws_preview_block__', blockType: isSpeaker ? 'conversation' : 'paragraph', metadata: {}, units: [] };
    const syntheticSegment = isSpeaker
      ? {
        id: '__ws_preview_seg__',
        speaker: activeScope.label,
        metadata: buildTextStructuredSegmentSpeakerIdentityMetadata({}, activeScope.speakerId)
      }
      : null;

    if (syntheticBlock) syntheticBlock.segments = syntheticSegment ? [syntheticSegment] : [];
    const slot = resolveBookPackageSlot(
      workspace,
      syntheticBlock,
      syntheticSegment,
      channel,
      isHeading ? 'heading' : 'split',
      {
        packageContext: {
          workspaceUid: workspace.uid,
          packageId: activeAudioPackage.packageId,
          revision: activeAudioPackage.revision,
          playback: currentPlayback
        },
        preferences: { edgeVoices }
      }
    );
    return { slot, audition: getPackageAuditionOptions?.({ block: syntheticBlock, segment: syntheticSegment, channel, heading: isHeading }) };
  };

  const getDraftRoleAssignment = (recipe, scope, channel) => {
    if (!recipe) return null;
    if (scope.role === 'heading') return recipe.heading?.[channel]?.heading ?? null;
    if (scope.role === 'narrator') return recipe.narrator?.[channel]?.split ?? null;
    const sp = (recipe.speakers || []).find(s => s.speakerId === scope.speakerId);
    return sp?.channels?.[channel]?.split ?? null;
  };

  const applyRoleCaptureOrPick = (scope, channel, pickedProfile, confirmedBrowser = null) => {
    if (!workspace || !pickedProfile) return;
    const replace = (previous, representation) => {
      const profile = buildExactPackageProfile(workspace, channel, representation, pickedProfile);
      if (!profile) return previous;
      const browser = confirmedBrowser ?? (previous?.browser?.providerVoiceId === profile.voiceId ? previous.browser : null);
      const key = getBookRecordedProfileKey(profile);
      const alternatives = previous?.alternatives?.filter(value => getBookRecordedProfileKey(value) !== key);
      return { profile, ...(browser ? { browser } : {}), ...(previous?.policy ? { policy: previous.policy } : {}),
        ...(alternatives?.length ? { alternatives } : {}) };
    };
    return stageDraftUpdate(draft => {
      if (scope.role === 'heading') {
        draft.heading[channel] = { heading: replace(draft.heading?.[channel]?.heading, 'heading') };
        return;
      }
      if (scope.role === 'narrator') {
        const narrator = draft.narrator[channel] ??= {};
        const follows = narratorFullFollowsSplit(workspace, channel, narrator);
        narrator.split = replace(narrator.split, 'split');
        if (follows) narrator.full = replace(narrator.full, 'full');
        return;
      }
      let sp = (draft.speakers || []).find(s => s.speakerId === scope.speakerId);
      if (!sp) {
        sp = { speakerId: scope.speakerId, channels: {} };
        draft.speakers.push(sp);
      }
      const slot = sp.channels[channel] ??= {};
      slot.split = replace(slot.split, 'split');
    });
  };

  const handlePickerSelect = pickedProfile => {
    if (!pickerReq || !pickedProfile) {
      setPickerReq(null);
      return;
    }
    if (pickerReq.kind === 'exception') {
      setExcVoiceId(pickedProfile.voiceId);
      setExcRate(pickedProfile.rate ?? 0);
      setExcPitch(pickedProfile.pitch ?? 0);
      setPickerReq(null);
      return;
    }
    const staged = applyRoleCaptureOrPick(pickerReq.scope, pickerReq.channel, pickedProfile, null);
    setPickerReq(null);
    if (!staged) return;
    setFeedback({
      tone: 'ok',
      message: `Staged ${formatRecordedProfileSummary(pickedProfile, edgeVoices)} for ${pickerReq.scope.label} (${formatBookChannelLabel(pickerReq.channel)}). Click Save Package to apply.`
    });
  };

  const getScopedPolicyEntry = channel => (playback?.policies || []).find(item => (
    item.scope === activeScope.scope
    && item.channel === channel
    && (activeScope.speakerId ? item.speakerId === activeScope.speakerId : true)
  )) || null;

  const getScopedTtsEntry = channel => (playback?.tts || []).find(item => (
    item.scope === activeScope.scope
    && item.channel === channel
    && (activeScope.speakerId ? item.speakerId === activeScope.speakerId : true)
  )) || null;

  const updateScopedRate = (channel, nextRate) => {
    const entry = {
      scope: activeScope.scope,
      channel,
      ...(activeScope.speakerId ? { speakerId: activeScope.speakerId } : {}),
      rate: Number(nextRate)
    };
    applyPlaybackPatch(current => ({ rates: upsertScopedPrefEntry(current.rates, entry) }));
  };

  const updateScopedPolicy = (channel, policyVal) => {
    const matcher = {
      scope: activeScope.scope,
      channel,
      ...(activeScope.speakerId ? { speakerId: activeScope.speakerId } : {})
    };
    applyPlaybackPatch(current => ({
      policies: policyVal == null
        ? removeScopedPrefEntry(current.policies, matcher)
        : upsertScopedPrefEntry(current.policies, { ...matcher, policy: policyVal })
    }));
  };

  const updateScopedTts = (channel, patch) => {
    const matcher = {
      scope: activeScope.scope,
      channel,
      ...(activeScope.speakerId ? { speakerId: activeScope.speakerId } : {})
    };
    applyPlaybackPatch(current => {
      const existing = current.tts.find(item => item.scope === matcher.scope && item.channel === channel
        && item.speakerId === matcher.speakerId);
      const nextEntry = { ...matcher, ...existing, ...patch };
      if (nextEntry.voice === null) delete nextEntry.voice;
      if (nextEntry.rate === null) delete nextEntry.rate;
      return {
        tts: nextEntry.voice || nextEntry.rate !== undefined
          ? upsertScopedPrefEntry(current.tts, nextEntry)
          : removeScopedPrefEntry(current.tts, matcher)
      };
    });
  };

  const renderListeningChannel = channel => {
    const { slot, audition } = resolveScopeAudio(channel) ?? {};
    if (!slot) return null;
    const language = bookAudioLanguage(workspace, channel);
    const channelVoices = filterBrowserVoicesForChannel(deviceVoices.voices, language);
    const controls = slot.controls;
    const browserLocked = !controls.browserControls;
    const localLocked = !controls.localSpeed;

    const localRate = resolveBookPackageLocalRate(playback, null, null, channel, activeScope.role, activeScope.speakerId);
    const previewKey = `${activeScope.id}:${channel}`;
    const displayLocalRate = speedPreviews[previewKey] ?? localRate;

    const autoTts = resolveBookPackageTts(slot, 'auto', deviceVoices.voices, {
      loaded: deviceVoices.loaded,
      name: audition?.name ?? null,
      language,
      rate: audition?.rate ?? 1
    });
    const customTts = resolveBookPackageTts(slot, 'custom-tts', deviceVoices.voices, {
      loaded: deviceVoices.loaded,
      name: audition?.name ?? null,
      language,
      rate: audition?.rate ?? 1
    });

    const effectiveStep = controls.policy.find(step => step === 'auto' || step === 'custom-tts') || null;
    const activeTtsRes = effectiveStep === 'custom-tts' ? customTts : autoTts;

    let compatBadge = { label: 'Skip Missing', tone: 'slate' };
    if (effectiveStep === 'auto') {
      if (autoTts.status === 'checking') compatBadge = { label: 'Checking voices…', tone: 'slate' };
      else if (autoTts.status !== 'available') compatBadge = {
        label: { unpaired: 'No paired Browser voice', ambiguous: 'Ambiguous Browser voice' }[autoTts.status] ?? 'Auto TTS Unavailable', tone: 'amber'
      };
      else compatBadge = { label: `Matched · ~${autoTts.rate.toFixed(2)}×`, tone: 'emerald' };
    } else if (effectiveStep === 'custom-tts') {
      if (customTts.status === 'checking') compatBadge = { label: 'Checking voices…', tone: 'slate' };
      else if (customTts.status !== 'available') compatBadge = {
        label: customTts.status === 'ambiguous' ? 'Ambiguous Browser voice' : 'Custom TTS Unavailable', tone: 'amber'
      };
      else if (customTts.usesNativeDefault) compatBadge = { label: 'Browser language default', tone: 'indigo' };
      else if (customTts.matched) compatBadge = { label: 'Matched (Custom)', tone: 'emerald' };
      else compatBadge = { label: `Differs: ${customTts.differences.join(', ') || 'Custom'}`, tone: 'indigo' };
    } else if (controls.policy[0] === 'alternative-local') {
      compatBadge = { label: 'Alternative Local Policy', tone: 'teal' };
    }

    const scopedPolicyEntry = getScopedPolicyEntry(channel);
    const scopedPolicySelectId = scopedPolicyEntry
      ? (SCOPED_POLICY_OPTIONS.find(o => JSON.stringify(o.value) === JSON.stringify(scopedPolicyEntry.policy))?.id || 'inherit')
      : 'inherit';

    const scopedTtsEntry = getScopedTtsEntry(channel);
    const selectedCustomKey = browserIdentityKey(scopedTtsEntry?.voice || slot.customTts?.voice);
    const effectiveCustomRate = ttsSpeedPreviews[previewKey] ?? customTts.rate;
    const matchedCustomNativeVoice = customTts.status === 'available' ? customTts.voice : null;
    const bakedRate = slot.profile?.rate ?? 0;

    return (
      <div
        data-book-qa-pkg-listen-channel={channel}
        data-book-qa-browser-controls-locked={browserLocked ? 'true' : 'false'}
        data-book-qa-local-speed-locked={localLocked ? 'true' : 'false'}
        className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/70 bg-white dark:bg-slate-900/70 p-3 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2">
          <span className="text-xs font-black text-slate-900 dark:text-white">
            {formatBookChannelFullLabel(channel)}
          </span>
          <span
            data-book-qa-compat-status={channel}
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              compatBadge.tone === 'emerald'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                : compatBadge.tone === 'amber'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                  : compatBadge.tone === 'indigo'
                    ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : compatBadge.tone === 'teal'
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {compatBadge.label}
          </span>
        </div>

        {/* Heading Authority Display */}
        {activeScope.role === 'heading' && (
          <div
            data-book-qa-heading-authority={channel}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 px-2.5 py-1.5 text-[11px] space-y-0.5"
          >
            <p className="font-bold text-slate-700 dark:text-slate-200">
              Heading Role: {slot.origin === 'package-heading-follow-narrator' ? 'Follows Package Narrator' : slot.profile ? 'Concrete Heading Profile' : 'Unassigned'}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {slot.profile
                ? formatRecordedProfileSummary(slot.profile, edgeVoices)
                : 'Unassigned — use Pick Existing below or Edit Full Package.'}
            </p>
          </div>
        )}

        {/* Local Playback Speed (Unified Speed Override in Auto; Locked in TTS Only) */}
        <div className={`space-y-1 rounded-lg p-2 ${localLocked ? 'border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40' : ''}`}>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
              {localLocked && <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />}
              <span>{effectiveStep === 'auto' && !isTtsOnly ? 'Unified Speed Override' : 'Local Playback Speed'}</span>
            </span>
            <span className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
              {formatBookSpeed(displayLocalRate)}
            </span>
          </div>
          <CommitOnReleaseRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={localRate}
            disabled={disabled || localLocked}
            aria-label={`${activeScope.label} ${formatBookChannelLabel(channel)} local playback speed`}
            data-book-qa-pkg-local-speed={channel}
            onPreview={v => setSpeedPreviews(prev => ({ ...prev, [previewKey]: v }))}
            onCommit={v => {
              setSpeedPreviews(prev => ({ ...prev, [previewKey]: undefined }));
              updateScopedRate(channel, v);
            }}
            className="w-full accent-indigo-600 cursor-pointer h-2 disabled:opacity-45"
          />
          {effectiveStep === 'auto' && !isTtsOnly && slot.profile ? (
            <p className="text-[10px] text-indigo-700 dark:text-indigo-300">
              Render <strong>{formatSignedPercent(bakedRate)}</strong> × Live <strong>{displayLocalRate.toFixed(1)}×</strong> → Local <strong>{displayLocalRate.toFixed(1)}×</strong> · Aligned TTS <strong>~{slot.autoRate.toFixed(2)}×</strong>
            </p>
          ) : localLocked ? (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Locked in Browser TTS Only ({formatBookSpeed(localRate)} retained).
            </p>
          ) : (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Adjusts local playback speed live without re-recording.
            </p>
          )}
        </div>

        {/* Scoped Missing Policy Override */}
        {!isTtsOnly && (
          <label className="block space-y-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Role Missing Policy ({activeScope.label})
            </span>
            <select
              aria-label={`${activeScope.label} ${formatBookChannelLabel(channel)} missing policy`}
              data-book-qa-scope-policy={channel}
              disabled={disabled}
              value={scopedPolicySelectId}
              onChange={e => {
                const found = SCOPED_POLICY_OPTIONS.find(o => o.id === e.target.value);
                if (found) updateScopedPolicy(channel, found.value);
              }}
              className={SELECT_CLASS}
            >
              {SCOPED_POLICY_OPTIONS.map(opt => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>
        )}

        {/* Current Browser TTS Controls (Locked vs Unlocked) */}
        <div
          data-book-qa-browser-tts-box={channel}
          className={`rounded-lg border p-2.5 space-y-2 ${
            browserLocked
              ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/50'
              : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/35 dark:bg-indigo-950/20'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
              {browserLocked ? <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" /> : <Unlock className="w-3 h-3 text-indigo-600" aria-hidden="true" />}
              <span>Current Browser TTS</span>
            </span>
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {browserLocked ? 'Locked (Read-only)' : 'Unlocked · Audition'}
            </span>
          </div>

          {browserLocked ? (
            <div className="space-y-1.5 text-[11px]">
              <p className="text-slate-700 dark:text-slate-200">
                <strong>Resolved:</strong>{' '}
                {effectiveStep === 'auto'
                  ? (autoTts.voice ? `${autoTts.voice.name} (~${autoTts.rate.toFixed(2)}×)` : autoTts.status === 'checking' ? 'Checking device voices…' : 'Unavailable on this device (Auto fallback disabled)')
                  : `${slot.customTts?.voice?.name || 'Retained inactive setting'} (${formatBookSpeed(slot.customTts?.rate ?? 1)})`}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  disabled={disabled}
                  data-book-qa-unlock-custom-tts={channel}
                  onClick={() => updateScopedPolicy(channel, 'custom-tts')}
                  className={`min-h-7 rounded-md border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 px-2 text-[10px] font-bold text-indigo-700 dark:text-indigo-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Unlock Custom TTS
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  data-book-qa-unlock-tts-only={channel}
                  onClick={() => applyPlaybackPatch({ source: 'tts-only' }, 'Switched to Browser TTS Only for auditioning.')}
                  className={`min-h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[10px] font-semibold text-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Browser TTS Only
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <select
                aria-label={`${activeScope.label} ${formatBookChannelLabel(channel)} Custom Browser TTS Voice`}
                data-book-qa-pkg-custom-voice={channel}
                disabled={disabled}
                value={selectedCustomKey}
                onChange={e => {
                  const val = e.target.value;
                  if (!val) {
                    updateScopedTts(channel, { voice: null });
                    return;
                  }
                  const picked = channelVoices.find(v => browserIdentityKey(toPlainBrowserIdentity(v)) === val);
                  if (picked) updateScopedTts(channel, { voice: toPlainBrowserIdentity(picked) });
                }}
                className={SELECT_CLASS}
              >
                <option value="">
                  {deviceVoices.loaded ? 'Select available device voice…' : 'Checking device voices…'}
                </option>
                {scopedTtsEntry?.voice && !channelVoices.some(v => browserIdentityKey(toPlainBrowserIdentity(v)) === selectedCustomKey) && (
                  <option value={selectedCustomKey}>
                    Unavailable: {scopedTtsEntry.voice.name} ({scopedTtsEntry.voice.lang})
                  </option>
                )}
                {channelVoices.map(v => {
                  const id = toPlainBrowserIdentity(v);
                  const k = browserIdentityKey(id);
                  return (
                    <option key={k} value={k}>
                      {v.name} ({v.lang})
                    </option>
                  );
                })}
              </select>

              <div className="space-y-0.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">Browser TTS Speed</span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    {formatBookSpeed(effectiveCustomRate)}
                  </span>
                </div>
                <CommitOnReleaseRange
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={customTts.rate}
                  disabled={disabled}
                  aria-label={`${activeScope.label} ${formatBookChannelLabel(channel)} Browser TTS Speed`}
                  data-book-qa-pkg-custom-rate={channel}
                  onPreview={v => setTtsSpeedPreviews(prev => ({ ...prev, [previewKey]: v }))}
                  onCommit={v => {
                    setTtsSpeedPreviews(prev => ({ ...prev, [previewKey]: undefined }));
                    updateScopedTts(channel, { rate: Number(v) });
                  }}
                  className="w-full accent-indigo-600 cursor-pointer h-2"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={disabled || (!matchedCustomNativeVoice && !customTts.usesNativeDefault)}
                  data-book-qa-audition-btn={channel}
                  onClick={() => {
                    const spoke = auditionBrowserSpeech({
                      text: AUDITION_SAMPLE[channel],
                      voice: matchedCustomNativeVoice,
                      language: customTts.usesNativeDefault ? language : undefined,
                      rate: effectiveCustomRate
                    });
                    setFeedback({
                      tone: spoke ? 'ok' : 'error',
                      message: spoke
                        ? `Auditioning ${matchedCustomNativeVoice?.name ?? 'Browser language default'} at ${formatBookSpeed(effectiveCustomRate)}.`
                        : 'Selected Browser TTS voice is unavailable on this device.'
                    });
                  }}
                  className={`min-h-7 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[10px] font-bold inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                  <span>Audition</span>
                </button>
                {!matchedCustomNativeVoice && !customTts.usesNativeDefault && (
                  <span className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                    {activeTtsRes.status === 'checking' ? 'Checking voice inventory…' : 'Voice unavailable on device'}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // GREEN ZONE: Truthful Package Cast & Recordings (Single Audio Authority — NO misleading Standard A4 dropdown!)
  const renderPackageCastChannel = channel => {
    const { slot, audition } = resolveScopeAudio(channel) ?? {};
    const controls = slot?.controls;
    const browserLocked = !controls?.browserControls;
    const language = bookAudioLanguage(workspace, channel);
    const resolveAudition = (candidate, request, inventory) => candidate
      ? resolveBookPackageTts(candidate, 'custom-tts', inventory.voices, {
        loaded: inventory.loaded,
        language,
        name: request?.name ?? null,
        rate: request?.rate ?? 1
      })
      : { status: 'unavailable', voice: null };
    const customTts = resolveAudition(slot, audition, deviceVoices);
    const canFollowTts = !browserLocked && customTts.voice && customTts.status === 'available'
      && readBookPackageBrowserVoice(null, [customTts.voice], { name: customTts.voice.name, language, loaded: true }).status === 'available';

    const draftAssignment = getDraftRoleAssignment(effectiveRecipe, activeScope, channel);
    const isFollowNarratorHeading = activeScope.role === 'heading' && draftAssignment?.mode === 'follow-narrator';
    const displayProfile = isFollowNarratorHeading
      ? (effectiveRecipe?.narrator?.[channel]?.split?.profile || slot?.profile || null)
      : (draftAssignment?.profile || null);
    const displayBrowser = isFollowNarratorHeading
      ? (effectiveRecipe?.narrator?.[channel]?.split?.browser || null)
      : (draftAssignment?.browser || null);
    const altCount = Array.isArray(draftAssignment?.alternatives) ? draftAssignment.alternatives.length : 0;

    const activePreview = followPreview?.channel === channel && followPreview.scopeId === activeScope.id ? followPreview : null;
    const renderIntent = liveRate => {
      const converted = Math.round((liveRate - 1) * 100);
      return { converted, rate: Math.min(50, Math.max(-50, converted)), pitch: generationPreferences?.edgePitch ?? 0 };
    };

    const confirmInlineCapture = () => {
      const current = packageApi.getPlayback(workspace.uid).value;
      const recipe = packageApi.list(workspace.uid).find(item => item.packageId === current.packageId);
      const currentScope = resolveScopeAudio(channel, current);
      const latest = resolveAudition(currentScope?.slot, currentScope?.audition, readDeviceBrowserVoiceInventory(true));
      const edge = edgeVoices.find(voice => voice.id === activePreview.voiceId);
      const stillSuggested = activePreview.manual || matchBrowserVoiceToEdge(latest.voice, channel, edgeVoices).voiceId === activePreview.voiceId;
      const edgeLanguage = String(edge?.id || '').split('-')[0].toLowerCase();
      if (disabled || activePreview.workspaceUid !== workspace.uid || recipe?.packageId !== activePreview.packageId
        || recipe.revision !== activePreview.revision || !currentScope?.slot?.controls.browserControls
        || latest.status !== 'available' || browserIdentityKey(toPlainBrowserIdentity(latest.voice)) !== browserIdentityKey(activePreview.identity)
        || readBookPackageBrowserVoice(null, [latest.voice], { name: latest.voice?.name, language, loaded: true }).status !== 'available'
        || latest.rate !== activePreview.liveRate || renderIntent(latest.rate).pitch !== activePreview.pitch || !stillSuggested
        || edgeLanguage !== language.split(/[-_]/)[0].toLowerCase() || isEdgeVoiceUnavailable(edge, edgeVoices)) {
        setFollowPreview(null);
        setFeedback({ tone: 'error', message: 'Capture changed. Recheck the unlocked audition voice, speed and Edge target, then preview again.' });
        return;
      }
      const staged = applyRoleCaptureOrPick(
        activeScope,
        channel,
        { voiceId: activePreview.voiceId, rate: activePreview.rate, pitch: activePreview.pitch },
        { identity: activePreview.identity, method: 'confirmed', providerVoiceId: activePreview.voiceId }
      );
      setFollowPreview(null);
      if (!staged) return;
      setFeedback({
        tone: 'ok',
        message: `Staged Browser TTS capture (${formatEdgeVoiceFriendlyName(activePreview.voiceId, edgeVoices)}) for ${activeScope.label} ${formatBookChannelLabel(channel)}. Click Save Package to apply.`
      });
    };

    const catalogScope = activeScope.role === 'narrator'
      ? { workspaceId: workspace.id, workspaceUid: workspace.uid, kind: 'paragraph', channels: [channel] }
      : activeScope.role === 'speaker'
        ? { workspaceId: workspace.id, workspaceUid: workspace.uid, kind: 'conversation', speakerId: activeScope.speakerId, channels: [channel] }
        : { workspaceId: workspace.id, workspaceUid: workspace.uid, channels: [channel] };

    return (
      <div
        data-book-qa-pkg-record-channel={channel}
        data-book-qa-pkg-cast-slot={channel}
        className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-white dark:bg-slate-900/70 p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
          <span className="text-xs font-black text-slate-900 dark:text-white">
            {formatBookChannelFullLabel(channel)}
          </span>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={disabled || savingDraft}
              data-book-qa-ws-pkg-pick-existing={channel}
              onClick={event => setPickerReq({
                kind: 'role',
                scope: activeScope,
                channel,
                representationFilter: activeScope.role === 'heading' ? 'heading' : 'split',
                scopeLabel: `${activeScope.label} (${formatBookChannelLabel(channel)})`,
                catalogScope,
                currentPin: displayProfile,
                currentPriority: draftAssignment?.alternatives || [],
                opener: event.currentTarget
              })}
              className={`min-h-7 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 px-2 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <FolderSearch className="w-3 h-3" aria-hidden="true" />
              <span>Pick Existing</span>
            </button>
            <button
              type="button"
              disabled={disabled || !canFollowTts}
              data-book-qa-follow-tts-btn={channel}
              title={
                browserLocked
                  ? 'Disabled while Browser TTS controls are locked — unlock Custom TTS or Browser TTS Only to audition and capture'
                  : !canFollowTts
                    ? 'Select an available device Browser voice first'
                    : 'Capture current unlocked Browser TTS audition voice into this Audio Package'
              }
              onClick={() => {
                const result = matchBrowserVoiceToEdge(customTts.voice, channel, edgeVoices);
                setFollowPreview({
                  ...result,
                  ...renderIntent(customTts.rate),
                  liveRate: customTts.rate,
                  channel,
                  scopeId: activeScope.id,
                  workspaceUid: workspace.uid,
                  packageId: activeAudioPackage.packageId,
                  revision: activeAudioPackage.revision
                });
              }}
              className={`min-h-7 rounded-md border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/80 px-2 text-[10px] font-bold text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <ArrowDownLeft className="w-3 h-3" aria-hidden="true" />
              <span>Follow Browser TTS</span>
            </button>
          </div>
        </div>

        {/* Truthful Saved / Staged Package Assignment Summary */}
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-2 space-y-1 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {displayProfile ? formatRecordedProfileSummary(displayProfile, edgeVoices) : 'Unassigned'}
            </span>
            <div className="flex items-center gap-1">
              {isFollowNarratorHeading && (
                <span className="rounded bg-indigo-100 dark:bg-indigo-950/60 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-200">
                  Follows Narrator
                </span>
              )}
              {altCount > 0 && (
                <span className="rounded bg-teal-100 dark:bg-teal-950/60 px-1.5 py-0.5 text-[9px] font-bold text-teal-800 dark:text-teal-200">
                  +{altCount} alt
                </span>
              )}
            </div>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Auto TTS pairing:{' '}
            {displayBrowser?.identity?.name
              ? <strong className="text-slate-700 dark:text-slate-200">{displayBrowser.identity.name}</strong>
              : <span>Not paired (pair via Follow Browser TTS or Auto-Match in Packages &amp; Library)</span>}
          </p>
        </div>

        {browserLocked && (
          <p
            data-book-qa-follow-tts-locked-note={channel}
            className="text-[10px] text-slate-500 dark:text-slate-400"
          >
            Follow Browser TTS unlocks when you switch to Custom Browser TTS or Browser TTS Only above.
          </p>
        )}

        {activePreview && (
          <div
            data-book-qa-follow-tts-preview={channel}
            className={`rounded-lg border p-2.5 text-[11px] space-y-1.5 ${
              activePreview.matched
                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30'
                : 'border-amber-300 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/30'
            }`}
          >
            <p className="font-bold">
              Audition: {activePreview.identity?.name} ({activePreview.identity?.lang})
            </p>
            {activePreview.voiceId ? (
              <p className="text-emerald-800 dark:text-emerald-200">
                Proposed Edge recording voice: <strong>{formatEdgeVoiceFriendlyName(activePreview.voiceId, edgeVoices)}</strong>
              </p>
            ) : (
              <p className="text-amber-800 dark:text-amber-200">
                {activePreview.reason} (Choose an Edge voice explicitly below.)
              </p>
            )}
            <p className="text-[10px] text-slate-600 dark:text-slate-300">
              Browser speed {formatBookSpeed(activePreview.liveRate)} → Edge render {formatSignedPercent(activePreview.rate)}
              {activePreview.converted !== activePreview.rate && <> (clamped from {formatSignedPercent(activePreview.converted)})</>}
              {' · '}Pitch {formatSignedHz(activePreview.pitch)}. Confirm to stage in this Audio Package right here.
            </p>
            <select
              aria-label="Capture Edge voice"
              value={activePreview.voiceId || ''}
              className={SELECT_CLASS}
              onChange={event => setFollowPreview({ ...activePreview, voiceId: event.target.value || null, manual: true })}
            >
              <option value="">Select Edge voice explicitly</option>
              <EdgeVoiceOptgroups voices={edgeVoices} language={channel === 'meaning' ? 'id' : 'en'} selectedVoiceId={activePreview.voiceId} />
            </select>
            <div className="flex items-center gap-1.5">
              {activePreview.voiceId && (
                <button
                  type="button"
                  data-book-qa-follow-tts-confirm={channel}
                  onClick={confirmInlineCapture}
                  className={`min-h-7 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 text-[10px] font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Confirm Capture
                </button>
              )}
              <button
                type="button"
                onClick={() => setFollowPreview(null)}
                className="text-[10px] font-semibold underline text-slate-600 dark:text-slate-300"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const selectedExcCard = authoredCards.find(c => c.block.id === excCardId) || authoredCards[0] || null;
  const effectiveExceptions = effectiveRecipe?.exceptions || [];

  const handleStageException = () => {
    if (!selectedExcCard || !excVoiceId || !workspace) return;
    const targetCard = selectedExcCard;
    const seg = excSegmentId ? targetCard.segments.find(s => s.id === excSegmentId) : null;
    const unit = seg ? targetCard.units.find(u => u.id === seg.unitId) : null;
    if (excSegmentId && (!seg || !unit?.uid || !seg.uid)) {
      setFeedback({ tone: 'error', message: 'The selected Sentence changed. Select its current Unit and Sentence again.' });
      return;
    }
    const effectiveRep = seg ? 'split' : (targetCard.block.blockType === 'conversation' ? 'split' : excRep);
    const profile = buildExactPackageProfile(workspace, excChannel, effectiveRep, {
      voiceId: excVoiceId,
      rate: excRate,
      pitch: excPitch
    });
    if (!profile) return;
    const nextExc = {
      cardId: targetCard.block.id,
      cardUid: targetCard.block.uid,
      ...(seg && unit ? { unitId: unit.id, unitUid: unit.uid, segmentId: seg.id, segmentUid: seg.uid } : {}),
      ...(!seg && excSpeakerId ? { speakerId: excSpeakerId } : {}),
      channel: excChannel,
      representation: effectiveRep,
      assignment: { profile }
    };
    const staged = stageDraftUpdate(draft => {
      const existing = (draft.exceptions || []).findIndex(item =>
        item.cardId === nextExc.cardId
        && (item.segmentId || null) === (nextExc.segmentId || null)
        && (item.speakerId || null) === (nextExc.speakerId || null)
        && item.channel === nextExc.channel
        && item.representation === nextExc.representation
      );
      if (existing < 0) draft.exceptions.push(nextExc);
      else {
        const previous = draft.exceptions[existing].assignment;
        const browser = previous.browser?.providerVoiceId === profile.voiceId ? previous.browser : null;
        const alternatives = previous.alternatives?.filter(value => getBookRecordedProfileKey(value) !== getBookRecordedProfileKey(profile));
        draft.exceptions[existing] = { ...nextExc, assignment: { profile, ...(browser ? { browser } : {}),
          ...(previous.policy ? { policy: previous.policy } : {}), ...(alternatives?.length ? { alternatives } : {}) } };
      }
    });
    if (!staged) return;
    setFeedback({
      tone: 'ok',
      message: `Staged Card exception on "${targetCard.title}" (${formatBookChannelLabel(excChannel)}). Click Save Package above to apply.`
    });
  };

  if (!activeAudioPackage && !isDirty) {
    return versionedPreset ? <p role="status">Active preset: {versionedPreset.name}. Use the versioned preset commands to edit this recipe.</p> : null;
  }

  return (
    <section
      data-book-qa-package-workspace={activeAudioPackage ? 'true' : undefined}
      aria-label="Active Package Cast & Playback"
      className="space-y-4"
    >
      {/* Inline Dirty Draft Save/Discard Sticky Bar */}
      {isDirty && (
        <div
          data-book-qa-inline-pkg-draft-bar="true"
          className="sticky top-0 z-20 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/95 dark:bg-amber-950/90 backdrop-blur-xs px-3.5 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2"
        >
          <span className="text-xs font-bold text-amber-900 dark:text-amber-100">
            Unsaved changes staged for Audio Package “{inlineDraft.baseline.name}”
            {draftConflict && <span className="block">The saved recipe changed or was removed. Review or discard this draft.</span>}
            {draftForOtherPackage && !draftConflict && <span className="block">The draft still belongs to the original package.</span>}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={savingDraft || disabled || draftConflict}
              data-book-qa-inline-pkg-save="true"
              onClick={() => { void handleSaveInlineDraft(); }}
              className={`min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingDraft ? 'Saving…' : 'Save Package'}</span>
            </button>
            <button
              type="button"
              disabled={savingDraft}
              data-book-qa-inline-pkg-discard="true"
              onClick={handleDiscardInlineDraft}
              className={`min-h-8 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Discard</span>
            </button>
          </div>
        </div>
      )}

      {/* Dirty Transition Guard Prompt */}
      {pendingTransition && (
        <div
          role="alertdialog"
          aria-label="Unsaved package changes"
          data-book-qa-inline-pkg-dirty-guard="true"
          className="rounded-xl border border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-semibold text-amber-900 dark:text-amber-100">
            Discard unsaved Audio Package changes before {pendingTransition.label}?
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-book-qa-inline-pkg-guard-discard="true"
              disabled={savingDraft}
              onClick={() => {
                const fn = pendingTransition.onProceed;
                setInlineDraft(null);
                setPendingTransition(null);
                fn?.();
              }}
              className={`min-h-8 rounded-lg bg-amber-700 hover:bg-amber-800 text-white px-2.5 text-[11px] font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Discard &amp; Continue
            </button>
            <button
              type="button"
              onClick={() => setPendingTransition(null)}
              className={`min-h-8 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Stay &amp; Save
            </button>
          </div>
        </div>
      )}

      {activeAudioPackage && <>
      {/* Top Active Package Control Card (Clean 2-Part Mode + Missing Policy Selector) */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/70 bg-white dark:bg-slate-800/75 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Active Audio Package · {activeAudioPackage.name} (v{activeAudioPackage.revision})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isTtsOnly
                ? 'Browser TTS Only: all lines speak live using Browser TTS. Your Audio Package stays retained and untouched.'
                : currentMissingMeta?.desc ?? formatPackagePolicyLabel(effectivePolicy)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={disabled}
              data-book-qa-ws-generate-active="true"
              onClick={() => onOpenGenerate?.({
                origin: 'workspace',
                packageContext: {
                  workspaceUid: workspace.uid,
                  packageId: activeAudioPackage.packageId,
                  revision: activeAudioPackage.revision
                },
                packageName: activeAudioPackage.name,
                initialMode: 'package',
                initialScopeMode: activeScope.role === 'narrator' ? 'role-narrator'
                  : activeScope.role === 'speaker' ? 'role-speaker' : 'workspace',
                initialSpeakerId: activeScope.speakerId || undefined
              })}
              className={`min-h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Complete Missing</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              data-book-qa-ws-open-full-editor="true"
              onClick={() => onOpenPackageDraft?.({
                workspaceUid: workspace.uid,
                packageId: activeAudioPackage.packageId,
                revision: activeAudioPackage.revision
              })}
              className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-300 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Full Editor</span>
            </button>
          </div>
        </div>

        {/* Clean 2-Part Playback Controls: Source Toggle + When Missing Select */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
          <div className="space-y-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Playback Source
            </span>
            <div
              role="radiogroup"
              aria-label="Workspace Package Playback Mode"
              className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 dark:bg-slate-900/70 p-1 border border-slate-200 dark:border-slate-700"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!isTtsOnly}
                disabled={disabled}
                data-book-qa-ws-pkg-source="local"
                data-book-qa-ws-pkg-mode={!isTtsOnly ? modeKey : 'local-auto'}
                onClick={() => applyPlaybackPatch({ source: 'local' })}
                className={`min-h-8 rounded-lg px-2.5 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  !isTtsOnly
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Play Recordings
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isTtsOnly}
                disabled={disabled}
                data-book-qa-ws-pkg-source="tts-only"
                data-book-qa-ws-pkg-mode="tts-only"
                onClick={() => applyPlaybackPatch({ source: 'tts-only' })}
                className={`min-h-8 rounded-lg px-2.5 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  isTtsOnly
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Browser TTS Only
              </button>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              When recording is missing
            </span>
            <select
              aria-label="When recording is missing"
              data-book-qa-ws-pkg-missing-select="true"
              disabled={disabled || isTtsOnly}
              value={currentMissingOptId}
              onChange={e => {
                const opt = WORKSPACE_MISSING_OPTIONS.find(o => o.id === e.target.value);
                if (opt) applyPlaybackPatch({ policy: opt.value });
              }}
              className={SELECT_CLASS}
            >
              {currentMissingOptId === 'saved' && <option value="saved" disabled>{formatPackagePolicyLabel(effectivePolicy)}</option>}
              {WORKSPACE_MISSING_OPTIONS.map(opt => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>
        </div>

        {/* Role Scope Tabs: Narrator, Speakers, Title & Headings */}
        <div
          role="tablist"
          aria-label="Workspace Audio Role Scope"
          className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-700/80"
        >
          {scopeTabs.map(tab => {
            const active = tab.id === activeScope.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-book-qa-ws-scope-tab={tab.id}
                onClick={() => { setSelectedScopeId(tab.id); setFollowPreview(null); }}
                className={`min-h-8 rounded-lg border px-2.5 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            data-book-qa-pkg-ws-feedback={feedback.tone}
            className={`rounded-lg border px-3 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
              feedback.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/35 dark:text-red-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {feedback.tone === 'error'
                ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              <span>{feedback.message}</span>
            </span>
            {feedback.reloadRequired && typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing}
                onClick={() => { void onBookQaRefresh().catch(() => {}); }}
                className={`min-h-7 rounded-md bg-red-700 hover:bg-red-800 text-white px-2 text-[10px] font-bold inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`w-3 h-3 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Refresh Library</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* STACKED: LISTENING (BLUE) ABOVE PACKAGE CAST & RECORDINGS (GREEN) */}
      <div className="space-y-4" data-book-qa-stacked-audio-zones="true">
        {/* BLUE LISTENING SECTION */}
        <div
          data-book-qa-pkg-listening-zone="true"
          className="rounded-2xl border border-indigo-200/90 dark:border-indigo-900/70 bg-indigo-50/30 dark:bg-indigo-950/15 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5">
              <Headphones className="w-4 h-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <span>Listening · {activeScope.label}</span>
            </h4>
            <span className="text-[10px] font-semibold text-indigo-700/80 dark:text-indigo-300/80">
              Active policy: {formatPackagePolicyLabel(effectivePolicy)}
            </span>
          </div>

          <BookQaBilingualColumns
            ariaLabel={`${activeScope.label} Listening controls`}
            enContent={renderListeningChannel('text')}
            idContent={renderListeningChannel('meaning')}
          />
        </div>

        {/* GREEN PACKAGE CAST & RECORDINGS SECTION (Single Authority — directly stages into active package!) */}
        <div
          data-book-qa-pkg-recording-zone="true"
          className="rounded-2xl border border-emerald-200/90 dark:border-emerald-900/70 bg-emerald-50/30 dark:bg-emerald-950/15 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5">
              <Mic className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Package Cast &amp; Recordings · {activeScope.label}</span>
            </h4>
            <span className="text-[10px] text-emerald-800/80 dark:text-emerald-300/80">
              Changes stage into this Audio Package until you click Save Package.
            </span>
          </div>

          <BookQaBilingualColumns
            ariaLabel={`${activeScope.label} Package cast assignments`}
            enContent={renderPackageCastChannel('text')}
            idContent={renderPackageCastChannel('meaning')}
          />
        </div>
      </div>

      {/* INLINE CARD & SENTENCE EXCEPTIONS DRAWER (D2 — eliminates barren Cards tab redirect!) */}
      <div
        ref={exceptionsBoxRef}
        data-book-qa-inline-pkg-exceptions="true"
        className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/75 overflow-hidden"
      >
        <button
          type="button"
          aria-expanded={exceptionsOpen}
          data-book-qa-inline-pkg-exceptions-toggle="true"
          onClick={() => setExceptionsOpen(v => !v)}
          className={`w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-black text-slate-900 dark:text-white">
              Card &amp; Sentence Exceptions
            </span>
            <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
              {effectiveExceptions.length === 0 ? 'None' : `${effectiveExceptions.length} active`}
            </span>
          </span>
          {exceptionsOpen
            ? <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
            : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />}
        </button>

        {exceptionsOpen && (
          <div className="border-t border-slate-100 dark:border-slate-700/80 p-4 space-y-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Override a specific Card or Sentence inside <strong>{activeAudioPackage.name}</strong> without changing the Workspace cast.
            </p>

            {effectiveExceptions.length > 0 && (
              <ul className="space-y-1.5" data-book-qa-inline-exc-list="true">
                {effectiveExceptions.map((ex, idx) => {
                  const card = authoredCards.find(c => c.block.id === ex.cardId && c.block.uid === ex.cardUid);
                  const segIdx = ex.segmentId && card ? card.segments.findIndex(s => s.id === ex.segmentId && s.uid === ex.segmentUid) : -1;
                  const staleOwner = !card || (ex.segmentId && segIdx < 0);
                  return (
                    <li
                      key={`${ex.cardId}-${ex.segmentId || 'card'}-${ex.speakerId || 'all'}-${ex.channel}-${ex.representation}-${idx}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="text-slate-800 dark:text-slate-100">
                        <strong>{card?.title || ex.cardId}</strong>
                        {segIdx >= 0 ? ` · Sentence ${segIdx + 1}` : ex.speakerId ? ` · ${speakers.find(s => s.id === ex.speakerId)?.label || ex.speakerId}` : ''}
                        {' · '}{formatBookChannelLabel(ex.channel)} ({ex.representation}) → <strong>{formatRecordedProfileSummary(ex.assignment?.profile, edgeVoices)}</strong>
                        {staleOwner && <span className="ml-1.5 rounded bg-amber-100 text-amber-800 px-1.5 py-0.25 text-[9px] font-bold">Stale owner</span>}
                      </span>
                      <button
                        type="button"
                        data-book-qa-inline-exc-remove={idx}
                        onClick={() => stageDraftUpdate(d => { d.exceptions.splice(idx, 1); })}
                        className="text-[10px] font-bold text-red-600 dark:text-red-400 hover:underline"
                      >
                        {staleOwner ? 'Prune' : 'Remove'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {authoredCards.length > 0 && (
              <div
                data-book-qa-inline-exc-form="true"
                className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end"
              >
                <label className="space-y-0.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Card</span>
                  <select
                    aria-label="Exception card"
                    data-book-qa-inline-exc-card="true"
                    value={selectedExcCard?.block.id || ''}
                    onChange={e => { setExcCardId(e.target.value); setExcSegmentId(''); setExcSpeakerId(''); setExcRep('split'); }}
                    className={SELECT_CLASS}
                  >
                    {authoredCards.map(c => <option key={c.block.id} value={c.block.id}>{c.title}</option>)}
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Scope</span>
                  <select
                    aria-label="Exception scope"
                    data-book-qa-inline-exc-scope="true"
                    value={excSegmentId ? `seg:${excSegmentId}` : excSpeakerId ? `sp:${excSpeakerId}` : excRep === 'full' ? 'full' : 'card'}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === 'card') { setExcSegmentId(''); setExcSpeakerId(''); setExcRep('split'); }
                      else if (val === 'full') { setExcSegmentId(''); setExcSpeakerId(''); setExcRep('full'); }
                      else if (val.startsWith('seg:')) { setExcSegmentId(val.slice(4)); setExcSpeakerId(''); setExcRep('split'); }
                      else if (val.startsWith('sp:')) { setExcSpeakerId(val.slice(3)); setExcSegmentId(''); setExcRep('split'); }
                    }}
                    className={SELECT_CLASS}
                  >
                    <option value="card">Whole Card (Split)</option>
                    {selectedExcCard?.block.blockType === 'paragraph' && (
                      <option value="full">Whole Card (Full Paragraph)</option>
                    )}
                    {selectedExcCard?.block.blockType === 'conversation' && speakers.map(sp => (
                      <option key={sp.id} value={`sp:${sp.id}`}>Speaker: {sp.label}</option>
                    ))}
                    {(selectedExcCard?.segments || []).map((seg, idx) => (
                      <option key={seg.id} value={`seg:${seg.id}`}>
                        Sentence {idx + 1}: {String(seg.text || seg.meaning || '').slice(0, 28)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Channel</span>
                  <select
                    aria-label="Exception channel"
                    data-book-qa-inline-exc-channel="true"
                    value={excChannel}
                    onChange={e => {
                      const nextCh = e.target.value;
                      setExcChannel(nextCh);
                      setExcVoiceId(nextCh === 'meaning' ? DEFAULT_EDGE_ID_VOICE_ID : DEFAULT_EDGE_EN_VOICE_ID);
                      setExcRate(0);
                      setExcPitch(0);
                    }}
                    className={SELECT_CLASS}
                  >
                    <option value="text">EN (English)</option>
                    <option value="meaning">ID (Indonesian)</option>
                  </select>
                </label>

                <div className="space-y-0.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">Edge Voice</span>
                    <button
                      type="button"
                      data-book-qa-inline-exc-pick-existing="true"
                      onClick={event => setPickerReq({
                        kind: 'exception',
                        channel: excChannel,
                        representationFilter: excRep === 'full' ? 'full' : 'split',
                        scopeLabel: `${selectedExcCard?.title || 'Card'} Exception (${formatBookChannelLabel(excChannel)})`,
                        catalogScope: { workspaceId: workspace.id, workspaceUid: workspace.uid, blockId: selectedExcCard?.block.id, channels: [excChannel] },
                        currentPin: null,
                        currentPriority: [],
                        opener: event.currentTarget
                      })}
                      className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-0.5"
                    >
                      <FolderSearch className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Pick Existing</span>
                    </button>
                  </div>
                  <select
                    aria-label="Exception Edge voice"
                    data-book-qa-inline-exc-voice="true"
                    value={excVoiceId}
                    onChange={e => { setExcVoiceId(e.target.value); setExcRate(0); setExcPitch(0); }}
                    className={SELECT_CLASS}
                  >
                    <EdgeVoiceOptgroups voices={edgeVoices} language={excChannel === 'meaning' ? 'id' : 'en'} selectedVoiceId={excVoiceId} />
                  </select>
                </div>

                <button
                  type="button"
                  disabled={disabled || !selectedExcCard || !excVoiceId}
                  data-book-qa-inline-exc-add="true"
                  onClick={handleStageException}
                  className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Stage Exception
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* On-Demand Exact Recorded Profile Picker */}
      {pickerReq && (
        <BookQaExactProfilePicker
          open
          mode="package-primary"
          channel={pickerReq.channel}
          scopeLabel={pickerReq.scopeLabel}
          catalogScope={pickerReq.catalogScope}
          representationFilter={pickerReq.representationFilter}
          packageContext={{
            workspaceUid: workspace.uid,
            packageId: activeAudioPackage.packageId,
            revision: activeAudioPackage.revision
          }}
          currentPin={pickerReq.currentPin}
          currentPriority={pickerReq.currentPriority}
          connection={connection}
          workspace={workspace}
          optionsFor={optionsFor}
          edgeVoices={edgeVoices}
          onSelectProfile={handlePickerSelect}
          onRefreshLibrary={onBookQaRefresh}
          opener={pickerReq.opener}
          onClose={() => setPickerReq(null)}
        />
      )}
      </>}
    </section>
  );
}
