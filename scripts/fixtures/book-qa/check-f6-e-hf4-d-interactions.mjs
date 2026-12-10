import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkBookHf4Interactions({ evaluate, wait, call }) {
  const evidence = new URL('../../../docs/milestones/book/F6/f6-e-hf4-d-evidence/', import.meta.url);
  await mkdir(evidence, { recursive: true });
  const capture = async file => {
    if (process.argv.includes('--no-screenshots')) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(file, evidence), Buffer.from(data, 'base64'));
  };
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const operate = async (node, label) => {
    await wait(`${node} && !${node}.matches(':disabled')`, label);
    await evaluate(`${node}.click(); true`);
  };
  const click = selector => operate(q(selector), selector);
  const button = (scope, label) => operate(`[...document.querySelectorAll(${JSON.stringify(`${scope} button`)})].find(b=>b.textContent.trim()===${JSON.stringify(label)})`, label);
  const set = (selector, value) => evaluate(`setControlValue(${q(selector)},${JSON.stringify(value)}); true`);
  const reveal = selector => evaluate(`${q(selector)}?.scrollIntoView({block:'start',behavior:'instant'}); true`);
  const quick = '[data-book-qa-sidebar] [data-book-qa-quick-audio]';
  const gallery = '[data-hf4-library-pages]';
  const groups = '[data-hf4-voice-group]';
  const sort = '[data-hf3-library-filter=sort]';
  const filters = '[aria-label="Filter and sort presets"]';
  const select = '[data-hf4-preset-stage=select]';
  const configure = '[data-hf4-preset-stage=configure]';
  const openStudio = `${quick} [data-book-qa-open-studio=workspace]`;
  const seeds = await evaluate(`(async()=>{
    const b=fixtureBook(), doc=fixtureProps('[data-text-structured-player]','documentTree');
    const card=doc.blocks.find(row=>row.blockType==='paragraph'&&row.segments.filter(s=>s.text&&s.meaning).length>=2);
    const [first,second]=card.segments.filter(s=>s.text&&s.meaning);
    const {getBookBodyGenerationRequests}=await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const {getBookRecordedProfileFromDescriptor}=await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const en=['en-US-JennyNeural','en-NZ-MollyNeural','en-IE-EmilyNeural','en-CA-ClaraNeural','en-GB-SoniaNeural',
      'en-SG-LunaNeural','en-AU-NatashaNeural','en-IN-NeerjaNeural','en-GB-RyanNeural','en-GB-LibbyNeural','en-US-AriaNeural','en-US-GuyNeural'];
    const id=['su-ID-JajangNeural','jv-ID-DimasNeural','id-ID-GadisNeural','su-ID-TutiNeural','jv-ID-SitiNeural','id-ID-ArdiNeural'];
    const make=(channel, voiceId, {segment=first,pitch=0,full=false}={})=>getBookBodyGenerationRequests(doc,card,channel,
      {segment:full?null:segment,full,options:{generationRender:{engine:'edge',voiceId,rate:0,pitch}}})[0];
    const recordings=[...en.map(voice=>make('text',voice)),...id.map(voice=>make('meaning',voice)),
      make('text','en-GB-SoniaNeural',{full:true}),make('text','en-GB-SoniaNeural',{segment:second,pitch:5})];
    await b.audio.submit(recordings.map(entry=>({...entry,blob:new Blob([fixtureToneBytes],{type:'audio/mpeg'})})));
    const profile=getBookRecordedProfileFromDescriptor(make('text','en-GB-RyanNeural').descriptor);
    await b.ordinaryPlayback.dispatch(doc.uid,{type:'set-entry',system:'local',arrangement:'single',target:{scope:'all',channel:'text',representation:'split'},
      expected:null,value:profile});
    const save=async(name, assignment)=>{const d=b.presetDrafts.open(doc.uid);return b.presetDrafts.publish(b.presetDrafts.replace(d,
      {...d.recipe,name,narrator:{text:{split:assignment}}}),'first-save');};
    const ids=[];
    for(let i=1;i<=12;i++) ids.push((await save('Cast '+String(i).padStart(2,'0'),{source:'recorded',profile})).packageId);
    const live=await save('Live alternate',{source:'live',live:{identity:fixtureInventory[0]}});
    const inspect=b.presetAudio.verifyInventory, preview=b.presetDownloads.previewPresets;
    window.hf4dui={b,doc,ids,live,checks:0,previews:[]};
    b.presetAudio.verifyInventory=(...args)=>{hf4dui.checks++;return inspect(...args);};
    b.presetDownloads.previewPresets=async request=>{const result=await preview(request);hf4dui.previews.push(result);return result;};
    return { ids,live:live.packageId };
  })()`);
  await click(openStudio);
  await click('[data-b7-area-tab=download]');
  await wait(`document.querySelectorAll('${groups}').length===10`, '10 voices on EN page one');
  const getNames = () => evaluate(`[...document.querySelectorAll('${groups} > button')].map(node=>node.textContent.trim())`);
  assert.equal(await evaluate(`${q(sort)}.value`), 'az');
  assert.match(await evaluate(`${q(gallery)}.textContent`), /^10 of 12 voices · Page 1 of 2/u);
  const az = await getNames();
  assert.deepEqual(az, [...az].sort(new Intl.Collator('en', {sensitivity:'base'}).compare));
  const inspectCount = await evaluate('hf4dui.checks');
  await set(sort,'region');
  await wait(`document.querySelector('${groups} > button').textContent.includes('Libby')`, 'canonical EN groups start with UK');
  const orderedEn = await getNames();
  for (const [index, name] of ['Libby','Ryan','Sonia','Aria','Guy','Jenny','Natasha','Molly','Luna','Clara'].entries()) assert.match(orderedEn[index], new RegExp(name,'u'));
  await button(gallery,'Next');
  assert.match((await getNames()).join(' / '), /Emily.*Neerja/u);
  await click('[data-b7-info-tab=meaning]');
  await wait(`${q(sort)}.value==='az'`, 'independent ID default');
  await set(sort,'region');
  const orderedId = await getNames();
  for (const [index, name] of ['Ardi','Gadis','Dimas','Siti','Jajang','Tuti'].entries()) assert.match(orderedId[index], new RegExp(name,'u'));
  await click('[data-b7-info-tab=text]');
  assert.equal(await evaluate(`${q(sort)}.value`), 'region');
  assert.match(await evaluate(`${q(gallery)}.textContent`), /Page 2 of 2/u);
  await click('[data-hf3-library-reset]');
  assert.equal(await evaluate(`${q(sort)}.value`), 'az');
  assert.deepEqual(await getNames(), az);
  assert.equal(await evaluate('hf4dui.checks'), inspectCount);
  await set('[data-hf3-library-filter=search]','Sonia');
  await wait(`document.querySelectorAll('${groups}').length===1`, 'Sonia variant rows');
  const collapsed = await evaluate(`${q(`${groups} li`)}.textContent.trim()`);
  assert.match(collapsed, /^Default: (Full \d+% · Split \d+%|Split \d+% · Full \d+%)$/u);
  await click(`${groups} > button`);
  const rendered = await evaluate(`${q(groups)}.textContent`);
  assert.match(rendered, /Default render · .*Custom render ·/su);
  assert.match(rendered, /\d+\/\d+ · \d+% · (Ready|Partial)/u);
  assert.doesNotMatch(rendered, / \? |\uFFFD/u);
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
  await wait('document.documentElement.classList.contains("light")','light theme');
  await reveal('[aria-label="Filter and sort local audio"]'); await capture('library-separators-desktop.png');

  await click('[data-b7-open-download-btn]'); await click('[data-b7-method-tab=preset]');
  await wait(`document.querySelectorAll('${select} input[type=checkbox]').length===10`, '10 presets on page one');
  const box = id => `[data-c4-preset-checkbox="${id}"]`;
  const apply = () => click('[data-hf4-preset-apply-selection]');
  const back = () => click('[data-hf4-preset-edit-selection]');
  const pagination = '[aria-label="Preset catalogue pages"]';
  const plan = '[data-b7-preset-preview-btn]';
  const confirm = '[data-b7-confirm-download-btn]';
  const noReview = () => evaluate(`!${q(plan)} && !${q(confirm)} && !${q(configure)}`);
  await set(`${filters} input`, 'Cast');
  await set(`${filters} label:last-of-type select`, 'az');
  await click(box(seeds.ids[0]));
  await button(pagination,'Next');
  await click(box(seeds.ids[11]));
  await wait(`${q('[data-hf4-preset-count]')}.textContent.includes('12 matching · 2 selected · 1 hidden')`,'hidden selection includes other page');
  assert.equal(await noReview(), true);
  const authority = () => evaluate(`(() => {const {b,doc}=hf4dui;
    return {recipes:b.packages.list(doc.uid),playback:b.ordinaryPlayback.get(doc.uid).value,revision:b.session.getState().revision};
  })()`);
  const beforeApply = await authority();
  await apply();
  assert.equal(await evaluate(`!${q(filters)} && !${q('[data-c4-preset-checkbox]')} && ${q(configure)}.textContent.includes('2 selected')`), true);
  assert.equal(await evaluate('hf4dui.previews.length+fixtureSynthesisCalls'), 0);
  assert.deepEqual(await authority(), beforeApply);
  await click(`[data-hf2-preset-config-tab="${seeds.ids[0]}"]`);
  await click('[data-b7-preset-scope=selected]');
  const tree='[data-b7-target-tree]';
  for (let depth=0;depth<4;depth++) await evaluate(`(() => {for(const b of document.querySelectorAll('${tree} button[aria-expanded=false]')) b.click();return true;})()`);
  const leaf = `document.querySelector('${tree} [data-b7-tree-leaf] input:not(:disabled)')`;
  await operate(leaf,'one eligible missing target');
  await click(plan); await wait(`Boolean(${q(confirm)})`, 'exact preview');
  const jobs = () => evaluate(`hf4dui.previews.at(-1).jobs.map(job=>({id:job.packageContext.packageId,channels:job.channels,
    owners:job.rows.filter(row=>row.action==='synthesize').map(row=>row.ownerUid)}))`);
  const firstApproval = await jobs();
  assert.equal(firstApproval.find(job=>job.id===seeds.ids[0]).owners.length,1);
  await reveal(configure); await capture('download-configure-desktop.png');
  await back();
  assert.equal(await noReview(), true);
  assert.equal(await evaluate(`${q(`${filters} input`)}.value === 'Cast' && ${q(`${filters} label:last-of-type select`)}.value === 'az' && ${q(pagination)}.textContent.includes('Page 2 of 2') && ${q(box(seeds.ids[11]))}.checked`),true);
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await wait('innerWidth===390', '390px preset catalogue');
  await reveal(select); await capture('download-select-mobile390.png');
  await apply(); await click(plan); await wait(`Boolean(${q(confirm)})`,'configuration restored and freshly reviewed');
  assert.deepEqual(await jobs(),firstApproval);
  await back(); await button(pagination,'Previous');
  for (const id of seeds.ids.slice(1,7)) await click(box(id));
  assert.match(await evaluate(`${q('[data-c4-preset-limit-counter]')}.textContent`), /8\s*\/\s*8/u);
  await button(pagination,'Next');
  assert.equal(await evaluate(`${q(box(seeds.ids[10]))}.disabled`), true);
  assert.equal(await evaluate(`${q(box(seeds.ids[11]))}.checked`), true);
  await button(filters,'Clear Selection');
  assert.equal(await evaluate(`${q('[data-hf4-preset-apply-selection]')}.disabled`), true);
  assert.equal(await evaluate('fixtureSynthesisCalls'),0);

  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await click('[data-book-qa-studio-close]');
  await evaluate(`(async()=>{const h=hf4dui,scope={workspaceId:h.doc.id,workspaceUid:h.doc.uid};
    const context={workspaceUid:h.doc.uid,packageId:h.live.packageId,revision:h.live.revision};
    await h.b.presetPlayback.activate(await h.b.presetPlayback.previewActivation({scope,packageContext:context,channels:['text'],representations:['split']}));return true;})()`);
  const readLayout = async root => {
    await wait(`Boolean(${q(`${root} [aria-label="Quick Audio Preset"]`)})`, 'active Quick Audio preset control');
    return evaluate(`(() => {
      const root=${q(root)}, box=s=>root.querySelector(s).getBoundingClientRect();
      const group=root.querySelector('[aria-label="Audio Representation"]'), label=group.previousElementSibling, row=label.parentElement;
      const range=document.createRange(); range.selectNodeContents(label);
      const labels=range.getClientRects(), bounds=row.getBoundingClientRect();
      const centreButton=root.querySelector('[data-book-qa-open-studio=workspace]')
        ?? [...root.closest('[data-book-qa-quick-audio-popover]').querySelectorAll('button')].find(button=>button.textContent.trim()==='Audio Control Center');
      const centre=centreButton.getBoundingClientRect();
      const system=root.querySelector('[aria-label="Playback system"]');
      return {root:root.clientWidth,row:bounds.width,height:bounds.height,centre:centre.width,centreHeight:centre.height,
        sameLine:labels.length===1&&labels[0].right<=group.getBoundingClientRect().left,
        minTouch:Math.min(...[...group.children].map(el=>Math.min(el.offsetWidth,el.offsetHeight))),
        ordered:root.querySelector('[data-hf4-system-summary=preset]').getBoundingClientRect().bottom<=system.getBoundingClientRect().top
         && box('[data-d1-speed-system]').bottom<=box('[aria-label="Quick Audio Preset"]').top
         && box('[aria-label="Quick Audio Preset"]').bottom<=bounds.top && bounds.bottom<=centre.top,
        local:root.querySelector('[data-hf4-system-summary=local]').textContent };
    })()`);
  };
  const verifyLayout = layout => {
    assert.equal(layout.row,layout.centre);
    assert.ok(Math.abs(layout.height-layout.centreHeight)<=2);
    assert.ok(layout.sameLine && layout.ordered && layout.minTouch>=32);
    assert.match(layout.local,/Ryan/u);
    assert.doesNotMatch(layout.local,/en-GB-RyanNeural/u);
  };
  const narrow = await readLayout(quick);
  assert.ok(narrow.root<264);
  verifyLayout(narrow);
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
  await wait('document.documentElement.classList.contains("dark")','desktop dark');
  await reveal(quick); await capture('quick-audio-narrow-desktop.png');
  const picker = `${quick} [aria-label="Quick Audio Preset"]`;
  await set(picker,seeds.ids[0]);
  await wait(`Boolean(${q('dialog[data-hf4-quick-review][open]')})`,'preset review');
  await button('[data-hf4-quick-review]','Cancel');
  await wait(`document.activeElement===${q(picker)} && ${q(picker)}.value===${JSON.stringify(seeds.live)}`,'cancel restores original preset and focus');
  assert.deepEqual(await readLayout(quick),narrow);
  await call('Emulation.setDeviceMetricsOverride',{width:360,height:844,deviceScaleFactor:1,mobile:true});
  await click('[data-book-qa-quick-audio-trigger=mobile]');
  const mobile = '[data-book-qa-quick-audio-popover=mobile] [data-book-qa-quick-audio]';
  const mobileLayout = await readLayout(mobile);
  verifyLayout(mobileLayout);
  await capture('quick-audio-mobile360.png');
  const observations={collapsed,orderedEn,orderedId,narrow,mobile:mobileLayout,exactJobs:firstApproval.map(job=>job.owners.length)};
  if (!process.argv.includes('--no-screenshots')) {
    await writeFile(new URL('interaction-witness.json',evidence), `${JSON.stringify(observations,null,2)}\n`);
  }
  console.log('PASS HF4-D1–D4', JSON.stringify(observations));
}
