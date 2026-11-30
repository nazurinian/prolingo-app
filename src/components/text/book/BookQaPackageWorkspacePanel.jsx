import React, { useMemo, useState } from 'react';
import {
  Headphones, Mic, Lock, Unlock, Volume2, Sparkles, AlertTriangle, CheckCircle2,
  ChevronDown, ChevronRight, ArrowDownLeft
} from 'lucide-react';
import CommitOnReleaseRange from '../../common/CommitOnReleaseRange.jsx';
import { EdgeVoiceOptgroups } from '../../common/GroupedVoiceSelect.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { BOOK_BODY_CHANNELS, bookAudioLanguage } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { isEdgeVoiceUnavailable } from '../../../constants/voiceConstants.js';
import {
  readBookPackageBrowserVoice, resolveBookPackageLocalRate,
  resolveBookPackageSlot,
  resolveBookPackageTts
} from '../../../domain/text/bookQaAudioPackageDomain.js';
import {
  buildTextStructuredSegmentSpeakerIdentityMetadata,
  getTextStructuredSpeakerRegistry
} from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import BookQaBilingualColumns from './BookQaBilingualColumns.jsx';
import {
  auditionBrowserSpeech,
  BOOK_PACKAGE_PLAYBACK_MODES,
  browserIdentityKey,
  buildExactPackageProfile,
  filterBrowserVoicesForChannel,
  formatBookChannelFullLabel,
  formatBookChannelLabel,
  formatBookSpeed,
  formatEdgeVoiceFriendlyName,
  formatPackagePolicyLabel,
  formatRecordedProfileSummary,
  formatSignedHz,
  formatSignedPercent,
  getPackagePlaybackModeKey,
  matchBrowserVoiceToEdge,
  removeScopedPrefEntry,
  readDeviceBrowserVoiceInventory,
  toPlainBrowserIdentity,
  upsertScopedPrefEntry,
  useDeviceBrowserVoiceInventory
} from './bookQaAudioUiUtils.js';

const SELECT_CLASS = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`;

const SCOPED_POLICY_OPTIONS = Object.freeze([
  { id: 'inherit', label: 'Inherit Package / Global Mode', value: null },
  { id: 'auto', label: 'Auto (Matched TTS)', value: 'auto' },
  { id: 'custom-tts', label: 'Custom Browser TTS', value: 'custom-tts' },
  { id: 'alternative-local', label: 'Alternative Local', value: 'alternative-local' },
  { id: 'skip', label: 'Skip Missing', value: 'skip' },
  { id: 'chain-alt-custom', label: 'Advanced Chain: Alt Local → Custom TTS → Skip', value: ['alternative-local', 'custom-tts', 'skip'] }
]);

const AUDITION_SAMPLE = Object.freeze({
  text: 'James woke up earlier than usual because he was travelling to London.',
  meaning: 'James bangun lebih awal dari biasanya karena pagi itu ia akan bepergian ke London.'
});

export default function BookQaPackageWorkspacePanel({
  connection,
  workspace,
  activeAudioPackage,
  packagePlaybackState,
  generationPreferences,
  getPackageAuditionOptions,
  onApplyGlobalAudio,
  onSaveNarratorEdge,
  onSaveSpeakerEdge,
  narratorEdgeByChannel,
  speakerEdgeById,
  edgeVoices = [],
  onOpenGenerate,
  onOpenPackageDraft,
  disabled = false
}) {
  const packageApi = connection?.packages || null;
  const playback = packagePlaybackState?.value || null;
  const deviceVoices = useDeviceBrowserVoiceInventory();

  const canHaveNarrator = Boolean(workspace && ['paragraph', 'mixed'].includes(workspace.documentType));
  const speakers = useMemo(() => (workspace ? getTextStructuredSpeakerRegistry(workspace) : []), [workspace]);

  const scopeTabs = useMemo(() => {
    const list = [{ id: 'heading', scope: 'heading', role: 'heading', label: 'Global / Headings', speakerId: null }];
    if (canHaveNarrator) {
      list.push({ id: 'narrator', scope: 'narrator', role: 'narrator', label: 'Narrator', speakerId: null });
    }
    for (const sp of speakers) {
      list.push({ id: `speaker:${sp.id}`, scope: 'speaker', role: 'speaker', label: sp.label, speakerId: sp.id });
    }
    return list;
  }, [canHaveNarrator, speakers]);

  const [selectedScopeId, setSelectedScopeId] = useState('heading');
  const [speedPreviews, setSpeedPreviews] = useState({});
  const [ttsSpeedPreviews, setTtsSpeedPreviews] = useState({});
  const [followPreview, setFollowPreview] = useState(null); // { channel, scopeId, result }
  const [renderOpen, setRenderOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [feedback, setFeedback] = useState(null); // { tone: 'error'|'ok', message }

  const activeScope = scopeTabs.find(t => t.id === selectedScopeId) || scopeTabs[0];
  const modeKey = getPackagePlaybackModeKey(playback, activeAudioPackage);
  const isTtsOnly = playback?.source === 'tts-only';
  const activeModeMeta = BOOK_PACKAGE_PLAYBACK_MODES.find(m => m.key === modeKey) || BOOK_PACKAGE_PLAYBACK_MODES[0];

  const applyPlaybackPatch = (patch, okMsg = '') => {
    if (!packageApi || !workspace || disabled) return;
    setFeedback(null);
    try {
      packageApi.updatePlayback(workspace.uid, patch);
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
    applyPlaybackPatch({ rates: upsertScopedPrefEntry(playback?.rates || [], entry) });
  };

  const updateScopedPolicy = (channel, policyVal) => {
    const matcher = {
      scope: activeScope.scope,
      channel,
      ...(activeScope.speakerId ? { speakerId: activeScope.speakerId } : {})
    };
    const nextPolicies = policyVal == null
      ? removeScopedPrefEntry(playback?.policies || [], matcher)
      : upsertScopedPrefEntry(playback?.policies || [], { ...matcher, policy: policyVal });
    applyPlaybackPatch({ policies: nextPolicies });
  };

  const updateScopedTts = (channel, patch) => {
    const existing = getScopedTtsEntry(channel);
    const nextEntry = {
      scope: activeScope.scope,
      channel,
      ...(activeScope.speakerId ? { speakerId: activeScope.speakerId } : {}),
      ...(existing?.voice ? { voice: existing.voice } : {}),
      ...(existing?.rate !== undefined ? { rate: existing.rate } : {}),
      ...patch
    };
    if (nextEntry.voice === null) delete nextEntry.voice;
    if (nextEntry.rate === null) delete nextEntry.rate;
    const matcher = {
      scope: activeScope.scope,
      channel,
      ...(activeScope.speakerId ? { speakerId: activeScope.speakerId } : {})
    };
    const nextTts = (!nextEntry.voice && nextEntry.rate === undefined)
      ? removeScopedPrefEntry(playback?.tts || [], matcher)
      : upsertScopedPrefEntry(playback?.tts || [], nextEntry);
    applyPlaybackPatch({ tts: nextTts });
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

    // Effective compatibility status (RF05: actual availability before claiming playable or matched!)
    let compatBadge = { label: 'Skip Missing', tone: 'slate' };
    if (effectiveStep === 'auto') {
      if (autoTts.status === 'checking') compatBadge = { label: 'Checking voices…', tone: 'slate' };
      else if (autoTts.status === 'unavailable') compatBadge = { label: 'Auto TTS Unavailable', tone: 'amber' };
      else compatBadge = { label: `Matched · ~${autoTts.rate.toFixed(2)}×`, tone: 'emerald' };
    } else if (effectiveStep === 'custom-tts') {
      if (customTts.status === 'checking') compatBadge = { label: 'Checking voices…', tone: 'slate' };
      else if (customTts.status === 'unavailable') compatBadge = { label: 'Custom TTS Unavailable', tone: 'amber' };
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

        {/* Heading Authority Display (C2-02) */}
        {activeScope.role === 'heading' && (
          <div
            data-book-qa-heading-authority={channel}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 px-2.5 py-1.5 text-[11px] space-y-0.5"
          >
            <p className="font-bold text-slate-700 dark:text-slate-200">
              Heading Role: {slot.origin === 'package-heading-follow-narrator' ? 'Follows Package Narrator' : 'Concrete Heading Profile'}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {slot.profile
                ? formatRecordedProfileSummary(slot.profile, edgeVoices)
                : 'Unassigned — assign in Packages & Library → Edit Package.'}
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
              Render <strong>{formatSignedPercent(bakedRate)}</strong> × Live <strong>{displayLocalRate.toFixed(1)}×</strong> → Local media <strong>{displayLocalRate.toFixed(1)}×</strong> · Aligned TTS <strong>~{slot.autoRate.toFixed(2)}×</strong>
            </p>
          ) : localLocked ? (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Locked in Browser TTS Only (value {formatBookSpeed(localRate)} retained).
            </p>
          ) : (
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Applies to local recordings only without altering fingerprints.
            </p>
          )}
        </div>

        {/* Scoped Missing Policy Override (HF1 RF03) */}
        {!isTtsOnly && (
          <label className="block space-y-1">
            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Scope Missing Policy ({activeScope.label})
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

        {/* Current Browser TTS Controls (Locked vs Unlocked per §04) */}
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
                  disabled={disabled || !matchedCustomNativeVoice}
                  data-book-qa-audition-btn={channel}
                  onClick={() => {
                    const spoke = auditionBrowserSpeech({
                      text: AUDITION_SAMPLE[channel],
                      voice: matchedCustomNativeVoice,
                      rate: effectiveCustomRate
                    });
                    setFeedback({
                      tone: spoke ? 'ok' : 'error',
                      message: spoke
                        ? `Auditioning ${matchedCustomNativeVoice.name} at ${formatBookSpeed(effectiveCustomRate)} (saved package untouched).`
                        : 'Selected Browser TTS voice is unavailable on this device.'
                    });
                  }}
                  className={`min-h-7 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[10px] font-bold inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                  <span>Audition</span>
                </button>
                {!matchedCustomNativeVoice && (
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

  const renderRecordingChannel = channel => {
    const { slot, audition } = resolveScopeAudio(channel) ?? {};
    const controls = slot?.controls;
    const browserLocked = !controls?.browserControls;
    const language = bookAudioLanguage(workspace, channel);
    const resolveAudition = (candidate, request, inventory) => candidate
      ? resolveBookPackageTts(candidate, 'custom-tts', inventory.voices, { loaded: inventory.loaded, language,
        name: request?.name ?? null, rate: request?.rate ?? 1 })
      : { status: 'unavailable', voice: null };
    const customTts = resolveAudition(slot, audition, deviceVoices);
    const canFollowTts = !browserLocked && customTts.status === 'available'
      && readBookPackageBrowserVoice(null, [customTts.voice], { name: customTts.voice.name, language, loaded: true }).status === 'available';

    const currentEdgeVoice = activeScope.role === 'heading'
      ? (channel === 'meaning' ? generationPreferences?.edgeMeaningVoiceId : generationPreferences?.edgeTextVoiceId) || ''
      : activeScope.role === 'narrator'
        ? (narratorEdgeByChannel?.[channel] || '')
        : (speakerEdgeById?.[activeScope.speakerId]?.[channel] || '');

    const handleEdgeChange = nextVoiceId => {
      if (activeScope.role === 'heading') {
        onApplyGlobalAudio?.({ field: 'edgeVoice', channel, value: nextVoiceId });
      } else if (activeScope.role === 'narrator') {
        onSaveNarratorEdge?.(channel, nextVoiceId || null);
      } else if (activeScope.speakerId) {
        onSaveSpeakerEdge?.(activeScope.speakerId, channel, nextVoiceId || null);
      }
    };

    const activePreview = followPreview?.channel === channel && followPreview.scopeId === activeScope.id ? followPreview : null;
    const renderIntent = liveRate => {
      const converted = Math.round((liveRate - 1) * 100);
      return { converted, rate: Math.min(50, Math.max(-50, converted)), pitch: generationPreferences?.edgePitch ?? 0 };
    };
    const confirmCapture = () => {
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
      const representations = activeScope.role === 'heading' ? ['heading'] : activeScope.role === 'narrator' ? ['split', 'full'] : ['split'];
      const assignments = Object.fromEntries(representations.map(rep => [rep, {
        profile: buildExactPackageProfile(workspace, channel, rep, activePreview),
        browser: { identity: activePreview.identity, method: 'confirmed', providerVoiceId: activePreview.voiceId }
      }]));
      onOpenPackageDraft?.({ workspaceUid: workspace.uid, packageId: recipe.packageId, revision: recipe.revision,
        capture: { role: activeScope.role, speakerId: activeScope.speakerId, channel, assignments } });
      setFollowPreview(null);
    };

    return (
      <div
        data-book-qa-pkg-record-channel={channel}
        className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-white dark:bg-slate-900/70 p-3 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
          <span className="text-xs font-black text-slate-900 dark:text-white">
            {formatBookChannelFullLabel(channel)}
          </span>
          <button
            type="button"
            disabled={disabled || !canFollowTts}
            data-book-qa-follow-tts-btn={channel}
            title={
              browserLocked
                ? 'Disabled while Browser TTS controls are locked — unlock Custom TTS or Browser TTS Only to audition and capture'
                : !canFollowTts
                  ? 'Select an available device Browser voice first'
                  : 'Explicitly capture current audition Browser TTS voice to Edge recording target'
            }
            onClick={() => {
              const result = matchBrowserVoiceToEdge(customTts.voice, channel, edgeVoices);
              setFollowPreview({ ...result, ...renderIntent(customTts.rate), liveRate: customTts.rate, channel,
                scopeId: activeScope.id, workspaceUid: workspace.uid, packageId: activeAudioPackage.packageId, revision: activeAudioPackage.revision });
            }}
            className={`min-h-7 rounded-md border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <ArrowDownLeft className="w-3 h-3" aria-hidden="true" />
            <span>Follow Browser TTS</span>
          </button>
        </div>

        {browserLocked && (
          <p
            data-book-qa-follow-tts-locked-note={channel}
            className="text-[10px] text-slate-500 dark:text-slate-400"
          >
            Follow Browser TTS is disabled while manual Browser TTS is locked (never captures hidden or Auto-resolved fallback voices). Manual Edge recording selection stays editable below.
          </p>
        )}

        {activePreview && (
          <div
            data-book-qa-follow-tts-preview={channel}
            className={`rounded-lg border p-2 text-[11px] space-y-1.5 ${
              activePreview.matched
                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/30'
                : 'border-amber-300 bg-amber-50/70 dark:border-amber-700 dark:bg-amber-950/30'
            }`}
          >
            <p className="font-bold">
              Audition: {activePreview.identity?.name} ({activePreview.identity?.lang})
            </p>
            <p className="break-all">{activePreview.identity?.voiceURI}</p>
            {activePreview.voiceId ? (
              <p className="text-emerald-800 dark:text-emerald-200">
                Proposed Edge target: <strong>{formatEdgeVoiceFriendlyName(activePreview.voiceId, edgeVoices)}</strong>
              </p>
            ) : (
              <p className="text-amber-800 dark:text-amber-200">
                {activePreview.reason} (No silent default applied.)
              </p>
            )}
            <p>Browser speed {formatBookSpeed(activePreview.liveRate)} · Edge render {formatSignedPercent(activePreview.rate)}
              {activePreview.converted !== activePreview.rate && <> (clamped from {formatSignedPercent(activePreview.converted)})</>}
              {' · '}Pitch {formatSignedHz(activePreview.pitch)}. Confirm to stage this pairing in Edit Package.
            </p>
            <select aria-label="Capture Edge voice" value={activePreview.voiceId || ''} className={SELECT_CLASS}
              onChange={event => setFollowPreview({ ...activePreview, voiceId: event.target.value || null, manual: true })}>
              <option value="">Select Edge voice explicitly</option>
              <EdgeVoiceOptgroups voices={edgeVoices} language={channel === 'meaning' ? 'id' : 'en'} selectedVoiceId={activePreview.voiceId} />
            </select>
            <div className="flex items-center gap-1.5">
              {activePreview.voiceId && (
                <button
                  type="button"
                  data-book-qa-follow-tts-confirm={channel}
                  onClick={confirmCapture}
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

        <label className="block space-y-1">
          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
            Edge Recording Target ({activeScope.label})
          </span>
          <select
            aria-label={`${activeScope.label} ${formatBookChannelLabel(channel)} Edge recording target`}
            data-book-qa-pkg-rec-voice={channel}
            disabled={disabled}
            value={currentEdgeVoice}
            onChange={e => handleEdgeChange(e.target.value)}
            className={SELECT_CLASS}
          >
            {activeScope.role !== 'heading' && <option value="">Inherit Global Edge Voice</option>}
            <EdgeVoiceOptgroups voices={edgeVoices} language={channel === 'meaning' ? 'id' : 'en'} selectedVoiceId={currentEdgeVoice} />
          </select>
        </label>

        {slot?.profile && (
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Saved package target: <strong>{formatRecordedProfileSummary(slot.profile, edgeVoices)}</strong> (remains usable for completion even if Browser voice is absent on this device).
          </p>
        )}
      </div>
    );
  };

  return (
    <section
      data-book-qa-package-workspace="true"
      aria-label="Active Package Workspace Audio"
      className="space-y-4"
    >
      {/* Mode Bar (All 5 Authoritative Playback Modes) */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/70 bg-white dark:bg-slate-800/75 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Active Package Playback · {activeAudioPackage.name} (v{activeAudioPackage.revision})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeModeMeta.description} Live playback and audition changes never mutate saved package recipes.
            </p>
          </div>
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
            <span>Generate Audio (Active Package)</span>
          </button>
        </div>

        <div
          role="radiogroup"
          aria-label="Workspace Package Playback Mode"
          className="flex flex-wrap gap-1 rounded-xl bg-slate-100 dark:bg-slate-900/70 p-1 border border-slate-200 dark:border-slate-700"
        >
          {BOOK_PACKAGE_PLAYBACK_MODES.map(mode => {
            const active = modeKey === mode.key;
            return (
              <button
                key={mode.key}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                data-book-qa-ws-pkg-mode={mode.key}
                onClick={() => {
                  if (mode.source === 'tts-only') applyPlaybackPatch({ source: 'tts-only' });
                  else applyPlaybackPatch({ source: 'local', policy: mode.policy });
                }}
                className={`min-h-8 flex-1 min-w-[110px] rounded-lg px-2.5 text-[11px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Scope Tabs: Global / Headings, Narrator, Speakers */}
        <div
          role="tablist"
          aria-label="Workspace Audio Role Scope"
          className="flex flex-wrap items-center gap-1.5 pt-1"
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
            className={`rounded-lg border px-3 py-1.5 text-xs flex items-center gap-1.5 ${
              feedback.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/35 dark:text-red-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
            }`}
          >
            {feedback.tone === 'error'
              ? <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              : <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>

      {/* STACKED: LISTENING (BLUE) ABOVE RECORDING (GREEN) — NEVER SIDE-BY-SIDE (C2-01) */}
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
              Device-local playback policy: {formatPackagePolicyLabel(playback?.policy ?? activeAudioPackage.policy)}
            </span>
          </div>

          <BookQaBilingualColumns
            ariaLabel={`${activeScope.label} Listening controls`}
            enContent={renderListeningChannel('text')}
            idContent={renderListeningChannel('meaning')}
          />

          {/* Advanced Fallback Chain Disclosure */}
          <div className="pt-1">
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen(v => !v)}
              className={`inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {advancedOpen ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>Advanced Fallback Chain</span>
            </button>
            {advancedOpen && (
              <div className="mt-2 rounded-xl border border-indigo-200/80 dark:border-indigo-800 bg-white dark:bg-slate-900/70 p-3 flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={disabled || isTtsOnly}
                  onClick={() => applyPlaybackPatch({ source: 'local', policy: ['auto', 'alternative-local', 'skip'] }, 'Applied chain: Auto TTS → Alternative Local → Skip.')}
                  className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Auto TTS → Alt Local → Skip
                </button>
                <button
                  type="button"
                  disabled={disabled || isTtsOnly}
                  onClick={() => applyPlaybackPatch({ source: 'local', policy: ['alternative-local', 'custom-tts', 'skip'] }, 'Applied chain: Alt Local → Custom TTS → Skip (unlocks Browser TTS).')}
                  className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Alt Local → Custom TTS → Skip
                </button>
              </div>
            )}
          </div>
        </div>

        {/* GREEN RECORDING SECTION (Always Editable in Every Mode) */}
        <div
          data-book-qa-pkg-recording-zone="true"
          className="rounded-2xl border border-emerald-200/90 dark:border-emerald-900/70 bg-emerald-50/30 dark:bg-emerald-950/15 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1.5">
              <Mic className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>Recording · Edge Targets ({activeScope.label})</span>
            </h4>
            <button
              type="button"
              aria-expanded={renderOpen}
              onClick={() => setRenderOpen(v => !v)}
              className={`rounded-md border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span>Render {formatSignedPercent(generationPreferences?.edgeRate ?? 0)} / {formatSignedHz(generationPreferences?.edgePitch ?? 0)}</span>
              {renderOpen ? <ChevronDown className="w-3 h-3" aria-hidden="true" /> : <ChevronRight className="w-3 h-3" aria-hidden="true" />}
            </button>
          </div>

          <BookQaBilingualColumns
            ariaLabel={`${activeScope.label} Recording targets`}
            enContent={renderRecordingChannel('text')}
            idContent={renderRecordingChannel('meaning')}
          />

          {renderOpen && (
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800 bg-white dark:bg-slate-900/70 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="font-semibold">Global Render Rate</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{formatSignedPercent(generationPreferences?.edgeRate ?? 0)}</span>
                </div>
                <CommitOnReleaseRange
                  min={-50}
                  max={50}
                  step={10}
                  value={generationPreferences?.edgeRate ?? 0}
                  disabled={disabled}
                  onCommit={v => onApplyGlobalAudio?.({ field: 'render', value: { rate: v, pitch: generationPreferences?.edgePitch ?? 0 } })}
                  className="w-full accent-emerald-600 h-2"
                />
              </label>
              <label className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span className="font-semibold">Global Render Pitch</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{formatSignedHz(generationPreferences?.edgePitch ?? 0)}</span>
                </div>
                <CommitOnReleaseRange
                  min={-20}
                  max={20}
                  step={5}
                  value={generationPreferences?.edgePitch ?? 0}
                  disabled={disabled}
                  onCommit={v => onApplyGlobalAudio?.({ field: 'render', value: { rate: generationPreferences?.edgeRate ?? 0, pitch: v } })}
                  className="w-full accent-emerald-600 h-2"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
