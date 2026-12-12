import assert from 'node:assert/strict';

export async function checkBookPresetDownloads({ evaluate }) {
  const result = await evaluate(`(async () => {
    const b = fixtureBook();
    const initial = fixtureProps('[data-text-structured-player]', 'documentTree');
    const workspace = { workspaceId: initial.id, workspaceUid: initial.uid };
    const card = initial.blocks.find(value => value.blockType === 'paragraph');
    const [first, second, third] = card.segments;
    b.session.navigate({ workspaceId: initial.id, cardId: card.id, segmentId: second.id });
    const edit = await b.session.dispatch({ type: 'segment.update', payload: { id: second.id, text: first.text } });
    if (!edit.ok) throw Error(edit.error.code + ' ' + edit.error.message);
    b.session.navigate({ workspaceId: initial.id });
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const doc = resolveTextLibraryDocumentTree(b.session.getSnapshot(), initial.id);
    const block = doc.blocks.find(value => value.id === card.id);
    const render = (voiceId, segment) => getBookBodyGenerationRequests(doc, block, 'text', { segment,
      options: { generationRender: { engine: 'edge', voiceId, rate: 0, pitch: 0 } } })[0];
    const recorded = voiceId => ({ source: 'recorded', profile: getBookRecordedProfileFromDescriptor(render(voiceId, block.segments[0]).descriptor) });
    const sonia = recorded('en-GB-SoniaNeural');
    const save = async name => b.presetDrafts.publish(b.presetDrafts.replace(b.presetDrafts.open(doc.uid), {
      ...b.presetDrafts.get(doc.uid).recipe, name, narrator: { text: { split: sonia } }
    }), 'first-save');
    const [a, b2] = [await save('One'), await save('Two')];
    const live = await b.presetDrafts.publish(b.presetDrafts.replace(b.presetDrafts.open(doc.uid), {
      ...b.presetDrafts.get(doc.uid).recipe, name: 'Live', narrator: { text: { split: { source: 'live', live: { identity: fixtureInventory[0] } } } }
    }), 'first-save');
    const owner = segment => ({ cardId: card.id, cardUid: card.uid, segmentId: segment.id, segmentUid: segment.uid });
    const scope = { ...workspace, selected: [owner(first), owner(second)] };
    const channels = ['text'], representations = ['split'];
    const stamp = () => ({ expectedRevision: b.session.getState().revision,
      expectedCoverageRevision: b.audio.getCoverageRevision(), isCurrent: () => true });
    const presets = [a, b2, live].map(({ packageId, revision }) => ({ packageId, revision }));
    const preview = () => b.presetDownloads.previewPresets({ presets, scope, channels, representations, ...stamp() });
    const approved = await preview();
    const noGeneration = fixtureSynthesisCalls === 0;
    const report = await b.presetDownloads.confirm(approved);
    const paidFixtureCalls = fixtureSynthesisCalls;
    if (report.stopped) throw Error(JSON.stringify(report.stopped));
    const ready = await preview();
    const built = await b.audio.readRuntime(render('en-GB-SoniaNeural', block.segments[1]), { withUrl: false });
    const savedStillInactive = b.packages.getPlayback(doc.uid).value.packageId === null;

    const variant = (voiceId, selected = [owner(third)]) => ({ scope: { ...workspace, selected }, channels, representations,
      customProfilesByChannel: { text: { voiceId, rate: 0, pitch: 0 } } });
    const batch = () => b.presetDownloads.previewDirect({ arrangement: 'combination', variants: [
      variant('en-GB-SoniaNeural'), variant('en-GB-RyanNeural')
    ], ...stamp() });
    const direct = await batch();
    const [choice] = direct.choices;
    const ambiguous = await b.presetDownloads.draftFromDirect(direct, { name: 'Try', selections: [{ id: choice.id }] })
      .then(() => null, error => error.code);
    const draft = await b.presetDownloads.draftFromDirect(direct, { name: 'Explicit', selections: [
      { id: choice.id, primary: choice.variants[0].fingerprint, alternatives: [choice.variants[1].fingerprint] }
    ] });
    const staged = draft.recipe.exceptions[0].assignment;
    b.presetDrafts.discard(draft);
    const stale = await batch();
    const changed = b.presetDrafts.replace(b.presetDrafts.open(doc.uid, a.packageId), {
      ...b.presetDrafts.get(doc.uid).recipe, name: 'Updated'
    });
    await b.presetDrafts.publish(changed, 'update');
    const staleResult = await b.presetDownloads.confirm(stale);
    const controller = new AbortController();
    const partial = await b.presetDownloads.confirm(await batch(), { signal: controller.signal, onProgress(progress) {
      if (progress.committed) controller.abort();
    } });
    const retry = await batch();
    const retried = await b.presetDownloads.confirm(retry);
    return { totals: approved.totals, noGeneration, paidFixtureCalls, ready: ready.totals.ready, verified: built.status,
      savedStillInactive, ambiguous, chosen: staged.profile.voiceId, alternate: staged.alternatives[0].voiceId,
      staleCode: staleResult.stopped?.code, partial: { committed: partial.committed, stopped: partial.stopped?.code },
      retry: retry.preview.totals, retried: retried.committed };
  })()`);
  assert.deepEqual(result.totals, { logicalRequirements: 2, ready: 0, reusable: 0, missing: 2, uniqueNewSynthesis: 1,
    composable: 0, blocked: 0, liveOmitted: 2 });
  assert.equal(result.noGeneration, true);
  assert.equal(result.paidFixtureCalls, 1);
  assert.equal(result.ready, 2);
  assert.equal(result.verified, 'ready');
  assert.equal(result.savedStillInactive, true);
  assert.equal(result.ambiguous, 'INVALID_PRESET_SELECTION');
  assert.equal(result.chosen, 'en-GB-SoniaNeural');
  assert.equal(result.alternate, 'en-GB-RyanNeural');
  assert.equal(result.staleCode, 'AUDIO_PLAN_STALE');
  assert.deepEqual(result.partial, { committed: 1, stopped: 'AUDIO_CANCELLED' });
  assert.equal(result.retry.ready, 1);
  assert.equal(result.retry.uniqueNewSynthesis, 1);
  assert.equal(result.retried, 1);
  console.log('F6-C2-C browser fixture passed: exact physical deduplication, logical bindings, live exclusions, stale confirmation, partial cancel and retry');
}
