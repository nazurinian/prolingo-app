import { useEffect, useState } from 'react';
import DataFormatGuide from '../../controls/DataFormatGuide.jsx';

const numeric = new Intl.NumberFormat();
const bytes = number => Number.isFinite(number) ? numeric.format(number) + ' bytes' : 'Unavailable';
const totals = [
  ['Workspaces', 'workspaces'], ['Cards', 'cards'], ['Units', 'units'], ['Sentences', 'sentences'],
  ['Recording bindings', 'bindings'], ['Presets', 'presets'], ['Saved preference records', 'preferences']
];

export default function BookDataInformation({ management }) {
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let current = true;
    management.readInformation().then(
      data => { if (current) setResult({ data }); },
      error => { if (current) setResult({ error: error.message }); }
    );
    return () => { current = false; };
  }, [management, refresh]);

  const data = result?.data;
  return <section className="min-w-0 space-y-4" aria-label="Book Database Information">
    <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700" aria-busy={!result}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">Active Book library</h3>
        <button type="button" disabled={!result} className="min-h-9 rounded-md border px-3 text-xs font-semibold dark:border-slate-600"
          onClick={() => { setResult(null); setRefresh(value => value + 1); }}>Refresh counts</button>
      </div>
      {!result && <p role="status">Reading library information.</p>}
      {result?.error && <p role="alert">{result.error}</p>}
      {data && <>
        <p>Book schema V2</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {totals.map(([label, key]) => <div key={key} className="rounded-md bg-slate-100 p-2 dark:bg-slate-900">
            <dt className="text-xs">{label}</dt><dd className="font-semibold tabular-nums">{numeric.format(data[key])}</dd>
          </div>)}
        </dl>
        <p className="text-xs">Recording bindings count stored references. Several references can share bytes, and availability is checked during playback and backup verification.</p>
        <h4 className="pt-1 font-semibold">Storage</h4>
        <dl className="grid gap-1 break-words sm:grid-cols-2">
          <div><dt>Book audio stored</dt><dd>{bytes(data.audioBytes)}</dd></div>
          <div><dt>Book records as UTF-8</dt><dd>{bytes(data.recordBytes)}</dd></div>
          <div><dt>Browser usage estimate</dt><dd>{bytes(data.storage?.usage)}</dd></div>
          <div><dt>Browser quota estimate</dt><dd>{bytes(data.storage?.quota)}</dd></div>
        </dl>
        <p className="text-xs">Record bytes measure serialized content, settings and audio metadata. Browser estimates cover this whole site, including storage overhead and other environments.</p>
        <p>Previous Book library: {data.previous ? 'Available to review in Backup & Restore.' : 'None retained.'}</p>
        <p>Retained Legacy records: {data.retainedLegacy ? 'Present in retained storage.' : 'None recorded for this Book route.'}</p>
        <p className="text-xs">Open Backup &amp; Restore to verify a saved ZIP. These counts describe the stored inventory.</p>
      </>}
    </div>
    <DataFormatGuide environment="book" />
  </section>;
}
