import React from 'react';

const SidebarTopControls = ({
  isSystemBusy,
  mode,
  bookQaMode = false,
  uatTable = false,
  productionBook = false,
  handleModeSwitch,
  sidebarSection,
  renderControlSectionTabs
}) => (
  <>
    {!productionBook && <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-700 p-1 rounded-lg">
      <button disabled={isSystemBusy || bookQaMode} onClick={() => handleModeSwitch('table')} title={bookQaMode ? 'Table mode is unavailable in isolated Book QA' : undefined} className={`text-xs font-bold py-1.5 rounded ${(isSystemBusy || bookQaMode) ? 'cursor-not-allowed opacity-50' : ''} ${mode === 'table' ? 'bg-white dark:bg-slate-600 shadow text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>Table</button>
      <button disabled={isSystemBusy || uatTable} title={uatTable ? 'Use the UAT tabs for other modes' : undefined} onClick={() => handleModeSwitch('text')} className={`text-xs font-bold py-1.5 rounded ${isSystemBusy || uatTable ? 'cursor-not-allowed opacity-50' : ''} ${mode === 'text' ? 'bg-white dark:bg-slate-600 shadow text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>Text</button>
    </div>}

    <div className="space-y-2">
      <div>
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Workspace Controls</p>
        <p className="text-[10px] text-slate-500 dark:text-slate-400">{mode === 'text' ? 'Audio, Data, and System settings.' : 'Player, Learn, Data, and System settings.'}</p>
      </div>
      {renderControlSectionTabs(true)}
    </div>
  </>
);

export default SidebarTopControls;
