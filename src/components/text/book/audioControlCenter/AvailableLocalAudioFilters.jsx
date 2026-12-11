import React from 'react';
import { defaultLibraryFilters, localAudioLibraryCollator } from './audioControlCenterUtils.js';

export default function AvailableLocalAudioFilters({ channel, rows, filters, count, onChange }) {
  const locales = [...new Set(rows.map(row => row.locale))].sort(localAudioLibraryCollator.compare);
  const options = [
    ['locale', channel === 'text' ? 'Region / Accent' : 'Voice language', [['', 'All'], ...locales.map(label => [label, label])]],
    ['format', 'Audio format', [['', 'All'], ['split', 'Split / Headings'], ['full', 'Full Card']]],
    ['status', 'Status', [['', 'All'], ['ready', 'Ready'], ['partial', 'Partial']]],
    ['render', 'Render variant', [['', 'All'], ['default', 'Default render'], ['custom', 'Custom render']]],
    ['sort', 'Sort', [['az', 'Voice A–Z'], ['za', 'Voice Z–A'], ['region', 'Custom Region'], ['coverage', 'Highest coverage'], ['missing', 'Most missing'], ['', 'Existing order']]]
  ];
  const field = 'block min-h-8 w-full min-w-0 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 text-xs';
  return <section aria-label="Filter and sort local audio" className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 space-y-2 text-xs">
    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <label className="col-span-2 sm:col-span-1 space-y-1 min-w-0">
        <span className="font-semibold">Voice search</span>
        <input type="search" data-hf3-library-filter="search" value={filters.search} className={field}
          onChange={event => onChange({ ...filters, search: event.target.value })} />
      </label>
      {options.map(([key, label, choices]) => <label key={key} className="space-y-1 min-w-0">
        <span className="font-semibold">{label}</span>
        <select data-hf3-library-filter={key} value={filters[key]} className={field}
          onChange={event => onChange({ ...filters, [key]: event.target.value })}>
          {key === 'locale' && filters.locale && !locales.includes(filters.locale) && <option value={filters.locale}>{filters.locale}</option>}
          {choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>)}
    </div>
    <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
      <p role="status" data-hf3-library-count>{count} of {rows.length} profiles</p>
      <button type="button" data-hf3-library-reset disabled={Object.entries(defaultLibraryFilters).every(([key, value]) => filters[key] === value)}
        onClick={() => onChange(defaultLibraryFilters)} className="min-h-8 font-semibold enabled:hover:underline disabled:opacity-45">Reset Filters</button>
    </div>
  </section>;
}
