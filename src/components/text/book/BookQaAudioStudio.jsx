import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  X, SlidersHorizontal, Library, ArrowLeftRight, RefreshCcw, Package, Lock
} from 'lucide-react';
import { getTextWorkspaceBadge } from '../../../domain/text/textWorkspaceTaxonomyDomain.js';
import { readBookAudioPackages } from '../../../domain/text/bookQaAudioPackageDomain.js';
import {
  OVERLAY_SOURCES,
  subscribeOtherPresentationOverlayOpen
} from '../presentation/sharedOverlayCoordinator.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import BookQaWorkspaceAudioSection from './BookQaWorkspaceAudioSection.jsx';
import BookQaAudioLibrarySection from './BookQaAudioLibrarySection.jsx';
import BookQaTransferSection from './BookQaTransferSection.jsx';
import BookQaGenerateModal from './BookQaGenerateModal.jsx';
import BookAudioControlCenter from './audioControlCenter/BookAudioControlCenter.jsx';
import { summarizeActiveWorkspaceSplitCoverage } from './bookQaAudioUiUtils.js';

const STUDIO_TABS = Object.freeze([
  { id: 'workspace', label: 'Cast & Playback', narrowLabel: 'Cast', icon: SlidersHorizontal },
  { id: 'library', label: 'Packages & Library', narrowLabel: 'Packages', icon: Library },
  { id: 'transfer', label: 'Export & Backup', narrowLabel: 'Export', icon: ArrowLeftRight }
]);

const normalizeStudioSection = section => {
  if (section === 'cards') return 'workspace';
  return STUDIO_TABS.some(tab => tab.id === section) ? section : 'workspace';
};

const isPointerOutsideRect = (event, rect) => (
  event.clientX < rect.left
  || event.clientX > rect.right
  || event.clientY < rect.top
  || event.clientY > rect.bottom
);

export default function BookQaAudioStudio(props) {
  if (props.connection?.presetAudio && props.connection?.presetDrafts && props.connection?.presetPlayback && props.connection?.presetDownloads) {
    return <BookAudioControlCenter {...props} />;
  }
  return <LegacyBookQaAudioStudio {...props} />;
}

function LegacyBookQaAudioStudio({
  open,
  request,
  onClose,
  connection,
  workspace,
  sessionState,
  packagePlaybackState = null,
  activeAudioPackage = null,
  playbackPreferences,
  generationPreferences,
  onApplyGlobalAudio,
  optionsFor,
  getBrowserVoice,
  getPackageAuditionOptions,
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
  const workspaceSectionRef = useRef(null);
  const librarySectionRef = useRef(null);
  const libraryTransitionRef = useRef(null);
  const [workspaceDirty, setWorkspaceDirty] = useState(false);
  const [packagesDirty, setPackagesDirty] = useState(false);
  const [selection, setSelection] = useState(() => ({
    ...request,
    section: normalizeStudioSection(request?.section)
  }));
  const [managedPackageId, setManagedPackageId] = useState(null);
  const [generateRequest, setGenerateRequest] = useState(() => request?.generateRequest || null);
  const [headerPkgError, setHeaderPkgError] = useState('');
  const handledRequestRef = useRef(request);

  const activeTab = normalizeStudioSection(selection.section);
  const effectiveWorkspaceDirty = activeTab === 'workspace' && workspaceDirty;
  const effectivePackagesDirty = activeTab === 'library' && packagesDirty;
  const anyDirty = effectiveWorkspaceDirty || effectivePackagesDirty;

  const packageApi = connection?.packages || null;
  const packages = useMemo(() => (workspace && packageApi ? readBookAudioPackages(workspace) : []), [workspace, packageApi]);
  const playback = packagePlaybackState?.value || null;
  const isPkgTtsOnly = Boolean(activeAudioPackage && playback?.source === 'tts-only');

  useLayoutEffect(() => () => {
    libraryTransitionRef.current = null;
  }, [open, connection, workspace?.uid]);

  const requestGuardedClose = useCallback(() => {
    libraryTransitionRef.current = null;
    if (activeTab === 'workspace' && workspaceSectionRef.current?.isDirty?.()) {
      workspaceSectionRef.current.requestTransition('closing Audio Control Center', () => {
        setWorkspaceDirty(false);
        onClose?.();
      });
      return;
    }
    if (activeTab === 'library' && librarySectionRef.current?.isDirty?.()) {
      librarySectionRef.current.requestTransition('closing Audio Control Center', () => {
        setPackagesDirty(false);
        onClose?.();
      });
      return;
    }
    onClose?.();
  }, [activeTab, onClose]);

  const requestGuardedSectionChange = useCallback((rawNextTab, cardTarget = null, packageDraftRequest = null) => {
    const nextTab = normalizeStudioSection(rawNextTab);
    const pendingLibraryTransition = libraryTransitionRef.current;
    if (pendingLibraryTransition) {
      pendingLibraryTransition.selection = nextTab === 'library' ? null : { section: nextTab, cardTarget };
      return;
    }
    if (nextTab === activeTab) {
      if (activeTab === 'workspace' && cardTarget) workspaceSectionRef.current?.selectCard(cardTarget);
      return;
    }
    const select = () => {
      setWorkspaceDirty(false);
      setPackagesDirty(false);
      setSelection({ section: nextTab, cardTarget, packageDraftRequest });
    };
    const proceedFromLibrary = () => {
      if (activeTab === 'library' && nextTab === 'transfer' && librarySectionRef.current) {
        const transition = { selection: { section: nextTab, cardTarget } };
        libraryTransitionRef.current = transition;
        void librarySectionRef.current.settleForTransition(() => {
          if (libraryTransitionRef.current !== transition) return false;
          libraryTransitionRef.current = null;
          if (!transition.selection) return false;
          setPackagesDirty(false);
          setSelection(transition.selection);
          return true;
        });
        return;
      }
      select();
    };
    if (activeTab === 'library' && librarySectionRef.current?.isDirty?.()) {
      const targetLabel = STUDIO_TABS.find(t => t.id === nextTab)?.label || nextTab;
      librarySectionRef.current.requestTransition(`switching to ${targetLabel}`, proceedFromLibrary);
      return;
    }
    if (activeTab === 'workspace' && workspaceSectionRef.current?.isDirty?.()) {
      const targetLabel = STUDIO_TABS.find(t => t.id === nextTab)?.label || nextTab;
      workspaceSectionRef.current.requestTransition(`switching to ${targetLabel}`, select);
      return;
    }
    proceedFromLibrary();
  }, [activeTab]);
  const openPackageDraft = draft => requestGuardedSectionChange('library', null, draft);
  const requestGuardedGenerate = useCallback(generate => {
    const editor = activeTab === 'workspace' ? workspaceSectionRef.current
      : activeTab === 'library' ? librarySectionRef.current : null;
    const launch = () => setGenerateRequest(generate);
    if (editor?.isDirty?.()) editor.requestTransition('opening Generate Audio', launch);
    else launch();
  }, [activeTab]);

  useLayoutEffect(() => {
    if (handledRequestRef.current === request) return;
    handledRequestRef.current = request;
    if (request?.generateRequest) requestGuardedGenerate(request.generateRequest);
    else requestGuardedSectionChange(request.section, request.cardTarget);
  }, [request, requestGuardedGenerate, requestGuardedSectionChange]);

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

  const handleHeaderPackageSelect = nextPkgId => {
    if (!packageApi || !workspace) return;
    const apply = async () => {
      setHeaderPkgError('');
      try { await packageApi.updatePlayback(workspace.uid, { packageId: nextPkgId || null }); }
      catch (error) { setHeaderPkgError(error?.message || 'Active Playback Package is locked.'); }
    };
    if (activeTab === 'workspace' && workspaceSectionRef.current) workspaceSectionRef.current.requestPackageSwitch(apply);
    else apply();
  };

  const workspaceBadge = workspace ? getTextWorkspaceBadge(workspace) : null;

  return (
    <>
    <dialog
      ref={dialogRef}
      closedby={anyDirty ? 'none' : 'any'}
      aria-labelledby="book-qa-audio-studio-title"
      data-book-qa-audio-studio="true"
      data-book-qa-audio-studio-section={activeTab}
      data-book-qa-cards-dirty={effectiveWorkspaceDirty ? 'true' : 'false'}
      data-book-qa-packages-dirty={effectivePackagesDirty ? 'true' : 'false'}
      onCancel={event => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestGuardedClose();
      }}
      onClose={event => {
        if (event.target !== event.currentTarget) return;
        libraryTransitionRef.current = null;
        if (dialogRef.current) dialogRef.current.returnValue = '';
        if (open) onClose?.();
      }}
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
      className="prolingo-modal-dialog open:flex open:flex-col m-0 sm:m-auto h-[100dvh] w-screen max-h-[100dvh] max-w-none sm:h-[min(92dvh,880px)] sm:w-[min(96vw,1120px)] sm:max-h-[92dvh] sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-0 shadow-2xl overflow-hidden"
    >
      {/* Top Studio Header */}
      <header className="flex-shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-5 pt-3 pb-0 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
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
              {effectiveWorkspaceDirty && (
                <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                  {activeAudioPackage ? 'Unsaved Package Draft' : 'Unsaved Card Draft'}
                </span>
              )}
              {effectivePackagesDirty && (
                <span className="rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-200">
                  Unsaved Package Draft
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {workspace ? workspace.title : 'No Workspace selected'}
              {activeCoverage.hasEntries ? ` · ${activeCoverage.ready}/${activeCoverage.total} Split ready` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Studio Header Quick Package Switcher (C2-01, C2-02) */}
            {packageApi && workspace && (
              <div
                data-book-qa-studio-package-switcher="true"
                data-book-qa-package-locked={isPkgTtsOnly ? 'true' : 'false'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 ${
                  isPkgTtsOnly
                    ? 'border-dashed border-slate-300 dark:border-slate-600 bg-slate-100/80 dark:bg-slate-800/80'
                    : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30'
                }`}
                title={isPkgTtsOnly ? 'Saved Active Playback Package is retained and inactive in Browser TTS Only' : 'Active Playback Package'}
              >
                {isPkgTtsOnly
                  ? <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                  : <Package className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" aria-hidden="true" />}
                <label htmlFor="book-qa-studio-pkg-select" className="sr-only">Active Playback Package</label>
                <select
                  id="book-qa-studio-pkg-select"
                  aria-label="Active Playback Package"
                  data-book-qa-studio-package-select="true"
                  disabled={Boolean(sessionState?.pending) || isPkgTtsOnly}
                  value={activeAudioPackage?.packageId || ''}
                  onChange={e => handleHeaderPackageSelect(e.target.value)}
                  className="max-w-[165px] bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none disabled:opacity-60"
                >
                  <option value="">Standard Mode (No Package)</option>
                  {packages.map(pkg => (
                    <option key={pkg.packageId} value={pkg.packageId}>
                      {pkg.name} (v{pkg.revision})
                    </option>
                  ))}
                </select>
                {isPkgTtsOnly && (
                  <button
                    type="button"
                    data-book-qa-studio-resume-local="true"
                    onClick={async () => {
                      setHeaderPkgError('');
                      try { await packageApi.updatePlayback(workspace.uid, { source: 'local' }); } catch (e) { setHeaderPkgError(e?.message || ''); }
                    }}
                    className={`rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Resume Local
                  </button>
                )}
              </div>
            )}

            {typeof onBookQaRefresh === 'function' && (
              <button
                type="button"
                disabled={bookQaRefreshing || Boolean(sessionState?.pending)}
                aria-label={connection?.production ? 'Refresh Book library' : 'Refresh Book QA library'}
                title={connection?.production ? 'Reload the saved Book library' : 'Reload authoritative Book QA snapshot'}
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

        {headerPkgError && (
          <p role="alert" className="text-[11px] font-semibold text-red-700 dark:text-red-300">{headerPkgError}</p>
        )}
        {packagePlaybackState?.warning && <p role="status" className="text-xs text-amber-700 dark:text-amber-300">{packagePlaybackState.warning}</p>}

        {/* Three Calm Studio Section Tabs (D2) */}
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
                <span className="hidden min-[420px]:inline">{tab.label}</span>
                <span className="min-[420px]:hidden">{tab.narrowLabel}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Scrollable Studio Section Body */}
      <div data-book-qa-studio-scroll className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain custom-scrollbar p-3 sm:p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        {activeTab === 'workspace' && (
          <BookQaWorkspaceAudioSection
            ref={workspaceSectionRef}
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            packagePlaybackState={packagePlaybackState}
            activeAudioPackage={activeAudioPackage}
            playbackPreferences={playbackPreferences}
            generationPreferences={generationPreferences}
            onApplyGlobalAudio={onApplyGlobalAudio}
            optionsFor={optionsFor}
            getBrowserVoice={getBrowserVoice}
            getPackageAuditionOptions={getPackageAuditionOptions}
            onOpenPackageDraft={openPackageDraft}
            onOpenCreatePackage={() => requestGuardedSectionChange('library')}
            initialCardTarget={selection.cardTarget}
            onConsumeCardTarget={target => setSelection(current => (current.cardTarget === target ? { ...current, cardTarget: null } : current))}
            onDirtyStateChange={setWorkspaceDirty}
            englishBrowserVoices={englishBrowserVoices}
            indonesianBrowserVoices={indonesianBrowserVoices}
            edgeVoices={edgeVoices}
            onOpenGenerate={requestGuardedGenerate}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
          />
        )}

        {activeTab === 'library' && (
          <BookQaAudioLibrarySection
            ref={librarySectionRef}
            connection={connection}
            workspace={workspace}
            sessionState={sessionState}
            packagePlaybackState={packagePlaybackState}
            activeAudioPackage={activeAudioPackage}
            managedPackageId={managedPackageId}
            onSelectManagedPackageId={setManagedPackageId}
            playbackPreferences={playbackPreferences}
            optionsFor={optionsFor}
            getPackageAuditionOptions={getPackageAuditionOptions}
            packageDraftRequest={selection.packageDraftRequest}
            onConsumePackageDraftRequest={request => setSelection(current => current.packageDraftRequest === request
              ? { ...current, packageDraftRequest: null } : current)}
            edgeVoices={edgeVoices}
            bookBodyCoverage={bookBodyCoverage}
            onOpenGenerate={requestGuardedGenerate}
            onPackagesDirtyChange={setPackagesDirty}
            onBookQaRefresh={onBookQaRefresh}
            bookQaRefreshing={bookQaRefreshing}
          />
        )}

        {activeTab === 'transfer' && (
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
    </dialog>

    {/* ONE Shared Generate Audio Modal (Mounted outside studio dialog so events never bubble) */}
    {generateRequest && workspace && (
      <BookQaGenerateModal
        open
        request={generateRequest}
        onClose={() => setGenerateRequest(null)}
        connection={connection}
        workspace={workspace}
        generationPreferences={generationPreferences}
        optionsFor={optionsFor}
        edgeVoices={edgeVoices}
        onBeforeAudioOp={() => librarySectionRef.current?.settleReads?.()}
        onAfterAudioComplete={() => librarySectionRef.current?.triggerReload?.()}
        onBookQaRefresh={onBookQaRefresh}
        bookQaRefreshing={bookQaRefreshing}
      />
    )}
    </>
  );
}
