import assert from 'node:assert/strict';

export async function checkBookVoiceCompatibility({ evaluate, wait }) {
  const fixture = await evaluate(`(async () => {
    const b = fixtureBook(), doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { bookBrowserVoiceKey, getCompatibleBookBrowserVoices, isBookPresetLiveIntent } = await import('/src/domain/text/bookQaAudioPackageDomain.js');
    const voices = [
      ['gadis','Microsoft Gadis Online (Natural) - Indonesian (Indonesia)','id-ID'],
      ['andika','Microsoft Andika - Indonesian (Indonesia)','id-ID'],
      ['ardi','Microsoft Ardi Online (Natural) - Indonesian (Indonesia)','id-ID'],
      ['google','Google Bahasa Indonesia','in-ID'], ['damayanti','Damayanti','id_ID'],
      ['dimas','Microsoft Dimas - Javanese (Indonesia)','jv-ID'], ['jajang','Microsoft Jajang - Sundanese (Indonesia)','su-ID'],
      ['mislabel','Indonesian name only','en-US'], ['bad','Bad locale','id--ID'], ['sonia','Microsoft Sonia Online (Natural) - English (United Kingdom)','en-GB'],
      ['google','Another Indonesian voice sharing the URI','id-ID'], ['dup','Ambiguous Indonesian','id-ID'], ['dup','Ambiguous Indonesian','id-ID']
    ].map(([key,name,lang]) => ({ voiceURI:'fixture:'+key,name,lang }));
    fixtureSetInventory(voices);
    const matrix = [];
    for (const [index, voice] of voices.entries()) for (const arrangement of ['single','combination']) {
      const target = arrangement === 'single' ? { scope:'all',channel:'meaning' } : { scope:'narrator', channel:'meaning',representation:'split' };
      const bank = b.ordinaryPlayback.get(doc.uid).value.ordinary?.browser[arrangement];
      const expected = bank?.entries.find(row => row.channel === 'meaning')?.value ?? null;
      const result = await b.ordinaryPlayback.dispatch(doc.uid,{ type:'set-entry',system:'browser',arrangement,target,expected,value:{voice} }).then(() => 'saved', error => error.message);
      matrix.push({index, voice, arrangement, target, result});
    }
    const defaults = getCompatibleBookBrowserVoices(voices,'id-ID').map(v=>v.name);
    const regional = ['jv-ID','su-ID'].map(language => getCompatibleBookBrowserVoices(voices,language).map(v=>v.lang));
    const script = [isBookPresetLiveIntent({identity:{...voices[0],lang:'id-Latn-ID'}},'id-Cyrl'),isBookPresetLiveIntent({identity:voices[3]},'id-ID')];
    const set = (arrangement, target, voice, expected=null) => b.ordinaryPlayback.dispatch(doc.uid, { type:'set-entry',system:'browser',arrangement,target,value:{voice},expected });
    await set('single',{scope:'all',channel:'text'},voices[9]);
    const meaning = { scope:'all',channel:'meaning' };
    const previous = b.ordinaryPlayback.get(doc.uid).value.ordinary.browser.single.entries.find(row=>row.channel==='meaning').value;
    const [winner, loser] = await Promise.allSettled([set('single',meaning,voices[3],previous),set('single',meaning,voices[1],previous)]);
    window.hf4a={b,doc,voices,bookBrowserVoiceKey};
    return {matrix,defaults,regional,script,cas:[winner.status,loser.reason?.code]};
  })()`);
  for (const row of fixture.matrix) assert.equal(row.result === 'saved', [0,1,2,3,4,5,6,10,11,12].includes(row.index), JSON.stringify(row));
  assert.equal(fixture.defaults.length, 8);
  assert.deepEqual(fixture.regional, [['jv-ID'], ['su-ID']]);
  assert.deepEqual(fixture.script, [false, true]);
  assert.deepEqual(fixture.cas, ['fulfilled', 'STALE_BOOK_ORDINARY_AUDIO']);
  const click = async selector => { await wait(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, selector); await evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); true`); };
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio=workspace]');
  await click('[data-b7-area-tab=tts]');
  const picker = `document.querySelector('[aria-label="ID live voice"]')`;
  await wait(`${picker}?.value === hf4a.bookBrowserVoiceKey(hf4a.voices[3])`, 'persisted exact alias in dropdown');
  assert.equal(await evaluate(`[...${picker}.options].filter(row => !row.disabled && row.value).length`), 8);
  await evaluate(`setControlValue(${picker},hf4a.bookBrowserVoiceKey(hf4a.voices[10])); true`);
  await wait(`hf4a.b.ordinaryPlayback.get(hf4a.doc.uid).value.ordinary.browser.single.entries.some(row => row.channel==='meaning' && row.value.voice.name===hf4a.voices[10].name)`, 'selecting same URI uses the exact candidate');
  await click('[data-book-qa-studio-close]');
  await evaluate(`fixtureSpeech.length=0; fixtureSpeechDuration=1800; fixtureProps('[data-text-structured-player]','onPlaySegmentChannel')(hf4a.doc.blocks[0].segments[0].id,'meaning'); true`);
  await wait(`fixtureProps('[data-global-player]','readPlayer')().nowPlaying?.voice === hf4a.voices[10].name`, 'actual selected voice');
  await evaluate('fixtureEndStep(); true');
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio=workspace]');
  await click('[data-b7-area-tab=tts]');
  await wait(`${picker}?.value === hf4a.bookBrowserVoiceKey(hf4a.voices[10])`, 'exact choice survives reopen');
  await click('[data-hf3-copy-live-preset]');
  await click('[data-b7-preset-save-btn]');
  await wait('hf4a.b.packages.list(hf4a.doc.uid).length === 1', 'live copy persisted');
  const activation = await evaluate(`(async()=>{
    const {b,doc,voices}=hf4a; const [recipe]=b.packages.list(doc.uid);
    const preview=await b.presetPlayback.previewActivation({scope:{workspaceId:doc.id,workspaceUid:doc.uid},packageContext:{workspaceUid:doc.uid,packageId:recipe.packageId,revision:recipe.revision},channels:['meaning'],representations:['split']});
    if (preview.playable) await b.presetPlayback.activate(preview);
    return [preview.playable,recipe.narrator.text.split.live.identity.name,recipe.narrator.meaning.split.live.identity.name,fixtureSynthesisCalls];
  })()`);
  assert.deepEqual(activation, [true, fixture.matrix[18].voice.name, fixture.matrix[20].voice.name, 0]);
  console.log('PASS HF4-A voice matrix', JSON.stringify(fixture));
}
