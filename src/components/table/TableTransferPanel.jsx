import React, { useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, FileArchive, Link2 } from 'lucide-react';
import { triggerBrowserDownload } from '../../utils/audioUtils.js';
import { exportPackage, previewPackage, restorePackage } from '../../services/persistence/tableTransfer.js';
import { packageKinds } from '../../services/persistence/tablePackage.js';
import { SHARED_CONTROL_TOKENS } from '../text/presentation/sharedDesignTokens.js';

const action = 'inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg min-h-9 px-3 disabled:opacity-45 ' + SHARED_CONTROL_TOKENS.focusRing;
const secondary = action + ' border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400';
const primary = action + ' bg-indigo-600 hover:bg-indigo-700 text-white';
const box = 'rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3';
const muted = 'text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed';
const row = 'flex flex-wrap items-center gap-2';
const mb = value => value < 1048576 ? Math.ceil(value / 1024) + ' KiB' : (value / 1048576).toFixed(1) + ' MiB';

function Sample({library}) {
  const {job, sample} = library;
  const {preview,blob,excluded=[]} = job;
  const {index,filename,vocab,part,text} = job.sample ?? preview.first;
  const audio = useRef();
  const [query,setQuery] = useState('');
  useEffect(()=>{
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    audio.current.src = url;
    return ()=>URL.revokeObjectURL(url);
  },[blob]);
  return <div className="space-y-2">
    {preview.matched>1 && <form className={row} onSubmit={e=>{e.preventDefault(); if(query.trim()) sample(index,query.trim());}}>
      <input className={secondary+' min-w-0 max-w-full'} type="search" aria-label="Find filename or vocabulary ID"
        placeholder="Filename or vocabulary ID" value={query} onChange={e=>setQuery(e.target.value)}/>
      <button className={secondary} disabled={!query.trim()}>Find next</button>
      {job.notFound && <span role="status">No match</span>}
    </form>}
    <p className={muted+' break-all'}>{filename} → {vocab} · {part}</p>
    <p className="break-words">{text}</p>
    <div className={row}>
      <button className={secondary} disabled={!index} onClick={()=>sample(index-1)}>Previous</button>
      <span>{index+1} / {preview.matched}</span>
      <button className={secondary} disabled={index+1>=preview.matched} onClick={()=>sample(index+1)}>Next</button>
      {preview.matched > 5 && <button className={secondary} onClick={()=>sample(Math.floor(Math.random()*preview.matched))}>Random sample</button>}
      <label className="flex items-center gap-1"><input type="checkbox" checked={excluded.includes(index)}
        onChange={e=>library.exclude(e.target.checked ? [...excluded,index] : excluded.filter(n=>n!==index))}/>{preview.reviewing ? 'Unlink from all decks' : 'Leave unlinked'}</label>
    </div>
    {blob ? <audio ref={audio} controls className="h-9 max-w-full" aria-label="Recording preview"/> :
      <button className={secondary} onClick={()=>sample(index)}>Load audio preview</button>}
  </div>;
}

export default function TableTransferPanel({table,busy,running,setRunning}) {
  const {library} = table;
  const {job, stats, stale} = library;
  const preview = job?.preview;
  const approved = (preview?.matched ?? 0) - (job?.excluded?.length ?? 0);
  const files = useRef(), folder = useRef(), backup = useRef();
  const [scheme,setScheme] = useState('auto');
  const [kind,setKind] = useState('Complete');
  const [plan,setPlan] = useState(null);
  const [status,setStatus] = useState('');
  const disabled = busy || !!job?.phase || running;
  function analyze(event) {
    const input = event.target;
    if (input.files.length) library.analyze([...input.files],scheme);
    input.value = '';
  }
  async function run(label,fn) {
    setRunning(true);
    setStatus(label);
    setPlan(null);
    try {
      if (!table.uid && table.content) throw Error('Use Duplicate Deck to keep this recovered working copy before transfer.');
      if (!(await table.flush())) throw Error('Check the active draft and try again.');
      await fn((done,total)=>setStatus(label+' · '+done+' / '+total));
    } catch (error) { setStatus(error.message || error.name); }
    finally { setRunning(false); }
  }
  function save() {
    run('Preparing '+kind,async progress=>{
      const file = await exportPackage(kind,progress,table);
      const url = URL.createObjectURL(file);
      triggerBrowserDownload(url,'ProLingo_Table_'+kind+'_'+new Date().toISOString().replace(/[:.]/g,'-')+'.pltable');
      setTimeout(()=>URL.revokeObjectURL(url),120000);
      setStatus('Download requested · '+mb(file.size)+'. Check the saved file with Preview backup.');
    });
  }
  function inspect(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) run('Verifying',async progress=>{
      setPlan(await previewPackage(file,progress));
      setStatus('');
    });
  }
  return <div className="space-y-4 text-xs" data-table-data-panel="transfer">
    <section className={box}>
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <h3 className="font-bold">Shared Audio Library</h3>
        <span className={muted}>{stats?.total ?? 0} {stats?.total === 1 ? 'recording' : 'recordings'} · {stats?.linked ?? 0} linked · {stats?.pending ?? 0} unmatched</span>
      </div>
      <p className={muted}>Copy ZIPs or audio files into Table for offline reuse. Originals stay untouched. Open a deck to match its words, sentences and EXP. You can also store audio first.</p>
      <input hidden ref={files} type="file" multiple accept=".zip,.wav,.mp3,.ogg,.webm" onChange={analyze}/>
      <input hidden ref={folder} type="file" multiple webkitdirectory="" onChange={analyze}/>
      <div className={row}>
        <button className={primary} disabled={disabled} onClick={()=>files.current.click()}><FileArchive size={14}/>Analyze files</button>
        <button className={secondary} disabled={disabled} onClick={()=>folder.current.click()}><FolderOpen size={14}/>Analyze folder</button>
        <button className={secondary} disabled={disabled || !table.uid || !stats?.pending} onClick={()=>library.analyze([],scheme)}><Link2 size={14}/>Match with deck</button>
        {stats?.linked>0 && <button className={secondary} disabled={disabled || !table.uid} onClick={()=>library.analyze([],scheme,true)}>Review links</button>}
        <select className={secondary+' max-w-full'} aria-label="Master numbering" disabled={disabled} value={scheme} onChange={e=>{library.cancel();setScheme(e.target.value);}}>
          <option value="auto">Auto · Master numbering</option>
          <option value="canonical">Canonical 1–1070</option>
          <option value="part2">Local part 2 (+533)</option>
          <option value="printed">Printed 1–1033</option>
        </select>
      </div>
      {stats?.waiting > 0 && <p>{stats.waiting} registry links waiting for Audio Data.</p>}
      {(stats?.error || job?.error) && <p role="alert" className="text-rose-600 dark:text-rose-300">{job?.error || stats.error}</p>}
      {job?.done && <p role="status">Library updated. Other decks can reuse approved recordings.</p>}
      {job?.phase && <div className={row}>
        <span role="status" className="break-all">{job.paused ? 'Paused' : job.phase} · {job.checked ?? 0} files · {job.file}</span>
        <button className={secondary} onClick={library.pause}>{job.paused ? 'Resume' : 'Pause'}</button>
        <button className={secondary} onClick={library.cancel}>Cancel</button>
      </div>}
      {preview && <div className="space-y-2 border-t border-slate-200 dark:border-slate-700 pt-3">
        {preview.reviewing ? <p className="font-semibold">{preview.matched} linked recordings for this deck</p> :
        <p className="font-semibold">{preview.matched} proposed · {preview.adjusted} renumbered · {preview.known} already linked · {preview.unmatched} unmatched · {preview.rejected} skipped</p>}
        {preview.unique != null && <p>Files checked: {preview.checked} · Unique binaries: {preview.unique} ({mb(preview.bytes)}) · MP3 named WAV: {preview.corrected}</p>}
        {preview.first && <Sample library={library}/>}
        {preview.issues.map((text,i)=><p key={i} className="break-all text-amber-800 dark:text-amber-300">{text}</p>)}
        <p className={muted}>{stale ? 'Deck changed. Analyze again.' : preview.reviewing ?
          'Unlinking affects every deck using the recording. Files remain available for matching.' : 'Verify the spoken content before approving. Links follow matching text across decks. Filenames cannot prove exact generation settings. Unmatched files stay available for later review.'}</p>
        <div className={row}>
          {preview.reviewing ? <button className={primary} disabled={disabled || stale || !job.excluded?.length}
            onClick={()=>library.accept(false)}>Unlink selected ({job.excluded?.length ?? 0})</button> :
          <button className={primary} disabled={disabled || stale || !approved} onClick={()=>library.accept(true)}>Approve {approved} {approved === 1 ? 'link' : 'links'}</button>}
          {preview.unique > 0 && <button className={secondary} disabled={disabled || stale} onClick={()=>library.accept(false)}>Store without linking</button>}
          <button className={secondary} onClick={library.cancel}>Cancel</button>
        </div>
      </div>}
    </section>

    <section className={box}>
      <h3 className="font-bold">Table Backup & Restore</h3>
      <p className={muted}>Complete includes saved decks, drafts, source layers, study queues, progress, recordings and registry links. Keep a copy outside this browser. Backups are unencrypted.</p>
      <div className={row}>
        <select aria-label="Backup scope" className={secondary} value={kind} disabled={disabled} onChange={e=>setKind(e.target.value)}>
          {packageKinds.map(k=><option key={k} value={k}>{k === 'Complete' ? 'Complete Backup' : k === 'Registry' ? 'Data Registry' : k+' Data'}</option>)}
        </select>
        <button className={primary} disabled={disabled} onClick={save}><Download size={14}/>Export backup</button>
        <input hidden ref={backup} type="file" accept=".pltable" onChange={inspect}/>
        <button className={secondary} disabled={disabled} onClick={()=>backup.current.click()}>Preview backup</button>
      </div>
      {status && <p role="status" className="break-words">{status}</p>}
      {plan && <div className="space-y-2">
        <p className="break-all font-semibold">{plan.file.name} · {plan.kind} · {mb(plan.file.size)}</p>
        <p>Decks: {plan.decks} · Study records: {plan.study} · Library: {plan.recordings} · Staging: {plan.retained} · Links: {plan.links}</p>
        <p className={muted}>Adds missing data and merges progress by deck identity. Existing decks are kept. Restore reloads Table and ends this Undo session.</p>
        <div className={row}>
          <button className={primary} disabled={disabled} onClick={()=>run('Restoring',async progress=>{
            await restorePackage(plan,progress);
            library.notifyRestore();
            window.location.reload();
          })}>Restore and reload</button>
          <button className={secondary} disabled={running} onClick={()=>setPlan(null)}>Cancel</button>
        </div>
      </div>}
    </section>
  </div>;
}
