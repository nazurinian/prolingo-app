import React, { useMemo, useState } from 'react';
import {
  Search, Folder, FileText, SlidersHorizontal, Library, Database,
  Settings, Sun, Laptop, Moon, RefreshCcw, Activity, Terminal, ChevronDown, ChevronRight, X
} from 'lucide-react';
import { getTextWorkspaceBadge } from '../../../domain/text/textWorkspaceTaxonomyDomain.js';
import { SHARED_CONTROL_TOKENS } from '../presentation/sharedDesignTokens.js';
import BookQaQuickAudio from './BookQaQuickAudio.jsx';
import {
  countWorkspaceAuthoredItems,
  summarizeActiveWorkspaceSplitCoverage
} from './bookQaAudioUiUtils.js';

export function BookQaNavigationContent({
  bookQaConnection = null,
  packagePlaybackState = null,
  activeAudioPackage = null,
  textLibraryCatalog,
  textLibrarySnapshot,
  activeTextDocumentId,
  activeTextDocumentTree,
  textLibraryCommandBusy = false,
  onSelectWorkspace,
  bookBodyCoverage,
  playbackPreferences,
  generationPreferences,
  onApplyGlobalAudio,
  onOpenAudioStudio,
  onOpenBookQaData,
  theme,
  setTheme,
  bookQaDatabaseName = '',
  bookQaRefreshing = false,
  bookQaPending = false,
  onBookQaRefresh,
  edgeHealth = { status: 'idle', message: 'Not checked' },
  onCheckEdgeHealth,
  systemLogs = [],
  onCreateBookQaSample = null,
  onAfterNavigate = null,
  compact = true
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [systemOpen, setSystemOpen] = useState(false);
  const [logsOpen, setLogsOpen] = useState(false);
  const [qaSamplesOpen, setQaSamplesOpen] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const rootDocuments = useMemo(() => {
    const docs = textLibraryCatalog?.rootDocuments || [];
    if (!normalizedQuery) return docs;
    return docs.filter(doc => String(doc.title || '').toLowerCase().includes(normalizedQuery));
  }, [textLibraryCatalog?.rootDocuments, normalizedQuery]);

  const filteredCollections = useMemo(() => {
    const collections = textLibraryCatalog?.collections || [];
    return collections
      .map(collection => {
        const collectionMatches = normalizedQuery && String(collection.title || '').toLowerCase().includes(normalizedQuery);
        const docs = (collection.documents || []).filter(doc => (
          !normalizedQuery || collectionMatches || String(doc.title || '').toLowerCase().includes(normalizedQuery)
        ));
        return { ...collection, documents: docs };
      })
      .filter(collection => !normalizedQuery || collection.documents.length > 0 || String(collection.title || '').toLowerCase().includes(normalizedQuery));
  }, [textLibraryCatalog?.collections, normalizedQuery]);

  const totalWorkspaceCount = (textLibraryCatalog?.rootDocuments?.length || 0)
    + (textLibraryCatalog?.collections || []).reduce((sum, col) => sum + (col.documents?.length || 0), 0);

  const activeCoverage = useMemo(
    () => summarizeActiveWorkspaceSplitCoverage(activeTextDocumentTree, bookBodyCoverage),
    [activeTextDocumentTree, bookBodyCoverage]
  );

  const handleSelectDoc = documentId => {
    if (textLibraryCommandBusy) return;
    onSelectWorkspace?.(documentId);
    onAfterNavigate?.();
  };

  const handleSampleClick = async kind => {
    if (!onCreateBookQaSample || sampleBusy || textLibraryCommandBusy) return;
    setSampleBusy(true);
    try {
      await onCreateBookQaSample(kind);
    } finally {
      setSampleBusy(false);
    }
  };

  const renderWorkspaceRow = doc => {
    const active = doc.id === activeTextDocumentId;
    const counts = countWorkspaceAuthoredItems(doc.id, textLibrarySnapshot);
    const badge = getTextWorkspaceBadge(doc);
    return (
      <button
        key={doc.id}
        type="button"
        disabled={textLibraryCommandBusy}
        aria-current={active ? 'true' : undefined}
        data-book-qa-workspace-item={doc.id}
        onClick={() => handleSelectDoc(doc.id)}
        className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing} ${
          active
            ? 'border-indigo-500/80 bg-indigo-50/90 dark:bg-indigo-950/50 text-indigo-950 dark:text-indigo-100 shadow-xs'
            : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
        }`}
      >
        <div className="flex items-start justify-between gap-1.5">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <FileText
              className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-400 dark:text-slate-500'}`}
              aria-hidden="true"
            />
            <span className="truncate text-xs font-semibold leading-tight">{doc.title}</span>
          </span>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
              active
                ? 'bg-indigo-600/15 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {badge}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-5 text-[10px] text-slate-500 dark:text-slate-400">
          <span>{counts.cards} {counts.cards === 1 ? 'Card' : 'Cards'} · {counts.sentences} {counts.sentences === 1 ? 'Sentence' : 'Sentences'}</span>
          {active && activeCoverage.hasEntries && (
            <span
              data-book-qa-active-readiness="true"
              className={`inline-flex items-center rounded-full px-1.5 py-0.25 text-[9px] font-bold ${
                activeCoverage.verifying > 0
                  ? 'bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                  : activeCoverage.ready === activeCoverage.total
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : activeCoverage.ready > 0
                      ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {activeCoverage.verifying > 0
                ? `Checking ${activeCoverage.ready}/${activeCoverage.total} Split`
                : `${activeCoverage.ready}/${activeCoverage.total} Split ready`}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 1. Library Tree & Search */}
      <div className="p-3 border-b border-slate-200/80 dark:border-slate-700/80 space-y-2.5 flex-shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
            Book Library
          </span>
          <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
            {totalWorkspaceCount} {totalWorkspaceCount === 1 ? 'Workspace' : 'Workspaces'}
          </span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
            placeholder="Search Workspaces…"
            aria-label="Search Book Workspaces"
            data-book-qa-library-search="true"
            className={`w-full min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 pl-8 pr-7 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 ${SHARED_CONTROL_TOKENS.focusRing}`}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear workspace search"
              onClick={() => setSearchQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          data-book-qa-library-tree="true"
          className="max-h-56 overflow-y-auto overscroll-contain custom-scrollbar space-y-2 pr-0.5"
        >
          {/* Root (Default) */}
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <Folder className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Root (Default)</span>
            </div>
            {rootDocuments.length > 0 ? (
              <div className="space-y-1">{rootDocuments.map(renderWorkspaceRow)}</div>
            ) : !normalizedQuery && filteredCollections.length === 0 ? (
              <p className="px-2 py-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                No Workspaces yet. Open Book Data to create one.
              </p>
            ) : !normalizedQuery ? (
              <p className="px-2 py-0.5 text-[10px] text-slate-400 dark:text-slate-500 italic">Empty</p>
            ) : null}
          </div>

          {/* Custom Collections */}
          {filteredCollections.map(collection => (
            <div key={collection.id} className="space-y-1">
              <div className="flex items-center justify-between gap-1.5 px-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Folder className="w-3 h-3 shrink-0 text-indigo-500/80 dark:text-indigo-400/80" aria-hidden="true" />
                  <span className="truncate">{collection.title}</span>
                </span>
                <span className="text-[9px] font-normal text-slate-400">{collection.documents.length}</span>
              </div>
              {collection.documents.length > 0 ? (
                <div className="space-y-1">{collection.documents.map(renderWorkspaceRow)}</div>
              ) : (
                <p className="px-2 py-0.5 text-[10px] text-slate-400 dark:text-slate-500 italic">No Workspaces</p>
              )}
            </div>
          ))}

          {normalizedQuery && rootDocuments.length === 0 && filteredCollections.length === 0 && (
            <p className="px-2 py-2 text-[11px] text-slate-500 dark:text-slate-400">
              No Workspaces match “{searchQuery.trim()}”.
            </p>
          )}
        </div>
      </div>

      {/* 2. Global / Package Quick Audio */}
      <div className="p-3 border-b border-slate-200/80 dark:border-slate-700/80 flex-shrink-0">
        <BookQaQuickAudio
          compact={compact}
          connection={bookQaConnection}
          packagePlaybackState={packagePlaybackState}
          activeAudioPackage={activeAudioPackage}
          playbackPreferences={playbackPreferences}
          generationPreferences={generationPreferences}
          activeDocumentTree={activeTextDocumentTree}
          onApplyGlobalAudio={onApplyGlobalAudio}
          onOpenWorkspaceAudio={() => {
            onOpenAudioStudio?.('workspace');
            onAfterNavigate?.();
          }}
          onOpenGenerate={genReq => {
            onOpenAudioStudio?.('library', null, genReq);
            onAfterNavigate?.();
          }}
        />
      </div>

      {/* 3. Single Entry Points */}
      <nav aria-label="Book workspace tools" className="p-3 space-y-1.5 flex-shrink-0">
        <button
          type="button"
          data-book-qa-open-studio="workspace"
          onClick={() => {
            onOpenAudioStudio?.('workspace');
            onAfterNavigate?.();
          }}
          className={`w-full min-h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 text-xs font-bold flex items-center justify-between gap-2 shadow-xs transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Audio Control Center</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
        </button>

        <button
          type="button"
          data-book-qa-open-studio="library"
          onClick={() => {
            onOpenAudioStudio?.('library');
            onAfterNavigate?.();
          }}
          className={`w-full min-h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-indigo-300 dark:hover:border-indigo-700 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Library className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span className="truncate">Packages &amp; Library</span>
          </span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        </button>

        {typeof onOpenBookQaData === 'function' && (
          <button
            type="button"
            data-book-qa-open-data="sidebar"
            onClick={() => {
              onOpenBookQaData();
              onAfterNavigate?.();
            }}
            className={`w-full min-h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-indigo-300 dark:hover:border-indigo-700 text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Database className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span className="truncate">Book Data</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          </button>
        )}

        {/* Compact System Disclosure */}
        <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            aria-expanded={systemOpen}
            data-book-qa-system-toggle="true"
            onClick={() => setSystemOpen(prev => !prev)}
            className={`w-full min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
          >
            <span className="inline-flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
              <span>System</span>
            </span>
            {systemOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
          </button>

          {systemOpen && (
            <div data-book-qa-system-panel="true" className="mt-2 space-y-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/50 p-2.5 text-xs">
              {/* Theme */}
              {typeof setTheme === 'function' && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Theme</span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5">
                    {[
                      { id: 'light', label: 'Light', icon: Sun },
                      { id: 'system', label: 'Auto', icon: Laptop },
                      { id: 'dark', label: 'Dark', icon: Moon }
                    ].map(item => {
                      const active = theme === item.id;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setTheme(item.id)}
                          className={`min-h-8 rounded-md px-1.5 text-[10px] font-semibold inline-flex items-center justify-center gap-1 transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                            active
                              ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-200 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Edge Backend Health (Explicit User Action Only — Zero Auto-Ping on Mount) */}
              <div className="space-y-1 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Edge Server</span>
                  <span
                    data-book-qa-edge-health-status={edgeHealth?.status || 'idle'}
                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      edgeHealth?.status === 'online'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : edgeHealth?.status === 'error'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {edgeHealth?.status === 'testing' ? 'Checking…' : edgeHealth?.status === 'online' ? 'Online' : edgeHealth?.status === 'error' ? 'Unavailable' : 'Idle'}
                  </span>
                </div>
                {edgeHealth?.message && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 break-words">{edgeHealth.message}</p>
                )}
                {typeof onCheckEdgeHealth === 'function' && (
                  <button
                    type="button"
                    disabled={edgeHealth?.status === 'testing'}
                    data-book-qa-edge-health-action="true"
                    onClick={() => { void onCheckEdgeHealth(); }}
                    className={`w-full min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <Activity className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                    <span>Check Edge Server</span>
                  </button>
                )}
              </div>

              {/* Book QA Database Info & Explicit Refresh */}
              <div className="space-y-1 border-t border-slate-200/70 dark:border-slate-800 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Isolated Database</span>
                <p className="font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all" title={bookQaDatabaseName}>
                  {bookQaDatabaseName || 'Disconnected'}
                </p>
                {typeof onBookQaRefresh === 'function' && (
                  <button
                    type="button"
                    disabled={bookQaRefreshing || bookQaPending}
                    onClick={() => { void onBookQaRefresh().catch(() => {}); }}
                    className={`w-full min-h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 inline-flex items-center justify-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <RefreshCcw className={`w-3.5 h-3.5 shrink-0 ${bookQaRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Refresh Library Snapshot</span>
                  </button>
                )}
              </div>

              {/* System Logs */}
              <div className="border-t border-slate-200/70 dark:border-slate-800 pt-2">
                <button
                  type="button"
                  aria-expanded={logsOpen}
                  onClick={() => setLogsOpen(prev => !prev)}
                  className={`w-full min-h-8 rounded-lg px-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-between ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>System Logs ({systemLogs.length})</span>
                  </span>
                  {logsOpen ? <ChevronDown className="w-3 h-3" aria-hidden="true" /> : <ChevronRight className="w-3 h-3" aria-hidden="true" />}
                </button>
                {logsOpen && (
                  <div className="mt-1.5 max-h-36 overflow-y-auto overscroll-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 font-mono text-[9px] text-slate-600 dark:text-slate-300 space-y-1">
                    {systemLogs.length === 0 ? (
                      <p className="text-slate-400">No session logs recorded yet.</p>
                    ) : (
                      systemLogs.slice(-25).reverse().map((entry, idx) => (
                        <div key={`${entry.time || idx}-${idx}`} className="break-words">
                          <span className="text-slate-400">{entry.time ? `[${entry.time}] ` : ''}</span>
                          <span className="font-bold text-indigo-600 dark:text-indigo-300">{entry.tag || 'App'}:</span>{' '}
                          <span>{entry.message || entry.msg || String(entry)}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Discreet QA Sample Workspaces for Transactional v2 Verification */}
              {typeof onCreateBookQaSample === 'function' && (
                <div className="border-t border-slate-200/70 dark:border-slate-800 pt-2">
                  <button
                    type="button"
                    aria-expanded={qaSamplesOpen}
                    data-book-qa-samples-toggle="true"
                    onClick={() => setQaSamplesOpen(prev => !prev)}
                    className={`w-full min-h-8 rounded-lg px-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-between ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <span>QA Sample Workspaces</span>
                    {qaSamplesOpen ? <ChevronDown className="w-3 h-3" aria-hidden="true" /> : <ChevronRight className="w-3 h-3" aria-hidden="true" />}
                  </button>
                  {qaSamplesOpen && (
                    <div data-book-qa-sample-actions="true" className="mt-1.5 flex flex-wrap gap-1.5">
                      {[
                        ['paragraph', 'Paragraph'],
                        ['conversation', 'Conversation • 3'],
                        ['mixed', 'Mixed']
                      ].map(([kind, label]) => (
                        <button
                          key={kind}
                          type="button"
                          disabled={sampleBusy || textLibraryCommandBusy}
                          onClick={() => handleSampleClick(kind)}
                          className={`min-h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </nav>
    </div>
  );
}

export default function BookQaSidebar(props) {
  return (
    <aside
      aria-label="Book navigation and quick audio"
      data-book-qa-sidebar="true"
      className="flex flex-col h-full min-w-0 w-[264px] overflow-y-auto overscroll-contain custom-scrollbar bg-white dark:bg-slate-800"
      style={{ scrollbarGutter: 'stable' }}
    >
      <BookQaNavigationContent {...props} compact />
    </aside>
  );
}

