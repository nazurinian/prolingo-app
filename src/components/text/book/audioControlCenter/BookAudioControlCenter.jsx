import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  X, SlidersHorizontal, Volume2, Download, ArrowLeftRight, RefreshCcw, ArrowLeft
} from 'lucide-react';
import { getTextWorkspaceBadge } from '../../../../domain/text/textWorkspaceTaxonomyDomain.js';
import {
  OVERLAY_SOURCES,
  subscribeOtherPresentationOverlayOpen
} from '../../presentation/sharedOverlayCoordinator.js';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import BookQaTransferSection from '../BookQaTransferSection.jsx';
import PlayerSettingsArea from './PlayerSettingsArea.jsx';
import AudioTtsArea from './AudioTtsArea.jsx';
import AudioDownloadArea from './AudioDownloadArea.jsx';
import SharedPresetEditorModal from './SharedPresetEditorModal.jsx';

const NOOP_SUB = () => () => {};
const ZERO = () => 0;

const FOUR_AREAS = Object.freeze([
  { id: 'player', label: 'Player Settings', icon: SlidersHorizontal },
  { id: 'tts', label: 'Audio TTS', icon: Volume2 },
  { id: 'download', label: 'Audio Download', icon: Download },
  { id: 'transfer', label: 'Audio Import & Export', icon: ArrowLeftRight }
]);

const mapIncomingSectionToArea = section => {
  if (section === 'tts') return 'tts';
  if (section === 'download' || section === 'library') return 'download';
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
  packagePlaybackState = null,
  activeAudioPackage = null,
  playbackPreferences,
  onUpdatePlaybackBehaviour,
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  edgeVoices = [],
  onBookQaRefresh,
  bookQaRefreshing = false,
  structuredTextDownloadResolutionPreferences = null
}) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const [area, setArea] = useState(() => mapIncomingSectionToArea(request?.section));
  const [returnContext, setReturnContext] = useState(null); // { fromArea, label }
  const [ttsInitialRole, setTtsInitialRole] = useState(null);
  const [downloadRoute, setDownloadRoute] = useState(null);
  const [downloadDirty, setDownloadDirty] = useState(false);

  // Shared verified inventory (B7 §2/§8: single authoritative source for Player Local & Audio Download!)
  const [inventory, setInventory] = useState(null);
  const [inventoryStatus, setInventoryStatus] = useState('checking'); // 'checking' | 'ready' | 'error'
  const [inventoryError, setInventoryError] = useState(null);
  const invAbortRef = useRef(null);

  // Shared Contextual Preset Editor modal state (backed by connection.presetDrafts)
  const [editorState, setEditorState] = useState(null); // { handle, originLabel }
  const [draftGuard, setDraftGuard] = useState(null); // { message, onDiscardAndContinue }
  const [leaveGuard, setLeaveGuard] = useState(null); // { message, onConfirm }

  const subscribeSession = useCallback(
    listener => (connection?.session?.subscribe ? connection.session.subscribe(listener) : NOOP_SUB()),
    [connection]
  );
  const getSessionRev = useCallback(
    () => (connection?.session?.getState ? connection.session.getState().revision : 0),
    [connection]
  );
  const sessionRevision = useSyncExternalStore(subscribeSession, getSessionRev, ZERO);

  const subscribeOrdinary = useCallback(
    listener => (connection?.ordinaryPlayback?.subscribe ? connection.ordinaryPlayback.subscribe(listener) : NOOP_SUB()),
    [connection]
  );
  const getOrdinaryStamp = useCallback(
    () => (connection?.ordinaryPlayback && workspace ? connection.ordinaryPlayback.get(workspace.uid) : null),
    [connection, workspace]
  );
  const ordinaryStamp = useSyncExternalStore(subscribeOrdinary, getOrdinaryStamp, () => null);

  const subscribeCoverage = useCallback(
    listener => (connection?.audio?.subscribeCoverage ? connection.audio.subscribeCoverage(listener) : NOOP_SUB()),
    [connection]
  );
  const getCoverageRev = useCallback(
    () => (connection?.audio?.getCoverageRevision ? connection.audio.getCoverageRevision() : 0),
    [connection]
  );
  const coverageRevision = useSyncExternalStore(subscribeCoverage, getCoverageRev, ZERO);

  const [prevRequest, setPrevRequest] = useState(request);
  if (request !== prevRequest) {
    setPrevRequest(request);
    if (request?.section) {
      setArea(mapIncomingSectionToArea(request.section));
    }
  }

  let presetAudioState = null;
  if (connection?.presetAudio && workspace && sessionRevision >= 0) {
    try {
      // ordinaryStamp subscription triggers re-render on ordinary playback updates
      void ordinaryStamp;
      presetAudioState = connection.presetAudio.read(workspace.uid);
    } catch {
      presetAudioState = null;
    }
  }

  const openDraft = connection?.presetDrafts && workspace && sessionRevision >= 0
    ? (void editorState, connection.presetDrafts.get(workspace.uid))
    : null;

  const workspaceRef = useRef(workspace);
  useEffect(() => { workspaceRef.current = workspace; }, [workspace]);

  const invStampRef = useRef('');
  const invInFlightRef = useRef(null); // { stampKey, promise }
  const runInventoryVerification = useCallback(async ({ force = false } = {}) => {
    const ws = workspaceRef.current;
    if (!connection?.presetAudio?.verifyInventory || !ws) return null;
    const rev = connection.session.getState().revision;
    const cov = connection.audio.getCoverageRevision();
    const stampKey = `${ws.uid}|${rev}|${cov}`;
    if (!force && invStampRef.current === stampKey) return null;
    if (invInFlightRef.current?.stampKey === stampKey) {
      return invInFlightRef.current.promise;
    }
    invAbortRef.current?.abort();
    const controller = new AbortController();
    invAbortRef.current = controller;
    setInventoryStatus('checking');
    setInventoryError(null);
    const promise = (async () => {
      try {
        const result = await connection.presetAudio.verifyInventory({
          scope: { workspaceId: ws.id, workspaceUid: ws.uid },
          expectedRevision: rev,
          isCurrent: () => connection.session.getState().view?.selection?.workspaceId === ws.id,
          signal: controller.signal
        });
        if (!controller.signal.aborted) {
          invStampRef.current = stampKey;
          setInventory(result);
          setInventoryStatus('ready');
          return result;
        }
      } catch (err) {
        if (!controller.signal.aborted && err?.code !== 'AUDIO_CANCELLED') {
          setInventoryError(err);
          setInventoryStatus('error');
        }
      } finally {
        if (invInFlightRef.current?.promise === promise) {
          invInFlightRef.current = null;
        }
      }
      return null;
    })();
    invInFlightRef.current = { stampKey, promise };
    return promise;
  }, [connection]);

  useEffect(() => {
    if (!open || !connection?.presetAudio?.verifyInventory || !workspace) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      if (active) void runInventoryVerification({ force: false });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, connection, workspace, sessionRevision, coverageRevision, runInventoryVerification]);

  // Native <dialog> modal lifecycle + focus restoration
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (open) {
      if (!dialog.open) {
        openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        try { dialog.showModal(); } catch { /* ignore */ }
      }
      return subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.AUDIO_STUDIO, () => onClose?.());
    }
    if (dialog.open) dialog.close();
    return undefined;
  }, [open, onClose]);

  useEffect(() => () => {
    const opener = openerRef.current;
    if (opener?.isConnected) {
      requestAnimationFrame(() => {
        try { opener.focus({ preventScroll: true }); } catch { /* ignore */ }
      });
    }
  }, []);

  const requestAreaSwitch = nextArea => {
    if (nextArea === area) return;
    if (area === 'download' && downloadDirty) {
      setLeaveGuard({
        message: 'You have unsaved changes in Audio Download. Switch area and discard unsaved download edits?',
        onConfirm: () => {
          setDownloadDirty(false);
          setReturnContext(null);
          setArea(nextArea);
          setLeaveGuard(null);
        }
      });
      return;
    }
    setReturnContext(null);
    setArea(nextArea);
  };

  const requestClose = () => {
    if (downloadDirty || openDraft) {
      setLeaveGuard({
        message: 'You have unsaved audio configuration changes. Close Audio Control Center anyway?',
        onConfirm: () => {
          setLeaveGuard(null);
          onClose?.();
        }
      });
      return;
    }
    onClose?.();
  };

  const handleOpenPresetEditor = ({ packageId = null, existingDraft = null, originLabel = '' } = {}) => {
    if (!connection?.presetDrafts || !workspace) return;
    if (existingDraft) {
      setEditorState({ handle: existingDraft, originLabel });
      return;
    }
    try {
      const handle = connection.presetDrafts.open(workspace.uid, packageId);
      setEditorState({ handle, originLabel });
    } catch (err) {
      if (err?.code === 'PRESET_DRAFT_OPEN') {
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
            const nextHandle = connection.presetDrafts.open(workspace.uid, packageId);
            setEditorState({ handle: nextHandle, originLabel });
          }
        });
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
    setReturnContext({ fromArea: 'download', label: 'Arrived from Audio Download → Import Audio' });
    setArea('transfer');
  };

  const workspaceBadge = workspace ? getTextWorkspaceBadge(workspace) : null;

  return (
    <dialog
      ref={dialogRef}
      closedby={downloadDirty || openDraft ? 'none' : 'any'}
      aria-labelledby="book-audio-control-center-title"
      data-book-qa-audio-studio="true"
      data-book-audio-control-center="b7"
      data-book-qa-audio-studio-section={area}
      onCancel={e => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        requestClose();
      }}
      onClose={e => {
        if (e.target !== e.currentTarget) return;
        if (open) onClose?.();
      }}
      className="prolingo-modal-dialog open:flex open:flex-col m-0 sm:m-auto h-[100dvh] w-screen max-h-[100dvh] max-w-none sm:h-[min(92dvh,880px)] sm:w-[min(96vw,1120px)] sm:max-h-[92dvh] sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-0 shadow-2xl overflow-hidden"
    >
      {/* Top Header + Four Top-Level Areas ONLY */}
      <header className="flex-shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-5 pt-3 pb-0 space-y-2.5">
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
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {workspace?.title || 'No Book selected'} · Intended next-play settings (actual playing stays in Reader &amp; Global Player)
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing || Boolean(sessionState?.pending)}
                aria-label="Refresh Book QA library"
                onClick={() => { void onBookQaRefresh().catch(() => {}); }}
                className={`h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <button
              type="button"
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
        <nav role="tablist" aria-label="Book Audio Areas" className="grid grid-cols-4 gap-1">
          {FOUR_AREAS.map(tab => {
            const active = area === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-b7-area-tab={tab.id}
                onClick={() => requestAreaSwitch(tab.id)}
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
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar p-3 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] space-y-3">
        {returnContext && (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-indigo-900 dark:text-indigo-100">{returnContext.label}</span>
            <button
              type="button"
              onClick={() => {
                const back = returnContext.fromArea;
                setReturnContext(null);
                setArea(back);
              }}
              className="min-h-7 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 font-bold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to {FOUR_AREAS.find(a => a.id === returnContext.fromArea)?.label}
            </button>
          </div>
        )}

        {area === 'player' && (
          <PlayerSettingsArea
            connection={connection}
            workspace={workspace}
            presetAudioState={presetAudioState}
            packagePlaybackState={packagePlaybackState}
            inventory={inventory}
            inventoryStatus={inventoryStatus}
            playbackPreferences={playbackPreferences}
            onUpdatePlaybackBehaviour={onUpdatePlaybackBehaviour}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            edgeVoices={edgeVoices}
            onNavigateTts={role => {
              setTtsInitialRole(role || null);
              setReturnContext({ fromArea: 'player', label: 'Navigated from Player Settings → Browser TTS' });
              setArea('tts');
            }}
            onNavigateDownloadRoute={route => {
              setDownloadRoute(route);
              setReturnContext({ fromArea: 'player', label: 'Navigated from Player Settings with exact missing audio context' });
              setArea('download');
            }}
            onNavigateDownloadLanding={() => {
              setReturnContext({ fromArea: 'player', label: 'Navigated from Player Settings → Local Audio' });
              setArea('download');
            }}
            onOpenPresetEditor={handleOpenPresetEditor}
          />
        )}

        {area === 'tts' && (
          <AudioTtsArea
            connection={connection}
            workspace={workspace}
            presetAudioState={presetAudioState}
            presets={presetAudioState?.presets || []}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            initialRole={ttsInitialRole}
            onOpenPresetEditor={handleOpenPresetEditor}
          />
        )}

        {area === 'download' && (
          <AudioDownloadArea
            connection={connection}
            workspace={workspace}
            inventory={inventory}
            inventoryStatus={inventoryStatus}
            inventoryError={inventoryError}
            onReloadInventory={() => runInventoryVerification({ force: true })}
            presets={presetAudioState?.presets || []}
            edgeVoices={edgeVoices}
            contextualRoute={downloadRoute}
            onConsumeContextualRoute={() => setDownloadRoute(null)}
            onNavigateImport={handleNavigateImportFromDownload}
            onNavigatePlayer={() => { setReturnContext(null); setArea('player'); }}
            onOpenPresetEditor={handleOpenPresetEditor}
            onDirtyChange={setDownloadDirty}
          />
        )}

        {area === 'transfer' && (
          <BookQaTransferSection
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            activeAudioPackage={activeAudioPackage}
            preferences={structuredTextDownloadResolutionPreferences}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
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
          englishBrowserVoices={englishBrowserVoices}
          indonesianBrowserVoices={indonesianBrowserVoices}
          edgeVoices={edgeVoices}
          onDraftChanged={nextHandle => setEditorState(prev => (prev ? { ...prev, handle: nextHandle } : null))}
          onPublished={() => setEditorState(null)}
          onDiscarded={() => setEditorState(null)}
          onCloseKeepDraft={() => setEditorState(null)}
        />
      )}

      {/* One-Draft-Per-Book Guard */}
      {draftGuard && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl text-xs">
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
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xl text-xs">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">Unsaved Changes</h4>
            <p className="text-slate-600 dark:text-slate-300">{leaveGuard.message}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLeaveGuard(null)} className="min-h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold">
                Stay Here
              </button>
              <button type="button" onClick={leaveGuard.onConfirm} className="min-h-9 px-4 rounded-lg bg-rose-600 text-white font-bold">
                Discard &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
