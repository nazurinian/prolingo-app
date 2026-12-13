import { useEffect, useRef, useState } from 'react';
import { api, installBrowser } from './runner.js';
import { AudioClip, Campaign, ClipPages, Select, Step } from './presentation.jsx';
import { displayState, groups, isActive, languageNames, mb, modelLabel, ms, preview, readiness, representations, runtimeLabel, targetLabel, toLink, voiceLabel } from './presentation.js';

function Voices({ model, language, mapping, onChange, roles, prefix = '' }) {
  const options = model.voices.filter(row => row[2] === language).map(([id, name]) => [id, name]);
  const inherited = options.find(([id]) => id === mapping?.default)?.[1];
  return <>
    <Select label={prefix + 'Voice'} value={mapping?.default ?? ''} onChange={id => onChange({ ...mapping, default: id })}
      compactLabel={!prefix}
      options={options} placeholder="Choose a voice" />
    {options.length > 1 && inherited && <details><summary>Assign voices by role</summary>
      <div className="form-grid">{roles.map(role => <Select key={role} label={prefix + role} value={mapping?.[role] ?? ''}
        onChange={id => onChange({ ...mapping, [role]: id || undefined })} options={options} placeholder={`Use ${inherited}`} />)}</div>
    </details>}
  </>;
}

function ModelAccess({ model, installed, busy, action }) {
  const reason = readiness(model, installed);
  const canInstall = model.host === 'browser' || model.assets;
  return <div className="model-access row spread">
    <small>{reason || (model.availability.loaded ? 'Session loaded' : model.host === 'online' ? 'Online service · requires internet'
      : model.assets || model.host === 'browser' ? 'Weights available' : 'System voice available')}</small>
    {reason && canInstall && <button className="secondary" disabled={busy} onClick={() => {
      if (!window.confirm(`Install these model weights (${mb(model.modelBytes)})? Browser tokenizer, runtime and voice files may also be fetched on explicit generation.`)) return;
      action(async () => {
        if (model.host !== 'browser') return api(`/models/${model.id}/install`, { confirm: true });
        const start = performance.now();
        const proof = await installBrowser(model);
        return api(`/models/${model.id}/browser-record`, { ...proof, state: 'verified', wallMs: Math.round(performance.now() - start) });
      }, 'Weights downloaded and verified.');
    }}>Install weights</button>}
  </div>;
}

export default function Testing({ data, installed, runner, refresh, action, openRun, openReview }) {
  const [provider, setProvider] = useState('');
  const [lead, setLead] = useState('');
  const [language, setLanguage] = useState('');
  const [runtime, setRuntime] = useState('');
  const [primaryVoice, setPrimaryVoice] = useState({});
  const [batch, setBatch] = useState([]);
  const [batchVoices, setBatchVoices] = useState({});
  const [scope, setScope] = useState('quick');
  const [representation, setRepresentation] = useState('split');
  const [targetList, setTargetList] = useState(null);
  const [target, setTarget] = useState('');
  const [mode, setMode] = useState('reuse');
  const [draft, setDraft] = useState(null);
  const [resultId, setResultId] = useState('');
  const [historyLimit, setHistoryLimit] = useState(6);
  const [working, setWorking] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const requestLock = useRef(false);
  const providers = groups(data.candidates.filter(row => data.configurations.some(model => model.lead === row.id && !model.blocked)).map(row => row.family));
  const models = data.candidates.filter(row => row.family === provider && data.configurations.some(model => model.lead === row.id && !model.blocked));
  const modelVariants = data.configurations.filter(model => model.lead === lead && !model.blocked);
  const languages = groups(modelVariants.flatMap(model => model.voices.map(row => row[2])));
  const runtimes = modelVariants.filter(model => model.voices.some(row => row[2] === language));
  const picked = runtimes.find(model => model.id === runtime);
  const version = picked?.revision.match(/\bv\d+\.\d+\.\d+\b/)?.[0];
  const eligibleBatch = data.configurations.filter(model => !model.blocked && model.id !== picked?.id && model.voices.some(row => row[2] === language));
  const selected = picked && primaryVoice.default ? [picked.id, ...batch] : [];
  const input = { language, scope, representation, configs: selected, mode,
    voices: picked ? { [picked.id]: primaryVoice, ...Object.fromEntries(batch.map(id => [id, batchVoices[id]])) } : {},
    browserAvailable: installed.filter(id => selected.includes(id)) };
  const signature = JSON.stringify([input, selected.map(id => readiness(data.configurations.find(model => model.id === id), installed))]);
  const review = draft?.signature === signature ? draft : null;
  const canReview = selected.length > 0 && batch.every(id => batchVoices[id]?.default);
  const runs = [...data.runs].filter(run => run.fixture === data.fixtureHash && !run.imported).reverse();
  const active = runs.filter(isActive);
  const result = resultId ? runs.find(run => run.id === resultId) : active[0] ?? runs[0];
  const inProgress = active.length > 0;
  const targetQuery = language && `?scope=${encodeURIComponent(scope)}&language=${language}&representation=${representation}`;
  const targets = targetList?.query === targetQuery ? targetList.rows : [];
  const targetPreview = targets.find(row => row.id === target);
  const savedPreview = picked && data.clips.findLast(clip => clip.available && clip.identity.fixture === data.fixtureHash
    && clip.identity.config === picked.id && clip.identity.target.language === language && clip.identity.voice === primaryVoice.default);

  useEffect(() => {
    if (!targetQuery) return;
    const controller = new AbortController();
    api('/targets' + targetQuery, undefined, { signal: controller.signal })
      .then(rows => setTargetList({ query: targetQuery, rows }))
      .catch(error => { if (!controller.signal.aborted) setTargetList({ query: targetQuery, rows: [], error: error.message }); });
    return () => controller.abort();
  }, [targetQuery]);

  function changeSelection(nextModel, nextLanguage, nextRuntime) {
    setLead(nextModel);
    setLanguage(nextLanguage);
    setRuntime(nextRuntime);
    setPrimaryVoice({});
    setBatch([]);
    setBatchVoices({});
    setTarget('');
  }

  const chooseRuntime = id => {
    setRuntime(id);
    const voices = runtimes.find(model => model.id === id)?.voices.filter(row => row[2] === language) ?? [];
    setPrimaryVoice(previous => voices.some(row => row[0] === previous.default)
      ? Object.fromEntries(Object.entries(previous).filter(([, value]) => voices.some(row => row[0] === value))) : {});
    setBatch(previous => previous.filter(value => value !== id));
    setBatchVoices(previous => Object.fromEntries(Object.entries(previous).filter(([config]) => config !== id)));
  };
  const defaultRuntime = (id, lang) => data.configurations.find(model => model.lead === id && !model.blocked
    && model.voices.some(row => row[2] === lang))?.id ?? '';
  const changeBatch = ids => {
    setDraft(null);
    setBatch(ids);
    setBatchVoices(previous => Object.fromEntries(ids.map(id => {
      const voices = eligibleBatch.find(model => model.id === id).voices.filter(row => row[2] === language);
      return [id, previous[id] ?? (voices.length === 1 ? { default: voices[0][0] } : {})];
    })));
  };
  const pump = async () => {
    setWorking(true);
    try { await runner.pump(data.configurations, refresh); }
    finally { setWorking(false); }
  };
  const inspectPlan = async submit => {
    if (requestLock.current || !canReview || (submit && !review)) return;
    requestLock.current = true;
    setRequesting(true);
    let queued = false;
    try {
      await action(async () => {
        const planned = await api('/plan', input);
        if (!submit || JSON.stringify(planned) !== JSON.stringify(review.targets)) {
          setDraft({ signature, targets: planned, changed: submit });
          return;
        }
        const run = await api('/runs', input);
        setResultId(run.id);
        setDraft(null);
        queued = true;
      });
    } finally {
      requestLock.current = false;
      setRequesting(false);
    }
    if (queued) await action(pump);
  };
  const queueRow = run => <div key={run.id} className="queue-entry">
    <Campaign data={data} run={run} current={run.items.find(item => item.state === 'running')} />
    <div className="row compact">
      <button className="subtle" onClick={() => setResultId(run.id)}>View results</button>
      {isActive(run) && <button className="secondary" onClick={() => action(async () => {
        await api(`/runs/${run.id}/control`, { action: 'cancel' });
        if (run.items.some(item => item.state === 'running')) runner.stop();
      })}>Cancel</button>}
      {(run.counts.interrupted > 0 || run.counts.cancelled > 0) && <button className="secondary" disabled={working || requesting}
        onClick={() => action(async () => { await api(`/runs/${run.id}/control`, { action: 'resume' }); setResultId(run.id); await pump(); })}>Resume missing</button>}
      {run.counts.failed > 0 && <button className="secondary" disabled={working || requesting}
        onClick={() => action(async () => { await api(`/runs/${run.id}/control`, { action: 'retry' }); setResultId(run.id); await pump(); })}>Retry failed</button>}
    </div>
  </div>;
  const configurations = Object.fromEntries(data.configurations.map(model => [model.id, model]));
  return <>
    <div className="section-heading"><div><h2 tabIndex={-1}>Voice Testing Studio</h2><p>Generate and compare audio using A Journey to London</p></div>
      {inProgress && <a href="#campaign-queue">Active queue · {active.length} {active.length === 1 ? 'run' : 'runs'}</a>}</div>
    <div className="panel workflow">
      <fieldset disabled={requesting} className="workflow-fields" onChange={() => setDraft(null)}>
        <Step title="Provider">
          <Select label="Provider" compactLabel value={provider} onChange={id => { setProvider(id); changeSelection('', '', ''); }}
            options={providers.map(name => [name, name])} placeholder="Choose a provider" />
        </Step>
        <Step title="Model & Language">
          <div className="form-grid">
            <Select label="Model" value={lead} disabled={!provider} onChange={id => {
              const choices = groups(data.configurations.filter(model => model.lead === id && !model.blocked).flatMap(model => model.voices.map(row => row[2])));
              const lang = choices.length === 1 ? choices[0] : '';
              changeSelection(id, lang, defaultRuntime(id, lang));
            }} options={models.map(row => [row.id, row.name])} placeholder="Choose a model" />
            <Select label="Language" value={language} disabled={!lead} onChange={id => changeSelection(lead, id, defaultRuntime(lead, id))}
              options={languages.map(id => [id, id === 'en' && picked?.britishProvenance === false ? 'English · accent unverified' : languageNames[id]])}
              placeholder="Choose a language" />
          </div>
          {picked && <small>{runtimeLabel(picked)}{version && ` · Model ${version}`}
            {picked.britishProvenance === false && language === 'en' && ' · British accent unverified'}</small>}
        </Step>
        <Step title="Voice">
          {picked ? <>
            <Voices model={picked} language={language} mapping={primaryVoice} onChange={setPrimaryVoice} roles={data.roles} />
            {savedPreview && <details><summary>Play a saved voice sample</summary>
              <small>{targetLabel(savedPreview.identity.target)}</small>
              <AudioClip clip={savedPreview} label="Play saved voice sample" /></details>}
          </> : <p className="muted">Choose a model and language to see its voices.</p>}
        </Step>
        <Step title="Generation Settings">
          {picked && <div className="form-grid">
            <Select label="Runtime and precision" value={runtime} onChange={chooseRuntime} options={runtimes.map(model => [model.id, runtimeLabel(model)])} />
            <Select label="Existing audio" value={mode} onChange={setMode} options={[['reuse','Reuse verified audio'], ['regenerate','Regenerate as a new attempt']]} />
          </div>}
          {picked ? <>
            <ModelAccess model={picked} installed={installed} busy={working || inProgress} action={action} />
            <details><summary>Version and runtime details</summary>
              <small>{picked.id} · {picked.revision}</small><small>Model size {mb(picked.modelBytes)} · {mb(data.diskFreeBytes)} free on the evidence drive</small>
              <small>Rate and pitch use the registered benchmark defaults.</small>
            </details>
          </> : <p className="muted">Runtime and cache settings appear after model selection.</p>}
          <button className="subtle" disabled={working || inProgress} onClick={() => action(() => runner.release(), 'Sessions unloaded.')}>Unload sessions</button>
        </Step>
        <Step title="Testing Material">
          <div className="form-grid">
            <Select label="London scope" value={scope} onChange={id => { setScope(id); setTarget(''); }} options={data.scopes} />
            <Select label="Representation" value={representation} onChange={id => { setRepresentation(id); setTarget(''); }}
              options={Object.entries(representations).slice(0, 2)} />
          </div>
          <Select label="Target preview" value={target} onChange={setTarget} placeholder={targets.length ? `Preview a target · ${targets.length} in scope` : 'Choose a model and language'}
            disabled={!targets.length} options={targets.map(row => [row.id, `${row.role} · ${preview(row.text, 55)}`])} />
          {targetPreview && <p className="target-text">{targetLabel(targetPreview)}<br />{targetPreview.text}</p>}
          {targetList?.query === targetQuery && targetList.error && <p role="alert">{targetList.error}</p>}
          {targets.length > 0 && <small>Generation runs the selected scope. The target picker previews authored text.</small>}
        </Step>
        <Step title="Generate">
          {picked && <details>
            <summary>Batch campaign{batch.length > 0 ? ` · ${selected.length} configurations total` : ''}</summary>
            <p className="muted">Add configurations for {languageNames[language]}. Verify the voice for each added model.</p>
            <button className="secondary" onClick={() => changeBatch(eligibleBatch.filter(model => !readiness(model, installed)).map(model => model.id))}>Add all ready configurations</button>
            {eligibleBatch.map(model => <div className="model-option" key={model.id}>
              <label className="checkline"><input type="checkbox" checked={batch.includes(model.id)} onChange={event =>
                changeBatch(event.target.checked ? [...batch, model.id] : batch.filter(id => id !== model.id))} />
                <span>{modelLabel(data, model.id)}<small>{runtimeLabel(model)}</small></span></label>
              {batch.includes(model.id) && <><Voices model={model} language={language} mapping={batchVoices[model.id]} roles={data.roles}
                prefix={modelLabel(data, model.id) + ' · '} onChange={mapping => setBatchVoices(previous => ({ ...previous, [model.id]: mapping }))} />
                <ModelAccess model={model} installed={installed} busy={working || inProgress} action={action} /></>}
            </div>)}
          </details>}
          <div className="row compact"><button disabled={!canReview || working} onClick={() => inspectPlan(false)}>Review plan</button>
            {!canReview && <small>Choose a voice for each selected configuration.</small>}</div>
          {review && <div className="review">
            <h4>{review.targets.length} planned targets</h4>
            {review.changed && <p role="status">Availability changed. Review the updated plan before generating.</p>}
            {input.configs.map(id => {
              const rows = review.targets.filter(row => row.model === id);
              return <div key={id}><strong>{modelLabel(data, id)}</strong><small>{runtimeLabel(configurations[id])}</small>
                <small>{rows.filter(row => row.state === 'queued').length} to generate · {rows.filter(row => row.state === 'cached').length} cached · {rows.filter(row => row.state === 'unsupported').length} blocked</small>
                {groups(rows.map(row => row.reason).filter(Boolean)).map(reason => <small key={reason}>{reason}</small>)}</div>;
            })}
            <details><summary>Exact targets, text and voices</summary><ol>{review.targets.map(row =>
              <li key={row.model + row.target.id}>{modelLabel(data, row.model)} · {targetLabel(row.target)} · {voiceLabel(data, row.model, row.request.voice, language) || 'No voice'} · {displayState(row.state)}<br />{row.target.text}</li>)}</ol></details>
            <button disabled={working || !review.targets.some(row => row.state === 'queued' || row.state === 'cached')}
              onClick={() => inspectPlan(true)}>{mode === 'regenerate' ? 'Regenerate reviewed plan' : 'Generate reviewed plan'}</button>
          </div>}
        </Step>
      </fieldset>
      <div className="workflow-queue" id="campaign-queue">
        {inProgress && <div className="row spread"><h3>Active queue</h3>{!working && <button className="secondary" disabled={requesting} onClick={() => action(pump)}>Run queue</button>}</div>}
        {active.map(queueRow)}
        <details><summary>Campaign history · {runs.length - active.length} runs</summary>
          {runs.filter(run => !isActive(run)).slice(0, historyLimit).map(queueRow)}
          {runs.length - active.length > historyLimit && <button className="subtle" onClick={() => setHistoryLimit(limit => limit + 6)}>Show older runs</button>}
        </details>
      </div>
      <Step title="Results">
        {result ? <RunResults key={result.id} data={data} run={result} openRun={openRun} openReview={openReview} />
          : <p className="empty" role="status">{resultId ? 'Opening saved results…' : 'Reviewed runs and saved audio appear here.'}</p>}
      </Step>
    </div>
  </>;
}

function RunResults({ data, run, openRun, openReview }) {
  const ids = new Set(run.items.map(item => item.clip));
  const clips = data.clips.filter(clip => ids.has(clip.id));
  const attempts = data.attempts.filter(attempt => attempt.run === run.id);
  return <>
    <Campaign data={data} run={run} />
    <div className="row compact"><button className="secondary" onClick={() => openRun(run.id)}>Open saved run in Research Library</button>
      <a href={toLink(run.id)}>Export campaign</a><a href={toLink(run.id, true)}>Private review ZIP</a></div>
    <details><summary>Benchmark summary and failures</summary>
      {groups(run.items.map(item => item.model)).map(id => {
        const rows = attempts.filter(row => row.model === id && row.state === 'valid');
        const online = data.configurations.find(row => row.id === id)?.host === 'online';
        const times = rows.map(row => online ? row.metrics?.onlineWallMs : row.metrics?.inferenceMs).filter(Number.isFinite).sort((a, b) => a - b);
        const p50 = times.length ? times[Math.ceil(times.length / 2) - 1] : null;
        return <p key={id}>{modelLabel(data, id)} · {online ? 'Network' : 'Inference'} p50 {ms(p50)} · {times.length} measured in this run</p>;
      })}
      {run.items.filter(item => item.reason).map(item => <small key={item.id}>{targetLabel(item.target)} · {item.reason}</small>)}
      {!attempts.length && <small>Cached audio retains its original measurements in the library.</small>}
    </details>
    <ClipPages data={data} clips={clips} onReview={openReview} />
  </>;
}
