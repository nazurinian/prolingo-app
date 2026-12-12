import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkReadiness({ evaluate, wait, call }) {
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf3-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async file => {
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(file, gallery), Buffer.from(data, 'base64'));
  };
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async selector => {
    await wait(`${q(selector)} && !${q(selector)}.disabled`, selector);
    await evaluate(`${q(selector)}.click(); true`);
  };
  const quick = '[data-book-qa-sidebar] [data-book-qa-quick-audio]';
  const tab = system => `${quick} [data-d1-quick-choose="${system}"]`;
  const player = system => `[data-b7-activate-system="${system}"]`;
  const current = system => wait(`${q(quick)}?.dataset.d1QuickSystem === '${system}'`, 'selected ' + system);
  const reset = system => `[data-hf3-reset-system="${system}"]`;
  const studio = '[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]';
  const close = '[data-book-qa-studio-close]';
  const selector = `${quick} select[aria-label="Quick Audio Preset"]`;
  const modalAction = async (dialog, label) => {
    const button = `[...${q(dialog)}.querySelectorAll('button')].find(button => button.textContent.trim() === '${label}')`;
    await wait(`${q(dialog)} && ${button} && !${button}.disabled`, label);
    await evaluate(`${button}.click(); true`);
  };
  await evaluate('window.hf3Voices=fixtureInventory; fixtureSetInventory([]); true');
  await wait(`${q('[data-hf3-quick-placeholder]')}?.textContent.includes('No audio available')`, 'unavailable placeholder');
  assert.equal(await evaluate(`Boolean(${q(tab('browser'))})`), false);
  await snap('quick-no-audio-desktop.png');
  await click(studio);
  await wait(`${q('[data-b7-system-box=browser]')}?.textContent.includes('No compatible voice')`, 'main Browser unavailable');
  assert.equal(await evaluate(`Boolean(${q('[data-d1-speed-system=browser]')})`), false);
  await click(close);
  await evaluate('fixtureSetInventory([hf3Voices[0]]); true');
  await wait(`${q(tab('browser'))} && !${q(tab('browser'))}.disabled`, 'partial Browser ready');
  assert.equal(await evaluate(`${q(tab('local'))}.disabled && ${q(tab('preset'))}.disabled`), true);
  assert.equal(await evaluate(`${q(quick + ' [data-d1-speed-channel=meaning]')}.disabled`), true);

  await evaluate(`(async () => {
    const b = fixtureBook(), doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const card = doc.blocks.find(row => row.blockType === 'paragraph');
    const segment = card.segments[0];
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const [request] = getBookBodyGenerationRequests(doc, card, 'text', { segment,
      options: { generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 0, pitch: 0 } } });
    await b.audio.submit([{ ...request, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) }]);
    const target = { scope: 'all', channel: 'text', representation: 'split' };
    const profile = getBookRecordedProfileFromDescriptor(request.descriptor);
    const assign = value => b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-entry', system: 'local', arrangement: 'single', target, expected: null, value });
    const save = async name => {
      const draft = b.presetDrafts.open(doc.uid);
      return b.presetDrafts.publish(b.presetDrafts.replace(draft, { ...draft.recipe, name, narrator: {
        text: { split: { source: 'live', live: { identity: hf3Voices[0] } } }
      } }), 'first-save');
    };
    window.hf3 = { b, doc, profile, request, assign, first: await save('First cast'), other: await save('Other cast') };
    return true;
  })()`);
  assert.equal(await evaluate(`${q(tab('local'))}.disabled && ${q(tab('preset'))}.disabled`), true, 'inventory and saved presets alone grant no Quick readiness');
  await evaluate(`(async () => {
    const { b, doc } = hf3;
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-unassigned', system: 'local', arrangement: 'single', expected: false, value: true });
    return true;
  })()`);
  assert.equal(await evaluate(`${q(tab('local'))}.disabled`), true, 'Local fallback alone does not unlock Local');
  await evaluate('(async () => { await hf3.assign(hf3.profile); return true; })()');
  await wait(`${q(tab('local'))} && !${q(tab('local'))}.disabled`, 'exact selected Local ready');

  const timings = [];
  async function measureSwitch(surface, choose, system) {
    await evaluate(`(() => {
      const root = ${q(quick)};
      const tabs = [...root.querySelectorAll('[data-d1-quick-choose]')];
      const initial = tabs.map(node => node.getBoundingClientRect().height);
      const start = performance.now();
      const marks = { frames: 0, replaced: false, resized: false, actualChange: null };
      const sample = () => {
        const now = [...root.querySelectorAll('[data-d1-quick-choose]')];
        marks.replaced ||= !root.isConnected || now.length !== tabs.length || now.some((node, index) => node !== tabs[index]);
        marks.resized ||= now.some((node, index) => node.getBoundingClientRect().height !== initial[index]);
        if (marks.actualChange === null && root.dataset.d1QuickSystem === '${system}') marks.actualChange = performance.now() - start;
        marks.frames++;
      };
      const observer = new MutationObserver(sample);
      observer.observe(root, { subtree: true, childList: true, attributes: true });
      ${q(choose)}.click();
      window.hf3Track = async () => { await new Promise(requestAnimationFrame); sample(); observer.disconnect(); return marks; };
      return true;
    })()`);
    await current(system);
    const marks = await evaluate('hf3Track()');
    assert.equal(marks.replaced, false);
    assert.equal(marks.resized, false);
    timings.push({ surface, system, ...marks });
  }
  await measureSwitch('sidebar', tab('local'), 'local');
  await measureSwitch('sidebar', tab('browser'), 'browser');
  await click(studio);
  await measureSwitch('Player Settings', player('local'), 'local');
  await measureSwitch('Player Settings', player('browser'), 'browser');

  await click(player('preset'));
  assert.equal(await evaluate(`Boolean(${q('[data-d1-preset-review]')})`), false, 'no automatic first choice');
  await modalAction(`[data-hf2-preset-card="${await evaluate('hf3.first.packageId')}"]`, 'Activate');
  await modalAction('[data-d1-preset-review]', 'Confirm');
  await current('preset');
  await click(close);
  await click(tab('browser'));
  await current('browser');
  await click(tab('preset'));
  await current('preset');
  assert.equal(await evaluate(`Boolean(${q('[data-d1-preset-review]')})`), false);
  await wait(`Boolean(${q(selector)})`, 'eligible preset chooser');
  await evaluate(`setControlValue(${q(selector)}, hf3.other.packageId); true`);
  await modalAction('[data-d1-preset-review]', 'Cancel');
  assert.equal(await evaluate(`${q(selector)}.value === hf3.first.packageId`), true);
  await evaluate(`setControlValue(${q(selector)}, hf3.other.packageId); true`);
  await modalAction('[data-d1-preset-review]', 'Confirm');
  await wait(`${q(selector)}?.value === hf3.other.packageId && !${q('[data-d1-preset-review]')}`, 'different preset confirms and becomes active');
  await evaluate(`setControlValue(${q(selector)}, hf3.first.packageId); true`);
  await modalAction('[data-d1-preset-review]', 'Confirm');
  await wait(`${q(selector)}?.value === hf3.first.packageId && !${q('[data-d1-preset-review]')}`, 'restored original through alternate review');

  await click(tab('browser'));
  await current('browser');
  await evaluate(`(async () => {
    const { b, doc, first } = hf3;
    const result = await b.presetAudio.mutate({ workspaceUid: doc.uid, action: 'rename', packageId: first.packageId,
      recipe: { name: 'Updated cast' }, expectedRecipeRevision: first.revision, expectedRevision: b.session.getState().revision });
    if (!result.ok) throw result.error;
    return true;
  })()`);
  await wait(`${q(tab('preset'))}.disabled`, 'revision change invalidates remembered preset proof');
  const stale = await evaluate(`hf3.b.presetPlayback.activateRemembered({ workspaceId: hf3.doc.id, workspaceUid: hf3.doc.uid })
    .then(() => '', error => error.code)`);
  assert.equal(stale, 'STALE_PRESET_ACTIVATION');
  await current('browser');
  await click(studio);
  await click(player('preset'));
  await current('browser');
  await modalAction(`[data-hf2-preset-card="${await evaluate('hf3.first.packageId')}"]`, 'Activate');
  await modalAction('[data-d1-preset-review]', 'Confirm');
  await current('preset');
  await click(player('browser'));
  await current('browser');
  await click(player('preset'));
  await current('preset');
  assert.equal(await evaluate(`Boolean(${q('[data-d1-preset-review]')})`), false);
  await click(reset('preset'));
  await modalAction('[data-hf3-reset-review]', 'Cancel');
  await current('preset');
  await evaluate(`(async () => {
    const { b, doc, first } = hf3;
    const recipe = b.packages.list(doc.uid).find(row => row.packageId === first.packageId);
    const packageContext = { workspaceUid: doc.uid, packageId: recipe.packageId, revision: recipe.revision };
    hf3.overrideContext = packageContext;
    await b.presetPlayback.applyExplicitOverride(await b.presetPlayback.previewExplicitOverride({
      packageContext, base: b.presetPlayback.readExplicitOverride(packageContext).base, mode: 'full',
      choices: { all: { text: { identity: hf3Voices[0], rate: 1.45 } } }
    }));
    return true;
  })()`);
  const transport = `fixtureProps('[data-global-player]', 'readPlayer')().transport.phase`;
  await evaluate(`fixtureSpeechDuration = 7000;
    fixtureProps('[data-text-structured-player]', 'onPlaySegmentChannel')(hf3.doc.blocks[0].segments[0].id, 'text'); true`);
  await wait(`${transport} === 'playing'`, 'preset playback before Reset');
  await evaluate(`document.querySelector('[data-global-player] button[aria-label="Pause playback"]').click(); true`);
  await wait(`${transport} === 'paused'`, 'preset paused');
  await click(reset('preset'));
  await modalAction('[data-hf3-reset-review]', 'Reset');
  await current('browser');
  await wait(`${q(tab('preset'))}.disabled`, 'Preset Reset locks Quick');
  assert.equal(await evaluate('hf3.b.presetPlayback.captureOverrides(hf3.overrideContext).size'), 0);
  assert.equal(await evaluate(transport), 'paused');
  await evaluate(`document.querySelector('[data-global-player] button[aria-label="Resume playback"]').click(); true`);
  await wait(`${transport} === 'playing'`, 'captured preset resumes after reset');
  await evaluate(`document.querySelector('[data-global-player] button[aria-label="Stop playback"]').click(); true`);
  await click(player('local'));
  await current('local');
  await evaluate(`(async () => {
    const { b, doc } = hf3;
    await b.packages.updatePlayback(doc.uid, { rates: [{ scope: 'global', channel: 'text', rate: 1.5 }] });
    return true;
  })()`);
  await click(reset('local'));
  await modalAction('[data-hf3-reset-review]', 'Reset');
  await current('browser');
  await wait(`${q(tab('local'))}.disabled`, 'Local Reset locks Quick');
  const retained = await evaluate(`(async () => {
    const { b, doc, request } = hf3;
    const { value } = b.ordinaryPlayback.get(doc.uid);
    return [value.ordinary.local, value.rates, value.packageId, b.packages.list(doc.uid).length, (await b.audio.readRuntime(request)).status];
  })()`);
  assert.deepEqual(retained, [{ selected: 'single', single: { entries: [] }, combination: { entries: [] } }, [], null, 2, 'ready']);
  await click(player('local'));
  await wait(`${q('[data-b7-system-box=local]')}?.querySelector('[data-d1-speed-value]')?.disabled`, 'Local speed locks after reset');
  await evaluate('(async () => { await hf3.assign(hf3.profile); return true; })()');
  await wait(`!${q('[data-b7-system-box=local]')}?.querySelector('[data-d1-speed-value]')?.disabled`, 'inactive Local configuration is ready');
  await click(reset('local'));
  await modalAction('[data-hf3-reset-review]', 'Reset');
  await wait(`${q(tab('local'))}.disabled && !${q('[data-hf3-reset-review]')}`, 'inactive Local reset removes readiness');
  await current('browser');
  await snap('local-reset-settings-desktop.png');
  console.log('PASS HF3-03/04/05 readiness, explicit first and confirmed alternate, direct remembered reactivation, reset and retained audio');
  console.log('PASS HF3-06 stable sidebar controls during equivalent switches', JSON.stringify(timings));
}
