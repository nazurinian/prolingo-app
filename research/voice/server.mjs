import express from 'express';
import { createServer as createViteServer } from 'vite';
import react from '@vitejs/plugin-react';
import { lstat, mkdir, readFile, readdir, realpath, statfs } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { candidates, configurations } from './catalog.mjs';
import { openLedger } from './ledger.mjs';
import { makeQueue } from './queue.mjs';
import { makeHosts, verifyAudio } from './hosts.mjs';
import { exportEvidence, importB1A, importEvidence } from './evidence.mjs';
import { fixtureHash, londonPlan, roles, scopes } from './london.mjs';
import { composeSaved } from './composition.mjs';
import { kokoroAssets } from './kokoro-assets.mjs';
import { dataRoot, databaseName, defaultRoot, legacyRoot, privateDataGlob, repository, workspaceDataGlobs } from './storage.mjs';
import { lockAuthority, lockStorage } from './storage-lock.mjs';

const root = dataRoot();
const port = Number(process.env.PROLINGO_VOICE_RESEARCH_PORT || 5221);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid research port.');
const exists = path => lstat(path).then(() => true, error => {
  if (error.code !== 'ENOENT') throw error;
  return false;
});
if (await exists(join(root, '.r3-st-publishing.json')) || root === resolve(defaultRoot) && !await exists(join(root, databaseName))
  && (await exists(root + '.migrating') || await exists(join(legacyRoot, databaseName)))) {
  throw Error('Legacy research data was found. Finish the verified storage migration before starting the default Studio.');
}
await mkdir(root, { recursive: true });
const unlockAuthority = await lockAuthority(root);
const unlockStorage = lockStorage(root);
const ledger = openLedger(join(root, databaseName));
const hosts = makeHosts(root, ledger);
const kokoro = kokoroAssets(root);
for (const model of configurations) await hosts.refresh(model);
await kokoro.refresh();
const config = id => configurations.find(model => model.id === id);
const status = model => model.profile ? kokoro.status(model.profile) : hosts.status(model);
const queue = makeQueue(ledger, status);
const validate = (data, codec, signal) => verifyAudio(data, codec, root, signal);
queue.interrupt(true);

if (process.argv.includes('--import-b1a')) {
  const report = join(repository, 'docs/milestones/ai-voice/b1-a-evidence/measurements.json');
  const evidence = join(root, 'evidence/B1-A-20261212/controlled-run');
  console.log(JSON.stringify(await importB1A(ledger, report, evidence, validate)));
  ledger.close();
  unlockStorage();
  unlockAuthority();
} else {
  const app = express();
  app.disable('x-powered-by');
  const origin = `http://127.0.0.1:${port}`;
  const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repository, encoding: 'utf8', windowsHide: true }).stdout?.trim();
  const implementation = createHash('sha256');
  const sourceDir = join(repository, 'research', 'voice');
  const names = (await readdir(sourceDir, { recursive: true })).filter(path => /\.(mjs|js|jsx|py|ps1)$/.test(path)).sort();
  for (const name of names) implementation.update(name.replaceAll('\\', '/')).update(await readFile(join(sourceDir, name)));
  const hash = `${head ?? 'unversioned'}:${implementation.digest('hex')}`;
  let runningNative;
  app.use((req, res, next) => {
    if (req.headers.host !== `127.0.0.1:${port}`) return res.status(403).end();
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.path.startsWith('/voice-api/') && req.method !== 'GET'
      && req.method !== 'HEAD'
      && (req.get('X-Voice-Studio') !== '1' || (req.get('Origin') && req.get('Origin') !== origin))) return res.status(403).end();
    return next();
  });
  app.use('/voice-api', express.json({ limit: '6mb' }));
  app.get('/', (_req, res) => res.redirect('/ai-voice-studio.html'));
  app.get('/ai-voice-studio.html', (_req, res) => res.sendFile(join(repository, 'ai-voice-studio.html')));
  app.get('/research/voice/ui/studio.css', (_req, res) => res.sendFile(join(repository, 'research/voice/ui/studio.css')));
  const workerSources = join(repository, 'src/services/audio/voiceEngines');
  for (const name of ['kokoroVoice.worker.js', 'kokoroLabProfiles.js']) {
    app.get('/voice-api/kokoro-worker/' + name, (_req, res) => res.sendFile(join(workerSources, name)));
  }
  app.get('/voice-api/kokoro/:revision/*asset', async (req, res) => {
    const path = await kokoro.file(req.params.revision, req.params.asset.join('/'));
    if (!path) return res.sendStatus(404);
    return res.sendFile(path, { cacheControl: false, headers: { 'Cache-Control': 'no-cache' } });
  });
  const state = async () => {
    queue.interrupt(false);
    if (!kokoro.busy()) await kokoro.refresh();
    const disk = await statfs(root);
    const clips = ledger.list('clip').map(clip => ({ ...clip, available: ledger.hasAudio(clip.digest) }));
    return { candidates, configurations: configurations.map(model => ({ ...model, availability: status(model) })),
      scopes, roles, fixtureHash, diskFreeBytes: disk.bavail * disk.bsize, code: hash,
      storage: { root, override: root !== resolve(defaultRoot) },
      runs: ledger.list('run').map(queue.summarize), clips, attempts: ledger.list('attempt'),
      judgments: ledger.list('judgment'), dispositions: ledger.list('disposition'), installations: ledger.list('installation'), conflicts: ledger.list('importConflict') };
  };
  app.get('/voice-api/state', async (_req, res) => res.json(await state()));
  app.get('/voice-api/targets', (req, res) => res.json(londonPlan(req.query)));
  app.post('/voice-api/plan', (req, res) => res.json(queue.plan(req.body)));
  app.post('/voice-api/compose', async (req, res) => {
    if (queue.active() || runningNative) throw Error('Finish generation before composing a saved scope.');
    return res.json(await composeSaved(ledger, root, req.body));
  });
  const busy = () => hosts.busy() || kokoro.busy();
  app.post('/voice-api/runs', (req, res) => {
    if (busy()) throw Error('Wait for model installation before queueing a run.');
    return res.status(201).json(queue.create(req.body));
  });
  app.post('/voice-api/next', (_req, res) => res.json(runningNative || busy() ? null : queue.next()));
  app.post('/voice-api/items/:id/touch', (req, res) => res.json(queue.touch(req.params.id, req.body.lease, req.body.session)));
  app.post('/voice-api/items/:id/fail', (req, res) => res.json(queue.fail(req.params.id, req.body.lease, String(req.body.reason).slice(0, 1000))));
  app.post('/voice-api/items/:id/browser', async (req, res) => {
    const item = queue.claimed(req.params.id, req.body.lease);
    if (config(item.model)?.host !== 'browser') throw Error('Wrong execution host.');
    if (typeof req.body.wave !== 'string') throw Error('Missing browser PCM.');
    const audio = Buffer.from(req.body.wave, 'base64');
    const metrics = await validate(audio, 'wav');
    const timing = Object.fromEntries(['workerMs', 'generationWallMs', 'firstPlayableMs', 'sessionLoadMs']
      .map(key => [key, Number.isFinite(req.body[key]) && req.body[key] >= 0 ? req.body[key] : null]));
    const session = typeof req.body.session === 'string' ? req.body.session.slice(0, 100) : null;
    queue.touch(item.id, req.body.lease, session);
    return res.json(queue.publish(item.id, req.body.lease, audio, { ...metrics, ...timing, inferenceMs: timing.workerMs,
      browser: String(req.body.browser ?? '').slice(0, 180), code: hash }));
  });
  app.post('/voice-api/items/:id/host', async (req, res) => {
    const item = queue.claimed(req.params.id, req.body.lease);
    const model = config(item.model);
    if (!['native', 'online'].includes(model?.host) || runningNative) throw Error('Execution host is unavailable.');
    const controller = new AbortController();
    runningNative = { run: item.run, controller };
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(model.executeTimeoutMs ?? 60000)]);
    try {
      const generated = await hosts.generate(model, item, signal);
      const validation = await validate(generated.audio, model.codec, signal);
      return res.json(queue.publish(item.id, req.body.lease, generated.audio, { ...generated.metrics, ...validation, code: hash }));
    } catch (error) {
      try { return res.json(queue.fail(item.id, req.body.lease, String(error.message).slice(0, 1000))); }
      catch { throw error; }
    } finally { runningNative = null; }
  });
  app.post('/voice-api/runs/:id/control', (req, res) => {
    queue.control(req.params.id, req.body.action);
    if (req.body.action === 'cancel' && runningNative?.run === req.params.id) runningNative.controller.abort();
    return res.json({ ok: true });
  });
  app.post('/voice-api/unload', async (_req, res) => {
    if (runningNative) throw Error('Wait for or cancel the current target before unloading.');
    await hosts.unload();
    return res.json({ ok: true });
  });
  app.post('/voice-api/models/:id/install', async (req, res) => {
    if (req.body.confirm !== true || queue.active() || busy()) throw Error('Explicit confirmation and an idle queue are required.');
    const model = config(req.params.id);
    if (!model?.profile) return res.json(await hosts.install(model));
    const started = performance.now();
    try {
      const result = await kokoro.install(model.profile);
      if (!result.installed) throw Error('The pinned Kokoro runtime files are unavailable. Restore the locked project dependencies.');
      return res.json(ledger.event('installation', { model: model.id, state: 'verified', scope: 'persistent-kokoro',
        files: result.assets.map(asset => [asset.name, asset.bytes, asset.sha256]),
        acquisition: result.assets.map(asset => [asset.name, asset.source]),
        footprintBytes: result.assets.reduce((sum, asset) => sum + asset.bytes, 0), wallMs: Math.round(performance.now() - started) }));
    } catch (error) {
      ledger.event('installation', { model: model.id, state: 'failed', scope: 'persistent-kokoro', reason: error.message });
      throw error;
    }
  });
  app.post('/voice-api/models/:id/remove', async (req, res) => {
    if (req.body.confirm !== true || queue.active() || busy()) throw Error('Explicit confirmation and an idle queue are required.');
    const model = config(req.params.id);
    if (!model?.profile) return res.json(await hosts.remove(model));
    await kokoro.remove(model.profile);
    return res.json(ledger.event('installation', { model: model.id, state: 'removed', scope: 'persistent-kokoro' }));
  });
  app.post('/voice-api/judgments', (req, res) => {
    const { model, language, voice, target, value, quality, pronunciation = null, naturalness = null,
      clarity = null, notes, clip } = req.body;
    const selected = ledger.get('clip', clip);
    if (!selected || !ledger.original(selected.digest) || selected.identity.config !== model
      || selected.identity.voice !== voice || selected.identity.target.id !== target || selected.identity.target.language !== language
      || !['pending','pass','concern','fail','not-applicable'].includes(value)
      || ![quality, pronunciation, naturalness, clarity].every(rating => rating === null || [1,2,3,4,5].includes(rating))
      || typeof notes !== 'string' || notes.length > 3000
      || value === 'not-applicable' && !notes.trim()) throw Error('Invalid listening record.');
    return res.status(201).json(ledger.event('judgment', { model, language, voice, target, fixture: selected.identity.target.fixture,
      representation: selected.identity.target.representation, value, quality, pronunciation, naturalness, clarity, notes, clip }));
  });
  app.post('/voice-api/dispositions', (req, res) => {
    const { model, language, scope, value, reason, voice } = req.body;
    const known = config(model);
    if (!known || !['en','id'].includes(language) || !known.voices.some(item => item[0] === voice && item[2] === language)
      || !['unreviewed','shortlisted','accepted','rejected','deferred','blocked'].includes(value)
      || typeof reason !== 'string' || !reason.trim() || reason.length > 3000 || typeof scope !== 'string' || !scope.trim() || scope.length > 200) {
      throw Error('A reviewed disposition needs a model, language, voice, scope and reason.');
    }
    if (value === 'accepted' && !ledger.list('judgment').some(row => !row.imported && row.model === model && row.language === language
      && row.voice === voice && row.fixture === fixtureHash && row.value === 'pass')) throw Error('An Owner London listening pass is required for accepted scope.');
    return res.status(201).json(ledger.event('disposition', { model, language, voice, scope, value, reason }));
  });
  app.get('/voice-api/audio/:id', (req, res) => {
    const clip = ledger.get('clip', req.params.id);
    const audio = clip && ledger.original(clip.digest);
    if (!audio) return res.status(404).end();
    res.setHeader('Content-Type', clip.identity.codec === 'wav' ? 'audio/wav' : 'audio/mpeg');
    res.setHeader('Content-Disposition', `inline; filename="${clip.digest}.${clip.identity.codec}"`);
    return res.send(audio);
  });
  app.get('/voice-api/export', async (req, res) => {
    const archive = await exportEvidence(ledger, req.query.selection, { privateReview: req.query.private === '1' });
    res.setHeader('Content-Disposition', 'attachment; filename="prolingo-voice-evidence.zip"');
    return res.type('application/zip').send(Buffer.from(await archive.arrayBuffer()));
  });
  app.post('/voice-api/import', express.raw({ type: 'application/zip', limit: '95mb' }), async (req, res) =>
    res.json(await importEvidence(ledger, req.body, (data, codec) => validate(data, codec))));
  app.use('/voice-api', (_req, res) => res.status(404).json({ error: 'Unknown research API path.' }));
  const deny = [...new Set([...workspaceDataGlobs, ...[root, await realpath(root), legacyRoot].map(privateDataGlob)])];
  const vite = await createViteServer({ root: repository, envDir: false, publicDir: false, configFile: false, plugins: [react()],
    cacheDir: join(repository, 'node_modules/.vite-voice-studio', createHash('sha256').update(root).digest('hex').slice(0, 12)),
    optimizeDeps: { entries: ['ai-voice-studio.html'] },
    server: { middlewareMode: true, hmr: false, ws: false, host: '127.0.0.1', cors: false,
      watch: { ignored: deny },
      fs: { strict: true, allow: [repository], deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', ...deny] } },
    appType: 'mpa' });
  app.use(vite.middlewares);
  app.use((error, _req, res, _next) => res.status(error.status || 400).json({ error: String(error.message).slice(0, 1000) }));
  const server = app.listen(port, '127.0.0.1', () => console.log(`Voice Research Studio at ${origin} · ${root}`));
  const stop = async () => {
    runningNative?.controller.abort();
    await hosts.unload();
    queue.interrupt(true);
    server.closeAllConnections();
    server.close();
    await vite.close();
    ledger.close();
    unlockStorage();
    unlockAuthority();
    process.exit(0);
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
