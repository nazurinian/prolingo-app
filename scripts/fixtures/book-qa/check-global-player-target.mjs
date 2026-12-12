import assert from 'node:assert/strict';

export async function checkGlobalPlayerTarget({ evaluate, wait, call }) {
  const root = '[data-global-player]';
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async selector => {
    await wait(`${q(selector)} && !${q(selector)}.disabled`, selector);
    await evaluate(`${q(selector)}.click(); true`);
  };
  const control = label => click(`${root} button[aria-label="${label}"]`);
  const phase = name => wait(`${q(root)}.dataset.playerPhase === '${name}'`, name);
  const held = () => wait('Boolean(window.fixtureStartSpeech)', 'queued speech awaiting its start event');
  const play = () => evaluate('fixtureStartSpeech(); true');
  const state = () => evaluate('targetState()');
  const sourceFree = result => {
    assert.equal(result.mediaLabel, null);
    assert.equal(result.sourceDetail, null);
    assert.equal(result.voiceDetail, null);
    assert.equal(result.media, false);
    assert.doesNotMatch(result.info, /Browser TTS|Sonia|Gadis/u);
  };

  const card = await evaluate(`(() => {
    const tree = fixtureProps('[data-text-structured-player]', 'documentTree');
    const card = tree.blocks.find(block => block.blockType === 'paragraph');
    const [first, second] = card.segments;
    const other = [...document.querySelectorAll('[data-book-qa-workspace-item]')].find(node => node.dataset.bookQaWorkspaceItem !== tree.id);
    window.targetFixture = { tree, card, first, second, other: other.dataset.bookQaWorkspaceItem };
    window.fixtureSpeechDuration = 60000;
    window.targetState = () => {
      const { nowPlaying, media } = fixtureProps('${root}', 'readPlayer')();
      const root = ${q(root)};
      return { phase: root.dataset.playerPhase, title: root.querySelector('[data-player-title]').textContent.trim(),
        context: root.querySelector('[data-player-context]').textContent.trim(), badge: root.querySelector('[data-player-status]').textContent.trim(),
        height: root.querySelector('[data-player-context]').getBoundingClientRect().height,
        info: root.querySelector('[data-player-book-status]').textContent.trim(),
        mediaLabel: root.querySelector('[data-player-media-label]')?.dataset.playerMediaLabel ?? null, media: Boolean(media),
        sourceDetail: root.querySelector('[data-player-detail="Source"]')?.textContent ?? null,
        voiceDetail: root.querySelector('[data-player-detail="Voice"]')?.textContent ?? null,
        evidence: { sessionId: nowPlaying.sessionId, target: nowPlaying.segment?.id ?? null, source: nowPlaying.source, channel: nowPlaying.channel } };
    };
    return { id: card.id, first: first.id, second: second.id, title: tree.title, other: targetFixture.other };
  })()`);
  await click('[data-book-open-player-settings]');
  const settings = '[role="dialog"][aria-label="Book Player Settings"]';
  await wait(`Boolean(${q(settings)})`, 'Book Player Settings');
  await evaluate(`(() => {
    const panel = ${q(settings)};
    const field = (root, label) => [...root.querySelectorAll('label')].find(node => node.firstChild.textContent.trim() === label).querySelector('select');
    setControlValue(field(panel, 'Requested audio representation'), 'split');
    setControlValue(field(panel, 'Play after Stop'), 'continue');
    setControlValue(field(panel, 'Channel Delay'), '1200');
    const card = [...panel.querySelectorAll('fieldset')].find(node => node.querySelector(':scope > legend')?.textContent === 'Manual Card');
    setControlValue(field(card, 'Channel sequence'), 'text-meaning');
    [...panel.querySelectorAll('button')].find(button => button.textContent.trim() === 'Close').click();
    return true;
  })()`);
  await wait(`!${q(settings)}`, 'settings closed');
  await click(`[data-text-player-card="${card.id}"] [data-text-card-play-compact]`);
  await phase('playing');
  // A card may lead with an enabled heading. Get the first authored sentence onto the real resume cursor.
  for (let index = 0; index < 4 && (await state()).evidence.target !== card.first; index++) {
    await evaluate('fixtureEndStep(); true');
    await wait(`${q(root)}.dataset.playerPhase === 'playing'`, 'advance within Card');
  }
  assert.equal((await state()).evidence.target, card.first);
  await control('Stop playback');
  await phase('idle');
  const ready = await state();
  assert.match(ready.context, /^Ready · .*SG1\/.* · EN$/u);
  const readyPosition = ready.context.slice('Ready · '.length);
  await evaluate(`(() => {
    window.fixtureHoldSpeechText = targetFixture.first.text;
    window.targetTrace = [];
    const observer = new MutationObserver(() => targetTrace.push(targetState()));
    observer.observe(${q(root)}, { subtree: true, attributes: true, childList: true, characterData: true });
    window.stopTargetTrace = () => observer.disconnect();
    return true;
  })()`);
  await control('Start playback');
  await held();
  await phase('waiting');
  const waiting = await state();
  assert.equal(waiting.context, `Target · ${readyPosition}`);
  assert.equal(waiting.badge, 'Waiting');
  assert.equal(waiting.height, ready.height);
  assert.equal(waiting.evidence.source, null);
  sourceFree(waiting);
  const trace = (await evaluate('stopTargetTrace(); targetTrace')).filter(row => ['pending', 'waiting'].includes(row.phase));
  assert.ok(trace.some(row => row.phase === 'pending'));
  assert.ok(trace.every(row => row.context === waiting.context && row.mediaLabel === null));

  await play();
  await phase('playing');
  const first = await state();
  assert.equal(first.evidence.target, card.first);
  assert.match(first.mediaLabel, /EN.*Browser TTS/u);
  await control('Expand player details');
  await evaluate('window.fixtureHoldSpeechText = targetFixture.first.meaning; fixtureEndStep(); true');
  await wait(`targetState().phase === 'waiting' && targetState().context.endsWith(' · ID')`, 'ID target during the configured channel delay');
  assert.equal(await evaluate('Boolean(window.fixtureStartSpeech)'), false, 'target is shown before the next utterance is queued');
  await held();
  const secondChannel = await state();
  assert.equal(secondChannel.context, waiting.context.replace(/EN$/u, 'ID'));
  assert.deepEqual(secondChannel.evidence, first.evidence, 'retained evidence still belongs to the last audible step');
  sourceFree(secondChannel);
  await control('Pause playback');
  await phase('paused');
  assert.equal((await state()).context, secondChannel.context);
  assert.equal((await state()).info, 'Paused');
  sourceFree(await state());
  await control('Resume playback');
  await phase('waiting');
  assert.equal((await state()).context, secondChannel.context);
  await play();
  await phase('playing');
  const meaning = await state();
  assert.equal(meaning.evidence.sessionId, first.evidence.sessionId);
  assert.equal(meaning.evidence.channel, 'meaning');
  assert.match(meaning.mediaLabel, /ID.*Browser TTS/u);
  await control('Pause playback');
  await phase('paused');
  assert.equal((await state()).mediaLabel, meaning.mediaLabel);
  await control('Resume playback');
  await phase('playing');
  await control('Collapse player details');

  await call('Emulation.setDeviceMetricsOverride', { width: 360, height: 844, deviceScaleFactor: 1, mobile: true });
  await wait('innerWidth === 360', '360px viewport');
  await evaluate('window.fixtureHoldSpeechText = targetFixture.second.text; true');
  await control('Next sentence');
  await held();
  await phase('waiting');
  const next = await state();
  assert.match(next.context, /^Target · .*SG2\/.* · EN$/u);
  sourceFree(next);
  await evaluate('window.obsoleteStart = fixtureStartSpeech; window.fixtureStartSpeech = undefined; window.fixtureHoldSpeechText = targetFixture.first.meaning; true');
  await control('Previous sentence');
  await held();
  await phase('waiting');
  assert.equal((await state()).context, secondChannel.context);
  assert.equal((await state()).height, next.height);
  await evaluate(`(() => {
    const start = fixtureStartSpeech;
    obsoleteStart();
    window.fixtureStartSpeech = start;
    return true;
  })()`);
  const afterLateStart = await state();
  assert.equal(afterLateStart.phase, 'waiting');
  assert.equal(afterLateStart.context, secondChannel.context);
  assert.deepEqual(afterLateStart.evidence, meaning.evidence);
  sourceFree(afterLateStart);

  await click(`[data-book-qa-workspace-item="${card.other}"]`);
  await wait(`fixtureProps('[data-text-structured-player]', 'documentTree')?.id === ${JSON.stringify(card.other)}`, 'another Book is visible');
  assert.equal((await state()).title, card.title, 'the Global Player still follows the owning Book');
  assert.equal((await state()).context, secondChannel.context);
  await play();
  await phase('playing');
  assert.equal((await state()).evidence.target, card.first);
  assert.equal((await state()).evidence.channel, 'meaning');
  assert.equal((await state()).evidence.sessionId, meaning.evidence.sessionId);
  await control('Stop playback');
  await phase('idle');
  assert.doesNotMatch((await state()).context, /SG1\//u);
  console.log('PASS Global Player target continuity from Ready through Waiting, pause/resume, Next/Previous, late audio start, and cross-Book browsing at 360px');
}
