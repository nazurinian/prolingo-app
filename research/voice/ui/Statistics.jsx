import { useState } from 'react';
import { comparisonRows, listeningMetrics, metrics, objectiveMetrics } from './statistics.js';
import { Select } from './presentation.jsx';
import { fmt, labelHost, languageNames, mb, modelLabel, ms, representations, runtimeLabel } from './presentation.js';

const initialWeights = { quality: 4, pronunciation: 0, naturalness: 0, clarity: 0, speed: 2, cpu: 1, memory: 2, footprint: 1 };
const metricValue = (row, criterion) => {
  if (criterion === 'speed') return ms(row.speed);
  if (criterion === 'memory' || criterion === 'footprint') return mb(row[criterion]);
  if (criterion === 'cpu') return Number.isFinite(row.cpu) ? `${fmt(row.cpu)} ms CPU / ms audio` : 'Unknown';
  if (criterion === 'balanced' || criterion === 'mobile') return fmt(row.score, 1);
  return Number.isFinite(row[criterion]) ? `${fmt(row[criterion], 1)} / 5` : 'Unknown';
};

export default function Statistics({ data }) {
  const [language, setLanguage] = useState('en');
  const [host, setHost] = useState('local');
  const [representation, setRepresentation] = useState('split');
  const [ranking, setRanking] = useState('speed');
  const [weights, setWeights] = useState(initialWeights);
  const [selected, setSelected] = useState('');
  const rows = comparisonRows(data, language, host, representation, weights, ranking);
  const objective = objectiveMetrics.has(ranking);
  const mobile = ranking === 'mobile';
  const ranked = rows.filter(row => row.score !== null && !mobile);
  const unavailable = rows.filter(row => !ranked.includes(row));
  const title = ranking === 'speed' ? host === 'online' ? 'Network latency (p95)' : 'Generation speed (p95)'
    : [...metrics, ['balanced', 'Balanced performance'], ['mobile', 'Potential mobile suitability']].find(([id]) => id === ranking)?.[1];
  const model = rows.find(row => row.id === selected);
  const config = data.configurations.find(row => row.id === selected);
  const cohorts = Object.values(Object.groupBy(ranked, row => JSON.stringify([row.cohort,
    ['cpu', 'memory'].includes(ranking) ? row.host : null])));
  function rowName(row) {
    const config = data.configurations.find(model => model.id === row.id);
    return <><strong>{modelLabel(data, row.id)}</strong><small>{runtimeLabel(config)}{row.control ? ' · System voice control' : row.host === 'online' ? ' · Online reference' : ''}</small></>;
  }
  return <>
    <div className="section-heading"><div><h2>Statistics & leaderboard</h2><p>Compare measured London results by language, scope and criterion.</p></div></div>
    <section className="panel statistics">
      <h3>Comparison scope</h3>
      <div className="form-grid">
        <Select label="Language" value={language} onChange={id => { setLanguage(id); setSelected(''); }} options={Object.entries(languageNames)} />
        <Select label="Representation" value={representation} onChange={setRepresentation} options={Object.entries(representations).slice(0, 2)} />
        <Select label="Cohort" value={host} onChange={id => {
          setHost(id); setSelected('');
          if (id === 'online' && ['cpu', 'memory', 'footprint', 'balanced', 'mobile'].includes(ranking)) setRanking('speed');
        }} options={[['local', 'Local inference'], ['online', 'Edge online reference']]} />
      </div>
      <Select label="Criterion" value={ranking} onChange={setRanking} options={[
        ...metrics.filter(([key]) => host === 'local' || !['cpu', 'memory', 'footprint'].includes(key))
          .map(([key, label]) => [key, host === 'online' && key === 'speed' ? 'Network latency' : label]),
        ...(host === 'local' ? [['balanced', 'Balanced performance'], ['mobile', 'Potential mobile suitability']] : [])
      ]} />
      <section className="surface-section">
        <h3>{objective ? 'Engineering leaderboard' : mobile ? 'Mobile suitability' : 'Owner-qualified leaderboard'}</h3>
        <p className="muted">{objective ? 'Provisional ranking of complete, comparable measurements. Owner acceptance remains separate.'
          : mobile ? 'Desktop measurements are available below. Mobile qualification requires physical-device evidence.'
            : 'Ranking requires full coverage, scored listening and acceptance for every tested voice.'}</p>
        <small>{ranked.length} ranked · {unavailable.length} shown for reference or review</small>
        {!ranked.length && <p className="empty">{host === 'online' && objective ? 'Edge is the only online reference in this cohort.' : 'No ranked results for this criterion.'}</p>}
        {cohorts.map((cohort, index) => <div className="table-scroll" key={index}>
          {cohorts.length > 1 && <h4>Cohort {index + 1} · {['cpu', 'memory'].includes(ranking) ? labelHost[cohort[0].host] : 'Matching environment'}</h4>}
          <table className="leaderboard"><thead><tr><th scope="col">Rank</th><th scope="col">Model and runtime</th><th scope="col">{title}</th><th scope="col">Coverage</th></tr></thead>
            <tbody>{cohort.map((row, place) => <tr key={row.id}><td>{row.position ?? place + 1}</td>
              <th scope="row">{rowName(row)}</th><td>{metricValue(row, ranking)}</td><td>{row.cover}/{row.coverage}</td></tr>)}</tbody>
          </table>
        </div>)}
      </section>
      {cohorts.length > 0 && <details className="surface-section"><summary>Comparison charts · {title}</summary>
        {cohorts.map((cohort, index) => {
          const value = row => objective || listeningMetrics.some(([key]) => key === ranking) ? row[ranking] : row.score;
          const max = Math.max(1, ...cohort.map(value));
          return <div className="chart" key={index}>
            {cohorts.length > 1 && <h4>Cohort {index + 1}</h4>}
            {cohort.map(row => <div className="chart-row" key={row.id}>
              <div>{rowName(row)}</div><meter aria-label={modelLabel(data, row.id) + ' ' + title} min={0} max={max} value={value(row)} />
              <span>{metricValue(row, ranking)}</span>
            </div>)}
          </div>;
        })}
      </details>}
      <details className="surface-section" open={unavailable.length > 0 && ranked.length === 0 ? true : undefined}>
        <summary>Unranked measurements and references · {unavailable.length}</summary>
        <div className="table-scroll"><table><thead><tr><th scope="col">Model and runtime</th><th scope="col">Coverage</th>
          <th scope="col">{title}</th><th scope="col">Status</th></tr></thead>
          <tbody>{unavailable.map(row => <tr key={row.id}><th scope="row">{rowName(row)}</th><td>{row.cover}/{row.coverage}</td>
            <td>{metricValue(row, ranking)}</td><td>{mobile ? 'Mobile qualification pending' : row.status}</td></tr>)}</tbody>
        </table></div>
      </details>
      <details className="surface-section"><summary>Detailed metrics and weights</summary>
        <p className="muted">p50 is the median. p95 is the time met by 95% of measured targets. RTF divides measured generation time by audio duration. Unknown means the comparable sample lacks a measurement. Cached audio uses its original timing.</p>
        {host === 'local' && <div className="form-grid">
          {metrics.map(([id, label]) => <label key={id}>{label} weight · {weights[id]}
            <input type="range" min="0" max="10" value={weights[id]} onChange={event => setWeights(previous => ({ ...previous, [id]: Number(event.target.value) }))} /></label>)}
        </div>}
        <div className="table-scroll"><table><thead><tr><th scope="col">Model</th><th scope="col">{host === 'online' ? 'Network p50 / p95' : 'Inference p50 / p95'}</th><th scope="col">RTF</th>
          {host === 'local' && <><th scope="col">CPU ms / audio ms</th><th scope="col">Sampled RSS</th><th scope="col">Install footprint</th></>}
          {listeningMetrics.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr></thead>
          <tbody>{rows.map(row => <tr key={row.id}><th scope="row">{rowName(row)}</th><td>{ms(row.median)} / {ms(row.speed)}</td><td>{fmt(row.rtf, 3)}</td>
            {host === 'local' && <><td>{fmt(row.cpu)}</td><td>{mb(row.memory)}</td><td>{mb(row.footprint)}</td></>}
            {listeningMetrics.map(([key]) => <td key={key}>{fmt(row[key], 1)}</td>)}</tr>)}</tbody></table></div>
      </details>
      <details className="surface-section"><summary>Individual model details</summary>
        <Select label="Configuration" value={selected} onChange={setSelected} placeholder="Choose a configuration"
          options={rows.map(row => [row.id, `${modelLabel(data, row.id)} · ${runtimeLabel(data.configurations.find(config => config.id === row.id))}`])} />
        {model && config && <p>{model.status} · {labelHost[config.host]} · {model.cover}/{model.coverage} covered<br />
          <small>{config.id} · {config.revision}</small></p>}
      </details>
    </section>
  </>;
}
