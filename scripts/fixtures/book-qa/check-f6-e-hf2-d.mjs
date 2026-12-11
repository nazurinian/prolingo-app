import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

export async function checkSkipClosure({ evaluate, wait, call }) {
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf2-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async name => {
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name + '.png', gallery), Buffer.from(data, 'base64'));
  };
  await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const card = doc.blocks.find(block => block.blockType === 'paragraph' && block.segments.filter(s => s.text?.trim()).length >= 3);
    const [first, missing, next] = card.segments.filter(s => s.text?.trim());
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const [record] = getBookBodyGenerationRequests(doc, card, 'text', { segment: missing,
      options: { generationRender: { engine: 'edge', voiceId: 'en-GB-RyanNeural', rate: 0, pitch: 0 } } });
    const [sonia] = fixtureInventory;
    const alt = { voiceURI: 'fixture:james', name: 'Microsoft James Online (Natural) - English (United States)', lang: 'en-US' };
    fixtureSetInventory([...fixtureInventory, alt]);
    const live = (segment, identity) => {
      const unit = card.units.find(row => row.id === segment.unitId);
      return { cardId: card.id, cardUid: card.uid, unitId: unit.id, unitUid: unit.uid, segmentId: segment.id, segmentUid: segment.uid,
        channel: 'text', representation: 'split', assignment: { source: 'live', live: { identity, rate: 1 } } };
    };
    const save = async (name, exceptions) => {
      const draft = b.presetDrafts.open(doc.uid);
      return b.presetDrafts.publish(b.presetDrafts.replace(draft, { ...draft.recipe, name, policy: 'skip', exceptions,
        narrator: { text: { split: { source: 'recorded', profile: getBookRecordedProfileFromDescriptor(record.descriptor) } } } }), 'first-save');
    };
    const mixed = await save('Delayed playback fixture', [live(first, sonia), live(next, alt)]);
    const tail = await save('Unavailable tail fixture', [live(first, sonia)]);
    const activate = async recipe => b.presetPlayback.activate(await b.presetPlayback.previewActivation({
      scope: { workspaceId: doc.id, workspaceUid: doc.uid, cardId: card.id, cardUid: card.uid },
      channels: ['text'], representations: ['split'], packageContext: { workspaceUid: doc.uid, packageId: recipe.packageId, revision: recipe.revision }
    }));
    await activate(mixed);
    window.hf2d = { card, first, missing, next, tail, activate };
    window.fixtureSpeechDuration = 10000;
    return true;
  })()`);
  const reader = '[data-text-structured-player]';
  const global = '[data-global-player]';
  const player = `fixtureProps('${global}', 'readPlayer')()`;
  const status = "document.querySelector('[data-player-book-status]')";
  const readerStatus = "document.querySelector('[data-reader-book-status]')";
  const card = `fixtureProps('${reader}', 'onPlayCard')(hf2d.card.id, { playbackChannelMode: 'text-only' }); true`;
  const playing = name => `${player}.transport.phase === 'playing' && ${player}.nowPlaying.voice?.includes('${name}')`;
  const skip = `${status}?.dataset.bookPlaybackOutcome === 'continuing'`;
  const stop = `document.querySelector('${global} button[aria-label="Stop playback"]').click(); true`;
  const measure = () => evaluate(`(() => {
    const nodes = [document.querySelector('${global}'), ${status}, ${readerStatus}];
    return { height: nodes.map(node => node.getBoundingClientRect().height),
      line: nodes.slice(1).map(node => getComputedStyle(node.firstElementChild).whiteSpace),
      fits: nodes.every(node => node.getBoundingClientRect().right <= innerWidth) };
  })()`);
  await evaluate(card);
  await wait(playing('Sonia'), 'first actual voice starts');
  await evaluate('fixtureEndStep(); true');
  await wait(playing('James'), 'immediate next actual voice starts');
  if (process.argv.includes('--baseline')) {
    assert.equal(await evaluate(skip), true, 'baseline holds the skip warning after James starts');
    console.log('REPRODUCED HF2-09 baseline keeps the skip warning after actual audio starts');
    return;
  }
  await delay(450);
  assert.equal(await evaluate(skip), false, 'fast recovery must never publish a skip');
  await evaluate(stop);
  const results = [];
  for (const width of [1440, 390, 360]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: width === 1440 ? 900 : 844, deviceScaleFactor: 1, mobile: width < 1440 });
    const theme = width === 390 ? 'dark' : 'light';
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    await wait(`document.documentElement.classList.contains('${theme}')`, 'fixture theme');
    await evaluate('window.fixtureHoldSpeechText = hf2d.next.text; ' + card);
    await wait(playing('Sonia'), 'first voice before gap');
    const before = await measure();
    await evaluate('fixtureEndStep(); true');
    await wait('Boolean(window.fixtureStartSpeech)', 'next speech queued before actual start');
    await wait(skip, 'debounced skip is visible while waiting');
    assert.equal(await evaluate(`${player}.transport.phase`), 'waiting');
    assert.equal(await evaluate(`${status}.textContent`), 'Skipping unavailable audio…');
    assert.equal(await evaluate(`${readerStatus}.textContent`), 'Skipping unavailable audio…');
    const during = await measure();
    await snap(`skip-waiting-${width}`);
    await evaluate('fixtureStartSpeech(); true');
    await wait(`${playing('James')} && !(${skip}) && ${status}.textContent.includes('James')`, 'actual start clears the notice and restores voice');
    assert.match(await evaluate(`${readerStatus}.textContent`), /James/u);
    if (width === 390) await snap('skip-cleared-390');
    const after = await measure();
    for (const state of [before, during, after]) {
      assert.deepEqual(state.line, ['nowrap', 'nowrap']);
      assert.equal(state.fits, true);
    }
    assert.deepEqual(before.height, during.height);
    assert.deepEqual(before.height, after.height);
    results.push([width, before.height]);
    await evaluate(stop);
  }
  await evaluate(card);
  await wait(playing('Sonia'), 'new case begins with actual audio');
  await evaluate('fixtureEndStep(); true');
  await wait('Boolean(window.fixtureStartSpeech)', 'pending speech before stop');
  await wait(skip, 'notice before pause');
  await evaluate(`document.querySelector('${global} button[aria-label="Pause playback"]').click(); true`);
  await wait(`${player}.transport.phase === 'paused' && !(${skip})`, 'pause clears the transient notice');
  await evaluate(stop);
  await evaluate('fixtureStartSpeech(); true');
  await delay(450);
  assert.equal(await evaluate(`${player}.transport.phase`), 'idle');
  assert.equal(await evaluate(skip), false, 'stale start and timer must remain silent after stop');
  await evaluate('(async () => { await hf2d.activate(hf2d.tail); return true; })()');
  await evaluate(card);
  await wait(playing('Sonia'), 'tail case begins with actual audio');
  await evaluate('fixtureEndStep(); true');
  await wait(`${status}?.textContent.includes('at the end was skipped')`, 'genuine unavailable tail preserved');
  assert.match(await evaluate(`${status}.title`), /at the end was skipped/u);
  assert.equal(await evaluate(`${player}.bookOutcome?.status`), 'partial');
  await evaluate(`fixtureProps('${reader}', 'onPlaySegmentChannel')(hf2d.missing.id, 'text'); true`);
  await wait(`${status}?.textContent.includes('Audio not available.')`, 'single unavailable is still terminal');
  console.log('PASS HF2-09 fast and delayed recovery, actual-start clearance, stale stop, single and tail outcomes; heights [viewport, [global, global slot, Reader slot]]', JSON.stringify(results));
}
