import { createElement, useCallback, useEffect, useMemo, useState } from 'react';
import { AudioLines, BookOpen, ChartNoAxesCombined, ClipboardCheck } from 'lucide-react';
import { api, cachedModels, createRunner, installBrowser, removeBrowser } from './runner.js';
import { comparisonRows, listeningMetrics, metrics } from './statistics.js';

const tabs = [
  ['studio', 'Voice Testing Studio', AudioLines], ['library', 'Research Library', BookOpen],
  ['acceptance', 'Acceptance Center', ClipboardCheck], ['statistics', 'Statistics & leaderboard', ChartNoAxesCombined]
];
const languageNames = { en: 'British English', id: 'Indonesian' };
const displayState = value => String(value || 'unreviewed').replaceAll('-', ' ');
const mb = value => Number.isFinite(value) ? `${(value / 1048576).toFixed(1)} MiB` : 'Unknown';
const ms = value => Number.isFinite(value) ? (value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`) : 'Unknown';
const fmt = value => Number.isFinite(value) ? value.toFixed(2) : 'Unknown';
const labTitle = 'A Journey to London';
const labelHost = { browser: 'Local browser', native: 'Local native', online: 'Online reference' };
const toLink = (selection = '') => '/voice-api/export?selection=' + encodeURIComponent(selection);
const readyCount = run => (run.counts.valid ?? 0) + (run.counts.cached ?? 0);

function AudioClip({ clip }) {
  if (!clip?.available) return <span className="muted">Original audio unavailable</span>;
  return <audio controls preload="none" src={`/voice-api/audio/${clip.id}`} aria-label={`${clip.identity.config}, ${clip.identity.target.id}, ${clip.identity.voice}`} />;
}

function Campaign({ run, current }) {
  return <article className="campaign">
    <div className="row spread"><strong>{run.label}</strong><code>{run.id.slice(0, 8)}</code></div>
    <div className="muted">{languageNames[run.language]} · {run.scope} · {run.representation} · {new Date(run.startedAt).toLocaleString()}</div>
    <div className="row spread"><span>{readyCount(run)}/{run.items.length} ready</span>
      <span>{run.counts.queued} queued · {run.counts.running} running · {run.counts.failed} failed · {run.counts.unsupported} blocked</span></div>
    {current && <small role="status">Running {current.model} / {current.target.id} · {ms(Date.parse(run.observedAt) - Date.parse(current.startedAt))} elapsed</small>}
    <progress max={Math.max(run.items.length, 1)} value={readyCount(run)} aria-label="Valid audio coverage" />
  </article>;
}

function Testing({ data, installed, runner, refresh, action }) {
  const [language, setLanguage] = useState('en');
  const [scope, setScope] = useState('quick');
  const [representation, setRepresentation] = useState('split');
  const [selected, select] = useState([]);
  const [voices, setVoices] = useState({});
  const [mode, setMode] = useState('reuse');
  const [review, setReview] = useState(null);
  const [working, setWorking] = useState(false);
  const input = { language, scope, representation, configs: selected, voices, mode, browserAvailable: installed };
  const inProgress = data.runs.some(run => run.counts.running || run.counts.queued);
  const available = data.configurations.filter(config => config.voices.some(row => row[2] === language) && !config.blocked);
  const update = setter => event => { setter(event.target.value); setReview(null); };
  const changeVoice = (id, role, voice) => {
    setVoices(previous => ({ ...previous, [id]: { ...previous[id], [role]: voice } }));
    setReview(null);
  };
  const pump = async () => {
    setWorking(true);
    try { await runner.pump(data.configurations, refresh); }
    finally { setWorking(false); }
  };
  const recent = [...data.runs].filter(run => run.fixture === data.fixtureHash).reverse().slice(0, 5);
  return <>
    <div className="section-heading"><div><h2>Voice Testing Studio</h2><p>{labTitle}</p></div>
      <button className="secondary" onClick={() => action(() => runner.release(), 'Sessions unloaded.') } disabled={working}>Unload sessions</button></div>
    <div className="split-layout">
      <section className="panel">
        <h3>Configure a run</h3>
        <div className="form-grid">
          <label>Language<select value={language} onChange={event => { select([]); update(setLanguage)(event); }}>
            {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label>Fixture scope<select value={scope} onChange={update(setScope)}>{data.scopes.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label>Representation<select value={representation} onChange={update(setRepresentation)}><option value="split">Split · authored segment</option><option value="unit">Full · unit</option></select></label>
          <label>Existing audio<select value={mode} onChange={update(setMode)}><option value="reuse">Reuse verified audio</option><option value="regenerate">Regenerate as a new attempt</option></select></label>
        </div>
        <div className="row spread compact"><h3>Configurations</h3><button className="subtle" onClick={() => {
          select(available.filter(model => !model.availability.reason && (model.host !== 'browser' || installed.includes(model.id))).map(model => model.id)); setReview(null);
        }}>Select eligible</button></div>
        {available.map(model => {
          const candidates = model.voices.filter(row => row[2] === language);
          const checked = selected.includes(model.id);
          const waiting = model.host === 'browser' && !installed.includes(model.id);
          const defaultVoice = voices[model.id]?.default ?? candidates[0][0];
          return <div className="model-option" key={model.id}>
            <label className="checkline"><input type="checkbox" checked={checked} onChange={event => {
              select(event.target.checked ? [...selected, model.id] : selected.filter(id => id !== model.id)); setReview(null);
            }} /> <span><strong>{model.id}</strong><small>{labelHost[model.host]} · {model.runtime}</small></span></label>
            {(waiting || model.availability.installed === false) && <div className="row spread compact">
              <small>{mb(model.modelBytes)} reviewed model · {model.availability.reason || 'browser weights unavailable'}</small>
              <button className="secondary" disabled={working || inProgress} onClick={() => {
                if (!window.confirm(`Install ${model.id}? Model file ${mb(model.modelBytes)}. Browser tokenizer, runtime and voice files may also be fetched on explicit generation.`)) return;
                action(async () => {
                  if (model.host !== 'browser') return api(`/models/${model.id}/install`, { confirm: true });
                  const start = performance.now();
                  const proof = await installBrowser(model);
                  return api(`/models/${model.id}/browser-record`, { ...proof, state: 'verified', wallMs: Math.round(performance.now() - start) });
                }, 'Weights downloaded and verified.');
              }}>Install</button>
            </div>}
            {checked && <details><summary>Voice and role mapping · {candidates.find(row => row[0] === defaultVoice)?.[1]}</summary>
              <div className="form-grid roles">
                {['default', ...data.roles].map(role => <label key={role}>{role === 'default' ? 'Default voice' : role}
                  <select value={voices[model.id]?.[role] ?? (role === 'default' ? defaultVoice : '')}
                    onChange={event => changeVoice(model.id, role, event.target.value || undefined)}>
                    {role !== 'default' && <option value="">Use default</option>}
                    {candidates.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                  </select></label>)}
              </div>
              <small>{candidates.length === 1 ? 'Single-voice configuration. Role identity is retained in evidence.' : 'Set role voices explicitly to test speaker differentiation.'}</small>
            </details>}
          </div>;
        })}
        <button disabled={!selected.length} onClick={() => action(async () => {
          setReview({ input, targets: await api('/plan', input) });
        })}>Review plan</button>
        {review && <div className="review">
          <h3>Review {review.targets.length} planned targets</h3>
          {review.input.configs.map(id => {
            const rows = review.targets.filter(row => row.model === id);
            return <div key={id}><strong>{id}</strong>
              <small>{rows.filter(row => row.state === 'queued').length} to generate · {rows.filter(row => row.state === 'cached').length} cached · {rows.filter(row => row.state === 'unsupported').length} blocked</small>
              {[...new Set(rows.map(row => row.reason).filter(Boolean))].map(reason => <small key={reason}>{reason}</small>)}</div>;
          })}
          <details><summary>Exact targets and voices</summary><ol>{review.targets.map(row => <li key={row.model + row.target.id}>{row.model} / {row.target.id} / {row.target.role} / {row.request.voice || 'No voice'} — {row.target.text}</li>)}</ol></details>
          <button disabled={working} onClick={() => action(async () => {
            await api('/runs', review.input);
            setReview(null);
            await refresh();
            await pump();
          })}>Queue reviewed plan</button>
        </div>}
      </section>
      <aside className="panel queue">
        <div className="row spread"><h3>Campaign queue</h3>{inProgress && !working &&
          <button className="secondary" onClick={() => action(pump)}>Run queue</button>}</div>
        <small>{mb(data.diskFreeBytes)} free on the evidence drive</small>
        {!recent.length && <p className="empty">Review a plan to begin a London campaign.</p>}
        {recent.map(run => <div key={run.id}>
          <Campaign run={run} current={run.items.find(item => item.state === 'running')} />
          <div className="row compact">
            {(run.counts.queued > 0 || run.counts.running > 0) && <button className="secondary" onClick={() => action(async () => {
              await api(`/runs/${run.id}/control`, { action: 'cancel' }); runner.stop();
            })}>Cancel</button>}
            {(run.counts.interrupted > 0 || run.counts.cancelled > 0) && <button className="secondary" disabled={working} onClick={() => action(async () => {
              await api(`/runs/${run.id}/control`, { action: 'resume' }); await pump();
            })}>Resume missing</button>}
            {run.counts.failed > 0 && <button className="secondary" disabled={working} onClick={() => action(async () => {
              await api(`/runs/${run.id}/control`, { action: 'retry' }); await pump();
            })}>Retry failed</button>}
          </div>
        </div>)}
      </aside>
    </div>
  </>;
}

function ClipRows({ clips, onReview }) {
  return <div className="clip-list">{clips.map(clip => <article key={clip.id} className="clip">
    <div><strong>{clip.identity.target.id} · {clip.identity.config}</strong>
      <small>{languageNames[clip.identity.target.language]} · {clip.identity.voice} · {clip.identity.codec.toUpperCase()} · {ms(clip.metrics.durationMs)}</small>
      {clip.identity.target.representation === 'one-shot' && <small>Historical B1-A</small>}
      <p>{clip.identity.target.text}</p></div>
    <div className="row"><AudioClip clip={clip} />{clip.available && <a href={`/voice-api/audio/${clip.id}`}>Original</a>}
      {onReview && clip.available && <button className="secondary" onClick={() => onReview(clip)}>Review</button>}</div>
  </article>)}</div>;
}

function Library({ data, action, review }) {
  const [run, setRun] = useState('');
  const [target, setTarget] = useState('');
  const [language, setLanguage] = useState('');
  const [show, setShow] = useState(24);
  const [playing, setPlaying] = useState(false);
  const [playIndex, setPlayIndex] = useState(0);
  const active = data.runs.find(row => row.id === run);
  const runClips = new Set(active?.items.map(row => row.clip) ?? []);
  const clips = data.clips.filter(clip => (!run || runClips.has(clip.id)) && (!language || clip.identity.target.language === language)
    && (!target || clip.identity.target.id === target)).reverse();
  const targets = [...new Set(data.clips.filter(clip => !run || runClips.has(clip.id)).map(clip => clip.identity.target.id))];
  const [card, setCard] = useState('');
  const [unit, setUnit] = useState('');
  const [compositionModel, setCompositionModel] = useState('');
  const [composition, setComposition] = useState(null);
  const compositionModels = [...new Set(active?.items.map(item => item.model) ?? [])];
  const activeModel = compositionModel || compositionModels[0];
  const plan = active?.items.filter(item => item.model === activeModel && (!card || item.target.card === card)
    && (!unit || item.target.unit === unit)) ?? [];
  const sequence = plan.map(item => data.clips.find(clip => clip.id === item.clip && clip.available));
  const compatibleSequence = sequence.length > 0 && sequence.every(Boolean) && new Set(plan.map(item => item.model)).size === 1;
  return <>
    <div className="section-heading"><div><h2>Research Library</h2><p>{data.clips.filter(clip => clip.available).length} original audio assets · {data.attempts.length} attempts</p></div>
      <div className="row"><label className="file-button">Import ZIP<input type="file" accept=".zip,application/zip" onChange={event => {
        const file = event.target.files[0]; if (file) action(() => api('/import', file, { raw: true }), 'Imported evidence reviewed and indexed.');
        event.target.value = '';
      }} /></label><a className="button" href={toLink(run)}>Export {run ? 'campaign' : 'evidence'}</a>
      <a className="button secondary" href={toLink(run) + '&private=1'} title="Local Owner review only. This package can contain research-only audio.">Private review ZIP</a></div>
    </div>
    <section className="panel">
      <div className="form-grid">
        <label>Campaign<select value={run} onChange={event => { setRun(event.target.value); setTarget(''); setPlaying(false); setCard(''); setUnit(''); setCompositionModel(''); setComposition(null); }}>
          <option value="">All campaigns</option>{[...data.runs].reverse().map(row => <option key={row.id} value={row.id}>{row.label} · {row.language.toUpperCase()} · {row.id.slice(0, 8)}</option>)}</select></label>
        <label>Language<select value={language} onChange={event => setLanguage(event.target.value)}><option value="">All languages</option>
          {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Same target<select value={target} onChange={event => setTarget(event.target.value)}><option value="">All targets</option>
          {targets.map(id => <option key={id}>{id}</option>)}</select></label>
      </div>
      {active && <><Campaign run={active} />
        {active.fixture === data.fixtureHash && <div className="row compact">
          {compositionModels.length > 1 && <label>Composition configuration<select value={activeModel}
            onChange={event => { setCompositionModel(event.target.value); setPlaying(false); setComposition(null); }}>
            {compositionModels.map(id => <option key={id}>{id}</option>)}</select></label>}
          <label>Saved scope<select value={card} onChange={event => { setCard(event.target.value); setUnit(''); setPlaying(false); setComposition(null); }}>
            <option value="">Entire selected scope</option>{[...new Set(active.items.map(item => item.target.card))].filter(Boolean).map(id => <option key={id}>{id}</option>)}</select></label>
          {card && <label>Unit<select value={unit} onChange={event => { setUnit(event.target.value); setPlaying(false); setComposition(null); }}><option value="">Whole card</option>
            {[...new Set(active.items.filter(item => item.target.card === card).map(item => item.target.unit))].map(id => <option key={id}>{id}</option>)}</select></label>}
          <button className="secondary" disabled={!compatibleSequence} onClick={() => { setPlayIndex(0); setPlaying(true); }}>Play saved sequence</button>
          <button className="secondary" disabled={!compatibleSequence || active.scope === 'quick' && Boolean(card)} onClick={() => action(async () => {
            const saved = await api('/compose', { runId: run, model: activeModel, card: card || null, unit: unit || null });
            setComposition(saved.id);
          }, 'Saved composition is ready to replay.')}>Save composed WAV</button>
          <small>Requires one configuration with complete saved coverage. Composition preserves authored order and recorded voices.</small></div>}
        {composition && <ClipRows clips={data.clips.filter(clip => clip.id === composition)} onReview={review} />}
        {playing && sequence[playIndex] && <div className="row"><span>{playIndex + 1}/{sequence.length} · {sequence[playIndex].identity.target.role}</span>
          <audio key={sequence[playIndex].id} controls autoPlay src={`/voice-api/audio/${sequence[playIndex].id}`}
            onEnded={() => { if (playIndex + 1 < sequence.length) setPlayIndex(playIndex + 1); else setPlaying(false); }} />
          <button className="secondary" onClick={() => setPlaying(false)}>Stop</button></div>}
        <details><summary>Attempt history and blocked targets</summary>
          <ul>{data.attempts.filter(item => item.run === run).map(item => <li key={item.id}>{item.model} · {item.target?.id} · {item.state} · {item.reason || ms(item.metrics?.inferenceMs ?? item.metrics?.onlineWallMs)}</li>)}
            {active.items.filter(item => item.state === 'unsupported').map(item => <li key={item.id}>{item.model} · {item.target.id} · {item.reason}</li>)}</ul></details>
      </>}
      <ClipRows clips={clips.slice(0, show)} onReview={review} />
      {!clips.length && <p className="empty">No clips match these filters.</p>}
      {clips.length > show && <button className="secondary" onClick={() => setShow(previous => previous + 24)}>Show more ({clips.length - show})</button>}
    </section>
  </>;
}

function ListeningForm({ clip, data, action }) {
  const [value, setValue] = useState('pending');
  const [ratings, setRatings] = useState({});
  const [notes, setNotes] = useState('');
  const { config: model, voice, target } = clip.identity;
  const previous = data.judgments.filter(row => row.clip === clip.id);
  return <div className="review" id="listening-form">
    <h3>Review {clip.identity.target.id} · {model}</h3>
    <p>{target.text}</p><AudioClip clip={clip} />
    <div className="form-grid">
      <label>Listening verdict<select value={value} onChange={event => setValue(event.target.value)}>
        {['pending','pass','concern','fail','not-applicable'].map(name => <option key={name} value={name}>{displayState(name)}</option>)}</select></label>
      {listeningMetrics.map(([key, label]) => <label key={key}>{label}<select value={ratings[key] ?? ''}
        onChange={event => setRatings({ ...ratings, [key]: Number(event.target.value) || null })}><option value="">Unscored</option>
        {[1,2,3,4,5].map(score => <option key={score}>{score}</option>)}</select></label>)}
    </div>
    <label>Listening notes<textarea rows="3" value={notes} onChange={event => setNotes(event.target.value)}
      placeholder="Pronunciation, accent, clarity, stress, intonation or missing speech" /></label>
    <button onClick={() => action(() => api('/judgments', { model, voice, target: target.id, language: target.language,
      clip: clip.id, value, ...Object.fromEntries(listeningMetrics.map(([key]) => [key, ratings[key] ?? null])), notes }), 'Listening judgment saved.')}>Save listening judgment</button>
    {previous.length > 0 && <ul>{previous.map(row => <li key={row.id}>{displayState(row.value)} · {row.quality ?? 'unscored'} · {row.notes}</li>)}</ul>}
  </div>;
}

function Acceptance({ data, recentClip, setRecentClip, installed, action }) {
  const [search, setSearch] = useState('');
  const [family, setFamily] = useState('');
  const [language, setLanguage] = useState('');
  const [gate, setGate] = useState('');
  const [host, setHost] = useState('');
  const [test, setTest] = useState('');
  const [owner, setOwner] = useState('');
  const [license, setLicense] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [coverageFilter, setCoverageFilter] = useState('');
  const [active, setActive] = useState('1');
  const [listen, setListen] = useState('');
  const [compareLanguage, setCompareLanguage] = useState('en');
  const [disposition, setDisposition] = useState('shortlisted');
  const [scope, setScope] = useState('Limited comparison');
  const [reason, setReason] = useState('');
  const [reviewModel, setReviewModel] = useState('');
  const [reviewVoice, setReviewVoice] = useState('');
  const chosenModel = data.configurations.find(model => model.id === reviewModel);
  const selectedVoice = chosenModel?.voices.find(row => row[0] + ':' + row[2] === reviewVoice);
  const configs = lead => data.configurations.filter(model => model.lead === lead);
  const leadAttempts = lead => data.attempts.filter(item => configs(lead).some(model => model.id === item.model));
  const leadClips = lead => data.clips.filter(item => configs(lead).some(model => model.id === item.identity.config) && item.available);
  const clip = recentClip && data.clips.find(item => item.id === recentClip.id);
  const leadId = clip ? data.configurations.find(model => model.id === clip.identity.config)?.lead : active;
  const candidate = data.candidates.find(lead => lead.id === leadId);
  const selected = candidate ? configs(candidate.id) : [];
  const compareTarget = clip?.identity.target.id || listen;
  const playable = compareTarget ? data.clips.filter(item => item.identity.target.id === compareTarget
    && item.identity.target.language === (clip?.identity.target.language || compareLanguage)
    && (!clip || item.identity.target.fixture === clip.identity.target.fixture))
    : leadClips(leadId).filter(item => item.identity.target.fixture === data.fixtureHash).slice(0, 6);
  const filtered = data.candidates.filter(lead => {
    const models = configs(lead.id), attempts = leadAttempts(lead.id);
    const values = data.judgments.filter(row => models.some(model => model.id === row.model)).map(row => row.value);
    const decisions = data.dispositions.filter(row => models.some(model => model.id === row.model)).map(row => row.value);
    const coverageByConfig = new Map();
    for (const item of leadClips(lead.id)) {
      const target = item.identity.target;
      if (target.fixture !== data.fixtureHash || target.representation === 'composition' || language && target.language !== language) continue;
      const key = item.identity.config + ':' + target.language;
      if (!coverageByConfig.has(key)) coverageByConfig.set(key, new Set());
      coverageByConfig.get(key).add(target.id);
    }
    const maximumCoverage = Math.max(0, ...[...coverageByConfig.values()].map(positions => positions.size));
    const valid = attempts.some(item => item.state === 'valid');
    return (!search || (lead.name + lead.family + models.map(model => model.runtime).join(' ')).toLowerCase().includes(search.toLowerCase()))
      && (!family || lead.family === family) && (!language || lead.languages.includes(language)) && (!gate || lead.gate === gate)
      && (!host || models.some(model => model.host === host))
      && (!license || (license === 'review' ? !models.some(model => model.redistribution) : models.some(model => model.redistribution)))
      && (!coverageFilter || (coverageFilter === 'partial' ? maximumCoverage > 0 && maximumCoverage < 48 : coverageFilter === 'full' ? maximumCoverage === 48 : maximumCoverage === 0))
      && (!test || (test === 'untested' ? !attempts.length : test === 'valid' ? valid : attempts.some(item => item.state === test)))
      && (!owner || (owner === 'pending' ? !values.length || values.includes('pending') : values.includes(owner)))
      && (!decisionFilter || (decisionFilter === 'unreviewed' ? !decisions.length : decisions.includes(decisionFilter)));
  });
  const familySummaries = [...new Set(data.candidates.map(lead => lead.family))].map(name => {
    const leads = data.candidates.filter(lead => lead.family === name);
    const originals = leads.flatMap(lead => leadClips(lead.id))
      .filter(clip => clip.identity.fixture === data.fixtureHash && clip.identity.target.representation !== 'composition');
    return [name, leads.length, originals.length];
  });
  return <>
    <div className="section-heading"><div><h2>Acceptance Center</h2><p>{data.candidates.length} leads · {data.configurations.length} registered configurations · {data.judgments.length} listening judgments</p></div>
      <a className="button secondary" href={toLink(clip?.id)}>Export selection</a></div>
    <div className="split-layout acceptance">
      <aside className="panel">
        <h3>Candidate registry</h3>
        <label>Search family, model or runtime<input value={search} onChange={event => setSearch(event.target.value)} /></label>
        <div className="form-grid filters">
          <label>Engine family<select value={family} onChange={event => setFamily(event.target.value)}><option value="">All</option>
            {familySummaries.map(([name, leads, originals]) => <option key={name} value={name}>{name} · {leads} leads · {originals} London clips</option>)}</select></label>
          <label>Language<select value={language} onChange={event => setLanguage(event.target.value)}><option value="">All</option><option value="en">English</option><option value="id">Indonesian</option></select></label>
          <label>Host<select value={host} onChange={event => setHost(event.target.value)}><option value="">All</option>{Object.entries(labelHost).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label>Preflight<select value={gate} onChange={event => setGate(event.target.value)}><option value="">All</option>{[...new Set(data.candidates.map(lead => lead.gate))].map(id => <option key={id}>{id}</option>)}</select></label>
          <label>Engineering<select value={test} onChange={event => setTest(event.target.value)}><option value="">All</option>{['untested','valid','failed','interrupted'].map(id => <option key={id}>{id}</option>)}</select></label>
          <label>Coverage<select value={coverageFilter} onChange={event => setCoverageFilter(event.target.value)}><option value="">All</option><option value="empty">No London clips</option><option value="partial">Some London clips</option><option value="full">All target positions</option></select></label>
          <label>Export rights<select value={license} onChange={event => setLicense(event.target.value)}><option value="">All</option><option value="cleared">Cleared</option><option value="review">Limited or unclear</option></select></label>
          <label>Listening<select value={owner} onChange={event => setOwner(event.target.value)}><option value="">All</option>{['pending','pass','concern','fail','not-applicable'].map(id => <option key={id}>{id}</option>)}</select></label>
          <label>Disposition<select value={decisionFilter} onChange={event => setDecisionFilter(event.target.value)}><option value="">All</option>{['unreviewed','shortlisted','accepted','rejected','deferred','blocked'].map(id => <option key={id}>{id}</option>)}</select></label>
        </div>
        <div className="registry">{filtered.map(lead => <button key={lead.id} className="registry-item" aria-pressed={leadId === lead.id}
          onClick={() => { setActive(lead.id); setRecentClip(null); setListen(''); setReviewModel(''); setReviewVoice(''); }}>
          <strong>{lead.name}</strong><small>{lead.family} · {lead.languages.join('/').toUpperCase()} · {leadClips(lead.id).length} valid originals</small>
          <span className="status">{lead.gate}</span></button>)}</div>
      </aside>
      <section className="panel detail">
        {candidate && <>
          <div className="row spread"><h3>{candidate.name}</h3><span className="status">{candidate.gate}</span></div>
          <p>{candidate.reason}</p><p>{candidate.license} · <a href={candidate.source} target="_blank" rel="noreferrer">Upstream source</a></p>
          {selected.map(model => {
            const outputs = data.clips.filter(item => item.available && item.identity.config === model.id && item.identity.target.fixture === data.fixtureHash);
            const installation = data.installations.findLast(row => row.model === model.id && row.state === 'verified');
            const installedText = model.host === 'browser' ? installed.includes(model.id) ? 'Weights cached in this browser' : 'Weights absent in this browser'
              : model.availability.installed === true ? 'Verified installation' : model.availability.installed === false ? 'Unavailable' : 'Provider or system-managed';
            return <article className="campaign" key={model.id}><strong>{model.id}</strong><small>{model.runtime} · {model.revision} · {mb(model.modelBytes)}</small>
              <small>{installedText}{model.availability.loaded ? ' · session loaded' : ''}</small>
              {installation && <small>Model assets {mb(installation.installedModelBytes ?? installation.footprintBytes)} · with isolated runtime {mb(installation.fullFootprintBytes)}</small>}
              <small>{model.blocked || ['en','id'].map(lang => `${lang.toUpperCase()} ${new Set(outputs.filter(item => item.identity.target.language === lang && item.identity.target.representation === 'split').map(item => item.identity.target.id)).size}/37 split, ${new Set(outputs.filter(item => item.identity.target.language === lang && item.identity.target.representation === 'unit').map(item => item.identity.target.id)).size}/11 units`).join(' · ')}</small>
              <div className="row"><a href={toLink(model.id)}>Export configuration</a>
                {model.privateReview && <a href={toLink(model.id) + '&private=1'}>Private review ZIP</a>}
                {(model.host === 'browser' && installed.includes(model.id) || model.assets && model.availability.installed) &&
                  <button className="secondary" onClick={() => {
                    if (!window.confirm('Remove these model weights? Saved audio and reviews remain.')) return;
                    action(async () => {
                      if (model.host !== 'browser') return api(`/models/${model.id}/remove`, { confirm: true });
                      await removeBrowser(model);
                      return api(`/models/${model.id}/browser-record`, { state: 'removed' });
                    }, 'Model weights removed.');
                  }}>Remove weights</button>}</div>
            </article>;
          })}
          {selected.length > 0 && <details><summary>Record disposition</summary>
            <div className="form-grid">
              <label>Configuration<select value={reviewModel} onChange={event => { setReviewModel(event.target.value); setReviewVoice(''); }}>
                <option value="">Select</option>{selected.map(model => <option key={model.id}>{model.id}</option>)}</select></label>
              <label>Voice<select value={reviewVoice} onChange={event => setReviewVoice(event.target.value)}><option value="">Select</option>
                {chosenModel?.voices.map(([id, name, lang]) => <option key={id + ':' + lang} value={id + ':' + lang}>{name} · {lang.toUpperCase()}</option>)}</select></label>
              <label>Decision<select value={disposition} onChange={event => setDisposition(event.target.value)}>
                {['unreviewed','shortlisted','accepted','rejected','deferred','blocked'].map(id => <option key={id}>{id}</option>)}</select></label>
              <label>Usage scope<select value={scope} onChange={event => setScope(event.target.value)}><option>Limited comparison</option><option>London full</option><option>PC local generation</option><option>Potential mobile</option><option>Potential PC server</option><option>Imported playback</option></select></label>
            </div>
            <label>Reason<textarea value={reason} onChange={event => setReason(event.target.value)} /></label>
            <button disabled={!selectedVoice || !reason.trim()} onClick={() => action(() => api('/dispositions', {
              model: reviewModel, language: selectedVoice[2], voice: selectedVoice[0], scope, value: disposition, reason
            }), 'Disposition recorded.')}>Save disposition</button>
          </details>}
          {selected.length > 0 && <div className="row compact"><label>Comparison language<select value={clip?.identity.target.language || compareLanguage}
            onChange={event => { setRecentClip(null); setCompareLanguage(event.target.value); }}>
            {Object.entries(languageNames).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            <label>Compare saved target<select value={compareTarget}
            onChange={event => { setRecentClip(null); setListen(event.target.value); }}><option value="">Recent London clips</option>
            {[...new Set(leadClips(candidate.id).map(item => item.identity.target.id))].map(id => <option key={id}>{id}</option>)}</select></label></div>}
          <ClipRows clips={playable.slice(0, 16)} onReview={setRecentClip} />
          {clip && <ListeningForm key={clip.id} clip={clip} data={data} action={action} />}
          {!selected.length && <p className="empty">This lead does not have an executable configuration in the Studio.</p>}
          {selected.length > 0 && <details><summary>Attempt and review history</summary><ul>
            {leadAttempts(candidate.id).slice(-120).map(row => <li key={row.id}>{row.model} · {row.target?.id} · {displayState(row.state)} · {row.reason || ms(row.metrics?.inferenceMs ?? row.metrics?.onlineWallMs)}</li>)}
            {data.dispositions.filter(row => selected.some(model => model.id === row.model)).map(row => <li key={row.id}>{row.voice} · {row.scope} · {row.value} · {row.reason}</li>)}
          </ul></details>}
        </>}
      </section>
    </div>
  </>;
}

function Statistics({ data }) {
  const [language, setLanguage] = useState('en');
  const [host, setHost] = useState('local');
  const [representation, setRepresentation] = useState('split');
  const [ranking, setRanking] = useState('speed');
  const [weights, setWeights] = useState({ quality: 4, pronunciation: 0, naturalness: 0, clarity: 0, speed: 2, cpu: 1, memory: 2, footprint: 1 });
  const rows = comparisonRows(data, language, host, representation, weights, ranking);
  return <>
    <div className="section-heading"><div><h2>Statistics & leaderboard</h2><p>Comparable London results from the research ledger</p></div></div>
    <section className="panel">
      <div className="form-grid">
        <label>Language<select value={language} onChange={event => setLanguage(event.target.value)}>
          {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Cohort<select value={host} onChange={event => setHost(event.target.value)}><option value="local">Local inference</option><option value="online">Edge online</option></select></label>
        <label>Representation<select value={representation} onChange={event => setRepresentation(event.target.value)}><option value="split">Split segments</option><option value="unit">Full units</option></select></label>
        <label>Rank by<select value={ranking} onChange={event => setRanking(event.target.value)}>
          {[...metrics,['balanced','Balanced performance'],['mobile','Potential mobile suitability']].map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      </div>
      <details><summary>Ranking weights</summary><div className="form-grid">
        {metrics.map(([key,label]) => <label key={key}>{label} · {weights[key]}
          <input type="range" min="0" max="10" value={weights[key]} onChange={event => setWeights({ ...weights, [key]: Number(event.target.value) })} /></label>)}
      </div></details>
      <p className="muted">A rank requires full like-for-like coverage, scored Owner listening, accepted voice scope, and all selected metrics. CPU and memory compare within host type. Mobile remains a desktop proxy until physical testing.</p>
      <div className="table-scroll"><table><thead><tr><th>Configuration</th><th>Coverage</th><th>{host === 'online' ? 'Network p50 / p95' : 'Inference p50 / p95'}</th><th>RTF</th>
        {host === 'local' && <><th>CPU ms / audio ms</th><th>Sampled RSS</th><th>Install footprint</th></>}
        <th>{listeningMetrics.find(([key]) => key === ranking)?.[1] ?? 'Voice quality'}</th><th>Score</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}><th>{row.id}</th><td>{row.cover}/{row.coverage}</td><td>{ms(row.median)} / {ms(row.speed)}</td>
          <td>{Number.isFinite(row.rtf) ? row.rtf.toFixed(3) : 'Unknown'}</td>
          {host === 'local' && <><td>{fmt(row.cpu)}</td><td>{mb(row.memory)}</td><td>{mb(row.footprint)}</td></>}
          <td>{fmt(row[listeningMetrics.some(([key]) => key === ranking) ? ranking : 'quality'])}</td>
          <td>{row.score === null ? row.complete ? 'Unqualified' : 'Incomplete' : fmt(row.score)}</td></tr>)}</tbody></table></div>
    </section>
  </>;
}

export default function Studio() {
  const [data, setData] = useState(null);
  const [installed, setInstalled] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('studio');
  const [clip, setClip] = useState(null);
  const runner = useMemo(() => createRunner(), []);
  const refresh = useCallback(async () => {
    const state = await api('/state');
    const models = await cachedModels(state.configurations);
    setData(state);
    setInstalled(models);
  }, []);
  useEffect(() => {
    const boot = setTimeout(() => refresh().catch(reason => setError(reason.message)), 0);
    const interval = setInterval(() => refresh().catch(reason => setError(reason.message)), 5000);
    return () => { clearTimeout(boot); clearInterval(interval); runner.stop(); };
  }, [refresh, runner]);
  const action = useCallback(async (logic, done) => {
    setError('');
    setNotice('');
    try { await logic(); await refresh(); if (done) setNotice(done); }
    catch (reason) { setError(reason.message); }
  }, [refresh]);
  return <>
    <header className="app-header"><div className="frame row spread">
      <a className="brand" href="/ai-voice-studio.html"><AudioLines size={22} aria-hidden /> ProLingo Voice Research</a>
      <span className="muted">Track B · local workspace</span>
    </div></header>
    <div className="frame">
      <nav aria-label="Research surfaces">{tabs.map(([id,label,Icon]) => <button key={id} aria-current={tab === id ? 'page' : undefined}
        onClick={() => { setTab(id); setNotice(''); }}>{createElement(Icon, { size: 17, 'aria-hidden': true })}{label}</button>)}</nav>
      <main>
        {error && <p className="notice error" role="alert">{error}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        {!data && !error && <p className="empty" role="status">Opening the research ledger…</p>}
        {data && <>
          <div hidden={tab !== 'studio'}><Testing data={data} installed={installed} runner={runner} refresh={refresh} action={action} /></div>
          {tab === 'library' && <Library data={data} action={action} review={selection => { setClip(selection); setTab('acceptance'); }} />}
          {tab === 'acceptance' && <Acceptance data={data} recentClip={clip} setRecentClip={setClip} installed={installed} action={action} />}
          {tab === 'statistics' && <Statistics data={data} />}
        </>}
      </main>
    </div>
  </>;
}
