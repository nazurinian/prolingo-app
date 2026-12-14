import React, { useState } from 'react';

// Shared command surface. The deck writer and staging service remain the only authorities.
export default function TableDataCommands({ data, compact = false }) {
  const [id, select] = useState('');
  const [selection, setSelection] = useState([]);
  const [offset, page] = useState(0);
  const { busy, state, retained, selected, available } = data;
  const records = retained.slice(offset, offset + 30);
  const reviewed = records.filter(row => selection.includes(row));
  const record = records.find(row => row.id === id);
  const button = 'min-h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors disabled:opacity-45';
  const primaryButton = 'min-h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 text-xs font-semibold text-white transition-colors disabled:opacity-45';
  return <fieldset disabled={busy} className="flex min-w-0 flex-wrap justify-center gap-2 pt-1 text-slate-700 dark:text-slate-200"
    data-table-data-state={state} aria-label="Table data">
    {compact && <>
      <button type="button" className={primaryButton} onClick={data.importCsv}>Import CSV</button>
      <button type="button" className={button} data-table-add-manual onClick={data.add}>Add Manual</button>
    </>}
    <button type="button" disabled={!available} className={button} onClick={() => data.demo(false)}>Standard demo</button>
    <button type="button" disabled={!available} className={button} onClick={() => data.demo(true)}>Full + EXP demo</button>
    {!compact && selected && <button type="button" className={button} onClick={data.rename}>Rename deck</button>}
    {!compact && data.pendingFolder && <button type="button" className={button} onClick={data.approveFolder}>
      Review folder ({data.pendingFolder.count} pending)
    </button>}
    {!compact && retained.length > 0 && <details className="w-full min-w-0 text-xs">
      <summary className="cursor-pointer py-2">Retained recordings ({retained.length})</summary>
      {data.legacyMatches.length > 0 && <div className="flex flex-wrap gap-1">
        <button type="button" className={button} onClick={() => data.reviewLegacy('attach')}>
          Attach matching legacy ({data.legacyMatches.length})
        </button>
        <button type="button" className={button} onClick={() => data.reviewLegacy('export')}>Export matching legacy ZIP</button>
      </div>}
      <select className="my-2 w-full rounded bg-white p-2 dark:bg-slate-800" aria-label="Retained recording"
        value={record?.id ?? ''} onChange={e => select(e.target.value)}>
        <option value="">Choose a recording</option>
        {records.map(row => <option key={row.id} value={row.id}>
          {row.publication ? 'Generated' : 'Unverified'} / {row.filename || row.mapKey} / {new Date(row.createdAt).toLocaleString()}
        </option>)}
      </select>
      {record && <p className="break-all">{record.id} / {record.size} bytes</p>}
      <div className="flex flex-wrap gap-1">
        {record && <button type="button" className={button} onClick={() => setSelection(prev =>
          prev.includes(record) ? prev.filter(row => row !== record) : [...prev, record])}>
          {reviewed.includes(record) ? 'Unselect' : 'Select for release'}
        </button>}
        {!!reviewed.length && <button type="button" className={button} onClick={() => data.release(reviewed)}>
          Review release ({reviewed.length})
        </button>}
        {offset > 0 && <button type="button" className={button} onClick={() => { setSelection([]); page(offset - 30); }}>Previous</button>}
        {offset + 30 < retained.length && <button type="button" className={button} onClick={() => { setSelection([]); page(offset + 30); }}>Next</button>}
        <button type="button" className={button} disabled={!record} onClick={() => data.exportRecording(record)}>Export file</button>
        {record && !record.publication && <button type="button" className={button}
          onClick={() => data.reviewLegacy('attach', record.id)}>Attach for playback</button>}
      </div>
    </details>}
  </fieldset>;
}
