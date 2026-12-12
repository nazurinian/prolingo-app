import { randomUUID } from 'node:crypto';
import { arch, cpus, platform, release, totalmem } from 'node:os';
import { audioKey } from './audio.mjs';
import { configurations } from './catalog.mjs';
import { fixtureHash, londonPlan } from './london.mjs';
import { now } from './ledger.mjs';

const terminal = ['valid', 'cached', 'failed', 'cancelled', 'interrupted', 'unsupported'];
const environment = { os: platform(), release: release(), arch: arch(), node: process.version,
  cpu: cpus()[0]?.model, logicalCpus: cpus().length, memoryBytes: totalmem() };

export function makeQueue(ledger, configurationStatus) {
  const config = id => configurations.find(item => item.id === id);
  const identity = (model, target, voice) => ({
    config: model.id, runtime: model.runtime, revision: model.revision, precision: model.precision ?? null,
    fixture: target.fixture, target, voice, codec: model.codec, rate: 1, pitch: 0,
    frontend: model.frontend ?? 'provider-default', render: target.representation === 'unit' ? 'direct-unit-joined-with-space-v1' : 'authored-segment-v1'
  });
  const findCache = value => ledger.list('clip').findLast(clip =>
    clip.key === audioKey(value) && ledger.hasAudio(clip.digest));
  const plan = input => {
    if (!Array.isArray(input.configs) || !input.configs.length || input.configs.length > 30
      || new Set(input.configs).size !== input.configs.length) throw Error('Select distinct registered configurations.');
    const targets = londonPlan(input);
    const mode = input.mode ?? 'reuse';
    if (!['reuse', 'regenerate'].includes(mode)) throw Error('Invalid generation mode.');
    return input.configs.flatMap(id => {
      const model = config(id);
      if (!model) throw Error('Unknown configuration.');
      const voices = model.voices.filter(voice => voice[2] === input.language);
      const status = configurationStatus(model);
      return targets.map(target => {
        const chosen = input.voices?.[id]?.[target.role] ?? input.voices?.[id]?.default ?? voices[0]?.[0];
        const voice = voices.find(item => item[0] === chosen);
        let reason = status.reason || (voice ? null : 'No eligible selected voice for this language.');
        if (model.host === 'browser' && !input.browserAvailable?.includes(id)) reason ||= 'Browser weights must be explicitly installed for this origin.';
        if (target.text.length > (model.maxText ?? 0)) reason ||= 'Authored target exceeds the adapter text limit.';
        const request = identity(model, target, voice?.[0] ?? null);
        const cached = voice && mode === 'reuse' ? findCache(request) : null;
        return { model: id, target, request, state: cached ? 'cached' : reason ? 'unsupported' : 'queued',
          clip: cached?.id ?? null, reason: cached ? null : reason };
      });
    });
  };
  const create = input => ledger.atom(() => {
    const tasks = plan(input);
    const run = ledger.save('run', { id: randomUUID(), startedAt: now(), fixture: fixtureHash,
      scope: input.scope, language: input.language, representation: input.representation, mode: input.mode ?? 'reuse',
      label: input.label || 'London campaign', environment });
    for (const task of tasks) ledger.save('item', { ...task, run: run.id, id: randomUUID() });
    return run;
  });
  const active = () => ledger.list('item').find(item => !item.archived && item.state === 'running');
  const complete = (item, state, details = {}) => {
    const attempt = ledger.event('attempt', { job: item.id, run: item.run, model: item.model, target: item.target,
      request: item.request, startedAt: item.startedAt, attempt: item.attempt, state, session: item.session ?? null, ...details });
    const next = { ...item, state, reason: details.reason ?? null, clip: details.clip ?? null, attemptId: attempt.id };
    delete next.lease;
    delete next.expires;
    return ledger.save('item', next);
  };
  const interrupt = force => {
    const item = active();
    if (item && (force || Date.now() > item.expires)) {
      complete(item, 'interrupted', { reason: 'Executor disconnected or Studio restarted.' });
    }
  };
  const next = () => ledger.atom(() => {
    interrupt(false);
    if (active()) return null;
    for (const item of ledger.list('item').filter(row => !row.archived && row.state === 'queued')) {
      const run = ledger.get('run', item.run);
      const cached = run.mode === 'reuse' && findCache(item.request);
      if (cached) {
        ledger.save('item', { ...item, state: 'cached', clip: cached.id });
        continue;
      }
      const leaseMs = (config(item.model).executeTimeoutMs ?? 60000) + 30000;
      return ledger.save('item', { ...item, state: 'running', startedAt: now(), lease: randomUUID(),
        expires: Date.now() + leaseMs, attempt: (item.attempt || 0) + 1 });
    }
    return null;
  });
  const claimed = (id, lease) => {
    const item = ledger.get('item', id);
    if (!item || item.lease !== lease || item.state !== 'running' || Date.now() > item.expires) throw Error('This queue lease ended.');
    return item;
  };
  const touch = (id, lease, session) => {
    const item = claimed(id, lease);
    const leaseMs = (config(item.model).executeTimeoutMs ?? 60000) + 30000;
    return ledger.save('item', { ...item, expires: Date.now() + leaseMs, session: session ?? item.session });
  };
  const publish = (id, lease, bytes, metrics) => ledger.atom(() => {
    const item = claimed(id, lease);
    const clip = ledger.addAudio(bytes, item.request, metrics, { redistribution: config(item.model).redistribution });
    return complete(item, 'valid', { clip: clip.id, digest: clip.digest, metrics });
  });
  const fail = (id, lease, reason) => ledger.atom(() => complete(claimed(id, lease), 'failed', { reason }));
  const control = (runId, action) => ledger.atom(() => {
    const run = ledger.get('run', runId);
    if (!run || run.fixture !== fixtureHash) throw Error('No live London campaign for this ID.');
    if (!['cancel', 'resume', 'retry'].includes(action)) throw Error('Invalid campaign action.');
    for (const item of ledger.list('item').filter(row => !row.archived && row.run === runId)) {
      if (action === 'cancel' && item.state === 'running') complete(item, 'cancelled', { reason: 'Cancelled by operator.' });
      if (action === 'cancel' && item.state === 'queued') ledger.save('item', { ...item, state: 'cancelled', reason: 'Cancelled before inference.' });
      if (action === 'resume' && ['interrupted', 'cancelled'].includes(item.state)
        || action === 'retry' && item.state === 'failed') ledger.save('item', { ...item, state: 'queued', reason: null });
    }
  });
  const summarize = run => {
    const items = ledger.list('item').filter(item => item.run === run.id);
    const counts = Object.fromEntries(['queued', 'running', ...terminal].map(state => [state, items.filter(item => item.state === state).length]));
    return { ...run, observedAt: now(), counts, items };
  };
  return { plan, create, next, active, interrupt, claimed, touch, publish, fail, control, summarize };
}
