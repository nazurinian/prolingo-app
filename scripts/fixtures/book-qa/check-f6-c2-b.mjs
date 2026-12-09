import assert from 'node:assert/strict';

export async function checkBookPresetPlayback({ evaluate, wait }) {
  const seeded = await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const [card] = doc.blocks.filter(value => value.blockType === 'paragraph');
    const [one, two, blank] = card.segments;
    const { uid, id } = doc;
    const scope = { workspaceId: id, workspaceUid: uid, cardId: card.id, cardUid: card.uid };
    const owner = segment => ({ ...scope, segmentId: segment.id, segmentUid: segment.uid });
    const intent = (identity, rate, pitch) => ({ identity, rate, pitch });
    const primary = { source: 'live', live: intent(fixtureInventory[0], 1.23, 0.75) };
    const request = getBookBodyGenerationRequests(doc, card, 'text', { segment: two, options: {
      generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 0, pitch: 0 }
    } })[0];
    const alternate = getBookBodyGenerationRequests(doc, card, 'text', { segment: two, options: {
      generationRender: { engine: 'edge', voiceId: 'en-GB-RyanNeural', rate: 0, pitch: 0 }
    } })[0];
    const profile = getBookRecordedProfileFromDescriptor(request.descriptor);
    const alternateProfile = getBookRecordedProfileFromDescriptor(alternate.descriptor);
    const exception = (segment, assignment) => {
      const unit = card.units.find(value => value.id === segment.unitId);
      return { cardId: card.id, cardUid: card.uid, unitId: unit.id, unitUid: unit.uid,
        segmentId: segment.id, segmentUid: segment.uid, channel: 'text', representation: 'split', assignment };
    };
    const save = async recipe => b.presetDrafts.publish(b.presetDrafts.replace(b.presetDrafts.open(uid), {
      ...b.presetDrafts.get(uid).recipe, ...recipe
    }), 'first-save');
    const live = await save({ name: 'Live', arrangement: 'single', narrator: { text: { split: primary } } });
    const empty = await save({ name: 'Empty' });
    const mixed = await save({ name: 'Mixed', narrator: { text: { split: primary } }, policy: ['auto', 'custom-tts', 'alternative-local', 'skip'],
      exceptions: [exception(two, { source: 'recorded', profile, alternatives: [alternateProfile],
        customLive: intent(fixtureInventory[0], 0.91, 1) }), exception(blank, { source: 'unassigned' })] });
    const context = recipe => ({ workspaceUid: uid, packageId: recipe.packageId, revision: recipe.revision });
    const preview = (recipe, target = scope, reps = ['split']) => b.presetPlayback.previewActivation({
      scope: target, channels: ['text'], representations: reps, packageContext: context(recipe)
    });
    const liveReview = await preview(live, scope, ['full-paragraph']);
    const refused = !(await preview(empty)).playable;
    await b.presetPlayback.activate(liveReview);
    window.c2 = { b, doc, one, two, blank, scope, owner, intent, primary, request, alternate, profile, alternateProfile, exception, save, live, mixed,
      context, preview, fixtureBlob: () => new Blob(Array(30).fill(fixtureToneBytes), { type: 'audio/mpeg' }) };
    return { live: liveReview.rows[0].paths[0].effective.origin, refused,
      protected: !!localStorage.getItem('prolingo-book-package-playback-v2:' + JSON.stringify([b.dbName, uid])) };
  })()`);
  assert.deepEqual(seeded, { live: 'preset-primary', refused: true, protected: true });
  const q = JSON.stringify;
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  await click('[data-text-main-reader-option="shared"]');
  await click('[data-book-reader-main-toolbar] [data-shared-reading-language-option="en-id"]');
  await click('[data-shared-full-presentation-option="clear"]');
  await click('[data-shared-workspace-play-channel="text"]');
  await wait("fixtureSpeech.some(event => event.voice === fixtureInventory[0].voiceURI && event.rate === 1.23 && event.pitch === 0.75)",
    'live-only actual Reader speech');
  const idle = "fixtureProps('[data-global-player]', 'readPlayer')().transport.phase === 'idle'";
  const playTwo = "fixtureProps('[data-text-structured-player]', 'onPlaySegmentChannel')(c2.two.id, 'text'); true";
  await wait(idle, 'live-only transport settled');
  await evaluate("fixtureSpeech.length = 0; fixtureSpeechDuration = 15000; " + playTwo);
  await wait('fixtureSpeech.some(event => event.rate === 1.23)', 'old revision starts owned playback');
  await click('[data-global-player] [aria-label="Pause playback"]');
  await wait("fixtureProps('[data-global-player]', 'readPlayer')().transport.phase === 'paused'", 'captured revision is paused');
  const revision = await evaluate(`(async () => {
    const { b, doc, live, primary } = c2;
    const editor = b.presetDrafts;
    const draft = editor.open(doc.uid, live.packageId);
    const updated = await editor.publish(editor.replace(draft, { ...draft.recipe,
      narrator: { text: { split: { ...primary, live: { ...primary.live, rate: 1.36 } } } }
    }), 'update');
    return { revision: updated.revision, keptSelection: b.packages.getPlayback(doc.uid).value.packageId === live.packageId };
  })()`);
  assert.deepEqual(revision, { revision: 2, keptSelection: true });
  await wait(idle, 'updating a captured revision stops its old transport safely');
  assert.equal(await evaluate('fixtureSpeech.some(event => event.rate === 1.36)'), false);
  await evaluate('fixtureSpeechDuration = 30; ' + playTwo);
  await wait('fixtureSpeech.some(event => event.rate === 1.36)', 'next explicit start resolves the updated live recipe');
  await wait(idle, 'updated transport settled');
  const origins = await evaluate(`(async () => {
    const { b, mixed, preview, context, owner, two, intent } = c2;
    await b.presetPlayback.activate(await preview(mixed));
    const custom = (await preview(mixed, owner(two))).rows[0].paths[0].effective.origin;
    await b.presetPlayback.setOverride({ target: owner(two), channel: 'text', representation: 'split',
      packageContext: context(mixed), live: intent(fixtureInventory[0], 0.8, 1) });
    const predicted = await b.presetPlayback.inspect({ scope: owner(two), channels: ['text'], representations: ['split'],
      packageContext: context(mixed) });
    return [custom, predicted.rows[0].paths[0].effective.origin];
  })()`);
  assert.deepEqual(origins, ['preset-custom-tts', 'preset-override']);
  await evaluate(playTwo);
  await wait('fixtureSpeech.some(event => event.rate === 0.8)', 'explicit override played on the missing recorded slot');
  await wait(idle, 'override settled');
  assert.equal(await evaluate('c2.b.presetPlayback.captureOverrides(c2.context(c2.mixed)).size'), 0, 'used override expires with its session');
  await evaluate('c2.b.audio.submit([{ ...c2.request, blob: c2.fixtureBlob() }]); true');
  await wait("(async () => (await c2.b.audio.readRuntime(c2.request, { withUrl: false })).status === 'ready')()", 'committed preferred recording');
  await evaluate(playTwo);
  await wait("fixtureProps('[data-global-player]', 'readPlayer')().nowPlaying.source === 'generated'", 'next explicit start uses exact preferred recording');
  await wait(idle, 'recording settled');
  const selected = await evaluate(`(async () => {
    const { b, doc, mixed, context, preview, owner, two, blank, request, exception, profile, primary, save, alternate, alternateProfile, fixtureBlob } = c2;
    const skip = (await preview(mixed, owner(blank))).rows[0].paths[0].effective;
    const captured = b.presetPlayback.captureOverrides(context(mixed));
    const ready = (await preview(mixed, owner(two))).rows[0].paths[0].effective;
    const strict = await save({ name: 'Strict Auto', policy: 'auto', exceptions: [
      exception(two, { source: 'recorded', profile: alternateProfile })
    ] });
    const strictUnmatched = !(await preview(strict, owner(two))).playable;
    const alternates = await save({ name: 'Alternative', policy: ['auto', 'alternative-local', 'skip'], exceptions: [
      exception(two, { source: 'recorded', profile: alternateProfile, alternatives: [profile] })
    ] });
    const alternative = (await preview(alternates, owner(two))).rows[0].paths[0].effective;
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-entry', system: 'browser', arrangement: 'combination',
      target: { scope: 'all', channel: 'text' }, expected: null, value: { voice: fixtureInventory[0], rate: 1.5 } });
    const allowed = await save({ name: 'Unassigned permission', narrator: { text: { split: primary } },
      unassignedPolicy: 'ordinary-combination', exceptions: [exception(blank, { source: 'unassigned' })] });
    const unassigned = (await preview(allowed, owner(blank))).rows[0].paths[0].effective;
    const deleted = await b.session.dispatch({ type: 'document.update', payload: { id: doc.id, audioPackage: {
      workspaceUid: doc.uid, action: 'delete', packageId: mixed.packageId, expectedRecipeRevision: mixed.revision
    } } }, { expectedRevision: b.session.getState().revision });
    return { strictUnmatched, alternative, unassigned, skip, captured: captured.size, ready, deleted: deleted.ok,
      bytes: (await b.audio.readRuntime(request, { withUrl: false })).status,
      inactive: b.packages.getPlayback(doc.uid).value.packageId === null,
      cleared: b.presetPlayback.captureOverrides(context(mixed)).size };
  })()`);
  assert.equal(selected.strictUnmatched, true);
  assert.equal(selected.alternative.origin, 'alternative-local');
  assert.equal(selected.unassigned.origin, 'ordinary-combination');
  assert.equal(selected.skip, null);
  assert.equal(selected.captured, 0);
  assert.equal(selected.ready.source, 'recorded');
  assert.equal(selected.deleted, true);
  assert.equal(selected.bytes, 'ready');
  assert.equal(selected.inactive, true);
  assert.equal(selected.cleared, 0);
  console.log('F6-C2-B browser fixture passed: live speech, protected activation, mixed resolution, temporary override and non-destructive deletion');
}
