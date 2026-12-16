import { parseTableRecords } from '../../../src/utils/csvUtils.js';
import { readDeckProgress } from '../../../src/services/progress/deckProgress.js';
import { readCatalog, libraryBlob } from '../../../src/services/persistence/tableLibrary.js';
import { libraryInventory } from '../../../src/domain/audio/tableCompatibility.js';
import { previewPackage, restorePackage } from '../../../src/services/persistence/tableTransfer.js';
import { analyzeLegacyCsv } from '../../../src/services/persistence/legacyTablePackage.js';

function convert(csv,files,matched,excluded) {
  return new Promise((resolve,reject)=>{
    const worker = new Worker('/src/services/audio/tableImport.worker.js',{type:'module'});
    const fail = message => {worker.terminate(); reject(Error(message));};
    worker.onerror = e=>fail(e.message);
    worker.onmessage = ({data})=>{
      if (data.error) return fail(data.error);
      if (data.preview) {
        if (data.preview.matched!==matched || data.preview.known) return fail('Conversion used installed links');
        worker.postMessage({action:'convert',approve:true,excluded});
      }
      if (data.converted) {worker.terminate();resolve(data.converted);}
    };
    worker.postMessage({action:'analyze',files,scheme:'auto',csv:new File([csv],'Legacy.csv')});
  });
}

export async function checkConversion({csv,files,before,assert,fresh,source}) {
  const old = JSON.stringify(localStorage);
  const revision = (await readCatalog()).revision;
  if (!source) {
    for (const invalid of ['WORDS,NO\nleft,1\nright,1','WORDS,NO\nleft,1\n,2','WORDS,NO\n"left,1']) {
      await analyzeLegacyCsv(new File([invalid],'bad.csv')).then(()=>{throw Error('Unsafe CSV');},()=>{});
    }
    const test = await analyzeLegacyCsv(new File(['ID;NO;WORD;MEANING;SENTENCE;TRANSLATION\nID_8;8;test;uji;A test.;Ujian.'],'old.csv'));
    assert(test.rows[0].meaningWord==='uji' && test.rows[0].meaning==='Ujian.','Separate translation channels');
    const compact = await analyzeLegacyCsv(new File(['MASTER_0001,1,abandon,verb,meninggalkan'],'compact.csv'));
    assert(compact.rows[0].word==='abandon' && compact.rows[0].meaningWord==='meninggalkan','Headerless legacy');
    const only = await previewPackage(await convert(csv,[],0,[]));
    assert(only.decks===1 && only.recordings===0 && only.study===0,'CSV-only package');
    await convert(csv,[...files,new File([],'empty.mp3')],2,[]).then(()=>{throw Error('Skipped audio packaged');},()=>{});
  }
  const excluded = source ? [] : [1];
  const file = await convert(csv,files,before.recordings.length,excluded);
  const plan = await previewPackage(file);
  assert(plan.kind==='Complete' && plan.decks===1 && !plan.study && !plan.retained &&
    plan.recordings===before.recordings.length && plan.links===plan.recordings-excluded.length,'Isolated manifest');
  assert(old===JSON.stringify(localStorage) && revision===(await readCatalog()).revision,'Live data changed');
  await fresh();
  await restorePackage(await previewPackage(file));
  const decks = JSON.parse(localStorage.pronunciation_decks);
  const deck = decks.Legacy;
  const playlist = parseTableRecords(deck.content);
  const catalog = await readCatalog();
  assert(Object.keys(decks).length===1 && deck.content===deck.baselineContent &&
    playlist.length===(source?1070:2) && !Object.keys(readDeckProgress(localStorage).byDeckId).length,'Fresh deck');
  assert(JSON.stringify(catalog.recordings)===JSON.stringify(before.recordings) &&
    catalog.links.length===plan.links && (await libraryBlob(catalog.recordings.at(-1))).size,'Original audio and exclusions');
  const projection = libraryInventory(catalog,playlist);
  if (source) {
    const {buildTableAudioBatchCoverage} = await import('/src/domain/audio/audioDownloadCoverageDomain.js');
    const coverage = (edgeVoice,edgeIndonesianVoice)=>buildTableAudioBatchCoverage({
      playlist,tableAudioVariantInventory:projection,edgeVoice,edgeIndonesianVoice,edgeRate:0,edgePitch:0,
      batchConfig:{start:1,end:1070,doWord:true,doWordTranslation:true,doSentence:true,doMeaning:true,
        expEn:Array(5).fill(true),expIdn:Array(5).fill(true)}
    }).counts;
    const known = coverage('en-GB-RyanNeural','su-ID-TutiNeural');
    const other = coverage('en-US-AriaNeural','id-ID-GadisNeural');
    assert(known.legacy===14980 && !known.requests && !known.ready && other.missingTargets===14980,
      'Converted collection voice coverage: '+JSON.stringify({known,other}));
  }
  const slots = Object.keys(projection).length;
  assert(slots===(source?14980:1),'Offline playback projection');
  return {bytes:file.size,links:catalog.links.length,slots};
}
