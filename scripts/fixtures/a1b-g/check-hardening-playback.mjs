import assert from 'node:assert/strict';

const player = 'window.__bookQaProps("[data-global-player]", "readPlayer", true).readPlayer()';
const reader = prop => `window.__bookQaProps('[data-text-structured-player]', ${JSON.stringify(prop)}, true).${prop}`;
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';
const q = JSON.stringify;
const real = '[data-text-global-player-controls] button';
const playerButton = label => `[data-global-player] button[aria-label="${label}"]`;

export async function checkBookHardeningPlayback({ evaluate, waitFor, probe, call, workspaceId, bilingual }) {
  const groups = [];
  const pass = message => { groups.push(message); console.log('PASS', message); };
  const click = selector => evaluate(`document.querySelector(${q(selector)}).click()`);
  const control = name => click(playerButton(name));
  const current = () => evaluate(`${player}.nowPlaying`);
  const phase = value => waitFor(`${player}.transport.phase === ${q(value)}`);
  const atSentence = (segmentId, channel = 'text') => `${player}.nowPlaying.segment?.id === ${q(segmentId)}
    && ${player}.nowPlaying.channel === ${q(channel)} && ${player}.transport.phase === 'playing'`;
  const audible = (segmentId, channel) => waitFor(`${atSentence(segmentId, channel)} && ${player}.media?.duration > 0 && !${player}.media.paused`);
  const advance = () => evaluate(`${player}.media.dispatchEvent(new Event('ended'))`);
  const stop = async () => { await control('Stop playback'); await phase('idle'); };
  const playCard = id => click(`[data-text-player-card="${id}"] button[data-text-card-play-compact]`);
  const verifyBytes = digest => probe(`module.normalMediaDigest(${player}.media?.currentSrc, ${q(digest)})`);
  const disabled = label => evaluate(`document.querySelector(${q(playerButton(label))}).disabled`);
  const setResume = value => evaluate(`(() => {
    const field = [...document.querySelectorAll('[data-book-playback-settings] label')].find(label => label.firstChild.textContent.trim() === 'Play after Stop');
    const select = field.querySelector('select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${q(value)});
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);

  const cards = await evaluate(`(() => {
    const state = ${host}.session.getSnapshot();
    return state.blocks.filter(card => card.documentId === ${q(workspaceId)}).sort((a, b) => a.order - b.order)
      .map(card => ({ id: card.id, segments: state.segments.filter(row => row.blockId === card.id).sort((a, b) => a.order - b.order).map(row => row.id) }));
  })()`);
  const [paragraph, scene] = cards;
  await control('Expand player details');
  await waitFor(`document.querySelector(${q(real)})?.getClientRects().length`);
  if (!(await evaluate(`document.querySelector(${q(real)}).textContent.includes('Saved Full')`))) await click(real);
  await waitFor(`document.querySelector(${q(real)}).textContent.includes('Saved Full')`);
  await control('Collapse player details');

  await call('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  let paragraphFallback, offlineId, sceneFull, resumed, restarted, cardEnd, workspaceStart, workspaceReversed;
  try {
    await playCard(paragraph.id);
    await audible(paragraph.segments[0]);
    paragraphFallback = await current();
    assert.equal(paragraphFallback.requestedRepresentation, 'full');
    assert.equal(paragraphFallback.actualRepresentation, 'split');
    assert.equal(paragraphFallback.representationFallback, true);
    assert.equal(paragraphFallback.precision, 'segment');
    assert.equal(paragraphFallback.source, 'generated');
    assert.equal(paragraphFallback.voice, 'en-GB-SoniaNeural');
    assert.equal(paragraphFallback.unit?.ordinal, 1);
    assert(paragraphFallback.timeline?.durationSeconds > 0 && paragraphFallback.timeline?.durationSeconds < 1);
    assert.equal(await verifyBytes(bilingual.splits.find(item => item.pathSuffix.includes('/SC01/SG01_EN_')).digest), true);
    assert.equal(paragraphFallback.scope, 'card');
    assert.equal(await disabled('Previous sentence'), true);
    await control('Pause playback');
    await waitFor(`${player}.nowPlaying.state === 'paused'`);
    const paused = await current();
    assert.equal(paused.segment.id, paragraph.segments[0]);
    await control('Resume playback');
    await audible(paragraph.segments[0]);
    assert.equal((await current()).sessionId, paused.sessionId);
    await advance();
    await audible(paragraph.segments[1]);
    await stop();
    assert.equal(await evaluate(`${player}.transport.ready.segmentId`), paragraph.segments[1]);
    await control('Start playback');
    await audible(paragraph.segments[1]);
    resumed = await current();
    assert.equal(resumed.actualRepresentation, 'split');
    assert.equal(resumed.scope, 'card');
    assert.equal(await verifyBytes(bilingual.splits.find(item => item.pathSuffix.includes('/SC01/SG02_EN_')).digest), true);
    await stop();
    await setResume('restart');
    await waitFor(`${player}.transport.ready.cardId === ${q(paragraph.id)} && ${player}.transport.ready.representation === 'full'`);
    await control('Start playback');
    await audible(paragraph.segments[0]);
    restarted = await current();
    assert.equal(restarted.scope, 'card');
    assert.equal(await disabled('Previous sentence'), true);
    for (const id of paragraph.segments.slice(1)) {
      await control('Next sentence');
      await waitFor(atSentence(id));
    }
    cardEnd = await current();
    assert.equal(cardEnd.scope, 'card');
    assert.equal(await disabled('Next sentence'), true);
    await control('Next sentence');
    assert.equal((await current()).card.id, paragraph.id);
    await stop();
    await setResume('continue');
    pass('Offline Card Continue replays the last exact Split, Restart replays the original start, and navigation stops at Card boundaries');

    await click('[data-text-structured-player] button[title="Play Workspace from start"]');
    await audible(paragraph.segments[0]);
    workspaceStart = await current();
    assert.equal(workspaceStart.scope, 'document');
    for (const id of paragraph.segments.slice(1)) {
      await control('Next sentence');
      await waitFor(atSentence(id));
    }
    assert.equal(await disabled('Next sentence'), false);
    await control('Next sentence');
    await waitFor(`${player}.nowPlaying.heading?.slot === 'heading' && ${player}.nowPlaying.card?.id === ${q(scene.id)} && ${player}.transport.phase === 'playing'`);
    await evaluate('window.speechSynthesis.finish()');
    await waitFor(`${player}.nowPlaying.card?.id === ${q(scene.id)} && ${player}.nowPlaying.actualRepresentation === 'full'
      && ${player}.transport.phase === 'playing' && ${player}.media?.duration > 0`);
    sceneFull = await current();
    assert.equal(sceneFull.scope, 'document');
    assert.equal(sceneFull.source, 'full-artifact');
    assert.equal(sceneFull.precision, 'card');
    assert.equal(sceneFull.segment, null);
    assert.equal(sceneFull.unit, null);
    assert.equal(await verifyBytes(bilingual.wavs.find(item => item.pathSuffix.endsWith('/Full_Card/EN_DERIVED_MULTI-SPEAKER.wav')).digest), true);
    await control('Previous card');
    await waitFor(`${player}.nowPlaying.heading?.slot === 'heading' && ${player}.nowPlaying.card?.id === ${q(scene.id)} && ${player}.transport.phase === 'playing'`);
    await control('Previous sentence');
    await waitFor(atSentence(paragraph.segments.at(-1)));
    workspaceReversed = await current();
    assert.equal(workspaceReversed.scope, 'document');
    assert.equal(workspaceReversed.card.id, paragraph.id);
    await stop();
    pass('Explicit offline Play All navigates across Cards and verifies the trusted Full Conversation WAV');

    await evaluate(`${reader('onStartFromSegment')}(${q(paragraph.segments[2])})`);
    await audible(paragraph.segments[2]);
    const startFrom = await current();
    assert.equal(startFrom.requestedRepresentation, 'full');
    assert.equal(startFrom.actualRepresentation, 'split');
    assert.equal(startFrom.boundary, 'document');
    await stop();

    await evaluate(`${reader('onPlaySegment')}(${q(scene.segments[3])}, 'meaning')`);
    await audible(scene.segments[3], 'meaning');
    offlineId = await current();
    assert.equal(offlineId.speaker?.name, 'Ticket Officer');
    assert.equal(offlineId.unit?.ordinal, 2);
    assert.equal(offlineId.voice, 'id-ID-GadisNeural');
    assert.equal(offlineId.scope, 'segment');
    assert.equal(await verifyBytes(bilingual.splits.find(item => item.pathSuffix.includes('/T02_Ticket_Officer/SG01_ID_')).digest), true);
    await advance();
    await waitFor(`${player}.nowPlaying.state === 'idle'`);
  } finally {
    await call('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  }
  pass('Offline From Here retains its Workspace boundary and individual ID playback verifies exact Split bytes and Speaker ownership');
  return { groups, paragraphFallback, resumed, restarted, cardEnd, workspaceStart, workspaceReversed, offlineId, sceneFull };
}
