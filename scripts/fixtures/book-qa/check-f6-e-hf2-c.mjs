import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkDownloadClosure({ evaluate, wait, call }) {
  const data = await evaluate(`(async () => {
    const b = fixtureBook(), doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const [card, other] = doc.blocks.filter(block => block.blockType === 'paragraph');
    const [ready, live, missing] = card.segments;
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const render = (block, channel, segment = null) => getBookBodyGenerationRequests(doc, block, channel, { segment, full: !segment,
      options: { generationRender: { engine:'edge', voiceId: channel === 'text' ? 'en-GB-SoniaNeural' : 'id-ID-GadisNeural', rate:0, pitch:0 } } })[0];
    const splitRequest = render(card, 'text', ready), fullRequest = render(other, 'meaning');
    const recorded = request => ({source:'recorded', profile:getBookRecordedProfileFromDescriptor(request.descriptor)});
    const unit = card.units.find(row => row.id === live.unitId);
    const save = async (recipe, id) => {
      const draft = b.presetDrafts.open(doc.uid, id);
      return b.presetDrafts.publish(b.presetDrafts.replace(draft,{...draft.recipe,...recipe}),id?'update':'first-save');
    };
    await b.audio.submit([{...splitRequest,blob:new Blob([fixtureToneBytes],{type:'audio/mpeg'})}]);
    const a=await save({name:'EN selected sentences',narrator:{text:{split:recorded(splitRequest)}},exceptions:[{
      channel:'text',representation:'split',cardId:card.id,cardUid:card.uid,unitId:unit.id,unitUid:unit.uid,segmentId:live.id,segmentUid:live.uid,
      assignment:{source:'live',live:{identity:fixtureInventory[0]}}
    }]});
    const z=await save({name:'ID full paragraph',narrator:{meaning:{full:recorded(fullRequest)}},downloadScope:{
      meaning:{representations:['full-paragraph'],selected:[{representation:'full-paragraph',ownerUid:other.uid}]}
    }});
    const scope={workspaceId:doc.id,workspaceUid:doc.uid};
    const context={workspaceUid:doc.uid,packageId:a.packageId,revision:a.revision};
    const route=b.presetAudio.describeNavigation({action:'download',scope:{...scope,cardId:card.id,cardUid:card.uid},channels:['text'],representations:['split'],packageContext:context});
    const stamp=()=>({expectedRevision:b.session.getState().revision,expectedCoverageRevision:b.audio.getCoverageRevision(),isCurrent:()=>true});
    const outside={ownerUid:other.segments[0].uid,channel:'text',representation:'split'};
    const out=await Promise.resolve().then(()=>b.presetDownloads.previewPresets({scope,channels:['text'],representations:['split'],
      presets:[{...context,route,targets:[outside]}],...stamp()})).then(()=>'',error=>error.code);
    const preview=b.presetDownloads.previewPresets;
    b.presetDownloads.previewPresets=async input=>{
      const value=await preview(input); window.hf2cPreview=value; return value;
    };
    const verify=b.presetAudio.verifyInventory;
    b.presetAudio.verifyInventory=async input=> {
      if(window.hf2cHoldRefresh) { await new Promise(resolve=>window.hf2cRelease=resolve); }
      return verify(input);
    };
    const confirm=b.presetDownloads.confirm;
    b.presetDownloads.confirm=(plan,options)=>confirm(plan,{...options,onWorkProgress(event){window.hf2cProgress=event;options.onWorkProgress(event);}});
    window.hf2c={b,doc,a,z,save};
    return {a:a.packageId,z:z.packageId,ready:ready.uid,live:live.uid,missing:missing.uid,full:other.uid,out};
  })()`);
  const baseline = process.argv.includes('--baseline');
  assert.equal(data.out, baseline ? '' : 'INVALID_AUDIO_SCOPE');
  const q=JSON.stringify;
  const read=selector=>`document.querySelector(${q(selector)})`;
  const click=async(selector)=>{
    const node=read(selector);await wait(`${node} && !${node}.matches(':disabled')`,selector);await evaluate(`${node}.click(); true`);
  };
  const named=async(scope,label)=>{
    const node=`[...document.querySelectorAll(${q(scope+' button')})].find(button=>button.textContent.trim()===${q(label)})`;
    await wait(`${node} && !${node}.matches(':disabled')`,label);await evaluate(`${node}.click(); true`);
  };
  const tree='[data-b7-target-tree]';
  const pick=id=>click(`[data-c4-preset-checkbox="${id}"]`);
  const tab=id=>click(`[data-hf2-preset-config-tab="${id}"]`);
  const review='[data-b7-preset-preview-btn]';
  const confirm='[data-b7-confirm-download-btn]';
  const leaf=(id)=>`${tree} [data-b7-tree-leaf*="${id}"] input`;
  const setOnly=async (channel, representation)=>{
    for (const [attr,want] of [['channel',channel],['representation',representation]]) {
      const change=await evaluate(`[...document.querySelectorAll('[data-hf2-preset-${attr}]')].filter(input=>input.checked!==(input.getAttribute('data-hf2-preset-${attr}')===${q(want)})).map(input=>input.getAttribute('data-hf2-preset-${attr}'))`);
      for(const key of change) await click(`[data-hf2-preset-${attr}="${key}"]`);
    }
  };
  const expand=async()=>{for(let depth=0;depth<3;depth++) await evaluate(`(() => {for(const button of document.querySelectorAll('${tree} button[aria-expanded=false]')) button.click();return true;})()`);};
  const dir=new URL('../../../docs/milestones/book/F6/f6-e-hf2-evidence/',import.meta.url);
  await mkdir(dir,{recursive:true});
  const snap=async name=>{
    if (process.argv.includes('--no-screenshots')) return;
    const {data:png}=await call('Page.captureScreenshot',{format:'png'});
    await writeFile(new URL(name,dir),Buffer.from(png,'base64'));
  };
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio=workspace]');
  await click('[data-b7-area-tab=download]');
  await click('[data-b7-open-download-btn]');
  await click('[data-b7-method-tab=preset]');
  await pick(data.a);
  if (baseline) {
    await pick(data.z);
    await evaluate(`[...document.querySelectorAll('label')].find(label => label.textContent.trim() === 'Indonesian (ID)').querySelector('input').click(); true`);
    await wait(`${read(`[data-c4-preset-checkbox="${data.z}"]`)}.disabled`, 'shared channel selection disables the other preset');
    await click('[data-b7-preset-scope=selected]');
    assert.equal(await evaluate(`Boolean(${read(tree)})`),true);
    assert.equal(await evaluate(`[...document.querySelectorAll('${tree} button')].some(button => button.textContent.trim() === 'Select All')`),false);
    console.log('REPRODUCED HF2-06/07 baseline shares the selected channel and has no scoped bulk controls');
    return;
  }
  const apply = () => click('[data-hf4-preset-apply-selection]');
  const edit = () => click('[data-hf4-preset-edit-selection]');
  await apply();
  await setOnly('text','split');
  await click('[data-b7-preset-scope=selected]');
  await named(tree,'Select All');
  await expand();
  assert.ok(await evaluate(`${read(leaf(data.ready))}.disabled && !${read(leaf(data.ready))}.checked`));
  assert.ok(await evaluate(`${read(leaf(data.live))}.disabled && !${read(leaf(data.live))}.checked`));
  assert.ok(await evaluate(`${read(leaf(data.missing))}.checked`));
  await named(tree,'Clear All');
  assert.ok(await evaluate(`${read(review)}.disabled`));
  await click(leaf(data.missing));
  await edit();
  await pick(data.z);
  await apply();
  await setOnly('meaning','full-paragraph');
  await tab(data.a);
  await expand();
  assert.ok(await evaluate(`${read(leaf(data.missing))}.checked`));
  assert.ok(await evaluate(`${read('[data-hf2-preset-channel=text]')}.checked && !${read('[data-hf2-preset-channel=meaning]')}.checked`));
  await tab(data.z);
  await click('[data-b7-preset-scope=selected]');
  assert.ok(await evaluate(`${read(review)}.disabled`));
  await named(tree,'Select All');
  await named(tree,'Clear All');
  assert.ok(await evaluate(`${read(review)}.disabled`));
  await click('[data-b7-preset-scope=all]');
  await click(review);
  await wait(`Boolean(${read(confirm)})`, 'combined immutable preview');
  const work=await evaluate(`hf2cPreview.jobs.map(job=>[job.packageContext.packageId,job.channels,job.representations,
    job.rows.filter(row=>row.action==='synthesize').map(row=>row.ownerUid)])`);
  assert.deepEqual(work,[[data.a,['text'],['split'],[data.missing]],[data.z,['meaning'],['full-paragraph'],[data.full]]]);
  assert.equal(await evaluate('fixtureSynthesisCalls'),0);
  await evaluate(`${read('[aria-label="Preset download summary"]')}.scrollIntoView({block:'center',behavior:'instant'}); true`);
  await snap('preset-download-independent.png');
  await evaluate(`(async()=>{hf2c.a=await hf2c.save({name:'EN revised sentences'},hf2c.a.packageId);return true;})()`);
  await wait(`${read(confirm)}?.disabled && ${read(review)}?.disabled`, 'recipe revision invalidates both approvals');
  await edit();
  await pick(data.a);
  await apply();
  await click(review);
  await evaluate('fixtureSynthesisDelay=750; true');
  await click(confirm);
  await wait(`Boolean(${read('[data-hf2-progress-percent]')})`, 'determinate percentage visible');
  const matches=()=>evaluate(`(() => {const status=${read('[data-hf2-progress-percent]')}, bar=${read('[data-b7-download-progress] progress')};
    return status.textContent===bar.value+'%';})()`);
  assert.ok(await matches());
  assert.ok(await evaluate(`${read('[data-b7-download-progress] progress')}.value < 100`));
  await evaluate('hf2cHoldRefresh = true; true');
  await wait(`Boolean(window.hf2cRelease) && ${read('[data-hf2-progress-percent]')}?.textContent==='100%'`, '100 after verified receipt');
  assert.ok(await matches());
  assert.equal(await evaluate('hf2cProgress.committed'),1);
  await evaluate(`${read('[data-b7-download-progress]')}.scrollIntoView({block:'center',behavior:'instant'}); true`);
  await snap('download-percentage-verified.png');
  await evaluate('hf2cHoldRefresh=false; hf2cRelease(); true');
  await wait(`Boolean(${read('[data-b7-download-outcome=completed]')})`, 'verified completion');
  assert.equal(await evaluate('fixtureSynthesisCalls'),1);
  console.log('PASS HF2-06/07/08 per-preset exact jobs, bulk eligibility, stale fence, explicit reduction and receipt percentage');
}
