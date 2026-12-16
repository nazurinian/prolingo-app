import { useEffect, useRef, useState } from 'react';
import { discardUnpublished, libraryLock } from '../services/persistence/tableLibrary.js';

const empty = {};
export function useTableLibrary(enabled, playlist) {
  const [projection,setProjection] = useState(null);
  const [revision,refresh] = useState(0);
  const [job,setJob] = useState(null);
  const reader = useRef(), importer = useRef(), token = useRef(0), peers = useRef();

  useEffect(() => {
    if (!enabled) return;
    try {
      reader.current = new Worker(new URL('../services/audio/tableProjection.worker.js',import.meta.url),{type:'module'});
    } catch { reader.current = null; }
    if (typeof BroadcastChannel === 'function') {
      peers.current = new BroadcastChannel('prolingo-table-library');
      peers.current.onmessage = () => refresh(n=>n+1);
    }
    return () => {
      reader.current?.terminate();
      peers.current?.close();
      peers.current = null;
    };
  },[enabled]);
  useEffect(() => {
    if (!enabled) return;
    const worker = reader.current;
    if (!worker) {
      setProjection({error:'Library reader unavailable',playlist,revision});
      return;
    }
    const id = ++token.current;
    worker.onmessage = ({data}) => {
      if (data.token === id) setProjection({...data, playlist, revision});
    };
    worker.onerror = () => setProjection({error:'Library reader unavailable',playlist,revision});
    worker.postMessage({token:id,playlist,refresh:projection?.revision !== revision});
  },[enabled,playlist,revision]);

  useEffect(()=>()=>importer.current?.terminate(),[]);
  function cancel(cleanup = false) {
    if (cleanup && job?.publishing && importer.current) {
      setTimeout(()=>libraryLock(discardUnpublished).catch(()=>{}),250);
      refresh(n=>n+1);
    }
    importer.current?.terminate();
    importer.current = null;
    setJob(null);
  }
  function analyze(files,scheme,reviewing=false,csv=null) {
    cancel();
    let worker;
    try {
      worker = new Worker(new URL('../services/audio/tableImport.worker.js',import.meta.url),{type:'module'});
    } catch {
      setJob({error:'Library importer unavailable'});
      return;
    }
    importer.current = worker;
    setJob({phase:'Analyzing',playlist});
    const fail = error => { if (worker === importer.current) { cancel(); setJob({error}); } };
    worker.onerror = e => fail(e.message);
    worker.onmessage = ({data}) => {
      if (worker !== importer.current) return;
      if (data.error) return fail(data.error);
      if (data.converted) {
        cancel();
        setJob({converted:data.converted,links:data.links});
      } else if (data.done) {
        cancel();
        refresh(n=>n+1);
        peers.current?.postMessage('refresh');
        setJob({done:true});
      } else if (data.preview) setJob({preview:data.preview,playlist,csv,files});
      else if (data.sample || data.notFound) setJob(prev=>prev?.preview ? {...prev,...data} : prev);
      else setJob(prev=>({...prev,...data}));
    };
    worker.postMessage({action:'analyze', files, scheme, playlist:csv ? [] : playlist, reviewing, csv});
  }
  function sample(index,query) {
    importer.current?.postMessage({action:'sample',index,query});
  }
  function accept(approve) {
    if (!job?.preview) return;
    if (job.preview.conversion) {
      setJob({phase:'Creating package'});
      importer.current.postMessage({action:'convert',approve,excluded:job.excluded});
      return;
    }
    if (job.playlist !== playlist) return;
    if (job.preview.reviewing && (!job.excluded?.length || !window.confirm(
      'Unlink '+job.excluded.length+' recordings from all decks? Audio files stay in the library. Use Match with deck to link them again.'
    ))) return;
    setJob({publishing:true,phase:job.preview.reviewing ? 'Updating links' : 'Verifying and importing'});
    importer.current.postMessage({action:'accept',approve,excluded:job.excluded});
  }
  function pause() {
    importer.current.postMessage({action:'pause',paused:!job.paused});
    setJob({...job,paused:!job.paused});
  }
  const ready = projection?.playlist === playlist && projection.revision === revision;
  return {inventory:ready ? projection.inventory ?? empty : empty, ready, stats:projection,
    notifyRestore:()=>peers.current?.postMessage('refresh'),
    analyze,accept,cancel:()=>cancel(true),pause,job,sample,
    exclude:excluded=>setJob(prev=>({...prev,excluded})),stale:job?.preview && !job.preview.conversion && job.playlist !== playlist};
}
