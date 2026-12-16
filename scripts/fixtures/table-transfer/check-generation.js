import { scanCollection } from '../../../src/services/audio/tableCollection.js';
import { readCatalog } from '../../../src/services/persistence/tableLibrary.js';
import { listAudioStagingMetadata, putAudioStagingBlob } from '../../../src/services/persistence/audioStagingIndexedDbService.js';
import { executeAudioBatchDownloadService } from '../../../src/services/audio/audioBatchDownloadService.js';
import { approvedLibraryRecording, buildTableAudioBatchCoverage, resolveTableBatchUnavailableVoices } from '../../../src/domain/audio/audioDownloadCoverageDomain.js';
import { libraryInventory, emptyCatalog } from '../../../src/domain/audio/tableCompatibility.js';
import { recordingIntent } from '../../../src/domain/audio/tableRecording.js';
import { parseTableRecords } from '../../../src/utils/csvUtils.js';
import { getStableAudioIdentity } from '../../../src/utils/audioUtils.js';

export async function checkGeneration(tone,assert) {
  const catalog = await readCatalog();
  const [first] = parseTableRecords('VOCAB_ID,NO,WORDS,MEANING\nMASTER_0001,1,abandon,meninggalkan');
  const rows = [first,{...first,id:'NEW_0007',vocabId:'NEW_0007',no:7,displayId:7}];
  const inventory = libraryInventory(catalog,rows);
  const ryan = 'en-GB-RyanNeural', sonia = 'en-GB-SoniaNeural';
  const edge = {generatorEngine:'edge',edgeVoice:ryan,edgeIndonesianVoice:'id-ID-GadisNeural',edgeRate:0,edgePitch:0};
  const config = {start:1,end:7,doWord:true,autoExportZip:false};
  function coverage(settings,tableAudioVariantInventory=inventory,playlist=rows,batchConfig=config) {
    return buildTableAudioBatchCoverage({playlist,batchConfig,tableAudioVariantInventory,...settings});
  }
  const same = coverage(edge);
  const different = {...edge,edgeVoice:sonia};
  assert(coverage(different).counts.otherVoice===2,'Alternate voice display');
  assert(same.counts.legacy===2 && !same.counts.ready && !same.counts.requests,'Voice-compatible legacy');
  assert(coverage(different).counts.missingTargets===2 && coverage(different).counts.requests===1,'Other voice suppressed');
  const slot = same.slots[0];
  const target = inventory[slot.mapKey][0];
  for (const invalid of [{voiceId:null},{voiceId:sonia},{attachedSpeech:'stale'},{vocabId:'WRONG'},{part:'sentence'}])
    assert(!approvedLibraryRecording({[slot.mapKey]:[{...target,...invalid}]},slot),'Invalid reuse');
  assert(!approvedLibraryRecording(inventory,{...slot,engine:'gemini'}),'Cross-provider reuse');
  const unavailable = {slots:same.slots,missingOnly:true,edgeVoices:[{id:ryan,available:false}]};
  assert(!resolveTableBatchUnavailableVoices(unavailable).length &&
    resolveTableBatchUnavailableVoices({...unavailable,exactOnly:true})[0]===ryan,'Wrong availability gate');

  const noop = ()=>{};
  async function run(settings,options={},fail=false) {
    const calls = [];
    const result = await executeAudioBatchDownloadService({
      mode:'table', settings, playlist:rows, batchConfig:config, inventory, batchStopSignalRef:{current:false},
      setIsBatchDownloading:noop,setBatchStatusText:noop,setIsBatchStopping:noop,addLog:noop,
      async generateAIAudio(item,part,{batchSessionId,batchSpeech}) {
        const intent = recordingIntent(item,part,settings);
        calls.push(intent.render);
        if (fail) return {status:'error',code:'test-provider'};
        const stableId = getStableAudioIdentity(item);
        const stagingRecord = await putAudioStagingBlob({mode:'table',part,stableId,mapKey:stableId+'_'+part,
          voiceId:JSON.parse(intent.render)[3],engine:settings.generatorEngine,blob:tone,batchSessionId,
          vocabId:item.vocabId,filename:item.vocabId+'_clip.mp3',metadata:{...intent,batchSpeech}});
        return {stagingRecord};
      }, ...options
    });
    if (result.error) throw result.error;
    return {...result.session,calls};
  }
  const skipped = await run(edge);
  assert(skipped.skippedCount===2 && !skipped.calls.length && skipped.outcomes.every(o=>o.libraryId===target.sourceId),'Skip proven voice');
  const card = {...first,parts:['word']};
  assert(!(await run(edge,{card})).calls.length,'Card missing');
  assert((await run(edge,{card,exactOnly:true})).calls.length===1,'Card exact');
  // Capture the actual auto-export ZIPs without dispatching downloads.
  const downloads = [];
  const click = HTMLAnchorElement.prototype.click;
  let gen;
  try {
    HTMLAnchorElement.prototype.click = function () {
      const name = this.download;
      downloads.push(fetch(this.href).then(r=>r.blob()).then(blob=>new File([blob],name)));
    };
    gen = await run(different,{batchConfig:{...config,autoExportZip:true}});
  } finally { HTMLAnchorElement.prototype.click = click; }
  const exported = await scanCollection(await Promise.all(downloads));
  assert(exported.recordings.length===2 && exported.unique===1 && !exported.rejected.length &&
    exported.recordings.some(rec=>rec.filename==='NEW_0007_abandon_Sonia_word.mp3'),'Auto ZIP projections');
  assert(gen.calls.length===1 && gen.generatedCount===1 && gen.skippedCount===1 && gen.stagedCount===1 &&
    gen.outcomes[0].id===gen.outcomes[1].id && gen.audioIds.length===1,'Two calls for a single render');
  const projected = libraryInventory(emptyCatalog(),rows,await listAudioStagingMetadata());
  assert(projected.NO_000007_word.some(v=>v.filename==='NEW_0007_abandon_Sonia_word.mp3'),'Target export filename');
  assert(!(await run(different,{inventory:projected})).calls.length,'Staged projection');
  const indonesian = {...first,meaningWord:'test'};
  const idn = coverage(edge,{},[indonesian],{...config,doWordTranslation:true}).slots[1];
  const indonesianInventory = {[idn.mapKey]:[{...target,voiceId:edge.edgeIndonesianVoice,
    part:'word_idn',attachedSpeech:idn.speech}]};
  assert(approvedLibraryRecording(indonesianInventory,idn) &&
    !approvedLibraryRecording(indonesianInventory,{...idn,requiredVoiceId:ryan}),'Indonesian voice');
  const rate = {...different,edgeRate:20};
  const failed = await run(rate,{},true);
  assert(failed.calls.length===1 && failed.failedCount===2,'Failure retried in same job');
  assert((await run(rate,{retry:{kind:'failed',session:failed}})).calls.length===1,'Retry deduplication');
  const sameText = rows.map(row=>({...row,sentence:'Repeat.',exp1En:'Repeat.',meaningWord:'Repeat.',word:'Repeat.'}));
  const all = {...config,doSentence:true,doWordTranslation:true,expEn:[true,false,false,false,false]};
  const distinct = await run(edge,{playlist:sameText,batchConfig:all,missingOnly:false});
  assert(distinct.calls.length===3 && distinct.requestedCount===8 && distinct.skippedCount===5,
    'Word, sentence/EXP, and Indonesian roles');
  const gemini = {generatorEngine:'gemini',aiVoiceName:'Kore'};
  const gem = await run(gemini);
  assert(gem.calls.length===1 && gem.generatedCount===1,'Gemini job');
  const extra = {...first,id:'OTHER_0008',vocabId:'OTHER_0008',no:8,displayId:8};
  const shared = libraryInventory(emptyCatalog(),[...rows,extra],await listAudioStagingMetadata());
  assert(shared.NO_000007_word.some(v=>v.engine==='gemini' && v.render) &&
    !shared.NO_000008_word.some(v=>v.engine==='gemini' && v.render),'Gemini job boundary');
}
