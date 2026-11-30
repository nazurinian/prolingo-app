import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { core2Library } from './a4-core2-browser-probe.js';
import { audioStudio, studioProp } from './audio-studio-controls.mjs';

export const core2Libraries = { [core2Library]: 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(core2Library).digest('hex') };
const q = JSON.stringify;
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';
const player = 'window.__bookQaProps("[data-global-player]", "readPlayer", true).readPlayer()';
const reader = prop => `window.__bookQaProps('[data-text-structured-player]', '${prop}', true).${prop}`;
const indicator = '[data-book-qa-indicator]';

export async function checkBookQaCore2({ evaluate, waitFor, navigate, chooseOptIn, clickButton, probe, uatOrigin }) {
  const studio = audioStudio({ evaluate, waitFor });
  const checks = [];
  const pass = label => { checks.push(label); console.log('PASS', label); };
  const connect = async action => {
    await navigate(uatOrigin, '/?qa=book-qa&db=' + core2Library);
    await waitFor(`location.search.includes(${q(core2Library)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
    await chooseOptIn();
    await clickButton(action);
    await waitFor(`document.querySelector(${q(indicator)}) && document.querySelector('[data-text-structured-player]')`);
  };
  const control = label => evaluate(`document.querySelector(${q('[data-global-player] button[aria-label="' + label + '"]')}).click(); true`);
  const phase = value => waitFor(`${player}.transport.phase === ${q(value)}`);
  const stop = async () => { await control('Stop playback'); await phase('idle'); };
  const now = () => evaluate(`${player}.nowPlaying`);
  const awaitUnit = (unit, channel = 'text') => waitFor(`${player}.nowPlaying.precision === 'unit' && ${player}.nowPlaying.unit?.id === ${q(unit.id)}
    && ${player}.nowPlaying.channel === ${q(channel)} && ${player}.media?.duration > 0`);
  const awaitSentence = (item, source) => waitFor(`${player}.nowPlaying.precision === 'segment' && ${player}.nowPlaying.segment?.id === ${q(item.id)}
    ${source ? `&& ${player}.nowPlaying.source === ${q(source)}` : ''}`);
  const playUnit = (card, unit) => evaluate(`${reader('onPlayUnit')}(${q({ blockId: card.id, unitId: unit.id })}); true`);
  const representation = async value => {
    await evaluate(`${reader('onPlaybackRepresentationModeChange')}(${q(value)}); true`);
    await waitFor(`${reader('playbackRepresentationMode')} === ${q(value)}`);
  };
  const sequence = value => evaluate(`${reader('onPlaybackChannelModeChange')}(${q(value)}); true`);
  const view = workspace => evaluate(`(() => {
    const select = document.querySelector('[data-app-header] select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${q(workspace)});
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  const refresh = () => evaluate(`window.__bookQaProps(${q(indicator)}, "onBookQaRefresh", true).onBookQaRefresh()`);
  const sourceMode = async (mode, rate = 0) => {
    await studio.globalAudio({ field: 'source', value: mode }, { field: 'render', value: { rate, pitch: 0 } });
    await waitFor(`${studioProp('optionsFor')}('text').audioSourceMode === ${q(mode)} && ${studioProp('optionsFor')}('text').preferences.edgeRate === ${rate}`);
    await studio.close();
  };
  const set = (card, changes) => probe(`module.core2SetCard(${host}, ${q(card.id)}, ${q(changes)})`);
  const status = (card, unit, mode, channels = ['text']) =>
    probe(`module.core2Eligibility(${host}, ${q(card.id)}, ${q(unit.id)}, ${q(mode)}, ${q(channels)})`);
  const assetSnapshot = () => evaluate(`JSON.stringify({ variants: ${host}.session.getSnapshot().audioVariants,
    full: ${host}.session.getSnapshot().blocks.map(row => row.metadata.fullAudioArtifactsV1 ?? null) })`);

  await connect('Initialize A2 demo library');
  const { doc, paragraph, scene, section, laterSection, turn, other } = await probe(`module.core2Model(${host})`);
  const seeded = await probe(`module.core2Seed(${host})`);
  const [base, fast, pitched, ana] = seeded.profiles;
  const originalAssets = await assetSnapshot();
  const [first, second] = section.segments;
  await probe('module.core2ObserveDecoder()');
  await representation('full');
  await set(paragraph, [{ channel: 'text', values: { playbackRate: 0.9, playbackPriority: [fast, base] } }]);
  const eligibility = await status(paragraph, section, 'local-first', ['text', 'meaning']);
  assert.equal(eligibility.rows[0].runtime.rate, 0.9);
  assert.equal(eligibility.rows[0].runtime.inputs[0].fingerprint, seeded.alternate[0].fingerprint);
  assert.equal(eligibility.rows[0].listeningZip.status, 'unsupported-unit-rate');
  assert.equal(eligibility.rows[1].runtime.status, 'eligible');
  assert.equal(await evaluate('window.core2Observer.decodes'), 0);
  await playUnit(paragraph, section);
  await awaitUnit(section);
  const firstPlayback = await now();
  assert.equal(firstPlayback.segment, null);
  assert.equal(firstPlayback.source, 'unit-composition');
  assert.equal(firstPlayback.actualRepresentation, 'full-unit');
  assert.equal(firstPlayback.voice, null);
  assert.equal(firstPlayback.recordingProfiles.length, 2);
  assert.match(await evaluate('navigator.mediaSession.metadata.title'), /SC1.*Full/);
  assert(firstPlayback.timeline?.durationSeconds > 0);
  const wave = await probe(`module.core2WaveEvidence(${player}.media)`);
  assert.deepEqual([wave.mimeType, wave.format, wave.channels, wave.sampleRate, wave.bits, wave.listeningSpeed], ['audio/wav', 1, 1, 48000, 16, 0.9]);
  assert.equal(wave.duration, firstPlayback.timeline.durationSeconds);
  assert.equal(await evaluate(`${player}.transport.canPrevious || ${player}.transport.canNext`), false);
  await control('Pause playback');
  await phase('paused');
  const firstUrl = await evaluate(`${player}.media.src`);
  assert.equal(await evaluate(`window.core2Observer.revoke.includes(${q(firstUrl)})`), false);
  await control('Resume playback');
  await phase('playing');
  await stop();
  await waitFor(`window.core2Observer.revoke.includes(${q(firstUrl)})`);
  pass('Native 48 kHz mono PCM16 Section at 0.9×, truthful composite profiles and acquired media timeline');

  const decodeCount = await evaluate('window.core2Observer.decodes');
  await set(paragraph, [{ channel: 'text', values: { playbackRate: 1.2 } }]);
  await playUnit(paragraph, section);
  await awaitUnit(section);
  assert.equal((await now()).rate, 1.2);
  assert.equal(await evaluate('window.core2Observer.decodes'), decodeCount);
  const pausedUrl = await evaluate(`${player}.media.src`);
  await control('Pause playback');
  await phase('paused');
  await refresh();
  assert.equal(await evaluate(`window.core2Observer.revoke.includes(${q(pausedUrl)})`), false);
  assert.equal(await evaluate(`fetch(${q(pausedUrl)}).then(response => response.ok)`), true);
  await control('Resume playback');
  await phase('playing');
  await stop();
  await waitFor(`window.core2Observer.revoke.includes(${q(pausedUrl)})`);
  assert.equal(await assetSnapshot(), originalAssets);
  pass('Persisted speed-only edit reuses WAV, paused lease survives Refresh and Stop releases its URL');

  await set(scene, [{ channel: 'text', speakerId: turn.speakerId, values: { playbackRate: 0.9 } }]);
  await playUnit(scene, turn);
  await awaitUnit(turn);
  const turnPlayback = await now();
  assert.equal(turnPlayback.card.id, scene.id);
  assert.equal(turnPlayback.unit.kind, 'turn');
  assert.equal(turnPlayback.speaker.id, turn.speakerId);
  assert.equal(turnPlayback.speaker.name, turn.speaker);
  assert.equal(turnPlayback.rate, 0.9);
  await stop();
  pass('Conversation Turn owns its actual registered Speaker and uniform selected rate');

  await sequence('text-meaning');
  await playUnit(paragraph, section);
  await awaitUnit(section);
  await evaluate(`${player}.media.currentTime = ${player}.media.duration - 0.02; true`);
  await awaitUnit(section, 'meaning');
  assert.equal((await now()).rate, 1);
  await stop();
  assert.equal(await evaluate(`${player}.transport.ready.channel`), 'meaning');
  await control('Start playback');
  await awaitUnit(section, 'meaning');
  await stop();
  await evaluate("document.querySelector('[data-book-playback-settings] summary').click(); true");
  await evaluate(`(() => {
    const select = [...document.querySelectorAll('[data-book-playback-settings] label')].find(label => label.firstChild.textContent.trim() === 'Play after Stop').querySelector('select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'restart');
    select.dispatchEvent(new Event('change', { bubbles: true })); return true;
  })()`);
  await waitFor(`${player}.transport.ready.channel === 'text'`);
  await control('Start playback');
  await awaitUnit(section);
  await stop();
  await sequence('text-only');
  const last = section.segments.at(-1);
  await evaluate(`${reader('onPlayContinueFromSegment')}(${q(last.id)}, { scope: 'card' }); true`);
  await awaitSentence(last, 'generated');
  await control('Next sentence');
  await awaitUnit(laterSection);
  assert.equal(await evaluate(`${player}.transport.canNext`), false);
  await control('Previous audio step');
  await awaitSentence(last, 'generated');
  await stop();
  pass('EN→ID Continue, Restart to EN and bounded Next/Previous across a Split suffix and Full Section');

  await set(paragraph, [{ channel: 'text', values: { playbackPriority: [pitched, base], localProfile: ana } }]);
  assert.equal((await status(paragraph, section, 'local-first')).rows[0].runtime.inputs[0].fingerprint, seeded.alternate[1].fingerprint);
  await probe(`module.core2Corrupt(${host}, ${q(seeded.en[1].fingerprint)})`);
  const broken = (await status(paragraph, section, 'local-first')).rows[0].runtime;
  assert.deepEqual([broken.status, broken.reason], ['unavailable-recording', 'corrupt']);
  await playUnit(paragraph, section);
  await awaitSentence(first, 'generated');
  assert.equal((await now()).representationFallback, true);
  await evaluate(`${player}.media.currentTime = ${player}.media.duration - 0.02; true`);
  await awaitSentence(second, 'tts');
  await stop();
  assert.equal((await probe(`module.core2Repair(${host}, ${q(seeded.en[1])})`)).status, 'repaired');
  await sourceMode('custom-local');
  await playUnit(paragraph, section);
  await awaitSentence(first, 'generated');
  assert.equal((await now()).voice, ana.voiceId);
  await evaluate(`${player}.media.currentTime = ${player}.media.duration - 0.02; true`);
  await awaitSentence(second, 'tts');
  await stop();
  await sourceMode('tts-only');
  const beforeTtsOnly = await evaluate('window.core2Observer.decodes');
  await playUnit(paragraph, section);
  await awaitSentence(first, 'tts');
  assert.equal(await evaluate('window.core2Observer.decodes'), beforeTtsOnly);
  await stop();
  await sourceMode('local-first');
  pass('Corrupt or missing pinned input uses verified Split then actual TTS, and TTS Only bypasses composition');

  await refresh();
  await evaluate('window.core2Observer.rejectNext = true; true');
  await playUnit(paragraph, section);
  await awaitSentence(first, 'generated');
  await stop();
  assert.equal((await status(paragraph, section, 'local-first')).rows[0].runtime.status, 'eligible');
  const closedBefore = await evaluate('window.core2Observer.closed');
  for (const action of ['stop', 'replace', 'profile', 'workspace', 'refresh']) {
    await refresh();
    await evaluate('window.core2Observer.gate = {}; true');
    const speechBefore = await evaluate("window.__bookQaSpeech.filter(row => row[0] === 'speak').length");
    await playUnit(paragraph, section);
    await waitFor('window.core2Observer.gate.entered === true');
    if (action === 'stop') await stop();
    if (action === 'replace') {
      await evaluate(`${reader('onPlaySegment')}(${q(first.id)}, 'text'); true`);
      await awaitSentence(first, 'generated');
    }
    if (action === 'profile') await sourceMode('local-first', 11);
    if (action === 'workspace') {
      await view(other.id);
      await waitFor(`${host}.session.getState().view.selection.workspaceId === ${q(other.id)}`);
    }
    if (action === 'refresh') await refresh();
    await evaluate('window.core2Observer.gate.release(); window.core2Observer.gate = null; true');
    if (action === 'replace') await stop();
    else await phase('idle');
    assert.equal(await evaluate("window.__bookQaSpeech.filter(row => row[0] === 'speak').length"), speechBefore);
    assert.equal((await now()).precision, 'none');
    if (action === 'profile') await sourceMode('local-first');
    if (action === 'workspace') {
      await view(doc.id);
      await waitFor(`${host}.session.getState().view.selection.workspaceId === ${q(doc.id)}`);
    }
  }
  assert(await evaluate('window.core2Observer.closed') >= closedBefore + 5);
  assert.equal(await assetSnapshot(), originalAssets);
  pass('Decode failure falls back only for the current owner. Stop, replacement, profile change, Workspace switch and Refresh discard late decode');

  await connect('Load / Connect existing v2 library');
  assert.equal(await assetSnapshot(), originalAssets);
  await representation('full');
  await playUnit(paragraph, section);
  await awaitUnit(section);
  const reconnected = await now();
  assert.equal(reconnected.rate, 1.2);
  assert.equal(reconnected.recordingProfiles.length, 2);
  await control('Pause playback');
  await phase('paused');
  await evaluate("[...document.querySelectorAll('[data-uat-tabs] a')].find(item => item.textContent === 'Legacy').click(); true");
  await waitFor("document.querySelector('[data-uat-legacy-gate]')");
  assert.equal(await evaluate("document.querySelectorAll('[data-global-player]').length"), 0);
  assert.equal(await evaluate('navigator.mediaSession?.metadata ?? null'), null);
  await connect('Load / Connect existing v2 library');
  await phase('idle');
  assert.equal(await assetSnapshot(), originalAssets);
  pass('Reconnect composes from the same verified RFs. Leaving paused Unit playback for gated Legacy clears ownership');
  return { checks, inputDigestProofs: seeded.proofs, firstPlayback, turnPlayback, wave,
    speedReuse: { decodeCalls: decodeCount, newDecodesAfterRateChange: 0 }, recordingSnapshotPreserved: true };
}
