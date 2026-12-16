import { parseTableRecords, validateTableRecords } from '../../utils/csvUtils.js';
import { buildSavedEntry } from './datasetPersistenceService.js';
import { emptyProgress } from '../progress/deckProgress.js';
import { scanCollection } from '../audio/tableCollection.js';
import { digest } from './tableLibrary.js';
import { packageHeader, inspectTablePackage } from './tablePackage.js';

// This path is deliberately separate from exporting the user's live database.
// Only the selected sources can contribute data to the portable collection.
export async function analyzeLegacyCsv(csv) {
  if (!/\.csv$/i.test(csv.name) || !csv.size || csv.size > 48 * 1024 ** 2)
    throw Error('Select one non-empty vocabulary CSV up to 48 MiB.');
  const bytes = await csv.arrayBuffer();
  const text = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  const rows = parseTableRecords(text,{strict:true});
  if (!rows.length) throw Error('CSV contains no cards.');
  const validation = validateTableRecords(rows);
  if (!validation.isValid) throw Error(validation.errors.slice(0,4).join('\n'));
  const entry = buildSavedEntry(text,{},0,0,rows.length);
  const name = csv.name.replace(/\.csv$/i,'').trim() || 'Imported deck';
  return {csv,name,hash:await digest(bytes),entry:{...entry,deckId:crypto.randomUUID()},rows};
}

export async function convertLegacyCollection(review, links, progress, checkpoint) {
  const {legacy,files,recordings} = review;
  const {name,entry,csv,hash} = legacy;
  if (review.rejected) throw Error('Review skipped files before creating a complete package.');
  if (await digest(await csv.arrayBuffer()) !== hash) throw Error('CSV changed. Analyze again.');
  const manifest = {
    schema:1,kind:'Complete',created:new Date().toISOString(),
    decks:{[name]:entry},settings:{prolingo_active_deck:name},
    study:{schemaVersion:2,byDeckId:{},unassigned:emptyProgress()},
    registry:links,audio:{recordings,staged:[],sessions:[],history:{}}
  };
  const {chunks,inventory} = await packageHeader(manifest);
  const expected = inventory.keys();
  const changed = () => { throw Error('Audio changed. Analyze again.'); };
  // Scan in the same order as the preview. Each unique payload is copied once
  // into a bounded Blob chunk, without publishing temporary library entries.
  const actual = await scanCollection(files,{progress,checkpoint,onChunk:batch=>{
    for (const key of batch.keys()) if (expected.next().value !== key) changed();
    chunks.push(new Blob([...batch.values()]));
  }});
  if (actual.rejected.length || !expected.next().done || actual.recordings.length !== recordings.length ||
    actual.recordings.some((rec,i)=>rec.id !== recordings[i].id)) changed();
  const file = new Blob(chunks,{type:'application/octet-stream'});
  await inspectTablePackage(file,(done,total)=>progress(done,'Verifying '+total+' binaries'),false,null,checkpoint);
  return file;
}
