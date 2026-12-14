import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen, CheckSquare, Database, Download, FileArchive, FileDown,
  FolderCheck, FolderOpen, HardDrive, History, Info, Layers, Link2,
  Pencil, Plus, RotateCcw, Save, Sparkles, Square, Trash2, Upload, Volume2, X
} from 'lucide-react';
import { V510_SOURCE_KEYS, V510_SOURCE_LABELS } from '../../constants/datasetConstants';
import { getStableAudioIdentity, getVocabIdentity } from '../../utils/audioUtils';
import DataFormatGuide from '../controls/DataFormatGuide.jsx';
import StorageMonitorSection from '../common/StorageMonitorSection.jsx';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const TABS = Object.freeze([
  { id: 'library', label: 'Library', icon: Database },
  { id: 'import', label: 'Import & Export', icon: Upload },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'demo', label: 'Demo', icon: Sparkles },
  { id: 'info', label: 'Information', icon: Info }
]);

const formatBytes = value => {
  const bytes = Number(value || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const PAGE_SIZE = 30;

export default function TableDataManagerModal({
  open,
  initialTab = 'library',
  onClose,
  tableData,
  savedDecks = {},
  selectedDeckId = '',
  currentDeckName = '',
  setCurrentDeckName,
  handleSaveDeck,
  isSystemBusy = false,
  playlist = [],
  tableViewMode = 'master',
  isCsvDirty = false,
  csvChangeSummary = { added: 0, modified: 0, deleted: 0, total: 0 },
  saveUpdatedCSV,
  setIsChangeReviewOpen,
  undoStack = [],
  undoLastDataChange,
  isMultiSourceMode = false,
  dirtySourceKeys = [],
  sourcePack = {},
  sourceDiagnostics = {},
  sourceChangeSummaries = {},
  openFullPackPicker,
  openSourcePicker,
  removeSourceLayer,
  saveUpdatedSource,
  exportMergedDataset,
  folderInputRef = null,
  lastDraftAutoSaveAt = null
}) {
  const panelRef = useRef(null);
  const [activeTab, setActiveTab] = useState(initialTab || 'library');
  const [audioFilter, setAudioFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [pageOffset, setPageOffset] = useState(0);

  useEffect(() => {
    if (open) {
      setActiveTab(TABS.some(t => t.id === initialTab) ? initialTab : 'library');
      setSelectedIds([]);
      setPageOffset(0);
    }
  }, [open, initialTab]);

  usePresentationOverlayFocus({
    open,
    kind: 'data',
    panelRef,
    onClose,
    returnFocus: () => document.querySelector('[data-table-data-trigger]')
  });

  const structuredRows = useMemo(() => (Array.isArray(playlist) ? playlist.filter(row => row?.isStructured) : []), [playlist]);
  const activeDatasetKeys = useMemo(() => {
    const vocabIds = new Set();
    const mapPrefixes = new Set();
    for (const row of structuredRows) {
      const vid = String(getVocabIdentity(row) || '').trim();
      if (vid) vocabIds.add(vid);
      const stable = String(getStableAudioIdentity(row) || '').trim();
      if (stable) mapPrefixes.add(`${stable}_`);
    }
    return { vocabIds, mapPrefixes };
  }, [structuredRows]);

  const legacyMatchIdSet = useMemo(() => new Set(
    (tableData?.legacyMatches || []).map(v => v?.stagingId).filter(Boolean)
  ), [tableData?.legacyMatches]);

  const categorizedRetained = useMemo(() => {
    const rows = Array.isArray(tableData?.retained) ? tableData.retained : [];
    return rows.map(row => {
      const isGenerated = Boolean(row?.publication);
      const mapKey = String(row?.mapKey || '');
      const vocabId = String(row?.vocabId || '').trim();
      const matchesActive = isGenerated
        ? Boolean(
          (vocabId && activeDatasetKeys.vocabIds.has(vocabId))
          || [...activeDatasetKeys.mapPrefixes].some(prefix => mapKey.startsWith(prefix))
        )
        : legacyMatchIdSet.has(row.id);
      const category = !isGenerated
        ? 'legacy'
        : matchesActive
          ? 'active'
          : 'other';
      return { row, isGenerated, matchesActive, category };
    });
  }, [tableData?.retained, activeDatasetKeys, legacyMatchIdSet]);

  const audioCounts = useMemo(() => {
    let active = 0;
    let other = 0;
    let legacy = 0;
    let totalBytes = 0;
    for (const entry of categorizedRetained) {
      if (entry.category === 'active') active += 1;
      else if (entry.category === 'legacy') legacy += 1;
      else other += 1;
      totalBytes += Number(entry.row?.size || 0);
    }
    return { all: categorizedRetained.length, active, other, legacy, totalBytes };
  }, [categorizedRetained]);

  const filteredRetained = useMemo(() => (
    audioFilter === 'all'
      ? categorizedRetained
      : categorizedRetained.filter(entry => entry.category === audioFilter)
  ), [categorizedRetained, audioFilter]);

  const pagedRetained = useMemo(
    () => filteredRetained.slice(pageOffset, pageOffset + PAGE_SIZE),
    [filteredRetained, pageOffset]
  );

  const selectedRows = useMemo(
    () => pagedRetained.filter(entry => selectedIds.includes(entry.row.id)).map(entry => entry.row),
    [pagedRetained, selectedIds]
  );

  const toggleSelectRow = id => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const toggleSelectPage = () => {
    const pageIds = pagedRetained.map(entry => entry.row.id);
    const allSelected = pageIds.length > 0 && pageIds.every(id => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : pageIds);
  };

  if (!open || typeof document === 'undefined') return null;

  const deckNames = Object.keys(savedDecks || {});
  const folderSummary = folderInputRef?.tableAudioFolderSummary || null;
  const zipSummary = folderInputRef?.tableAudioZipSummary || null;
  const pendingFolder = tableData?.pendingFolder || null;

  return createPortal(
    <div
      className="fixed inset-0 z-[125] flex items-end md:items-center justify-center md:p-4 overflow-hidden"
      data-table-data-manager="true"
    >
      <button
        type="button"
        aria-label="Close Table Data Manager"
        tabIndex={-1}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
      />
      <section
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Table Data Manager"
        className="relative z-10 w-full max-w-4xl h-[90dvh] md:h-[min(86dvh,780px)] rounded-t-2xl md:rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200/90 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200/90 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300">
              <Database className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Table Data Manager
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {selectedDeckId ? `Active deck: ${selectedDeckId}` : 'No saved deck selected'} &middot; {structuredRows.length} {structuredRows.length === 1 ? 'card' : 'cards'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Table Data Manager"
            onClick={onClose}
            className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Tabs */}
        <nav
          aria-label="Table Data sections"
          role="tablist"
          className="flex items-center gap-1 overflow-x-auto overscroll-x-contain border-b border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 shrink-0 custom-scrollbar"
        >
          {TABS.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge = tab.id === 'audio' && (pendingFolder?.count || audioCounts.all)
              ? (pendingFolder ? `${pendingFolder.count}!` : audioCounts.all)
              : tab.id === 'library' && deckNames.length
                ? deckNames.length
                : null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-table-data-tab={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-9 shrink-0 rounded-lg px-3 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {badge !== null && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    active
                      ? 'bg-white/20 text-white'
                      : tab.id === 'audio' && pendingFolder
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}>
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar p-4 space-y-4">
          {/* 1. LIBRARY TAB */}
          {activeTab === 'library' && (
            <div className="space-y-4" data-table-data-panel="library">
              <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Active Working Deck</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Save your current Table cards under a deck name, rename the open deck, or clear the view.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedDeckId && (
                      <button
                        type="button"
                        disabled={isSystemBusy}
                        onClick={() => tableData?.rename?.()}
                        className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <Pencil className="w-3.5 h-3.5" /> Rename
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSystemBusy}
                      onClick={() => { onClose(); tableData?.clear?.(); }}
                      className={`min-h-8 rounded-lg border border-red-200/90 dark:border-red-900/70 bg-red-50/50 dark:bg-red-950/20 px-2.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/60 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear View
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    disabled={isSystemBusy}
                    aria-label="Deck name"
                    value={currentDeckName}
                    onChange={e => setCurrentDeckName?.(e.target.value)}
                    placeholder="Enter deck name"
                    className={`min-h-9 flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  />
                  <button
                    type="button"
                    disabled={isSystemBusy}
                    onClick={handleSaveDeck}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Save className="w-3.5 h-3.5" /> Save Deck
                  </button>
                  <button
                    type="button"
                    disabled={isSystemBusy}
                    onClick={() => { onClose(); tableData?.add?.(); }}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Card
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Deleting a deck or clearing the view retains local recordings by default. Manage retained recordings under the <strong className="text-slate-700 dark:text-slate-200">Audio</strong> tab.
                </p>
              </section>

              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Saved Decks ({deckNames.length})
                  </h3>
                  {!tableData?.available && (
                    <span className="rounded-md bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                      Storage unavailable
                    </span>
                  )}
                </div>

                {deckNames.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">No saved decks yet</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Import a CSV, create cards manually, or start with a Standard or Full + EXP demo.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveTab('import')}
                        className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300"
                      >
                        Go to Import &amp; Export
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('demo')}
                        className="min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 text-xs font-semibold text-white"
                      >
                        Explore Demos
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden">
                    {deckNames.map(name => {
                      const active = name === selectedDeckId;
                      return (
                        <div key={name} className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 ${active ? 'bg-indigo-50/50 dark:bg-indigo-950/25' : ''}`}>
                          <div className="flex items-center gap-2 min-w-0">
                            <BookOpen className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-400'}`} />
                            <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{name}</span>
                            {active && (
                              <span className="rounded-md bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-200">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!active && (
                              <button
                                type="button"
                                disabled={isSystemBusy}
                                onClick={() => { if (tableData?.load?.(name)) onClose(); }}
                                className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                              >
                                Open
                              </button>
                            )}
                            {active && (
                              <>
                                <button
                                  type="button"
                                  disabled={isSystemBusy}
                                  onClick={() => tableData?.rename?.()}
                                  className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                                >
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  disabled={isSystemBusy}
                                  onClick={() => tableData?.remove?.()}
                                  className={`min-h-8 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/60 dark:bg-red-950/25 px-2.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100/70 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. IMPORT & EXPORT TAB */}
          {activeTab === 'import' && (
            <div className="space-y-4" data-table-data-panel="import">
              <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">CSV &amp; Working Copy</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isCsvDirty
                        ? `Unsaved CSV changes: +${csvChangeSummary.added} added · ~${csvChangeSummary.modified} edited · -${csvChangeSummary.deleted} deleted`
                        : 'Working copy matches the loaded baseline.'}
                    </p>
                  </div>
                  {lastDraftAutoSaveAt && isCsvDirty && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Autosaved {new Date(lastDraftAutoSaveAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSystemBusy}
                    onClick={() => tableData?.importCsv?.()}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Upload className="w-3.5 h-3.5" /> Import CSV
                  </button>
                  <button
                    type="button"
                    disabled={isSystemBusy || structuredRows.length === 0}
                    onClick={() => tableData?.exportTableCSV?.(tableViewMode === 'study' ? 'study' : 'master')}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <FileDown className="w-3.5 h-3.5" /> Export Copy
                  </button>
                  <button
                    type="button"
                    disabled={isSystemBusy || !isCsvDirty}
                    onClick={saveUpdatedCSV}
                    className={`min-h-9 rounded-lg border px-3 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing} ${
                      isCsvDirty
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <FileDown className="w-3.5 h-3.5" /> {isMultiSourceMode ? 'Export Merged CSV' : 'Save Updated CSV'}
                  </button>
                  <button
                    type="button"
                    disabled={!isCsvDirty}
                    onClick={() => { onClose(); setIsChangeReviewOpen?.(true); }}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <History className="w-3.5 h-3.5" /> Change Review
                  </button>
                  <button
                    type="button"
                    disabled={!undoStack.length}
                    onClick={undoLastDataChange}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Undo
                  </button>
                </div>
              </section>

              {/* Multi-Source Manager */}
              <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Multi-Source Layers</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Load MAIN first, then optional SENTENCE and EXP1–EXP5 files.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${isMultiSourceMode ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-200' : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
                      {isMultiSourceMode ? `Multi-Source${dirtySourceKeys.length ? ` · ${dirtySourceKeys.length} edited` : ''}` : 'Single CSV'}
                    </span>
                    <button
                      type="button"
                      disabled={isSystemBusy || isCsvDirty}
                      onClick={openFullPackPicker}
                      className={`min-h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                    >
                      <Upload className="w-3.5 h-3.5" /> Load Full Pack
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {V510_SOURCE_KEYS.map(key => {
                    const diag = sourceDiagnostics[key] || {};
                    const dirty = sourceChangeSummaries[key] || {};
                    return (
                      <div key={key} className="rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-2.5 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="w-20 shrink-0 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                            {V510_SOURCE_LABELS[key]}
                          </span>
                          <span className="flex-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {sourcePack[key]?.filename || 'Not loaded'}
                          </span>
                          <button
                            type="button"
                            disabled={isSystemBusy}
                            onClick={() => openSourcePicker?.(key)}
                            className="min-h-7 rounded-md border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 disabled:opacity-45"
                          >
                            {diag.loaded ? 'Replace' : 'Load'}
                          </button>
                          {key !== 'main' && diag.loaded && (
                            <button
                              type="button"
                              aria-label={`Remove ${V510_SOURCE_LABELS[key]}`}
                              disabled={isSystemBusy || isCsvDirty}
                              onClick={() => removeSourceLayer?.(key)}
                              className="h-7 w-7 inline-flex items-center justify-center rounded-md text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {diag.loaded && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                            <span className="text-emerald-700 dark:text-emerald-300 font-medium">{diag.rows} rows</span>
                            {key !== 'main' && (
                              <>
                                <span className="text-slate-500 dark:text-slate-400">{diag.matched} matched</span>
                                {diag.missing > 0 && <span className="text-amber-600 dark:text-amber-400">{diag.missing} missing</span>}
                                {diag.orphan > 0 && <span className="text-red-600 dark:text-red-400">{diag.orphan} unmatched</span>}
                              </>
                            )}
                            {dirty.isDirty && (
                              <button
                                type="button"
                                onClick={() => saveUpdatedSource?.(key)}
                                className="ml-auto font-bold text-amber-700 dark:text-amber-300 underline underline-offset-2"
                              >
                                Save +{dirty.added} ~{dirty.modified} -{dirty.deleted}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {isMultiSourceMode && (
                  <button
                    type="button"
                    onClick={exportMergedDataset}
                    className={`min-h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1.5 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <FileDown className="w-3.5 h-3.5" /> Export Merged CSV
                  </button>
                )}
              </section>

              {/* Built-in Formats & Templates (comfortable wide layout) */}
              <DataFormatGuide environment="table" />
            </div>
          )}

          {/* 3. AUDIO & RETAINED RECORDINGS TAB */}
          {activeTab === 'audio' && (
            <div className="space-y-4" data-table-data-panel="audio" data-table-data-state={tableData?.state}>
              {/* Pending Folder Approval */}
              {pendingFolder && (
                <section className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      Pending Folder Approval ({pendingFolder.count} {pendingFolder.count === 1 ? 'recording' : 'recordings'})
                    </p>
                    <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
                      Verify spoken content from <strong>{pendingFolder.name}</strong> before trusting it for playback in {currentDeckName || 'this deck'}.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSystemBusy}
                    onClick={() => tableData?.approveFolder?.()}
                    className={`min-h-9 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <FolderCheck className="w-4 h-4" /> Review folder ({pendingFolder.count} pending)
                  </button>
                </section>
              )}

              {/* Attached External Sources */}
              <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Attached Playback Sources</h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Attached Folder, ZIP, and legacy recordings play back without regeneration. Attaching never grants exact-generation credit.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSystemBusy}
                    onClick={() => folderInputRef?.openAudioFolder?.({ forcePicker: Boolean(folderSummary?.active) }) ?? folderInputRef?.current?.click()}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> {folderSummary?.active ? 'Change Audio Folder' : 'Attach Audio Folder'}
                  </button>
                  <button
                    type="button"
                    disabled={isSystemBusy}
                    onClick={() => folderInputRef?.openAudioZip?.()}
                    className={`min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <FileArchive className="w-3.5 h-3.5" /> Add Audio ZIP
                    {(zipSummary?.archiveCount || 0) > 0 && (
                      <span className="rounded bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
                        {zipSummary.archiveCount}
                      </span>
                    )}
                  </button>
                </div>
              </section>

              {/* Retained Recordings Manager */}
              <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Retained Recordings ({audioCounts.all} &middot; {formatBytes(audioCounts.totalBytes)})
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Clearing RAM, releasing idle URLs, or removing Batch history never deletes durable recordings here.
                    </p>
                  </div>
                  {(tableData?.legacyMatches?.length || 0) > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={isSystemBusy}
                        onClick={() => tableData?.reviewLegacy?.('attach')}
                        className={`min-h-8 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/35 px-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-200 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <Link2 className="w-3.5 h-3.5" /> Attach matching legacy ({tableData.legacyMatches.length})
                      </button>
                      <button
                        type="button"
                        disabled={isSystemBusy}
                        onClick={() => tableData?.reviewLegacy?.('export')}
                        className={`min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                      >
                        <FileArchive className="w-3.5 h-3.5" /> Export matching legacy ZIP
                      </button>
                    </div>
                  )}
                </div>

                {/* Category Filters */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {[
                      ['all', `All (${audioCounts.all})`],
                      ['active', `Active deck (${audioCounts.active})`],
                      ['other', `Other retained (${audioCounts.other})`],
                      ['legacy', `Unverified legacy (${audioCounts.legacy})`]
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => { setAudioFilter(id); setPageOffset(0); setSelectedIds([]); }}
                        className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                          audioFilter === id
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {pagedRetained.length > 0 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSystemBusy}
                        onClick={toggleSelectPage}
                        className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-indigo-300 disabled:opacity-50"
                      >
                        {pagedRetained.every(e => selectedIds.includes(e.row.id)) ? 'Clear page' : 'Select page'}
                      </button>
                      {selectedRows.length > 0 && (
                        <button
                          type="button"
                          disabled={isSystemBusy}
                          onClick={() => tableData?.release?.(selectedRows)}
                          className={`min-h-8 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Review release ({selectedRows.length})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {pagedRetained.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    No retained recordings in this view.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/80 dark:divide-slate-800 rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden">
                    {pagedRetained.map(({ row, isGenerated, category }) => {
                      const checked = selectedIds.includes(row.id);
                      return (
                        <div key={row.id} className="flex flex-wrap items-center gap-2.5 px-3 py-2 text-xs">
                          <button
                            type="button"
                            aria-label={`Select ${row.filename || row.mapKey} for release`}
                            aria-pressed={checked}
                            disabled={isSystemBusy}
                            onClick={() => toggleSelectRow(row.id)}
                            className={`shrink-0 ${checked ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'}`}
                          >
                            {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                                {row.filename || row.mapKey}
                              </span>
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                category === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : category === 'legacy'
                                    ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                                {category === 'active' ? 'Active deck' : category === 'legacy' ? 'Unverified legacy' : 'Other retained'}
                              </span>
                              {row.mp3ExportedAt && <span className="text-[10px] text-slate-400">MP3*</span>}
                              {row.zipExportedAt && <span className="text-[10px] text-slate-400">ZIP*</span>}
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {isGenerated ? 'Generated' : 'Unverified'} &middot; {formatBytes(row.size)} &middot; {new Date(row.createdAt).toLocaleString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isSystemBusy}
                              onClick={() => tableData?.exportRecording?.(row)}
                              className="min-h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center gap-1 disabled:opacity-45"
                            >
                              <Download className="w-3 h-3" /> Export
                            </button>
                            {!isGenerated && (
                              <button
                                type="button"
                                disabled={isSystemBusy}
                                onClick={() => tableData?.reviewLegacy?.('attach', row.id)}
                                className="min-h-8 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/35 px-2 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 disabled:opacity-45"
                              >
                                Attach
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {filteredRetained.length > PAGE_SIZE && (
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      Showing {pageOffset + 1}–{Math.min(pageOffset + PAGE_SIZE, filteredRetained.length)} of {filteredRetained.length}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={pageOffset === 0}
                        onClick={() => { setSelectedIds([]); setPageOffset(Math.max(0, pageOffset - PAGE_SIZE)); }}
                        className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 font-semibold disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={pageOffset + PAGE_SIZE >= filteredRetained.length}
                        onClick={() => { setSelectedIds([]); setPageOffset(pageOffset + PAGE_SIZE); }}
                        className="min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 font-semibold disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}

                <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                  * Export markers indicate a prior browser download trigger, not proof that an external file remains on disk. Active/interrupted jobs and protected recordings cannot be released.
                </p>
              </section>
            </div>
          )}

          {/* 4. DEMO TAB */}
          {activeTab === 'demo' && (
            <div className="space-y-4" data-table-data-panel="demo">
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">Explicit Demo Decks</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Create an ordinary editable, renameable, exportable, and deletable demo deck. Creating a demo again uses a unique name and never overwrites an existing deck.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <article className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Standard Demo</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Canonical bilingual vocabulary cards with words, meanings, and example sentences (no EXP expressions).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSystemBusy || !tableData?.available}
                    onClick={async () => { if (await tableData?.demo?.(false)) onClose(); }}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Create Standard Demo
                  </button>
                </article>
                <article className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Full + EXP Demo</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Includes the full canonical vocabulary set plus EXP1–EXP5 bilingual expressions and usage notes.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSystemBusy || !tableData?.available}
                    onClick={async () => { if (await tableData?.demo?.(true)) onClose(); }}
                    className={`min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3 text-xs font-semibold disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    Create Full + EXP Demo
                  </button>
                </article>
              </div>
            </div>
          )}

          {/* 5. INFORMATION TAB */}
          {activeTab === 'info' && (
            <div className="space-y-4" data-table-data-panel="info">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Active Cards</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{structuredRows.length}</p>
                </div>
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Saved Decks</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{deckNames.length}</p>
                </div>
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Retained Audio</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{audioCounts.all}</p>
                </div>
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Unsaved Edits</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{csvChangeSummary.total || 0}</p>
                </div>
              </div>

              <StorageMonitorSection scope="table" includeOrigin title="Table Storage Monitor" />

              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
                <p className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-slate-400" /> Storage &amp; Compatibility Notes
                </p>
                <p>
                  Table decks, mastery progress, and Table staged recordings stay isolated from Book workspaces and Legacy archives.
                </p>
                <p>
                  Playback uses any matching recording for the active card regardless of generator rate/pitch. Exact-match generation and Batch ZIP export check the currently selected generator engine, voices, rate, and pitch.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>,
    document.body
  );
}
