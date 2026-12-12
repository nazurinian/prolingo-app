import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkBookLibraryAndRepresentation({ evaluate, wait, call }) {
  const evidence = new URL('../../../docs/milestones/book/F6/f6-e-hf4-evidence/', import.meta.url);
  await mkdir(evidence, { recursive: true });
  const capture = async name => {
    if (process.argv.includes('--no-screenshots')) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name, evidence), Buffer.from(data, 'base64'));
  };
  const q = s => `document.querySelector(${JSON.stringify(s)})`;
  const click = async s => { await wait(`${q(s)} && !${q(s)}.disabled`, s); await evaluate(`${q(s)}.click(); true`); };
  const quick = '[data-book-qa-sidebar] [data-book-qa-quick-audio]';
  const player = "fixtureProps('[data-global-player]', 'readPlayer')()";
  const studio = '[data-book-qa-sidebar] [data-book-qa-open-studio=workspace]';
  const close = '[data-book-qa-studio-close]';
  const setup = await evaluate(`(async()=>{
    const b=fixtureBook(), doc=fixtureProps('[data-text-structured-player]','documentTree');
    const [card,other]=doc.blocks.filter(row=>row.blockType==='paragraph');
    const {getBookBodyGenerationRequests}=await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const {getBookRecordedProfileFromDescriptor}=await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const voices=['Sonia','Ryan','Libby','Maisie','Thomas','Alfie','Hollie','Abbi','Bella','Elliot','Ethan','Noah'];
    const make=(block,segment,voice,pitch=0)=>getBookBodyGenerationRequests(doc,block,'text',{segment,full:!segment,
      options:{generationRender:{engine:'edge',voiceId:'en-GB-'+voice+'Neural',rate:0,pitch}}})[0];
    const split=make(card,card.segments[0],'Sonia'), full=make(card,null,'Sonia'), custom=make(card,card.segments[1],'Sonia',5);
    const blob=new Blob(Array(20).fill(fixtureToneBytes),{type:'audio/mpeg'});
    const requirements=[...voices.map(voice=>make(card,card.segments[0],voice)),full,custom,
      make(other,other.segments[0],'Sonia'),make(other,other.segments[1],'Sonia',5)];
    await b.audio.submit(requirements.map(entry=>({...entry,blob})));
    const profile=entry=>getBookRecordedProfileFromDescriptor(entry.descriptor);
    const setLocal=(target,recording)=>b.ordinaryPlayback.dispatch(doc.uid,{type:'set-entry',system:'local',arrangement:'single',target:{scope:'all',channel:'text',representation:target},expected:null,value:profile(recording)});
    await setLocal('split',split); await setLocal('full',full);
    const save=async(name,source,recording)=>{
      const draft=b.presetDrafts.open(doc.uid);
      const assignment=source==='recorded'?{source,profile:profile(recording)}:{source,live:{identity:fixtureInventory[0]}};
      return b.presetDrafts.publish(b.presetDrafts.replace(draft,{...draft.recipe,name,narrator:{text:{split:assignment}}}),'first-save');
    };
    const a=await save('London local','recorded',split), live=await save('Live reader','live');
    const verify=b.presetAudio.verifyInventory;
    window.hf4b={b,doc,card,other,a,live,split,full,custom,checks:0};
    b.presetAudio.verifyInventory=request=>{hf4b.checks++;return verify(request);};
    return {local:a.packageId,live:live.packageId};
  })()`);
  const shortcut = mode => `${quick} [data-hf4-representation=${mode}]`;
  await wait(`${q(shortcut('split'))}?.getAttribute('aria-pressed')==='true'`, 'fresh split default');
  await wait(`${q(`${quick} [data-d1-quick-choose=local]`)} && !${q(`${quick} [data-d1-quick-choose=local]`)}.disabled`, 'local ready');
  for (const system of ['browser','local','preset']) assert.ok(await evaluate(`${q(`${quick} [data-hf4-system-summary=${system}]`)}.textContent`));
  await click(shortcut('full'));
  await wait(`fixtureProps('[data-text-structured-player]','playbackRepresentationMode')==='full'`, 'Reader preference updated');
  await click(studio);
  await click('[data-b7-player-subview=behaviour]');
  assert.equal(await evaluate(`${q('[data-b7-player-area] [data-hf4-representation=full]')}.getAttribute('aria-pressed')`), 'true');
  await click('[data-b7-player-area] [data-hf4-representation=split]');
  await click(close);
  assert.equal(await evaluate(`${q(shortcut('split'))}.getAttribute('aria-pressed')`), 'true');
  await click(shortcut('full'));
  await click(`${quick} [data-d1-quick-choose=local]`);
  await wait(`${q(quick)}.dataset.d1QuickSystem==='local'`, 'local selected');
  const play = card => evaluate(`document.querySelector('[data-text-player-card="'+hf4b.${card}.id+'"] [data-text-card-play-compact]').click(); true`);
  const stop = () => click('[data-global-player] button[aria-label="Stop playback"]');
  await play('card');
  const fullResult = await wait(`(() => { const p=${player}; return p.nowPlaying.source ? { source:p.nowPlaying.source, actual:p.nowPlaying.actualRepresentation, requested:p.nowPlaying.requestedRepresentation, voice:p.nowPlaying.voice } : p.bookOutcome; })()`, 'full recording outcome');
  assert.equal(fullResult.source, 'full-artifact', JSON.stringify(fullResult));
  assert.match(fullResult.actual, /^full/u);
  assert.equal(await evaluate(`${player}.nowPlaying.voice`), 'en-GB-SoniaNeural');
  await stop();
  await play('other');
  await wait(`${player}.nowPlaying.representationFallback===true && ${q('[data-player-book-status]')}.textContent.includes('Full → Split')`, 'actual split fallback shown');
  assert.equal(await evaluate(`${player}.nowPlaying.source`), 'generated');
  await click(shortcut('split'));
  assert.equal(await evaluate(`${player}.nowPlaying.requestedRepresentation`), 'full', 'captured playback retains representation');
  await wait(`${player}.transport.phase==='idle'`, 'partial local fallback terminates');
  assert.equal(await evaluate('fixtureSpeech.length'), 0, 'Local fallback remains prohibited');

  await click(studio);
  await click('[data-b7-area-tab=download]');
  await wait(`document.querySelectorAll('[data-hf4-voice-group]').length===10`, 'ten voices on first page');
  const named = async (scope, label) => {
    const query=`[...${q(scope)}.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)})`;
    await wait(`${q(scope)} && ${query} && !${query}.disabled`,label); await evaluate(`${query}.click(); true`);
  };
  await named('[data-hf4-library-pages]', 'Next');
  await wait(`document.querySelectorAll('[data-hf4-voice-group]').length===2`, 'remaining two voices on next page');
  const set = async (selector,value) => evaluate(`setControlValue(${q(selector)}, ${JSON.stringify(value)}); true`);
  const finder='[data-hf3-library-filter=search]';
  await set(finder,'Sonia');
  await wait(`document.querySelectorAll('[data-hf4-voice-group]').length===1 && ${q('[data-hf4-library-pages]')}.textContent.includes('Page 1 of 1')`, 'filter resets page and scopes group');
  assert.match(await evaluate(`${q('[data-hf4-voice-group]')}.textContent`), /Default: Split.*Full|Default: Full.*Split/u);
  await click('[data-hf4-voice-group] > button');
  assert.equal(await evaluate(`document.querySelectorAll('[data-hf3-library-profile]').length`), 3);
  await call('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:'light'}]});
  await wait('document.documentElement.classList.contains("light")','light theme');
  await capture('library-desktop-light.png');
  await set('[data-hf3-library-filter=format]','full');
  await wait(`document.querySelectorAll('[data-hf3-library-profile]').length===1`, 'only matching full representation');
  assert.match(await evaluate(`${q('[data-hf3-library-profile]')}.textContent`), /1\/2 · 50%/u);
  await call('Emulation.setDeviceMetricsOverride', {width:360,height:844,deviceScaleFactor:1,mobile:true});
  await call('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:'dark'}]});
  await wait('innerWidth===360 && document.documentElement.classList.contains("dark")','360 dark');
  await capture('library-mobile360-dark.png');
  await click('[data-b7-open-download-btn]'); await click('[data-b7-method-tab=preset]');
  await click(`[data-c4-preset-checkbox="${setup.local}"]`);
  await click('[data-hf4-preset-apply-selection]');
  await click('[data-b7-preset-preview-btn]');
  await wait(`Boolean(${q('[data-b7-confirm-download-btn]')})`, 'immutable review');
  await click('[data-hf4-preset-edit-selection]');
  await set('[aria-label="Filter and sort presets"] input','Live');
  await wait(`${q('[data-hf4-preset-count]')}.textContent.includes('1 matching · 1 selected · 1 hidden')`, 'hidden checked preset');
  assert.equal(await evaluate(`Boolean(${q('[data-b7-confirm-download-btn]')})`), false);
  await named('[aria-label="Filter and sort presets"]','Reset Filters');
  assert.equal(await evaluate(`${q(`[data-c4-preset-checkbox="${setup.local}"]`)}.checked && ${q(`[data-c4-preset-checkbox="${setup.live}"]`)}.disabled`),true);
  if (process.argv.includes('--representation-carry')) {
    await click(close);
    await call('Emulation.setDeviceMetricsOverride', {width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await click(shortcut('full'));
    await evaluate(`(async()=>{
      const {b,doc}=hf4b;
      await b.ordinaryPlayback.dispatch(doc.uid,{type:'set-unassigned',system:'local',arrangement:'single',expected:false,value:true});
      await b.ordinaryPlayback.dispatch(doc.uid,{type:'set-entry',system:'browser',arrangement:'single',target:{scope:'all',channel:'meaning'},expected:null,value:{voice:fixtureInventory[1]}});
      return true;
    })()`);
    const card = `[data-text-player-card="${await evaluate('hf4b.card.id')}"]`;
    const meaning = `${card} [data-text-paragraph-play-channel=meaning], ${card} [data-shared-card-play-channel=meaning]`;
    const playMeaning = async () => {
      await evaluate('fixtureSpeechDuration=4000; true');
      if (!(await evaluate(`Boolean(${q(meaning)})`))) await click(`${card} button[aria-label="Expand card"]`);
      await click(meaning);
    };
    await playMeaning();
    await wait(`${player}.nowPlaying.channel==='meaning' && ${player}.nowPlaying.voice?.includes('Gadis')`, 'permitted Local Browser fallback');
    assert.equal(await evaluate(`${q(quick)}.dataset.d1QuickSystem`), 'local');
    await stop();
    await click(`${quick} [data-d1-quick-choose=browser]`);
    await wait(`${q(quick)}.dataset.d1QuickSystem==='browser'`, 'Browser activated');
    await playMeaning();
    await wait(`${player}.nowPlaying.actualRepresentation==='full' && ${player}.nowPlaying.source==='tts'`, 'Browser Full paragraph speech');
    await stop();
    await evaluate(`(async()=>{
      const {b,doc}=hf4b;
      const activate=async recipe=>b.presetPlayback.activate(await b.presetPlayback.previewActivation({scope:{workspaceId:doc.id,workspaceUid:doc.uid},
        packageContext:{workspaceUid:doc.uid,packageId:recipe.packageId,revision:recipe.revision},channels:['text'],representations:['split']}));
      hf4b.activate=activate; await activate(hf4b.live); return true;
    })()`);
    await wait(`${q(quick)}.dataset.d1QuickSystem==='preset'`, 'live preset selected');
    await play('card');
    await wait(`${player}.nowPlaying.source==='tts' && ${player}.nowPlaying.voice?.includes('Sonia') && ${player}.nowPlaying.representationFallback`, 'live preset Split voice from Full request');
    await stop();
    await evaluate(`(async()=>{await hf4b.activate(hf4b.a);return true;})()`);
    await play('other');
    await wait(`${player}.nowPlaying.source==='generated' && ${player}.nowPlaying.representationFallback`, 'recorded preset exact Split fallback');
    await stop();
    await evaluate(`(async()=>{
      const {b,doc,split,activate}=hf4b;
      const {getBookRecordedProfileFromDescriptor}=await import('/src/domain/text/bookQaRecordedProfileDomain.js');
      const {getTextStructuredSegmentSpeakerId}=await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
      const scene=doc.blocks.find(row=>row.blockType==='conversation' && new Set(row.segments.map(getTextStructuredSegmentSpeakerId).filter(Boolean)).size>1);
      const speakers=[...new Set(scene.segments.map(getTextStructuredSegmentSpeakerId).filter(Boolean))];
      const secondVoice={voiceURI:'fixture:james',name:'Fixture James',lang:'en-GB'};
      fixtureSetInventory([...fixtureInventory,secondVoice]);
      const draft=b.presetDrafts.open(doc.uid);
      const mixed=await b.presetDrafts.publish(b.presetDrafts.replace(draft,{...draft.recipe,name:'Mixed scene',
        narrator:{text:{split:{source:'recorded',profile:getBookRecordedProfileFromDescriptor(split.descriptor)}}},
        speakers:speakers.map((speakerId,index)=>({speakerId,channels:{text:{split:{source:'live',live:{identity:index===0?fixtureInventory[0]:secondVoice}}}}}))}),'first-save');
      hf4b.scene=scene;
      await activate(mixed);
      return true;
    })()`);
    await play('scene');
    await wait(`${player}.nowPlaying.representationFallback && ${player}.nowPlaying.voice?.includes('Sonia')`, 'mixed preset Full Conversation retains first speaker');
    const firstSpeaker = await evaluate(`${player}.nowPlaying.speaker?.name`);
    for (let index=0;index<6 && !(await evaluate(`${player}.nowPlaying.voice === 'Fixture James'`));index++) {
      const old = await evaluate('fixtureSpeech.length');
      await evaluate('fixtureEndStep(); true');
      await wait(`fixtureSpeech.length>${old}`,'next ordered speaker step');
    }
    assert.equal(await evaluate(`${player}.nowPlaying.voice`), 'Fixture James');
    assert.notEqual(await evaluate(`${player}.nowPlaying.speaker?.name`), firstSpeaker);
    await stop();
    await evaluate(`(async()=>{
      const {b,doc,card}=hf4b;
      const {getBookBodyGenerationRequests}=await import('/src/domain/text/bookQaBodyAudioDomain.js');
      const unit=card.units.find(row=>row.segments.length>1);
      const entries=unit.segments.slice(1).map(segment=>getBookBodyGenerationRequests(doc,card,'text',{segment,
        options:{generationRender:{engine:'edge',voiceId:'en-GB-SoniaNeural',rate:0,pitch:0}}})[0]);
      await b.audio.submit(entries.map(entry=>({...entry,blob:new Blob(Array(15).fill(fixtureToneBytes),{type:'audio/mpeg'})})));
      hf4b.unit=unit; return true;
    })()`);
    await click(`${quick} [data-d1-quick-choose=local]`);
    await wait(`${q(quick)}.dataset.d1QuickSystem==='local'`, 'Local selected for Full Unit');
    await evaluate(`fixtureProps('[data-text-structured-player]','onPlayUnit')({blockId:hf4b.card.id,unitId:hf4b.unit.id}); true`);
    await wait(`${player}.nowPlaying.source==='unit-composition' && ${player}.nowPlaying.actualRepresentation==='full-unit'`, 'verified Full Unit composition');
    await stop();
    const fromHere = await evaluate(`(async()=>{
      const {resolveBookPlaybackIntent}=await import('/src/domain/text/bookPlaybackDomain.js');
      const {doc,unit}=hf4b;
      return {start:unit.segments[1].id,steps:resolveBookPlaybackIntent({documentTree:doc,preferences:{playbackRepresentationMode:'full'},interaction:{},
        command:{scope:'from-here',boundary:'unit',startSegmentId:unit.segments[1].id}}).entries.map(step=>[step.kind,step.item?.id])};
    })()`);
    assert.equal(fromHere.steps[0][1],fromHere.start);
    assert.ok(fromHere.steps.every(([kind,id])=>kind==='split' && id !== null));
    console.log('PASS representation carry authorized Local fallback, Browser Full speech, Live/Recorded/Mixed Preset, Full Unit and partial From Here scope');
  }
  assert.equal(await evaluate('fixtureSynthesisCalls'),0);
  console.log('PASS HF4-B summaries, representation sync and actual Local fallback, 12 voice-group pagination, exact profiles, preset filters preserve approved targets');
}
