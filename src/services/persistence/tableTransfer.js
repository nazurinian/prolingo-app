import { scanCollection, audioMime } from '../audio/tableCollection.js';
import { mergeCatalog, recordingKey } from '../../domain/audio/tableCompatibility.js';
import { DECK_CACHE_STORAGE_KEY as decksKey, DECK_PROGRESS_KEY as studyKey } from '../../domain/progress/storageSafetyDomain.js';
import { readDeckProgress, restoreRow } from '../progress/deckProgress.js';
import { transferMarker as marker, withTableWriter, readDecks } from './tableWriter.js';
import { listAudioBatchSessions, listAudioStagingMetadata, getAudioStagingBlob, importTableStaging } from './audioStagingIndexedDbService.js';
import { packTable, inspectTablePackage, reconcilePackage } from './tablePackage.js';
import { discardUnpublished, digest, libraryLock, publishCatalog, readCatalog, readState, transaction } from './tableLibrary.js';
import { tableOperation } from '../audio/tableOperation.js';
import { AUDIO_DOWNLOAD_HISTORY_KEY, readDeliveryHistory } from './audioDownloadHistoryService.js';

const preferences = ['prolingo_table_local_audio_playback_v1','prolingo_playback_sequence_v511',
  'prolingo_playback_delays_v511','prolingo_vocabulary_play_order_v511','prolingo_active_deck'];
const json = JSON.stringify;
const portableKey = key => preferences.includes(key) || key.startsWith('prolingo_csv_meta:');
async function locked(run) {
  return libraryLock(async () => {
    const result = await tableOperation(run);
    if (result?.status === 'busy') throw Error('Finish Table audio work first.');
    return result;
  });
}
function localSnapshot() {
  return {
    decks:readDecks(), study:readDeckProgress(localStorage),
    settings:Object.fromEntries([...preferences,...Object.keys(localStorage).filter(k=>k.startsWith('prolingo_csv_meta:'))].map(k=>[k,localStorage.getItem(k)]).filter(([,v])=>v!==null)),
    history:Object.fromEntries(Object.entries(readDeliveryHistory(localStorage)).filter(([k])=>k.startsWith('table:')))
  };
}

// Session connections are references, not backups. Re-read their sources
// while holding the library lock. Only approved entries get a relationship.
async function includeConnected(table, catalog, blobs, progress) {
  if (table.pendingSource) throw Error('Review the pending folder in Audio before backing up.');
  const connected = table.external();
  const files = [...new Set(connected.map(v => v.archiveFile || v.file))];
  const imported = files.length ? await scanCollection(files,{write:true,progress}) : {recordings:[]};
  if (imported.rejected?.length) throw Error('Connected archive contains unreadable audio. Review before backup.');
  const paths = new Map();
  for (const r of imported.recordings) paths.set(r.path,paths.has(r.path) ? null : r);
  const links = [];
  const bind = (v,r) => {
    if (!r || !v.content || !v.part) throw Error('Cannot verify a connected source. Import it into the library first.');
    links.push({id:r.id,content:v.content,part:v.part,vocab:v.vocabId,scheme:'attachment'});
  };
  for (const v of connected) {
    const file = v.archiveFile || v.file;
    bind(v,paths.get((file.webkitRelativePath || file.name) + (v.archiveFile ? '/' + v.entryFilename : '')));
  }
  for (const v of Object.values(table.attachments).flat()) {
    const blob = await getAudioStagingBlob(v.stagingId);
    if (!blob) throw Error('Missing legacy attachment.');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mime = audioMime(bytes);
    if (!mime) throw Error('Unknown legacy recording format.');
    const hash = await digest(bytes);
    blobs.set(hash,blob);
    const filename = v.filename || v.mapKey;
    const r = {filename,path:'Retained/'+filename,part:v.part,voiceId:v.voiceId ?? null,digest:hash,size:blob.size,mime};
    r.id = recordingKey(r);
    imported.recordings.push(r);
    bind(v,r);
  }
  return mergeCatalog(catalog,imported.recordings,links);
}

export function exportPackage(kind, progress, table) {
  return locked(async () => {
    try {
      const state = await withTableWriter(localSnapshot);
      const m = {schema:1,kind,created:new Date().toISOString()};
      const include = key => kind === 'Complete' || kind === key;
      if (include('Deck')) m.decks = state.decks;
      if (include('Study')) m.study = state.study;
      if (kind === 'Complete') m.settings = state.settings;
      let catalog = await readCatalog();
      const blobs = new Map();
      if (table && (include('Audio') || include('Registry')))
        catalog = await includeConnected(table,catalog,blobs,progress);
      if (include('Registry')) m.registry = catalog.links;
      if (include('Audio')) {
        const staged = [];
        for (const record of await listAudioStagingMetadata({mode:'table'})) {
          if (!record.hasBlob) { staged.push({record}); continue; }
          const blob = await getAudioStagingBlob(record.id);
          if (!blob?.size || blob.size !== record.size) throw Error('Missing retained recording. Check audio storage.');
          const hash = await digest(await blob.arrayBuffer());
          staged.push({record,digest:hash});
          blobs.set(hash,blob);
        }
        m.audio = { recordings:catalog.recordings, staged, history:state.history,
          sessions:await listAudioBatchSessions({mode:'table'}) };
      }
      return await packTable(m,blobs,progress);
    } finally { if (table?.connected) await discardUnpublished(); }
  });
}

function mergeStudy(current,incoming) {
  const result = structuredClone(current);
  for (const [id,row] of Object.entries(incoming.byDeckId)) {
    const old = result.byDeckId[id];
    result.byDeckId[id] = old ? { ...old,...restoreRow(old,row) } : row;
  }
  result.unassigned = restoreRow(result.unassigned,incoming.unassigned);
  return result;
}
function planLocal(m,base) {
  const {catalog,decks} = reconcilePackage(base,m);
  if (m.settings) {
    const voice = JSON.parse(m.settings.prolingo_table_local_audio_playback_v1 ?? 'null');
    if (voice && (typeof voice.voiceMode !== 'string' || !Array.isArray(voice.voicePriority)
      || voice.voicePriority.some(id=>typeof id !== 'string'))) throw Error('Invalid playback preference.');
    const sequence = JSON.parse(m.settings.prolingo_playback_sequence_v511 ?? 'null');
    if (sequence && (!Array.isArray(sequence) || sequence.some(row=>!row || typeof row.key !== 'string')))
      throw Error('Invalid playback sequence.');
  }
  const writes = {};
  if (m.decks) writes[decksKey] = json(decks);
  if (m.study) writes[studyKey] = json(mergeStudy(base.study,m.study));
  if (m.audio?.history) {
    const entries = Object.entries(m.audio.history).filter(([k])=>k.startsWith('table:'));
    writes[AUDIO_DOWNLOAD_HISTORY_KEY] = json({...Object.fromEntries(entries),...readDeliveryHistory(localStorage)});
  }
  if (m.kind === 'Complete' && !Object.keys(base.decks).length) {
    for (const key of Object.keys(m.settings ?? {})) if (portableKey(key) && typeof m.settings?.[key] === 'string') writes[key] = m.settings[key];
  }
  return { catalog, writes };
}

async function stagingDelta(m) {
  const rows = [], sessions = [];
  if (m.audio) {
    const present = new Map((await listAudioStagingMetadata({mode:'table'})).map(r=>[r.id,r]));
    const batches = new Map((await listAudioBatchSessions({mode:'table'})).map(r=>[r.id,r]));
    for (const item of m.audio.staged) {
      const old = present.get(item.record.id);
      if (!old) rows.push(item);
      else if (json(old) !== json(item.record) ||
        (old.hasBlob && await digest(await (await getAudioStagingBlob(old.id)).arrayBuffer()) !== item.digest))
        throw Error('Conflicting retained recording. Use a clean profile.');
    }
    for (const s of m.audio.sessions) {
      const old = batches.get(s.id);
      if (!old) sessions.push(s);
      else if (json(old) !== json(s)) throw Error('Conflicting batch history. Use a clean profile.');
    }
  }
  return {rows,sessions};
}
export async function previewPackage(file,progress) {
  const {manifest:m,proof} = await inspectTablePackage(file,progress);
  const base = await withTableWriter(localSnapshot);
  const catalog = await readCatalog();
  planLocal(m,{...base,catalog});
  await stagingDelta(m);
  return {file,proof,marker:json(base),revision:catalog.revision,kind:m.kind,
    decks:Object.keys(m.decks ?? {}).length,study:Object.keys(m.study?.byDeckId ?? {}).length,
    recordings:m.audio?.recordings.length ?? 0, retained:m.audio?.staged.length ?? 0, links:m.registry?.length ?? 0};
}

// localStorage and IndexedDB have no shared transaction. Keep the old values
// until the catalog pointer commits. Any interrupted restore is retryable:
// staging writes are insert-only and compared by ID and binary on retry.
export async function recoverTransfer() {
  if (!localStorage.getItem(marker)) return;
  const pending = await readState('pending');
  if (pending) {
    // Release new keys first. A failed write can leave the origin at quota.
    const delta = ([key,value]) => (value?.length ?? 0) - (localStorage.getItem(key)?.length ?? 0);
    for (const [key,value] of Object.entries(pending).sort((a,b)=>delta(a)-delta(b))) {
      if (![decksKey,studyKey,AUDIO_DOWNLOAD_HISTORY_KEY].includes(key) && !portableKey(key)) throw Error('Unknown recovery key.');
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key,value);
    }
    await transaction('state','readwrite',store=>{store.delete('pending');});
  }
  localStorage.removeItem(marker);
}
export function restorePackage(preview,progress) {
  return locked(async () => {
    try {
      const {manifest:m, stagedBlobs} = await inspectTablePackage(preview.file,progress,true,preview.proof);
      const catalog = await readCatalog();
      const { rows,sessions } = await stagingDelta(m);
      await withTableWriter(async () => {
        const base = localSnapshot();
        if (preview.marker !== json(base) || preview.revision !== catalog.revision) throw Error('Table changed. Review again.');
        const next = planLocal(m,{...base,catalog});
        const before = Object.fromEntries(Object.keys(next.writes).map(k=>[k,localStorage.getItem(k)]));
        await transaction('state','readwrite',store=>{store.put(before,'pending');});
        try { localStorage.setItem(marker,'1'); }
        catch (error) {
          await transaction('state','readwrite',store=>{store.delete('pending');});
          throw error;
        }
        try {
          for (const [key,value] of Object.entries(next.writes)) {
            localStorage.setItem(key,value);
            if (localStorage.getItem(key)!==value) throw Error('Restore verification failed.');
          }
          await importTableStaging(rows,sessions,stagedBlobs);
          await publishCatalog(next.catalog,catalog.revision,true);
          localStorage.removeItem(marker);
        } catch (error) {
          await recoverTransfer();
          throw error;
        }
      });
    } catch (error) {
      await discardUnpublished();
      throw error;
    }
  });
}
