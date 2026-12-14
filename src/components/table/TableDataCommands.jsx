import React, { useState } from 'react';

// Shared command surface. The deck writer and staging service remain the only authorities.
export default function TableDataCommands({ data, compact = false }) {
  const [id, select] = useState('');
  const [offset, page] = useState(0);
  const { busy, state, retained, selected, available } = data;
  const records = retained.slice(offset, offset + 30);
  const record = records.find(row => row.id === id);
  const button = 'min-h-9 rounded-md border border-slate-300 px-2 text-xs disabled:opacity-50 dark:border-slate-600';
  return <fieldset disabled={busy} className="flex min-w-0 flex-wrap justify-center gap-2 p-2 text-slate-700 dark:text-slate-200"
    data-table-data-state={state} aria-label="Table data">
    {compact && <>
      <button type="button" className={button} onClick={data.importCsv}>Import CSV</button>
      <button type="button" className={button} onClick={data.add}>Add Manual</button>
    </>}
    <button type="button" disabled={!available} className={button} onClick={() => data.demo(false)}>Standard demo</button>
    <button type="button" disabled={!available} className={button} onClick={() => data.demo(true)}>Full + EXP demo</button>
    {!compact && selected && <button type="button" className={button} onClick={data.rename}>Rename deck</button>}
    {!compact && retained.length > 0 && <details className="w-full min-w-0 text-xs">
      <summary className="cursor-pointer py-2">Retained recordings ({retained.length})</summary>
      <select className="my-2 w-full rounded bg-white p-2 dark:bg-slate-800" aria-label="Retained recording"
        value={record?.id ?? ''} onChange={e => select(e.target.value)}>
        <option value="">Choose a recording</option>
        {records.map(row => <option key={row.id} value={row.id}>
          {row.publication ? 'Generated' : 'Unverified'} / {row.filename || row.mapKey} / {new Date(row.createdAt).toLocaleString()}
        </option>)}
      </select>
      <div className="flex flex-wrap gap-1">
        {offset > 0 && <button type="button" className={button} onClick={() => page(offset - 30)}>Previous</button>}
        {offset + 30 < retained.length && <button type="button" className={button} onClick={() => page(offset + 30)}>Next</button>}
        <button type="button" className={button} disabled={!record} onClick={() => data.exportRecording(record)}>Export file</button>
        {record && !record.publication && <button type="button" className={button}
          onClick={() => data.attach(record)}>Attach for playback</button>}
      </div>
    </details>}
  </fieldset>;
}
