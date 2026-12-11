import React from 'react';

const options = [
  ['arrangement', 'Arrangement', [['single', 'Single'], ['combination', 'Combination']]],
  ['source', 'Source', [['mixed', 'Mixed'], ['recorded', 'Local'], ['live', 'Live']]],
  ['coverage', 'Recorded coverage', [['ready', 'Fully Ready'], ['partial', 'Partially Ready'], ['missing', 'All Missing'],
    ['live', 'No Download Required'], ['unconfigured', 'Not Configured'], ['attention', 'Needs Attention']]],
  ['sort', 'Sort', [['az', 'Name A–Z'], ['za', 'Name Z–A'], ['coverage', 'Highest coverage']]]
];
export default function PresetListFilters({ filters, onChange, count, selected, hidden, onClearSelection }) {
  const field = 'block min-h-8 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-xs dark:border-slate-600 dark:bg-slate-900';
  return <section aria-label="Filter and sort presets" className="space-y-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700">
    <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
      <label className="col-span-2 min-w-0 space-y-1 md:col-span-1"><span>Preset name</span><input type="search" className={field}
        value={filters.search ?? ''} onChange={event => onChange({ ...filters, search: event.target.value })} /></label>
      {options.map(([key, label, values]) => <label key={key} className="min-w-0 space-y-1"><span>{label}</span>
        <select className={field} value={filters[key] ?? ''} onChange={event => onChange({ ...filters, [key]: event.target.value })}>
          <option value="">{key === 'sort' ? 'Existing order' : 'All'}</option>
          {values.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
      <p role="status" data-hf4-preset-count>{count} matching{selected !== undefined && ` · ${selected} selected · ${hidden} hidden`}</p>
      <div className="flex gap-3">
        <button type="button" disabled={!Object.values(filters).some(Boolean)} onClick={() => onChange({})}
          className="min-h-8 font-semibold enabled:hover:underline disabled:opacity-45">Reset Filters</button>
        {onClearSelection && <button type="button" disabled={!selected} onClick={onClearSelection}
          className="min-h-8 font-semibold enabled:hover:underline disabled:opacity-45">Clear Selection</button>}
      </div>
    </div>
  </section>;
}
