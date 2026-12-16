import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { HardDrive, RefreshCw, Shield, MemoryStick, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { storageMonitor } from '../../services/persistence/storageMonitor.js';
import { formatStorageBytes } from '../../domain/progress/storageSafetyDomain.js';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const ROW_LABELS = Object.freeze({
  // Origin
  origin: 'Browser origin total',
  // Table localStorage categories & live telemetry
  datasetCache: 'Saved decks cache',
  deckProgress: 'Deck progress and queues',
  mastery: 'Legacy Mastery',
  studyTracking: 'Legacy study tracking',
  csvMetadata: 'CSV metadata',
  preferences: 'Preferences',
  'all-decks': 'Saved decks',
  'active-rows': 'Active sheet rows',
  'folder-urls': 'Audio folder URLs',
  'staging-urls': 'Shared staging URLs',
  'table-staged': 'Table staged audio',
  'shared-staged': 'Shared staged audio',
  'sealed-markers': 'Sealed markers',
  'batch-receipts': 'Batch receipts',
  // Book live caches, drafts & checkpoints
  recordings: 'Audio recording cache',
  'preset-drafts': 'Unsaved preset drafts',
  'writers-busy': 'Active Book writers',
  'downloads-running': 'Running downloads',
  'downloads-draft': 'Draft downloads',
  'downloads-outcome': 'Download outcomes',
  inventories: 'Cached inventories',
  'ready-proofs': 'Ready-audio proofs',
  'active-records': 'Active Book records',
  'active-audio': 'Active Book audio',
  workspaces: 'Workspaces',
  cards: 'Cards',
  units: 'Units',
  sentences: 'Sentences',
  bindings: 'Audio bindings',
  presets: 'Audio presets',
  // Retained inventory
  active: 'Active DB pointer',
  previous: 'Previous checkpoint',
  pending: 'Pending checkpoint',
  retainedLegacy: 'Retained legacy DB'
});

const MEASUREMENT_LABELS = Object.freeze({
  'serialized-utf8': 'UTF-8 estimate',
  'blob-payload': 'Blob payload',
  'resident-payload': 'In-memory payload',
  'count-only': 'Count only',
  'origin-estimate': 'Origin estimate'
});

const STATUS_BADGE = Object.freeze({
  ok: {
    label: 'Ready',
    classes: 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300'
  },
  partial: {
    label: 'Partial',
    classes: 'border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300'
  },
  stale: {
    label: 'Needs refresh',
    classes: 'border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300'
  },
  blocked: {
    label: 'Busy',
    classes: 'border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300'
  },
  unavailable: {
    label: 'Unavailable',
    classes: 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
  }
});

const DETAIL_OPTIONS = Object.freeze({
  table: [
    { id: 'summary', label: 'Summary' },
    { id: 'active-checkpoint', label: 'Include Staged' }
  ],
  book: [
    { id: 'summary', label: 'Summary' },
    { id: 'active-checkpoint', label: 'Active DB' },
    { id: 'retained-inventory', label: 'Retained DBs' }
  ]
});

function formatCapturedTime(ts) {
  if (!Number.isFinite(ts)) return 'Not captured';
  try {
    return new Date(ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return 'Captured';
  }
}

function formatRowLabel(id) {
  if (ROW_LABELS[id]) return ROW_LABELS[id];
  return String(id || 'Storage item')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, ch => ch.toUpperCase());
}

function formatRowValue(row) {
  if (!row) return { primary: 'Not observed', secondary: null, unobserved: true };
  if (row.status && row.status !== 'ok') {
    const label = row.status === 'unavailable' ? 'Not observed' : (STATUS_BADGE[row.status]?.label || row.status);
    return { primary: label, secondary: null, unobserved: true };
  }

  const parts = [];
  if (Number.isFinite(row.bytes)) {
    parts.push(formatStorageBytes(row.bytes));
  }
  if (Number.isFinite(row.count)) {
    const unit = row.count === 1 && row.unit === 'entries' ? 'entry' : row.unit || 'entries';
    parts.push(`${row.count} ${unit}`);
  } else if (typeof row.inFlight === 'boolean') {
    parts.push(row.inFlight ? 'Busy' : 'Idle');
  } else if (Number.isFinite(row.inFlight)) {
    parts.push(`${row.inFlight} active`);
  }

  if (parts.length === 0) {
    return { primary: 'Not observed', secondary: null, unobserved: true };
  }

  const meta = [];
  if (Number.isFinite(row.leases) && row.leases > 0) {
    meta.push(`${row.leases} in use`);
  }
  if (Number.isFinite(row.reclaimableBytes) && row.reclaimableBytes > 0) {
    meta.push(`${formatStorageBytes(row.reclaimableBytes)} reclaimable`);
  }
  if (row.capacity?.entries != null) {
    meta.push(`cap ${row.capacity.entries}`);
  } else if (row.capacity?.scopes != null) {
    meta.push(`${row.capacity.scopes} scopes`);
  }

  return {
    primary: parts.join(' · '),
    secondary: meta.length ? meta.join(' · ') : null,
    unobserved: false
  };
}

export default function StorageMonitorSection({
  scope = 'table',
  includeOrigin = true,
  compact = false,
  title = 'Storage Monitor',
  className = ''
}) {
  const snapshot = useSyncExternalStore(
    useCallback(listener => storageMonitor.subscribe(scope, listener), [scope]),
    () => storageMonitor.getSnapshot(scope)
  );
  const originSnapshot = useSyncExternalStore(
    useCallback(listener => includeOrigin ? storageMonitor.subscribe('origin', listener) : () => {}, [includeOrigin]),
    () => includeOrigin ? storageMonitor.getSnapshot('origin') : null
  );
  const detail = snapshot.detail ?? 'summary';
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [trimPlan, setTrimPlan] = useState(null);
  const [trimBusy, setTrimBusy] = useState(false);
  const [trimNotice, setTrimNotice] = useState(null);
  // Refresh belongs to the shared scope. Closing one view must not cancel a sibling's capture.
  const runRefresh = requestedDetail => {
    setTrimPlan(null);
    void storageMonitor.refresh(scope, { detail: requestedDetail }).catch(() => {});
    if (includeOrigin) void storageMonitor.refresh('origin').catch(() => {});
  };

  useEffect(() => {
    const current = storageMonitor.getSnapshot(scope);
    if (!current.refreshing && (!current.detail || current.detail === 'summary')) {
      void storageMonitor.refresh(scope).catch(() => {});
    }
    if (includeOrigin && !storageMonitor.getSnapshot('origin').refreshing) {
      void storageMonitor.refresh('origin').catch(() => {});
    }
  }, [scope, includeOrigin]);

  // Drop any held opaque plan token immediately if snapshot epoch advances.
  useEffect(() => {
    setTrimPlan(null);
  }, [snapshot?.epoch]);

  const detailOptions = DETAIL_OPTIONS[scope] || DETAIL_OPTIONS.table;
  const statusInfo = STATUS_BADGE[snapshot?.status] || STATUS_BADGE.unavailable;

  const recordingsRow = useMemo(
    () => (scope === 'book' ? (snapshot?.rows || []).find(row => row.id === 'recordings') : null),
    [scope, snapshot]
  );

  const canPlanRecordingsTrim = Boolean(
    scope === 'book' &&
    snapshot?.status === 'ok' &&
    !snapshot?.refreshing &&
    recordingsRow?.action === 'trim-idle'
  );

  const handlePlanTrim = () => {
    if (!canPlanRecordingsTrim) return;
    setTrimNotice(null);
    const plan = storageMonitor.planTrim('book', ['recordings'], snapshot.epoch);
    setTrimPlan(plan);
  };

  const handleExecuteTrim = async () => {
    if (!trimPlan || trimBusy) return;
    setTrimBusy(true);
    setTrimNotice(null);
    try {
      const result = await storageMonitor.trimIdle(trimPlan);
      setTrimPlan(null);
      if (result.status === 'ok') {
        setTrimNotice({
          tone: 'ok',
          text: result.released > 0
            ? `Released ${result.released} idle recording URL${result.released === 1 ? '' : 's'}${Number.isFinite(result.bytes) ? ` (${formatStorageBytes(result.bytes)})` : ''}.`
            : 'No idle recording URLs needed trimming.'
        });
      } else if (result.status === 'stale' || result.status === 'invalid') {
        setTrimNotice({
          tone: 'warn',
          text: 'Trim plan expired or Book changed. Refresh and plan again if needed.'
        });
      } else {
        setTrimNotice({
          tone: 'warn',
          text: 'Idle recording URLs cannot be trimmed right now (in use or Book is busy).'
        });
      }
    } finally {
      setTrimBusy(false);
    }
  };

  const originRow = originSnapshot?.originEstimate || null;
  const originHasBoth = originRow?.status === 'ok' && Number.isFinite(originRow.usage) && Number.isFinite(originRow.quota);
  const originHasUsageOnly = originRow?.status === 'ok' && Number.isFinite(originRow.usage) && !Number.isFinite(originRow.quota);

  const rows = snapshot.rows;
  const essentials = compact && detail === 'summary'
    ? rows.filter(row => ['recordings', 'writers-busy', 'downloads-running', 'all-decks', 'active-rows', 'folder-urls'].includes(row.id))
    : rows;
  const canFold = essentials.length > 0 && essentials.length < rows.length;

  return (
    <section
      aria-label={title}
      data-storage-monitor={scope}
      data-storage-monitor-status={snapshot?.status || 'unavailable'}
      className={`rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 ${compact ? 'p-3' : 'p-3.5'} space-y-2.5 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <HardDrive aria-hidden="true" className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100">{title}</h4>
            <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${statusInfo.classes}`}>
              {snapshot?.refreshing ? 'Refreshing…' : statusInfo.label}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            Scope: <span className="font-medium text-slate-700 dark:text-slate-300 capitalize">{scope}</span>
            {' · '}
            {snapshot.capturedAt ? `Captured ${formatCapturedTime(snapshot.capturedAt)}` : 'Not captured'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => runRefresh(detail)}
          disabled={Boolean(snapshot?.refreshing)}
          aria-label={`Refresh ${scope} storage monitor`}
          title="Refresh storage telemetry"
          className={`shrink-0 h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-600 dark:hover:text-indigo-300 inline-flex items-center justify-center transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <RefreshCw aria-hidden="true" className={`w-3.5 h-3.5 ${snapshot?.refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Detail level switcher */}
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100/90 dark:bg-slate-950/70 p-0.5 border border-slate-200/70 dark:border-slate-800">
        {detailOptions.map(option => {
          const active = detail === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              disabled={snapshot.refreshing}
              onClick={() => runRefresh(option.id)}
              className={`flex-1 min-w-0 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                active
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* Snapshot warning banner when stale / partial / unavailable / blocked */}
      {snapshot?.status && snapshot.status !== 'ok' && (
        <div
          role="status"
          className="flex items-start gap-1.5 rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 px-2.5 py-2 text-[10px] text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            {snapshot.status === 'stale' && 'Storage state changed since the last capture. Refresh to inspect current values.'}
            {snapshot.status === 'blocked' && 'Active Book writes are in progress. Detailed database inspection will be available when idle.'}
            {snapshot.status === 'partial' && 'Some storage entries could not be observed cleanly. Unobserved rows are marked honestly.'}
            {snapshot.status === 'unavailable' && 'Storage telemetry is currently unavailable for this scope.'}
            {snapshot.status === 'cancelled' && 'Refresh was interrupted. Click Refresh to inspect again.'}
          </span>
        </div>
      )}

      {/* Telemetry rows */}
      {rows.length > 0 ? (
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 overflow-hidden">
          {(canFold && !inventoryOpen ? essentials : rows).map(row => {
            const formatted = formatRowValue(row);
            const basisLabel = MEASUREMENT_LABELS[row.measurement] || row.measurement;
            const isCache = row.role === 'cache';
            return (
              <div
                key={`${row.environment}-${row.id}`}
                data-storage-row={row.id}
                data-storage-row-status={row.status}
                className="px-2.5 py-1.5 flex items-start justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-medium text-slate-700 dark:text-slate-200 truncate">{formatRowLabel(row.id)}</span>
                    <span
                      className={`inline-flex items-center gap-0.5 rounded px-1 py-0.25 text-[10px] font-semibold ${
                        isCache
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {!isCache && <Shield aria-hidden="true" className="w-2.5 h-2.5" />}
                      {isCache ? 'Cache' : 'Protected'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 dark:text-slate-500">
                    {basisLabel}
                    {row.lifetime === 'tab' ? ' · Session' : ' · Durable'}
                  </div>
                </div>
                <div className="max-w-[52%] text-right [overflow-wrap:anywhere]">
                  <div
                    className={`font-semibold tabular-nums ${
                      formatted.unobserved
                        ? 'text-slate-400 dark:text-slate-500 italic font-normal'
                        : 'text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {formatted.primary}
                  </div>
                  {formatted.secondary && (
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">{formatted.secondary}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 px-2.5 py-2 text-[10px] text-slate-500 dark:text-slate-400">
          {snapshot?.refreshing ? 'Reading storage snapshot…' : 'No storage rows observed for this view.'}
        </p>
      )}

      {canFold && <button type="button" aria-expanded={inventoryOpen}
        onClick={() => setInventoryOpen(open => !open)}
        className="min-h-8 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
        {inventoryOpen ? 'Show essentials' : `Show all ${rows.length} measurements`}
      </button>}

      {/* Book idle recording cache trim (explicit plan -> confirm -> execute, never automatic) */}
      {scope === 'book' && recordingsRow && (
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-slate-700 dark:text-slate-200">Recording memory</p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Release idle audio URLs from memory. Saved recordings stay in Book.
              </p>
            </div>
            {!trimPlan && (
              <button
                type="button"
                disabled={!canPlanRecordingsTrim || trimBusy}
                onClick={handlePlanTrim}
                className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                  canPlanRecordingsTrim
                    ? 'border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                }`}
              >
                Check idle
              </button>
            )}
          </div>

          {trimPlan && (
            <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/70 bg-white dark:bg-slate-900 p-2 space-y-1.5 text-[10px]">
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                {trimPlan.count > 0
                  ? `${trimPlan.count} idle recording URL${trimPlan.count === 1 ? '' : 's'} (${formatStorageBytes(trimPlan.reclaimableBytes)}) ready to release.`
                  : 'No idle recording URLs available to release right now.'}
              </p>
              {trimPlan.blocked?.leased > 0 && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {trimPlan.blocked.leased} recording{trimPlan.blocked.leased === 1 ? ' is' : 's are'} currently in use and will be kept.
                </p>
              )}
              <div className="flex items-center gap-1.5 pt-0.5">
                {trimPlan.count > 0 && (
                  <button
                    type="button"
                    disabled={trimBusy}
                    onClick={handleExecuteTrim}
                    className={`inline-flex items-center gap-1 rounded-md bg-indigo-600 hover:bg-indigo-700 px-2.5 py-1 text-[10px] font-semibold text-white transition-colors disabled:opacity-50 ${SHARED_CONTROL_TOKENS.focusRing}`}
                  >
                    <MemoryStick aria-hidden="true" className="w-3 h-3" />
                    {trimBusy ? 'Trimming…' : 'Release idle URLs'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={trimBusy}
                  onClick={() => setTrimPlan(null)}
                  className={`rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 ${SHARED_CONTROL_TOKENS.focusRing}`}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {trimNotice && (
            <p
              role="status"
              className={`flex items-center gap-1 text-[10px] font-medium ${
                trimNotice.tone === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-amber-700 dark:text-amber-300'
              }`}
            >
              {trimNotice.tone === 'ok'
                ? <CheckCircle2 aria-hidden="true" className="w-3 h-3 shrink-0" />
                : <AlertTriangle aria-hidden="true" className="w-3 h-3 shrink-0" />}
              <span>{trimNotice.text}</span>
            </p>
          )}
        </div>
      )}

      {/* Browser-origin estimate kept strictly separate from attributable totals */}
      {includeOrigin && (
        <div
          data-storage-origin-estimate="true"
          className="flex items-start gap-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800/90 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-1.5 text-[10px] text-slate-500 dark:text-slate-400"
        >
          <Info aria-hidden="true" className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
          <div className="min-w-0">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Browser origin estimate: </span>
            {originHasBoth
              ? `${formatStorageBytes(originRow.usage)} / ${formatStorageBytes(originRow.quota)}`
              : originHasUsageOnly
                ? `${formatStorageBytes(originRow.usage)} (quota unavailable)`
                : 'Not available'}
            <span className="block text-[10px] text-slate-400 dark:text-slate-500">
              All storage on this origin. {originSnapshot.refreshing ? 'Refreshing' : formatCapturedTime(originSnapshot.capturedAt)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
