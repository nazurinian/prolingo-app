import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  X, SlidersHorizontal, Layers, Library, ArrowLeftRight, RefreshCcw
} from 'lucide-react';
import { getTextWorkspaceBadge } from '../../../domain/text/textWorkspaceTaxonomyDomain.js';
import {
  OVERLAY_SOURCES,
  subscribeOtherPresentationOverlayOpen
} from '../presentation/sharedOverlayCoordinator.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import BookQaWorkspaceAudioSection from './BookQaWorkspaceAudioSection.jsx';
import BookQaCardsAudioSection from './BookQaCardsAudioSection.jsx';
import BookQaAudioLibrarySection from './BookQaAudioLibrarySection.jsx';
import BookQaTransferSection from './BookQaTransferSection.jsx';
import { summarizeActiveWorkspaceSplitCoverage } from './bookQaAudioUiUtils.js';

const STUDIO_TABS = Object.freeze([
  { id: 'workspace', label: 'Workspace Audio', narrowLabel: 'Voices', icon: SlidersHorizontal },
  { id: 'cards', label: 'Cards', narrowLabel: 'Cards', icon: Layers },
  { id: 'library', label: 'Audio Library', narrowLabel: 'Library', icon: Library },
  { id: 'transfer', label: 'Transfer', narrowLabel: 'Transfer', icon: ArrowLeftRight }
]);

const isPointerOutsideRect = (event, rect) => (
  event.clientX < rect.left
  || event.clientX > rect.right
  || event.clientY < rect.top
  || event.clientY > rect.bottom
);

export default function BookQaAudioStudio({
  open,
  request,
  onClose,
  connection,
  workspace,
  sessionState,
  playbackPreferences,
  generationPreferences,
  onApplyGlobalAudio,
  optionsFor,
  getBrowserVoice,
  englishBrowserVoices = [],
  indonesianBrowserVoices = [],
  edgeVoices = [],
  bookBodyCoverage,
  onBookQaRefresh,
  bookQaRefreshing = false,
  structuredTextDownloadResolutionPreferences = null
}) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const pointerDownBackdropRef = useRef(false);
  const cardsSectionRef = useRef(null);
  const librarySectionRef = useRef(null);
  const libraryTransitionRef = useRef(null);
  const [cardsDirty, setCardsDirty] = useState(false);
  const [selection, setSelection] = useState(request);
  const handledRequestRef = useRef(request);

  const activeTab = STUDIO_TABS.some(tab => tab.id === selection.section) ? selection.section : 'workspace';
  const effectiveCardsDirty = activeTab === 'cards' && cardsDirty;

  useLayoutEffect(() => () => {
    libraryTransitionRef.current = null;
  }, [open, connection, workspace?.uid]);

  const requestGuardedClose = useCallback(() => {
    libraryTransitionRef.current = null;
    if (activeTab === 'cards' && cardsSectionRef.current?.isDirty?.()) {
      cardsSectionRef.current.requestTransition('closing Audio Control Center', () => {
        setCardsDirty(false);
        onClose?.();
      });
      return;
    }
    onClose?.();
  }, [activeTab, onClose]);

  const requestGuardedSectionChange = useCallback((nextTab, cardTarget = null) => {
    const pendingLibraryTransition = libraryTransitionRef.current;
    if (pendingLibraryTransition) {
      // Repeated requests share settlement. The latest destination wins.
      pendingLibraryTransition.selection = nextTab === 'library' ? null : { section: nextTab, cardTarget };
      return;
    }
    if (nextTab === activeTab) {
      if (activeTab === 'cards' && cardTarget) cardsSectionRef.current?.selectCard(cardTarget);
      return;
    }
    const select = () => {
      setCardsDirty(false);
      setSelection({ section: nextTab, cardTarget });
    };
    if (activeTab === 'library' && nextTab === 'transfer' && librarySectionRef.current) {
      const transition = { selection: { section: nextTab, cardTarget } };
      libraryTransitionRef.current = transition;
      void librarySectionRef.current.settleForTransition(() => {
        if (libraryTransitionRef.current !== transition) return false;
        libraryTransitionRef.current = null;
        if (!transition.selection) return false;
        setSelection(transition.selection);
        return true;
      });
      return;
    }
    if (activeTab === 'cards' && cardsSectionRef.current?.isDirty?.()) {
      const targetLabel = STUDIO_TABS.find(t => t.id === nextTab)?.label || nextTab;
      cardsSectionRef.current.requestTransition(`switching to ${targetLabel}`, select);
      return;
    }
    select();
  }, [activeTab]);

  useLayoutEffect(() => {
    if (handledRequestRef.current === request) return;
    handledRequestRef.current = request;
    requestGuardedSectionChange(request.section, request.cardTarget);
  }, [request, requestGuardedSectionChange]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (open) {
      if (!dialog.open) {
        openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        try {
          dialog.showModal();
        } catch {
          // Ignore if already modal in an unusual browser state.
        }
      }
      return subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.AUDIO_STUDIO, () => {
        requestGuardedClose();
      });
    }
    if (dialog.open) {
      dialog.close();
    }
    return undefined;
  }, [open, requestGuardedClose]);

  useEffect(() => () => {
    const opener = openerRef.current;
    if (opener && opener.isConnected) {
      requestAnimationFrame(() => {
        try { opener.focus({ preventScroll: true }); } catch { /* ignore */ }
      });
    }
  }, []);

  const activeCoverage = useMemo(
    () => summarizeActiveWorkspaceSplitCoverage(workspace, bookBodyCoverage),
    [workspace, bookBodyCoverage]
  );

  const handleDialogPointerDown = event => {
    const dialog = dialogRef.current;
    if (!dialog || event.target !== dialog) {
      pointerDownBackdropRef.current = false;
      return;
    }
    const rect = dialog.getBoundingClientRect();
    pointerDownBackdropRef.current = isPointerOutsideRect(event, rect);
  };

  const handleDialogPointerUp = event => {
    const dialog = dialogRef.current;
    if (!pointerDownBackdropRef.current || !dialog || event.target !== dialog) {
      pointerDownBackdropRef.current = false;
      return;
    }
    pointerDownBackdropRef.current = false;
    const rect = dialog.getBoundingClientRect();
    if (isPointerOutsideRect(event, rect)) {
      requestGuardedClose();
    }
  };

  const workspaceBadge = workspace ? getTextWorkspaceBadge(workspace) : null;

  return (
    <dialog
      ref={dialogRef}
      closedby={effectiveCardsDirty ? 'none' : 'any'}
      aria-labelledby="book-qa-audio-studio-title"
      data-book-qa-audio-studio="true"
      data-book-qa-audio-studio-section={activeTab}
      data-book-qa-cards-dirty={effectiveCardsDirty ? 'true' : 'false'}
      onCancel={event => {
        event.preventDefault();
        requestGuardedClose();
      }}
      onClose={() => {
        libraryTransitionRef.current = null;
        if (open) onClose?.();
      }}
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
      className="prolingo-modal-dialog open:flex open:flex-col m-0 sm:m-auto h-[100dvh] w-screen max-h-[100dvh] max-w-none sm:h-[min(90dvh,860px)] sm:w-[min(96vw,1080px)] sm:max-h-[90dvh] sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 shadow-2xl overflow-hidden"
    >
      {/* Top Studio Header */}
      <header className="flex-shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-5 pt-3 pb-0 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="book-qa-audio-studio-title" className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Audio Control Center
              </h2>
              {workspaceBadge && (
                <span className="rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-200">
                  {workspaceBadge}
                </span>
              )}
              {effectiveCardsDirty && (
                <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                  Unsaved Card Draft
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {workspace ? workspace.title : 'No Workspace selected'}
              {activeCoverage.hasEntries ? ` · ${activeCoverage.ready}/${activeCoverage.total} Split ready` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing || Boolean(sessionState?.pending)}
                aria-label="Refresh Book QA library"
                title="Reload authoritative Book QA snapshot"
                onClick={() => { void onBookQaRefresh().catch(() => {}); }}
                className={`h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`w-3.5 h-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <button
              type="button"
              onClick={requestGuardedClose}
              aria-label="Close Audio Control Center"
              data-book-qa-studio-close="true"
              className={`h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-xs font-bold ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Close</span>
            </button>
          </div>
        </div>

        {/* Four Approved Studio Section Tabs */}
        <div
          role="tablist"
          aria-label="Audio Control Center sections"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar -mx-1 px-1"
        >
          {STUDIO_TABS.map(tab => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-book-qa-studio-tab={tab.id}
                onClick={() => requestGuardedSectionChange(tab.id)}
                className={`min-h-10 shrink-0 px-3 py-2 border-b-2 text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-200 bg-indigo-50/40 dark:bg-indigo-950/30 rounded-t-lg'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden min-[380px]:inline">{tab.label}</span>
                <span className="min-[380px]:hidden">{tab.narrowLabel}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Scrollable Studio Section Body */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar p-3 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        {activeTab === 'workspace' && (
          <BookQaWorkspaceAudioSection
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            playbackPreferences={playbackPreferences}
            generationPreferences={generationPreferences}
            onApplyGlobalAudio={onApplyGlobalAudio}
            optionsFor={optionsFor}
            getBrowserVoice={getBrowserVoice}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            edgeVoices={edgeVoices}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
          />
        )}

        {activeTab === 'cards' && (
          <BookQaCardsAudioSection
            ref={cardsSectionRef}
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            playbackPreferences={playbackPreferences}
            optionsFor={optionsFor}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            edgeVoices={edgeVoices}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
            onDirtyStateChange={setCardsDirty}
            initialCardTarget={selection.cardTarget}
          />
        )}

        {activeTab === 'library' && (
          <BookQaAudioLibrarySection
            ref={librarySectionRef}
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            playbackPreferences={playbackPreferences}
            optionsFor={optionsFor}
            bookBodyCoverage={bookBodyCoverage}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
          />
        )}

        {activeTab === 'transfer' && (
          <BookQaTransferSection
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            preferences={structuredTextDownloadResolutionPreferences}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
          />
        )}
      </div>
    </dialog>
  );
}
