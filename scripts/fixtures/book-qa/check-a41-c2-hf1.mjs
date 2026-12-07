import assert from 'node:assert/strict';

export async function checkC2Hotfix({ evaluate, wait }) {
  const q = JSON.stringify;
  const click = selector => evaluate(`document.querySelector(${q(selector)}).click(); true`);
  const exists = selector => `Boolean(document.querySelector(${q(selector)}))`;
  const tab = name => click(`[data-book-qa-studio-tab="${name}"]`);
  const subview = name => click(`[data-book-qa-lib-subview-btn="${name}"]`);
  const patch = value => evaluate(`fixtureBook().packages.updatePlayback(fixtureHf1.workspaceUid, ${q(value)})`);
  const initial = await evaluate(`(async () => {
    const connection = fixtureBook();
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { captureBookBodyPackageProfiles, getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const workspace = resolveTextLibraryDocumentTree(connection.session.getSnapshot(), connection.session.getState().view.selection.workspaceId);
    const card = workspace.blocks.find(block => block.blockType === 'paragraph');
    const unit = card.units[0], alternate = card.segments.find(segment => segment.unitId !== unit.id && segment.text);
    const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: -20 };
    const options = { text: { preferences }, meaning: { preferences } };
    const identity = fixtureInventory[0];
    window.fixtureHf1Voices = fixtureInventory;
    const approval = ({ channel, profile }) => channel === 'text' ? { identity, method: 'confirmed', providerVoiceId: profile.voiceId } : undefined;
    const recipe = { name: 'Active HF1', policy: 'auto', ...captureBookBodyPackageProfiles(workspace, options, approval),
      heading: captureBookHeadingPackageProfiles(workspace, options, approval) };
    const split = recipe.narrator.text.split;
    split.alternatives = [{ ...split.profile, rate: 10 }];
    const packageId = crypto.randomUUID(), other = crypto.randomUUID();
    for (const [id, body] of [[packageId, recipe], [other, { ...recipe, name: 'Managed separately' }]]) {
      const result = await connection.session.dispatch({ type: 'document.update', payload: { id: workspace.id, audioPackage: {
        workspaceUid: workspace.uid, action: 'create', packageId: id, recipe: body
      }}}, { expectedRevision: connection.session.getState().revision });
      if (!result.ok) throw new Error(result.error.message);
    }
    const entry = (segment, rate) => getBookBodyGenerationRequests(workspace, card, 'text', {
      segment, options: { preferences: { ...preferences, edgeRate: rate } }
    })[0];
    await connection.audio.submit([...unit.segments.filter(segment => segment.text).map(segment => entry(segment, -20)),
      entry(alternate, 10)].map(request => ({ ...request, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) })));
    await connection.packages.updatePlayback(workspace.uid, { packageId, rates: [{ channel: 'text', scope: 'global', rate: 1.2 }],
      source: 'local', policy: 'custom-tts', tts: [{ channel: 'text', scope: 'narrator', voice: identity, rate: 1.8 }] });
    const verify = connection.audio.verifyFullUnitEligibility;
    window.fixtureUnitChecks = [];
    connection.audio.verifyFullUnitEligibility = async request => {
      fixtureUnitChecks.push(structuredClone(request.optionsByChannel));
      if (window.fixtureHoldEligibility) {
        const result = await verify(request);
        await new Promise(resolve => { window.fixtureReleaseEligibility = resolve; });
        return result;
      }
      return verify(request);
    };
    const target = workspace.blocks.find(block => block.blockType === 'conversation');
    window.fixtureHf1 = { workspaceUid: workspace.uid, packageId, other, cardId: target.id,
      unitUid: target.units[0].uid, segmentId: target.units[0].segments[0].id,
      segmentUid: target.units[0].segments[0].uid, alternateKey: 'split|' + alternate.uid + '|text' };
    return fixtureHf1;
  })()`);
  const checkUnit = '[data-book-qa-check-unit-eligibility]';
  const enUnit = '[data-book-qa-unit-eligibility-channel="text"]';
  await click('[data-book-qa-open-studio="library"]');
  await wait(exists('[data-book-qa-lib-subview-btn="recordings"]'), 'Studio recordings switch');
  await subview('recordings');
  await wait(exists(checkUnit), 'Unit inspector');
  await click(checkUnit);
  await wait(exists(`${enUnit} [data-book-qa-unit-runtime-status="eligible"]`), 'package runtime eligible');
  assert(await evaluate(`document.querySelector(${q(enUnit)}).textContent.includes('1.2×') && ${exists(`${enUnit} [data-book-qa-unit-zip-status="eligible"]`)}`));
  assert.equal(await evaluate('fixtureUnitChecks[0].text.packageContext.playback.rates[0].rate'), 1.2);
  assert.equal(await evaluate('fixtureUnitChecks[0].text.packageContext.packageId'), initial.packageId);
  await evaluate('window.fixtureHoldEligibility = true');
  await click(checkUnit);
  await wait('typeof fixtureReleaseEligibility === "function"', 'old inspector result held');
  await patch({ source: 'tts-only' });
  await evaluate('window.fixtureHoldEligibility = false; fixtureReleaseEligibility(); true');
  await wait(`!${exists('[data-book-qa-unit-eligibility-results]')}`, 'stale inspector result hidden');
  await click(checkUnit);
  await wait(exists(`${enUnit} [data-book-qa-unit-runtime-status="source-disabled"]`), 'runtime disabled in TTS Only');
  assert(await evaluate(exists(`${enUnit} [data-book-qa-unit-zip-status="eligible"]`)));
  console.log('PASS HF1 RF01 package Unit options, rate and policy fences, independent runtime and 1× ZIP');

  const exact = '[data-book-qa-pkg-exact-coverage]', predicted = '[data-book-qa-pkg-playability]';
  await evaluate('fixtureInventory = []; true');
  await subview('packages');
  await wait(exists(predicted), 'TTS Only prediction');
  await wait(`document.querySelector(${q(exact)})?.textContent.match(/Split Exact: [1-9]/u)`, 'exact coverage settled');
  const recordedText = await evaluate(`document.querySelector(${q(exact)}).textContent`);
  assert.match(recordedText, /Split Exact: [1-9]\d*\//u);
  assert.equal(await evaluate("document.querySelector('[data-book-qa-pkg-play-exact]').dataset.bookQaPkgPlayExact"), '0');
  await wait(`document.querySelector(${q(predicted)})?.textContent.includes('Checking Voices:')`, 'checking TTS prediction before inventory settles');
  await evaluate('fixtureSetInventory([]); true');
  await wait(`document.querySelector(${q(predicted)})?.textContent.includes('Unavailable TTS:')`, 'unavailable TTS prediction');
  assert.equal(await evaluate(`document.querySelector(${q(exact)}).textContent`), recordedText);
  await evaluate('fixtureSetInventory(fixtureHf1Voices); true');
  await patch({ source: 'local', policy: 'auto' });
  const alternate = `[data-book-qa-package-sentence-slot="${initial.alternateKey}"]`;
  await wait(exists(`${alternate} [data-book-qa-package-play-category="tts"]`), 'Auto uses the available matched voice');
  await patch({ policy: 'skip' });
  await wait(exists(`${alternate} [data-book-qa-package-play-category="skip"]`), 'Skip leaves missing recordings silent');
  await patch({ source: 'local', policy: ['alternative-local', 'custom-tts', 'skip'] });
  await wait(exists(`${alternate} [data-book-qa-package-play-category="alt"][data-book-qa-package-tts-status="available"]`),
    'verified alternate remains first while later TTS is independently usable');
  await evaluate("[...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'No Usable TTS').click(); true");
  assert.equal(await evaluate(exists(alternate)), false);
  console.log('PASS HF1 RF02 Auto, Skip, TTS Only and alternate-first predictions, checking/unavailable distinction and exact coverage');

  await tab('workspace');
  await wait(exists('[data-book-qa-ws-scope-tab="narrator"]'), 'Narrator scope');
  await click('[data-book-qa-ws-scope-tab="narrator"]');
  const follow = '[data-book-qa-follow-tts-btn="text"]', confirm = '[data-book-qa-follow-tts-confirm="text"]';
  await wait(`!document.querySelector(${q(follow)})?.disabled`, 'Follow unlocked');
  await click(follow);
  await wait(exists(confirm), 'concrete pairing preview');
  assert(await evaluate(`document.querySelector(${q('[data-book-qa-follow-tts-preview="text"]')}).textContent.includes('clamped')`));
  await patch({ policy: 'skip' });
  await click(confirm);
  await wait("document.body.textContent.includes('Capture changed. Recheck')", 'locked capture refused');
  await patch({ policy: 'custom-tts' });
  await wait(`!document.querySelector(${q(follow)})?.disabled`, 'Follow restored');
  await click(follow);
  await evaluate('fixtureInventory = []; true');
  await click(confirm);
  await wait(`!${exists(confirm)}`, 'voice disappearance rejected at confirmation');
  assert.equal(await evaluate("document.querySelector('[data-book-qa-audio-studio]').dataset.bookQaAudioStudioSection"), 'workspace');
  await evaluate('fixtureSetInventory(fixtureHf1Voices); true');
  await wait(`!document.querySelector(${q(follow)})?.disabled`, 'restored inventory allows capture');
  await click(follow);
  await evaluate(`(() => {
    const api = fixtureBook().packages, uid = fixtureHf1.workspaceUid;
    const tts = api.getPlayback(uid).value.tts.map(entry => ({ ...entry, rate: 1.7 }));
    api.updatePlayback(uid, { tts });
    return true;
  })()`);
  await click(confirm);
  await wait(`!${exists(confirm)}`, 'changed audition rate rejected at confirmation');
  assert.equal(await evaluate("document.querySelector('[data-book-qa-audio-studio]').dataset.bookQaAudioStudioSection"), 'workspace');
  await click(follow);
  await click(confirm);
  await wait(exists('[data-book-qa-inline-pkg-draft-bar]'), 'confirmed inline draft in Cast & Playback', 4000);
  assert.equal(await evaluate("document.querySelector('[data-book-qa-audio-studio]').dataset.bookQaAudioStudioSection"), 'workspace');
  const savedRecipe = `fixtureBook().packages.list(fixtureHf1.workspaceUid).find(recipe => recipe.packageId === fixtureHf1.packageId)`;
  assert.equal(await evaluate(`${savedRecipe}.revision`), 1);
  const independentFull = await evaluate(`${savedRecipe}.narrator.text.full`);
  await click('[data-book-qa-inline-pkg-save]');
  await wait(`${savedRecipe}.revision === 2`, 'explicitly saved inline Follow draft');
  const saved = await evaluate(`${savedRecipe}.narrator.text`);
  assert.equal(saved.split.profile.rate, 50);
  assert.equal(saved.split.browser.identity.voiceURI, 'fixture:sonia');
  assert.equal(saved.split.browser.providerVoiceId, saved.split.profile.voiceId);
  assert.deepEqual(saved.full, independentFull, 'Split capture must preserve the distinct Full assignment');
  console.log('PASS HF1 RF03 real confirmation fences locks and inventory; explicit inline save persists evidence and clamped render rates');

  await tab('library');
  await click(`[data-book-qa-pkg-item="${initial.other}"]`);
  await wait(exists(`[data-book-qa-pkg-detail="${initial.other}"]`), 'independent managed recipe');
  await tab('workspace');
  // Single Audio Authority: legacy Standard Card editors are hidden while an Audio Package is active
  assert.equal(await evaluate(exists('[data-book-qa-card-channel-editor]')), false);
  await click('[data-book-qa-inline-pkg-exceptions-toggle]');
  await wait(exists('[data-book-qa-inline-exc-form]'), 'inline Card & Sentence Exceptions form');
  await evaluate(`(() => {
    setControlValue(document.querySelector('[data-book-qa-inline-exc-card]'), ${q(initial.cardId)});
    setControlValue(document.querySelector('[data-book-qa-inline-exc-scope]'), ${q(`seg:${initial.segmentId}`)});
    return true;
  })()`);
  await click('[data-book-qa-inline-exc-add]');
  await wait(exists('[data-book-qa-inline-pkg-draft-bar]'), 'inline exception staged');
  assert.equal(await evaluate(`${savedRecipe}.revision`), 2);
  await click('[data-book-qa-inline-pkg-save]');
  await wait(`${savedRecipe}.revision === 3`, 'explicit inline exception save');
  assert(await evaluate(`${savedRecipe}.exceptions.some(exception => exception.segmentUid === ${q(initial.segmentUid)} && exception.unitUid === ${q(initial.unitUid)})`));
  await patch({ packageId: null });
  await click('[data-book-qa-studio-close]');
  await wait(`!${exists('[data-book-qa-audio-studio]')}`, 'close Studio');
  await evaluate(`fixtureProps('[data-text-structured-player]', 'onOpenBookQaCardAudio')(${q(initial.cardId)}); true`);
  await wait(exists('[data-book-qa-card-channel-editor]'), 'legacy Card editor restored without package');
  console.log('PASS HF1 RF04 package authority hides legacy controls and routes native Sentence scope cleanly');
}
