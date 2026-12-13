import React, { useMemo, useRef, useState } from 'react';
import { bookBrowserVoiceIdentity, bookBrowserVoiceKey } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { X, Save, CopyPlus, Trash2, AlertTriangle } from 'lucide-react';
import { getBookPresetSourceType } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { resolveDefaultBookBrowserVoice } from '../../../../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { getBookRecordedProfileKey } from '../../../../domain/text/bookQaRecordedProfileDomain.js';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import { usePresentationOverlayFocus } from '../../presentation/usePresentationOverlayFocus.js';
import { formatBookQaError } from '../bookQaAudioUiUtils.js';
import SampleAuditionButton from './SampleAuditionButton.jsx';
import PresetCompositionSummary from './PresetCompositionSummary.jsx';
import {
  buildCanonicalEdgeProfile,
  formatChannelShort,
  formatCompactVoiceName,
  formatLiveVoiceOptionLabel,
  formatPresetSourceLabel,
  formatRenderVariantBadge,
  getEligibleEdgeVoicesForChannel,
  getRoleListForBook,
  readPresetRoleSlot,
  groupEdgeVoicesByRegionList,
  groupLiveVoicesByEngineAndRegion
} from './audioControlCenterUtils.js';

const writeRecipeSlot = (recipe, roleMeta, ch, value) => {
  const next = structuredClone(recipe);
  const assign = (container, key) => {
    if (!value) {
      if (container[ch]) delete container[ch][key];
      if (container[ch] && !Object.keys(container[ch]).length) delete container[ch];
    } else {
      container[ch] ??= {};
      container[ch][key] = value;
    }
  };
  if (roleMeta.kind === 'title') {
    next.mainTitle ??= {};
    assign(next.mainTitle, 'heading');
  } else if (roleMeta.kind === 'heading') {
    next.heading ??= {};
    assign(next.heading, 'heading');
  } else if (roleMeta.key === 'narratorSplit') {
    next.narrator ??= {};
    assign(next.narrator, 'split');
  } else if (roleMeta.key === 'narratorFull') {
    next.narrator ??= {};
    assign(next.narrator, 'full');
  } else if (roleMeta.kind === 'speaker') {
    next.speakers ??= [];
    let sp = next.speakers.find(s => s.speakerId === roleMeta.speakerId);
    if (!sp && value) {
      sp = { speakerId: roleMeta.speakerId, channels: {} };
      next.speakers.push(sp);
    }
    if (sp) {
      assign(sp.channels, 'split');
      if (!Object.keys(sp.channels).length) {
        next.speakers = next.speakers.filter(s => s.speakerId !== roleMeta.speakerId);
      }
    }
  }
  return next;
};

/**
 * Single Shared Contextual Preset Editor (B6 §6 + B7 §7):
 * - Reachable from Player Settings, Audio TTS, and Audio Download without duplicating draft state
 * - Backed by connection.presetDrafts (1 draft per Book, CAS revision check, inactive First Save / Save As)
 * - Supports Live-only, Recorded, Mixed, and Empty Draft (type automatically inferred from primary slots)
 */
export default function SharedPresetEditorModal({
  connection,
  workspace,
  draftHandle,
  originLabel,
  notice,
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  edgeVoices = [],
  inventory = null,
  inventoryStatus = 'ready',
  sampleAudition = null,
  onDraftChanged,
  onPublished,
  onDiscarded,
  onCloseKeepDraft,
  returnFocus
}) {
  const roleList = useMemo(() => getRoleListForBook(workspace), [workspace]);
  const [focusedRole, setFocusedRole] = useState('narratorSplit');
  const [editNotice, setEditNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [nameError, setNameError] = useState(false);
  const [naming, setNaming] = useState(null);
  const editorRef = useRef(null);
  const nameInputRef = useRef(null);
  const namingRef = useRef(null);
  const composition = useMemo(() => workspace && draftHandle ? connection.presetDownloads.projectDraft({
    scope: { workspaceId: workspace.id, workspaceUid: workspace.uid }, draft: draftHandle, inventory, edgeVoices,
    browserVoices: [...englishBrowserVoices, ...indonesianBrowserVoices]
  }) : null, [connection, workspace, draftHandle, inventory, edgeVoices, englishBrowserVoices, indonesianBrowserVoices]);
  const handleDiscard = () => {
    try {
      connection.presetDrafts.discard(draftHandle);
      onDiscarded?.();
    } catch (error) { setErrorMsg(formatBookQaError(error)?.message); }
  };
  const handleClose = () => {
    if (busy) return;
    if (naming) setNaming(null);
    else if (draftHandle?.dirty) onCloseKeepDraft?.();
    else handleDiscard();
  };
  const saveAsRef = useRef(null);
  usePresentationOverlayFocus({ open: Boolean(draftHandle && workspace), panelRef: editorRef,
    returnFocus, onClose: handleClose, kind: 'preset' });
  usePresentationOverlayFocus({ open: Boolean(naming), panelRef: namingRef, kind: 'naming',
    onClose: handleClose, returnFocus: () => saveAsRef.current });

  if (!draftHandle || !workspace) return null;
  const recipe = draftHandle.recipe;
  const isExisting = Boolean(draftHandle.packageId);
  const sourceType = getBookPresetSourceType(recipe);
  const visibleRoles = recipe.arrangement === 'single'
    ? roleList.filter(r => r.key === 'narratorSplit' || r.key === 'narratorFull')
    : roleList;
  const activeRoleMeta = visibleRoles.find(r => r.key === focusedRole) || visibleRoles[0];

  const replaceRecipe = nextRecipe => {
    setErrorMsg('');
    try {
      const updated = connection.presetDrafts.replace(draftHandle, nextRecipe);
      onDraftChanged?.(updated);
    } catch (err) {
      setErrorMsg(formatBookQaError(err)?.message || err?.message);
    }
  };

  const handlePublish = async action => {
    const name = action === 'save-as' ? naming?.name : recipe.name;
    if (busy || action === 'update' && !draftHandle.dirty) return;
    if (!name?.trim()) {
      if (action === 'save-as') setNaming(previous => ({ ...previous, error: 'Please enter a preset name.' }));
      else {
        setNameError(true);
        nameInputRef.current?.focus();
      }
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      const saved = await connection.presetDrafts.publish(draftHandle, action, action === 'save-as' ? { name } : undefined);
      onPublished?.(saved, action);
    } catch (err) {
      const message = formatBookQaError(err)?.message || err?.message;
      if (action === 'save-as') setNaming(previous => ({ ...previous, error: message }));
      else setErrorMsg(message);
    } finally {
      setBusy(false);
    }
  };

  const renderChannelSlot = (roleMeta, ch) => {
    const slot = readPresetRoleSlot(recipe, roleMeta, ch);
    const src = slot?.source === 'live' ? 'live' : slot?.source === 'recorded' ? 'recorded' : 'unassigned';
    const livePool = ch === 'meaning' ? indonesianBrowserVoices : englishBrowserVoices;
    const genPool = getEligibleEdgeVoicesForChannel(edgeVoices, workspace, ch);
    const precision = roleMeta.key === 'narratorFull' ? 'full' : 'split';
    const sibling = recipe.narrator[ch]?.[precision === 'full' ? 'split' : 'full'];
    const inheritsLive = !slot && roleMeta.kind === 'narrator' && recipe.arrangement === 'single' && sibling?.source === 'live';
    const { policy, customLive, followOrdinary } = slot ?? {};
    const fallback = Object.fromEntries(Object.entries({ policy, customLive, followOrdinary }).filter(([, value]) => value !== undefined));
    const changeSlot = value => replaceRecipe(writeRecipeSlot(recipe, roleMeta, ch, value));

    const setSource = nextSrc => {
      if (nextSrc === src && !(nextSrc === 'unassigned' && (!slot || slot.mode))) return;
      if (slot?.browser || slot?.alternatives?.length) setEditNotice('Changing source clears the earlier recording-specific pairing and alternatives.');
      if (nextSrc === 'unassigned') {
        changeSlot({ source: 'unassigned' });
      } else if (nextSrc === 'live') {
        const v = resolveDefaultBookBrowserVoice(workspace, ch, livePool) ?? livePool[0];
        if (!v) {
          setErrorMsg(`No ${ch === 'meaning' ? 'ID' : 'EN'} live browser voices detected on this device.`);
          return;
        }
        const retainedPolicy = Array.isArray(policy) ? policy.filter(step => step !== 'alternative-local') : policy;
        changeSlot({
          ...fallback,
          ...(retainedPolicy === 'alternative-local' || retainedPolicy?.length === 1 ? { policy: 'skip' }
            : retainedPolicy !== undefined ? { policy: retainedPolicy } : {}),
          source: 'live',
          live: { identity: { voiceURI: v.voiceURI, name: v.name, lang: v.lang }, rate: 1, pitch: 1 }
        });
      } else {
        const g = genPool[0];
        const canon = g ? buildCanonicalEdgeProfile(workspace, ch, g.id, 0, 0, precision) : null;
        if (!canon) return;
        changeSlot({
          ...fallback,
          source: 'recorded',
          profile: canon.profile
        });
      }
    };

    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 p-3 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded px-2 py-0.5 text-[10.5px] font-bold ${ch === 'text' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200' : 'bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-200'}`}>
            {ch === 'text' ? 'English (EN)' : 'Indonesian (ID)'}
          </span>
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
            {[
              { id: 'live', label: 'Live' },
              { id: 'recorded', label: 'Recorded' },
              { id: 'unassigned', label: 'None' }
            ].map(opt => {
              const selected = src === opt.id && (opt.id !== 'unassigned' || !inheritsLive && !slot?.mode);
              return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSource(opt.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-bold ${
                  selected
                    ? (opt.id === 'live' ? 'bg-purple-600 text-white' : opt.id === 'recorded' ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white')
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
              );
            })}
          </div>
        </div>

        {src === 'live' && (
          <div className="space-y-2">
            <select
              aria-label={`Preset ${roleMeta.shortLabel} ${formatChannelShort(ch)} live voice`}
              title={slot?.live?.identity?.name || undefined}
              value={bookBrowserVoiceKey(slot?.live?.identity)}
              onChange={e => {
                const v = livePool.find(x => bookBrowserVoiceKey(x) === e.target.value);
                if (!v) return;
                changeSlot({
                  ...slot,
                  live: { ...slot.live, identity: bookBrowserVoiceIdentity(v) }
                });
              }}
              className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-semibold"
            >
              {slot?.live?.identity && !livePool.some(v => bookBrowserVoiceKey(v) === bookBrowserVoiceKey(slot.live.identity)) && (
                <option value={bookBrowserVoiceKey(slot.live.identity)} disabled>
                  [Unavailable] {formatLiveVoiceOptionLabel(slot.live.identity, livePool)}
                </option>
              )}
              {groupLiveVoicesByEngineAndRegion(livePool, ch).map(({ flatLabel, voices: list }) => (
                <optgroup key={flatLabel} label={flatLabel}>
                  {list.map(v => (
                    <option key={bookBrowserVoiceKey(v)} value={bookBrowserVoiceKey(v)} title={v.name}>
                      {formatLiveVoiceOptionLabel(v, livePool)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[11px] text-slate-600 dark:text-slate-300">
                Speed: <strong>{Number(slot?.live?.rate ?? 1).toFixed(2)}×</strong>
                <input
                  type="range" min={0.5} max={2} step={0.05} value={slot?.live?.rate ?? 1}
                  onChange={e => changeSlot({
                    ...slot,
                    live: { ...slot.live, rate: Number(e.target.value) }
                  })}
                  className="w-full accent-purple-600"
                />
              </label>
              <label className="text-[11px] text-slate-600 dark:text-slate-300">
                Pitch: <strong>{Number(slot?.live?.pitch ?? 1).toFixed(2)}</strong>
                <input
                  type="range" min={0.5} max={2} step={0.05} value={slot?.live?.pitch ?? 1}
                  onChange={e => changeSlot({
                    ...slot,
                    live: { ...slot.live, pitch: Number(e.target.value) }
                  })}
                  className="w-full accent-purple-600"
                />
              </label>
            </div>
          </div>
        )}

        {src === 'recorded' && (() => {
          const recProfile = slot?.profile || null;
          const recKey = recProfile ? getBookRecordedProfileKey(recProfile) : '';
          const channelPool = inventory?.byChannel?.[ch]?.profiles || [];
          const hasVerifiedSample = Boolean(
            inventoryStatus === 'ready'
            && recKey
            && channelPool.some(p => p.key === recKey && p.readySlots?.length > 0)
          );
          const recLabel = recProfile
            ? `${formatCompactVoiceName(recProfile.voiceId, edgeVoices)} (${formatChannelShort(ch)} · ${formatRenderVariantBadge(recProfile.rate, recProfile.pitch)})`
            : '';
          return (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Preset ${roleMeta.shortLabel} ${formatChannelShort(ch)} recorded voice`}
                  value={recProfile?.voiceId || ''}
                  onChange={e => {
                    const canon = buildCanonicalEdgeProfile(workspace, ch, e.target.value, recProfile?.rate ?? 0, recProfile?.pitch ?? 0, precision);
                    if (!canon) return;
                    const { browser, alternatives, ...assignment } = slot;
                    const retained = alternatives?.filter(profile => getBookRecordedProfileKey(profile) !== getBookRecordedProfileKey(canon.profile));
                    if (browser && browser.providerVoiceId !== canon.profile.voiceId) {
                      setEditNotice('The earlier Browser pairing no longer applies to this recording voice and was cleared.');
                    }
                    changeSlot({ ...assignment, profile: canon.profile,
                      ...(retained?.length ? { alternatives: retained } : {}),
                      ...(browser?.providerVoiceId === canon.profile.voiceId ? { browser } : {}) });
                  }}
                  className="flex-1 min-w-0 min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 text-xs font-semibold"
                >
                  {recProfile && !genPool.some(voice => voice.id === recProfile.voiceId) &&
                    <option value={recProfile.voiceId} disabled>{formatCompactVoiceName(recProfile.voiceId, edgeVoices)} · unavailable for new recordings</option>}
                  {groupEdgeVoicesByRegionList(genPool, ch).map(({ regionLabel, voices: list }) => (
                    <optgroup key={regionLabel} label={`Edge Neural · ${regionLabel}`}>
                      {list.map(v => (
                        <option key={v.id} value={v.id}>{formatCompactVoiceName(v.id, edgeVoices)}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <SampleAuditionButton
                  compact
                  sampleAudition={sampleAudition}
                  connection={connection}
                  workspace={workspace}
                  channel={ch}
                  profileKey={recKey}
                  label={recLabel}
                  inventory={inventory}
                  available={hasVerifiedSample}
                  unavailableReason="No verified local recording saved for this exact profile"
                  testId={`preset-slot-${roleMeta.key}-${ch}`}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {hasVerifiedSample
                  ? `Verified sample available (${formatRenderVariantBadge(recProfile?.rate ?? 0, recProfile?.pitch ?? 0)}).`
                  : 'Not downloaded yet — save now and download later in Audio Download → Preset.'}
              </p>
            </div>
          );
        })()}

        {src === 'unassigned' && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {inheritsLive ? `Uses the existing ${precision === 'full' ? 'Split' : 'Full'} Live voice. Choose None to leave this format unassigned.`
              : slot?.mode === 'follow-narrator' ? 'Uses the narrator assignment. Choose None to leave this role unassigned.'
                : recipe.unassignedPolicy === 'ordinary-combination' ? 'Unassigned. Uses a compatible ordinary Browser Combination voice when available.'
                  : precision === 'full' ? 'Unassigned for Full. Playback can use this passage’s Split assignments.'
                    : 'Unassigned. Skipped when there is no scoped assignment.'}
          </p>
        )}
        {src !== 'unassigned' && (slot.policy || followOrdinary || customLive) && <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Saved fallback: {(Array.isArray(slot.policy ?? recipe.policy) ? slot.policy ?? recipe.policy : [slot.policy ?? recipe.policy])
            .map(step => ({ 'alternative-local': 'alternate recording', 'custom-tts': followOrdinary ? 'ordinary Browser Combination'
              : customLive ? formatLiveVoiceOptionLabel(customLive.identity, livePool) : 'saved Browser voice', auto: 'paired Browser voice', skip: 'skip' })[step]).join(' → ')}
        </p>}
      </div>
    );
  };

  return (
    <div data-b7-shared-preset-editor="true" className="fixed inset-0 z-50 bg-slate-950/65 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div ref={editorRef} tabIndex={-1} inert={Boolean(naming)} role="dialog" aria-modal={!naming} aria-label="Shared Contextual Preset Editor" className="w-full max-w-4xl max-h-[92dvh] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        <header className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">Preset Editor</h3>
            <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
              sourceType === 'live'
                ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200'
                : sourceType === 'mixed'
                  ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : sourceType === 'empty'
                    ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
            }`}>
              {formatPresetSourceLabel(recipe)}
            </span>
            {originLabel && <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{originLabel}</span>}
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className={`min-h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <X className="w-4 h-4" />
            {draftHandle.dirty ? 'Keep Draft & Close' : 'Close'}
          </button>
        </header>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4">
          {(editNotice || notice) && <p role="status" className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{editNotice || notice}</p>}
          <PresetCompositionSummary model={composition} label="Draft composition" inventoryStatus={inventoryStatus} />
          {errorMsg && (
            <div role="alert" className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300">Preset Name <span className="text-slate-500 dark:text-slate-400">(required)</span></span>
              <input
                type="text"
                ref={nameInputRef}
                required
                aria-invalid={nameError || undefined}
                aria-describedby={nameError ? 'book-preset-required-name' : undefined}
                data-b7-preset-name-input="true"
                placeholder="e.g., Commute Mix"
                value={recipe.name || ''}
                onChange={e => {
                  if (e.target.value.trim()) setNameError(false);
                  replaceRecipe({ ...recipe, name: e.target.value });
                }}
                className="w-full min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 font-semibold"
              />
              {nameError && <span id="book-preset-required-name" role="alert" className="block text-rose-700 dark:text-rose-300">Please enter a preset name.</span>}
            </label>
            <div className="space-y-1 text-xs">
              <span className="font-bold text-slate-600 dark:text-slate-300 block">Arrangement</span>
              <div className="inline-flex rounded-xl bg-slate-200/80 dark:bg-slate-800 p-0.5">
                {['single', 'combination'].map(arr => (
                  <button
                    key={arr}
                    type="button"
                    onClick={() => {
                      const next = structuredClone(recipe);
                      next.arrangement = arr;
                      if (arr === 'single') {
                        next.heading = {};
                        next.speakers = [];
                      }
                      replaceRecipe(next);
                    }}
                    className={`min-h-8 px-3 rounded-lg font-bold ${
                      recipe.arrangement === arr ? 'bg-indigo-600 text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {arr === 'single' ? 'Single Voice' : 'Voice Combination'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Clickable Role Overview -> Focused Editor */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {visibleRoles.map(role => {
              const en = readPresetRoleSlot(recipe, role, 'text');
              const id = readPresetRoleSlot(recipe, role, 'meaning');
              const active = activeRoleMeta?.key === role.key;
              const fmt = (s, chPool) => (
                s?.source === 'live' ? `Live · ${formatLiveVoiceOptionLabel(s.live?.identity, chPool)}`
                  : s?.source === 'recorded' ? `Recorded · ${formatCompactVoiceName(s.profile?.voiceId, edgeVoices)}`
                    : 'Not configured'
              );
              return (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => setFocusedRole(role.key)}
                  className={`w-full px-3 py-2 text-left text-xs flex flex-wrap items-center justify-between gap-2 ${
                    active ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-l-4 border-indigo-600' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <strong className="text-slate-900 dark:text-white">{role.label}</strong>
                  <span className="text-[11px] text-slate-600 dark:text-slate-300">
                    EN: <strong>{fmt(en, englishBrowserVoices)}</strong> · ID: <strong>{fmt(id, indonesianBrowserVoices)}</strong>
                  </span>
                </button>
              );
            })}
          </div>

          {activeRoleMeta && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-950/15 p-3 space-y-2.5">
              <div className="text-xs font-black text-slate-900 dark:text-white">Editing: {activeRoleMeta.label}</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {renderChannelSlot(activeRoleMeta, 'text')}
                {renderChannelSlot(activeRoleMeta, 'meaning')}
              </div>
            </div>
          )}

          {recipe.exceptions?.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-600 dark:text-slate-300">
              Preserves <strong>{recipe.exceptions.length}</strong> scoped card/sentence exception{recipe.exceptions.length === 1 ? '' : 's'}.
            </div>
          )}

          {/* Explicit Unassigned-Slot Fallback Permission (B6 §7) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2 text-xs">
            <strong className="text-slate-900 dark:text-white block">Unassigned Slots Policy</strong>
            <div className="flex flex-col sm:flex-row gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="preset-unassigned-policy"
                  checked={recipe.unassignedPolicy === 'ordinary-combination'}
                  onChange={() => replaceRecipe({ ...recipe, unassignedPolicy: 'ordinary-combination' })}
                />
                <span>Follow Ordinary TTS Combination (Recommended)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="preset-unassigned-policy"
                  checked={recipe.unassignedPolicy !== 'ordinary-combination'}
                  onChange={() => replaceRecipe({ ...recipe, unassignedPolicy: 'skip' })}
                />
                <span>Skip unassigned slots</span>
              </label>
            </div>
          </div>
        </div>

        <footer className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Saving never activates playback or starts a download.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleDiscard}
              className="min-h-9 px-3 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Discard
            </button>
            {isExisting ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  ref={saveAsRef} onClick={() => setNaming({ name: '', error: '' })}
                  className="min-h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                >
                  <CopyPlus className="w-3.5 h-3.5" /> Save As New
                </button>
                <button
                  type="button"
                  data-b7-preset-save-btn="true"
                  disabled={busy || !draftHandle.dirty || !recipe.name?.trim()}
                  onClick={() => void handlePublish('update')}
                  className="min-h-9 px-4 rounded-xl bg-indigo-600 enabled:hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" /> Update Preset
                </button>
              </>
            ) : (
              <button
                type="button"
                data-b7-preset-save-btn="true"
                disabled={busy}
                onClick={() => void handlePublish('first-save')}
                className="min-h-9 px-4 rounded-xl bg-indigo-600 enabled:hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> First Save
              </button>
            )}
          </div>
        </footer>
      </div>
      {naming && <div className="absolute inset-0 z-10 grid place-items-center bg-slate-950/55 p-4" onClick={event => event.stopPropagation()}>
        <form data-hf2-save-as ref={namingRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="book-save-new-preset"
          onSubmit={event => { event.preventDefault(); void handlePublish('save-as'); }}
          className="w-full max-w-sm space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <h4 id="book-save-new-preset" className="text-sm font-bold">Save As New Preset</h4>
          <label className="block space-y-1">New preset name
            <input maxLength={128} disabled={busy} value={naming.name} onChange={event => setNaming({ name: event.target.value, error: '' })}
              className="block min-h-9 w-full rounded-lg border border-slate-300 bg-transparent px-2 dark:border-slate-600" />
          </label>
          {naming.error && <p role="alert" className="text-rose-700 dark:text-rose-300">{naming.error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={handleClose} className="min-h-9 rounded-lg border px-3 font-semibold">Cancel</button>
            <button type="submit" disabled={busy || !naming.name.trim()} className="min-h-9 rounded-lg bg-indigo-600 px-3 font-bold text-white enabled:hover:bg-indigo-700 disabled:opacity-45">Save New</button>
          </div>
        </form>
      </div>}
    </div>
  );
}
