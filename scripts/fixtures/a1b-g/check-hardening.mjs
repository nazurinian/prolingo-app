import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { audioStudio, studioProp } from '../book-qa/audio-studio-controls.mjs';

const dbName = 'prolingo_text_library_d3b_qa_audio_hardening';
const q = JSON.stringify;
export const hardeningAuditLibraries = {
  [dbName]: 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(dbName).digest('hex')
};
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';
const player = 'window.__bookQaProps("[data-global-player]", "readPlayer", true).readPlayer()';

export async function checkBookAudioHardening({ navigate, evaluate, waitFor, probe, chooseOptIn, clickButton, uatOrigin, bodyRequests }) {
  const studio = audioStudio({ evaluate, waitFor });
  const groups = [];
  const pass = message => { groups.push(message); console.log('PASS', message); };
  await navigate(uatOrigin, '/?qa=book-qa&db=' + dbName);
  await waitFor(`location.search.includes(${q(dbName)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
  await chooseOptIn();
  const { workspaceId, conversationId } = await probe(`module.seedBookAudioHardening(${q(dbName)})`);
  await clickButton('Load / Connect existing v2 library');
  await studio.connected();

  const batching = await probe(`module.exerciseGenerationSequence(${host}, ${q(workspaceId)}, async () => {
    const result = await module.executeExternal(${q(dbName)}, {}, {type:'collection.create',payload:{title:'External batch boundary writer'}});
    if (!result.ok) throw new Error(result.error.message);
  })`);
  assert.equal(batching.count32.committed, 32);
  assert.equal(batching.count33.committed, 33);
  assert.equal(batching.peerRetry.alreadyAvailable, 64);
  pass('Generation at 32, 33 and 67 logical entries preserves order, reuses shared RFs and resumes after cancellation, quota, stale and uncertain results');
  const byteBoundary = await probe(`module.exerciseGenerationByteBoundary(${host}, ${q(workspaceId)})`);
  assert.equal(byteBoundary.calls, 3);
  pass('Generation fills an exact 64 MiB batch and carries the next verified render into its own batch without re-rendering');

  const recovery = await probe(`module.exerciseDamagedProvisional(${host}, ${q(workspaceId)})`);
  assert.equal(recovery.recovered.committed, 1);
  assert.notEqual(recovery.recoveredDigest, recovery.firstDigest);
  pass('Generation restores one proven damaged provisional asset and fences protected, conflicting and uncertain ownership');

  const selectWorkspace = async id => {
    await evaluate(`(() => {
    const select = document.querySelector('[data-app-header] select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, ${q(id)});
    select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await waitFor(`${host}.session.getState().view.selection.workspaceId === ${q(id)}`);
  };
  await selectWorkspace(workspaceId);
  const cardId = await evaluate(`${host}.session.getSnapshot().blocks.find(row => row.documentId === ${q(workspaceId)}).id`);
  const count = key => evaluate(`Number(document.querySelector('[data-book-qa-preview-count="${key}"]').textContent)`);
  const generate = async (scope, missing, ready, target) => {
    await studio.draftGeneration({ scope, cardId: target });
    assert.deepEqual([await count('missingExact'), await count('alreadyAvailable')], [missing, ready]);
    if (!missing) {
      assert.equal(await evaluate('document.querySelector("[data-book-qa-confirm-generate]").disabled'), true);
      return { committed: 0, alreadyAvailable: ready };
    }
    await studio.confirm();
    const status = await studio.generationDone();
    assert.match(status, new RegExp(`${missing} recordings? committed`));
    if (ready) assert.match(status, new RegExp(`${ready} already verified`));
    return status;
  };
  const card = await generate('card', 67, 0, cardId);
  const workspace = await generate('workspace', 4, 67);
  const afterWork = bodyRequests.length;
  const repeat = await generate('workspace', 0, 71);
  assert.equal(bodyRequests.length, afterWork, 'Existing verified recordings triggered synthesis');
  const paragraph = await probe(`module.inspectHardeningParagraph(${host}, ${q(workspaceId)}, ${studioProp('optionsFor')}('text'))`);
  await studio.close();
  pass('Studio supports 67- and 71-Sentence Card and Workspace operations and verifies repeat requests without rendering');

  const click = selector => evaluate(`document.querySelector(${q(selector)}).click()`);
  const transport = label => click(`[data-global-player] button[aria-label="${label}"]`);
  const saved = '[data-text-global-player-controls] button';
  await transport('Expand player details');
  await waitFor(`document.querySelector(${q(saved)})?.getClientRects().length`);
  if (!(await evaluate(`document.querySelector(${q(saved)}).textContent.includes('Saved Full')`))) await click(saved);
  await waitFor(`document.querySelector(${q(saved)}).textContent.includes('Saved Full')`);
  await transport('Collapse player details');
  const paragraphButton = `[data-text-player-card="${paragraph.cardId}"] button[data-text-card-play-compact]`;
  const observation = await probe(`module.observeHardeningMedia(() => document.querySelector(${q(paragraphButton)}).click(),
    () => ${player}, ${q(paragraph.segmentId)})`);
  const paragraphPlayback = observation.nowPlaying;
  assert.equal(paragraph.sourceMode, 'local-first');
  assert(paragraph.full.length > 0 && paragraph.full.every(item => item.binding.status === 'missing' && item.verified.status === 'missing'));
  const [split] = paragraph.split;
  assert.equal(split.request.fingerprint, paragraph.generated.request.fingerprint);
  assert.equal(split.binding.status, 'bound');
  assert.equal(split.verified.status, 'ready');
  assert.deepEqual(split.verified.binary, split.binding.binary);
  assert.equal(paragraphPlayback.requestedRepresentation, 'full');
  assert.equal(paragraphPlayback.actualRepresentation, 'split');
  assert.equal(paragraphPlayback.representationFallback, true);
  assert.equal(paragraphPlayback.source, 'generated', q(observation));
  assert.equal(paragraphPlayback.provider, split.request.descriptor.engine);
  assert.equal(paragraphPlayback.voice, split.request.descriptor.voiceId);
  assert.equal(paragraphPlayback.scope, 'card');
  assert(observation.attempts.some(item => item.status === 'started'));
  assert.equal(await probe(`module.normalMediaDigest(${player}.media?.currentSrc, ${q(split.binding.binary.digest)})`), true);
  await transport('Stop playback');
  pass('Saved Full Paragraph uses the verified exact Split RF and starts its native recorded bytes');

  const conversation = await probe(`module.populateStandaloneConversation(${host}, ${q(conversationId)})`);
  await selectWorkspace(conversationId);
  await click(`[data-text-player-card="${conversation.cardId}"] button[data-text-card-play-compact]`);
  await waitFor(`${player}.nowPlaying.heading?.key === 'scene' && ${player}.nowPlaying.source === 'tts'`);
  const sceneHeading = await evaluate(`${player}.nowPlaying`);
  assert.equal(sceneHeading.card.id, conversation.cardId);
  assert.equal(sceneHeading.heading.content, 'Bilingual scene');
  await evaluate('window.speechSynthesis.finish()');
  const audible = async id => {
    try { await waitFor(`${player}.nowPlaying.segment?.id === ${q(id)} && ${player}.media?.duration > 0`); }
    catch (cause) {
      const state = await evaluate(`({ nowPlaying: ${player}.nowPlaying, speech: window.__bookQaSpeech.slice(-6) })`);
      throw new Error('Expected standalone Conversation Sentence ' + id + ' ' + q(state), { cause });
    }
  };
  const observed = [];
  for (const [index, id] of conversation.segments.entries()) {
    await audible(id);
    const current = await evaluate(`${player}.nowPlaying`);
    assert.equal(current.requestedRepresentation, 'full');
    assert.equal(current.actualRepresentation, 'split');
    assert.equal(current.source, 'generated');
    assert.equal(current.unit.id, conversation.units[index][0]);
    assert.equal(current.speaker.id, conversation.units[index][1]);
    assert.equal(current.voice, conversation.voices[index]);
    observed.push({ unit: current.unit.id, speaker: current.speaker.id, voice: current.voice });
    if (index !== conversation.segments.length - 1) await evaluate(`${player}.media?.dispatchEvent(new Event('ended'))`);
  }
  await transport('Stop playback');
  pass('Pure Paragraph and Conversation report Split fallback, while consecutive same-Speaker Turns and independent channel readiness retain exact identities');
  return { groups, batching, byteBoundary, recovery, ui: { card, workspace, repeat },
    paragraphPlayback, paragraphEvidence: { ...paragraph, observation, playedDigest: split.binding.binary.digest },
    conversation: { ...conversation, sceneHeading, observed } };
}
