const finite = Number.isFinite;
const sum = values => values.reduce((total, value) => total + value, 0);
const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
export const listeningMetrics = [['quality', 'Voice quality'], ['pronunciation', 'Pronunciation and accent'],
  ['naturalness', 'Naturalness'], ['clarity', 'Clarity']];
export const metrics = [
  ...listeningMetrics, ['speed', 'Generation speed'], ['cpu', 'CPU efficiency'],
  ['memory', 'Memory'], ['footprint', 'Installation footprint']
];
export const objectiveMetrics = new Set(['speed', 'cpu', 'memory', 'footprint']);
const fingerprint = value => value && Object.keys(value).length
  ? JSON.stringify(Object.entries(value).sort(([left], [right]) => left.localeCompare(right))) : null;

export function comparisonRows(state, language, host, representation, weights, ranking) {
  const coverage = representation === 'split' ? 37 : 11;
  const availableClips = new Set(state.clips.filter(clip => clip.available).map(clip => clip.id));
  const environments = new Map(state.runs.map(run => [run.id, fingerprint(run.environment)]));
  const objective = objectiveMetrics.has(ranking);
  return state.configurations.filter(model => (host === 'online') === (model.host === 'online') && model.voices.some(voice => voice[2] === language))
    .map(model => {
      const attempts = state.attempts.filter(row => row.model === model.id && row.target?.language === language
        && row.target?.fixture === state.fixtureHash && row.target?.representation === representation);
      const timings = new Map();
      for (const row of attempts) {
        if (row.state === 'valid' && availableClips.has(row.clip)) timings.set(row.clip, row);
      }
      // Cached targets carry the original measured attempt, never a cache-read duration.
      const cohorts = state.runs.filter(run => run.fixture === state.fixtureHash && run.language === language && run.representation === representation)
        .map(run => ({
          fingerprint: environments.get(run.id),
          rows: [...new Map(run.items.filter(item => item.model === model.id && timings.has(item.clip))
            .map(item => [item.target.id, timings.get(item.clip)])).values()]
        }));
      const chosenRun = cohorts.reverse().sort((a, b) => b.rows.length - a.rows.length)[0];
      const rows = chosenRun?.rows ?? [];
      const timed = rows.map(row => host === 'online' ? row.metrics.onlineWallMs : row.metrics.inferenceMs);
      const cpu = rows.map(row => row.metrics.cpuMs);
      const audio = rows.map(row => row.metrics.durationMs);
      const rss = rows.map(row => row.metrics.sampledRssBytes);
      const voices = new Set(rows.map(row => row.request.voice));
      const comparedClips = new Set(rows.map(row => row.clip));
      const heard = new Map();
      for (const judgment of state.judgments) {
        if (!judgment.imported && judgment.model === model.id && judgment.fixture === state.fixtureHash && judgment.language === language
          && judgment.representation === representation && comparedClips.has(judgment.clip)) heard.set(`${judgment.voice}:${judgment.target}`, judgment);
      }
      const latest = [...heard.values()];
      const accepts = new Map(state.dispositions.filter(row => !row.imported && row.model === model.id && row.language === language
        && row.scope === 'London full').map(row => [row.voice, row.value]));
      const complete = rows.length === coverage;
      const qualityPass = voices.size > 0 && [...voices].every(voice =>
        latest.some(row => row.voice === voice && row.value === 'pass' && finite(row.quality)))
        && latest.every(row => row.value === 'pass');
      const qualified = complete && qualityPass && (language !== 'en' || model.britishProvenance !== false)
        && [...voices].every(voice => accepts.get(voice) === 'accepted');
      const install = state.installations.findLast(record => record.model === model.id && finite(record.fullFootprintBytes));
      const ratings = Object.fromEntries(listeningMetrics.map(([key]) => {
        const scored = latest.map(row => row[key]).filter(finite);
        return [key, qualityPass && scored.length ? sum(scored) / scored.length : null];
      }));
      const sameTiming = timed.length >= 4 && timed.every(finite);
      const sourceEnvironments = new Set(rows.map(row => environments.get(row.run)));
      const cohortsAgree = sourceEnvironments.size === 1 && sourceEnvironments.has(chosenRun?.fingerprint)
        && Boolean(chosenRun?.fingerprint);
      return { id: model.id, host: model.host, runtime: model.runtime, cover: rows.length, coverage, qualified, complete,
        cohort: chosenRun?.fingerprint ?? null, cohortsAgree, control: model.lead === 'sapi',
        accentUnverified: language === 'en' && model.britishProvenance === false, ...ratings,
        speed: sameTiming ? percentile(timed, .95) : null, median: sameTiming ? percentile(timed, .5) : null,
        rtf: sameTiming && audio.every(finite) ? sum(timed) / sum(audio) : null,
        cpu: audio.length && audio.every(finite) && cpu.every(finite) ? sum(cpu) / sum(audio) : null,
        memory: rss.length && rss.every(finite) ? Math.max(...rss) : null, footprint: install?.fullFootprintBytes ?? null };
    }).map(row => {
      const chosen = ranking === 'balanced' ? metrics
        : ranking === 'mobile' ? metrics.filter(([key]) => ['cpu', 'memory', 'footprint'].includes(key))
          : metrics.filter(([key]) => key === ranking);
      const active = chosen.filter(([key]) => (weights[key] ?? 0) > 0 || !['balanced', 'mobile'].includes(ranking));
      const measured = active.length > 0 && active.every(([key]) => finite(row[key]));
      const gate = objective ? row.complete && row.cohortsAgree && !row.control && !row.accentUnverified : row.qualified;
      const rankEligible = gate && measured;
      const status = !row.complete ? 'Incomplete' : !measured ? 'Unknown metric'
        : objective && row.control ? 'System voice control' : objective && row.accentUnverified ? 'Accent unverified'
          : objective && !row.cohortsAgree ? 'Noncomparable environment' : !gate ? 'Owner qualification pending' : '';
      return { ...row, rankEligible, active, status };
    }).map((row, _index, population) => {
      const cohort = population.filter(peer => peer.rankEligible && peer.cohort === row.cohort
        && (!row.active.some(([key]) => key === 'memory' || key === 'cpu') || peer.host === row.host));
      if (!row.rankEligible || cohort.length < 2) return { ...row, score: null, position: null,
        status: row.status || 'No comparable peer' };
      const values = row.active.map(([key]) => {
        const higher = listeningMetrics.some(([metric]) => metric === key);
        const best = Math[higher ? 'max' : 'min'](...cohort.map(peer => peer[key]));
        const ratio = row[key] === best ? 1 : higher ? row[key] / best : best / row[key];
        const weight = ['balanced', 'mobile'].includes(ranking) ? weights[key] : 1;
        return { ratio, weight };
      });
      return { ...row, score: 100 * sum(values.map(value => value.ratio * value.weight)) / sum(values.map(value => value.weight)),
        position: objective ? 1 + cohort.filter(peer => peer[ranking] < row[ranking]).length : null,
        status: objective ? 'Engineering comparison' : ranking === 'mobile' ? 'Unqualified mobile proxy' : 'Owner qualified' };
    }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.cover - a.cover);
}
