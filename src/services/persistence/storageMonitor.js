import { inspectProLingoStorage, estimateBrowserOriginStorage } from './storageSafetyService.js';
import { inspectBookStorage, inspectTableStaging } from './storageInspection.js';
import { sharedStagingUsage } from './audioStagingIndexedDbService.js';
import { tableFolderUsage } from '../audio/audioFolderLifecycleService.js';

const freeze = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
const blank = (scope, epoch, status = 'unavailable') => freeze({ scope, epoch, status, capturedAt: null,
  completeness: 'unknown', refreshing: false, rows: [], warnings: [status], originEstimate: null });
const scopes = ['origin', 'book', 'table'];
const details = ['summary', 'active-checkpoint', 'retained-inventory'];

export function createStorageMonitor({ storage = () => globalThis.localStorage,
  estimate = () => estimateBrowserOriginStorage({ navigatorObject: navigator }),
  staging = inspectTableStaging, retained = () => inspectBookStorage() } = {}) {
  let serial = 0, book, activeRows;
  const plans = new WeakMap();
  const downloadCounts = new WeakMap();
  let projections;
  const states = new Map(scopes.map(scope => [scope, { listeners: new Set(), snapshot: blank(scope, ++serial) }]));
  const state = scope => {
    if (!states.has(scope)) throw TypeError('Invalid storage scope');
    return states.get(scope);
  };
  function publish(slot, snapshot) {
    slot.snapshot = freeze(snapshot);
    if (slot.queued) return;
    slot.queued = true;
    queueMicrotask(() => { slot.queued = false; slot.listeners.forEach(listener => listener()); });
  }
  function invalidate(scope) {
    const slot = state(scope);
    slot.task?.controller.abort();
    slot.task = null;
    publish(slot, blank(scope, ++serial, 'stale'));
  }
  async function collect(scope, detail, signal, epoch) {
    const rows = [], warnings = [];
    const capturedAt = Date.now();
    let status = 'ok', originEstimate = null;
    const add = (id, count, props = {}) => rows.push({ id, count, environment: scope, owner: id,
      lifetime: 'durable', role: 'protected', measurement: 'count-only', bytes: null, unit: 'entries',
      capturedAt, status: 'ok', overlapGroup: null, capacity: null, leases: null, inFlight: null,
      reservedBytes: null, reclaimableBytes: null, action: null, blockedReason: 'protected', ...props });
    const tab = { lifetime: 'tab', blockedReason: 'work-or-use-unknown' };
    try {
      if (scope === 'origin') {
        const { status: result, usage, quota } = await estimate();
        originEstimate = { usage, quota, status: result };
        if (result !== 'ok') status = 'unavailable';
        else if (usage == null || quota == null) status = 'partial';
        add('origin', null, { measurement: 'origin-estimate', bytes: usage, capacity: { bytes: quota }, status });
      } else if (scope === 'table') {
        const { status: inspection, snapshot } = inspectProLingoStorage({ storage: storage() });
        if (inspection !== 'ok') status = inspection === 'partial' ? 'partial' : 'unavailable';
        for (const [id, value] of Object.entries(snapshot.categories)) {
          if (id === 'otherOrigin') continue;
          const measured = status === 'ok' || value.keyCount;
          add(id, measured ? value.keyCount : null, { measurement: 'serialized-utf8', unit: 'keys',
            bytes: measured ? value.bytes : null, status });
        }
        add('all-decks', status === 'ok' ? snapshot.deckCount : null, { status, unit: 'decks' });
        add('active-rows', activeRows ?? null, { ...tab, status: activeRows == null ? 'unavailable' : 'ok' });
        add('folder-urls', null, { ...tab, ...tableFolderUsage() });
        add('staging-urls', null, { ...tab, environment: 'origin', ...sharedStagingUsage() });
        if (detail !== 'summary') {
          const values = await staging(signal);
          for (const id of ['table', 'shared']) add(id + '-staged', values[id].count, {
            measurement: 'blob-payload', bytes: values[id].bytes, environment: id === 'shared' ? 'origin' : scope });
          add('sealed-markers', values.sealed, { environment: 'origin' });
          add('batch-receipts', values.sessions ?? 0, { environment: 'origin' });
        }
      } else {
        const connection = book?.connection;
        if (connection) {
          for (const [id, usage] of Object.entries(connection.audio.usage())) {
            const { entries, ...metrics } = usage;
            add(id, entries, { ...tab, role: 'cache', measurement: 'resident-payload', ...metrics,
              ...(id === 'recordings' && !connection.pendingWrites ? { action: 'trim-idle', blockedReason: null } : {}) });
          }
          add('preset-drafts', connection.presetDrafts?.dirtyCount ?? null, tab);
          add('writers-busy', null, { ...tab, inFlight: connection.pendingWrites });
          const downloads = downloadCounts.get(connection);
          for (const id of ['running', 'draft', 'outcome']) add('downloads-' + id, downloads?.[id] ?? null,
            { ...tab, unit: 'workspaces', overlapGroup: 'download-owners', status: downloads ? 'ok' : 'unavailable' });
          const counts = projections?.();
          if (counts) {
            add('inventories', counts.inventories, { ...tab, capacity: { entries: 8 } });
            add('ready-proofs', counts.proofs, { ...tab, capacity: { scopes: 6, entriesPerScope: 2048 } });
          }
        }
        if (detail === 'retained-inventory') {
          const counts = await retained();
          for (const [id, count] of Object.entries(counts)) add(id, count, {
            unit: ['active', 'previous', 'pending', 'retainedLegacy'].includes(id) ? 'references' : 'databases' });
        } else if (!connection) status = 'unavailable';
        else if (connection.requiresRefresh) status = 'stale';
        else if (detail === 'active-checkpoint') {
          if (connection.pendingWrites) status = 'blocked';
          else {
            const info = await book.databaseManagement.readInformation(signal);
            if (connection.requiresRefresh) status = 'stale';
            else {
              add('active-records', null, { measurement: 'serialized-utf8', bytes: info.recordBytes });
              add('active-audio', info.recordings, { measurement: 'blob-payload', bytes: info.audioBytes });
              for (const key of ['workspaces', 'cards', 'units', 'sentences', 'bindings', 'preferences', 'presets']) add(key, info[key]);
            }
          }
        }
      }
    } catch (error) {
      status = ['partial', 'blocked', 'stale'].includes(error?.status) ? error.status : 'unavailable';
    }
    if (status !== 'ok') warnings.push(status);
    if (signal.aborted) return blank(scope, epoch, 'cancelled');
    if (status === 'stale') return blank(scope, epoch, status);
    return freeze({ scope, epoch, detail, capturedAt, status, refreshing: false, rows, warnings, originEstimate,
      completeness: status === 'ok' ? 'requested-scope' : rows.length ? 'partial' : 'unknown' });
  }
  function refresh(scope, { detail = 'summary', signal } = {}) {
    const slot = state(scope);
    if (!details.includes(detail)) throw TypeError('Invalid storage detail');
    if (signal?.aborted) return Promise.resolve(blank(scope, slot.snapshot.epoch, 'cancelled'));
    if (slot.task?.detail === detail && signal === slot.task.signal && !signal?.aborted) return slot.task.promise;
    slot.task?.controller.abort();
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    const task = { detail, signal, controller };
    slot.task = task;
    const epoch = ++serial;
    publish(slot, { ...slot.snapshot, refreshing: true });
    task.promise = Promise.resolve().then(() => controller.signal.aborted ? blank(scope, epoch, 'cancelled')
      : collect(scope, detail, controller.signal, epoch)).then(snapshot => {
      signal?.removeEventListener('abort', cancel);
      if (slot.task !== task) return blank(scope, epoch, 'stale');
      slot.task = null;
      publish(slot, snapshot);
      return snapshot;
    });
    return task.promise;
  }
  return {
    getSnapshot: scope => state(scope).snapshot,
    subscribe(scope, listener) {
      const { listeners } = state(scope);
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    refresh, invalidate,
    planTrim(scope, cacheIds, expectedEpoch) {
      const snapshot = state(scope).snapshot;
      const connection = book?.connection;
      const available = snapshot.epoch === expectedEpoch && snapshot.status === 'ok' && !snapshot.refreshing;
      const requested = new Set(cacheIds);
      const allowed = scope === 'book' && requested.delete('recordings');
      const ready = available && allowed && connection && !connection.pendingWrites && !connection.requiresRefresh;
      const idle = ready ? connection.audio.planIdleRecordings() : null;
      const plan = freeze({ scope, eligible: idle?.count ? ['recordings'] : [], count: idle?.count ?? 0,
        reclaimableBytes: idle?.bytes ?? 0, expires: Date.now() + 15000, blocked: {
          protectedIds: requested.size, leased: idle?.blocked ?? 0, unavailable: Number(allowed && !ready) } });
      // The public token contains no callbacks, identifiers or bytes. Expire
      // the private references even when a panel keeps an abandoned token.
      const timer = setTimeout(() => plans.delete(plan), 15000);
      timer.unref?.();
      plans.set(plan, { timer, idle, expectedEpoch, connection: ready ? connection : null });
      return plan;
    },
    async trimIdle(plan) {
      const item = plans.get(plan);
      if (!item) return { status: 'invalid', released: 0, bytes: 0, skipped: { invalidPlan: 1 } };
      plans.delete(plan);
      clearTimeout(item.timer);
      const { scope } = plan;
      const { snapshot } = state(scope);
      const { connection, idle, expectedEpoch } = item;
      if (!idle) return { status: 'blocked', released: 0, bytes: 0, skipped: plan.blocked, snapshot };
      if (snapshot.epoch !== expectedEpoch || snapshot.refreshing || plan.expires <= Date.now()
        || book?.connection !== connection || connection.pendingWrites || connection.requiresRefresh) {
        return { status: 'stale', released: 0, bytes: 0, skipped: { stale: plan.count }, snapshot };
      }
      // No await between validating ownership and releasing idle identities.
      const changes = idle.release();
      return { status: 'ok', ...changes, snapshot: await refresh(scope) };
    },
    setActiveRows(count) {
      if (activeRows === count) return;
      activeRows = count;
      invalidate('table');
    },
    observeDownloads(connection, books) {
      if (!connection) return;
      const counts = { running: 0, draft: 0, outcome: 0 };
      for (const value of books.values()) {
        for (const field of Object.keys(counts)) counts[field] += Number(Boolean(value[field]));
      }
      downloadCounts.set(connection, counts);
      if (book?.connection === connection) invalidate('book');
    },
    bindBook(startup, readProjections) {
      book = startup;
      projections = readProjections;
      const changed = () => invalidate('book');
      changed();
      const off = startup.connection?.session.subscribe(changed);
      const offAudio = startup.connection?.audio?.subscribeCoverage(changed);
      return () => {
        off?.();
        offAudio?.();
        if (book === startup) { book = null; projections = null; changed(); }
      };
    }
  };
}
export const storageMonitor = createStorageMonitor();
