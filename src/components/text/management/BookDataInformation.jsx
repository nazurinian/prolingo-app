import { useEffect, useState } from 'react';
import DataFormatGuide from '../../controls/DataFormatGuide.jsx';
import StorageMonitorSection from '../../common/StorageMonitorSection.jsx';

const numeric = new Intl.NumberFormat();
const exactBytes = number => Number.isFinite(number) ? `${numeric.format(number)} bytes` : 'Unavailable';
const humanBytes = number => {
  if (!Number.isFinite(number) || number < 0) return 'Unavailable';
  if (number < 1024) return `${numeric.format(number)} B`;
  const units = ['KiB', 'MiB', 'GiB', 'TiB'];
  let value = number / 1024;
  let idx = 0;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
};

const totals = [
  ['Workspaces', 'workspaces'], ['Cards', 'cards'], ['Units', 'units'], ['Sentences', 'sentences'],
  ['Recording bindings', 'bindings'], ['Presets', 'presets'], ['Saved preference records', 'preferences']
];

const StorageMetric = ({ label, value }) => (
  <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/60 px-3 py-2">
    <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</dt>
    <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-base font-bold tabular-nums text-slate-900 dark:text-white">{humanBytes(value)}</span>
      {Number.isFinite(value) && (
        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">({exactBytes(value)})</span>
      )}
    </dd>
  </div>
);

export default function BookDataInformation({ management }) {
  const [result, setResult] = useState(null);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    management.readInformation(controller.signal).then(
      data => { if (current) setResult({ data, management }); },
      error => { if (current) setResult(previous => ({
        data: previous?.management === management ? previous.data : null, management, error: error.message
      })); }
    );
    return () => { current = false; controller.abort(); };
  }, [management, refresh]);

  const data = result?.management === management ? result.data : null;
  const pending = !result || result.pending || management !== result.management;
  return <section className="min-w-0 space-y-4" aria-label="Book Database Information">
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-800/80" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Active Book library</h3>
          {data && <span className="rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-200">Book schema V2</span>}
        </div>
        <button type="button" disabled={pending} className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:border-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-45 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500"
          onClick={() => { setResult(previous => ({ ...previous, pending: true, error: null })); setRefresh(value => value + 1); }}>{pending && data ? 'Refreshing…' : 'Refresh counts'}</button>
      </div>
      {!result && <p role="status" className="text-slate-600 dark:text-slate-300">Reading library information.</p>}
      {result?.management === management && result.error && <p role="alert" className="text-red-700 dark:text-red-300">{data && 'Showing previous counts. '}{result.error}</p>}
      {data && <>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {totals.map(([label, key]) => <div key={key} className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 dark:border-slate-700/80 dark:bg-slate-900/70">
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">{numeric.format(data[key])}</dd>
          </div>)}
        </dl>
        <p className="text-xs text-slate-500 dark:text-slate-400">Recording bindings count stored references. Several references can share bytes, and availability is checked during playback and backup verification.</p>

        <div className="grid gap-3 pt-1 lg:grid-cols-2">
          <div className="space-y-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 p-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Book-specific storage</h4>
            <dl className="grid gap-2">
              <StorageMetric label="Book audio stored" value={data.audioBytes} />
              <StorageMetric label="Book records as UTF-8" value={data.recordBytes} />
            </dl>
            <p className="text-xs text-slate-500 dark:text-slate-400">Record bytes measure serialized content, settings and audio metadata.</p>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 p-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Browser-wide site estimates</h4>
            <dl className="grid gap-2">
              <StorageMetric label="Browser usage estimate" value={data.storage?.usage} />
              <StorageMetric label="Browser quota estimate" value={data.storage?.quota} />
            </dl>
            <p className="text-xs text-slate-500 dark:text-slate-400">Browser estimates cover this whole site, including storage overhead and other environments.</p>
          </div>
        </div>

        <div className="grid gap-1.5 border-t border-slate-200/80 pt-3 text-xs text-slate-600 dark:border-slate-700/80 dark:text-slate-300">
          <p><strong className="text-slate-800 dark:text-slate-100">Previous Book library:</strong> {data.previous ? 'Available to review in Backup & Restore.' : 'None retained.'}</p>
          <p><strong className="text-slate-800 dark:text-slate-100">Retained Legacy records:</strong> {data.retainedLegacy ? 'Present in retained storage.' : 'None recorded for this Book route.'}</p>
          <p className="text-slate-500 dark:text-slate-400">Open Backup &amp; Restore to verify a saved ZIP. These counts describe the stored inventory.</p>
        </div>
      </>}
    </div>
    <StorageMonitorSection scope="book" includeOrigin title="Live Book Storage & Cache Monitor" />
    <DataFormatGuide environment="book" />
  </section>;
}
