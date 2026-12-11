import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const evidence = new URL('../../../docs/milestones/book/F6/f6-e-hf4-d-evidence/', import.meta.url);

export async function checkRegionalBookVoices({ evaluate, wait, call, reactHelper }) {
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async selector => {
    await wait(`${q(selector)} && !${q(selector)}.disabled`, selector);
    await evaluate(`${q(selector)}.click(); true`);
  };
  const set = (selector, value) => evaluate(`setControlValue(${q(selector)}, ${JSON.stringify(value)}); true`);
  const quick = '[data-book-qa-sidebar] [data-book-qa-quick-audio]';
  const player = "fixtureProps('[data-global-player]', 'readPlayer')()";
  const reader = "fixtureProps('[data-text-structured-player]', 'onPlaySegmentChannel')";
  const studio = `${quick} [data-book-qa-open-studio=workspace]`;
  const openTts = async () => { await click(studio); await click('[data-b7-area-tab=tts]'); };
  const close = () => click('[data-book-qa-studio-close]');
  const idPicker = 'select[aria-label="ID live voice"]';
  const enPicker = 'select[aria-label="EN live voice"]';
  const fixtures = Object.fromEntries([
    ['Sonia','en-GB','English (United Kingdom)'], ['Gadis','id-ID','Indonesian (Indonesia)'],
    ['Andika','id-ID','Indonesian (Indonesia)'], ['Ardi','id-ID','Indonesian (Indonesia)'],
    ['Dimas','jv-ID','Javanese (Indonesia)'], ['Siti','jv-ID','Javanese (Indonesia)'],
    ['Jajang','su-ID','Sundanese (Indonesia)'], ['Tuti','su-ID','Sundanese (Indonesia)'],
    ['Yasmin','ms-MY','Malay (Malaysia)'], ['Ambiguous','jv-ID','Javanese (Indonesia)']
  ].map(([name, lang, language]) => [name, { voiceURI: `fixture:${name.toLowerCase()}`,
    name: `Microsoft ${name} Online (Natural) - ${language}`, lang }]));
  const catalogue = [...Object.values(fixtures), { ...fixtures.Ambiguous }];
  const regional = ['Dimas','Siti','Jajang','Tuti'];
  const key = ({ voiceURI, name, lang }) => JSON.stringify([voiceURI, name, lang.toLowerCase()]);
  const witness = [];
  const hydrate = () => evaluate(`(async()=>{
    const voices=${JSON.stringify(fixtures)};
    fixtureSetInventory(${JSON.stringify(catalogue)});
    fixtureSpeechDuration=5000;
    const b=fixtureBook(), doc=fixtureProps('[data-text-structured-player]','documentTree');
    const {getTextStructuredSegmentSpeakerId}=await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const {resolveDefaultBookBrowserVoice}=await import('/src/domain/text/bookQaOrdinaryPlaybackDomain.js');
    const {resolveBrowserTtsVoiceState}=await import('/src/domain/audio/browserTtsVoiceDecisionDomain.js');
    const hasId = s=>s.meaning?.trim();
    const [card,other]=doc.blocks.filter(block=>block.blockType==='paragraph'&&block.segments.filter(hasId).length>=2);
    const [first,second]=card.segments.filter(hasId);
    const scene=doc.blocks.find(block=>block.blockType==='conversation'&&block.segments.some(s=>hasId(s)&&getTextStructuredSegmentSpeakerId(s)));
    const speaker=scene.segments.find(s=>hasId(s)&&getTextStructuredSegmentSpeakerId(s));
    const unit=card.units.find(row=>row.id===second.unitId);
    const identityTarget={scope:'sentence',channel:'meaning',representation:'split',cardId:card.id,cardUid:card.uid,
      unitId:unit.id,unitUid:unit.uid,segmentId:second.id,segmentUid:second.uid};
    const setEntry=(arrangement,target,voice,expected=null)=>b.ordinaryPlayback.dispatch(doc.uid,{type:'set-entry',system:'browser',arrangement,target,expected,value:{voice}});
    const context=recipe=>({workspaceUid:doc.uid,packageId:recipe.packageId,revision:recipe.revision});
    const scope={workspaceId:doc.id,workspaceUid:doc.uid};
    const request=(recipe,channels=['text','meaning'])=>({scope,packageContext:context(recipe),channels,
      representations:['main-title','paragraph-heading','scene-heading','split']});
    window.hf4d={b,doc,voices,card,other,first,second,scene,speaker,identityTarget,setEntry,context,request,
      otherFirst:other.segments.find(hasId),ordinary:()=>b.ordinaryPlayback.get(doc.uid).value.ordinary,
      speakerId:getTextStructuredSegmentSpeakerId(speaker),saved:()=>b.packages.list(doc.uid)};
    return { discovered:resolveBrowserTtsVoiceState(speechSynthesis.getVoices()).idVoices.map(v=>v.voiceURI),
      defaultId:resolveDefaultBookBrowserVoice(doc,'meaning',fixtureInventory)?.voiceURI,
      noImplicitRegional:resolveDefaultBookBrowserVoice(doc,'meaning',[voices.Tuti]) === null };
  })()`);
  const play = async (path, name, segment = 'first', channel = 'meaning') => {
    const start = segment === 'title' || segment === 'section' || segment === 'sceneHeading'
      ? `fixtureProps('[data-text-structured-player]','onPlayBookHeading')(${segment === 'title' ? 'null' : segment === 'section' ? 'hf4d.card.id' : 'hf4d.scene.id'},'meaning-only')`
      : `${reader}(hf4d.${segment}.id,${JSON.stringify(channel)})`;
    await evaluate(`fixtureSpeech.length=0; ${start}; true`);
    await wait(`${player}.nowPlaying.voice === ${JSON.stringify(fixtures[name].name)} && fixtureSpeech.length===1`, `${path} ${name} actual speech`);
    const actual = await wait(`(() => {const p=${player}.nowPlaying;
      const status=['[data-reader-book-status]','[data-player-book-status]'].map(selector=>document.querySelector(selector)?.title);
      return status.every(label=>label?.includes(p.voice))
        ? {speech:fixtureSpeech[0],status,source:p.source,channel:p.channel,voiceLocale:p.voiceLocale} : null; })()`, `${path} ${name} Reader and Global Player`);
    assert.deepEqual(actual.speech.identity, fixtures[name]);
    assert.equal(actual.speech.catalogueObject, true);
    assert.equal(actual.voiceLocale, fixtures[name].lang);
    assert.equal(actual.source, 'tts');
    assert.equal(actual.channel, channel);
    const { identity, catalogueObject } = actual.speech;
    witness.push({ path, name, segment, identity, catalogueObject, reader: actual.status[0], globalPlayer: actual.status[1] });
    await evaluate('fixtureEndStep(); true');
    await wait(`${player}.transport.phase==='idle'`, 'transport settled');
  };

  const observed = await hydrate();
  assert.equal(observed.defaultId, 'fixture:gadis');
  assert.equal(observed.noImplicitRegional, true);
  for (const name of regional) assert.ok(observed.discovered.includes(fixtures[name].voiceURI));
  await openTts();
  const available = selector => evaluate(`[...${q(selector)}.options].filter(option=>option.value&&!option.disabled).map(option=>option.value)`);
  assert.deepEqual((await available(idPicker)).sort(), ['Gadis','Andika','Ardi',...regional].map(name=>key(fixtures[name])).sort());
  assert.deepEqual(await available(enPicker), [key(fixtures.Sonia)]);
  for (const name of ['Sonia','Gadis','Andika','Ardi',...regional]) {
    if (!(await evaluate(`Boolean(${q(idPicker)})`))) await openTts();
    const channel = name === 'Sonia' ? 'text' : 'meaning';
    await set(channel === 'text' ? enPicker : idPicker, key(fixtures[name]));
    await wait(`hf4d.ordinary()?.browser.single.entries.some(row=>row.channel==='${channel}'&&row.value.voice.name===${JSON.stringify(fixtures[name].name)})`, `ordinary write ${name}`);
    assert.deepEqual(await evaluate(`hf4d.ordinary().browser.single.entries.find(row=>row.channel==='${channel}').value.voice`), fixtures[name]);
    await close();
    await wait(`${q(`${quick} [data-hf4-system-summary=browser]`)}.textContent.includes(${JSON.stringify(name)})`, `Browser readiness ${name}`);
    await play('Browser Single', name, 'first', channel);
  }

  const assignments = [['Dimas','first'],['Siti','otherFirst'],['Jajang','second'],['Tuti','speaker']];
  const seeded = await evaluate(`(async()=>{
    const h=hf4d, channel='meaning';
    const {b,doc,voices,other,identityTarget,setEntry,speakerId}=h;
    await b.ordinaryPlayback.dispatch(doc.uid,{type:'select-arrangement',system:'browser',arrangement:'combination',expected:'single'});
    const rows=[
      ['Dimas',{scope:'narrator',channel,representation:'split'}], ['Tuti',{scope:'heading',channel,representation:'heading'}],
      ['Siti',{scope:'card',channel,representation:'split',cardId:other.id,cardUid:other.uid}], ['Jajang',identityTarget],
      ['Tuti',{scope:'speaker',channel,representation:'split',speakerId}]
    ];
    for (const [name,target] of rows) await setEntry('combination',target,voices[name]);
    const rejects=await Promise.all([
      setEntry('combination',{scope:'all',channel},voices.Yasmin), setEntry('combination',{scope:'all',channel},voices.Sonia),
      setEntry('combination',{scope:'all',channel:'text'},voices.Dimas)
    ].map(task=>task.then(()=>null,error=>error.message)));
    return {rejects, ordinary:h.ordinary().browser.combination.entries};
  })()`);
  assert.deepEqual(seeded.rejects, Array(3).fill('Invalid ordinary Book audio command or target'));
  for (const [name, segment] of [...assignments,['Tuti','title'],['Tuti','section'],['Tuti','sceneHeading']]) {
    await play('Browser Combination', name, segment);
  }

  await openTts();
  await click('[data-hf3-copy-live-preset]');
  const presetEditor = '[data-b7-shared-preset-editor]';
  const presetPicker = `${presetEditor} select[aria-label="Preset Narrator Split ID live voice"]`;
  await wait(`Boolean(${q(presetPicker)})`, 'copied narrator opens in the shared preset editor');
  const presetOptions = await available(presetPicker);
  for (const name of regional) assert.ok(presetOptions.includes(key(fixtures[name])));
  assert.ok(!presetOptions.includes(key(fixtures.Yasmin)) && !presetOptions.includes(key(fixtures.Ambiguous)));
  for (const name of [...regional,'Dimas']) {
    await set(presetPicker, key(fixtures[name]));
    await wait(`hf4d.b.presetDrafts.get(hf4d.doc.uid).recipe.narrator.meaning.split.live.identity.name===${JSON.stringify(fixtures[name].name)}`, `Live Preset picker applies ${name}`);
  }
  await click('[data-b7-preset-save-btn]');
  await wait(`!${q(presetEditor)} && hf4d.saved().length===1`, 'copy saved');
  await close();
  const before = await evaluate(`(async()=>{
    const h=hf4d, { b,doc,card,first,voices }=h;
    const live=h.saved()[0];
    const {getBookBodyGenerationRequests}=await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const {getBookRecordedProfileFromDescriptor}=await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const [clip]=getBookBodyGenerationRequests(doc,card,'text',{segment:first,
      options:{generationRender:{engine:'edge',voiceId:'en-GB-SoniaNeural',rate:0,pitch:0}}});
    await b.audio.submit([{...clip,blob:new Blob([fixtureToneBytes],{type:'audio/mpeg'})}]);
    const draft=b.presetDrafts.open(doc.uid);
    const next={...draft.recipe,arrangement:live.arrangement,name:'Regional mixed',mainTitle:live.mainTitle,heading:live.heading,
      narrator:{...live.narrator,text:{split:{source:'recorded',profile:getBookRecordedProfileFromDescriptor(clip.descriptor)}}},
      exceptions:live.exceptions,speakers:live.speakers};
    await b.presetDrafts.publish(b.presetDrafts.replace(draft,next),'first-save');
    const {isBookPresetLiveIntent}=await import('/src/domain/text/bookQaAudioPackageDomain.js');
    const negatives=[isBookPresetLiveIntent({identity:voices.Yasmin},'id'),isBookPresetLiveIntent({identity:voices.Tuti},'en'),
      isBookPresetLiveIntent({identity:{...voices.Dimas,lang:'jv-SR'}},'id')];
    const baseLocales=['id','jv','su'].map(lang=>isBookPresetLiveIntent({identity:{...voices.Dimas,lang}},'id-ID'));
    return { ordinary:h.ordinary(),recipes:h.saved(),clip,negatives,baseLocales };
  })()`);
  assert.deepEqual(before.negatives, [false,false,false]);
  assert.deepEqual(before.baseLocales, [true,true,true]);
  assert.equal(before.recipes.length, 2);
  const copied = before.recipes.find(recipe=>recipe.name!=='Regional mixed');
  assert.deepEqual(copied.narrator.meaning.split.live.identity, fixtures.Dimas);
  assert.deepEqual(copied.mainTitle.meaning.heading.live.identity, fixtures.Tuti);
  assert.deepEqual(copied.heading.meaning.heading.live.identity, fixtures.Tuti);
  assert.deepEqual(copied.speakers[0].channels.meaning.split.live.identity, fixtures.Tuti);
  assert.deepEqual(copied.exceptions.map(row=>row.assignment.live.identity.name).sort(), [fixtures.Jajang.name,fixtures.Siti.name].sort());

  await call('Page.reload');
  const gate = 'input[aria-label="Opt in to isolated Book QA storage"]';
  await click(gate);
  const connect = "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Load / Connect existing v2 library'&&!b.disabled)";
  await wait(`Boolean(${connect})`, 'isolated reconnect'); await evaluate(`${connect}.click(); true`);
  await wait(`Boolean(window.fixtureBook?.()?.packages && ${q('[data-text-structured-player]')})`, 'reconnected book');
  await evaluate(reactHelper); await hydrate();
  assert.deepEqual(await evaluate('hf4d.ordinary()'), before.ordinary);
  assert.deepEqual(await evaluate('hf4d.saved()'), before.recipes);
  await click(studio);
  await click('[data-b7-area-tab=player]');
  const expandPreset = '[data-b7-expand-system=preset]';
  await wait(`Boolean(${q(expandPreset)})`, 'saved presets area');
  if (!(await evaluate(`${q(expandPreset)}.getAttribute('aria-expanded')==='true'`))) await click(expandPreset);
  for (const recipe of before.recipes) {
    const edit = `[...${q(`[data-hf2-preset-card="${recipe.packageId}"]`)}.querySelectorAll('button')].find(button=>button.textContent.trim()==='Edit')`;
    await wait(`Boolean(${edit})`, `saved preset editor ${recipe.name}`);
    await evaluate(`${edit}.click(); true`);
    await wait(`${q(presetPicker)}?.value===${JSON.stringify(key(fixtures.Dimas))}`, `reopened exact narrator ${recipe.name}`);
    const dismiss = `[...${q(presetEditor)}.querySelectorAll('button')].find(button=>button.textContent.trim()==='Discard')`;
    await evaluate(`${dismiss}.click(); true`);
    await wait(`!${q(presetEditor)}`, 'clean preset editor closed');
  }
  await close();
  const rendered = await evaluate(`(async()=>{
    const result=await hf4d.b.audio.readRuntime(${JSON.stringify(before.clip)},{withUrl:false}); return result.status;
  })()`);
  assert.equal(rendered, 'ready');
  const activate = async name => evaluate(`(async()=>{
    const h=hf4d, recipe=h.saved().find(row=>row.name===${JSON.stringify(name)});
    const api=h.b.presetPlayback, preview=await api.previewActivation(h.request(recipe));
    await api.activate(preview); h.active=recipe;
    return { playable:preview.playable, identities:preview.rows.flatMap(row=>row.paths.map(path=>path.effective?.identity)).filter(Boolean) };
  })()`);
  for (const name of [copied.name,'Regional mixed']) {
    const readiness = await activate(name);
    assert.equal(readiness.playable, true);
    for (const voice of regional) assert.ok(readiness.identities.some(row=>key(row)===key(fixtures[voice])), `${name} readiness ${voice}`);
    for (const [voice, segment] of assignments) await play(name === copied.name ? 'Live Preset copy' : 'Mixed Preset', voice, segment);
  }
  const override = async (name, mode = 'full') => evaluate(`(async()=>{
    const h=hf4d, api=h.b.presetPlayback, packageContext=h.context(h.active);
    const mode=${JSON.stringify(mode)};
    const preview=await api.previewExplicitOverride({packageContext,mode,choices:{[mode==='part'?'narrator':'all']:{meaning:{identity:h.voices[${JSON.stringify(name)}]}}},base:api.readExplicitOverride(packageContext).base});
    await api.applyExplicitOverride(preview); return true;
  })()`);
  await assert.rejects(override('Ambiguous'), /unavailable/iu);
  await assert.rejects(override('Yasmin'), /compatible/iu);
  await override('Dimas','part'); await play('Temporary Override Part','Dimas');
  for (const name of regional) { await override(name); await play('Temporary Override Full', name); }

  await evaluate(`(async()=>{
    const h=hf4d, dispatch=command=>h.b.ordinaryPlayback.dispatch(h.doc.uid,command);
    const {getBookRecordedProfileFromDescriptor}=await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    await dispatch({type:'set-entry',system:'local',arrangement:'combination',target:{scope:'narrator',channel:'text',representation:'split'},
      expected:null,value:getBookRecordedProfileFromDescriptor(${JSON.stringify(before.clip.descriptor)})});
    await dispatch({type:'select-arrangement',system:'local',arrangement:'combination',expected:'single'});
    await dispatch({type:'set-unassigned',system:'local',arrangement:'combination',expected:false,value:true});
    return true;
  })()`);
  await click(`${quick} [data-d1-quick-choose=local]`);
  await wait(`${q(quick)}.dataset.d1QuickSystem==='local'`, 'authorized Local fallback ready');
  for (const [name, segment] of assignments) await play('Authorized Local-to-Browser fallback', name, segment);

  for (const negative of ['unavailable','ambiguous']) {
    const next = catalogue.filter(voice=>voice.voiceURI!==fixtures.Tuti.voiceURI);
    if (negative === 'ambiguous') next.push(fixtures.Tuti,{...fixtures.Tuti});
    await evaluate(`fixtureSetInventory(${JSON.stringify(next)}); fixtureSpeech.length=0; ${reader}(hf4d.speaker.id,'meaning'); true`);
    await wait(`${player}.transport.phase==='idle' && ['single-unavailable','zero-start'].includes(${player}.bookOutcome?.status)`, `${negative} exact identity does not start`);
    assert.equal(await evaluate('fixtureSpeech.length'),0);
  }
  assert.deepEqual(await evaluate('hf4d.ordinary().browser'),before.ordinary.browser);
  assert.equal(await evaluate('fixtureSynthesisCalls'),0);
  await mkdir(evidence,{recursive:true});
  await writeFile(new URL('regional-speech-witness.json',evidence), JSON.stringify(witness,null,2)+'\n');
  console.log(`PASS HF4-D5 ${witness.length} native-catalogue-object speech witnesses with exact identity, persisted roles and both playback presentations`);
}
