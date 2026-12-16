import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Upload, Download, Plus, History, RotateCcw, Save, Check, Library } from 'lucide-react';
import { parseTableRecords, getTableChangeSummary } from '../../utils/csvUtils';

const button = 'min-h-9 inline-flex items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-semibold disabled:opacity-45';
const primary = button + ' bg-indigo-600 hover:bg-indigo-700 text-white';
const secondary = button + ' border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300';
const badge = 'rounded px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300';

function describe(content) {
  const cards = parseTableRecords(content);
  let sentences = 0, exp = 0;
  for (const card of cards) {
    if (card.sentence || card.meaning) sentences++;
    for (let n = 1; n <= 5; n++) if (card['exp' + n + 'En'] || card['exp' + n + 'Idn']) exp++;
  }
  return { words: cards.length, sentences, exp };
}

function DeckRow({ name, entry, active, content, dirty, load }) {
  const stats = useMemo(() => describe(content), [content]);
  const draft = useMemo(() => active ? dirty : typeof entry.baselineContent === 'string' &&
    entry.content !== entry.baselineContent && getTableChangeSummary(entry.baselineContent, content).isDirty,
  [entry, content, dirty, active]);
  return <button type="button" title={name} aria-current={active || undefined} onClick={() => load(name)}
    className={'w-full text-left rounded-lg border px-2.5 py-2 ' + (active
      ? 'bg-indigo-50 border-indigo-300 dark:bg-indigo-950/50 dark:border-indigo-600'
      : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800')}>
    <span className="flex items-center gap-1 text-xs font-semibold">
      {active && <Check size={14} className="shrink-0 text-indigo-600 dark:text-indigo-300" />}
      <span className="truncate flex-1">{name}</span>
      {draft && <span className="text-[10px] text-amber-700 dark:text-amber-300">Draft</span>}
      <span className={badge}>{stats.exp ? 'Multi' : 'Single'}</span>
    </span>
    <span className="block text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
      {stats.words} Word{stats.words !== 1 && 's'} · {stats.sentences} Sentence{stats.sentences !== 1 && 's'}{stats.exp > 0 && ' · ' + stats.exp + ' EXP'}
    </span>
  </button>;
}

export default function TableDataCommands({ data, compact = false }) {
  const [query, search] = useState('');
  const { busy, selected, decks, available, changes, dirty } = data;
  const list = useRef(null);
  useEffect(() => {
    search('');
    if (list.current) list.current.scrollTop = 0;
  }, [selected]);
  const names = Object.keys(decks);
  const matches = names.length <= 3 ? names : names.filter(name => name.toLowerCase().includes(query.trim().toLowerCase()));
  const add = <button type="button" className={primary} data-table-add-manual onClick={data.add}><Plus size={14} /> Add Card</button>;
  const create = <button type="button" className={selected ? secondary : primary} onClick={data.create}>Create Deck</button>;
  const importCsv = <button type="button" className={secondary} onClick={data.importCsv}><Upload size={13} /> Import CSV</button>;
  if (compact) return available && <fieldset disabled={busy} className="grid grid-cols-2 gap-2 pt-1 text-slate-700 dark:text-slate-200">
    {selected ? <div className="col-span-2 flex justify-center">{add}</div> : <>
      {importCsv}{create}
      <button type="button" className={secondary} onClick={() => data.demo(false)}>Standard Demo</button>
      <button type="button" className={secondary} onClick={() => data.demo(true)}>Full + EXP Demo</button>
    </>}
  </fieldset>;
  return <div className="space-y-3 text-slate-800 dark:text-slate-100 min-w-0" data-table-data-state={data.state}>
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-1">
        <h3 className="flex items-center gap-1.5 text-xs font-bold"><Library size={15} className="text-indigo-500" /> Deck Library <span className={badge}>{names.length}</span></h3>
        {selected && <button disabled={busy || !available} type="button" className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 py-1.5" onClick={data.create}>+ Create Deck</button>}
      </div>
      {!available ? <p className="text-xs">Deck storage unavailable. Keep site data intact.</p> : !names.length
        ? <p className="text-xs text-slate-500 dark:text-slate-400">Create a deck or import a CSV to start. You can also try a demo in Table Data Manager.</p>
        : <>
          {names.length > 3 && <input type="search" value={query} onChange={e => search(e.target.value)} placeholder="Find a deck" aria-label="Find a deck"
            className="w-full bg-transparent border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs" />}
          <fieldset ref={list} disabled={busy} className="max-h-44 overflow-y-auto custom-scrollbar space-y-1">
            {matches.sort((a,b) => Number(b === selected) - Number(a === selected)).map(name =>
              <DeckRow key={name} name={name} active={name === selected} entry={decks[name]}
                content={name === selected ? data.content : decks[name].content} dirty={data.dirty} load={data.load} />)}
            {!matches.length && <p className="text-xs">No matching decks</p>}
          </fieldset>
        </>}
    </section>
    {available && <fieldset disabled={busy} className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
      <h3 className="text-xs font-bold">Quick Actions</h3>
      {selected && <>
        <div className="grid grid-cols-[1.22fr_1fr_1fr] gap-1.5">{add}
          <button type="button" className={secondary} disabled={!dirty} onClick={data.review}><History size={13}/> Review</button>
          <button type="button" className={secondary} disabled={!data.canUndo} onClick={data.undo}><RotateCcw size={13}/> Undo</button>
        </div>
        <p role="status" className="text-[11px] text-center text-slate-600 dark:text-slate-300">
          {dirty ? (data.autosaved ? 'Draft saved' : 'Unsaved draft') + ' · +' + changes.added + ' added · ' + changes.modified + ' edited · ' + changes.deleted + ' removed' : 'All changes saved'}
        </p>
        <button type="button" disabled={!dirty} className={'w-full ' + (dirty ? primary : secondary)} onClick={data.save}><Save size={14}/> Save Changes</button>
      </>}
      <div className="grid grid-cols-2 gap-2">{importCsv}
        {selected ? <button type="button" className={secondary} disabled={!data.hasSaved} title="Export the last saved deck" onClick={() => data.exportTableCSV()}><Download size={13}/> Export CSV</button> : create}
      </div>
      {dirty && <p className="text-[11px] text-slate-500 dark:text-slate-400">Export uses the last saved version.</p>}
    </fieldset>}
    <section className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/55 p-3 space-y-2.5">
      <h3 className="flex items-center gap-2 text-xs font-bold"><Layers size={16} className="text-indigo-500" /> Table Data Manager</h3>
      <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400">Manage decks, source layers, CSV templates, demos and retained recordings.</p>
      <button type="button" className={'w-full ' + primary} onClick={() => data.open('library')}>Open Table Data Manager</button>
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries({ import: 'Sources & Format', audio: 'Audio & Legacy', demo: 'Demos', info: 'Information' }).map(([key,label]) =>
          <button key={key} type="button" onClick={() => data.open(key)} className={secondary + ' !min-h-8 !text-[11px] !px-0.5'}>
            {label}{key === 'audio' && data.pendingFolder && ' (' + data.pendingFolder.count + ')'}
          </button>)}
      </div>
    </section>
  </div>;
}
