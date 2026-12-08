import React from 'react';
import { DM_INPUT_CLASS } from './dataManagementUiUtils.js';

export default function BookDataHierarchyPicker({ kind, label, items, value, onSelect, disabled }) {
  return <nav aria-label={label} data-book-editor-picker={kind} className="min-w-0 space-y-1.5">
    <label className="block text-xs font-semibold lg:hidden">
      {label}
      <select className={DM_INPUT_CLASS + ' mt-1'} value={value ?? ''} disabled={disabled || !items.length}
        onChange={event => onSelect(event.target.value)}>
        {!items.length && <option value="">None</option>}
        {items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
    </label>
    <h4 className="hidden text-xs font-semibold lg:block">{label}</h4>
    <ul className="custom-scrollbar hidden max-h-[min(38dvh,22rem)] space-y-1 overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-900 lg:block">
      {items.length === 0 && <li className="p-2 text-xs text-slate-500 dark:text-slate-400">None</li>}
      {items.map(item => <li key={item.id}>
        <button type="button" disabled={disabled} aria-current={item.id === value ? 'true' : undefined}
          {...{ [`data-dm-select-${kind}`]: item.id }}
          title={item.label} onClick={() => onSelect(item.id)}
          className={`w-full min-w-0 rounded-lg border px-2 py-1.5 text-left text-xs font-medium
            focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-500 disabled:opacity-45 ${
              item.id === value
                ? 'border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-100'
                : 'border-transparent text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}>
          <span className="line-clamp-2 break-words">{item.label}</span>
        </button>
      </li>)}
    </ul>
  </nav>;
}
