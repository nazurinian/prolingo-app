import React, { useState } from 'react';
import { ChevronDown, ChevronUp, History, Maximize2, Minimize2, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import ProgressStatisticsSummary from '../progress/ProgressStatisticsSummary';
import StudyActivitySummary from '../progress/StudyActivitySummary';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const SearchField = ({ masterSearch, setMasterSearch }) => (
  <div className="relative flex-1 min-w-0">
    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"/>
    <input
      value={masterSearch}
      onChange={e => setMasterSearch(e.target.value)}
      placeholder="Word, meaning or VOCAB_ID" aria-label="Search by word, meaning or vocabulary ID"
      className="w-full pl-8 pr-8 py-1.5 md:py-2 text-xs rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500"
    />
    {masterSearch && <button type="button" aria-label="Clear search" onClick={() => setMasterSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"><X className="w-3.5 h-3.5"/></button>}
  </div>
);

const FilterSelects = ({ masterFilter, setMasterFilter, masteryFilter, setMasteryFilter }) => (
  <>
    <select value={masterFilter} onChange={e => setMasterFilter(e.target.value)} aria-label="Source filter" className="px-2 py-1.5 md:py-2 text-xs rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 text-slate-700 dark:text-slate-200">
      <option value="all">All Data</option>
      <option value="csv">CSV / Imported</option>
      <option value="manual">Manual</option>
      <option value="added">Added Rows</option>
      <option value="modified">Edited Rows</option>
    </select>
    <select value={masteryFilter} onChange={e => setMasteryFilter(e.target.value)} aria-label="Mastery progress filter" title="Filter vocabulary by mastery status" className="px-2 py-1.5 md:py-2 text-xs rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 text-slate-700 dark:text-slate-200">
      <option value="all">All Mastery</option>
      <option value="new">New</option>
      <option value="learning">Learning</option>
      <option value="familiar">Familiar</option>
      <option value="mastered">Mastered</option>
    </select>
  </>
);

export const MasterDataToolbar = ({
  tableLayout, extraClass = '', masterSearch, setMasterSearch, masterFilter, setMasterFilter,
  masteryFilter, setMasteryFilter, masteryProgressStats, studyActivityStats, isCsvDirty, draftRequiresSave,
  setIsChangeReviewOpen, csvChangeSummary, undoStack, undoLastDataChange,
  masterFilteredPlaylist, totalStructured, lastDraftAutoSaveAt, rangeInput,
  setRangeInput, handleRangeAdd
}) => {
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const filtersActive = masterFilter !== 'all' || masteryFilter !== 'all';

  const reviewButton = (
    <button type="button" disabled={!isCsvDirty} onClick={() => setIsChangeReviewOpen(true)} className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${isCsvDirty ? 'bg-amber-50 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 hover:bg-amber-100/70 dark:hover:bg-amber-950/60' : 'bg-slate-50 dark:bg-slate-800/70 text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-slate-800 cursor-not-allowed'}`}>
      <History className="w-3.5 h-3.5"/> Review {isCsvDirty ? `(${csvChangeSummary.total})` : ''}
    </button>
  );
  const undoButton = (
    <button type="button" disabled={!undoStack.length} onClick={undoLastDataChange} className={`px-2 md:px-3 py-1.5 md:py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors ${undoStack.length ? 'border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100/60 dark:hover:bg-indigo-950/50' : 'border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 text-slate-400 dark:text-slate-500 cursor-not-allowed'}`} title={undoStack.length ? `Undo ${undoStack[undoStack.length - 1].label}` : 'Nothing to undo'}>
      <RotateCcw className="w-3.5 h-3.5"/> Undo
    </button>
  );

  return (
    <div className={`${extraClass} bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-xs p-2 md:p-2.5`}>
      {draftRequiresSave && (
        <p role="status" className="mb-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
          Autosave is off for this copy. Use Duplicate Deck in Table Data to keep your edits.
        </p>
      )}
      {/* Mobile: search stays visible; study/filter detail is opt-in. */}
      <div className="md:hidden space-y-1.5">
        <div className="flex items-stretch gap-1.5">
          <SearchField masterSearch={masterSearch} setMasterSearch={setMasterSearch} />
          <button type="button" onClick={() => setMobileDetailsOpen(value => !value)} className={`flex-shrink-0 min-w-[96px] px-2.5 rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors ${mobileDetailsOpen || filtersActive ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300'}`}>
            <SlidersHorizontal className="w-3.5 h-3.5"/>
            <span>Filters</span>
            <span className="min-w-5 h-5 px-1 rounded-full bg-slate-200/80 dark:bg-slate-700 text-[10px] tabular-nums flex items-center justify-center">{masterFilteredPlaylist.length}</span>
            {mobileDetailsOpen ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>}
          </button>
        </div>
        {mobileDetailsOpen && (
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2 space-y-2 animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-2 px-0.5 text-[10px] text-slate-500 dark:text-slate-400"><span><strong className="text-slate-700 dark:text-slate-200 tabular-nums">{masterFilteredPlaylist.length}</strong> / {totalStructured} shown</span><span>{filtersActive ? 'Filtered' : 'All data'}{isCsvDirty ? ` · ${csvChangeSummary.total} changes` : ''}</span></div>
            <div className="grid grid-cols-2 gap-1.5"><FilterSelects masterFilter={masterFilter} setMasterFilter={setMasterFilter} masteryFilter={masteryFilter} setMasteryFilter={setMasteryFilter} /></div>
            <div className="grid grid-cols-2 gap-1.5">{reviewButton}{undoButton}</div>
            <ProgressStatisticsSummary stats={masteryProgressStats} />
            <StudyActivitySummary stats={studyActivityStats} />
            <div className="text-[10px] text-slate-400 flex items-center justify-between gap-2">
              <span>{isCsvDirty ? `+${csvChangeSummary.added} · ~${csvChangeSummary.modified} · -${csvChangeSummary.deleted}` : 'All changes saved'}</span>
              {!draftRequiresSave && lastDraftAutoSaveAt && isCsvDirty && <span>Draft {new Date(lastDraftAutoSaveAt).toLocaleTimeString()}</span>}
            </div>
          </div>
        )}
      </div>

      {/* Desktop keeps the full information-dense workspace in a compact layout. */}
      <div className="hidden md:block space-y-2">
        <div className="flex flex-wrap items-center gap-1.5 lg:gap-2">
          <SearchField masterSearch={masterSearch} setMasterSearch={setMasterSearch} />
          <FilterSelects masterFilter={masterFilter} setMasterFilter={setMasterFilter} masteryFilter={masteryFilter} setMasteryFilter={setMasteryFilter} />
          {reviewButton}
          {undoButton}
        </div>
        <div className="grid gap-1">
          <div className="min-w-0">
            <ProgressStatisticsSummary stats={masteryProgressStats} />
          </div>
          <StudyActivitySummary stats={studyActivityStats} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              data-table-layout-toggle="true"
              aria-pressed={tableLayout.expanded}
              onClick={tableLayout.toggleWidth}
              title={tableLayout.expanded ? 'Use standard width' : 'Expand table width'}
              className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                tableLayout.expanded
                  ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/80 dark:bg-indigo-950/45 text-indigo-700 dark:text-indigo-200'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              {tableLayout.expanded ? <Minimize2 aria-hidden="true" className="w-3 h-3" /> : <Maximize2 aria-hidden="true" className="w-3 h-3" />}
              <span>{tableLayout.expanded ? 'Standard' : 'Expand'}</span>
            </button>
            <span className="truncate">
              Showing <strong className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{masterFilteredPlaylist.length}</strong> / {totalStructured}
              {isCsvDirty ? ` · +${csvChangeSummary.added} new · ~${csvChangeSummary.modified} edited · -${csvChangeSummary.deleted} deleted` : ''}
            </span>
          </div>
          <div className="flex gap-2 items-center ml-auto">
            {!draftRequiresSave && lastDraftAutoSaveAt && isCsvDirty && <span className="hidden xl:inline">Autosaved {new Date(lastDraftAutoSaveAt).toLocaleTimeString()}</span>}
            <div className="flex items-center gap-1.5">
              <span>Queue range:</span>
              <input value={rangeInput} onChange={e => setRangeInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleRangeAdd()} aria-label="Queue range" placeholder="1-10, 15" className="w-24 lg:w-28 px-2 py-1 text-xs rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-950/60 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"/>
              <button type="button" disabled={!rangeInput.trim()} onClick={handleRangeAdd} className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500">Add</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MasterDataToolbar;
