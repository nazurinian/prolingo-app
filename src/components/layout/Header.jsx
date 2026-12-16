import { useNavigationLayer, useViewDestination } from '../../services/navigation/appNavigation.js';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { APP_VERSION_LABEL } from '../../constants/appMetadata';
import { getTextWorkspaceBadge } from '../../domain/text/textWorkspaceTaxonomyDomain';
import {
  PanelLeftClose, PanelLeftOpen, Database, Save, FileDown,
  Settings, FileText, Table2, ChevronDown, ChevronUp, ListPlus,
  MoreVertical, Sun, Moon, Monitor, Home, SlidersHorizontal, X, RefreshCcw,
  Library, BookOpen, AlignLeft
} from 'lucide-react';
import ProLingoLogo from '../common/ProLingoLogo.jsx';
import StartupPreferenceControl from '../common/StartupPreferenceControl.jsx';
import {
  OVERLAY_SOURCES,
  announcePresentationOverlayOpen,
  subscribeOtherPresentationOverlayOpen
} from '../text/presentation/sharedOverlayCoordinator';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus';
import { SHARED_CONTROL_TOKENS, resolveWorkspaceTypeTone } from '../text/presentation/sharedDesignTokens';

const THEME_ITEMS = Object.freeze([
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'system', label: 'Auto', icon: Monitor },
  { id: 'dark', label: 'Dark', icon: Moon }
]);

/**
 * Shared Presentation AppBar for Desktop & Mobile (FPM-05A).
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
  onOpenTableData = null,
  tablePendingFolderCount = 0,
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
  onOpenBookQaAudioStudio = null
}) => {
  const [mobileStudyQueueExpanded, setMobileStudyQueueExpanded] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const desktopSettingsTriggerRef = useRef(null);
  const mobileOverflowTriggerRef = useRef(null);
  const overflowPanelRef = useRef(null);

  const studyQueueDrawerOpen = Boolean(
    isMobile && mode === 'table' && tableViewMode === 'study' && mobileTab === 'player' && mobileStudyQueueExpanded
  );
  useViewDestination('study', () => setMobileStudyQueueExpanded(true),
    isMobile && mode === 'table' && tableViewMode === 'study' && mobileTab === 'player');
  useNavigationLayer(studyQueueDrawerOpen, () => setMobileStudyQueueExpanded(false), 'study');

  const workspaceControls = !productionBook || mode === 'table' || bookQaMode;

  useEffect(() => (
    subscribeOtherPresentationOverlayOpen(OVERLAY_SOURCES.APPBAR_OVERFLOW, () => {
      setOverflowOpen(false);
    })
  ), []);

  useEffect(() => {
    setOverflowOpen(false);
  }, [isMobile]);

  usePresentationOverlayFocus({
    open: overflowOpen,
    kind: 'overflow',
    panelRef: overflowPanelRef,
    onClose: () => setOverflowOpen(false),
    returnFocus: () => (isMobile ? mobileOverflowTriggerRef.current : desktopSettingsTriggerRef.current)
  });

  const toggleOverflow = () => {
    if (!overflowOpen) announcePresentationOverlayOpen(OVERLAY_SOURCES.APPBAR_OVERFLOW);
    setOverflowOpen(prev => !prev);
  };

  const openMobileToolsSection = section => {
    setOverflowOpen(false);
    setSidebarSection?.(section);
    if (mobileTab !== 'tools') {
      handleMobileTabSwitch?.('tools');
    }
  };

  const handleOverflowMenuKeyDown = event => {
    const panel = overflowPanelRef.current;
    if (!panel) return;
    if (event.target?.tagName === 'SELECT') return;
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

  const hasBookWorkspace = Boolean(
    activeTextDocumentId
    || (textLibraryCatalog?.rootDocuments?.length || 0) > 0
    || (textLibraryCatalog?.collections?.length || 0) > 0
  );

  return (
    <header
      data-app-header="true"
      className={`z-50 transition-transform duration-300 ${
        isMobile
          ? 'fixed top-0 left-0 right-0 w-full border-b border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-xs'
          : 'sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800 shadow-xs'
      } ${isMobile && !showAppBar ? '-translate-y-full' : 'translate-y-0'}`}
    >
      {/* 1. PRIMARY TITLE BAR (48px Mobile, 64px Desktop) */}
      <div className={`flex items-center justify-between min-w-0 ${isMobile ? 'h-12 px-2 gap-1.5' : 'h-16 px-3 gap-2.5 lg:gap-3'}`}>
        {/* Stable Left Identity Anchor (Logo never shifts when Sidebar toggles) */}
        <div className="flex items-center gap-1.5 md:gap-2 min-w-0 shrink-0">
          {!isMobile && workspaceControls && (
            <button
              type="button"
              data-sidebar-trigger="true"
              aria-expanded={isSidebarOpen}
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              aria-label={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              title={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className={`h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              {isSidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
            </button>
          )}

          {typeof goHome === 'function' ? (
            <button
              type="button"
              onClick={() => {
                goHome();
              }}
              aria-label="Go to ProLingo Home"
              title="ProLingo Home"
              data-appbar-home="true"
              className={`flex items-center gap-2 min-w-0 rounded-lg px-1 py-0.5 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-colors shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <ProLingoLogo className={isMobile ? 'h-7 w-7 rounded-lg shadow-xs' : 'h-8 w-8 rounded-lg shadow-xs'} />
              <div className={`min-w-0 ${isMobile && !productionBook && bookQaMode ? 'hidden sm:block' : ''}`}>
                <h1 className={`font-extrabold text-slate-900 dark:text-white leading-tight truncate ${isMobile ? 'text-sm tracking-tight' : 'text-sm lg:text-base tracking-tight'}`}>
                  ProLingo{' '}
                  <span className="hidden xl:inline text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                    {APP_VERSION_LABEL}
                  </span>
                </h1>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2 min-w-0 shrink-0" title="ProLingo">
              <ProLingoLogo className={isMobile ? 'h-7 w-7 rounded-lg shadow-xs' : 'h-8 w-8 rounded-lg shadow-xs'} />
              <div className={`min-w-0 ${isMobile && !productionBook && bookQaMode ? 'hidden sm:block' : ''}`}>
                <h1 className={`font-extrabold text-slate-900 dark:text-white leading-tight truncate ${isMobile ? 'text-sm tracking-tight' : 'text-sm lg:text-base tracking-tight'}`}>
                  ProLingo{' '}
                  <span className="hidden xl:inline text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                    {APP_VERSION_LABEL}
                  </span>
                </h1>
              </div>
            </div>
          )}

          {/* Primary ENV Switcher (Table & Book; Legacy lives in Settings / Landing) */}
          {productionBook && (
            <nav
              aria-label="Environments"
              className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200/90 bg-slate-100/80 p-0.5 dark:border-slate-700/90 dark:bg-slate-800/80"
            >
              {[['table', 'Table'], ['text', 'Book']].map(([target, label]) => (
                <button
                  type="button"
                  key={target}
                  aria-current={mode === target ? 'page' : undefined}
                  disabled={isSystemBusy}
                  onClick={() => {
                    handleModeSwitch(target);
                  }}
                  className={`min-h-8 rounded-md px-2 text-[11px] font-semibold md:px-2.5 md:text-xs transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing} ${
                    mode === target
                      ? 'bg-white text-indigo-700 shadow-xs dark:bg-slate-700 dark:text-indigo-200'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
              {mode === 'legacy' && (
                <span
                  aria-current="page"
                  className="min-h-8 inline-flex items-center rounded-md bg-white dark:bg-slate-700 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-xs"
                >
                  Legacy
                </span>
              )}
            </nav>
          )}
        </div>

        {/* Isolated Book QA Indicator (preserved for isolated UAT builds) */}
        {bookQaMode && !productionBook && (
          <div data-book-qa-indicator="true" className="flex min-w-0 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-1 text-[8px] font-black uppercase text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="shrink-0">BOOK QA<span className="hidden sm:inline"> · ISOLATED v2</span></span>
            <span className="hidden lg:inline max-w-36 truncate font-mono font-normal normal-case" title={bookQaDatabaseName}>{bookQaDatabaseName}</span>
            <button type="button" aria-label="Refresh isolated Book QA library" title="Reload persisted Book QA snapshot" disabled={bookQaRefreshing || bookQaPending} onClick={() => { void onBookQaRefresh?.().catch(() => {}); }} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-amber-300 bg-white text-amber-800 disabled:opacity-40 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"><RefreshCcw className={`h-3 w-3 ${bookQaRefreshing ? 'animate-spin' : ''}`}/></button>
            {onOpenBookQaData && (
              <button type="button" onClick={() => onOpenBookQaData()} className="min-h-8 md:min-h-9 shrink-0 rounded border border-amber-300 bg-white px-1.5 md:px-2 text-[10px] md:text-[11px] font-semibold normal-case dark:border-amber-800 dark:bg-slate-900">
                Book Data
              </button>
            )}
          </div>
        )}

        {/* Desktop Center Context Selector (Unified neutral grammar for Book & Table) */}
        <div className="hidden md:flex flex-1 items-center justify-center min-w-0 px-1">
          {mode === 'text' ? (
            hasBookWorkspace ? (() => {
              const wsTone = resolveWorkspaceTypeTone(activeTextDocument?.documentType);
              return (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/80 px-2 py-1 min-w-0 max-w-md">
                <BookOpen aria-hidden="true" className={`w-3.5 h-3.5 shrink-0 ${wsTone.icon}`} />
                <select
                  disabled={!activeTextDocumentId}
                  aria-label="Select Book Workspace"
                  aria-busy={textLibraryCommandBusy || undefined}
                  value={activeTextDocumentId || ''}
                  onChange={event => {
                    if (!textLibraryCommandBusy) handleTextLibrarySelectDocument?.(event.target.value);
                  }}
                  className="bg-transparent [color-scheme:light] dark:[color-scheme:dark] text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none min-w-0 flex-1 max-w-60 cursor-pointer truncate disabled:opacity-100"
                >
                  {(textLibraryCatalog?.rootDocuments || []).length > 0 && (
                    <optgroup label="Library Root" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">
                      {textLibraryCatalog.rootDocuments.map(document => (
                        <option key={document.id} value={document.id} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">{document.title}</option>
                      ))}
                    </optgroup>
                  )}
                  {(textLibraryCatalog?.collections || []).map(collection => (
                    <optgroup key={collection.id} label={collection.title} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">
                      {(collection.documents || []).map(document => (
                        <option key={document.id} value={document.id} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">{document.title}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {activeTextDocument && (
                  <span className={`hidden xl:inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${wsTone.border} ${wsTone.badge}`}>
                    {getTextWorkspaceBadge(activeTextDocument)}
                  </span>
                )}
              </div>
              );
            })() : null
          ) : mode === 'table' ? (
            <div className="flex items-center gap-1.5 min-w-0 max-w-full">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/80 px-2 py-1 flex-shrink min-w-0 max-w-full overflow-hidden">
                <Database aria-hidden="true" className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  disabled={isSystemBusy}
                  aria-label="Load saved deck"
                  className={`bg-transparent [color-scheme:light] dark:[color-scheme:dark] text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none w-24 lg:w-36 xl:w-44 cursor-pointer flex-shrink min-w-0 truncate ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}
                  onChange={handleLoadDeck}
                  value={selectedDeckId}
                >
                  <option value="" disabled className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">Saved decks...</option>
                  {Object.keys(savedDecks).map(name => <option key={name} value={name} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">{name}</option>)}
                </select>
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />
                <input
                  disabled={isSystemBusy}
                  aria-label="Deck name"
                  className="bg-transparent text-xs w-20 lg:w-28 xl:w-36 outline-none disabled:opacity-50 flex-shrink min-w-0 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                  placeholder="Deck name"
                  value={currentDeckName}
                  onChange={e => setCurrentDeckName(e.target.value)}
                />
                <button
                  type="button"
                  aria-label="Save deck"
                  disabled={isSystemBusy}
                  onClick={handleSaveDeck}
                  title="Save deck"
                  className={`h-7 w-7 inline-flex items-center justify-center rounded-md text-emerald-600 dark:text-emerald-400 hover:bg-white dark:hover:bg-slate-700 shrink-0 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${isSystemBusy ? 'cursor-not-allowed opacity-50 pointer-events-none' : ''}`}
                >
                  <Save className="w-3.5 h-3.5" />
                </button>
              </div>
              {isCsvDirty && (
                <div className="flex items-center gap-1 shrink-0">
                  <span className="hidden xl:inline-flex rounded-md border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                    CSV +{csvChangeSummary.added} ~{csvChangeSummary.modified} -{csvChangeSummary.deleted}
                  </span>
                  <button
                    type="button"
                    aria-label="Save updated CSV"
                    disabled={isSystemBusy}
                    onClick={saveUpdatedCSV}
                    title="Export updated CSV"
                    className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 shrink-0 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <FileDown className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Desktop Right Utilities: Context Data Manager + Compact Settings Popover */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0" data-desktop-appbar-utilities="true">
          {productionBook && bookQaMode && (
            <>
              <button
                type="button"
                aria-label="Refresh Book library"
                title="Refresh Book library"
                disabled={bookQaRefreshing || bookQaPending}
                onClick={() => { void onBookQaRefresh?.().catch(() => {}); }}
                className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 transition-colors disabled:opacity-40 ${SHARED_CONTROL_TOKENS.focusRing}`}
              >
                <RefreshCcw className={`h-3.5 w-3.5 ${bookQaRefreshing ? 'animate-spin' : ''}`} />
              </button>
              {onOpenBookQaData && (
                <button
                  type="button"
                  data-book-data-trigger="true"
                  onClick={() => onOpenBookQaData()}
                  className={`h-9 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors whitespace-nowrap ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Book Data
                </button>
              )}
            </>
          )}

          {mode === 'table' && typeof onOpenTableData === 'function' && (
            <button
              type="button"
              data-table-data-trigger="true"
              onClick={() => onOpenTableData()}
              className={`h-9 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/80 px-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors whitespace-nowrap ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <span>Table Data</span>
              {tablePendingFolderCount > 0 && (
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-label={`${tablePendingFolderCount} pending folder recordings`} />
              )}
            </button>
          )}

          <button
            ref={desktopSettingsTriggerRef}
            type="button"
            onClick={toggleOverflow}
            aria-label="Application settings"
            title="Settings (Theme & Startup)"
            aria-expanded={overflowOpen}
            aria-haspopup="menu"
            data-desktop-settings-trigger="true"
            className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
              overflowOpen
                ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                : 'border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <Settings aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>

        {/* Hidden file pickers kept mounted for all layouts */}
        {!bookQaMode && (!productionBook || mode === 'table') && (
          <div className="hidden">
            <input type="file" ref={folderInputRef} webkitdirectory="" directory="" multiple onChange={handleFolderSelect} />
            <input type="file" ref={audioZipInputRef} accept=".zip,application/zip,application/x-zip-compressed" multiple onChange={handleAudioZipSelect} />
            <input type="file" ref={sourceInputRef} accept=".csv,.tsv,.txt" onChange={handleSourceUpload} />
            <input type="file" ref={fullPackInputRef} accept=".csv,.tsv,.txt" multiple onChange={handleFullPackUpload} />
          </div>
        )}
        {!bookQaMode && (!productionBook || mode === 'table') && (
          <input type="file" data-csv-import-input="true" className="sr-only" tabIndex={-1} ref={csvInputRef} accept=".csv,.tsv,.txt" onChange={handleCSVUpload} />
        )}

        {/* Mobile Compact Application Actions (Quick Audio is a floating circular button in Book body) */}
        <div className="md:hidden ml-auto flex items-center gap-1 flex-shrink-0" data-mobile-appbar-actions="true">
          {!productionBook && !bookQaMode && (
            <button
              type="button"
              disabled={isSystemBusy || uatTable}
              onClick={() => {
                const targetMode = mode === 'table' ? 'text' : 'table';
                handleModeSwitch?.(targetMode);
              }}
              className={`h-9 px-2.5 rounded-lg border border-slate-200/90 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
              title={uatTable ? 'Use UAT tabs to leave Table' : `Switch to ${mode === 'table' ? 'Text' : 'Table'}`}
              aria-label={`Switch to ${mode === 'table' ? 'Text' : 'Table'} mode`}
              data-mobile-mode-switch="true"
            >
              {mode === 'table' ? <FileText aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" /> : <Table2 aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />}
              <span>{mode === 'table' ? 'Text' : 'Table'}</span>
            </button>
          )}

          {workspaceControls && (
            <button
              type="button"
              onClick={() => {
                setOverflowOpen(false);
                const nextTab = mobileTab === 'tools' ? 'player' : 'tools';
                handleMobileTabSwitch?.(nextTab);
              }}
              className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
                mobileTab === 'tools'
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                  : 'bg-slate-50/90 dark:bg-slate-800/90 border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700'
              }`}
              title={mobileTab === 'tools' ? 'Close Controls' : 'Open Controls'}
              aria-label={mobileTab === 'tools' ? 'Close Controls' : 'Open Controls'}
              aria-pressed={mobileTab === 'tools'}
              data-mobile-controls-toggle="true"
            >
              {mobileTab === 'tools' ? <X aria-hidden="true" className="w-4 h-4" /> : <SlidersHorizontal aria-hidden="true" className="w-4 h-4" />}
            </button>
          )}

          <button
            ref={mobileOverflowTriggerRef}
            type="button"
            onClick={toggleOverflow}
            aria-label="More app options"
            aria-expanded={overflowOpen}
            aria-haspopup="menu"
            data-mobile-appbar-overflow="true"
            className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center transition-colors motion-reduce:transition-none ${SHARED_CONTROL_TOKENS.focusRing} ${
              overflowOpen
                ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/90 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                : 'border-slate-200/90 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <MoreVertical aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Shared Settings & App Options Popover (Desktop & Mobile) */}
      {overflowOpen && typeof document !== 'undefined' && createPortal(
        <>
          <button
            type="button"
            aria-label="Close settings menu"
            tabIndex={-1}
            onClick={() => setOverflowOpen(false)}
            className="fixed inset-0 z-[70] bg-slate-950/20"
          />
          <div
            ref={overflowPanelRef}
            tabIndex={-1}
            role="menu"
            aria-label="Application settings"
            data-appbar-settings-popover={isMobile ? 'mobile' : 'desktop'}
            data-mobile-appbar-overflow-menu={isMobile ? 'true' : undefined}
            onKeyDown={handleOverflowMenuKeyDown}
            className={`fixed z-[75] w-64 max-w-[calc(100vw-1.25rem)] overflow-y-auto overscroll-contain rounded-xl border border-slate-200/95 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 shadow-xl space-y-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/75 ${
              isMobile
                ? 'right-2.5 top-[52px] max-h-[calc(100dvh-60px)]'
                : 'right-3 top-[68px] max-h-[calc(100dvh-80px)]'
            }`}
          >
            {typeof setTheme === 'function' && (
              <div className="space-y-1 px-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Theme
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/90 p-0.5">
                  {THEME_ITEMS.map(item => {
                    const active = theme === item.id;
                    const ThemeIcon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        data-theme-option={item.id}
                        onClick={() => setTheme(item.id)}
                        className={`min-h-8 rounded-md px-1.5 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                          active
                            ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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

            <div className="border-t border-slate-100 dark:border-slate-800 pt-2 px-0.5">
              <StartupPreferenceControl compact showDescription={!isMobile} />
            </div>

            {bookQaMode && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5">
                {typeof onOpenBookQaAudioStudio === 'function' && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOverflowOpen(false);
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
                        setOverflowOpen(false);
                        onOpenBookQaAudioStudio('library');
                      }}
                      className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <Library aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                      <span>Audio Library</span>
                    </button>
                  </>
                )}
                {isMobile && typeof onOpenBookQaData === 'function' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenBookQaData();
                    }}
                    className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Database aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>Book Data</span>
                  </button>
                )}
              </div>
            )}

            {isMobile && mode === 'table' && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5">
                {typeof onOpenTableData === 'function' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenTableData();
                    }}
                    className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Database aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300 shrink-0" />
                    <span>Table Data Manager</span>
                  </button>
                )}
                {typeof setSidebarSection === 'function' && (
                  <>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => openMobileToolsSection('player')}
                      className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <SlidersHorizontal aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>Player Controls</span>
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
                  </>
                )}
              </div>
            )}

            {(productionBook || typeof goHome === 'function') && (
              <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 space-y-0.5">
                {productionBook && mode !== 'legacy' && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isSystemBusy}
                    onClick={() => {
                      handleModeSwitch('legacy');
                    }}
                    className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <AlignLeft aria-hidden="true" className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Legacy</span>
                    </span>
                    <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">Coming soon</span>
                  </button>
                )}
                {typeof goHome === 'function' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      goHome();
                    }}
                    className={`w-full min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Home aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>Home</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </>,
        document.body
      )}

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
