import { analyzeLegacyCsv, convertLegacyCollection } from '../persistence/legacyTablePackage.js';
import { getItemPartText, getVocabIdentity } from '../../utils/audioUtils.js';
import { scanCollection, sampleClip } from './tableCollection.js';
import { libraryBlob, discardUnpublished, libraryLock, publishCatalog, readCatalog } from '../persistence/tableLibrary.js';
import { contentKey } from '../../domain/audio/tableRecording.js';
import { mergeCatalog, proposeLinks, parts } from '../../domain/audio/tableCompatibility.js';

let paused, resume, review;
const checkpoint = () => paused ? new Promise(resolve => { resume = resolve; }) : undefined;
const progress = (checked, file) => postMessage({ checked, file });

function describe({match,indexed,rows},i) {
  const link = match.proposals[i];
  return {index:i, filename:indexed.get(link.id).filename, vocab:link.vocab,
    part:link.part, text:getItemPartText(rows.get(link.vocab),link.part)};
}

// Review each approved recording once even if its speech occurs in several
// cards. Display a current target without modifying its original provenance.
function reviewApproved(base,playlist) {
  const targets = new Map(), proposals = [];
  for (const row of playlist) {
    if (!row.isStructured) continue;
    for (const part of parts) {
      const key = contentKey(row,part);
      if (key && !targets.has(key)) targets.set(key,{vocab:getVocabIdentity(row),part});
    }
  }
  const present = new Set(base.recordings.map(r=>r.id));
  for (const link of base.links) {
    if (present.has(link.id) && targets.has(link.content))
      proposals.push({...link,...targets.get(link.content)});
  }
  return {proposals,known:0,adjusted:0,unresolved:[]};
}

self.onmessage = async ({data}) => {
  try {
    if (data.action === 'pause') {
      paused = data.paused;
      if (!paused) resume?.();
      return;
    }
    if (data.action === 'analyze') {
      const {files, scheme, reviewing, csv} = data;
      const legacy = csv ? await analyzeLegacyCsv(csv) : null;
      const playlist = legacy?.rows ?? data.playlist;
      const base = legacy ? {links:[]} : await readCatalog();
      if (legacy && files.some(f=>/\.(rar|7z|m4a|aac|flac)$/i.test(f.name)))
        throw Error('Unsupported source in selection. Choose ZIP, MP3, WAV, Ogg or WebM files.');
      const samples = new Map();
      const result = legacy || files.length ? await scanCollection(files,{progress,checkpoint,samples})
        : { recordings:base.recordings, rejected:[], checked:base.recordings.length };
      const {recordings,rejected,checked,unique,bytes,corrected} = result;
      if (legacy && files.length && !checked) throw Error('No supported recordings found.');
      const match = reviewing ? reviewApproved(base,playlist) : proposeLinks(recordings,playlist,base.links,scheme);
      const indexed = new Map(recordings.map(rec=>[rec.id,rec]));
      const rows = new Map(playlist.map(row=>[getVocabIdentity(row),row]));
      review = {base,files,recordings,match,samples,indexed,rows,reviewing,legacy,rejected:rejected.length};
      postMessage({preview:{ reviewing, checked, conversion:legacy && {name:legacy.name,cards:playlist.length}, total:recordings.length, unique,bytes,corrected,
        rejected:rejected.length, known:match.known, adjusted:match.adjusted,
        unmatched:match.unresolved.length, matched:match.proposals.length,
        first: match.proposals.length ? describe(review,0) : null,
        issues:[...rejected.slice(0,4).map(r=>r.path+' · '+r.reason),...match.unresolved.slice(0,4).map(r=>r.path)] }});
      return;
    }
    if (data.action === 'sample' && review) {
      const { match,indexed,samples } = review;
      let index = data.index;
      if (data.query) {
        const text = data.query.toLowerCase();
        const matches = l => indexed.get(l.id).filename.toLowerCase().includes(text) || l.vocab.toLowerCase().includes(text);
        index = match.proposals.findIndex((l,i)=>i>data.index && matches(l));
        if (index < 0) index = match.proposals.findIndex(matches);
        if (index < 0) return postMessage({notFound:true});
      }
      const id = match.proposals[index].id;
      const rec = indexed.get(id);
      const blob = samples.has(id) ? await sampleClip(samples.get(id),rec) : await libraryBlob(rec);
      postMessage({sample:describe(review,index),blob,notFound:false});
      return;
    }
    if (!review) throw Error('Analyze the collection first.');
    if (data.action === 'convert' && review.legacy) {
      const excluded = new Set(data.excluded);
      const links = data.approve ? review.match.proposals.filter((_,i)=>!excluded.has(i)) : [];
      const file = await convertLegacyCollection(review,links,progress,checkpoint);
      postMessage({converted:file,links:links.length});
      return;
    }
    if (data.action !== 'accept' || review.legacy) throw Error('Analyze the collection first.');
    const {base,files,recordings,match} = review;
    await libraryLock(async () => {
      if ((await readCatalog()).revision !== base.revision) throw Error('Library changed. Review again.');
      try {
        if (files.length) {
          await discardUnpublished();
          const actual = await scanCollection(files,{write:true,progress,checkpoint});
          if (actual.recordings.length !== recordings.length || actual.recordings.some((r,i)=>r.id !== recordings[i].id))
            throw Error('Source changed. Review again.');
        }
        const excluded = new Set(data.excluded);
        if (review.reviewing) {
          const remove = new Set(match.proposals.filter((_,i)=>excluded.has(i)).map(l=>l.id));
          const links = base.links.filter(l=>!remove.has(l.id));
          await publishCatalog({...base,links,revision:base.revision+1},base.revision);
          return;
        }
        const links = data.approve ? match.proposals.filter((_,i)=>!excluded.has(i)) : [];
        const next = mergeCatalog(base,recordings,links);
        await publishCatalog(next,base.revision);
      } catch (e) {
        await discardUnpublished();
        throw e;
      }
    });
    postMessage({done:true});
  } catch (error) { postMessage({error:error.message}); }
};
