import React from 'react';
import { Trash2, Layers } from 'lucide-react';
import { isLegacyTextMode, isStructuredTextMode } from '../../domain/view/dataSystemBoundaryDomain';

export default function DesktopDataActions({
  isSystemBusy, setIsClearDialogOpen, activeTextEditorModel, isBatchOpen = false, setIsBatchOpen, isBatchDownloading = false
}) {
  return (
              <div className="grid grid-cols-2 gap-2">
                   <>
                       <div className="col-span-2 mb-1">
                          <p className="text-[10px] text-slate-400 text-center border dark:border-slate-700 p-1.5 rounded bg-slate-50 dark:bg-slate-800">{isStructuredTextMode('text', activeTextEditorModel) ? 'DATA = Library / JSON / CRUD / Backup + Bulk Audio. AUDIO = voice, speed, local audio, download defaults & sources.' : 'DATA = Library / CRUD / Backup (Bulk Audio requires Structured Text). AUDIO = voice, speed & local audio.'}</p>
                       </div>
                       {isStructuredTextMode('text', activeTextEditorModel) && (
                         <button type="button" disabled={isSystemBusy && !isBatchDownloading} onClick={() => setIsBatchOpen?.(!isBatchOpen)} className={`col-span-2 flex items-center justify-center gap-2 p-2 rounded text-xs font-black border ${isBatchOpen ? 'bg-purple-600 border-purple-600 text-white' : 'bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300'} disabled:opacity-50`}><Layers className="w-3.5 h-3.5"/>{isBatchDownloading ? 'BULK • RUNNING' : 'BULK AUDIO'}</button>
                       )}
                       {isLegacyTextMode('text', activeTextEditorModel) && <button disabled={isSystemBusy} onClick={() => setIsClearDialogOpen(true)} className={`col-span-2 flex items-center justify-center gap-1 border border-red-100 dark:border-red-900/50 text-red-500 p-2 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-xs ${isSystemBusy ? 'cursor-not-allowed opacity-50' : ''}`}><Trash2 className="w-3 h-3"/> Clear Legacy Text</button>}
                   </>
              </div>
  );
}
