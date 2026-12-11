import { audioStudio, generationError, studioProp } from '../book-qa/audio-studio-controls.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const name = 'prolingo_text_library_d3b_qa_a1b_body_audio';
export const bodyAuditLibraries = { [name]: 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(name).digest('hex') };
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection").bookQaConnection';
const reader = prop => `window.__bookQaProps('[data-text-structured-player]', ${JSON.stringify(prop)}, true).${prop}`;
const player = 'window.__bookQaProps("[data-global-player]", "readPlayer", true).readPlayer()';
const q = JSON.stringify;

export async function checkBookBodyAudio({ evaluate, navigate, waitFor, probe, chooseOptIn, clickButton, uatOrigin, call, bodyRequests }) {
  const studio = audioStudio({ evaluate, waitFor });
  const groups = [];
  const pass = label => { groups.push(label); console.log('PASS', label); };
  const change = (selector, value) => evaluate(`(() => {
    const input = document.querySelector(${JSON.stringify(selector)});
    if (!input) throw new Error('Missing ' + ${JSON.stringify(selector)});
    const prototype = input.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  })()`);
  const setRenderProfile = async (rate, pitch = 0) => {
    await studio.globalAudio({ field: 'render', value: { rate, pitch } });
    await studio.close();
  };
  const begin = async (scope, cardId, reps = ['split']) => {
    await studio.draftGeneration({ scope, cardId, reps });
    await studio.confirm();
  };
  const generate = async (scope, cardId, reps = ['split'], count = null) => {
    await begin(scope, cardId, reps);
    const status = await studio.generationDone();
    assert.match(status, count === null ? /committed/u : new RegExp(count + ' recordings? committed'));
    await studio.close();
  };
  const verify = async cardId => {
    await studio.open('workspace');
    const report = await evaluate(`${host}.audio.verifyCoverage({
      workspaceId: ${host}.session.getState().view.selection.workspaceId, cardId: ${q(cardId)},
      preferences: ${studioProp('optionsFor')}('text').preferences })`);
    assert(report.groups.some(row => row.channel === 'text' && row.statuses.ready > 0));
    await studio.close();
  };
  const connect = async seed => {
    await navigate(uatOrigin, '/?qa=book-qa&db=' + name);
    await waitFor(`location.search.includes(${JSON.stringify(name)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
    await chooseOptIn();
    const fixture = seed ? await probe(`module.seedAudioLibrary(${JSON.stringify(name)})`) : null;
    await clickButton('Load / Connect existing v2 library');
    await studio.connected();
    return fixture;
  };
  const transport = async name => evaluate(`document.querySelector('[data-global-player] button[aria-label="${name}"]').click()`);
  const playCardEn = async card => {
    // Classic uses Manual Card English by default. Select the actual control to
    // avoid invoking an alternate React tree's stale representation closure.
    const action = `document.querySelector(${JSON.stringify('[data-text-player-card="' + card + '"] button[data-text-card-play-compact]')})`;
    await waitFor(`${action}?.getAttribute('data-reader-playback-action') === 'play'`);
    await evaluate(`${action}.click()`);
  };
  const setRepresentation = async mode => {
    const saved = `document.querySelector('[data-text-global-player-controls] button')`;
    const label = mode === 'full' ? 'Saved Full' : 'Saved Split';
    await transport('Expand player details');
    await waitFor(`${saved}?.getClientRects().length`);
    if (await evaluate(`${saved}.textContent.trim()`) !== label) await evaluate(`${saved}.click()`);
    await waitFor(`${saved}.textContent.trim() === ${JSON.stringify(label)}`);
    await transport('Collapse player details');
  };
  const recorded = async precision => {
    try { await waitFor(`${player}.nowPlaying.precision === "${precision}" && ${player}.media?.duration > 0`); }
    catch (error) {
      const observed = await evaluate(`({ nowPlaying: ${player}.nowPlaying, representation: ${reader('playbackRepresentationMode')}, speech: window.__bookQaSpeech.slice(-5) })`);
      throw new Error(`Expected recorded ${precision}: ${JSON.stringify(observed)}`, { cause: error });
    }
  };

  const fixture = await connect(true);
  await studio.headingToggle('Read', 'Conversation Scene Heading', false);
  const originalNetworkCount = bodyRequests.length;
  assert.equal(await probe(`module.exerciseBookBodyEntryChecks(${host})`), true);
  assert.equal(bodyRequests.length, originalNetworkCount, 'Valid provisional bytes should avoid any synthesis');
  pass('Valid provisional reuse, exact-digest repair for corrupt and missing bytes, and failed cold recovery fence');
  const workspaces = fixture.documents;
  const bodyCards = await evaluate(`${host}.session.getSnapshot().blocks.filter(block => block.documentId === ${JSON.stringify(workspaces[0])}).map(block => ({ id: block.id, type: block.blockType }))`);
  const paragraph = bodyCards.find(card => card.type === 'paragraph').id;
  const scene = bodyCards.find(card => card.type === 'conversation').id;

  await studio.saveVoice({ edge: 'en-GB-RyanNeural', browser: 'Fixture EN' });
  await generate('sentence', paragraph, ['split'], 1);
  await transport('Start playback');
  await recorded('segment');
  await transport('Pause playback');
  const playing = await evaluate(`${player}.nowPlaying`);
  assert.equal(playing.voice, 'en-GB-RyanNeural');
  assert.equal(playing.source, 'generated');
  assert.equal(playing.channel, 'text');
  assert(playing.timeline.seekable);
  assert(await evaluate('navigator.mediaSession.metadata?.title?.length > 0'));
  await change('[data-app-header] select', workspaces[1]);
  await waitFor(`${host}.session.getState().view.selection.workspaceId === ${JSON.stringify(workspaces[1])}`);
  assert.equal(await evaluate(`${player}.nowPlaying.workspace.id`), workspaces[0]);
  const editor = await studio.workspaceEditor();
  const reset = editor + ' [data-book-qa-scope-reset="text"]';
  const resetDisabled = () => evaluate(`document.querySelector(${q(reset)}).disabled`);
  assert.equal(await resetDisabled(), true);
  await evaluate(`(() => {
    const range = document.querySelector(${q(editor + ' input[type=range]')});
    range.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(range, '1.2');
    range.dispatchEvent(new Event('input', { bubbles: true }));
    range.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    range.blur();
  })()`);
  await waitFor(`!document.querySelector(${q(reset)}).disabled`);
  await studio.click(reset);
  await waitFor(`document.querySelector(${q(reset)}).disabled && !${host}.session.getState().pending`);
  assert.equal(await resetDisabled(), true);
  await studio.close();
  assert.equal(await evaluate(`${player}.nowPlaying.sessionId`), playing.sessionId);
  await transport('Resume playback');
  await transport('Stop playback');
  await change('[data-app-header] select', workspaces[0]);
  let narrator = await studio.workspaceEditor();
  assert.equal(await evaluate(`document.querySelector(${q(narrator + ' select[aria-label$="Edge Generation Voice"]')}).value`), 'en-GB-RyanNeural');
  await studio.close();
  pass('Actual scoped Split playback, Media Session, pause/resume and ownership across navigation and reset');

  await setRenderProfile(12);
  await generate('sentence', paragraph, ['split'], 1);
  await setRenderProfile(12, 4);
  await generate('sentence', paragraph, ['split'], 1);
  const sameVoice = await evaluate(`${host}.session.getSnapshot().audioVariants.find(row => row.segmentId === ${JSON.stringify(fixture.segmentId)} && row.voiceId === 'en-GB-RyanNeural')`);
  assert.equal(Object.keys(sameVoice.metadata.bookAudioRenderReferencesV1).length, 3);
  await setRenderProfile(12);
  await generate('card', paragraph, ['full-paragraph'], 1);
  await setRepresentation('full');
  await playCardEn(paragraph);
  await recorded('card');
  const full = await evaluate(`${player}.nowPlaying`);
  assert.equal(full.actualRepresentation, 'full');
  assert.equal(full.segment, null);
  assert.equal(full.voice, 'en-GB-RyanNeural');
  await transport('Stop playback');
  pass('Actual untimed Full Paragraph playback and same-voice alternate RF retention');

  await setRepresentation('split');
  await generate('card', paragraph);
  const sentences = await evaluate(`${host}.session.getSnapshot().segments.filter(row => row.blockId === ${JSON.stringify(paragraph)}).map(row => row.id)`);
  await evaluate(`${reader('onPlaySegment')}(${JSON.stringify(sentences[0])}, 'text')`);
  await recorded('segment');
  assert.equal(await evaluate(`${player}.nowPlaying.scope`), 'segment');
  await transport('Stop playback');
  await evaluate(`${reader('onPlayContinueFromSegment')}(${JSON.stringify(sentences[0])}, { scope: 'card' })`);
  await recorded('segment');
  assert.equal(await evaluate(`${player}.nowPlaying.boundary`), 'card');
  await transport('Stop playback');
  await evaluate(`${reader('onStartFromSegment')}(${JSON.stringify(sentences[0])})`);
  await recorded('segment');
  assert.equal(await evaluate(`${player}.nowPlaying.boundary`), 'document');
  await transport('Next sentence');
  await waitFor(`${player}.nowPlaying.segment?.id === ${JSON.stringify(sentences[1])}`);
  await transport('Previous sentence');
  await waitFor(`${player}.nowPlaying.segment?.id === ${JSON.stringify(sentences[0])}`);
  await transport('Stop playback');
  pass('Recorded Single, Continue and Start From Here use the existing bounded transport');

  await setRepresentation('full');

  const speaker = await evaluate(`${host}.session.getState().view.workspace.speakers[0].id`);
  await studio.saveVoice({ speaker, edge: 'en-GB-LibbyNeural' });
  await studio.open('workspace');
  // Studio can plan prerequisites; the original explicit composition fence is a native invariant.
  assert.equal(await probe(`module.checkLegacyCompositionPrerequisite(${host}, ${q(scene)}, ${studioProp('optionsFor')}('text'))`), 'INVALID_AUDIO_COMPOSITION');
  await studio.close();
  await playCardEn(scene);
  await waitFor(`${player}.nowPlaying.card?.id === ${JSON.stringify(scene)} && ${player}.nowPlaying.source === 'tts'`);
  await transport('Stop playback');
  await generate('card', scene);
  const beforeCompose = bodyRequests.length;
  await generate('card', scene, ['full-conversation']);
  assert.equal(bodyRequests.length, beforeCompose, 'Scene Full should compose verified Split bytes without provider synthesis');
  const composition = await evaluate(`${host}.session.getSnapshot().blocks.find(row => row.id === ${JSON.stringify(scene)}).metadata.fullAudioArtifactsV1.artifacts.find(item => item.descriptor.engine === 'derived')`);
  assert.equal(composition.metadata.bookAudioTrustedCompositionV1, true);
  assert.equal(composition.metadata.bookAudioBinaryV1.sampleRate, 48_000);
  await playCardEn(scene);
  await recorded('card');
  assert.equal(await evaluate(`${player}.media.playbackRate`), 1);
  assert.equal(await evaluate(`${player}.nowPlaying.segment`), null);
  await transport('Stop playback');
  pass('Incomplete Conversation falls back to TTS, then plays trusted composed 48 kHz Full');

  await setRenderProfile(13);
  await begin('sentence', paragraph);
  await waitFor(`${generationError} === 'FIXTURE_RENDER_REJECTED'`);
  await setRenderProfile(14);
  await begin('sentence', paragraph);
  await studio.click('[data-book-qa-cancel-generate]');
  await waitFor(`${generationError} === 'AUDIO_CANCELLED'`);
  await setRenderProfile(15);
  const beforeStale = bodyRequests.length;
  await begin('sentence', paragraph);
  for (let attempt = 0; attempt < 40 && bodyRequests.length === beforeStale; attempt++) await new Promise(resolve => setTimeout(resolve, 20));
  assert(bodyRequests.length > beforeStale);
  assert((await probe(`module.executeExternal(${JSON.stringify(name)}, {}, {type:'collection.create',payload:{title:'External writer'}})`)).ok);
  await waitFor(`${generationError} === 'STALE_RESULT'`);
  await evaluate(`${host}.refresh()`);
  pass('Controlled provider failure, cancellation and stale authoritative generation reject without replay');

  await connect(false);
  narrator = await studio.workspaceEditor();
  assert.equal(await evaluate(`document.querySelector(${q(narrator + ' select[aria-label$="Edge Generation Voice"]')}).value`), 'en-GB-RyanNeural');
  await studio.close();
  await setRenderProfile(12, 4);
  await verify(paragraph);
  await setRenderProfile(12);
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await waitFor('window.innerWidth === 390');
  await studio.open('library');
  await waitFor('document.querySelector("[data-book-qa-preview-generate]").getClientRects().length');
  await verify(paragraph);
  await studio.open('workspace');
  await studio.click('[data-book-qa-reset-narrator]');
  await waitFor('document.querySelector("[data-book-qa-reset-narrator]").disabled');
  await studio.close();
  const afterReset = await evaluate(`${host}.session.getSnapshot().audioVariants.find(row => row.id === ${JSON.stringify(sameVoice.id)})`);
  assert.equal(afterReset.uid, sameVoice.uid);
  assert.deepEqual(afterReset.metadata.bookAudioRenderReferencesV1, sameVoice.metadata.bookAudioRenderReferencesV1);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 920, deviceScaleFactor: 1, mobile: false });
  pass('Reconnect and mobile profile reset preserve the stable variant and all rate/pitch references');
  return { groups, controlledRequests: bodyRequests.length };
}
