import React, { useEffect, useMemo, useRef } from 'react';
import {
  X, SlidersHorizontal, Layers, Library, ArrowLeftRight, RefreshCcw, FileText, CheckCircle2, ExternalLink
} from 'lucide-react';
import { getTextWorkspaceBadge } from '../../../domain/text/textWorkspaceTaxonomyDomain.js';
import { isBookCardOwnAudioDirty } from '../../../domain/text/bookQaAudioOverrideDomain.js';
import {
  OVERLAY_SOURCES,
  subscribeOtherPresentationOverlayOpen
} from '../presentation/sharedOverlayCoordinator.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import BookQaWorkspaceAudioSection from './BookQaWorkspaceAudioSection.jsx';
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
  section = 'workspace',
  onSectionChange,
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
  BookQaBodyAudioControls = null,
  BookQaHeadingAudioControls = null,
  BookQaPortableAudioControls = null,
  structuredTextDownloadResolutionPreferences = null,
  bookHeadingVisibility = null,
  setBookHeadingVisibility = null,
  playBookHeading = null,
  setGlobalLegacy = null,
  setHeadingVoices = null
}) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const pointerDownBackdropRef = useRef(false);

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
        onClose?.();
      });
    }
    if (dialog.open) {
      dialog.close();
    }
    return undefined;
  }, [open, onClose]);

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

  const authoredCards = useMemo(() => {
    const blocks = Array.isArray(workspace?.blocks) ? workspace.blocks : [];
    return blocks
      .filter(block => ['paragraph', 'conversation'].includes(block?.blockType))
      .map((block, index) => {
        const headingEn = block?.metadata?.bookHeadingV1?.en || block?.title || `Card ${index + 1}`;
        const units = Array.isArray(block.units) ? block.units.length : 0;
        const segments = Array.isArray(block.segments) ? block.segments.length : 0;
        const hasOverride = isBookCardOwnAudioDirty(block, { document: workspace });
        return {
          id: block.id,
          type: block.blockType,
          headingEn,
          units,
          segments,
          hasOverride
        };
      });
  }, [workspace]);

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
      onClose?.();
    }
  };

  const handleJumpToReaderBodyAudio = () => {
    onClose?.();
    requestAnimationFrame(() => {
      const panel = document.querySelector('[data-book-body-audio]');
      if (panel) {
        if ('open' in panel && !panel.open) panel.open = true;
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const workspaceBadge = workspace ? getTextWorkspaceBadge(workspace) : null;
  const activeTab = STUDIO_TABS.some(tab => tab.id === section) ? section : 'workspace';

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="book-qa-audio-studio-title"
      data-book-qa-audio-studio="true"
      data-book-qa-audio-studio-section={activeTab}
      onCancel={event => {
        event.preventDefault();
        onClose?.();
      }}
      onClose={() => {
        if (open) onClose?.();
      }}
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
      className="prolingo-modal-dialog open:flex open:flex-col m-0 sm:m-auto h-[100dvh] w-screen max-h-[100dvh] max-w-none sm:h-[min(90dvh,860px)] sm:w-[min(96vw,1040px)] sm:max-h-[90dvh] sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 shadow-2xl overflow-hidden"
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
              onClick={onClose}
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
                onClick={() => onSectionChange?.(tab.id)}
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
          <section data-book-qa-studio-bridge="cards" className="space-y-4">
            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Cards · Authored Card Audio Overview
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    The full Central Card Audio Settings Manager (atomic Paragraph &amp; Conversation Card Apply/Discard and independent Sentence editors) arrives in Package B. Meanwhile, you can inspect active Card overrides below or edit them in the existing Reader Body Audio panel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleJumpToReaderBodyAudio}
                  className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-bold inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Open Reader Body Audio</span>
                </button>
              </div>
            </div>

            {authoredCards.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No authored Paragraph or Conversation Cards in this Workspace yet.
              </p>
            ) : (
              <div className="space-y-2">
                {authoredCards.map((card, idx) => (
                  <div
                    key={card.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {idx + 1}. {card.headingEn}
                        </span>
                        <span className="rounded bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-600 dark:text-slate-300">
                          {card.type}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-5">
                        {card.units} {card.units === 1 ? 'Unit' : 'Units'} · {card.segments} {card.segments === 1 ? 'Sentence' : 'Sentences'}
                      </p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      card.hasOverride
                        ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                      {card.hasOverride ? 'Card override active' : 'Inheriting Workspace'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'library' && (
          <section data-book-qa-studio-bridge="library" className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Audio Library · Active Workspace Coverage &amp; Generation
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Temporary Package A bridge reusing the authoritative Book QA coverage, generation, and heading panels until Package B’s dedicated Audio Library view lands.
                  </p>
                </div>
                {activeCoverage.hasEntries && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{activeCoverage.ready}/{activeCoverage.total} Split ready</span>
                  </span>
                )}
              </div>
            </div>

            {workspace && BookQaBodyAudioControls && connection?.audio ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-2">
                <BookQaBodyAudioControls
                  connection={connection}
                  workspace={workspace}
                  optionsFor={optionsFor}
                  getBrowserVoice={getBrowserVoice}
                  setGlobal={setGlobalLegacy}
                />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400">
                Select an active Workspace to verify or generate Body recordings.
              </p>
            )}

            {workspace && BookQaHeadingAudioControls && connection?.audio && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-2">
                <BookQaHeadingAudioControls
                  key={`studio-heading-${workspace.uid}`}
                  connection={connection}
                  workspace={workspace}
                  visibility={bookHeadingVisibility}
                  setVisibility={setBookHeadingVisibility}
                  optionsFor={optionsFor}
                  play={playBookHeading}
                  channelMode={playbackPreferences?.playbackChannelMode}
                  setVoices={setHeadingVoices}
                />
              </div>
            )}
          </section>
        )}

        {activeTab === 'transfer' && (
          <section data-book-qa-studio-bridge="transfer" className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-4 space-y-1.5">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Transfer · Portable Audio ZIP &amp; Listening Audio ZIP
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Portable Audio ZIP (`PL_PORTABLE`) preserves manifest v3 recording identities for backup and additive re-import. Listening Audio ZIP (`PL_LISTENING`) exports ordered `1×` audio files for external players. Temporary Package A bridge to the authoritative Portable Audio panel.
              </p>
            </div>

            {BookQaPortableAudioControls && connection?.audio ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-2">
                <BookQaPortableAudioControls
                  connection={connection}
                  workspace={workspace}
                  preferences={structuredTextDownloadResolutionPreferences}
                />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400">
                Connect to an isolated Book QA library to transfer audio archives.
              </p>
            )}
          </section>
        )}
      </div>
    </dialog>
  );
}
