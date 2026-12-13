import React from 'react';
import { Upload, Plus, FileDown, Trash2, History, RotateCcw, Layers } from 'lucide-react';
import { isLegacyTextMode, isStructuredTextMode } from '../../domain/view/dataSystemBoundaryDomain';

export default function DesktopDataActions({
  mode, isSystemBusy, csvInputRef, openManualAdd, playlist, tableViewMode,
  exportTableCSV, setIsClearDialogOpen, isCsvDirty, csvChangeSummary, setIsChangeReviewOpen,
  undoStack, undoLastDataChange, saveUpdatedCSV, isMultiSourceMode, activeTextEditorModel, isBatchOpen = false, setIsBatchOpen, isBatchDownloading = false
}) {
  return (
              <div className="grid grid-cols-2 gap-2">
                {mode === 'table' ? (
                  <>
                    <button type="button" disabled={isSystemBusy} onClick={() => csvInputRef.current?.click()} className={`flex items-center justify-center gap-1 border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}><Upload className="w-3.5 h-3.5"/> Import CSV</button>
                    <button type="button" disabled={isSystemBusy} onClick={openManualAdd} className={`flex items-center justify-center gap-1 border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 p-2 rounded-lg hover:bg-indigo-100/60 dark:hover:bg-indigo-950/50 text-xs font-medium transition-colors ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}><Plus className="w-3.5 h-3.5"/> Add Manual</button>
                    <button type="button" disabled={isSystemBusy || playlist.filter(i => i.isStructured).length === 0} onClick={() => exportTableCSV(tableViewMode === 'study' ? 'study' : 'master')} className={`flex items-center justify-center gap-1 border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors disabled:opacity-50 ${isSystemBusy ? 'cursor-not-allowed' : ''}`}><FileDown className="w-3.5 h-3.5"/> Export Copy</button>
                    <button type="button" disabled={isSystemBusy} onClick={() => setIsClearDialogOpen(true)} className={`flex items-center justify-center gap-1 border border-red-200/80 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20 text-red-600 dark:text-red-400 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium transition-colors ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}><Trash2 className="w-3.5 h-3.5"/> Clear View</button>
                    <div className={`col-span-2 px-2.5 py-1.5 rounded-lg border text-[10px] font-semibold text-center ${isCsvDirty ? 'bg-amber-50/80 border-amber-200 text-amber-700 dark:bg-amber-950/30 dark:border-amber-800/80 dark:text-amber-300' : 'bg-emerald-50/80 border-emerald-200/80 text-emerald-700 dark:bg-emerald-950/25 dark:border-emerald-900/70 dark:text-emerald-300'}`}>
                        {isCsvDirty ? `Unsaved CSV: +${csvChangeSummary.added} new / ~${csvChangeSummary.modified} edited / -${csvChangeSummary.deleted} deleted` : 'CSV saved · no pending changes'}
                    </div>
                    <button type="button" disabled={!isCsvDirty} onClick={() => setIsChangeReviewOpen(true)} className="flex items-center justify-center gap-1 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 p-2 rounded-lg text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed"><History className="w-3.5 h-3.5"/> Review</button>
                    <button type="button" disabled={!undoStack.length} onClick={undoLastDataChange} className="flex items-center justify-center gap-1 border border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 p-2 rounded-lg text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed"><RotateCcw className="w-3.5 h-3.5"/> Undo</button>
                    <button type="button" disabled={isSystemBusy || !isCsvDirty} onClick={saveUpdatedCSV} className={`col-span-2 flex items-center justify-center gap-1.5 p-2 rounded-lg text-xs font-semibold transition-colors ${isCsvDirty ? 'bg-amber-600 hover:bg-amber-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-slate-700/80'} ${(isSystemBusy || !isCsvDirty) ? 'cursor-not-allowed opacity-70' : ''}`}><FileDown className="w-3.5 h-3.5"/> {isMultiSourceMode ? 'Export Merged CSV' : 'Save Updated CSV'}</button>
                  </>
                ) : (
                   <>
                       <div className="col-span-2 mb-1">
                          <p className="text-[10px] text-slate-400 text-center border dark:border-slate-700 p-1.5 rounded bg-slate-50 dark:bg-slate-800">{isStructuredTextMode('text', activeTextEditorModel) ? 'DATA = Library / JSON / CRUD / Backup + Bulk Audio. AUDIO = voice, speed, local audio, download defaults & sources.' : 'DATA = Library / CRUD / Backup (Bulk Audio requires Structured Text). AUDIO = voice, speed & local audio.'}</p>
                       </div>
                       {isStructuredTextMode('text', activeTextEditorModel) && (
                         <button type="button" disabled={isSystemBusy && !isBatchDownloading} onClick={() => setIsBatchOpen?.(!isBatchOpen)} className={`col-span-2 flex items-center justify-center gap-2 p-2 rounded text-xs font-black border ${isBatchOpen ? 'bg-purple-600 border-purple-600 text-white' : 'bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300'} disabled:opacity-50`}><Layers className="w-3.5 h-3.5"/>{isBatchDownloading ? 'BULK • RUNNING' : 'BULK AUDIO'}</button>
                       )}
                       {isLegacyTextMode('text', activeTextEditorModel) && <button disabled={isSystemBusy} onClick={() => setIsClearDialogOpen(true)} className={`col-span-2 flex items-center justify-center gap-1 border border-red-100 dark:border-red-900/50 text-red-500 p-2 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-xs ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}><Trash2 className="w-3 h-3"/> Clear Legacy Text</button>}
                   </>
                )}
              </div>
  );
}
