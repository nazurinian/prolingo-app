// Run with Playwright Core available or PLAYWRIGHT_CORE pointing to index.mjs.
// Optional arguments: path to Master APP_READY.csv and directory with the 28 ZIPs, then WORD_ONLY.csv if available.
// Only a disposable context is ever written. No archive or CSV leaves the browser.
import { createServer } from 'vite';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';

const {chromium} = await import(process.env.PLAYWRIGHT_CORE ?
  pathToFileURL(process.env.PLAYWRIGHT_CORE).href : 'playwright-core');
const server = await createServer({mode:'stable-test',server:{host:'127.0.0.1',port:58186,strictPort:false,open:false},logLevel:'error'});
await server.listen();
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge', headless:true});
try {
  const origin = 'http://127.0.0.1:'+server.httpServer.address().port;
  const page = await browser.newPage();
  await page.route('**/*', r=>r.request().url().startsWith(origin+'/') && !r.request().url().startsWith(origin+'/api/')
    ? r.continue() : r.abort());
  await page.goto(origin);
  const [csv,dir,wordOnly] = process.argv.slice(2);
  if (!!csv !== !!dir) throw Error('Supply both CSV and audio directory or neither.');
  if (dir) {
    await page.evaluate(()=>{
      const input=document.createElement('input');
      input.type='file'; input.multiple=true; input.id='samples'; document.body.append(input);
    });
    await page.locator('#samples').setInputFiles(readdirSync(dir).filter(n=>/\.zip$/i.test(n)).map(n=>join(dir,n)));
  }
  console.log(await page.evaluate(async ({source,origin,words})=>{
    if (location.origin !== origin || localStorage.getItem('pronunciation_decks')) throw Error('Expected fresh context');
    const assert = (v,msg)=>{if(!v) throw Error(msg);};
    const {parseTableRecords} = await import('/src/utils/csvUtils.js');
    const {initializeDecks,writeDeckProgress,readDeckProgress} = await import('/src/services/progress/deckProgress.js');
    const {exportPackage,previewPackage,restorePackage,recoverTransfer} = await import('/src/services/persistence/tableTransfer.js');
    const {readCatalog,transaction,libraryBlob,readState} = await import('/src/services/persistence/tableLibrary.js');
    const {libraryInventory,masterAlias,matchIndex,projectPriorReceipts,sharedContent,emptyCatalog,candidate} = await import('/src/domain/audio/tableCompatibility.js');
    const {scanCollection} = await import('/src/services/audio/tableCollection.js');
    const {attachToRows,recordingIntent} = await import('/src/domain/audio/tableRecording.js');
    const {getStableAudioIdentity,getVocabIdentity,getRecordAudioNo} = await import('/src/utils/audioUtils.js');
    const {putAudioStagingBlob,listAudioStagingMetadata,getAudioStagingBlob,saveAudioBatchSession,listAudioBatchSessions} =
      await import('/src/services/persistence/audioStagingIndexedDbService.js');
    const csv = source || 'VOCAB_ID,NO,WORDS,PART OF SPEECH,MEANING\nMASTER_0001,1,abandon,verb,meninggalkan\nMASTER_0534,534,crash,verb,menabrak';
    const playlist = parseTableRecords(csv);
    const first = playlist[0];
    assert(first.meaningWord && (source || !first.meaning),'Word-only meaning');
    const {ids} = matchIndex(playlist);
    const fileName = 'MASTER_0001_crash_Sonia_word.wav';
    assert(!masterAlias(fileName,fileName,ids).row,'Wrong prefix accepted');
    assert(masterAlias(fileName,'534-1033/'+fileName,ids).row.no === 534,'Local offset');
    const tone = await (await fetch('/scripts/fixtures/a1b-1a/tone-440.mp3')).blob();
    const files = source ? [...document.getElementById('samples').files] : [
      new File([tone],'MASTER_0001_abandon_Ryan_word.wav'),
      new File([tone],'MASTER_0001_abandon_Libby_word.mp3'),
      new File([],'MASTER_0001_abandon_Tuti_meaning.wav')
    ];
    if (!source) {
      const check = await scanCollection(files);
      assert(check.unique===1 && check.corrected===1 && check.rejected.length===1,'Format detection');
    }
    if (source) {
      const {scanTableAudioZipFiles} = await import('/src/services/audio/tableAudioZipArchiveService.js');
      const scan = await scanTableAudioZipFiles({files,playlist,getRecordAudioNo,getVocabIdentity,getStableAudioIdentity});
      assert(scan.matchedCount===29960 && !scan.orphanCount && !scan.unsupportedCount,'Legacy ZIP path');
    } else {
      const rows = new Map([['MASTER_0927',{word:'sample'}]]);
      const printed = 'MASTER_0890_sample_Ryan_word.mp3';
      assert(masterAlias(printed,printed,rows,'printed').row.word==='sample','Printed offset');
      const name = '1_Ryan_word.mp3';
      const record = {filename:name,part:'word',path:name};
      assert(candidate(record,matchIndex(playlist)).row===first,'NO fallback');
      assert(!candidate(record,matchIndex([first,{...first,vocabId:'OTHER'}])).row,'Ambiguous NO');
    }
    const worker = new Worker('/src/services/audio/tableImport.worker.js',{type:'module'});
    const total = source ? 29960 : 2;
    await new Promise((resolve,reject)=>{
      worker.onerror=e=>reject(Error(e.message));
      worker.onmessage=({data})=>{
        if(data.error) reject(Error(data.error));
        if(data.preview) {
          if(data.preview.matched!==total || data.preview.total!==total) return reject(Error('Unexpected match count'));
          worker.postMessage({action:'accept',approve:true});
        }
        if(data.done) resolve();
      };
      worker.postMessage({action:'analyze',files,playlist,scheme:'auto'});
    });
    worker.terminate();
    const deckId=crypto.randomUUID(),duplicate=crypto.randomUUID();
    const decks={Master:{deckId,content:csv,baselineContent:csv},Copy:{deckId:duplicate,content:'',baselineContent:''}};
    if (!source) {
      decks.Master.baselineContent = csv.replace('abandon','older');
      decks.Master.sources = {main:{baselineContent:decks.Master.baselineContent},sentence:null};
      decks.Master.meta = {maxAssignedNo:720};
    }
    localStorage.setItem('pronunciation_decks',JSON.stringify(decks));
    initializeDecks(localStorage,parseTableRecords);
    const key=first.vocabId;
    await writeDeckProgress(localStorage,deckId,()=>({queue:[key],masteryByVocabId:{[key]:'MASTERED'},
      activityByVocabId:{[key]:{studyCount:5,firstStudiedAt:100,lastStudiedAt:500}}}));
    const staged = await putAudioStagingBlob({mode:'table',mapKey:'NO_000001_word',part:'word',vocabId:key,blob:tone});
    assert(staged.binarySha256?.length===64,'Missing publication digest');
    await saveAudioBatchSession({id:'BATCH_fixture',mode:'table',status:'completed',audioIds:[staged.id]});
    const before=await readCatalog();
    const projected = libraryInventory(before,playlist);
    assert(Object.keys(projected).length===(source ? 14980 : 1),'Slot count');
    const moved = {...first,vocabId:'OTHER_0080',no:80};
    assert(libraryInventory(before,[moved])[getStableAudioIdentity(moved)+'_word']?.length,'Cross-deck reuse');
    assert(!libraryInventory(before,[{...moved,word:'other'}]).NO_000080_word,'Stale recording');
    if (!source) {
      const settings = {generatorEngine:'edge',edgeVoice:'Ryan',edgeRate:0,edgePitch:0};
      const original = recordingIntent(first,'word',settings);
      const prior = {id:'old',publication:'receipt',hasBlob:true,vocabId:key,part:'word',engine:'edge',voiceId:'Ryan',
        mapKey:getStableAudioIdentity(first)+'_word',metadata:{speech:original.speech,render:original.render}};
      const records = projectPriorReceipts([prior],decks,parseTableRecords);
      const generated = libraryInventory(emptyCatalog(),[moved],records).NO_000080_word[0];
      assert(!prior.metadata.content && generated.shared && generated.render===recordingIntent(moved,'word',settings).render &&
        generated.render!==recordingIntent(moved,'word',{...settings,edgeRate:15}).render,'Generated reuse');
      assert(sharedContent({...decks,Copy:{deckId:duplicate,content:csv}},parseTableRecords).has(original.content),'Release guard');
      const file = new File([tone],'1_unseen_word.mp3');
      const attached = attachToRows({NO_000001_word:[{file,sourceType:'folder',part:'word'}]},playlist);
      const connected = await exportPackage('Complete',undefined,{connected:true,attachments:{},external:()=>attached.NO_000001_word});
      const report = await previewPackage(connected);
      assert(report.recordings===3 && report.links===3 && (await readCatalog()).recordings.length===2,'Connected folder snapshot');
    }
    if (words) {
      const rows = parseTableRecords(words);
      const slots = libraryInventory(before,rows);
      assert(rows.length===1070 && Object.keys(slots).length===2140 && Object.keys(slots).every(key=>/_word(_idn)?$/.test(key)),
        'Word-only compatibility');
    }
    const packages = {};
    for (const kind of source ? ['Complete'] : ['Complete','Audio','Deck','Registry','Study']) packages[kind]=await exportPackage(kind);
    const restore = async file => restorePackage(await previewPackage(file));
    const fresh = async ()=>{
      localStorage.removeItem('pronunciation_decks');
      localStorage.removeItem('prolingo_deck_progress_v2');
      initializeDecks(localStorage,parseTableRecords);
      for (const store of ['state','binary']) await transaction(store,'readwrite',s=>{s.clear();});
      await new Promise((resolve,reject)=>{
        const req=indexedDB.deleteDatabase('prolingo_audio_staging_v1');
        req.onblocked=req.onerror=()=>reject(Error('Disposable staging in use'));
        req.onsuccess=resolve;
      });
    };
    async function verify() {
      const after=await readCatalog();
      assert(JSON.stringify(after.links)===JSON.stringify(before.links) &&
        JSON.stringify(after.recordings)===JSON.stringify(before.recordings),'Catalog mismatch');
      assert((await libraryBlob(after.recordings.at(-1))).size>0,'Missing recording');
      assert(localStorage.pronunciation_decks===JSON.stringify(decks),'Deck, draft or source mismatch');
      const state=readDeckProgress(localStorage).byDeckId;
      assert(!state[duplicate] && state[deckId].queue[0]===key && state[deckId].masteryByVocabId[key]==='MASTERED' &&
        state[deckId].activityByVocabId[key].studyCount===5,'Study mismatch');
      assert((await listAudioStagingMetadata()).length===1 && (await getAudioStagingBlob(staged.id)).size===tone.size &&
        (await listAudioBatchSessions()).length===1,'Retained data');
    }
    await fresh();
    if (!source) {
      const preview = await previewPackage(packages.Complete);
      const previous = localStorage.prolingo_deck_progress_v2;
      const marker = 'prolingo_table_transfer_pending';
      await transaction('state','readwrite',store=>{store.put({pronunciation_decks:null,prolingo_deck_progress_v2:previous},'pending');});
      localStorage.setItem(marker,'1');
      localStorage.setItem('pronunciation_decks',JSON.stringify(decks));
      await recoverTransfer();
      assert(!localStorage[marker] && !localStorage.pronunciation_decks && !(await readState('pending')),'Crash recovery');
      const set = Storage.prototype.setItem;
      let injected = false;
      try {
        Storage.prototype.setItem = function (name,value) {
          if (!injected && name==='prolingo_deck_progress_v2' && this.prolingo_table_transfer_pending) {
            injected=true;
            throw new DOMException('Full','QuotaExceededError');
          }
          return set.call(this,name,value);
        };
        await restorePackage(preview).then(()=>{ throw Error('Quota ignored'); },error=>assert(error.name==='QuotaExceededError','Wrong error'));
      } finally {Storage.prototype.setItem = set;}
      assert(injected && !localStorage.prolingo_table_transfer_pending && !localStorage.pronunciation_decks &&
        localStorage.prolingo_deck_progress_v2===previous && !(await readCatalog()).recordings.length,'Restore rollback');
    }
    await restore(packages.Complete);
    await verify();
    let decoded = 0;
    if (source) {
      const all = (await readCatalog()).recordings;
      const clips = new Map(all.map(r=>[r.part,r]));
      const decoder = new OfflineAudioContext(1,1,44100);
      for (const clip of clips.values()) {
        const blob = await libraryBlob(clip);
        assert((await decoder.decodeAudioData(await blob.arrayBuffer())).duration > 0,'Decode failed');
        decoded++;
      }
      assert(decoded===14,'Missing audio part');
    }
    if (!source) {
      const corrupt=new Uint8Array(await packages.Complete.arrayBuffer());
      corrupt[corrupt.length-1]^=1;
      await previewPackage(new Blob([corrupt])).then(()=>{ throw Error('Corrupt backup accepted'); },()=>{});
      const stale=await previewPackage(packages.Deck);
      localStorage.setItem('pronunciation_decks',JSON.stringify({...decks,Changed:{deckId:crypto.randomUUID(),content:''}}));
      await restorePackage(stale).then(()=>{throw Error('Stale preview accepted');},()=>{});
      const conflict = {...decks,Master:{...decks.Master,content:''}};
      localStorage.setItem('pronunciation_decks',JSON.stringify(conflict));
      await previewPackage(packages.Complete).then(()=>{throw Error('Divergent deck accepted');},()=>{});
      assert(localStorage.pronunciation_decks===JSON.stringify(conflict),'Conflict overwrote current deck');
      const permutations = keys=>keys.length ? keys.flatMap(k=>permutations(keys.filter(v=>v!==k)).map(p=>[k,...p])) : [[]];
      for (const order of permutations(['Deck','Audio','Registry','Study'])) {
        await fresh();
        for (const key of [...order,...order]) await restore(packages[key]);
        await verify();
      }
    }
    const bytes = packages.Complete.size;
    delete packages.Complete;
    const { checkConversion } = await import('/scripts/fixtures/table-transfer/check-conversion.js');
    const converted = await checkConversion({csv,files:files.filter(f=>f.size),before,assert,fresh,source:!!source});
    if (!source) {
      const { checkGeneration } = await import('/scripts/fixtures/table-transfer/check-generation.js');
      await checkGeneration(tone,assert);
    }
    return {pass:true,decoded,recordings:total,bytes,converted,permutations:source ? 0 : 24};
  },{origin,words:wordOnly ? readFileSync(wordOnly,'utf8') : '',source:csv ? readFileSync(csv,'utf8') : ''}));
} finally {
  await browser.close();
  await server.close();
}
