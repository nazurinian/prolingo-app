import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

export async function checkBookPresetInterfaceAlignment({ evaluate }) {
  const file = 'src/domain/text/bookQaAudioPackageDomain.js';
  const historical = execFileSync('git', ['show', '564b88b36ca3e967ba6e881d81d4abde3867c12d:' + file], { encoding: 'utf8' });
  const result = await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { canonicalJsonStringify: canon } = await import('/src/domain/text/textCanonicalFingerprintDomain.js');
    const { getTextStructuredSegmentSpeakerId } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const book = { workspaceId: doc.id, workspaceUid: doc.uid };
    const paragraph = doc.blocks.find(card => card.blockType === 'paragraph');
    const scene = doc.blocks.find(card => card.blockType === 'conversation');
    const first = paragraph.segments[0];
    const speakerId = getTextStructuredSegmentSpeakerId(scene.segments[0]);
    const speaker = { role: 'speaker', speakerId };
    const narrator = { role: 'narrator' };
    const cardOwner = card => ({ cardId: card.id, cardUid: card.uid });
    const sentence = (card, segment) => ({ ...cardOwner(card), segmentId: segment.id, segmentUid: segment.uid });
    const unit = paragraph.units.find(unit => unit.id === first.unitId);
    const unitOwner = { ...cardOwner(paragraph), unitId: unit.id, unitUid: unit.uid };
    const channels = ['text', 'meaning'], split = ['split'];
    const byChannel = { text: { voiceId: 'en-GB-SoniaNeural', rate: 4, pitch: 2 },
      meaning: { voiceId: 'id-ID-GadisNeural', rate: -5, pitch: 1 } };
    const ryan = { voiceId: 'en-GB-RyanNeural', rate: 11, pitch: -3 };
    const stamp = () => ({ expectedRevision: b.session.getState().revision,
      expectedCoverageRevision: b.audio.getCoverageRevision(), isCurrent: () => true });
    const variant = (owner, profiles = byChannel, representations = split) => ({
      scope: { ...book, ...owner }, channels: Object.keys(profiles), representations, customProfilesByChannel: profiles
    });
    const render = (card, segment, channel, generationRender) => getBookBodyGenerationRequests(doc, card, channel,
      { segment, options: { generationRender: { ...generationRender, engine: 'edge' } } })[0];
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-entry', system: 'browser', arrangement: 'single',
      target: { scope: 'all', channel: 'text' }, value: { voice: fixtureInventory[0], rate: 1.3 }, expected: null });
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'select-system', value: 'browser',
      expected: { system: null, packageId: null, source: 'local' } });
    const initialPreferences = canon(b.packages.getPlayback(doc.uid).value);
    const initialRecipes = canon(b.packages.list(doc.uid));
    const directLanguages = [];
    for (const arrangement of ['single', 'combination']) for (const selected of [['text'], ['meaning'], channels]) {
      const route = await b.presetDownloads.previewDirect({ arrangement,
        variants: [variant(arrangement === 'single' ? {} : narrator)], channels: selected, ...stamp() });
      directLanguages.push([...new Set(route.preview.jobs.flatMap(job => job.rows.map(row => row.channel)))]);
    }
    const selected = plan => plan.choices.map(choice => ({ id: choice.id }));
    const publish = async draft => b.presetDrafts.publish(draft, 'first-save');
    const singlePlan = await b.presetDownloads.previewDirect({ arrangement: 'single', variants: [
      variant({}, byChannel, ['main-title', 'paragraph-heading', 'scene-heading', 'split', 'full-paragraph'])
    ], ...stamp() });
    const singleDraft = await b.presetDownloads.draftFromDirect(singlePlan, { name: 'Single bank', selections: selected(singlePlan) });
    const single = await publish(singleDraft);
    const reopened = b.presetDrafts.open(doc.uid, single.packageId);
    const reopenedCorrect = canon(reopened.recipe.narrator) === canon(singleDraft.recipe.narrator)
      && canon(reopened.recipe.heading) === canon(singleDraft.recipe.heading);
    b.presetDrafts.discard(reopened);
    const comboPlan = await b.presetDownloads.previewDirect({ arrangement: 'combination', variants: [
      variant(narrator), variant(speaker, { text: ryan }), variant(speaker, { text: byChannel.text })
    ], ...stamp() });
    const comboSelection = comboPlan.choices.map(choice => {
      if (choice.variants.length === 1) return { id: choice.id };
      const primary = choice.variants.find(value => value.profile.voiceId === ryan.voiceId);
      return { id: choice.id, primary: primary.fingerprint,
        alternatives: choice.variants.filter(value => value !== primary).map(value => value.fingerprint) };
    });
    const combo = await publish(await b.presetDownloads.draftFromDirect(comboPlan, { name: 'Role bank', selections: comboSelection }));
    const withException = await b.presetDownloads.previewDirect({ arrangement: 'combination',
      variants: [variant(narrator, { text: byChannel.text }), variant(sentence(paragraph, first), { text: ryan })], ...stamp() });
    const overrideChoice = withException.choices.find(choice => choice.target.segmentId === first.id);
    const overridePrimary = overrideChoice.variants.find(value => value.profile.voiceId === ryan.voiceId).fingerprint;
    const baseWithException = await b.presetDownloads.draftFromDirect(withException, { name: 'Base and scoped choice',
      selections: selected(withException).map(choice => choice.id === overrideChoice.id ? { ...choice, primary: overridePrimary } : choice) });
    const sparse = [baseWithException.recipe.narrator.text.split.profile.voiceId, baseWithException.recipe.exceptions.length,
      baseWithException.recipe.exceptions[0]?.segmentUid === first.uid];
    b.presetDrafts.discard(baseWithException);
    const narrow = await b.presetDownloads.previewDirect({ arrangement: 'combination',
      variants: [variant(sentence(paragraph, first), { text: ryan })], ...stamp() });
    const narrowDraft = await b.presetDownloads.draftFromDirect(narrow, { name: 'One sentence', selections: selected(narrow) });
    const narrowResult = [Object.keys(narrowDraft.recipe.narrator).length, narrowDraft.recipe.exceptions[0].segmentUid === first.uid];
    b.presetDrafts.discard(narrowDraft);
    const live = { identity: fixtureInventory[0], rate: 1.22, pitch: 0.8 };
    const editor = b.presetDrafts;
    const mixedDraft = editor.open(doc.uid);
    const mixed = await publish(editor.replace(mixedDraft, { ...mixedDraft.recipe, name: 'Mixed',
      narrator: { text: { split: { source: 'live', live } }, meaning: combo.narrator.meaning } }));
    const presetLanguages = [];
    for (const choices of [[mixed], [mixed, combo]]) for (const selected of [['text'], ['meaning'], channels]) {
      const plan = await b.presetDownloads.previewPresets({ presets: choices, scope: book, channels: selected,
        representations: split, ...stamp() });
      presetLanguages.push({ channels: [...new Set(plan.jobs.flatMap(job => job.rows.map(row => row.channel)))],
        liveExcluded: plan.jobs[0].rows.filter(row => row.status === 'live-primary').every(row => row.action === 'none'),
        liveCount: plan.totals.liveOmitted });
    }
    const [primaryEN, primaryID] = channels.map(channel => render(paragraph, first, channel, byChannel[channel]));
    const tone = () => new Blob([fixtureToneBytes], { type: 'audio/mpeg' });
    await b.audio.submit([{ ...primaryEN, blob: tone() }, { ...primaryID, blob: tone() }]);
    const inventory = selected => b.presetAudio.verifyInventory({ scope: { ...book, channels: selected }, ...stamp() });
    const all = await inventory(channels), en = await inventory(['text']), id = await inventory(['meaning']);
    const independent = Object.keys(en.byChannel).join() === 'text' && Object.keys(id.byChannel).join() === 'meaning'
      && canon(all.byChannel.text) === canon(en.byChannel.text) && canon(all.byChannel.meaning) === canon(id.byChannel.meaning)
      && [en.byChannel.text, id.byChannel.meaning].every(view => view.profiles.length && view.missing.length);
    const ordered = scene.segments.filter(segment => segment.text?.trim()).map(segment => ({
      segmentId: segment.id, segmentUid: segment.uid,
      profile: getBookRecordedProfileFromDescriptor(render(scene, segment, 'text', getTextStructuredSegmentSpeakerId(segment) === speakerId
        ? ryan : byChannel.text).descriptor)
    }));
    const requirements = [
      { owner: unitOwner, channel: 'text', representation: 'split', profile: getBookRecordedProfileFromDescriptor(primaryEN.descriptor) },
      { owner: speaker, channel: 'meaning', representation: 'split', profile: getBookRecordedProfileFromDescriptor(primaryID.descriptor) },
      { owner: cardOwner(scene), channel: 'text', representation: 'full-conversation', inputs: ordered }
    ];
    const route = b.presetAudio.describeNavigation({ action: 'download', scope: book, channels,
      representations: ['split', 'full-conversation'], requirements, focusOrigin: { id: 'local-audio' } });
    const contextPreview = selection => b.presetDownloads.previewContext(route, { channels: selection, ...stamp() });
    const [combined, enOnly, idOnly] = [await contextPreview(channels), await contextPreview(['text']), await contextPreview(['meaning'])];
    const full = combined.preview.jobs[2].rows.find(row => row.request?.descriptor.engine === 'derived');
    const orderedVoices = full.dependencies.map(id => combined.preview.jobs[2].rows.find(row => row.id === id).request.descriptor.voiceId);
    const oldRoute = b.presetAudio.describeNavigation({ action: 'download', scope: { ...book, ...sentence(paragraph, first) },
      channels: ['text'], representations: split, profile: getBookRecordedProfileFromDescriptor(primaryEN.descriptor) });
    const oldReady = (await b.presetDownloads.previewContext(oldRoute, stamp())).preview.totals.ready;
    const badOrder = (() => { try {
      b.presetAudio.describeNavigation({ action: 'download', scope: book, channels, representations: ['split', 'full-conversation'],
        requirements: [...requirements.slice(0, 2), { ...requirements[2], inputs: [...ordered].reverse() }] });
      return null;
    } catch (error) { return error.code; } })();
    const noAuto = fixtureSynthesisCalls === 0 && b.presetAudio.read(doc.uid).system === 'browser'
      && canon(b.packages.getPlayback(doc.uid).value) === initialPreferences;
    await b.refresh();
    const stale = (await b.presetDownloads.confirm(combined)).stopped?.code;
    const ready = await b.presetDownloads.confirm(await contextPreview(channels));
    if (ready.stopped) throw Error(JSON.stringify(ready.stopped));
    const storedFull = (await inventory(channels)).byChannel.text.storedFull.some(slot => slot.ownerUid === scene.uid);

    const legacyId = crypto.randomUUID();
    const legacy = await b.session.dispatch({ type: 'document.update', payload: { id: doc.id, audioPackage: {
      action: 'create', workspaceUid: doc.uid, packageId: legacyId,
      recipe: { name: 'Legacy', narrator: { text: { split: { profile: combo.narrator.text.split.profile } } },
        heading: {}, speakers: [], exceptions: [], policy: 'skip' }
    } } }, { expectedRevision: b.session.getState().revision });
    if (!legacy.ok) throw Error(legacy.error.message);
    const oldSource = ${JSON.stringify(historical)}.replace(/from '([^']+)'/gu,
      (_, path) => "from '" + new URL(path, location.origin + '/${file}').href + "'");
    const oldReader = await import(URL.createObjectURL(new Blob([oldSource], { type: 'text/javascript' })));
    const owner = b.session.getSnapshot().documents.find(item => item.uid === doc.uid);
    const legacyRecipe = b.packages.list(doc.uid).find(recipe => recipe.packageId === legacyId);
    const standalone = { ...owner, metadata: { ...owner.metadata, bookAudioPackagesV1: { schemaVersion: 1, packages: [legacyRecipe] } } };
    const historicalParity = canon(oldReader.readBookAudioPackages(standalone)) === canon([legacyRecipe])
      && !oldReader.hasCompatibleBookAudioPackages(owner);
    const historicalBlocksWrite = (() => { try {
      oldReader.updateBookAudioPackageMetadata(owner, { workspaceUid: doc.uid, action: 'delete', packageId: legacyId,
        expectedRecipeRevision: 1 });
      return false;
    } catch (error) { return error.code === 'INVALID_AUDIO_PACKAGE'; } })();
    await b.packages.resumeLocalAndActivate(doc.uid, legacyId);
    const legacyActive = b.packages.getPlayback(doc.uid).value.packageId === legacyId;
    const context = recipe => ({ workspaceUid: doc.uid, packageId: recipe.packageId, revision: recipe.revision });
    const request = recipe => ({ target: { ...book, ...narrator }, channel: 'text', representation: 'split', live,
      packageContext: context(recipe) });
    const oldRejected = await b.presetPlayback.previewRoleOverride(request({ packageId: legacyId, revision: 1 }))
      .then(() => null, error => error.code);
    await b.presetPlayback.activate(await b.presetPlayback.previewActivation({
      scope: { ...book, ...narrator }, channels: ['text'], representations: split, packageContext: context(mixed)
    }));
    const before = canon(b.packages.getPlayback(doc.uid).value);
    const roleSet = await b.presetPlayback.previewRoleOverride(request(mixed));
    const copiedRejected = await b.presetPlayback.applyRoleOverride(structuredClone(roleSet)).then(() => false, () => true);
    const keys = await b.presetPlayback.applyRoleOverride(roleSet);
    const covered = keys.length === roleSet.rows.length && keys.length > 1
      && roleSet.rows.every(row => row.target.cardId !== scene.id && row.channel === 'text' && row.unitUid);
    const next = await b.presetPlayback.previewRoleOverride(request(mixed));
    const exact = await b.presetPlayback.setOverride({ ...request(mixed), target: { ...book, ...sentence(paragraph, first) } });
    const overlapRejected = await b.presetPlayback.applyRoleOverride(next).then(() => null, error => error.code);
    const beforeUpdate = await b.presetPlayback.previewRoleOverride(request(mixed));
    const edited = editor.open(doc.uid, mixed.packageId);
    const revised = await editor.publish(editor.replace(edited, { ...edited.recipe, name: 'Updated', exceptions: [{
      ...sentence(paragraph, first), unitId: unit.id, unitUid: unit.uid, channel: 'text', representation: 'split',
      assignment: { source: 'unassigned' }
    }] }), 'update');
    const invalidated = await b.presetPlayback.applyRoleOverride(beforeUpdate).then(() => null, error => error.code);
    const unconfigured = await b.presetPlayback.previewRoleOverride(request(revised)).then(() => null, error => error.code);
    return { directLanguages, presetLanguages, reopenedCorrect, single: [single.narrator.text.full.profile.voiceId,
      single.narrator.meaning.split.profile.voiceId, single.heading.text.heading.profile.pitch, single.mainTitle.meaning.heading.profile.rate, single.exceptions.length],
      combo: [combo.narrator.text.split.profile.voiceId, combo.speakers[0].channels.text.split.profile.voiceId,
        combo.speakers[0].channels.text.split.alternatives[0].voiceId, combo.exceptions.length],
      narrowResult, sparse, independent, routeExact: canon(route.requirements) === canon(requirements),
      jobs: [combined.preview.jobs.length, enOnly.preview.jobs.length, idOnly.preview.jobs.length], orderedVoices, oldReady, badOrder,
      noAuto, stale, storedFull, legacyActive, historicalParity, historicalBlocksWrite, oldRejected, copiedRejected, covered, exact: keys.includes(exact),
      overlapRejected, invalidated, unconfigured, overridesCleared: b.presetPlayback.captureOverrides(context(mixed)).size === 0
        && b.presetPlayback.captureOverrides(context(revised)).size === 0,
      preserved: initialRecipes === '[]' && before === canon(b.packages.getPlayback(doc.uid).value) };
  })()`);
  const languages = [['text'], ['meaning'], ['text', 'meaning']];
  assert.deepEqual(result.directLanguages, [...languages, ...languages]);
  assert.deepEqual(result.presetLanguages.map(row => row.channels), [...languages, ...languages]);
  assert(result.presetLanguages.every(row => row.liveExcluded));
  assert(result.presetLanguages[0].liveCount > 0 && result.presetLanguages[1].liveCount === 0);
  assert.deepEqual(result.single, ['en-GB-SoniaNeural', 'id-ID-GadisNeural', 2, -5, 0]);
  assert.deepEqual(result.combo, ['en-GB-SoniaNeural', 'en-GB-RyanNeural', 'en-GB-SoniaNeural', 0]);
  assert.deepEqual(result.narrowResult, [0, true]);
  assert.deepEqual(result.sparse, ['en-GB-SoniaNeural', 1, true]);
  assert.equal(result.reopenedCorrect, true);
  assert.equal(result.independent, true);
  assert.equal(result.routeExact, true);
  assert.deepEqual(result.jobs, [3, 2, 1]);
  assert.equal(new Set(result.orderedVoices).size, 2);
  assert.equal(result.oldReady, 1);
  assert.equal(result.badOrder, 'STALE_AUDIO_PLAN');
  assert.equal(result.noAuto, true);
  assert.equal(result.stale, 'AUDIO_PLAN_STALE');
  assert.equal(result.storedFull, true);
  assert.equal(result.legacyActive, true);
  assert.equal(result.historicalParity, true);
  assert.equal(result.historicalBlocksWrite, true);
  assert.equal(result.oldRejected, 'INVALID_PRESET_OVERRIDE');
  assert.equal(result.copiedRejected, true);
  assert.equal(result.covered, true);
  assert.equal(result.exact, true);
  assert.equal(result.overlapRejected, 'STALE_PRESET_OVERRIDE');
  assert.equal(result.invalidated, 'STALE_PRESET_OVERRIDE');
  assert.equal(result.unconfigured, 'INVALID_PRESET_OVERRIDE');
  assert.equal(result.overridesCleared, true);
  assert.equal(result.preserved, true);
  console.log('PASS F6-C2-HF1 independent languages, exact contextual composition, hierarchical drafts and atomic override review');
}
