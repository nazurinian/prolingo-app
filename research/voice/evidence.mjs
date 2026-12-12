import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { buildStoredZipBlob } from '../../src/services/audio/browserZipService.js';
import { openPortableAudioZip } from '../../src/services/audio/textStructuredAudioZipArchiveService.js';
import { audioKey, sha256 } from './audio.mjs';
import { candidates, configurations } from './catalog.mjs';
import { fixtureHash } from './london.mjs';

const kinds = ['run', 'item', 'attempt', 'clip', 'judgment', 'disposition', 'installation', 'importConflict'];
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const csv = value => {
  const field = String(value ?? '');
  return '"' + (/^[=+\-@\t\r]/.test(field) ? "'" : '') + field.replaceAll('"', '""') + '"';
};
const textBlob = (text, type = 'text/plain') => new Blob([text], { type });
const clipPath = clip => `audio/${clip.digest}.${clip.identity.codec}`;
const isHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

const privateReviewLeads = new Set(['18', '20', '10', '22', '24']);
const exportAllowed = (clip, privateReview) => {
  const model = configurations.find(row => row.id === clip.identity.config);
  return Boolean(model && (clip.redistribution && model.redistribution
    || privateReview && (model.privateReview || privateReviewLeads.has(model.lead))));
};

export async function exportEvidence(ledger, selection, { privateReview = false } = {}) {
  const chooseRun = ledger.get('run', selection);
  const chooseClip = ledger.get('clip', selection);
  const selectedConfig = configurations.find(row => row.id === selection);
  if (selection && !chooseRun && !chooseClip && !selectedConfig) throw Error('Unknown evidence selection.');
  const records = Object.fromEntries(kinds.map(kind => [kind, ledger.list(kind)]));
  if (selection) {
    records.item = records.item.filter(row => chooseRun ? row.run === selection : chooseClip ? row.clip === selection : row.model === selection);
    const itemIds = new Set(records.item.map(row => row.id));
    records.run = records.run.filter(row => row.id === selection || records.item.some(item => item.run === row.id));
    records.attempt = records.attempt.filter(row => itemIds.has(row.job)
      || chooseRun && row.run === selection || selectedConfig && row.model === selection);
    const clipIds = new Set(records.item.map(row => row.clip).concat(records.attempt.map(row => row.clip), selection));
    records.clip = records.clip.filter(row => clipIds.has(row.id) || selectedConfig && row.identity.config === selection);
    const configIds = new Set(records.clip.map(row => row.identity.config).concat(selection));
    for (const kind of ['judgment', 'disposition', 'installation']) records[kind] = records[kind].filter(row => configIds.has(row.model));
    records.importConflict = [];
  }
  const audio = [], paths = new Set();
  const listening = [];
  for (const clip of records.clip) {
    const bytes = exportAllowed(clip, privateReview) && ledger.original(clip.digest);
    if (!bytes) continue;
    const path = clipPath(clip);
    listening.push(`<tr><th>${escape(clip.identity.target?.id)}</th><td>${escape(clip.identity.target?.text)}</td><td>${escape(clip.identity.config)} / ${escape(clip.identity.voice)}</td><td><audio controls preload="none" src="${path}"></audio></td></tr>`);
    if (paths.has(path)) continue;
    paths.add(path);
    audio.push({ filename: path, blob: new Blob([bytes]) });
  }
  const manifest = { schema: 'prolingo-voice-evidence-v1', fixture: fixtureHash, candidates, configurations,
    scope: privateReview ? 'private-owner-review' : 'export-cleared',
    audioPaths: [...paths], records };
  const csvHeader = ['run', 'configuration', 'target', 'language', 'state', 'attempt', 'local inference ms', 'network wall ms', 'audio ms', 'reason'];
  const csvRows = records.attempt.map(row => [row.run, row.model, row.target?.id, row.target?.language, row.state,
    row.attempt, row.metrics?.inferenceMs, row.metrics?.onlineWallMs, row.metrics?.durationMs, row.reason]);
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>ProLingo Voice Evidence</title><style>body{margin:2rem;font:16px system-ui;color:#16253c}table{border-collapse:collapse}th,td{padding:.6rem;text-align:left;border-bottom:1px solid #ddd}</style>
<h1>ProLingo Voice Evidence</h1><p>${privateReview ? 'Private Owner review. Keep this package local. Assets with unverified local export rights are omitted.' : 'Original clips. Play matching targets to compare. Assets without export clearance are omitted.'}</p>
<table><thead><tr><th>Target</th><th>Text</th><th>Configuration and voice</th><th>Audio</th></tr></thead><tbody>${listening.join('')}</tbody></table></html>`;
  return buildStoredZipBlob([
    { filename: 'manifest.json', blob: textBlob(JSON.stringify(manifest, null, 2), 'application/json') },
    { filename: 'attempts.csv', blob: textBlob([csvHeader, ...csvRows].map(row => row.map(csv).join(',')).join('\n') + '\n', 'text/csv') },
    { filename: 'listen.html', blob: textBlob(html, 'text/html') }, ...audio
  ], { relativePaths: true });
}

export async function importEvidence(ledger, payload, validate) {
  const zip = await openPortableAudioZip(new Blob([payload]));
  const entry = name => zip.entries.find(row => row.filename === name);
  const manifestEntry = entry('manifest.json');
  if (!manifestEntry) throw Error('Missing evidence manifest.');
  const doc = JSON.parse(await (await zip.read(manifestEntry)).text());
  if (doc.schema !== 'prolingo-voice-evidence-v1' || doc.fixture !== fixtureHash) throw Error('Unsupported evidence schema or fixture.');
  for (const kind of kinds) {
    const rows = doc.records?.[kind];
    if (!Array.isArray(rows) || rows.length > 16000 || new Set(rows.map(row => row?.id)).size !== rows.length
      || rows.some(row => typeof row?.id !== 'string' || !/^[\w-]{1,100}$/.test(row.id))) throw Error(`Invalid ${kind} records.`);
  }
  if (!Array.isArray(doc.audioPaths) || new Set(doc.audioPaths).size !== doc.audioPaths.length
    || doc.audioPaths.some(path => typeof path !== 'string' || !/^audio\/[a-f0-9]{64}\.(mp3|wav)$/.test(path))) throw Error('Invalid evidence audio paths.');
  const bytesByHash = new Map();
  for (const clip of doc.records.clip) {
    if (!isHash(clip.key) || !isHash(clip.digest) || clip.key !== audioKey(clip.identity)
      || clip.id !== audioKey([clip.key, clip.digest]) || !['wav','mp3'].includes(clip.identity?.codec)) throw Error('Invalid immutable clip identity.');
    const path = clipPath(clip);
    if (!doc.audioPaths.includes(path)) continue;
    if (!exportAllowed(clip, doc.scope === 'private-owner-review')) {
      throw Error('Imported clip has no export clearance in the registry.');
    }
    if (!bytesByHash.has(clip.digest)) {
      const file = entry(path);
      if (!file) throw Error('Missing original audio in package.');
      const bytes = Buffer.from(await (await zip.read(file)).arrayBuffer());
      if (bytes.length !== clip.bytes || sha256(bytes) !== clip.digest) throw Error('Imported audio checksum or size mismatch.');
      await validate(bytes, clip.identity.codec);
      bytesByHash.set(clip.digest, bytes);
    }
  }
  if (bytesByHash.size !== doc.audioPaths.length) throw Error('Unreferenced audio in package.');
  return ledger.atom(() => {
    for (const [digest, bytes] of bytesByHash) ledger.attachOriginal(digest, bytes);
    const result = { added: 0, duplicate: 0, conflict: 0, audio: bytesByHash.size };
    for (const kind of kinds) {
      for (const original of doc.records[kind]) {
        // Imported campaigns are review archives and never become executable jobs.
        const existing = ledger.get(kind, original.id);
        const scopedReview = ['judgment', 'disposition'].includes(kind);
        const row = kind === 'item' ? { ...original, archived: true }
          : scopedReview && !existing ? { ...original, imported: true }
            : scopedReview ? { ...original, imported: existing.imported ?? undefined } : original;
        if (kind === 'item' && ledger.get(kind, row.id)) {
          const current = ledger.get(kind, row.id);
          result[ledger.append(kind, { ...row, archived: current.archived ?? undefined })]++;
        } else result[ledger.append(kind, row)]++;
      }
    }
    return result;
  });
}

export async function importB1A(ledger, reportFile, audioRoot, validate) {
  const report = JSON.parse(await readFile(reportFile, 'utf8'));
  const result = { clips: 0, missing: 0, failed: 0 };
  for (const profile of report.profiles) {
    const byProfile = { 'wasm-q8': 'kokoro-wasm-q8', 'webgpu-fp32': 'kokoro-webgpu-fp32', 'webgpu-fp16': 'kokoro-webgpu-fp16-b1a' };
    const model = configurations.find(item => item.id === byProfile[profile.profile]);
    if (!model) continue;
    const run = `b1a-${profile.profile}`;
    ledger.append('run', { id: run, label: 'Historical B1-A', fixture: report.corpusVersion, language: 'en',
      scope: 'historical', representation: 'one-shot', startedAt: profile.startedAt, environment: { browser: report.browser, cpu: report.cpu },
      evidence: { initialLoad: profile.initialLoad, cachedReload: profile.cachedReload, batchWallMs: profile.batchWallMs, revision: report.revisionBefore } });
    if (profile.failure) {
      result.failed += 1;
      ledger.append('attempt', { id: `${run}-failed`, run, model: model.id, state: 'failed', reason: profile.failure.split('\n')[0],
        target: { id: 'probe-word', language: 'en', text: 'Water' }, startedAt: profile.startedAt });
    }
    for (const output of profile.outputs) {
      const filename = basename(output.file);
      const bytes = await readFile(join(audioRoot, profile.profile, filename)).catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return null;
      });
      if (bytes && (output.sha256 !== sha256(bytes) || output.bytes !== bytes.length)) throw Error(`B1-A audio checksum mismatch: ${filename}.`);
      const metrics = bytes ? await validate(bytes, 'wav') : null;
      const target = { fixture: report.corpusVersion, id: output.id, language: 'en', text: output.text, representation: 'one-shot' };
      const identity = { config: model.id, revision: model.revision, runtime: model.runtime, codec: 'wav', voice: output.voiceId, rate: 1, target };
      const id = audioKey([run, output.file]);
      ledger.atom(() => {
        const clip = bytes ? ledger.addAudio(bytes, identity, metrics, { redistribution: true, createdAt: profile.startedAt }) : null;
        const row = { id, job: id, run, model: model.id, target, request: identity, state: clip ? 'valid' : 'missing-audio',
          clip: clip?.id ?? null, startedAt: profile.startedAt, metrics: { inferenceMs: output.workerMs, wallMs: output.generationWallMs, durationMs: output.audioMs } };
        ledger.append('attempt', row);
        ledger.append('item', { ...row, archived: true });
      });
      result[bytes ? 'clips' : 'missing'] += 1;
    }
  }
  return result;
}
