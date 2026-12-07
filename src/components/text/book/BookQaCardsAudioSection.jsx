import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  Search, X, FileText, MessageSquare, RotateCcw, Check, AlertTriangle,
  RefreshCcw, Headphones, Mic, ChevronDown, ChevronRight,
  ArrowUp, ArrowDown, Trash2, Plus, Save, Undo2, Layers
} from 'lucide-react';
import CommitOnReleaseRange from '../../common/CommitOnReleaseRange.jsx';
import { BrowserTtsVoiceOptgroups, EdgeVoiceOptgroups } from '../../common/GroupedVoiceSelect.jsx';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import { isBookBodyAudioCard } from '../../../domain/text/bookQaAudioDomain.js';
import {
  BOOK_BODY_CHANNELS,
  isBookCardOwnAudioDirty,
  isBookSegmentAudioDirty
} from '../../../domain/text/bookQaAudioOverrideDomain.js';
import { getBookRecordedProfileKey, readBookExactRecordedProfile } from '../../../domain/text/bookQaRecordedProfileDomain.js';
import { projectBookHeadings } from '../../../domain/text/textBookHeadingDomain.js';
import { getTextStructuredSpeakerRegistry } from '../../../domain/text/textStructuredSpeakerIdentityDomain.js';
import { canonicalJsonStringify } from '../../../domain/text/textCanonicalFingerprintDomain.js';
import { isEdgeVoiceUnavailable } from '../../../constants/voiceConstants.js';
import BookQaSaveStatus from './BookQaSaveStatus.jsx';
import BookQaBilingualColumns from './BookQaBilingualColumns.jsx';
import BookQaExactProfilePicker from './BookQaExactProfilePicker.jsx';
import {
  formatBookChannelFullLabel,
  formatBookChannelLabel,
  formatBookQaError,
  formatBookSpeed,
  formatEdgeVoiceFriendlyName,
  formatOriginLabel,
  formatRecordedProfileSummary,
  readCardProfileState,
  readSentenceProfileState
} from './bookQaAudioUiUtils.js';

const SELECT_CLASS = `w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`;

const swapItems = (list, index, delta) => {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
};

const CARD_DRAFT_FIELDS = ['browserVoice', 'edgeVoice', 'playbackRate', 'localProfile', 'playbackPriority'];

const buildScopeValues = (workspace, block, channel, speakerId, optionsFor) => {
  const state = readCardProfileState(workspace, block, { channel, speakerId, optionsFor });
  const exp = state?.explicit || {};
  const cleanPin = exp.localProfile ? readBookExactRecordedProfile(exp.localProfile) : null;
  const cleanPriority = Array.isArray(exp.playbackPriority)
    ? exp.playbackPriority.map(p => readBookExactRecordedProfile(p)).filter(Boolean)
    : [];
  return {
    browserVoice: exp.browserVoice ?? null,
    edgeVoice: exp.edgeVoice ?? null,
    playbackRate: exp.playbackRate ?? null,
    localProfile: cleanPin,
    playbackPriority: cleanPriority.length ? cleanPriority : null,
    legacyLocalVoice: exp.localVoice ?? null,
    savedPriority: exp.playbackPriority ?? null
  };
};

const buildCardDraftSnapshot = (workspace, block, speakers, revision, optionsFor) => {
  if (!workspace || !block) return null;
  const card = Object.fromEntries(
    BOOK_BODY_CHANNELS.map(ch => [ch, buildScopeValues(workspace, block, ch, null, optionsFor)])
  );
  const speakerDrafts = {};
  if (block.blockType === 'conversation') {
    for (const sp of speakers) {
      speakerDrafts[sp.id] = Object.fromEntries(
        BOOK_BODY_CHANNELS.map(ch => [ch, buildScopeValues(workspace, block, ch, sp.id, optionsFor)])
      );
    }
  }
  return {
    workspaceId: workspace.id,
    workspaceUid: workspace.uid,
    cardId: block.id,
    cardUid: block.uid,
    cardType: block.blockType,
    capturedRevision: revision,
    card,
    speakers: speakerDrafts,
    speakerUids: Object.fromEntries(speakers.map(speaker => [speaker.id, speaker.uid ?? null]))
  };
};

const sameCardOwner = (a, b) => Boolean(a && b
  && a.workspaceId === b.workspaceId && a.workspaceUid === b.workspaceUid
  && a.cardId === b.cardId && a.cardUid === b.cardUid && a.cardType === b.cardType);

const matchesCardTarget = (workspace, block, target) => Boolean(workspace && block && target
  && workspace.id === target.workspaceId && workspace.uid === target.workspaceUid
  && block.id === target.cardId && block.uid === target.cardUid);

const diffChannelValues = (baseChannel, draftChannel) => {
  const changes = {};
  for (const field of CARD_DRAFT_FIELDS) {
    const a = baseChannel?.[field] ?? null;
    const b = draftChannel?.[field] ?? null;
    if (canonicalJsonStringify(a) !== canonicalJsonStringify(b)) {
      changes[field] = b;
    }
  }
  return Object.keys(changes).length ? changes : null;
};

const collectCardDraftChanges = (baseline, draft) => {
  if (!baseline || !draft) return [];
  const changes = [];
  for (const ch of BOOK_BODY_CHANNELS) {
    const diff = diffChannelValues(baseline.card?.[ch], draft.card?.[ch]);
    if (diff) changes.push({ channel: ch, values: diff });
  }
  const speakerIds = new Set([...Object.keys(baseline.speakers || {}), ...Object.keys(draft.speakers || {})]);
  for (const speakerId of speakerIds) {
    for (const ch of BOOK_BODY_CHANNELS) {
      const diff = diffChannelValues(baseline.speakers?.[speakerId]?.[ch], draft.speakers?.[speakerId]?.[ch]);
      if (diff) changes.push({ channel: ch, speakerId, values: diff });
    }
  }
  return changes;
};

function DraftChannelEditor({
  channel,
  scopeTitle,
  draftValues,
  baselineState,
  globalRates,
  englishBrowserVoices,
  indonesianBrowserVoices,
  edgeVoices,
  disabled,
  inputDisabled,
  onPatchDraft,
  onOpenPicker
}) {
  const [speedPreview, setSpeedPreview] = useState(null);
  const isMeaning = channel === 'meaning';
  const browserPool = isMeaning ? indonesianBrowserVoices : englishBrowserVoices;
  const effectiveSpeed = draftValues?.playbackRate != null
    ? draftValues.playbackRate
    : (baselineState?.effective?.listeningSpeed?.rate ?? (isMeaning ? globalRates.meaning : globalRates.text));

  const hasExplicitSpeed = draftValues?.playbackRate != null;
  const hasExplicitPin = draftValues?.localProfile != null;
  const hasLegacyPin = !hasExplicitPin && Boolean(baselineState?.explicit?.localVoice);
  const priorityList = Array.isArray(draftValues?.playbackPriority) ? draftValues.playbackPriority : [];

  const configuredBrowser = draftValues?.browserVoice || '';
  const browserMissing = Boolean(configuredBrowser && !browserPool.some(v => v?.name === configuredBrowser));
  const configuredEdge = draftValues?.edgeVoice || '';
  const edgeUnavailable = Boolean(configuredEdge && isEdgeVoiceUnavailable(configuredEdge));

  return (
    <div
      data-book-qa-card-channel-editor={channel}
      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50 p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800 pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="rounded bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 text-[10px] font-black text-indigo-700 dark:text-indigo-200">
            {formatBookChannelLabel(channel)}
          </span>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
            {formatBookChannelFullLabel(channel)}
          </span>
        </div>
      </div>

      {/* Listening */}
      <div className="space-y-2.5">
        <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          <Headphones className="w-3 h-3" aria-hidden="true" />
          <span>Listening</span>
        </p>

        {/* Browser TTS Voice */}
        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Browser TTS Voice</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${configuredBrowser ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {configuredBrowser ? 'Custom' : 'Inherited'}
            </span>
          </div>
          <select
            aria-label={`${scopeTitle} ${formatBookChannelLabel(channel)} Browser TTS Voice`}
            disabled={inputDisabled}
            aria-disabled={disabled || undefined}
            value={configuredBrowser}
            onChange={event => onPatchDraft(channel, { browserVoice: event.target.value || null })}
            className={SELECT_CLASS}
          >
            <option value="">
              Inherit ({baselineState?.effective?.browserVoice?.voiceName || 'Browser default'})
            </option>
            <BrowserTtsVoiceOptgroups voices={browserPool} selectedVoiceName={configuredBrowser} />
          </select>
          {browserMissing && (
            <p className="text-[10px] text-amber-700 dark:text-amber-300">
              Voice “{configuredBrowser}” is not installed in this browser; fallback voice will speak.
            </p>
          )}
        </label>

        {/* Listening Speed (staged in local Card draft — zero write until Apply!) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Listening Speed</span>
            <div className="flex items-center gap-1.5">
              <span
                data-book-qa-card-speed-value={channel}
                className="font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums"
              >
                {formatBookSpeed(speedPreview ?? effectiveSpeed)}
              </span>
              {hasExplicitSpeed ? (
                <button
                  type="button"
                  disabled={disabled}
                  data-book-qa-card-speed-inherit={channel}
                  onClick={() => onPatchDraft(channel, { playbackRate: null })}
                  className={`rounded border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Custom · Inherit
                </button>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  data-book-qa-card-speed-pin-equal={channel}
                  onClick={() => onPatchDraft(channel, { playbackRate: effectiveSpeed })}
                  title="Stage current speed explicitly at this Card scope even if equal to parent"
                  className={`rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500 dark:text-slate-400 hover:border-indigo-300 hover:text-indigo-600 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Inherited ({formatOriginLabel(baselineState?.effective?.listeningSpeed?.source)})
                </button>
              )}
            </div>
          </div>
          <CommitOnReleaseRange
            min={0.5}
            max={2.0}
            step={0.1}
            value={effectiveSpeed}
            disabled={inputDisabled}
            aria-disabled={disabled || undefined}
            aria-label={`${scopeTitle} ${formatBookChannelLabel(channel)} Listening Speed`}
            data-book-qa-card-speed-range={channel}
            onPreview={setSpeedPreview}
            onCommit={nextRate => onPatchDraft(channel, { playbackRate: nextRate })}
            className="w-full accent-indigo-600 cursor-pointer h-2"
          />
        </div>

        {/* Exact Recorded Profile Pin */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Exact Recorded Profile Pin</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${hasExplicitPin || hasLegacyPin ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {hasExplicitPin ? 'Exact Pin' : hasLegacyPin ? 'Legacy Pin' : 'Inherited'}
            </span>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
            <span className="min-w-0 flex-1 text-slate-700 dark:text-slate-200 break-words">
              {hasExplicitPin
                ? formatRecordedProfileSummary(draftValues.localProfile, edgeVoices)
                : hasLegacyPin
                  ? `${formatEdgeVoiceFriendlyName(baselineState.explicit.localVoice, edgeVoices)} (legacy voice-only)`
                  : baselineState?.effective?.recorded?.pin?.profile
                    ? `Inherited: ${formatRecordedProfileSummary(baselineState.effective.recorded.pin.profile, edgeVoices)}`
                    : 'No pin (inherits parent)'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={disabled}
                data-book-qa-card-pick-pin={channel}
                onClick={event => onOpenPicker('pin', channel, event.currentTarget)}
                className={`min-h-8 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 text-[10px] font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                Choose Recorded Profile
              </button>
              {(hasExplicitPin || hasLegacyPin) && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onPatchDraft(channel, { localProfile: null })}
                  className={`min-h-8 rounded-md border border-slate-200 dark:border-slate-700 px-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Recorded Playback Priority */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Recorded Playback Priority</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${priorityList.length > 0 ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {priorityList.length > 0 ? `${priorityList.length} Custom` : 'Inherited'}
            </span>
          </div>
          {priorityList.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Inherits Workspace / Global priority
            </p>
          ) : (
            <ul className="space-y-1">
              {priorityList.map((profile, idx) => {
                const key = getBookRecordedProfileKey(profile) || `${profile.voiceId}-${idx}`;
                return (
                  <li key={key} className="flex items-center justify-between gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]">
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-800 dark:text-slate-100">
                      <span className="font-mono text-[10px] text-slate-400 mr-1">{idx + 1}.</span>
                      {formatRecordedProfileSummary(profile, edgeVoices)}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={disabled || idx === 0}
                        aria-label={`Move card priority item ${idx + 1} up`}
                        onClick={() => onPatchDraft(channel, { playbackPriority: swapItems(priorityList, idx, -1) })}
                        className={`h-7 w-7 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-indigo-600 disabled:opacity-35 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <ArrowUp className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={disabled || idx === priorityList.length - 1}
                        aria-label={`Move card priority item ${idx + 1} down`}
                        onClick={() => onPatchDraft(channel, { playbackPriority: swapItems(priorityList, idx, 1) })}
                        className={`h-7 w-7 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-indigo-600 disabled:opacity-35 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <ArrowDown className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`Remove card priority item ${idx + 1}`}
                        onClick={() => {
                          const next = priorityList.filter((_, i) => i !== idx);
                          onPatchDraft(channel, { playbackPriority: next.length ? next : null });
                        }}
                        className={`h-7 w-7 rounded border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:text-red-600 disabled:opacity-35 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={disabled}
              data-book-qa-card-add-priority={channel}
              onClick={event => onOpenPicker('priority', channel, event.currentTarget)}
              className={`min-h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/80 inline-flex items-center gap-1 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Add to Playback Priority</span>
            </button>
            {priorityList.length > 0 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onPatchDraft(channel, { playbackPriority: null })}
                className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Recording */}
      <div className="border-t border-slate-200/70 dark:border-slate-800 pt-2.5 space-y-1.5">
        <p className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          <Mic className="w-3 h-3" aria-hidden="true" />
          <span>Recording · Edge Target</span>
        </p>
        <label className="block space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Edge Generation Voice</span>
            <span className={`rounded px-1.5 py-0.25 text-[9px] font-bold ${configuredEdge ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}>
              {configuredEdge ? 'Custom' : 'Inherited'}
            </span>
          </div>
          <select
            aria-label={`${scopeTitle} ${formatBookChannelLabel(channel)} Edge Generation Voice`}
            disabled={inputDisabled}
            aria-disabled={disabled || undefined}
            value={configuredEdge}
            onChange={event => onPatchDraft(channel, { edgeVoice: event.target.value || null })}
            className={SELECT_CLASS}
          >
            <option value="">
              Inherit ({formatEdgeVoiceFriendlyName(baselineState?.effective?.generationTarget?.voiceId, edgeVoices)})
            </option>
            <EdgeVoiceOptgroups voices={edgeVoices} language={isMeaning ? 'id' : 'en'} selectedVoiceId={configuredEdge} />
          </select>
          {edgeUnavailable && (
            <p className="text-[10px] text-amber-700 dark:text-amber-300">
              Selected Edge voice may be unavailable on the current backend.
            </p>
          )}
        </label>
      </div>
    </div>
  );
}

const BookQaCardsAudioSection = React.forwardRef(function BookQaCardsAudioSection({
  connection,
  workspace,
  sessionState,
  playbackPreferences,
  optionsFor,
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  edgeVoices = [],
  onBookQaRefresh,
  bookQaRefreshing = false,
  onDirtyStateChange = null,
  initialCardTarget = null,
  packageAuthority = null,
  onEditPackageException
}, ref) {
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all'); // all | paragraph | conversation | overridden
  const [selectedCardTarget, setSelectedCardTarget] = useState(initialCardTarget);
  const [activeCardScope, setActiveCardScope] = useState('card'); // 'card' | speakerId
  const [draftState, setDraftState] = useState(null); // { baseline, draft }
  const [pendingNavAction, setPendingNavAction] = useState(null); // { label, proceed: () => void }
  const [pickerRequest, setPickerRequest] = useState(null);
  const [expandedSentenceId, setExpandedSentenceId] = useState(null);
  const [mutationPending, setMutationPending] = useState(false);
  const [mutationError, setMutationError] = useState(null);
  const [mutationNotice, setMutationNotice] = useState('');
  const cardHeadingRef = useRef(null);

  const sessionRevision = sessionState?.revision ?? null;
  const sessionPending = Boolean(sessionState?.pending);
  const inputsUnavailable = Boolean(packageAuthority) || bookQaRefreshing || Boolean(sessionState?.disposed);
  const controlsDisabled = inputsUnavailable || mutationPending || sessionPending;

  const speakers = useMemo(() => (workspace ? getTextStructuredSpeakerRegistry(workspace) : []), [workspace]);
  const speakerById = useMemo(() => new Map(speakers.map(sp => [sp.id, sp])), [speakers]);
  const projectedHeadings = useMemo(() => (workspace ? projectBookHeadings(workspace).cards : {}), [workspace]);

  const authoredCards = useMemo(() => {
    const blocks = Array.isArray(workspace?.blocks) ? workspace.blocks.filter(isBookBodyAudioCard) : [];
    return blocks.map((block, index) => {
      const heading = projectedHeadings[block.id];
      const displayTitle = heading?.en || block.title || heading?.fallback || `Card ${index + 1}`;
      const cardGenericDirty = isBookCardOwnAudioDirty(block, { document: workspace });
      const dirtySpeakerIds = block.blockType === 'conversation'
        ? speakers.filter(sp => isBookCardOwnAudioDirty(block, { document: workspace, speakerId: sp.id })).map(sp => sp.id)
        : [];
      const cardOwnDirty = cardGenericDirty || dirtySpeakerIds.length > 0;
      const dirtySentenceCount = (block.segments || []).filter(seg => isBookSegmentAudioDirty(seg)).length;
      const enEff = readCardProfileState(workspace, block, { channel: 'text', optionsFor });
      const idEff = readCardProfileState(workspace, block, { channel: 'meaning', optionsFor });
      return {
        block,
        index,
        displayTitle,
        headingId: heading?.id || '',
        cardGenericDirty,
        dirtySpeakerIds,
        cardOwnDirty,
        dirtySentenceCount,
        enEff,
        idEff
      };
    });
  }, [workspace, projectedHeadings, speakers, optionsFor]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return authoredCards.filter(item => {
      if (kindFilter === 'paragraph' && item.block.blockType !== 'paragraph') return false;
      if (kindFilter === 'conversation' && item.block.blockType !== 'conversation') return false;
      if (kindFilter === 'overridden' && !item.cardOwnDirty && item.dirtySentenceCount === 0) return false;
      if (!q) return true;
      if (item.displayTitle.toLowerCase().includes(q) || item.headingId.toLowerCase().includes(q)) return true;
      return (item.block.segments || []).some(seg => (
        String(seg.text || '').toLowerCase().includes(q) || String(seg.meaning || '').toLowerCase().includes(q)
      ));
    });
  }, [authoredCards, searchQuery, kindFilter]);

  const pendingChanges = useMemo(
    () => collectCardDraftChanges(draftState?.baseline, draftState?.draft),
    [draftState]
  );
  const isDirty = pendingChanges.length > 0;

  const selectedEntry = useMemo(
    () => authoredCards.find(item => matchesCardTarget(workspace, item.block, isDirty ? draftState.draft : selectedCardTarget))
      || (isDirty ? null : authoredCards[0]) || null,
    [authoredCards, workspace, isDirty, draftState, selectedCardTarget]
  );
  const selectedBlock = selectedEntry?.block || null;
  const effectiveSelectedCardId = selectedBlock?.id ?? null;

  // Compute live authoritative baseline for the selected Card
  const liveBaseline = useMemo(
    () => (workspace && selectedBlock ? buildCardDraftSnapshot(workspace, selectedBlock, speakers, sessionRevision, optionsFor) : null),
    [workspace, selectedBlock, speakers, sessionRevision, optionsFor]
  );

  const currentBaseline = isDirty ? draftState.baseline : liveBaseline;
  const currentDraft = isDirty ? draftState.draft : liveBaseline;
  const hasValidDraftOwners = sameCardOwner(currentBaseline, liveBaseline) && pendingChanges.every(({ speakerId }) => (
    !speakerId || (Object.hasOwn(liveBaseline.speakers, speakerId)
      && currentBaseline.speakerUids[speakerId] === liveBaseline.speakerUids[speakerId])
  ));
  const draftIsStale = isDirty && (!hasValidDraftOwners || currentDraft.capturedRevision !== sessionRevision);

  useEffect(() => {
    onDirtyStateChange?.(isDirty);
  }, [isDirty, onDirtyStateChange]);

  const effectiveCardScope = useMemo(() => {
    if (!selectedBlock || selectedBlock.blockType !== 'conversation') return 'card';
    if (activeCardScope !== 'card' && speakers.some(sp => sp.id === activeCardScope)) return activeCardScope;
    return 'card';
  }, [selectedBlock, activeCardScope, speakers]);

  const activeSpeaker = effectiveCardScope === 'card' ? null : (speakerById.get(effectiveCardScope) || null);

  const patchCardDraft = (channel, patch) => {
    if (controlsDisabled || connection?.session?.getState().pending || !currentBaseline || !currentDraft || !hasValidDraftOwners) return null;
    setSelectedCardTarget(currentBaseline);
    setMutationError(null);
    setMutationNotice('');
    setDraftState(() => {
      const base = currentBaseline;
      const next = structuredClone(currentDraft);
      if (effectiveCardScope === 'card') {
        next.card[channel] = { ...next.card[channel], ...patch };
      } else {
        next.speakers[effectiveCardScope] ||= { text: {}, meaning: {} };
        next.speakers[effectiveCardScope][channel] = { ...next.speakers[effectiveCardScope][channel], ...patch };
      }
      return { baseline: base, draft: next };
    });
  };

  const handleDiscardDraft = useCallback(() => {
    setDraftState(null);
    setPickerRequest(null);
    setMutationError(null);
    setMutationNotice('Discarded unsaved Card audio draft.');
  }, []);

  const handleApplyDraft = useCallback(async (applyButton = null) => {
    if (!connection?.session || !currentDraft || !pendingChanges.length || controlsDisabled || !hasValidDraftOwners) return false;
    setMutationPending(true);
    setMutationError(null);
    setMutationNotice('');
    try {
      const response = await connection.session.dispatch({
        type: 'block.update',
        payload: {
          id: currentDraft.cardId,
          cardAudioProfile: {
            workspaceUid: currentDraft.workspaceUid,
            cardUid: currentDraft.cardUid,
            changes: pendingChanges
          }
        }
      }, { expectedRevision: currentDraft.capturedRevision });
      if (!response?.ok) {
        setMutationError(formatBookQaError(response?.error || { message: 'Card Apply was rejected.' }));
        return false;
      }
      if (applyButton && document.activeElement === applyButton) {
        cardHeadingRef.current?.focus({ preventScroll: true });
      }
      setDraftState(null);
      setPickerRequest(null);
      setMutationNotice(`Applied ${pendingChanges.length} Card audio change${pendingChanges.length === 1 ? '' : 's'} in one atomic transaction.`);
      return true;
    } catch (error) {
      setMutationError(formatBookQaError(error));
      return false;
    } finally {
      setMutationPending(false);
    }
  }, [connection, currentDraft, pendingChanges, controlsDisabled, hasValidDraftOwners]);

  const handleRebaseDraftAfterRefresh = () => {
    setMutationNotice('');
    if (!hasValidDraftOwners) {
      setMutationError({ code: 'INVALID_AUDIO_TARGET', message: 'The original Workspace, Card, or Card-Speaker is unavailable. Your draft is still preserved.' });
      return;
    }
    const nextDraft = structuredClone(liveBaseline);
    const conflicts = [];
    for (const { channel, speakerId, values } of pendingChanges) {
      const original = speakerId ? currentBaseline.speakers[speakerId][channel] : currentBaseline.card[channel];
      const latest = speakerId ? nextDraft.speakers[speakerId][channel] : nextDraft.card[channel];
      const externalChanges = diffChannelValues(original, latest);
      for (const [field, value] of Object.entries(values)) {
        // Clearing these fields also clears their native legacy counterparts.
        const clearsChangedPin = field === 'localProfile' && value === null && latest.legacyLocalVoice !== null
          && latest.legacyLocalVoice !== original.legacyLocalVoice;
        const clearsChangedPriority = field === 'playbackPriority' && value === null && latest.savedPriority !== null
          && canonicalJsonStringify(latest.savedPriority) !== canonicalJsonStringify(original.savedPriority);
        const changedDifferently = externalChanges && Object.hasOwn(externalChanges, field)
          && canonicalJsonStringify(latest[field]) !== canonicalJsonStringify(value);
        if (changedDifferently || clearsChangedPin || clearsChangedPriority) {
          conflicts.push(`${speakerById.get(speakerId)?.label || 'Card'} ${formatBookChannelLabel(channel)} ${field}`);
        } else {
          latest[field] = value;
        }
      }
    }
    if (conflicts.length) {
      setMutationError({ code: 'CARD_DRAFT_CONFLICT', message: `Changes overlap on ${conflicts.join(', ')}. Review or discard your draft before applying.` });
      return;
    }
    const hasChanges = collectCardDraftChanges(liveBaseline, nextDraft).length > 0;
    setDraftState(hasChanges ? { baseline: liveBaseline, draft: nextDraft } : null);
    setMutationError(null);
    setMutationNotice(hasChanges
      ? 'Rebased your unsaved Card draft onto the refreshed revision. Review and click Apply to save.'
      : 'The refreshed Card already contains your changes.');
  };

  const requestGuardedTransition = useCallback((label, proceed) => {
    if (!isDirty) {
      proceed();
      return true;
    }
    if (!mutationPending) setPendingNavAction({ label, proceed });
    return false;
  }, [isDirty, mutationPending]);

  const selectCard = useCallback(target => {
    if (!authoredCards.some(({ block }) => matchesCardTarget(workspace, block, target))
      || target.cardId === effectiveSelectedCardId) return;
    requestGuardedTransition('switching to another Card', () => {
      setDraftState(null);
      setPickerRequest(null);
      setActiveCardScope('card');
      setExpandedSentenceId(null);
      setMutationError(null);
      setMutationNotice('');
      setSelectedCardTarget(target);
    });
  }, [authoredCards, workspace, effectiveSelectedCardId, requestGuardedTransition]);

  useImperativeHandle(ref, () => ({
    isDirty: () => isDirty,
    requestTransition: requestGuardedTransition,
    selectCard,
    discardDraft: handleDiscardDraft
  }), [isDirty, requestGuardedTransition, selectCard, handleDiscardDraft]);

  const handleCardScopeReset = async (speakerId = null, channel = null) => {
    if (!connection?.session || !workspace || !selectedBlock || controlsDisabled) return;
    const channels = channel
      ? [channel]
      : BOOK_BODY_CHANNELS.filter(ch => isBookCardOwnAudioDirty(selectedBlock, {
        document: workspace,
        channel: ch,
        ...(speakerId ? { speakerId } : {})
      }));
    if (!channels.length) return;
    const expectedRevision = connection.session.getState().revision;
    setMutationPending(true);
    setMutationError(null);
    setMutationNotice('');
    try {
      const response = await connection.session.dispatch({
        type: 'block.update',
        payload: {
          id: selectedBlock.id,
          cardAudioProfile: {
            workspaceUid: workspace.uid,
            cardUid: selectedBlock.uid,
            changes: channels.map(ch => ({ channel: ch, ...(speakerId ? { speakerId } : {}), reset: true }))
          }
        }
      }, { expectedRevision });
      if (!response?.ok) {
        setMutationError(formatBookQaError(response?.error || { message: 'Card Reset was rejected.' }));
        return;
      }
      setPickerRequest(null);
      setMutationNotice(speakerId
        ? `Reset ${speakerById.get(speakerId)?.label || 'Speaker'} Card override (child Sentences untouched).`
        : 'Reset Card-level overrides (Card-Speakers and child Sentences untouched).');
    } catch (error) {
      setMutationError(formatBookQaError(error));
    } finally {
      setMutationPending(false);
    }
  };

  // Independent Sentence transaction (`segment.update` with `segmentAudioProfile`)
  const handleSentenceUpdate = async (unit, segment, change) => {
    if (!connection?.session || !workspace || !selectedBlock || !unit || !segment || controlsDisabled) return;
    const expectedRevision = connection.session.getState().revision;
    setMutationPending(true);
    setMutationError(null);
    setMutationNotice('');
    try {
      const response = await connection.session.dispatch({
        type: 'segment.update',
        payload: {
          id: segment.id,
          segmentAudioProfile: {
            workspaceUid: workspace.uid,
            cardUid: selectedBlock.uid,
            unitUid: unit.uid,
            segmentUid: segment.uid,
            changes: [change]
          }
        }
      }, { expectedRevision });
      if (!response?.ok) {
        setMutationError(formatBookQaError(response?.error || { message: 'Sentence update was rejected.' }));
        return;
      }
      // Keep an active dirty Card draft safely rebased only when it had zero conflicts;
      // otherwise let stale-revision detection alert the learner.
      setMutationNotice(change.reset
        ? `Reset Sentence ${formatBookChannelLabel(change.channel)} override independently (Card untouched).`
        : `Saved Sentence ${formatBookChannelLabel(change.channel)} voice override independently.`);
    } catch (error) {
      setMutationError(formatBookQaError(error));
    } finally {
      setMutationPending(false);
    }
  };

  const handleSentenceResetBoth = async (unit, segment) => {
    if (!connection?.session || !workspace || !selectedBlock || !unit || !segment || controlsDisabled) return;
    const channels = BOOK_BODY_CHANNELS.filter(ch => isBookSegmentAudioDirty(segment, { channel: ch }));
    if (!channels.length) return;
    const expectedRevision = connection.session.getState().revision;
    setMutationPending(true);
    setMutationError(null);
    setMutationNotice('');
    try {
      const response = await connection.session.dispatch({
        type: 'segment.update',
        payload: {
          id: segment.id,
          segmentAudioProfile: {
            workspaceUid: workspace.uid,
            cardUid: selectedBlock.uid,
            unitUid: unit.uid,
            segmentUid: segment.uid,
            changes: channels.map(ch => ({ channel: ch, reset: true }))
          }
        }
      }, { expectedRevision });
      if (!response?.ok) {
        setMutationError(formatBookQaError(response?.error || { message: 'Sentence reset was rejected.' }));
        return;
      }
      setMutationNotice('Reset Sentence overrides independently (Card settings untouched).');
    } catch (error) {
      setMutationError(formatBookQaError(error));
    } finally {
      setMutationPending(false);
    }
  };

  const handlePickerSelect = profile => {
    if (!pickerRequest || !profile) return;
    const { mode, channel } = pickerRequest;
    const currentScopeValues = effectiveCardScope === 'card'
      ? currentDraft?.card?.[channel]
      : currentDraft?.speakers?.[effectiveCardScope]?.[channel];
    if (mode === 'pin') {
      patchCardDraft(channel, { localProfile: profile });
    } else {
      const existing = Array.isArray(currentScopeValues?.playbackPriority) ? currentScopeValues.playbackPriority : [];
      const key = getBookRecordedProfileKey(profile);
      if (!existing.some(item => getBookRecordedProfileKey(item) === key)) {
        patchCardDraft(channel, { playbackPriority: [...existing, profile] });
      }
    }
    setPickerRequest(null);
  };

  const activeScopeBaselineStates = useMemo(() => {
    if (!workspace || !selectedBlock) return { text: null, meaning: null };
    return {
      text: readCardProfileState(workspace, selectedBlock, { channel: 'text', speakerId: activeSpeaker?.id || null, optionsFor }),
      meaning: readCardProfileState(workspace, selectedBlock, { channel: 'meaning', speakerId: activeSpeaker?.id || null, optionsFor })
    };
  }, [workspace, selectedBlock, activeSpeaker, optionsFor]);

  const activeScopeDraftValues = useMemo(() => {
    if (!currentDraft) return { text: null, meaning: null };
    if (effectiveCardScope === 'card') return currentDraft.card;
    return currentDraft.speakers?.[effectiveCardScope] || { text: null, meaning: null };
  }, [currentDraft, effectiveCardScope]);

  const activePickerProps = useMemo(() => {
    if (!pickerRequest || !workspace || !selectedBlock) return null;
    const { mode, channel } = pickerRequest;
    const scopeVals = activeScopeDraftValues?.[channel];
    return {
      mode,
      channel,
      scopeLabel: activeSpeaker
        ? `${selectedEntry?.displayTitle || 'Card'} · ${activeSpeaker.label}`
        : `${selectedEntry?.displayTitle || 'Card'} (Card)`,
      catalogScope: {
        workspaceId: workspace.id,
        workspaceUid: workspace.uid,
        cardId: selectedBlock.id,
        cardUid: selectedBlock.uid,
        ...(activeSpeaker ? { kind: 'conversation', speakerId: activeSpeaker.id } : {}),
        channels: [channel]
      },
      currentGenerationTarget: activeScopeBaselineStates[channel]?.effective?.generationTarget || null,
      currentPin: scopeVals?.localProfile || null,
      currentPriority: Array.isArray(scopeVals?.playbackPriority) ? scopeVals.playbackPriority : []
    };
  }, [pickerRequest, workspace, selectedBlock, activeScopeDraftValues, activeSpeaker, selectedEntry, activeScopeBaselineStates]);

  const globalRates = {
    text: playbackPreferences?.browserTextRate ?? 1,
    meaning: playbackPreferences?.browserMeaningRate ?? 1
  };

  if (!workspace && !isDirty) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Select or create a Workspace to manage Card and Sentence audio overrides.
      </div>
    );
  }

  return (
    <div data-book-qa-cards-manager="true" className="space-y-4">
      {/* Dirty Draft Navigation Guard Dialog Banner */}
      {pendingNavAction && (
        <div
          role="alertdialog"
          aria-label="Unsaved Card audio changes"
          data-book-qa-card-dirty-guard="true"
          className="rounded-2xl border-2 border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 p-3.5 shadow-md space-y-2.5"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 text-xs text-amber-950 dark:text-amber-100">
              <p className="font-black">Unsaved Card Audio Changes</p>
              <p className="mt-0.5">
                You have {pendingChanges.length} unapplied change{pendingChanges.length === 1 ? '' : 's'} on{' '}
                <strong>{selectedEntry?.displayTitle || 'the original Card'}</strong>. Choose how to proceed before {pendingNavAction.label}.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={controlsDisabled || draftIsStale}
              data-book-qa-guard-apply="true"
              onClick={async () => {
                const action = pendingNavAction;
                const ok = !isDirty || await handleApplyDraft();
                if (ok) {
                  setPendingNavAction(null);
                  action.proceed();
                }
              }}
              className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-bold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Apply &amp; Continue
            </button>
            <button
              type="button"
              disabled={mutationPending}
              data-book-qa-guard-discard="true"
              onClick={() => {
                const action = pendingNavAction;
                setPendingNavAction(null);
                handleDiscardDraft();
                action.proceed();
              }}
              className={`min-h-9 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-amber-900 dark:text-amber-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Discard &amp; Continue
            </button>
            <button
              type="button"
              disabled={mutationPending}
              data-book-qa-guard-stay="true"
              onClick={() => setPendingNavAction(null)}
              className={`min-h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Stay
            </button>
          </div>
        </div>
      )}

      {/* Stale Draft Revision Warning */}
      {draftIsStale && !mutationPending && (
        <div
          role="alert"
          data-book-qa-card-draft-stale="true"
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2"
        >
          <div>
            <p className="font-bold">Library revision changed while editing</p>
            <p>Your draft is preserved safely. Rebase it onto the current revision or discard before applying.</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRebaseDraftAfterRefresh}
              className={`min-h-8 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-2.5 text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Rebase Draft
            </button>
            <button
              type="button"
              onClick={handleDiscardDraft}
              className={`min-h-8 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-semibold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Error & Notice Banners */}
      {mutationError && (
        <div
          role="alert"
          data-book-qa-cards-error={mutationError.code || 'ERROR'}
          className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-xs text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-bold">{mutationError.code || 'Update failed'}</p>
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
              className={`min-h-9 rounded-lg bg-red-700 hover:bg-red-800 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh Library</span>
            </button>
          )}
        </div>
      )}

      <BookQaSaveStatus
        pending={mutationPending}
        notice={mutationError ? '' : mutationNotice}
        onDismiss={() => setMutationNotice('')}
        data-book-qa-cards-status={mutationNotice && !mutationError ? 'true' : undefined}
      />

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-4 items-start">
        {/* LEFT MASTER: Authored Cards List + Search & Filters */}
        <aside
          aria-label="Authored Workspace Cards"
          data-book-qa-cards-list="true"
          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Cards ({authoredCards.length})
            </h3>
            {isDirty && (
              <span className="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                Draft dirty
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
              placeholder="Search Cards…"
              aria-label="Search authored Cards"
              data-book-qa-cards-search="true"
              className={`w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 pl-8 pr-7 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 ${SHARED_CONTROL_TOKENS.focusRing}`}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear Card search"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter Cards">
            {[
              ['all', 'All'],
              ['paragraph', 'Paragraph'],
              ['conversation', 'Conversation'],
              ['overridden', 'Overridden']
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={kindFilter === value}
                data-book-qa-cards-filter={value}
                onClick={() => setKindFilter(value)}
                className={`min-h-7 rounded-md px-2 text-[10px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  kindFilter === value
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[420px] overflow-y-auto overscroll-contain custom-scrollbar space-y-1.5 pr-0.5">
            {filteredCards.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                No matching Cards.
              </p>
            ) : (
              filteredCards.map(item => {
                const selected = item.block.id === effectiveSelectedCardId;
                const Icon = item.block.blockType === 'conversation' ? MessageSquare : FileText;
                return (
                  <button
                    key={item.block.id}
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    data-book-qa-card-row={item.block.id}
                    onClick={() => selectCard({
                      workspaceId: workspace.id, workspaceUid: workspace.uid, cardId: item.block.id, cardUid: item.block.uid
                    })}
                    className={`w-full rounded-xl border p-2.5 text-left transition-colors space-y-1 ${SHARED_CONTROL_TOKENS.focusRing} ${
                      selected
                        ? 'border-indigo-500 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-100 shadow-xs'
                        : 'border-slate-200/80 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 hover:border-indigo-300 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Icon className="w-3.5 h-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
                        <span className="truncate text-xs font-bold">
                          {item.index + 1}. {item.displayTitle}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-slate-200/80 dark:bg-slate-700 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600 dark:text-slate-300">
                        {item.block.blockType === 'conversation' ? 'Conv' : 'Para'}
                      </span>
                    </div>

                    {!packageAuthority && <><p className="text-[10px] text-slate-500 dark:text-slate-400 truncate pl-5">
                      EN: {formatEdgeVoiceFriendlyName(item.enEff?.effective?.generationTarget?.voiceId, edgeVoices)} · {formatBookSpeed(item.enEff?.effective?.listeningSpeed?.rate)}
                    </p>

                    <div className="flex flex-wrap items-center gap-1 pl-5">
                      <span
                        data-book-qa-card-own-badge={item.block.id}
                        className={`rounded-full px-1.5 py-0.25 text-[9px] font-bold ${
                          item.cardOwnDirty
                            ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.cardOwnDirty ? 'Card override' : 'Inherited'}
                      </span>
                      {item.dirtySentenceCount > 0 && (
                        <span
                          data-book-qa-card-sentence-badge={item.block.id}
                          className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-1.5 py-0.25 text-[9px] font-bold text-emerald-800 dark:text-emerald-300"
                        >
                          {item.dirtySentenceCount} Sentence override{item.dirtySentenceCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </div></>}
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT DETAIL: Selected Card Atomic Editor + Independent Sentences */}
        {!selectedBlock || !currentDraft ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No authored Paragraph or Conversation Cards in this Workspace yet.
          </div>
        ) : packageAuthority ? (
          <section data-book-qa-card-detail={selectedBlock.id} className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800/70 p-4 space-y-3">
            <h3 className="text-xs font-black">{selectedEntry.displayTitle}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">Use the {packageAuthority.name} recipe draft to edit recording exceptions for this Card. Legacy Card audio controls are inactive while a package is selected.</p>
            <button type="button" data-book-qa-edit-package-card="true" onClick={() => onEditPackageException?.({ cardId: selectedBlock.id, cardUid: selectedBlock.uid })}
              className="min-h-8 rounded-lg border border-indigo-300 dark:border-indigo-700 px-2.5 text-xs font-bold text-indigo-700 dark:text-indigo-200">
              Edit Package Card Exception
            </button>
            <details>
              <summary className="text-xs font-semibold cursor-pointer">Sentence exceptions</summary>
              <ul className="mt-2 space-y-1">
                {selectedBlock.units.flatMap(unit => unit.segments.map(segment => (
                  <li key={segment.uid}>
                    <button type="button" data-book-qa-edit-package-sentence={segment.id}
                      onClick={() => onEditPackageException?.({ cardId: selectedBlock.id, cardUid: selectedBlock.uid,
                        unitId: unit.id, unitUid: unit.uid, segmentId: segment.id, segmentUid: segment.uid })}
                      className="text-left text-xs underline text-indigo-700 dark:text-indigo-200">
                      {segment.text || segment.meaning}
                    </button>
                  </li>
                )))}
              </ul>
            </details>
          </section>
        ) : (
          <div data-book-qa-card-detail={selectedBlock.id} className="space-y-4 min-w-0">
            {/* Exact Recorded Profile Picker (Mounted On Demand with PA-RF01 & PA-RF02 fixes) */}
            {pickerRequest && activePickerProps && (
              <BookQaExactProfilePicker
                open
                {...activePickerProps}
                connection={connection}
                workspace={workspace}
                optionsFor={optionsFor}
                edgeVoices={edgeVoices}
                onSelectProfile={handlePickerSelect}
                onClearPin={() => patchCardDraft(pickerRequest.channel, { localProfile: null })}
                onRefreshLibrary={onBookQaRefresh}
                opener={pickerRequest.opener}
                onClose={() => setPickerRequest(null)}
              />
            )}

            {/* Card-Level Atomic Apply / Discard Panel */}
            <section
              aria-label={`Card Audio Editor for ${selectedEntry.displayTitle}`}
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 shadow-xs overflow-hidden"
            >
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/50 px-4 py-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 ref={cardHeadingRef} tabIndex={-1} className="text-sm font-black text-slate-900 dark:text-white truncate">
                      {selectedEntry.index + 1}. {selectedEntry.displayTitle}
                    </h3>
                    <span className="rounded bg-indigo-100 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-200">
                      {selectedBlock.blockType}
                    </span>
                    {isDirty && (
                      <span className="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                        {pendingChanges.length} unsaved change{pendingChanges.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Edit Card settings below and click <strong>Apply Card Changes</strong> to commit atomically in one transaction.
                  </p>
                </div>

                {/* Atomic Apply / Discard + Scoped Reset */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={controlsDisabled || !isDirty}
                    data-book-qa-card-discard="true"
                    onClick={handleDiscardDraft}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Discard</span>
                  </button>
                  <button
                    type="button"
                    disabled={inputsUnavailable || (!mutationPending && (sessionPending || !isDirty || draftIsStale))}
                    aria-disabled={mutationPending || undefined}
                    data-book-qa-card-apply="true"
                    onClick={event => { void handleApplyDraft(event.currentTarget); }}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Apply Card Changes</span>
                  </button>
                </div>
              </header>

              {/* Conversation Card-Speaker Scope Selector */}
              {selectedBlock.blockType === 'conversation' && (
                <div className="border-b border-slate-100 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-900/30 px-4 py-2.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Conversation Card scope">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={effectiveCardScope === 'card'}
                      data-book-qa-card-scope-tab="card"
                      onClick={() => {
                        setPickerRequest(null);
                        setActiveCardScope('card');
                      }}
                      className={`min-h-8 rounded-lg border px-2.5 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                        effectiveCardScope === 'card'
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      Card Generic {selectedEntry.cardGenericDirty ? '· Custom' : ''}
                    </button>
                    {speakers.map(sp => {
                      const active = effectiveCardScope === sp.id;
                      const spSavedDirty = selectedEntry.dirtySpeakerIds.includes(sp.id);
                      const spDraftDirty = BOOK_BODY_CHANNELS.some(ch => Boolean(diffChannelValues(currentBaseline?.speakers?.[sp.id]?.[ch], currentDraft?.speakers?.[sp.id]?.[ch])));
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          data-book-qa-card-scope-tab={sp.id}
                          onClick={() => {
                            setPickerRequest(null);
                            setActiveCardScope(sp.id);
                          }}
                          className={`min-h-8 rounded-lg border px-2.5 text-xs font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {sp.label}
                          {spDraftDirty ? ' *' : spSavedDirty ? ' · Custom' : ''}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {activeSpeaker
                      ? `Editing Card-Speaker override for ${activeSpeaker.label} in this Conversation Card only. Included in the same atomic Card Apply.`
                      : 'Conversation native precedence: Card-Speaker overrides lead Workspace Speaker voices; Card Generic speed applies across this Card unless overridden per Speaker.'}
                  </p>
                </div>
              )}

              {/* EN / ID Channel Editors */}
              <div className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {activeSpeaker ? `Card-Speaker Scope: ${activeSpeaker.label}` : 'Card Scope (EN & ID)'}
                  </span>
                  <button
                    type="button"
                    disabled={controlsDisabled || !(activeSpeaker ? selectedEntry.dirtySpeakerIds.includes(activeSpeaker.id) : selectedEntry.cardGenericDirty)}
                    data-book-qa-card-reset-scope={activeSpeaker ? activeSpeaker.id : 'card'}
                    onClick={() => { void handleCardScopeReset(activeSpeaker?.id || null, null); }}
                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>{activeSpeaker ? `Reset ${activeSpeaker.label} on Card` : 'Reset Card Overrides'}</span>
                  </button>
                </div>

                <BookQaBilingualColumns ariaLabel="Card Audio channels" minSideBySideWidth={620}>
                  {BOOK_BODY_CHANNELS.map(channel => (
                    <DraftChannelEditor
                      key={`${selectedBlock.id}-${effectiveCardScope}-${channel}`}
                      channel={channel}
                      scopeTitle={activeSpeaker ? `${selectedEntry.displayTitle} ${activeSpeaker.label}` : selectedEntry.displayTitle}
                      draftValues={activeScopeDraftValues?.[channel]}
                      baselineState={activeScopeBaselineStates[channel]}
                      globalRates={globalRates}
                      englishBrowserVoices={englishBrowserVoices}
                      indonesianBrowserVoices={indonesianBrowserVoices}
                      edgeVoices={edgeVoices}
                      disabled={controlsDisabled}
                      inputDisabled={inputsUnavailable}
                      onPatchDraft={patchCardDraft}
                      onOpenPicker={(mode, ch, opener) => setPickerRequest({ opener, mode, channel: ch })}
                    />
                  ))}
                </BookQaBilingualColumns>
              </div>
            </section>

            {/* Independent Sentence Override Editors (Split Browser Voice & Edge Voice ONLY) */}
            <section
              data-book-qa-card-sentences="true"
              aria-label="Sentence Audio Overrides"
              className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 shadow-xs overflow-hidden"
            >
              <header className="border-b border-slate-100 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/40 px-4 py-3 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <h4 className="text-sm font-black text-slate-900 dark:text-white">
                    Sentences in This Card (Independent Split Overrides)
                  </h4>
                  <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {(selectedBlock.segments || []).length} Sentences
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Each Sentence commits independently via its own transaction (Browser TTS voice and Edge recording voice only; Sentence speed, pin, and priority are not supported). Card Apply and Card Reset never alter Sentence overrides.
                </p>
              </header>

              <div className="p-3 space-y-2">
                {(selectedBlock.units || []).length === 0 ? (
                  <p className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                    No Sentences authored in this Card.
                  </p>
                ) : (
                  (selectedBlock.units || []).map((unit, unitIndex) => {
                    const unitSegments = (selectedBlock.segments || []).filter(seg => seg.unitId === unit.id);
                    const turnSpeaker = unit.speakerId ? speakerById.get(unit.speakerId) : null;
                    return (
                      <div key={unit.id} className="space-y-1.5">
                        <div className="flex items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          <span>{selectedBlock.blockType === 'conversation' ? `Turn ${unitIndex + 1}` : `Section ${unitIndex + 1}`}</span>
                          {turnSpeaker && (
                            <span className="rounded bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 text-indigo-700 dark:text-indigo-300 normal-case">
                              {turnSpeaker.label}
                            </span>
                          )}
                        </div>
                        {unitSegments.map((segment, segIdx) => {
                          const segDirty = isBookSegmentAudioDirty(segment);
                          const expanded = expandedSentenceId === segment.id;
                          const enState = readSentenceProfileState(workspace, selectedBlock, segment, { channel: 'text', optionsFor });
                          const idState = readSentenceProfileState(workspace, selectedBlock, segment, { channel: 'meaning', optionsFor });
                          return (
                            <div
                              key={segment.id}
                              data-book-qa-sentence-row={segment.id}
                              className={`rounded-xl border transition-colors ${
                                expanded
                                  ? 'border-emerald-400 dark:border-emerald-600 bg-white dark:bg-slate-900/70'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/35'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                                <button
                                  type="button"
                                  aria-expanded={expanded}
                                  data-book-qa-sentence-toggle={segment.id}
                                  onClick={() => setExpandedSentenceId(prev => (prev === segment.id ? null : segment.id))}
                                  className={`flex-1 min-w-0 text-left flex items-start gap-2 rounded-lg ${SHARED_CONTROL_TOKENS.focusRing}`}
                                >
                                  <span className="mt-0.5 text-slate-400 shrink-0">
                                    {expanded ? <ChevronDown className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />}
                                  </span>
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                      {segIdx + 1}. {segment.text || '(Blank EN)'}
                                    </p>
                                    {segment.meaning && (
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                        {segment.meaning}
                                      </p>
                                    )}
                                  </div>
                                </button>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                    segDirty
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                                  }`}>
                                    {segDirty ? 'Custom' : 'Inherited'}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={controlsDisabled || !segDirty}
                                    data-book-qa-sentence-reset={segment.id}
                                    onClick={() => { void handleSentenceResetBoth(unit, segment); }}
                                    className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:border-emerald-400 inline-flex items-center gap-1 disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                                  >
                                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                    <span>Reset</span>
                                  </button>
                                </div>
                              </div>

                              {expanded && (
                                <BookQaBilingualColumns
                                  data-book-qa-sentence-editor={segment.id}
                                  ariaLabel="Sentence override channels"
                                  minSideBySideWidth={620}
                                  className="border-t border-slate-200/80 dark:border-slate-700 p-3"
                                >
                                  {[
                                    { ch: 'text', st: enState, pool: englishBrowserVoices, hasContent: Boolean(String(segment.text || '').trim()) },
                                    { ch: 'meaning', st: idState, pool: indonesianBrowserVoices, hasContent: Boolean(String(segment.meaning || '').trim()) }
                                  ].map(({ ch, st, pool, hasContent }) => {
                                    const expBrowser = st?.explicit?.browserVoice || '';
                                    const expEdge = st?.explicit?.edgeVoice || '';
                                    return (
                                      <div key={ch} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-2.5 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                                            {formatBookChannelFullLabel(ch)}
                                            {!hasContent && <span className="ml-1.5 text-[10px] font-normal text-slate-400">(blank channel)</span>}
                                          </span>
                                          <button
                                            type="button"
                                            disabled={controlsDisabled || !st?.dirty}
                                            onClick={() => { void handleSentenceUpdate(unit, segment, { channel: ch, reset: true }); }}
                                            className={`rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
                                          >
                                            Reset {formatBookChannelLabel(ch)}
                                          </button>
                                        </div>

                                        <label className="block space-y-1">
                                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                            Browser TTS Voice
                                          </span>
                                          <select
                                            aria-label={`Sentence ${segIdx + 1} ${formatBookChannelLabel(ch)} Browser TTS Voice`}
                                            disabled={controlsDisabled}
                                            value={expBrowser}
                                            onChange={event => {
                                              void handleSentenceUpdate(unit, segment, {
                                                channel: ch,
                                                values: { browserVoice: event.target.value || null }
                                              });
                                            }}
                                            className={SELECT_CLASS}
                                          >
                                            <option value="">
                                              Inherit ({st?.effective?.browserVoice?.voiceName || 'Browser default'})
                                            </option>
                                            <BrowserTtsVoiceOptgroups voices={pool} selectedVoiceName={expBrowser} />
                                          </select>
                                        </label>

                                        <label className="block space-y-1">
                                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                            Edge Recording Voice
                                          </span>
                                          <select
                                            aria-label={`Sentence ${segIdx + 1} ${formatBookChannelLabel(ch)} Edge Recording Voice`}
                                            disabled={controlsDisabled}
                                            value={expEdge}
                                            onChange={event => {
                                              void handleSentenceUpdate(unit, segment, {
                                                channel: ch,
                                                values: { edgeVoice: event.target.value || null }
                                              });
                                            }}
                                            className={SELECT_CLASS}
                                          >
                                            <option value="">
                                              Inherit ({formatEdgeVoiceFriendlyName(st?.effective?.generationTarget?.voiceId, edgeVoices)})
                                            </option>
                                            <EdgeVoiceOptgroups voices={edgeVoices} language={ch === 'meaning' ? 'id' : 'en'} selectedVoiceId={expEdge} />
                                          </select>
                                        </label>
                                      </div>
                                    );
                                  })}
                                </BookQaBilingualColumns>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
});

export default BookQaCardsAudioSection;
