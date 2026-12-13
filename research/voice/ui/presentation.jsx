import { useId, useState } from 'react';
import { clipVoices, groups, isActive, languageNames, modelLabel, ms, preview, readyCount, representations, targetLabel, toLink, voiceLabel } from './presentation.js';

export function Select({ label, value, onChange, options, placeholder, disabled, compactLabel = false }) {
  const labelId = useId();
  return <label><span id={labelId} className={compactLabel ? 'visually-hidden' : undefined}>{label}</span><select aria-labelledby={labelId} value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
    {placeholder && <option value="">{placeholder}</option>}
    {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
  </select></label>;
}

export function Step({ title, children }) {
  return <section className="workflow-step">
    <h3>{title}</h3>
    <div className="step-body">{children}</div>
  </section>;
}

export function AudioClip({ clip, label }) {
  if (!clip?.available) return <span className="muted">Original audio unavailable</span>;
  return <audio controls preload="none" src={`/voice-api/audio/${clip.id}`} aria-label={label} />;
}

export function Campaign({ data, run, current }) {
  const selected = groups(run.items.map(item => modelLabel(data, item.model))).join(', ');
  const scope = data.scopes.find(([id]) => id === run.scope)?.[1] ?? run.scope;
  return <article className="campaign">
    <div className="row spread"><strong>{selected || run.label}</strong><small>{new Date(run.startedAt).toLocaleString()}</small></div>
    <small>{[languageNames[run.language], scope, representations[run.representation]].filter(Boolean).join(' · ')}</small>
    <small>{readyCount(run)}/{run.items.length} ready · {run.counts.valid ?? 0} generated · {run.counts.cached ?? 0} cached · {run.counts.failed ?? 0} failed
      {run.counts.unsupported > 0 && ` · ${run.counts.unsupported} blocked`}</small>
    {isActive(run) && <>
      <small aria-live="polite">{current ? `Running ${modelLabel(data, current.model)} · ${targetLabel(current.target)} · ${ms(Date.parse(run.observedAt) - Date.parse(current.startedAt))} elapsed` : `${run.counts.queued} queued`}</small>
      <progress max={Math.max(run.items.length, 1)} value={readyCount(run)} aria-label="Valid audio coverage" />
    </>}
  </article>;
}

export function ClipRows({ data, clips, onReview, hideText = false }) {
  return <div className="clip-list">{clips.map(clip => {
    const { config, target, runtime, precision, codec, inputs } = clip.identity;
    const lead = data.candidates.find(row => row.id === data.configurations.find(model => model.id === config)?.lead);
    const voices = clipVoices(clip).map(id => voiceLabel(data, config, id, target.language)).join(', ');
    const label = `${modelLabel(data, config)} · ${voices}`;
    return <article key={clip.id} className="clip">
      <div className="clip-description">
        <strong>{label}</strong>
        <small>{[lead?.family, targetLabel(target), codec.toUpperCase(), ms(clip.metrics.durationMs)].filter(Boolean).join(' · ')}</small>
        {!hideText && <p>{preview(target.text, 120)}</p>}
        <details><summary>Clip details</summary>
          {!hideText && target.text?.length > 120 && <p>{target.text}</p>}
          <small>{config} · {runtime}{precision && ` · ${precision.toUpperCase()}`}</small>
          <small>{languageNames[target.language]} · SHA-256 <code>{clip.digest}</code></small>
          <small>{inputs ? `${inputs.length} ordered inputs` : `Inference ${ms(clip.metrics.inferenceMs)} · Network ${ms(clip.metrics.onlineWallMs)}`}</small>
          {inputs && <ul>{inputs.map((input, index) => <li key={input.clip + index}>{input.role} · {voiceLabel(data, config, input.voice, target.language)}</li>)}</ul>}
        </details>
      </div>
      <div className="clip-controls"><AudioClip clip={clip} label={`Play ${label} · ${target.id}`} />
        {clip.available && <div className="row">
          <a href={`/voice-api/audio/${clip.id}`}>Original</a><a href={toLink(clip.id)}>Export</a>
          {onReview && <button className="secondary" onClick={() => onReview(clip)}>Review</button>}
        </div>}
      </div>
    </article>;
  })}</div>;
}

const pageSize = 10;
export function ClipPages({ clips, ...props }) {
  const [page, setPage] = useState(0);
  const last = Math.max(0, Math.ceil(clips.length / pageSize) - 1);
  const current = Math.min(page, last);
  if (!clips.length) return <p className="empty">No saved audio matches this selection.</p>;
  return <>
    <ClipRows {...props} clips={clips.slice(current * pageSize, (current + 1) * pageSize)} />
    {last > 0 && <div className="row compact">
      <button className="secondary" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous clips</button>
      <span className="muted" role="status">{current * pageSize + 1}–{Math.min((current + 1) * pageSize, clips.length)} of {clips.length}</span>
      <button className="secondary" disabled={current === last} onClick={() => setPage(current + 1)}>Next clips</button>
    </div>}
  </>;
}
