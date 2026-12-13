import { storageMonitor } from '../../../../services/persistence/storageMonitor.js';
import { useWorkOwner } from '../../../../hooks/useWorkOwner.js';
import { usePresentationOverlayFocus } from '../../presentation/usePresentationOverlayFocus.js';
import { dismissTop, useNavigationLayer, useUnloadGuard } from '../../../../services/navigation/appNavigation.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCompatibleBookBrowserVoices } from '../../../../domain/text/bookQaAudioPackageDomain.js';
import { bookAudioLanguage } from '../../../../domain/text/bookQaAudioOverrideDomain.js';
import {
  X, SlidersHorizontal, Volume2, Download, ArrowLeftRight, RefreshCcw, ArrowLeft, Square, Play, AlertTriangle
} from 'lucide-react';
import { getTextWorkspaceBadge } from '../../../../domain/text/textWorkspaceTaxonomyDomain.js';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import BookQaTransferSection from '../BookQaTransferSection.jsx';
import PlayerSettingsArea from './PlayerSettingsArea.jsx';
import AudioTtsArea from './AudioTtsArea.jsx';
import AudioDownloadArea from './AudioDownloadArea.jsx';
import SharedPresetEditorModal from './SharedPresetEditorModal.jsx';

const emptyPresets = [];
const FOUR_AREAS = Object.freeze([
  { id: 'player', label: 'Player Settings', icon: SlidersHorizontal },
  { id: 'tts', label: 'Audio TTS', icon: Volume2 },
  { id: 'download', label: 'Audio Download', icon: Download },
  { id: 'transfer', label: 'Audio Import & Export', icon: ArrowLeftRight }
]);

const mapIncomingSectionToArea = section => {
  if (section === 'tts') return 'tts';
  if (section === 'download' || section === 'library' || section === 'download-default') return 'download';
  if (section === 'transfer') return 'transfer';
  return 'player';
};

/**
 * F6-C3-B Book Audio Control Center (4 Top-Level Areas + Single Shared Contextual Preset Editor)
 * Mounted when connected to an isolated C2/HF1 Book QA library (`connection.presetAudio`).
 */
export default function BookAudioControlCenter({
  open,
  request,
  onClose,
  connection,
  workspace,
  sessionState,
  readiness,
  libraryFilters,
  onLibraryFiltersChange,
  packagePlaybackState = null,
  activeAudioPackage = null,
  playbackPreferences,
  onUpdatePlaybackBehaviour,
  representationLocked,
  edgeVoices = [],
  onBookQaRefresh,
  bookQaRefreshing = false,
  structuredTextDownloadResolutionPreferences = null,
  sampleAudition = null
}) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const fallbackOpenerRef = useRef(null);
  const mainScrollRef = useRef(null);
  const scrollPosByAreaRef = useRef({ player: 0, tts: 0, download: 0, transfer: 0 });
  const pendingFocusRestoreRef = useRef(null);
  const draftOpenerRef = useRef(null);
  const [area, setArea] = useState(() => mapIncomingSectionToArea(request?.section));
  const [returnContext, setReturnContext] = useState(null); // { fromArea, label, focusSelector }
  const [ttsInitialRole, setTtsInitialRole] = useState(null);
  const [downloadRoute, setDownloadRoute] = useState(() => request?.section === 'download-default' ? { view: 'default-blank' } : null);
  const [downloadOwner, setDownloadOwner] = useState(() => ({ connection, epoch: 0, books: new Map() }));
  if (downloadOwner.connection !== connection) {
    setDownloadOwner({ connection, epoch: downloadOwner.epoch + 1, books: new Map() });
  }
  const recordDownloadActivity = useCallback((book, { draft, running, outcome }) => {
    if (!book?.uid) return;
    setDownloadOwner(previous => {
      if (previous.connection !== connection) return previous;
      const old = previous.books.get(book.uid);
      if (old?.book === book && old.draft === draft && old.running === running && old.outcome === outcome) return previous;
      if (!old && !draft && !running && !outcome) return previous;
      const books = new Map(previous.books);
      if (draft || running || outcome) books.set(book.uid, { book, draft, running, outcome });
      else books.delete(book.uid);
      return { ...previous, books };
    });
  }, [connection]);
  useEffect(() => {
    storageMonitor.observeDownloads(downloadOwner.connection, downloadOwner.books);
  }, [downloadOwner]);
  const downloadActivity = downloadOwner.books.get(workspace?.uid);
  const [downloadCommand, setDownloadCommand] = useState(null);
  const [transferState, setTransferState] = useState(null);
  const [transferArrivalTarget, setTransferArrivalTarget] = useState(null);

  // Persisted per-Book UI state across contextual area switches (C4 Section A)
  const [playerUiState, setPlayerUiState] = useState(() => ({
    workspaceUid: workspace?.uid || null,
    subview: 'system',
    expanded: request?.section === 'local' || request?.section === 'preset' ? { [request.section]: true } : null,
    expandedPresets: {},
    localRoleFocus: 'narratorSplit'
  }));

  const { inventory, inventoryStatus, inventoryError, coverageRevision, verify: runInventoryVerification } = readiness;
  const englishBrowserVoices = useMemo(() => getCompatibleBookBrowserVoices(readiness.voices, bookAudioLanguage(workspace, 'text')), [readiness.voices, workspace]);
  const indonesianBrowserVoices = useMemo(() => getCompatibleBookBrowserVoices(readiness.voices, bookAudioLanguage(workspace, 'meaning')), [readiness.voices, workspace]);
  const sessionRevision = sessionState.revision;

  // Shared Contextual Preset Editor modal state (backed by connection.presetDrafts)
  const [editorState, setEditorState] = useState(null); // { handle, originLabel }
  const [draftRevision, setDraftRevision] = useState(0);
  const [draftGuard, setDraftGuard] = useState(null); // { message, onDiscardAndContinue }
  const [leaveGuard, setLeaveGuard] = useState(null); // { message, onConfirm }

  const [prevWorkspaceUid, setPrevWorkspaceUid] = useState(workspace?.uid || null);
  if ((workspace?.uid || null) !== prevWorkspaceUid) {
    setPrevWorkspaceUid(workspace?.uid || null);
    setPlayerUiState({
      workspaceUid: workspace?.uid || null,
      subview: 'system',
      expanded: null,
      expandedPresets: {},
      localRoleFocus: 'narratorSplit'
    });
    setDownloadCommand(null);
    setDownloadRoute(null);
    setReturnContext(null);
    setTransferArrivalTarget(null);
    setEditorState(null);
    setDraftGuard(null);
    setLeaveGuard(null);
    setTtsInitialRole(null);
  }
  useEffect(() => { scrollPosByAreaRef.current = { player: 0, tts: 0, download: 0, transfer: 0 }; }, [workspace?.uid]);

  const [prevRequest, setPrevRequest] = useState(request);
  if (request !== prevRequest) {
    setPrevRequest(request);
    if (open && request?.section) {
      setEditorState(null);
      setReturnContext(null);
      setDownloadRoute(request.section === 'download-default' ? { view: 'default-blank' } : null);
      setArea(mapIncomingSectionToArea(request.section));
      setPlayerUiState(previous => ({ ...previous, expanded: ['local', 'preset'].includes(request.section) ? { [request.section]: true } : null }));
    }
  }

  let presetAudioState = null;
  if (connection?.presetAudio && workspace && sessionRevision >= 0) {
    try {
      presetAudioState = connection.presetAudio.read(workspace.uid);
    } catch {
      presetAudioState = null;
    }
  }

  const currentDraft = connection?.presetDrafts && workspace && sessionRevision >= 0
    ? (void editorState, void draftRevision, connection.presetDrafts.get(workspace.uid))
    : null;
  const openDraft = currentDraft?.dirty ? currentDraft : null;

  const handleDiscardOpenDraft = useCallback(() => {
    if (!connection?.presetDrafts || !workspace) return;
    const current = connection.presetDrafts.get(workspace.uid);
    if (current) {
      try { connection.presetDrafts.discard(current); } catch { /* ignore */ }
    }
    setEditorState(null);
    setDraftRevision(v => v + 1);
  }, [connection, workspace]);

  const restoreReturnFocus = useCallback(() => {
    const opener = openerRef.current;
    const fallback = fallbackOpenerRef.current;
    const target = opener?.isConnected && opener !== document.body && opener.getClientRects().length ? opener : (fallback?.isConnected ? fallback : null);
    if (target) {
      requestAnimationFrame(() => {
        try { target.focus({ preventScroll: true }); } catch { /* ignore */ }
      });
    }
  }, []);

  // Native <dialog> modal lifecycle + focus restoration
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (open) {
      if (!dialog.open) {
        const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        openerRef.current = activeEl;
        const fromQuickPopover = Boolean(activeEl?.closest?.('[data-book-qa-quick-audio-popover]'));
        const quickTrigger = [...document.querySelectorAll('[data-book-qa-quick-audio-trigger]')].find(el => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }) || null;
        fallbackOpenerRef.current = fromQuickPopover ? quickTrigger : (quickTrigger || document.querySelector('[data-book-qa-open-studio]'));
        try { dialog.showModal(); } catch { /* ignore */ }
      }
      return undefined;
    }
    if (dialog.open) {
      dialog.close();
      sampleAudition?.stopSample?.();
      restoreReturnFocus();
    }
    return undefined;
  }, [open, onClose, sampleAudition, restoreReturnFocus]);

  useEffect(() => () => {
    sampleAudition?.stopSample?.();
    restoreReturnFocus();
  }, [restoreReturnFocus]); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore scroll position & contextual return focus after area transitions
  useEffect(() => {
    const targetScroll = scrollPosByAreaRef.current[area] || 0;
    const focusSelector = pendingFocusRestoreRef.current;
    pendingFocusRestoreRef.current = null;
    const frame = requestAnimationFrame(() => {
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTop = targetScroll;
      }
      if (focusSelector && dialogRef.current) {
        const el = dialogRef.current.querySelector(focusSelector);
        if (el instanceof HTMLElement) {
          try { el.focus({ preventScroll: true }); } catch { /* ignore */ }
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [area]);

  const commitAreaChange = (nextArea, {
    nextReturnContext = null,
    nextTransferArrival = null,
    restoreFocusSelector = null
  } = {}) => {
    scrollPosByAreaRef.current[area] = mainScrollRef.current?.scrollTop || 0;
    sampleAudition?.stopSample?.();
    pendingFocusRestoreRef.current = restoreFocusSelector;
    setReturnContext(nextReturnContext);
    setTransferArrivalTarget(nextTransferArrival);
    if (nextArea === 'player') setPlayerUiState(previous => ({ ...previous,
      expanded: restoreFocusSelector?.includes('local') ? { local: true }
        : restoreFocusSelector?.includes('preset') ? { preset: true } : null }));
    setArea(nextArea);
  };

  const guardRevision = useMemo(() => ({}), [downloadOwner, transferState, currentDraft, request]);
  useWorkOwner(reason => {
    const replacing = ['library', 'reconnect'].includes(reason);
    const deleting = reason?.deleting;
    const removed = reason?.removed;
    const losing = deleting || removed;
    const leaving = open && ['environment', 'replace-studio', 'studio-request'].includes(reason);
    if (!replacing && !leaving && !losing) return;
    const atRisk = book => removed ? removed.has(book.uid) : !deleting || [book.id, book.collectionId].includes(deleting);
    const affected = [...downloadOwner.books.values()].filter(({ book }) => atRisk(book));
    const affectedPresets = losing && connection.session.getSnapshot().documents.some(book =>
      atRisk(book) && connection.presetDrafts?.get(book.uid)?.dirty);
    const drafts = affected.filter(row => row.draft).length;
    const questions = [];
    if (affectedPresets) questions.push('Continue despite an unsaved preset in a removed Workspace?');
    if (transferState?.reviewingImport) questions.push('Release the selected audio files and preview?');
    if (leaving && openDraft) questions.push('Close Audio Control Center and keep the preset draft in this session?');
    if ((replacing || losing) && drafts) questions.push('Discard ' + drafts + ' Download draft(s) affected by this change?');
    return {
      busy: transferState?.busy || Boolean(leaveGuard || draftGuard) || connection?.presetDrafts?.publishing
        || ((replacing || losing) && affected.some(row => row.running)),
      token: guardRevision, question: questions.join(' '),
      commit: leaving ? () => { setEditorState(null); onClose?.(); } : undefined
    };
  });

  useUnloadGuard(Boolean(connection?.presetDrafts?.dirtyCount || openDraft || transferState?.busy || transferState?.reviewingImport
    || [...downloadOwner.books.values()].some(row => row.draft || row.running)));

  const canLeaveTransfer = () => {
    if (area !== 'transfer') return true;
    if (transferState?.busy) return false;
    return !transferState?.reviewingImport || window.confirm('Leave Audio Import & Export and release the selected files and preview?');
  };
  const requestAreaSwitch = (nextArea, options = {}) => {
    if (nextArea !== area && !canLeaveTransfer()) return false;
    if (nextArea !== area) commitAreaChange(nextArea, options);
    return true;
  };

  const requestClose = () => {
    if (connection?.presetDrafts?.publishing || !canLeaveTransfer()) return;
    if (currentDraft && !currentDraft.dirty) handleDiscardOpenDraft();
    if (openDraft) {
      const draftName = openDraft.recipe.name?.trim() || 'Untitled Preset';
      setLeaveGuard({
        title: 'Unsaved Preset Draft',
        confirmLabel: 'Close Anyway',
        message: `"${draftName}" remains available during this connected session. Close Audio Control Center?`,
        onConfirm: () => {
          setEditorState(null);
          setLeaveGuard(null);
          onClose?.();
        }
      });
      return;
    }
    onClose?.();
  };

  const returnToParent = () => requestAreaSwitch(returnContext.fromArea, {
    restoreFocusSelector: returnContext.focusSelector || null
  });
  const leaveRef = useRef(null);
  const conflictRef = useRef(null);
  useNavigationLayer(open, requestClose, 'studio');
  useNavigationLayer(open && Boolean(returnContext), returnToParent, 'context');
  usePresentationOverlayFocus({ open: open && Boolean(leaveGuard), panelRef: leaveRef,
    onClose: () => setLeaveGuard(null), kind: 'confirmation' });
  usePresentationOverlayFocus({ open: open && Boolean(draftGuard), panelRef: conflictRef,
    onClose: () => setDraftGuard(null), kind: 'confirmation' });

  const resumeDownload = () => {
    if (!requestAreaSwitch('download')) return;
    setDownloadCommand({ action: downloadActivity?.draft && !downloadActivity.running ? 'resume' : 'show-activity' });
  };

  const handleOpenPresetEditor = ({ packageId = null, existingDraft = null, originLabel = '', notice, forceGuard = false, onRetryAfterDiscard = null } = {}) => {
    if (!connection?.presetDrafts || !workspace) return;
    draftOpenerRef.current = document.activeElement;
    if (existingDraft) {
      setEditorState({ handle: existingDraft, originLabel, notice });
      return;
    }
    const openExisting = connection.presetDrafts.get(workspace.uid);
    if (openExisting && !openExisting.dirty && (forceGuard || openExisting.packageId !== packageId)) {
      connection.presetDrafts.discard(openExisting);
      if (forceGuard && onRetryAfterDiscard) { void onRetryAfterDiscard(); return; }
    }
    const showConflict = () => {
      const current = connection.presetDrafts.get(workspace.uid);
      setDraftGuard({
        message: `You already have an open preset draft ("${current?.recipe?.name || 'Untitled'}"). Discard it to open another preset, or continue editing it.`,
        onContinueCurrent: () => {
          setDraftGuard(null);
          setEditorState({ handle: current, originLabel: 'Resumed Open Draft' });
        },
        onDiscardAndOpen: () => {
          try { connection.presetDrafts.discard(current); } catch { /* ignore */ }
          setDraftGuard(null);
          if (typeof onRetryAfterDiscard === 'function') {
            void onRetryAfterDiscard();
            return;
          }
          const nextHandle = connection.presetDrafts.open(workspace.uid, packageId);
          setEditorState({ handle: nextHandle, originLabel });
        }
      });
    };
    if (forceGuard && openExisting?.dirty) {
      showConflict();
      return;
    }
    try {
      const handle = connection.presetDrafts.open(workspace.uid, packageId);
      setEditorState({ handle, originLabel });
    } catch (err) {
      if (err?.code === 'PRESET_DRAFT_OPEN') {
        showConflict();
      }
    }
  };

  const handleNavigateImportFromDownload = () => {
    if (connection?.presetAudio && workspace) {
      try {
        connection.presetAudio.describeNavigation({
          action: 'import',
          scope: { workspaceId: workspace.id, workspaceUid: workspace.uid },
          focusOrigin: { area: 'download' }
        });
      } catch { /* fallback to navigation */ }
    }
    requestAreaSwitch('transfer', {
      nextReturnContext: {
        fromArea: 'download',
        label: 'Arrived from Audio Download → Import Audio',
        focusSelector: '[data-b7-import-shortcut-btn="true"]'
      },
      nextTransferArrival: 'import'
    });
  };

  // Keep only Books with real download activity mounted outside the selected Book.
  const catalog = sessionState.view?.catalog;
  const presentIds = useMemo(() => catalog ? new Set([
    ...catalog.rootDocuments, ...catalog.collections.flatMap(collection => collection.documents)
  ].map(book => book.uid)) : null, [catalog]);
  if (downloadOwner.connection === connection && presentIds) {
    const books = new Map([...downloadOwner.books].filter(([uid]) => presentIds.has(uid)));
    if (books.size !== downloadOwner.books.size) setDownloadOwner({ ...downloadOwner, books });
  }
  const downloadBooks = new Map();
  for (const [uid, { book }] of downloadOwner.books) {
    if (!presentIds || presentIds.has(uid)) downloadBooks.set(uid, book);
  }
  if (workspace?.uid) downloadBooks.set(workspace.uid, workspace);

  const workspaceBadge = workspace ? getTextWorkspaceBadge(workspace) : null;

  return (
    <dialog
      ref={dialogRef}
      closedby={currentDraft ? 'none' : 'any'}
      aria-labelledby="book-audio-control-center-title"
      data-book-qa-audio-studio={open ? 'true' : undefined}
      data-book-audio-control-center="b7"
      data-book-qa-audio-studio-section={area}
      onCancel={e => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        dismissTop();
      }}
      onClose={e => {
        if (e.target !== e.currentTarget) return;
        if (open && !e.currentTarget.open) {
          // close is non-cancelable. Restore modality before asking the owner.
          e.currentTarget.showModal();
          dismissTop();
        }
      }}
      className="prolingo-modal-dialog open:flex open:flex-col m-0 sm:m-auto h-[100dvh] w-screen max-h-[100dvh] max-w-none sm:h-[min(92dvh,880px)] sm:w-[min(96vw,1120px)] sm:max-h-[92dvh] sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 shadow-2xl overflow-hidden"
    >
      {/* Top Header + Four Top-Level Areas ONLY */}
      <header className="flex-shrink-0 border-b border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/95 px-3 sm:px-5 pt-3 pb-0 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="book-audio-control-center-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Book Audio Control Center
              </h2>
              {workspaceBadge && (
                <span className="rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-200">
                  {workspaceBadge}
                </span>
              )}
              {(downloadActivity?.running || downloadActivity?.draft || downloadActivity?.outcome) && (
                <button type="button" onClick={resumeDownload}
                  className="min-h-8 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-bold text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
                  {downloadActivity.running ? 'View Download Progress' : downloadActivity.draft ? 'Resume Download Draft' : 'View Download Result'}
                </button>
              )}
              {openDraft && (
                <button
                  type="button"
                  onClick={() => setEditorState({ handle: openDraft, originLabel: 'Resumed Open Draft' })}
                  className="rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200"
                >
                  Resume Unsaved Preset Draft
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold text-slate-800 dark:text-slate-100 break-words">{workspace?.title || 'No Book selected'}</span>
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500" aria-hidden="true">·</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Intended next-play settings (actual playing stays in Reader &amp; Global Player)
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing || Boolean(sessionState?.pending || transferState?.busy)}
                aria-label={connection?.production ? 'Refresh Book library' : 'Refresh Book QA library'}
                onClick={() => { void onBookQaRefresh().catch(() => {}); }}
                className={`h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(transferState?.busy)}
              onClick={requestClose}
              aria-label="Close Book Audio Control Center"
              data-book-qa-studio-close="true"
              className={`h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {presetAudioState?.warning && (
          <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{presetAudioState.warning}</p>
        )}

        {/* Four Top-Level Areas ONLY */}
        <nav
          role="tablist"
          aria-label="Book Audio Areas"
          className="grid grid-cols-4 gap-1"
          onKeyDown={event => {
            const idx = FOUR_AREAS.findIndex(item => item.id === area);
            if (idx < 0) return;
            let nextIdx = -1;
            if (event.key === 'ArrowRight') nextIdx = (idx + 1) % FOUR_AREAS.length;
            else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + FOUR_AREAS.length) % FOUR_AREAS.length;
            else if (event.key === 'Home') nextIdx = 0;
            else if (event.key === 'End') nextIdx = FOUR_AREAS.length - 1;
            if (nextIdx >= 0) {
              event.preventDefault();
              const nextTab = FOUR_AREAS[nextIdx];
              if (!requestAreaSwitch(nextTab.id)) return;
              requestAnimationFrame(() => {
                dialogRef.current?.querySelector(`[data-b7-area-tab="${nextTab.id}"]`)?.focus({ preventScroll: true });
              });
            }
          }}
        >
          {FOUR_AREAS.map(tab => {
            const active = area === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                disabled={Boolean(transferState?.busy)}
                aria-selected={active}
                data-b7-area-tab={tab.id}
                onClick={() => {
                  if (tab.id === 'download' && area === 'download') setDownloadCommand({ action: 'landing' });
                  requestAreaSwitch(tab.id);
                }}
                className={`min-h-11 px-1.5 sm:px-3 py-2 border-b-2 text-[10.5px] sm:text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center leading-tight transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-200 bg-indigo-50/40 dark:bg-indigo-950/30 rounded-t-lg'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="break-words">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Scrollable Content Area (Single scroll container — zero nested scroll traps) */}
      <div
        ref={mainScrollRef}
        data-c4-main-scroll="true"
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar p-3 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-3"
      >
        {/* Non-competing Sample Audition Status Strip (only visible when auditioning, errored, or Reader paused for sample) */}
        {sampleAudition?.state && (
          sampleAudition.state.status !== 'idle' || sampleAudition.state.pausedReaderForSample
        ) && (
          <div
            data-c4-sample-status-bar="true"
            role={sampleAudition.state.status === 'error' ? 'alert' : 'status'}
            className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
              sampleAudition.state.status === 'error'
                ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-100'
                : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {sampleAudition.state.status === 'error' ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span className="font-semibold">{sampleAudition.state.error}</span>
                </>
              ) : sampleAudition.state.status === 'playing' || sampleAudition.state.status === 'loading' ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  <span className="font-semibold truncate">
                    {sampleAudition.state.status === 'loading' ? 'Loading verified sample:' : 'Auditioning verified sample:'}{' '}
                    <strong>{sampleAudition.state.label || 'Local Recording'}</strong>
                  </span>
                  {sampleAudition.state.pausedReaderForSample && (
                    <span className="rounded bg-white/80 dark:bg-slate-800 px-1.5 py-0.5 text-[10.5px] font-bold text-slate-700 dark:text-slate-200">
                      Reader paused
                    </span>
                  )}
                </>
              ) : (
                <span className="font-semibold">
                  Reader playback was paused for sample preview (exact position preserved).
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {(sampleAudition.state.status === 'playing' || sampleAudition.state.status === 'loading') && (
                <button
                  type="button"
                  data-c4-sample-banner-stop="true"
                  onClick={() => sampleAudition.stopSample?.()}
                  className="min-h-7 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  Stop Sample
                </button>
              )}
              {sampleAudition.state.status === 'error' && (
                <button
                  type="button"
                  onClick={() => sampleAudition.stopSample?.()}
                  className="min-h-7 px-2 rounded-lg border border-amber-300 dark:border-amber-700 font-bold"
                >
                  Dismiss
                </button>
              )}
              {sampleAudition.state.pausedReaderForSample && (
                <button
                  type="button"
                  data-c4-resume-reader-btn="true"
                  onClick={() => sampleAudition.resumePausedReader?.()}
                  className="min-h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                  Resume Reader
                </button>
              )}
            </div>
          </div>
        )}

        {returnContext && (
          <div data-c4-return-banner="true" className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-indigo-900 dark:text-indigo-100">{returnContext.label}</span>
            <button
              type="button"
              data-c4-return-back-btn="true"
              onClick={returnToParent}
              className="min-h-7 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 font-bold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to {FOUR_AREAS.find(a => a.id === returnContext.fromArea)?.label}
            </button>
          </div>
        )}

        {open && area === 'player' && (
          <PlayerSettingsArea
            connection={connection}
            workspace={workspace}
            presetAudioState={presetAudioState}
            readiness={readiness}
            packagePlaybackState={packagePlaybackState}
            inventory={inventory}
            inventoryStatus={inventoryStatus}
            playbackPreferences={playbackPreferences}
            onUpdatePlaybackBehaviour={onUpdatePlaybackBehaviour}
            representationLocked={representationLocked}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            edgeVoices={edgeVoices}
            sampleAudition={sampleAudition}
            uiState={playerUiState}
            onUiStateChange={updater => setPlayerUiState(prev => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }))}
            onNavigateTts={(role, focusSelector = '[data-b7-expand-system="browser"]') => {
              setTtsInitialRole(role || null);
              requestAreaSwitch('tts', {
                nextReturnContext: {
                  fromArea: 'player',
                  label: 'Navigated from Player Settings → Browser TTS',
                  focusSelector
                }
              });
            }}
            onNavigateDownloadRoute={(route, focusSelector = '[data-b7-expand-system="local"]') => {
              setDownloadRoute(route);
              requestAreaSwitch('download', {
                nextReturnContext: {
                  fromArea: 'player',
                  label: route?.view === 'preset'
                    ? 'Navigated from Player Settings → Preset Download'
                    : 'Navigated from Player Settings with exact missing audio context',
                  focusSelector
                }
              });
            }}
            onOpenDefaultDownload={() => {
              setDownloadRoute({ view: 'default-blank' });
              requestAreaSwitch('download', { nextReturnContext: { fromArea: 'player', label: 'From Local Audio', focusSelector: '[data-b7-expand-system="local"]' } });
            }}
            onReloadInventory={() => runInventoryVerification({ force: true })}
            onOpenPresetEditor={handleOpenPresetEditor}
            openDraft={openDraft}
            onResumeDraft={() => openDraft && setEditorState({ handle: openDraft, originLabel: 'Resumed Open Draft' })}
            onDiscardDraft={handleDiscardOpenDraft}
          />
        )}

        {open && area === 'tts' && (
          <AudioTtsArea
            connection={connection}
            workspace={workspace}
            presetAudioState={presetAudioState}
            readiness={readiness}
            playbackPreferences={playbackPreferences}
            presets={presetAudioState?.presets || []}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            initialRole={ttsInitialRole}
            onOpenPresetEditor={handleOpenPresetEditor}
          />
        )}

        <div hidden={area !== 'download'}>
          {Array.from(downloadBooks.values(), book => {
            const current = book.uid === workspace?.uid;
            return <AudioDownloadArea
              key={downloadOwner.epoch + ':' + book.uid}
              currentBook={current}
              active={current && open && area === 'download'}
              command={current ? downloadCommand : null}
              onConsumeCommand={() => setDownloadCommand(null)}
              onActivityChange={recordDownloadActivity}
              browserVoices={readiness.voices}
              libraryFilters={libraryFilters}
              onLibraryFiltersChange={onLibraryFiltersChange}
              connection={connection}
              workspace={book}
              inventory={current ? inventory : null}
              inventoryStatus={inventoryStatus}
              inventoryError={inventoryError}
              sessionRevision={sessionRevision}
              coverageRevision={coverageRevision}
              onReloadInventory={current ? () => runInventoryVerification({ force: true }) : undefined}
              presets={current ? presetAudioState?.presets || [] : emptyPresets}
              edgeVoices={edgeVoices}
              sampleAudition={sampleAudition}
              contextualRoute={current ? downloadRoute : null}
              onConsumeContextualRoute={() => setDownloadRoute(null)}
              onNavigateImport={handleNavigateImportFromDownload}
              onNavigatePlayer={() => requestAreaSwitch('player')}
              onOpenPresetEditor={handleOpenPresetEditor}
            />;
          })}
        </div>

        {open && area === 'transfer' && (
          <BookQaTransferSection
            onTransferState={setTransferState}
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            activeAudioPackage={activeAudioPackage}
            preferences={structuredTextDownloadResolutionPreferences}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
            arrivalTarget={transferArrivalTarget}
            onConsumeArrivalTarget={() => setTransferArrivalTarget(null)}
            onInventoryChanged={() => { void runInventoryVerification({ force: true }); }}
          />
        )}
      </div>

      {/* Single Shared Contextual Preset Editor */}
      {editorState?.handle && (
        <SharedPresetEditorModal
          connection={connection}
          workspace={workspace}
          draftHandle={editorState.handle}
          originLabel={editorState.originLabel}
          notice={editorState.notice}
          englishBrowserVoices={englishBrowserVoices}
          indonesianBrowserVoices={indonesianBrowserVoices}
          edgeVoices={edgeVoices}
          inventory={inventory}
          inventoryStatus={inventoryStatus}
          sampleAudition={sampleAudition}
          onDraftChanged={nextHandle => setEditorState(prev => (prev ? { ...prev, handle: nextHandle } : null))}
          onPublished={() => setEditorState(null)}
          onDiscarded={() => setEditorState(null)}
          onCloseKeepDraft={() => setEditorState(null)}
          returnFocus={() => draftOpenerRef.current}
        />
      )}

      {/* One-Draft-Per-Book Guard */}
      {draftGuard && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div ref={conflictRef} tabIndex={-1} role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl text-xs">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">Preset Draft Already Open</h4>
            <p className="text-slate-600 dark:text-slate-300">{draftGuard.message}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={draftGuard.onDiscardAndOpen} className="min-h-9 px-3 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 font-bold">
                Discard &amp; Open New
              </button>
              <button type="button" onClick={draftGuard.onContinueCurrent} className="min-h-9 px-4 rounded-lg bg-indigo-600 text-white font-bold">
                Continue Current Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Leave Guard */}
      {leaveGuard && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div ref={leaveRef} tabIndex={-1} role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl text-xs">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">{leaveGuard.title || 'Unsaved Changes'}</h4>
            <p className="text-slate-600 dark:text-slate-300">{leaveGuard.message}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLeaveGuard(null)} className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">
                Stay Here
              </button>
              <button type="button" onClick={leaveGuard.onConfirm} className="min-h-9 px-4 rounded-lg bg-rose-600 text-white font-bold">
                {leaveGuard.confirmLabel || 'Discard & Continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
