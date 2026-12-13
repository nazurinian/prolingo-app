import { useState } from 'react';
import { api } from './runner.js';
import { Campaign, ClipPages, ClipRows, Select, Step } from './presentation.jsx';
import { clipVoices, groups, languageNames, modelLabel, ms, representations, runtimeLabel, targetLabel, toLink, voiceLabel } from './presentation.js';

export default function Library({ data, action, review, initialRun }) {
  const firstRun = data.runs.find(row => row.id === initialRun);
  const [provider, setProvider] = useState('');
  const [lead, setLead] = useState('');
  const [language, setLanguage] = useState(firstRun?.language ?? '');
  const [voice, setVoice] = useState('');
  const [run, setRun] = useState(firstRun?.id ?? '');
  const [config, setConfig] = useState('');
  const [target, setTarget] = useState('');
  const [search, setSearch] = useState('');
  const [card, setCard] = useState('');
  const [unit, setUnit] = useState('');
  const [composition, setComposition] = useState(null);
  const [playIndex, setPlayIndex] = useState(null);
  const candidates = new Map(data.candidates.map(row => [row.id, row]));
  const configurations = new Map(data.configurations.map(row => [row.id, row]));
  const models = data.configurations.filter(model => (!provider || candidates.get(model.lead)?.family === provider) && (!lead || model.lead === lead));
  const modelIds = new Set(models.map(model => model.id));
  const providerOptions = groups(data.configurations.map(model => candidates.get(model.lead)?.family).filter(Boolean)).sort();
  const leadOptions = data.candidates.filter(row => (!provider || row.family === provider) && data.configurations.some(model => model.lead === row.id));
  const baseClips = data.clips.filter(clip => modelIds.has(clip.identity.config));
  const languageOptions = Object.entries(languageNames).filter(([id]) => baseClips.some(clip => clip.identity.target.language === id));
  const languageClips = baseClips.filter(clip => !language || clip.identity.target.language === language);
  const voiceOptions = [...new Map(languageClips.flatMap(clip => clipVoices(clip)
    .map(id => [id, voiceLabel(data, clip.identity.config, id, clip.identity.target.language)]))).entries()];
  const voiceClips = languageClips.filter(clip => !voice || (voice === ':mixed' ? clipVoices(clip).length > 1 : clipVoices(clip).includes(voice)));
  const matchesItem = item => modelIds.has(item.model) && (!language || item.target.language === language)
    && (!voice || voice === ':mixed' || item.request?.voice === voice);
  const campaigns = [...data.runs].reverse().filter(row => {
    const items = row.items.filter(matchesItem);
    return voice === ':mixed' ? groups(items.map(item => item.request?.voice).filter(Boolean)).length > 1
      : items.length > 0;
  });
  const active = campaigns.find(row => row.id === run);
  const activeModels = groups(active?.items.filter(matchesItem).map(item => item.model) ?? []);
  const exportConfig = config || (models.length === 1 ? models[0].id : '');
  const runClipIds = new Set(active?.items.filter(item => !config || item.model === config).map(item => item.clip));
  const matchingClips = (voice === ':mixed' && active ? languageClips : voiceClips).filter(clip => (!config || clip.identity.config === config)
    && (!active || runClipIds.has(clip.id) || clip.identity.inputs?.every(input => runClipIds.has(input.clip))));
  const targetOptions = [...new Map(matchingClips.map(clip => [clip.identity.target.id, targetLabel(clip.identity.target)])).entries()];
  const query = search.trim().toLowerCase();
  const clips = [...matchingClips].reverse().filter(clip => (!target || clip.identity.target.id === target)
    && (!query || [clip.identity.target.text, clip.identity.target.id, clip.identity.target.role,
      modelLabel(data, clip.identity.config), ...clipVoices(clip).map(id => voiceLabel(data, clip.identity.config, id, clip.identity.target.language))]
      .some(value => value?.toLowerCase().includes(query))));
  const composeModel = config || activeModels[0];
  const runItems = active?.items.filter(item => item.model === composeModel) ?? [];
  const plan = runItems.filter(item => (!card || item.target.card === card) && (!unit || item.target.unit === unit));
  const clipById = new Map(data.clips.map(clip => [clip.id, clip]));
  const sequence = plan.map(item => clipById.get(item.clip));
  const canPlay = sequence.length > 0 && sequence.every(clip => clip?.available);
  const exportSelection = active?.id || exportConfig;

  const clearSequence = () => { setCard(''); setUnit(''); setComposition(null); setPlayIndex(null); };
  const changeRun = id => { setRun(id); setConfig(''); setTarget(''); clearSequence(); };
  const changeVoice = id => { setVoice(id); changeRun(''); };
  const changeLanguage = id => { setLanguage(id); changeVoice(''); };
  const changeModel = id => { setLead(id); changeLanguage(''); };
  const changeProvider = id => { setProvider(id); changeModel(''); };
  const breadcrumbs = [[provider, () => changeModel('')], [lead && candidates.get(lead)?.name, () => changeLanguage('')],
    [languageNames[language], () => changeVoice('')], [voice && (voice === ':mixed' ? 'Mixed voices' : voiceOptions.find(([id]) => id === voice)?.[1]), () => changeRun('')],
    [active?.label, () => { setTarget(''); setSearch(''); }]].filter(([label]) => label);

  return <>
    <div className="section-heading"><div><h2 tabIndex={-1}>Research Library</h2><p>{data.clips.filter(clip => clip.available).length} playable assets · {data.attempts.length} attempts</p></div>
      <div className="row"><label className="file-button">Import ZIP<input type="file" accept=".zip,application/zip" aria-label="Import ZIP" onChange={event => {
        const file = event.target.files[0];
        if (file) action(() => api('/import', file, { raw: true }), 'Imported evidence reviewed and indexed.');
        event.target.value = '';
      }} /></label>
      <a className="button secondary" href={toLink(exportSelection)}>Export {active ? 'campaign' : exportConfig ? 'configuration' : 'evidence'}</a>
      <a className="button secondary" href={toLink(exportSelection, true)} title="Local Owner review only">Private review ZIP</a></div>
    </div>
    <div className="panel workflow">
      <div className="breadcrumbs row" aria-label="Library path">
        <button className="subtle" onClick={() => { changeProvider(''); setSearch(''); }}>All evidence</button>
        {breadcrumbs.map(([label, back], index) => <span key={index}><span aria-hidden="true"> / </span><button className="subtle" onClick={back}>{label}</button></span>)}
      </div>
      <Step title="Provider">
        <Select label="Provider" compactLabel value={provider} onChange={changeProvider} placeholder="All providers"
          options={providerOptions.map(name => [name, `${name} · ${data.clips.filter(clip => candidates.get(configurations.get(clip.identity.config)?.lead)?.family === name).length} assets`])} />
      </Step>
      <Step title="Model & Language">
        <div className="form-grid">
          <Select label="Model" value={lead} onChange={changeModel} placeholder="All models"
            options={leadOptions.map(row => [row.id, row.name])} />
          <Select label="Language" value={language} onChange={changeLanguage} options={languageOptions} placeholder="All languages" />
        </div>
      </Step>
      <Step title="Voice">
        <Select label="Voice" compactLabel value={voice} onChange={changeVoice} options={[[':mixed', 'Mixed-role runs and compositions'], ...voiceOptions]} placeholder="All voices" />
      </Step>
      <Step title="Test History">
        <Select label="Saved campaign" value={active?.id ?? ''} onChange={changeRun} placeholder={`All matching campaigns · ${campaigns.length}`}
          options={campaigns.map(row => {
            const ids = groups(row.items.filter(matchesItem).map(item => item.model));
            const name = ids.length === 1 ? modelLabel(data, ids[0]) : `${ids.length} configurations`;
            const scope = data.scopes.find(([id]) => id === row.scope)?.[1] ?? row.scope;
            return [row.id, `${name} · ${row.label === 'Historical B1-A' ? row.label : scope} · ${representations[row.representation] ?? row.representation} · ${row.id.slice(0, 8)}`];
          })} />
        {active && <>
          <Campaign data={data} run={active} />
          <Select label="Run configuration" value={config} onChange={id => { setConfig(id); setTarget(''); clearSequence(); }}
            options={activeModels.map(id => [id, `${modelLabel(data, id)} · ${runtimeLabel(configurations.get(id))}`])} placeholder="All configurations in this run" />
          <details><summary>Recorded attempts and run details</summary>
            <small>Run ID <code>{active.id}</code></small>
            <ul>{data.attempts.filter(item => item.run === run && (!config || item.model === config)).map(item => <li key={item.id}>
              {modelLabel(data, item.model)} · {targetLabel(item.target)} · {voiceLabel(data, item.model, item.request?.voice, item.target.language)}
              {' · '}{item.state} · {item.reason || ms(item.metrics?.inferenceMs ?? item.metrics?.onlineWallMs)}</li>)}
              {active.items.filter(item => item.state === 'unsupported').map(item => <li key={item.id}>{targetLabel(item.target)} · {item.reason}</li>)}</ul>
          </details>
          {active.fixture === data.fixtureHash && composeModel && <details>
            <summary>Play or compose a saved sequence</summary>
            <p className="muted">{modelLabel(data, composeModel)} · {runtimeLabel(configurations.get(composeModel))}. Sequences use the original run's recorded roles and voices.</p>
            <div className="form-grid">
              <Select label="Saved scope" value={card} onChange={id => { setCard(id); setUnit(''); setComposition(null); setPlayIndex(null); }} placeholder="Entire selected scope"
                options={groups(runItems.map(item => item.target.card).filter(Boolean)).map(id => [id, data.scopes.find(([key]) => key === id)?.[1] ?? id])} />
              {card && <Select label="Unit" value={unit} onChange={id => { setUnit(id); setComposition(null); setPlayIndex(null); }} placeholder="Whole card"
                options={groups(runItems.filter(item => item.target.card === card).map(item => item.target.unit)).map(id => [id, id])} />}
            </div>
            <div className="row">
              <button className="secondary" disabled={!canPlay} onClick={() => setPlayIndex(0)}>Play saved sequence</button>
              <button className="secondary" disabled={!canPlay || active.scope === 'quick' && Boolean(card)} onClick={() => action(async () => {
                const saved = await api('/compose', { runId: run, model: composeModel, card: card || null, unit: unit || null });
                setComposition(saved.id);
              }, 'Saved composition is ready to replay.')}>Save composed WAV</button>
              {playIndex !== null && <button className="secondary" onClick={() => setPlayIndex(null)}>Stop sequence</button>}
            </div>
            {playIndex !== null && sequence[playIndex] && <div className="row compact">
              <span>{playIndex + 1}/{sequence.length} · {sequence[playIndex].identity.target.role}</span>
              <audio key={sequence[playIndex].id} controls autoPlay aria-label="Saved sequence" src={`/voice-api/audio/${sequence[playIndex].id}`}
                onEnded={() => setPlayIndex(playIndex + 1 < sequence.length ? playIndex + 1 : null)} />
            </div>}
            {composition && <ClipRows data={data} clips={data.clips.filter(clip => clip.id === composition)} onReview={review} />}
          </details>}
        </>}
      </Step>
      <Step title="Audio & Benchmark">
        <div className="form-grid">
          <label>Search saved audio<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Text, target, model or voice" /></label>
          <Select label="Saved target" value={target} onChange={setTarget} placeholder="All targets" options={targetOptions} />
        </div>
        <small>{clips.length} matching assets</small>
        <ClipPages key={JSON.stringify([provider, lead, language, voice, run, config, target, search])} data={data} clips={clips} onReview={review} />
      </Step>
    </div>
  </>;
}
