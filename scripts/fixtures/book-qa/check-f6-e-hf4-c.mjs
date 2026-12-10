import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkBookTransitions({ evaluate, wait, call }) {
  const baseline = process.argv.includes('--baseline');
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf4-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const capture = async name => {
    if (process.argv.includes('--no-screenshots')) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name, gallery), Buffer.from(data, 'base64'));
  };
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const quick = '[data-book-qa-sidebar] [data-book-qa-quick-audio]';
  const tab = system => `${quick} [data-d1-quick-choose=${system}]`;
  const picker = `${quick} select[aria-label="Quick Audio Preset"]`;
  const transport = `fixtureProps('[data-global-player]','readPlayer')()`;
  const click = async selector => { await wait(`${q(selector)} && !${q(selector)}.disabled`, selector); await evaluate(`${q(selector)}.click(); true`); };
  const phase = value => wait(`${transport}.transport.phase === '${value}'`, 'phase ' + value);
  const current = value => wait(`${q(quick)}?.dataset.d1QuickSystem === '${value}'`, 'selected ' + value);
  const play = () => evaluate(`document.querySelector('[data-text-player-card="'+hf4c.card.id+'"] [data-text-card-play-compact]').click(); true`);
  const control = label => click(`[data-global-player] button[aria-label="${label}"]`);
  await evaluate(`(async()=>{
    const b=fixtureBook(), doc=fixtureProps('[data-text-structured-player]','documentTree');
    const card=doc.blocks.find(row=>row.blockType==='paragraph'), segment=card.segments[0];
    const { getBookBodyGenerationRequests }=await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor }=await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const [clip]=getBookBodyGenerationRequests(doc,card,'text',{segment,options:{generationRender:{engine:'edge',voiceId:'en-GB-SoniaNeural',rate:0,pitch:0}}});
    await b.audio.submit([{...clip,blob:new Blob(Array(120).fill(fixtureToneBytes),{type:'audio/mpeg'})}]);
    await b.ordinaryPlayback.dispatch(doc.uid,{type:'set-entry',system:'local',arrangement:'single',target:{scope:'all',channel:'text',representation:'split'},expected:null,value:getBookRecordedProfileFromDescriptor(clip.descriptor)});
    const save=async name=>{const d=b.presetDrafts.open(doc.uid);return b.presetDrafts.publish(b.presetDrafts.replace(d,{...d.recipe,name,narrator:{text:{split:{source:'live',live:{identity:fixtureInventory[0]}}}}}),'first-save');};
    const first=await save('London reading'), second=await save('London alternate');
    const activate=async r=>b.presetPlayback.activate(await b.presetPlayback.previewActivation({scope:{workspaceId:doc.id,workspaceUid:doc.uid},packageContext:{workspaceUid:doc.uid,packageId:r.packageId,revision:r.revision},channels:['text'],representations:['split']}));
    await activate(first);
    window.fixtureSpeechDuration=14000;
    window.hf4c={first,second,card,verify:0,assess:0};
    const verify=b.presetAudio.verifyInventory, assess=b.presetPlayback.isRememberedPlayable;
    const assertStart=b.presetPlayback.assertStart;
    b.presetPlayback.assertStart=async context=>{try{await assertStart(context);hf4c.assertStart='passed';}catch(error){hf4c.assertStart=error.message;throw error;}};
    b.presetAudio.verifyInventory=(...args)=>{hf4c.verify++;return verify(...args);};
    b.presetPlayback.isRememberedPlayable=(...args)=>{hf4c.assess++;return assess(...args);};
    return true;
  })()`);
  for (const system of ['browser','local','preset']) await wait(`${q(tab(system))} && !${q(tab(system))}.disabled`, system+' ready');
  const measure = async (from, to, media) => {
    await evaluate(`(() => {
      const root=${q(quick)}, buttons=[...root.querySelectorAll('[data-d1-quick-choose]')];
      const speed=root.querySelector('[data-d1-speed-system]');
      const initialTop=buttons[0].getBoundingClientRect().top;
      const start=performance.now(); let mutations=0;
      const trace={frames:0,allDisabledFrames:0,speedReplaced:false,tabOffset:0,elapsed:null};
      const frame=()=>{trace.frames++; trace.allDisabledFrames+=Number(buttons.every(b=>b.disabled));
        trace.speedReplaced ||= speed!==root.querySelector('[data-d1-speed-system]');
        trace.tabOffset=Math.max(trace.tabOffset,Math.abs(buttons[0].getBoundingClientRect().top-initialTop));
        if(trace.elapsed===null && root.dataset.d1QuickSystem==='${to}') trace.elapsed=performance.now()-start;
      };
      let id=requestAnimationFrame(function tick(){frame();id=requestAnimationFrame(tick);});
      const observer=new MutationObserver(records=>{mutations+=records.length;frame();});
      observer.observe(root,{subtree:true,childList:true,attributes:true,characterData:true});
      ${q(tab(to))}.focus({preventScroll:true}); ${q(tab(to))}.click(); ${q(tab(to))}.click();
      window.stopTrace=async()=>{await new Promise(requestAnimationFrame);cancelAnimationFrame(id);observer.disconnect();return {...trace,mutations,focused:document.activeElement?.dataset.d1QuickChoose};};
      return true;
    })()`);
    await current(to);
    await wait(`${q(tab(to))} && !${q(tab(to))}.disabled`, to + ' settled');
    return { from,to,media,...await evaluate('stopTrace()') };
  };
  const proofBefore = await evaluate('[hf4c.verify,hf4c.assess]');
  const rows = [];
  const cycle = ['preset','browser','local','browser','preset','local','preset'];
  for (const media of baseline ? ['idle'] : ['idle','playing','paused']) {
    for (let index=1;index<cycle.length;index++) {
      if (media !== 'idle') {
        await play();
        await phase('playing').catch(async error => {
          throw new Error(`${cycle[index-1]} → ${cycle[index]} (${media}) ${JSON.stringify(await evaluate(`({phase:${transport}.transport.phase,outcome:${transport}.bookOutcome,assertStart:hf4c.assertStart})`))}`, { cause: error });
        });
        if (media === 'paused') { await control('Pause playback'); await phase('paused'); }
      }
      const old = await evaluate(`${transport}.nowPlaying`);
      rows.push(await measure(cycle[index-1],cycle[index],media));
      if (media !== 'idle') {
        assert.equal(await evaluate(`${transport}.nowPlaying.sessionId`),old.sessionId);
        assert.equal(await evaluate(`${transport}.nowPlaying.source`),old.source);
        await phase(media);
        if (media === 'paused') { await control('Resume playback'); await phase('playing'); }
        await control('Stop playback'); await phase('idle');
      }
    }
  }
  const proofAfter = await evaluate('[hf4c.verify,hf4c.assess]');
  const shortcut = `${quick} [data-hf4-representation=split]`;
  const scroll = () => evaluate(`(() => {const positions=[]; for(let node=${q(quick)};node;node=node.parentElement)positions.push(node.scrollTop); return [window.scrollY,...positions];})()`);
  const initialScroll = await scroll();
  const shortcutY = await evaluate(`${q(shortcut)}.getBoundingClientRect().top`);
  await evaluate(`${q(picker)}.focus({preventScroll:true}); setControlValue(${q(picker)},hf4c.second.packageId); true`);
  await wait(`Boolean(${q('[data-d1-preset-review]')})`, 'alternate preset review');
  const popup = await evaluate(`({ shift:${q(shortcut)}.getBoundingClientRect().top-${shortcutY}, focused:document.activeElement?.tagName,
    modal:Boolean(${q('dialog[data-hf4-quick-review][open]')}) })`);
  await call('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:'dark'}]});
  await wait('document.documentElement.classList.contains("dark")','dark theme');
  await capture(baseline ? 'quick-review-before-desktop.png' : 'quick-review-after-desktop.png');
  if (!process.argv.includes('--no-screenshots')) {
    await writeFile(new URL(baseline ? 'transitions-before.json' : 'transitions-after.json', gallery), JSON.stringify({rows,proofBefore,proofAfter,popup},null,2)+'\n');
  }
  if (baseline) {
    assert.ok(rows.some(row=>row.speedReplaced) && popup.shift>0);
    console.log('HF4-C baseline', JSON.stringify({rows,proofBefore,proofAfter,popup}));
    return;
  }
  assert.ok(rows.every(row=>!row.speedReplaced && row.allDisabledFrames===0));
  assert.deepEqual(proofAfter,proofBefore);
  assert.equal(popup.shift,0);
  assert.equal(popup.modal,true);
  const action = async label => evaluate(`[...${q('[data-d1-preset-review]')}.querySelectorAll('button')].find(b=>b.textContent.trim()==='${label}').click(); true`);
  await action('Cancel');
  await wait(`!${q('[data-d1-preset-review]')} && document.activeElement === ${q(picker)}`, 'focus returns after Cancel');
  assert.deepEqual(await scroll(), initialScroll);
  assert.equal(await evaluate(`${q(picker)}.value === hf4c.first.packageId`),true);
  await evaluate(`setControlValue(${q(picker)},hf4c.second.packageId); true`);
  await wait(`Boolean(${q('[data-d1-preset-review]')})`, 'review reopened');
  await action('Confirm');
  await wait(`!${q('[data-d1-preset-review]')} && ${q(picker)}?.value === hf4c.second.packageId`, 'confirmed exact candidate');
  await click(`${quick} [data-hf4-representation=full]`);
  assert.equal(await evaluate(`${q(`${quick} [data-hf4-representation=full]`)}.getAttribute('aria-pressed')`),'true');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
  const trigger='[data-book-qa-quick-audio-trigger=mobile]';
  await click(trigger);
  const popover='[data-book-qa-quick-audio-popover=mobile]';
  await wait(`Boolean(${q(popover)}) && document.documentElement.classList.contains('light')`,'mobile Quick Audio');
  await evaluate(`setControlValue(${q(`${popover} [aria-label="Quick Audio Preset"]`)},hf4c.first.packageId); true`);
  await wait(`Boolean(${q('dialog[data-hf4-quick-review][open]')})`,'mobile review');
  assert.equal(await evaluate(`(()=>{const r=${q('dialog[data-hf4-quick-review][open]')}.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth;})()`),true);
  await capture('quick-review-mobile390-light.png');
  await action('Cancel');
  await click(`${popover} button[aria-label="Close Quick Audio"]`);
  await wait(`!${q(popover)} && document.activeElement === ${q(trigger)}`,'popover restores trigger focus');
  assert.equal(await evaluate('fixtureSynthesisCalls'),0);
  console.log('PASS HF4-C all 18 directed state transitions and popup stability', JSON.stringify({rows,proofBefore,proofAfter,popup}));
}
