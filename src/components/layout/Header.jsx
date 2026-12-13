import { useNavigationLayer, useViewDestination } from '../../services/navigation/appNavigation.js';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { APP_VERSION_LABEL } from '../../constants/appMetadata';
import { getTextWorkspaceBadge } from '../../domain/text/textWorkspaceTaxonomyDomain';
import {
  PanelLeftClose, PanelLeftOpen, Database, Trash2, Save, FileDown,
  Settings, FileText, Table2, ChevronDown, ChevronUp, ListPlus,
  MoreVertical, Sun, Moon, Monitor, Home, SlidersHorizontal, X, RefreshCcw,
  Volume2, Library
} from 'lucide-react';
import ProLingoLogo from '../common/ProLingoLogo.jsx';
import ThemeToggle from '../common/ThemeToggle.jsx';
import {
  OVERLAY_SOURCES,
  announcePresentationOverlayOpen,
  subscribeOtherPresentationOverlayOpen
} from '../text/presentation/sharedOverlayCoordinator';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens';

/**
 * Presentation-only AppBar for Desktop & Mobile (refined in UAT-4 Packet I / 4G-E1).
 * State, handlers, and workspace logic remain owned by App.jsx.
 */
const Header = ({
  isMobile,
  showAppBar,
  isSidebarOpen,
  setIsSidebarOpen,
  goHome,
  isSystemBusy,
  savedDecks,
  selectedDeckId,
  handleLoadDeck,
  handleDeleteDeckInit,
  currentDeckName,
  setCurrentDeckName,
  handleSaveDeck,
  mode,
  bookQaMode = false,
  bookQaDatabaseName = '',
  bookQaRefreshing = false,
  bookQaPending = false,
  onBookQaRefresh = null,
  onOpenBookQaData = null,
  uatTabSlot = null,
  uatTable = false,
  productionBook = false,
  isCsvDirty,
  csvChangeSummary,
  saveUpdatedCSV,
  folderInputRef,
  audioZipInputRef,
  csvInputRef,
  handleCSVUpload,
  sourceInputRef,
  fullPackInputRef,
  handleFolderSelect,
  handleAudioZipSelect,
  handleSourceUpload,
  handleFullPackUpload,
  mobileTab,
  handleMobileTabSwitch,
  handleModeSwitch,
  renderWorkspaceTabs,
  textLibraryCatalog,
  activeTextDocument,
  activeTextDocumentId,
  textLibraryCommandBusy,
  handleTextLibrarySelectDocument,
  tableViewMode,
  rangeInput,
  setRangeInput,
  handleRangeAdd,
  theme,
  setTheme,
  setSidebarSection,
  bookQaQuickAudioOpen = false,
  onToggleBookQaQuickAudio = null,
  bookQaQuickAudioSpeedLabel = '1.0×',
  onOpenBookQaAudioStudio = null
}) => {
  const [mobileStudyQueueExpanded, setMobileStudyQueueExpanded] = useState(false);
  const [mobileOverflowOpen, setMobileOverflowOpen] = useState(false);
  const overflowTriggerRef = useRef(null);
  const overflowPanelRef = useRef(null);
  const studyQueueDrawerOpen = Boolean(
    isMobile && mode === 'table' && tableViewMode === 'study' && mobileTab === 'player' && mobileStudyQueueExpanded
  );
  useViewDestination('study', () => setMobileStudyQueueExpanded(true),
    isMobile && mode === 'table' && tableViewMode === 'study' && mobileTab === 'player');
  useNavigationLayer(studyQueueDrawerOpen, () => setMobileStudyQueueExpanded(false), 'study');
  const overflowMenuOpen = Boolean(isMobile && mobileOverflowOpen);
  const workspaceControls = !productionBook || mode === 'table' || bookQaMode;

  useEffect(() => (
    subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.APPBAR_OVERFLOW, () => {
      setMobileOverflowOpen(false);
    })
  ), []);

  useEffect(() => { if (!isMobile) setMobileOverflowOpen(false); }, [isMobile]);
  usePresentationOverlayFocus({
    open: overflowMenuOpen, kind: 'overflow', panelRef: overflowPanelRef,
    onClose: () => setMobileOverflowOpen(false), returnFocus: () => overflowTriggerRef.current
  });

  const toggleMobileOverflow = () => {
    if (!overflowMenuOpen) announcePresentationOverlayOpen(OVERLAY_SOURCES.APPBAR_OVERFLOW);
    setMobileOverflowOpen(!overflowMenuOpen);
  };

  const openMobileToolsSection = section => {
    setMobileOverflowOpen(false);
    setSidebarSection?.(section);
    if (mobileTab !== 'tools') {
      handleMobileTabSwitch?.('tools');
    }
  };

  const handleOverflowMenuKeyDown = event => {
    const panel = overflowPanelRef.current;
    if (!panel) return;
    const items = [...panel.querySelectorAll('[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled])')];
    if (!items.length) return;
    const currentIndex = items.indexOf(document.activeElement);
    let nextIndex = -1;
    if (event.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
    else if (event.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = items.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      items[nextIndex]?.focus({ preventScroll: true });
    }
  };

  return (
    <header
      data-app-header="true"
      className={`z-50 transition-transform duration-300 ${
        isMobile
          ? 'fixed top-0 left-0 right-0 w-full border-b border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xs'
          : 'sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 shadow-xs'
      } ${isMobile && !showAppBar ? '-translate-y-full' : 'translate-y-0'}`}
    >

      {/* 1. HEADER UTAMA (Compact 48px on Mobile, 64px on Desktop) */}
      <div className={`flex justify-between items-center min-w-0 ${isMobile ? 'h-12 px-2 gap-1.5' : 'h-16 p-3 gap-4 border-none shadow-none'}`}>
        <div className="flex items-center gap-1.5 md:gap-3 min-w-0 shrink-0 md:flex-none">
          {!isMobile && workspaceControls && (
            <button
              type="button"
              data-sidebar-trigger="true" aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className={`p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
            </button>
          )}
          {!isMobile && bookQaMode && !isSidebarOpen && (
            <div className="flex items-center gap-1.5 shrink-0" data-book-qa-collapsed-bar="true">
              {typeof onToggleBookQaQuickAudio === 'function' && (
                <button
                  type="button"
                  onClick={onToggleBookQaQuickAudio}
                  aria-expanded={bookQaQuickAudioOpen}
                  aria-label="Quick Audio"
                  data-book-qa-quick-audio-trigger="desktop"
                  className={`h-9 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                    bookQaQuickAudioOpen
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700'
                  }`}
                >
                  <Volume2 aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                  <span>Quick Audio</span>
                  <span className="rounded bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
                    {bookQaQuickAudioSpeedLabel}
                  </span>
                </button>
              )}
              {typeof onOpenBookQaAudioStudio === 'function' && (
                <button
                  type="button"
                  onClick={() => onOpenBookQaAudioStudio('workspace')}
                  aria-label="Open Audio Control Center"
                  data-book-qa-collapsed-studio-trigger="desktop"
                  className={`h-9 px-2.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/60 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Audio Studio</span>
                </button>
              )}
            </div>
          )}
          {typeof goHome === 'function' ? (
            <button
              type="button"
              onClick={() => {
                setMobileOverflowOpen(false);
                goHome();
              }}
              aria-label="Go to ProLingo Home"
              title="ProLingo Home"
              data-appbar-home="true"
              className={`flex items-center gap-2 min-w-0 rounded-lg px-1 py-0.5 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <ProLingoLogo className={isMobile ? 'h-7 w-7 rounded-lg shadow-xs' : 'h-9 w-9 rounded-lg shadow-xs'} />
              <div className={`min-w-0 ${isMobile && (bookQaMode || productionBook) ? 'hidden sm:block' : ''}`}>
                <h1 className={`font-bold text-slate-900 dark:text-white leading-tight truncate ${isMobile ? 'text-sm tracking-tight' : ''}`}>
                  ProLingo <span className="hidden md:inline text-xs font-semibold text-indigo-500 dark:text-indigo-400">{APP_VERSION_LABEL}</span>
                </h1>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2 min-w-0" title="ProLingo">
              <ProLingoLogo className={isMobile ? 'h-7 w-7 rounded-lg shadow-xs' : 'h-9 w-9 rounded-lg shadow-xs'} />
              <div className={`min-w-0 ${isMobile && (bookQaMode || productionBook) ? 'hidden sm:block' : ''}`}>
                <h1 className={`font-bold text-slate-900 dark:text-white leading-tight truncate ${isMobile ? 'text-sm tracking-tight' : ''}`}>
                  ProLingo <span className="hidden md:inline text-xs font-semibold text-indigo-500 dark:text-indigo-400">{APP_VERSION_LABEL}</span>
                </h1>
              </div>
            </div>
          )}
        </div>

        {productionBook && <nav aria-label="Environments" className="flex shrink-0 gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900">
          {[['table', 'Table'], ['text', 'Book'], ['legacy', 'Legacy']].map(([target, label]) =>
            <button type="button" key={target} aria-current={mode === target ? 'page' : undefined}
              disabled={isSystemBusy} onClick={() => { setMobileOverflowOpen(false); handleModeSwitch(target); }}
              className={`min-h-8 rounded-md px-1.5 text-[11px] font-semibold md:px-2.5 md:text-xs ${SHARED_CONTROL_TOKENS.focusRing} ${mode === target ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200' : 'text-slate-600 dark:text-slate-300'}`}>{label}</button>)}
        </nav>}
        {productionBook && bookQaMode && <div className="hidden shrink-0 gap-1 md:flex">
          <button type="button" aria-label="Refresh Book library" disabled={bookQaRefreshing || bookQaPending}
            onClick={() => { void onBookQaRefresh?.().catch(() => {}); }}
            className={`h-9 rounded-lg border border-slate-200 px-2 text-slate-600 dark:border-slate-700 dark:text-slate-300 ${SHARED_CONTROL_TOKENS.focusRing}`}><RefreshCcw className="h-3.5 w-3.5" /></button>
          {onOpenBookQaData && <button type="button" onClick={onOpenBookQaData}
            className={`h-9 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200 ${SHARED_CONTROL_TOKENS.focusRing}`}>Book Data</button>}
        </div>}
        {bookQaMode && !productionBook && <div data-book-qa-indicator="true" className="flex min-w-0 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-1 text-[8px] font-black uppercase text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="shrink-0">BOOK QA<span className="hidden sm:inline"> · ISOLATED v2</span></span>
          <span className="hidden lg:inline max-w-36 truncate font-mono font-normal normal-case" title={bookQaDatabaseName}>{bookQaDatabaseName}</span>
          <button type="button" aria-label="Refresh isolated Book QA library" title="Reload persisted Book QA snapshot" disabled={bookQaRefreshing || bookQaPending} onClick={() => { void onBookQaRefresh?.().catch(() => {}); }} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-amber-300 bg-white text-amber-800 disabled:opacity-40 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"><RefreshCcw className={`h-3 w-3 ${bookQaRefreshing ? 'animate-spin' : ''}`}/></button>
          {onOpenBookQaData && <button type="button" onClick={onOpenBookQaData}
            className="min-h-8 md:min-h-9 shrink-0 rounded border border-amber-300 bg-white px-1.5 md:px-2 text-[10px] md:text-[11px] font-semibold normal-case dark:border-amber-800 dark:bg-slate-900">Book Data</button>}
        </div>}

        {/* Desktop Header Tools (preserved intact) */}
        <div className="hidden md:flex flex-1 justify-center min-w-0 px-2">
          {mode === 'text' ? (
            (activeTextDocumentId || (textLibraryCatalog?.rootDocuments?.length || 0) > 0 || (textLibraryCatalog?.collections?.length || 0) > 0) ? (
            <div className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/30 p-1 rounded-lg border border-indigo-200 dark:border-indigo-900 min-w-0 max-w-xl">
              <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-300 ml-1 flex-shrink-0" />
              <select disabled={!activeTextDocumentId} aria-label="Select Book Workspace" aria-busy={textLibraryCommandBusy || undefined} value={activeTextDocumentId || ''} onChange={event => { if (!textLibraryCommandBusy) handleTextLibrarySelectDocument?.(event.target.value); }} className="bg-transparent text-sm font-semibold text-slate-700 dark:text-slate-200 outline-none min-w-0 max-w-64 cursor-pointer disabled:opacity-100 dark:bg-slate-800">
                {(textLibraryCatalog?.rootDocuments || []).length > 0 && <optgroup label="Library Root">{textLibraryCatalog.rootDocuments.map(document => <option key={document.id} value={document.id}>{document.title}</option>)}</optgroup>}
                {(textLibraryCatalog?.collections || []).map(collection => <optgroup key={collection.id} label={collection.title}>{(collection.documents || []).map(document => <option key={document.id} value={document.id}>{document.title}</option>)}</optgroup>)}
              </select>
              {activeTextDocument && <span className="hidden lg:inline-flex text-[9px] font-black px-2 py-1 rounded bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900 whitespace-nowrap">{getTextWorkspaceBadge(activeTextDocument)}</span>}
            </div>
            ) : null
          ) : mode === 'table' ? (
            <>
              <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 p-1 rounded-lg border border-slate-200/90 dark:border-slate-700/80 flex-shrink min-w-0 max-w-full overflow-hidden">
                <Database className="w-4 h-4 text-slate-400 dark:text-slate-400 ml-1 flex-shrink-0" />
                <div className="flex items-center flex-shrink min-w-0">
                  <select disabled={isSystemBusy} aria-label="Load saved deck" className={`bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 outline-none w-20 lg:w-40 xl:w-52 cursor-pointer flex-shrink min-w-0 dark:bg-slate-800 ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`} onChange={handleLoadDeck} value={selectedDeckId}>
                    <option value="" disabled>Load Saved...</option>
                    {Object.keys(savedDecks).map(name => <option key={name} value={name}>{name}</option>)}
                  </select>
                  {selectedDeckId && <button type="button" aria-label="Delete this deck" disabled={isSystemBusy} onClick={handleDeleteDeckInit} className={`p-1 hover:bg-red-100 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 rounded transition flex-shrink-0 ${SHARED_CONTROL_TOKENS.focusRing} ${isSystemBusy ? 'cursor-not-allowed opacity-50 pointer-events-none' : ''}`} title="Delete this deck"><Trash2 className="w-3.5 h-3.5" /></button>}
                </div>
                <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700 mx-1 flex-shrink-0"></div>
                <input disabled={isSystemBusy} aria-label="Deck name" className="bg-transparent text-xs w-20 lg:w-32 xl:w-44 outline-none disabled:opacity-50 flex-shrink min-w-0 text-slate-800 dark:text-slate-100 placeholder:text-slate-400" placeholder="Deck name" value={currentDeckName} onChange={(e) => setCurrentDeckName(e.target.value)} />
                <button type="button" aria-label="Save draft to cache" disabled={isSystemBusy} onClick={handleSaveDeck} className={`p-1 hover:bg-white dark:hover:bg-slate-700 text-emerald-600 dark:text-emerald-400 rounded flex-shrink-0 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${isSystemBusy ? 'cursor-not-allowed opacity-50 pointer-events-none' : ''}`} title="Save Draft to Cache"><Save className="w-4 h-4" /></button>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0 ml-1.5">
                <span className={`hidden lg:inline-flex px-2 py-1 rounded-md border text-[10px] font-semibold whitespace-nowrap ${isCsvDirty ? 'border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300' : 'border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'}`}>{isCsvDirty ? `CSV +${csvChangeSummary.added} ~${csvChangeSummary.modified} -${csvChangeSummary.deleted}` : 'No CSV changes'}</span>
                <button type="button" aria-label="Save updated CSV" disabled={isSystemBusy || !isCsvDirty} onClick={saveUpdatedCSV} className={`h-8 w-8 inline-flex items-center justify-center rounded-lg border flex-shrink-0 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${isCsvDirty ? 'border-amber-200 text-amber-700 bg-amber-50/70 hover:bg-amber-100/70 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300 dark:hover:bg-amber-950/60' : 'border-slate-200 text-slate-400 dark:border-slate-800 dark:text-slate-600'} ${(isSystemBusy || !isCsvDirty) ? 'cursor-not-allowed opacity-60' : ''}`} title="Save Updated CSV"><FileDown className="w-4 h-4" /></button>
              </div>
            </>
          ) : null}
        </div>

        {/* Desktop Shell Utilities: Consistent Theme across Table, Book, and Legacy */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0" data-desktop-appbar-utilities="true">
          <ThemeToggle compact theme={theme} setTheme={setTheme} />
        </div>

        {/* v5.11.6: technical controls moved to SYSTEM. Keep file pickers mounted for all layouts. */}
        {!bookQaMode && (!productionBook || mode === 'table') && <div className="hidden">
          <input type="file" ref={folderInputRef} webkitdirectory="" directory="" multiple onChange={handleFolderSelect} />
          <input type="file" ref={audioZipInputRef} accept=".zip,application/zip,application/x-zip-compressed" multiple onChange={handleAudioZipSelect} />
          <input type="file" ref={sourceInputRef} accept=".csv,.tsv,.txt" onChange={handleSourceUpload} />
          <input type="file" ref={fullPackInputRef} accept=".csv,.tsv,.txt" multiple onChange={handleFullPackUpload} />
        </div>}
        {/* Keep this single CSV picker mounted, including on mobile where SidebarShell returns null. */}
        {!bookQaMode && (!productionBook || mode === 'table') && <input type="file" data-csv-import-input="true" className="sr-only" tabIndex={-1} ref={csvInputRef} accept=".csv,.tsv,.txt" onChange={handleCSVUpload} />}

        {/* Mobile Compact Application Navigation (E1 / A4-UI1) */}
        <div className="md:hidden ml-auto flex items-center gap-1 flex-shrink-0" data-mobile-appbar-actions="true">
          {bookQaMode ? (
            typeof onToggleBookQaQuickAudio === 'function' && (
              <button
                type="button"
                onClick={() => {
                  setMobileOverflowOpen(false);
                  onToggleBookQaQuickAudio();
                }}
                aria-label={bookQaQuickAudioSpeedLabel === 'Choose audio' ? 'Quick Audio — Choose audio' : `Quick Audio (${bookQaQuickAudioSpeedLabel})`}
                title={bookQaQuickAudioSpeedLabel === 'Choose audio' ? 'Choose audio' : `Quick Audio (${bookQaQuickAudioSpeedLabel})`}
                aria-expanded={bookQaQuickAudioOpen}
                data-book-qa-quick-audio-trigger="mobile"
                className={`h-9 max-w-[74px] px-2 rounded-lg border inline-flex items-center justify-center gap-1 text-[11px] font-bold transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
                  bookQaQuickAudioOpen
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-xs'
                    : 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200'
                }`}
              >
                <Volume2 aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-mono">{bookQaQuickAudioSpeedLabel === 'Choose audio' ? 'Audio' : bookQaQuickAudioSpeedLabel}</span>
              </button>
            )
          ) : !productionBook ? (
            <button
              type="button"
              disabled={isSystemBusy || uatTable}
              onClick={() => {
                setMobileOverflowOpen(false);
                const targetMode = mode === 'table' ? 'text' : 'table';
                handleModeSwitch?.(targetMode);
                if (mobileTab !== 'player') handleMobileTabSwitch?.('player');
              }}
              className={`h-9 px-2.5 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-200 inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none disabled:opacity-50 disabled:cursor-not-allowed ${SHARED_CONTROL_TOKENS.focusRing}`}
              title={uatTable ? 'Use UAT tabs to leave Table' : `Switch to ${mode === 'table' ? 'Text' : 'Table'}`}
              aria-label={`Switch to ${mode === 'table' ? 'Text' : 'Table'} mode`}
              data-mobile-mode-switch="true"
            >
              {mode === 'table' ? <FileText aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" /> : <Table2 aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />}
              <span>{mode === 'table' ? 'Text' : 'Table'}</span>
            </button>
          ) : null}

          {workspaceControls && <button
            type="button"
            onClick={() => {
              setMobileOverflowOpen(false);
              const nextTab = mobileTab === 'tools' ? 'player' : 'tools';
              handleMobileTabSwitch?.(nextTab);
            }}
            className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
              mobileTab === 'tools'
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                : 'bg-slate-50/90 dark:bg-slate-800/90 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-200'
            }`}
            title={mobileTab === 'tools' ? 'Close Controls' : 'Open Controls'}
            aria-label={mobileTab === 'tools' ? 'Close Controls' : 'Open Controls'}
            aria-pressed={mobileTab === 'tools'}
            data-mobile-controls-toggle="true"
          >
            {mobileTab === 'tools' ? <X aria-hidden="true" className="w-4 h-4" /> : <Settings aria-hidden="true" className="w-4 h-4" />}
          </button>}

          <div className="relative">
            <button
              ref={overflowTriggerRef}
              type="button"
              onClick={toggleMobileOverflow}
              aria-label="More app options"
              aria-expanded={overflowMenuOpen}
              aria-haspopup="menu"
              data-mobile-appbar-overflow="true"
              className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
                overflowMenuOpen
                  ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                  : 'border-slate-200/90 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <MoreVertical aria-hidden="true" className="w-4 h-4" />
            </button>

            {overflowMenuOpen && createPortal(
              <>
                <button
                  type="button"
                  aria-label="Close app menu"
                  tabIndex={-1}
                  onClick={() => setMobileOverflowOpen(false)}
                  className="fixed inset-0 z-[70] bg-slate-950/20"
                />
                <div
                  ref={overflowPanelRef}
                  tabIndex={-1}
                  role="menu"
                  aria-label="Application options"
                  data-mobile-appbar-overflow-menu="true"
                  onKeyDown={handleOverflowMenuKeyDown}
                  className="fixed right-2.5 top-[50px] z-[75] w-56 max-h-[calc(100dvh-58px)] overflow-y-auto overscroll-contain rounded-xl border border-slate-200/95 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-xl space-y-2 text-left"
                >
                  {typeof setTheme === 'function' && (
                    <div className="space-y-1 px-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Theme
                      </span>
                      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 p-0.5">
                        {[
                          { id: 'light', label: 'Light', icon: Sun },
                          { id: 'system', label: 'Auto', icon: Monitor },
                          { id: 'dark', label: 'Dark', icon: Moon }
                        ].map(item => {
                          const active = theme === item.id;
                          const ThemeIcon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitemradio"
                              aria-checked={active}
                              onClick={() => setTheme(item.id)}
                              className={`min-h-8 rounded-md px-1.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                                active
                                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <ThemeIcon aria-hidden="true" className="w-3 h-3 shrink-0" />
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {bookQaMode ? (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5">
                      {typeof onOpenBookQaAudioStudio === 'function' && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMobileOverflowOpen(false);
                              onOpenBookQaAudioStudio('workspace');
                            }}
                            className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                          >
                            <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                            <span>Audio Control Center</span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMobileOverflowOpen(false);
                              onOpenBookQaAudioStudio('library');
                            }}
                            className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                          >
                            <Library aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                            <span>Audio Library</span>
                          </button>
                        </>
                      )}
                      {typeof onOpenBookQaData === 'function' && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMobileOverflowOpen(false);
                            onOpenBookQaData();
                          }}
                          className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                        >
                          <Database aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                          <span>Book Data</span>
                        </button>
                      )}
                    </div>
                  ) : workspaceControls && typeof setSidebarSection === 'function' && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => openMobileToolsSection(mode === 'text' ? 'audio' : 'player')}
                        className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                        <span>{mode === 'text' ? 'Audio & Voices' : 'Player Controls'}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => openMobileToolsSection('system')}
                        className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <Settings aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>System &amp; Diagnostics</span>
                      </button>
                    </div>
                  )}

                  {typeof goHome === 'function' && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMobileOverflowOpen(false);
                          goHome();
                        }}
                        className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <Home aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>Home</span>
                      </button>
                    </div>
                  )}
                </div>
              </>, document.body
            )}
          </div>
        </div>
      </div>

      {uatTabSlot}
      {/* 2. TABLE WORKSPACE TABS (Mobile). Utility navigation lives behind Controls. */}
      {isMobile && mode === 'table' && mobileTab === 'player' && (
        <>
          {renderWorkspaceTabs(true)}
          {tableViewMode === 'study' && (
            <div className="border-b border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-2 pb-2" data-mobile-study-anchor="true">
              <button type="button" onClick={() => setMobileStudyQueueExpanded(value => !value)} className="w-full min-h-10 rounded-lg border border-indigo-200/80 dark:border-indigo-900/80 bg-indigo-50/60 dark:bg-indigo-950/30 px-3 flex items-center gap-2 text-indigo-700 dark:text-indigo-300" aria-expanded={studyQueueDrawerOpen}>
                <ListPlus className="w-4 h-4" />
                <span className="text-xs font-semibold flex-1 text-left">Study · Add queue</span>
                {studyQueueDrawerOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {studyQueueDrawerOpen && (
                <div className="mt-2 flex items-center gap-2" data-mobile-study-add-queue="true">
                  <input disabled={isSystemBusy} value={rangeInput} onChange={event => setRangeInput?.(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') handleRangeAdd?.(); }} placeholder="e.g. 1-10, 15, 22-30" className="min-h-10 flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-indigo-400 disabled:opacity-50" />
                  <button type="button" disabled={isSystemBusy || !String(rangeInput || '').trim()} onClick={() => handleRangeAdd?.()} className="min-h-10 px-3 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-40">Add</button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </header>
  );
};

export default Header;
