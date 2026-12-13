import React from 'react';
import { Database, ListPlus, Eraser } from 'lucide-react';

export const WorkspaceTabs = ({
  mobileContext = false,
  handleTabSwitch,
  tableViewMode,
  studyQueue,
  clearStudyQueue
}) => (
    <div className={`flex border-b border-slate-200/90 dark:border-slate-800 flex-shrink-0 relative ${mobileContext ? 'bg-white/95 dark:bg-slate-900/95 backdrop-blur-md' : 'bg-white/95 dark:bg-slate-900/95 sticky top-[43px] md:static z-30'}`} data-prolingo-workspace-shell="true">
      <button type="button" onClick={() => handleTabSwitch('master')} className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors duration-150 ${tableViewMode === 'master' ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50/45 dark:bg-indigo-950/35' : 'border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}><Database className="w-3.5 h-3.5"/> Master Data</button>
      <button type="button" onClick={() => handleTabSwitch('study')} className={`flex-1 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 border-b-2 transition-colors duration-150 ${tableViewMode === 'study' ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50/45 dark:bg-indigo-950/35' : 'border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}>
        <ListPlus className="w-3.5 h-3.5"/> Study Queue
        {studyQueue.length > 0 && <span className="bg-indigo-600 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums">{studyQueue.length}</span>}
      </button>
      {tableViewMode === 'study' && studyQueue.length > 0 && <button type="button" aria-label="Clear study queue" onClick={clearStudyQueue} className="absolute right-2 top-1.5 p-1.5 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded-lg border border-red-200/70 dark:border-red-900/60 hover:bg-red-100 dark:hover:bg-red-950/80 transition-colors" title="Clear Queue"><Eraser className="w-3.5 h-3.5"/></button>}
    </div>
);

export default WorkspaceTabs;
