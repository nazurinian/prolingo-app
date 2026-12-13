import { comparisonRows } from './ui/statistics.js';
import { dataRoot } from './storage.mjs';

const base = 'http://127.0.0.1:' + (process.env.PROLINGO_VOICE_RESEARCH_PORT || '5221');
const response = await fetch(base + '/voice-api/state');
if (!response.ok) throw Error('The research ledger is unavailable.');
const state = await response.json();
if (state.storage?.root !== dataRoot()) throw Error('The report server is using a different research data root.');
if (state.runs.some(run => run.counts.running || run.counts.queued)) throw Error('Finish queued work before capturing the campaign snapshot.');
const group = (rows, key) => Object.groupBy(rows, key);
const counts = rows => Object.fromEntries(Object.entries(group(rows, row => row.state)).map(([key, items]) => [key, items.length]));
const sum = values => values.reduce((total, value) => total + value, 0);
const total = values => values.length && values.every(Number.isFinite) ? sum(values) : null;
const maximum = values => {
  const measured = values.filter(Number.isFinite);
  return measured.length ? Math.max(...measured) : null;
};
const london = state.clips.filter(clip => clip.available && clip.identity.fixture === state.fixtureHash);
const comparisons = Object.fromEntries(['en','id'].flatMap(language => ['split','unit'].flatMap(representation =>
  ['local','online'].map(host => [`${language}/${representation}/${host}`,
    comparisonRows(state, language, host, representation, {}, 'speed').map(({ active: _active, ...entry }) => entry)]))));
const candidates = state.candidates.map(lead => ({
  ...lead, acquisitions: state.installations.filter(row => row.lead === lead.id && row.state === 'acquired'),
  configurations: state.configurations.filter(model => model.lead === lead.id).map(model => {
    const clips = london.filter(clip => clip.identity.config === model.id);
    const attempts = state.attempts.filter(row => row.model === model.id);
    const latestInstall = state.installations.findLast(row => row.model === model.id && row.state === 'verified');
    const languages = Object.fromEntries([...new Set(model.voices.map(([, , language]) => language))].map(language => {
      const sources = clips.filter(row => row.identity.target.language === language);
      const targets = representation => new Set(sources.filter(clip =>
        clip.identity.target.representation === representation).map(clip => clip.identity.target.id)).size;
      return [language, { split: targets('split'), unit: targets('unit'), compositions: targets('composition') }];
    }));
    const coverage = Object.values(languages);
    const engineering = coverage.some(row => row.split === 37 && row.unit === 11) ? 'full-london-in-at-least-one-language'
      : coverage.some(row => row.split || row.unit) ? 'partial-london'
        : attempts.some(row => row.state === 'failed') ? 'validation-or-runtime-failed'
          : model.availability.reason ? 'unavailable' : 'untested';
    return { id: model.id, host: model.host, revision: model.revision, runtime: model.runtime,
      precision: model.precision ?? null, modelBytes: model.modelBytes ?? null, voices: model.voices,
      installed: model.availability.installed, installedReason: model.availability.reason,
      redistribution: model.redistribution ?? false, privateReview: model.privateReview ?? false, britishProvenance: model.britishProvenance ?? null,
      declaredAssetBytes: model.assets ? sum([...model.assets, ...(model.reference ? [model.reference[1]] : [])].map(([,size]) => size)) : null,
      latestInstall: latestInstall ?? null, acquisitions: state.installations.filter(row => row.model === model.id && row.state === 'acquired'),
      coverage: languages, engineering, attempts: counts(attempts),
      historicalOutputs: state.clips.filter(clip => clip.available && clip.identity.config === model.id && clip.identity.fixture !== state.fixtureHash).length,
      distinctLondonOriginals: clips.filter(clip => clip.identity.target.representation !== 'composition').length,
      listening: state.judgments.filter(row => row.model === model.id), dispositions: state.dispositions.filter(row => row.model === model.id) };
  })
}));
const runs = state.runs.map(run => {
  const attempts = state.attempts.filter(row => row.run === run.id);
  const successful = attempts.filter(row => row.state === 'valid');
  const times = attempts.map(row => Date.parse(row.at)).filter(Number.isFinite);
  return { id: run.id, label: run.label, startedAt: run.startedAt, fixture: run.fixture,
    language: run.language, representation: run.representation, scope: run.scope, environment: run.environment,
    coverage: run.counts, attemptCounts: counts(attempts),
    observedBatchWallMs: times.length && run.fixture === state.fixtureHash ? Math.max(...times) - Date.parse(run.startedAt) : null,
    attemptTimings: {
      firstSessionLoadMs: successful.find(row => Number.isFinite(row.metrics.sessionLoadMs))?.metrics.sessionLoadMs ?? null,
      firstInferenceMs: successful[0]?.metrics.inferenceMs ?? null,
      inferenceMs: total(successful.map(row => row.metrics.inferenceMs)),
      networkWallMs: total(successful.map(row => row.metrics.onlineWallMs)),
      cpuMs: total(successful.map(row => row.metrics.cpuMs)),
      peakSampledRssBytes: maximum(successful.map(row => row.metrics.sampledRssBytes)),
      peakProcessRssBytes: maximum(successful.map(row => row.metrics.peakProcessRssBytes)),
      peakSampledVramBytes: maximum(successful.map(row => row.metrics.sampledVramBytes)),
      audioMs: total(successful.map(row => row.metrics.durationMs))
    },
    failures: attempts.filter(row => row.reason).map(row => ({ id: row.id, model: row.model, target: row.target?.id,
      state: row.state, at: row.at, reason: row.reason }))
  };
});
console.log(JSON.stringify({
  schema: 'prolingo-r1-r2-summary-v1', fixture: state.fixtureHash, implementation: state.code,
  totals: { candidates: state.candidates.length, configurations: state.configurations.length, runs: runs.length,
    originals: state.clips.filter(clip => clip.available).length,
    savedCompositions: london.filter(clip => clip.identity.target.representation === 'composition').length,
    londonOriginals: london.filter(clip => clip.identity.target.representation !== 'composition').length,
    historicalOriginals: state.clips.filter(clip => clip.available && clip.identity.fixture !== state.fixtureHash).length,
    unavailableClips: state.clips.filter(clip => !clip.available).length, attempts: counts(state.attempts),
    ownerJudgments: state.judgments.filter(row => !row.imported).length },
  candidates, comparisons, runs
}, null, 2));
