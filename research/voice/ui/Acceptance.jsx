import { useState } from 'react';
import { api, removeBrowser } from './runner.js';
import { listeningMetrics } from './statistics.js';
import { AudioClip, ClipPages, Select } from './presentation.jsx';
import { displayState, groups, labelHost, languageNames, mb, modelLabel, ms, preview, readiness, representations, runtimeLabel, targetLabel, toLink, voiceLabel } from './presentation.js';

const judgments = ['pending', 'pass', 'concern', 'fail', 'not-applicable'];
const dispositions = ['unreviewed', 'shortlisted', 'accepted', 'rejected', 'deferred', 'blocked'];
const scopes = ['Limited comparison', 'London full', 'PC local generation', 'Potential mobile', 'Potential PC server', 'Imported playback'];
const optionsFor = values => values.map(value => [value, displayState(value)]);
const currentRecords = (rows, key) => [...new Map(rows.map(row => [key(row), row])).values()];
const preflight = { available: 'Configuration registered', adapter: 'Adapter pending', rights: 'Rights review', deferred: 'Deferred', unresolved: 'Unresolved' };

function ListeningForm({ clip, data, action }) {
  const [value, setValue] = useState('pending');
  const [ratings, setRatings] = useState({});
  const [notes, setNotes] = useState('');
  const { config: model, voice, target } = clip.identity;
  const previous = data.judgments.filter(row => row.clip === clip.id);
  const spokenVoice = voiceLabel(data, model, voice, target.language);
  return <section className="review" aria-label="Listening review">
    <h4>Review {modelLabel(data, model)} · {spokenVoice}</h4>
    <small>{languageNames[target.language]} · {targetLabel(target)}</small>
    <details><summary>Exact clip and configuration</summary><small>{model} · {voice} · <code>{clip.id}</code></small></details>
    <p>{preview(target.text, 140)}</p>
    {target.text?.length > 140 && <details><summary>Full text</summary><p>{target.text}</p></details>}
    <AudioClip clip={clip} label={`Play selected review · ${spokenVoice} · ${target.id}`} />
    <div className="form-grid">
      <Select label="Listening verdict" value={value} onChange={setValue} options={optionsFor(judgments)} />
      {listeningMetrics.map(([key, label]) => <Select key={key} label={label} value={ratings[key] ?? ''}
        onChange={score => setRatings({ ...ratings, [key]: Number(score) || null })} options={optionsFor([1, 2, 3, 4, 5])} placeholder="Unscored" />)}
    </div>
    <label>Listening notes<textarea rows="3" value={notes} onChange={event => setNotes(event.target.value)}
      placeholder="Pronunciation, accent, clarity, stress, intonation or missing speech" /></label>
    <div className="row compact"><button onClick={() => action(() => api('/judgments', {
      model, voice, target: target.id, language: target.language, clip: clip.id, value,
      ...Object.fromEntries(listeningMetrics.map(([key]) => [key, ratings[key] ?? null])), notes
    }), 'Listening judgment saved.')}>Save listening judgment</button>
      <a href={toLink(clip.id)}>Export selection</a>
      {data.configurations.find(row => row.id === model)?.privateReview && <a href={toLink(clip.id, true)}>Private review ZIP</a>}
    </div>
    {previous.length > 0 && <ul>{previous.map(row => <li key={row.id}>{displayState(row.value)} · {row.quality ?? 'unscored'}
      {row.imported && ' · Imported review'}{row.notes && ` · ${row.notes}`}</li>)}</ul>}
  </section>;
}

function Comparison({ data, initialClip, action }) {
  const incoming = initialClip && data.clips.find(clip => clip.id === initialClip.id && clip.available);
  const fromLondon = incoming?.identity.target.fixture === data.fixtureHash && ['split','unit'].includes(incoming.identity.target.representation);
  const [language, setLanguage] = useState(fromLondon ? incoming.identity.target.language : 'en');
  const [representation, setRepresentation] = useState(fromLondon ? incoming.identity.target.representation : 'split');
  const [target, setTarget] = useState(fromLondon ? incoming.identity.target.id : '');
  const [selection, setSelection] = useState(incoming?.id ?? '');
  const candidates = data.clips.filter(clip => clip.available && clip.identity.target.fixture === data.fixtureHash
    && clip.identity.target.language === language && clip.identity.target.representation === representation);
  const targets = [...new Map(candidates.map(clip => [clip.identity.target.id, clip.identity.target])).values()]
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  const chosen = targets.find(row => row.id === target) ?? targets[0];
  const matching = [...candidates].reverse().filter(clip => clip.identity.target.id === chosen?.id
    && clip.identity.target.text === chosen.text && clip.identity.target.role === chosen.role)
    .sort((a, b) => modelLabel(data, a.identity.config).localeCompare(modelLabel(data, b.identity.config)));
  const clip = data.clips.find(row => row.id === selection && row.available);
  function changeScope(setter, next) {
    setter(next); setTarget(''); setSelection('');
  }
  return <section className="panel listening-comparison">
    <h3>Listen to the same target</h3>
    <div className="form-grid">
      <Select label="Listening language" value={language} onChange={id => changeScope(setLanguage, id)} options={Object.entries(languageNames)} />
      <Select label="Listening representation" value={representation} onChange={id => changeScope(setRepresentation, id)} options={Object.entries(representations).slice(0, 2)} />
      <Select label="Authored target" value={chosen?.id ?? ''} onChange={id => { setTarget(id); setSelection(''); }}
        options={targets.map(row => [row.id, `${row.role} · ${row.id} · ${preview(row.text, 45)}`])} placeholder="No saved targets" />
    </div>
    {chosen && <details className="shared-text"><summary>{chosen.role} · {chosen.id} · {matching.length} saved clips</summary><p>{chosen.text}</p></details>}
    {clip && <ListeningForm key={clip.id} clip={clip} data={data} action={action} />}
    <ClipPages key={JSON.stringify([language, representation, chosen?.id])} data={data} clips={matching} hideText
      onReview={saved => {
        setSelection(saved.id);
        requestAnimationFrame(() => document.querySelector('[aria-label="Listening review"]')?.scrollIntoView({ block: 'nearest' }));
      }} />
  </section>;
}

function DispositionForm({ data, action, models }) {
  const [configuration, setConfiguration] = useState('');
  const [voice, setVoice] = useState('');
  const [scope, setScope] = useState(scopes[0]);
  const [value, setValue] = useState('shortlisted');
  const [reason, setReason] = useState('');
  const model = models.find(row => row.id === configuration);
  const selected = model?.voices.find(row => row[0] + ':' + row[2] === voice);
  return <details><summary>Record disposition</summary>
    <div className="form-grid">
      <Select label="Configuration" value={configuration} onChange={id => { setConfiguration(id); setVoice(''); }}
        options={models.map(row => [row.id, runtimeLabel(row)])} placeholder="Choose a configuration" />
      <Select label="Voice" value={voice} onChange={setVoice} options={model?.voices.map(([id, name, lang]) =>
        [id + ':' + lang, name + ' · ' + languageNames[lang]]) ?? []} placeholder="Choose a voice" />
      <Select label="Decision" value={value} onChange={setValue} options={optionsFor(dispositions)} />
      <Select label="Usage scope" value={scope} onChange={setScope} options={scopes.map(label => [label, label])} />
    </div>
    <label>Reason<textarea value={reason} onChange={event => setReason(event.target.value)} /></label>
    <button className="secondary" disabled={!selected || !reason.trim()} onClick={() => action(() => api('/dispositions', {
      model: configuration, language: selected[2], voice: selected[0], scope, value, reason
    }), 'Disposition recorded.')}>Save disposition</button>
    <ul>{data.dispositions.filter(row => models.some(model => model.id === row.model)).map(row => <li key={row.id}>
      {voiceLabel(data, row.model, row.voice, row.language)} · {row.scope} · {row.value} · {row.reason}{row.imported && ' · Imported'}</li>)}</ul>
  </details>;
}

const emptyFilters = { language: '', host: '', gate: '', engineering: '', coverage: '', rights: '', listening: '', disposition: '' };

export default function Acceptance({ data, initialClip, installed, action }) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(emptyFilters);
  const [showRegistry, setShowRegistry] = useState(false);
  const modelIds = new Map(data.configurations.map(model => [model.id, model.lead]));
  const attemptsByLead = Object.groupBy(data.attempts, row => modelIds.get(row.model));
  const validClips = data.clips.filter(clip => clip.available && clip.identity.target.fixture === data.fixtureHash
    && ['split','unit'].includes(clip.identity.target.representation));
  const coverage = new Map();
  for (const { identity } of validClips) {
    const key = `${identity.config}:${identity.target.language}:${identity.target.representation}`;
    if (!coverage.has(key)) coverage.set(key, new Set());
    coverage.get(key).add(identity.target.id);
  }
  const getCoverage = (model, lang, rep) => coverage.get(`${model.id}:${lang}:${rep}`)?.size ?? 0;
  const leadRows = data.candidates.map(lead => {
    const models = data.configurations.filter(model => model.lead === lead.id);
    const attempts = attemptsByLead[lead.id] ?? [];
    const runnable = models.filter(model => !readiness(model, installed)).length;
    const windows = models.flatMap(model => groups(model.voices.map(row => row[2])).filter(id => !filters.language || id === filters.language)
      .map(lang => ({ split: getCoverage(model, lang, 'split'), unit: getCoverage(model, lang, 'unit') })));
    const engineering = windows.some(row => row.split === 37 && row.unit === 11) ? 'full' : windows.some(row => row.split || row.unit) ? 'partial' : 'empty';
    const reviews = currentRecords(data.judgments.filter(row => !row.imported && modelIds.get(row.model) === lead.id
      && (!filters.language || row.language === filters.language)), row => row.clip);
    const decisions = currentRecords(data.dispositions.filter(row => !row.imported && modelIds.get(row.model) === lead.id
      && (!filters.language || row.language === filters.language)), row => `${row.model}:${row.language}:${row.voice}:${row.scope}`);
    const listening = !reviews.length || reviews.some(row => row.value === 'pending');
    return { lead, models, attempts, runnable, engineering, reviews, decisions, listening };
  });
  const visible = leadRows.filter(({ lead, models, attempts, engineering, reviews, decisions, listening }) =>
    (!search || [lead.family, lead.name, ...models.map(model => model.runtime)].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    && (!filters.language || lead.languages.includes(filters.language))
    && (!filters.host || models.some(model => model.host === filters.host))
    && (!filters.gate || lead.gate === filters.gate)
    && (!filters.coverage || engineering === filters.coverage)
    && (!filters.engineering || (filters.engineering === 'untested' ? !attempts.length : attempts.some(item => item.state === filters.engineering)))
    && (!filters.rights || models.some(model => model.redistribution) === (filters.rights === 'cleared'))
    && (!filters.listening || (filters.listening === 'pending' ? listening : reviews.some(row => row.value === filters.listening)))
    && (!filters.disposition || (filters.disposition === 'unreviewed' ? !decisions.length : decisions.some(row => row.value === filters.disposition))));
  const families = Object.entries(Object.groupBy(visible, row => row.lead.family));
  const decisionCount = id => leadRows.filter(row => row.decisions.some(decision => decision.value === id)).length;
  const update = key => value => { setFilters(previous => ({ ...previous, [key]: value })); setShowRegistry(true); };
  return <>
    <div className="section-heading"><div><h2 tabIndex={-1}>Acceptance Center</h2><p>Compare saved audio and record Owner listening and usage decisions.</p></div>
      <a className="button secondary" href={toLink()}>Export evidence</a></div>
    <Comparison data={data} initialClip={initialClip} action={action} />
    <section className="panel surface-section">
      <h3>Candidate registry</h3>
      <p>{leadRows.length} leads · {data.configurations.length} configurations · {leadRows.reduce((sum, row) => sum + row.runnable, 0)} ready here</p>
      <small>{leadRows.filter(row => row.engineering === 'full').length} leads with at least one full London benchmark · {leadRows.filter(row => row.engineering === 'partial').length} with partial coverage only · {leadRows.filter(row => !row.models.length).length} without a configuration</small>
      <small>{leadRows.filter(row => row.engineering !== 'empty' && row.listening).length} with London audio awaiting listening · {decisionCount('accepted')} accepted · {decisionCount('rejected')} rejected · {decisionCount('deferred')} disposition deferred · {decisionCount('blocked')} disposition blocked</small>
      <small>{leadRows.filter(row => row.lead.gate === 'deferred').length} preflight deferred · {leadRows.filter(row => row.models.some(model => model.blocked)).length} leads with a blocked configuration</small>
      <div className="registry-filters form-grid"><label>Search candidates<input type="search" value={search}
        placeholder="Provider, model or runtime" onChange={event => { setSearch(event.target.value); setShowRegistry(true); }} /></label></div>
      <details><summary>More candidate filters</summary>
        <div className="form-grid filters">
          <Select label="Catalog language" value={filters.language} onChange={update('language')} options={Object.entries(languageNames)} placeholder="Any language" />
          <Select label="Host" value={filters.host} onChange={update('host')} options={Object.entries(labelHost)} placeholder="Any host" />
          <Select label="Preflight" value={filters.gate} onChange={update('gate')} options={Object.entries(preflight)} placeholder="Any preflight status" />
          <Select label="Engineering history" value={filters.engineering} onChange={update('engineering')} options={optionsFor(['untested','valid','failed','interrupted'])} placeholder="Any engineering status" />
          <Select label="Coverage" value={filters.coverage} onChange={update('coverage')} options={[['full','Full London'],['partial','Partial London'],['empty','No London audio']]} placeholder="Any coverage" />
          <Select label="Export rights" value={filters.rights} onChange={update('rights')} options={[['cleared','Cleared'],['review','Limited or unclear']]} placeholder="Any rights" />
          <Select label="Listening status" value={filters.listening} onChange={update('listening')} options={optionsFor(judgments)} placeholder="Any verdict" />
          <Select label="Disposition" value={filters.disposition} onChange={update('disposition')} options={optionsFor(dispositions)} placeholder="Any disposition" />
        </div>
        <button className="subtle" onClick={() => { setSearch(''); setFilters(emptyFilters); }}>Clear filters</button>
      </details>
      <button className="subtle" aria-expanded={showRegistry} onClick={() => setShowRegistry(!showRegistry)}>{showRegistry ? 'Hide' : 'Browse'} {visible.length} leads by provider</button>
      {showRegistry && <div className="provider-list">
        {!visible.length && <p className="empty">No leads match these filters.</p>}
        {families.map(([family, rows]) => <details key={family} open={search.trim() ? true : undefined}>
          <summary>{family} · {rows.length} leads · {rows.reduce((sum, row) => sum + row.runnable, 0)} ready</summary>
          {rows.map(row => <Candidate key={row.lead.id} row={row} data={data} installed={installed} action={action} getCoverage={getCoverage} />)}
        </details>)}
      </div>}
    </section>
  </>;
}

function Candidate({ row, data, installed, action, getCoverage }) {
  const { lead, models, attempts, runnable, engineering, reviews, decisions } = row;
  return <article className="candidate">
    <h4>{lead.name}</h4>
    <small>{models.length ? `${runnable}/${models.length} configurations ready here` : 'No runnable configuration'} · {engineering === 'empty' ? 'No London audio' : `${engineering === 'full' ? 'Full' : 'Partial'} London coverage`}</small>
    <small>{reviews.length ? groups(reviews.map(item => displayState(item.value))).join(', ') : 'Listening pending'} · {decisions.length
      ? groups(decisions.map(item => displayState(item.value))).join(', ') : 'Disposition unreviewed'}</small>
    <p>{preflight[lead.gate] ?? displayState(lead.gate)} · {lead.reason}</p>
    <details><summary>Provenance and licenses</summary>
      <p>{lead.license} · <a href={lead.source} target="_blank" rel="noreferrer">Upstream source</a></p>
    </details>
    {models.map(model => {
      const installation = data.installations.findLast(item => item.model === model.id && item.state === 'verified');
      return <details key={model.id}>
        <summary>{runtimeLabel(model)}</summary>
        <small>{readiness(model, installed) ?? (model.availability.loaded ? 'Session loaded' : 'Ready here')}</small>
        <small>{groups(model.voices.map(row => row[2])).map(lang =>
          `${languageNames[lang]} ${getCoverage(model, lang, 'split')}/37 split · ${getCoverage(model, lang, 'unit')}/11 full`).join(' · ')}</small>
        <details><summary>Configuration and provenance</summary>
          <small>{model.id} · {model.revision}</small>
          <small>Voices {model.voices.map(row => `${row[1]} (${row[0]}, ${row[2]})`).join(', ')}</small>
          <small>Model assets {mb(installation?.installedModelBytes ?? installation?.footprintBytes ?? model.modelBytes)}
            {' · '}With isolated runtime {mb(installation?.fullFootprintBytes)}</small>
          {model.assets?.length > 0 && <ul>{model.assets.map(([filename, bytes, hash]) => <li key={filename}>{filename} · {mb(bytes)} · <code>{hash}</code></li>)}</ul>}
        </details>
        <div className="row compact"><a href={toLink(model.id)}>Export configuration</a>
          {model.privateReview && <a href={toLink(model.id, true)}>Private review ZIP</a>}
          {(model.host === 'browser' && installed.includes(model.id) || model.assets && model.availability.installed) && <button className="secondary" onClick={() => {
            if (!window.confirm('Remove these model weights? Saved audio and reviews remain.')) return;
            action(async () => {
              if (model.host !== 'browser') return api(`/models/${model.id}/remove`, { confirm: true });
              await removeBrowser(model);
              return api(`/models/${model.id}/browser-record`, { state: 'removed' });
            }, 'Model weights removed.');
          }}>Remove weights</button>}
        </div>
      </details>;
    })}
    {models.length > 0 && <DispositionForm data={data} action={action} models={models} />}
    {attempts.length > 0 && <details><summary>Attempt history · {attempts.length} records</summary>
      <AttemptHistory attempts={attempts} data={data} />
    </details>}
  </article>;
}

function AttemptHistory({ attempts, data }) {
  const [limit, setLimit] = useState(20);
  return <><ul>{[...attempts].reverse().slice(0, limit).map(row => <li key={row.id}>{modelLabel(data, row.model)}
    {' · '}{targetLabel(row.target)} · {displayState(row.state)} · {row.reason || ms(row.metrics?.inferenceMs ?? row.metrics?.onlineWallMs)}</li>)}</ul>
    {limit < attempts.length && <button className="subtle" onClick={() => setLimit(limit + 20)}>Show more attempts</button>}</>;
}
