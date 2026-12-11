import React, { useState } from 'react';
import { formatChannelShort, formatCompactVoiceName, presetTargetKey, REPRESENTATION_LABELS } from './audioControlCenterUtils.js';
import PresetCompositionSummary from './PresetCompositionSummary.jsx';

const eligible = row => row.inDownloadScope && row.status === 'missing';

const describeTarget = row => {
  if (row.status === 'live') {
    if (row.reason === 'live-composition') return 'Plays through assigned turns · no Full download';
    return row.unavailableLive ? 'Browser voice unavailable · no recording requested' : 'Browser voice · no recording requested';
  }
  if (row.status === 'unassigned') return row.detail ? 'Incomplete Full assignment · no Full download' : 'No recording assignment';
  if (row.status === 'ready') return 'Verified on this device';
  if (row.status === 'checking') return 'Checking recordings';
  if (row.status === 'repair') return 'Repair needed before downloading';
  if (row.status === 'unavailable') return row.reason === 'composition-blocked' ? 'Cannot compose with these inputs' : 'Recording voice or profile unavailable';
  if (!row.inDownloadScope) return 'Recording not saved';
  return ({ reusable: 'Can reuse a verified recording', composable: 'Can compose from verified recordings',
    'composition-missing-inputs': 'Can generate missing inputs and compose' })[row.reason] ?? 'Can download';
};

export default function PresetDownloadTargets({ model, rows, inventoryStatus, config, name, edgeVoices, leafIds, onTargetsChange }) {
  const [displayChannel, setDisplayChannel] = useState('text');
  const [filter, setFilter] = useState('all');
  const channel = config.channels.includes(displayChannel) ? displayChannel : config.channels[0];
  const picks = new Set(config.targets);
  const languageRows = rows.filter(row => row.channel === channel);
  const selectable = languageRows.filter(eligible);
  const selected = selectable.filter(row => picks.has(presetTargetKey(row)));
  const editing = config.mode === 'selected';
  const visible = languageRows.filter(row => filter === 'all' || (filter === 'eligible' ? eligible(row) : !eligible(row)));
  const changeLanguageTargets = checked => {
    const next = new Set(config.targets);
    for (const row of selectable) {
      const key = presetTargetKey(row);
      if (checked) next.add(key);
      else next.delete(key);
    }
    onTargetsChange([...next]);
  };
  const targets = <div className="space-y-2">
    <div role="group" aria-label="Inspect download language" className="flex flex-wrap gap-1.5">
      {config.channels.map(value => {
        const options = rows.filter(row => row.channel === value && eligible(row));
        const count = editing ? options.filter(row => picks.has(presetTargetKey(row))).length : options.length;
        return <button key={value} type="button" data-book-preset-target-channel={value} aria-pressed={channel === value}
          onClick={() => setDisplayChannel(value)} className="min-h-8 rounded-lg border px-2 font-semibold aria-pressed:bg-indigo-600 aria-pressed:text-white">
          {formatChannelShort(value)} · {options.length === 0 ? 'No downloadable targets'
            : editing ? `${count}/${options.length} selected` : `${count} downloadable`}
        </button>;
      })}
    </div>
    <label className="flex flex-wrap items-center gap-2">Show
      <select value={filter} onChange={event => setFilter(event.target.value)} className="min-h-8 rounded-lg border bg-transparent px-2">
        <option value="all">All targets</option>
        <option value="eligible">Downloadable</option>
        <option value="other">Unavailable for download</option>
      </select>
    </label>
    {visible.length === 0 && <p>No targets match this language, format and filter.</p>}
    {visible.length > 0 && <ul className="divide-y divide-slate-200 dark:divide-slate-700">
      {visible.map(row => {
        const key = presetTargetKey(row);
        const id = leafIds.get(JSON.stringify([row.representation, row.ownerUid]));
        const voices = row.voices.map(voice => row.recorded ? formatCompactVoiceName(voice, edgeVoices) : voice).join(', ');
        const title = row.content || REPRESENTATION_LABELS[row.representation];
        return <li key={key} data-b7-tree-leaf={id} data-b7-tree-ready={row.status === 'ready'} className="px-1 py-2">
          <label className="flex items-start gap-2">
            {editing && <input type="checkbox" disabled={!eligible(row)} checked={eligible(row) && picks.has(key)}
              onChange={event => {
                const next = new Set(picks);
                if (event.target.checked) next.add(key);
                else next.delete(key);
                onTargetsChange([...next]);
              }} className="mt-1 shrink-0" />}
            <span className="min-w-0 break-words">
              <span className="block font-semibold">{title}</span>
              <span className="block text-[11px] text-slate-600 dark:text-slate-300">{[row.location, REPRESENTATION_LABELS[row.representation],
                row.recorded ? 'Local' : row.source === 'live' ? 'Live' : 'None', voices, describeTarget(row),
                !row.inDownloadScope && 'Outside saved download scope', row.detail].filter(Boolean).join(' · ')}</span>
            </span>
          </label>
        </li>;
      })}
    </ul>}
  </div>;

  return <section data-b7-target-tree="true" className="space-y-3 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-700">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 space-y-1">
        <h4 className="break-words font-bold">{name}</h4>
        <PresetCompositionSummary model={model} inventoryStatus={inventoryStatus} />
      </div>
      {editing && <div className="flex flex-wrap gap-2" role="group" aria-label={`Select ${formatChannelShort(channel)} targets`}>
        <button type="button" disabled={selectable.length === selected.length} onClick={() => changeLanguageTargets(true)}
          className="min-h-8 rounded-lg border px-2 font-semibold disabled:opacity-45">Select All</button>
        <button type="button" disabled={!selected.length} onClick={() => changeLanguageTargets(false)}
          className="min-h-8 rounded-lg border px-2 font-semibold disabled:opacity-45">Clear All</button>
      </div>}
    </div>
    {editing ? targets : <details><summary className="cursor-pointer font-semibold">Inspect targets by language</summary>{targets}</details>}
  </section>;
}
