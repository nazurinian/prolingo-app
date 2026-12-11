import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { core1Source, core1Destination } from './a4-core1-browser-probe.js';
import { audioStudio, studioProp } from './audio-studio-controls.mjs';

export const core1Libraries = Object.fromEntries([core1Source, core1Destination].map(name =>
  [name, 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(name).digest('hex')]));
const serialized = JSON.stringify;
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';
const player = 'window.__bookQaProps("[data-global-player]", "readPlayer", true).readPlayer()';
const reader = label => `window.__bookQaProps('[data-text-structured-player]', '${label}', true).${label}`;

export async function checkBookQaCore1({ evaluate, waitFor, navigate, chooseOptIn, clickButton, probe, uatOrigin }) {
  const studio = audioStudio({ evaluate, waitFor });
  const checks = [];
  const pass = label => { checks.push(label); console.log('PASS', label); };
  const connect = async (name, action) => {
    await navigate(uatOrigin, '/?qa=book-qa&db=' + name);
    await waitFor(`location.search.includes(${serialized(name)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
    await chooseOptIn();
    await clickButton(action);
    await waitFor("document.querySelector('[data-book-qa-indicator]')");
  };
  const owners = () => probe(`module.core1Owners(${host})`);
  const state = () => evaluate(`${host}.session.getState()`);
  const command = (scope, changes, expected, override) => probe(`module.core1Dispatch(${host}, ${serialized(scope)}, ${serialized(changes)},
    ${expected ?? 'undefined'}, ${serialized(override) ?? 'undefined'})`);
  const catalog = (mode, fields) => probe(`module.core1Catalog(${host}, ${serialized(mode)}, ${serialized(fields || {})})`);
  const find = (mode, next = false) => probe(`module.core1PlaybackRequest(${host}, ${serialized(mode)}, ${next})`);
  const dirty = () => probe(`module.core1Dirty(${host})`);
  const renderSettings = async (source, rate, pitch) => {
    await studio.globalAudio({ field: 'source', value: source }, { field: 'render', value: { rate, pitch } });
    await waitFor(`${studioProp('optionsFor')}('text').audioSourceMode === ${serialized(source)} && ${studioProp('optionsFor')}('text').preferences.edgeRate === ${rate}`);
    await studio.close();
  };
  const stop = async () => {
    await evaluate(`document.querySelector('[data-global-player] button[aria-label="Stop playback"]').click(); true`);
    await waitFor(`${player}.transport.phase === 'idle'`);
  };
  const play = id => evaluate(`${reader('onPlaySegment')}(${serialized(id)}, 'text'); true`);

  await connect(core1Source, 'Initialize A2 demo library');
  const original = await owners();
  await waitFor(`${host}.session.getState().view.selection.workspaceId === ${serialized(original.doc.id)}`);
  const fixture = await probe(`module.core1Seed(${host})`);
  const [defaultVoice, fast, pitched, ana, , full] = fixture.profiles;
  assert.equal(Object.keys(fixture.proofs).length, 6);
  assert.equal(new Set(fixture.entries.slice(0, 4).map(item => item.fingerprint)).size, 4);
  assert.deepEqual(fixture.profiles.slice(0, 4).map(({ voiceId, rate, pitch }) => [voiceId, rate, pitch]),
    [[defaultVoice.voiceId, 0, 0], [defaultVoice.voiceId, 20, 0], [defaultVoice.voiceId, 0, 10], [ana.voiceId, 0, 0]]);
  for (const index of [0, 1, 2, 3]) {
    const saved = await command('card', [{ channel: 'text', values: { localProfile: fixture.profiles[index] } }]);
    assert(saved.ok && saved.authoritative);
    const found = await find('custom-local');
    assert.equal(found.fingerprint, fixture.entries[index].fingerprint);
    assert.equal(found.digest, fixture.proofs[found.fingerprint]);
  }
  pass('Four exact independently playable Split RFs with measured committed fixture digests');

  const old = (await state()).revision;
  const before = await owners();
  const valid = { channel: 'text', values: { browserVoice: 'Fixture EN', playbackRate: 1.2, localProfile: ana, playbackPriority: [fast, defaultVoice] } };
  const id = { channel: 'meaning', values: { browserVoice: 'Fixture ID' } };
  assert.equal((await command('card', [valid, id, { channel: 'bad', reset: true }])).error.code, 'INVALID_BOOK_AUDIO_PROFILE');
  assert.deepEqual((await owners()).card, before.card);
  assert.equal((await command('card', [valid, id], old, 'wrong-uid')).error.code, 'OUT_OF_SCOPE');
  const saved = await command('card', [valid, id], old);
  assert(saved.ok && saved.authoritative);
  assert.equal(saved.revision, old + 1);
  assert.equal((await command('card', [valid, id], old)).error.code, 'STALE_RESULT');
  assert.equal((await command('sentence', [{ channel: 'text', values: { edgeVoice: defaultVoice.voiceId } }], undefined, 'wrong-unit')).error.code, 'OUT_OF_SCOPE');
  assert((await command('sentence', [{ channel: 'text', values: { edgeVoice: defaultVoice.voiceId, browserVoice: 'Fixture EN' } }])).ok);
  assert.equal((await owners()).first.uid, original.first.uid);
  assert.equal((await owners()).first.text, original.first.text);
  pass('Native multi-channel Apply, independent Sentence with Unit fence, stale revision and wrong owner rejection');

  const speakerId = original.scene.units[1].speakerId;
  assert((await command('scene', [{ channel: 'meaning', values: { browserVoice: 'Fixture ID' } },
    { channel: 'text', speakerId, values: { playbackRate: 1.4, localProfile: pitched } }])).ok);
  assert.equal((await command('scene', [{ channel: 'text', speakerId: 'missing', reset: true }])).error.code, 'OUT_OF_SCOPE');
  assert((await command('sync', [{ kind: 'voice', channel: 'text', enabled: true }, { kind: 'rate', channel: 'meaning', enabled: true }])).ok);
  await evaluate(`window.__bookQaProps("[data-book-qa-indicator]", "onBookQaRefresh", true).onBookQaRefresh()`);
  assert.deepEqual(await dirty(), { card: true, scene: true, sentence: true, sceneSpeaker: true });
  assert((await command('scene', [{ channel: 'text', speakerId, reset: true }])).ok);
  assert.deepEqual(await dirty(), { card: true, scene: true, sentence: true, sceneSpeaker: false });
  assert((await command('card', [{ channel: 'text', reset: true }, { channel: 'meaning', reset: true }])).ok);
  assert.deepEqual(await dirty(), { card: false, scene: true, sentence: true, sceneSpeaker: false });
  assert((await command('card', [valid, id])).ok);
  assert((await command('sentence', [{ channel: 'text', reset: true }])).ok);
  assert.deepEqual(await dirty(), { card: true, scene: true, sentence: false, sceneSpeaker: false });
  pass('Refresh, Conversation Card and Speaker ownership, Speaker Sync and scoped dirty/reset transitions');

  const ready = await catalog('local-first');
  const preferred = ready.slots.find(slot => slot.channel === 'text');
  assert.equal(preferred.preferred.fingerprint, fixture.entries[1].fingerprint);
  assert.equal(preferred.preferred.status, 'ready');
  assert.equal(preferred.permittedAlternates[0].fingerprint, fixture.entries[0].fingerprint);
  assert.equal(ready.profiles.length, 5);
  assert(ready.profiles.every(profile => profile.readySlots.length === 1 && profile.readySlots[0].ownerUid === original.first.uid));
  const workspaceScope = { cardId: null, cardUid: null, segmentId: null, segmentUid: null, channels: ['text'] };
  const narrator = await catalog('local-first', { ...workspaceScope, kind: 'paragraph' });
  assert(narrator.slots.some(slot => slot.representation === 'full-paragraph'
    && slot.generation?.status === 'ready' && slot.representationStatus === 'fallback'));
  assert(narrator.slots.every(slot => !slot.speakerId));
  const speaker = await catalog('local-first', { ...workspaceScope, kind: 'conversation', speakerId });
  assert(speaker.slots.length > 0 && speaker.slots.every(slot => slot.speakerId === speakerId && slot.representation === 'split'));
  assert.equal(speaker.profiles.length, 0);
  const scopeFailure = await probe(`module.core1Catalog(${host}, 'local-first', { segmentUid: 'wrong' }).catch(error => error.code)`);
  assert.equal(scopeFailure, 'OUT_OF_SCOPE');
  const stale = await probe(`(() => { let calls = 0; return module.core1Catalog(${host}, 'local-first', {}, () => ++calls < 3).catch(error => error.code); })()`);
  assert.equal(stale, 'STALE_RESULT');
  pass('Catalog separates generation, preferred, permitted alternates, inventory and stale or mismatched ownership');

  assert.equal((await find('local-first')).fingerprint, fixture.entries[1].fingerprint);
  await probe(`module.core1Corrupt(${host}, ${serialized(fixture.entries[1].fingerprint)})`);
  const broken = (await catalog('local-first')).slots.find(slot => slot.channel === 'text');
  assert.equal(broken.preferred.status, 'corrupt');
  assert.equal(broken.permittedAlternates[0].status, 'ready');
  assert.equal((await find('local-first')).fingerprint, fixture.entries[0].fingerprint);
  assert.equal((await probe(`module.core1Repair(${host}, ${serialized(fixture.entries[1])})`)).status, 'repaired');
  assert.equal((await find('local-first')).fingerprint, fixture.entries[1].fingerprint);
  await renderSettings('custom-local', 13, -3);
  assert.equal((await find('custom-local')).fingerprint, fixture.entries[3].fingerprint);
  await evaluate(`(() => {
    const audio = ${host}.audio, read = audio.readRuntime;
    window.core1PlayedReads = [];
    audio.readRuntime = async (...args) => {
      const trace = { fingerprint: args[0].fingerprint };
      window.core1PlayedReads.push(trace);
      try { const result = await read(...args); trace.status = result.status; return result; }
      catch (error) { trace.error = error.code || error.message; throw error; }
    };
    window.core1MediaErrors = [];
    document.addEventListener('error', event => {
      if (event.target instanceof HTMLMediaElement) window.core1MediaErrors.push(event.target.error?.message);
    }, true);
    return true;
  })()`);
  await play(original.first.id);
  try {
    await waitFor(`${player}.nowPlaying.voice === ${serialized(ana.voiceId)} && ${player}.media?.duration > 0 && ${player}.media.playbackRate === 1.2`);
  } catch (error) {
    const observed = await evaluate(`({ playing: ${player}.nowPlaying, rate: ${player}.media?.playbackRate, speech: window.__bookQaSpeech.slice(-4),
      reads: window.core1PlayedReads, mediaErrors: window.core1MediaErrors,
      card: ${host}.session.getSnapshot().blocks.find(row => row.id === ${serialized(original.card.id)}).metadata.bookBodyAudioProfilesV1 })`);
    throw new Error('Expected verified Ana playback at 1.2×. Observed ' + JSON.stringify(observed), { cause: error });
  }
  const playingAna = await evaluate(`${player}.nowPlaying`);
  assert((await evaluate('window.core1PlayedReads')).some(read => read.fingerprint === fixture.entries[3].fingerprint && read.status === 'ready'));
  await stop();
  await play(original.second.id);
  await waitFor(`${player}.nowPlaying.segment?.id === ${serialized(original.second.id)} && ${player}.nowPlaying.source === 'tts'`);
  const fallback = await evaluate(`${player}.nowPlaying`);
  assert.equal(fallback.voice, 'Fixture EN');
  assert.notEqual(fallback.voice, playingAna.voice);
  await stop();
  const beforeBrowserOnly = await evaluate('window.core1PlayedReads.length');
  await renderSettings('tts-only', 13, -3);
  await play(original.first.id);
  await waitFor(`${player}.nowPlaying.source === 'tts' && ${player}.nowPlaying.segment?.id === ${serialized(original.first.id)}`);
  const live = await evaluate(`${player}.nowPlaying`);
  assert.equal(live.voice, 'Fixture EN');
  assert.equal(await evaluate('window.core1PlayedReads.length'), beforeBrowserOnly);
  await stop();
  pass('Corrupt priority fallback, exact-byte repair, actual Ana playback at 1.2×, truthful missing-Ana Browser fallback and TTS Only');

  const fullCatalog = await catalog('custom-local', { segmentId: null, segmentUid: null, channels: ['text'] });
  assert.equal(fullCatalog.slots.find(slot => slot.representation === 'full-paragraph').representationStatus, 'fallback');
  const fullChoice = { channel: 'text', values: { localProfile: full } };
  assert((await command('card', [fullChoice])).ok);
  const eligible = await catalog('custom-local', { segmentId: null, segmentUid: null, channels: ['text'] });
  assert.equal(eligible.slots.find(slot => slot.representation === 'full-paragraph').representationStatus, 'ready');
  assert((await command('card', [valid, id])).ok);
  assert((await command('scene', [{ channel: 'text', speakerId, values: { localProfile: pitched } }])).ok);
  const sourceAudioMetadata = (await owners()).card.metadata.bookBodyAudioProfilesV1;
  const transfer = await probe(`module.core1Export(${host})`);
  assert.equal(transfer.zip.version, 3);
  assert.deepEqual(transfer.zip.digests, fixture.proofs);
  assert.equal(transfer.zip.references, 6);
  await connect(core1Destination, 'Initialize A2 demo library');
  const imported = await evaluate(`${host}.session.dispatch({ type: 'bookPack.import', payload: { candidate: ${serialized(transfer.candidate)}, destination: { kind: 'root' } } }).then(result => result.ok)`);
  assert(imported);
  const copy = await owners();
  assert.notEqual(copy.doc.id, original.doc.id);
  assert.notEqual(copy.card.id, original.card.id);
  assert.notEqual(copy.first.id, original.first.id);
  assert.notEqual(copy.doc.uid, original.doc.uid);
  assert.notEqual(copy.card.uid, original.card.uid);
  assert.notEqual(copy.first.uid, original.first.uid);
  assert.deepEqual(copy.card.metadata.bookBodyAudioProfilesV1, sourceAudioMetadata);
  assert.deepEqual(copy.scene.metadata.bookBodyAudioProfilesV1.speakers[speakerId].text.localProfile, pitched);
  assert.equal(copy.scene.units[1].speakerId, speakerId);
  assert.equal(copy.doc.metadata.audioPlaybackSyncProfileV1.voice.text, true);
  const jsonOnly = await catalog('custom-local');
  assert.equal(jsonOnly.profiles.length, 0);
  assert(!jsonOnly.slots.some(slot => slot.preferred?.status === 'ready'));
  const loadZip = () => probe(`module.core1ImportArchive(${host}, ${serialized(transfer.bytes)})`);
  const recovered = await loadZip();
  assert.equal(recovered.logicalCommitted, 6, JSON.stringify(recovered));
  const duplicate = await loadZip();
  assert.equal(duplicate.logicalCommitted, 0);
  assert.equal(duplicate.alreadyAvailable, 6);
  const recoveredAna = await find('custom-local');
  assert.equal(recoveredAna.digest, fixture.proofs[fixture.entries[3].fingerprint]);
  pass('Persisted Full inventory eligibility, JSON profile transfer and UID remap, exact Portable v3 recovery and duplicate import');
  await connect(core1Destination, 'Load / Connect existing v2 library');
  const reconnected = await catalog('custom-local');
  assert.equal(reconnected.profiles.length, 5);
  assert.deepEqual(await find('custom-local'), recoveredAna);
  pass('Reconnect preserves exact pin, alternates, native profiles and verified bytes');
  return { checks, fixture: 'Two deterministic MP3 tone assets, no provider synthesis',
    recordings: fixture.entries.map((entry, index) => ({ fingerprint: entry.fingerprint, digest: fixture.proofs[entry.fingerprint],
      channel: entry.descriptor.channel, kind: entry.kind, profile: fixture.profiles[index] })),
    workspaceIdentityRemap: { sourceWorkspaceUid: original.doc.uid, copiedWorkspaceUid: copy.doc.uid },
    playback: { recordedVoice: playingAna.voice, listeningSpeed: playingAna.rate, fallbackVoice: fallback.voice,
      browserOnlyVoice: live.voice, corruptStatus: broken.preferred.status },
    transfer: { paths: transfer.zip.paths, references: transfer.zip.references, committed: recovered.logicalCommitted, duplicateCommitted: duplicate.logicalCommitted, duplicateAvailable: duplicate.alreadyAvailable } };
}
