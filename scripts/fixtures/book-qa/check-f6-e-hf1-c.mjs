import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkOwnerIntegrationCorrections({ evaluate, wait, call }) {
  const q = JSON.stringify;
  const read = selector => `document.querySelector(${q(selector)})`;
  const press = async (element, label = element) => {
    await wait(`${element} && !${element}.matches(':disabled')`, label);
    await evaluate(`${element}.click(); true`);
  };
  const named = (selector, label) => press(`[...document.querySelectorAll(${q(`${selector} button`)})]`
    + `.find(button => button.textContent.trim() === ${q(label)})`, label);
  const set = (selector, value) => evaluate(`setControlValue(${read(selector)}, ${q(value)}); true`);
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf1-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async (file, dark = false) => {
    await evaluate(`(async () => { document.documentElement.classList.toggle('dark', ${dark});
      await new Promise(resolve => setTimeout(resolve, 230)); return true; })()`);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'));
    const png = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(file, gallery), Buffer.from(png.data, 'base64'));
  };
  const metrics = (width, height, mobile) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  const seed = await evaluate(`(async () => {
    const b = fixtureBook();
    const doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const { getTextStructuredSpeakerRegistry } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const card = doc.blocks.find(row => row.blockType === 'paragraph');
    const scene = doc.blocks.find(row => row.blockType === 'conversation');
    const speakers = getTextStructuredSpeakerRegistry(doc);
    const native = getBookBodyGenerationRequests(doc, card, 'text', { segment: card.segments[0], options: {
      generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', pitch: 0, rate: 0 }
    } })[0];
    const recorded = { source: 'recorded', profile: getBookRecordedProfileFromDescriptor(native.descriptor) };
    const live = { source: 'live', live: { identity: fixtureInventory[0], rate: 1.21 } };
    fixtureSetInventory([ ...fixtureInventory, { voiceURI: 'fixture:libby', name: 'Microsoft Libby - English (United Kingdom)', lang: 'en-GB' }]);
    const draft = b.presetDrafts.open(doc.uid);
    const recipe = await b.presetDrafts.publish(b.presetDrafts.replace(draft, { ...draft.recipe, name: 'Owner retest cast',
      narrator: { text: { split: live }, meaning: { split: { source: 'live', live: { identity: fixtureInventory[1] } } } },
      speakers: speakers.map(speaker => ({ speakerId: speaker.id, channels: { text: { split: recorded } } })), policy: 'skip' }), 'first-save');
    const scope = { workspaceId: doc.id, workspaceUid: doc.uid };
    const packageContext = { workspaceUid: doc.uid, packageId: recipe.packageId, revision: recipe.revision };
    const stamp = () => ({ expectedRevision: b.session.getState().revision, expectedCoverageRevision: b.audio.getCoverageRevision(), isCurrent: () => true });
    const request = { scope: { ...scope, cardId: scene.id, cardUid: scene.uid }, channels: ['text'], representations: ['full-conversation'] };
    const approved = await b.presetDownloads.previewPresets({ ...request, presets: [packageContext], ...stamp() });
    const composed = await b.presetDownloads.confirm(approved);
    if (composed.stopped) throw Error(JSON.stringify(composed.stopped));
    const composedRow = approved.jobs[0].rows.find(row => row.representation === 'full-conversation');
    const ready = await b.audio.readRuntime(composedRow.request, { withUrl: false });
    const noOp = await b.presetDownloads.confirm(await b.presetDownloads.previewPresets({ ...request, presets: [packageContext], ...stamp() }));
    window.hf1c = { b, doc, card, scene, recipe, packageContext, speakers, composedRow, initialCalls: fixtureSynthesisCalls };
    return { preset: recipe.packageId, stored: ready.status, composition: approved.totals.composable,
      workTotal: composed.work.total, noOp: noOp.work, speaker: speakers.find(speaker => scene.units.some(unit => unit.speakerId === speaker.id))?.id };
  })()`);
  assert.equal(seed.stored, 'ready');
  assert.equal(seed.composition, 1);
  assert.ok(seed.workTotal > 1);
  assert.deepEqual(seed.noOp, { total: 0, processed: 0, committed: 0, remaining: 0 });

  const sidebar = '[data-book-qa-sidebar]';
  const quick = `${sidebar} [data-d1-quick-system]`;
  const launcher = `${sidebar} [data-book-qa-open-studio="workspace"]`;
  const tools = `${sidebar} [aria-label="Book workspace tools"]`;
  const badge = '[data-book-audio-authority-badge]';
  assert.equal(await evaluate(`document.querySelectorAll(${q(launcher)}).length`), 1);
  assert.ok(await evaluate(`${read(launcher)}.closest('[data-d1-quick-system]') === ${read(quick)}`));
  assert.equal(await evaluate(`Boolean(${read(tools)}.querySelector('[data-book-qa-open-studio="library"]'))`), false);
  await press(read(`${tools} [data-book-qa-system-toggle]`));
  await wait(`Boolean(${read(`${tools} [data-book-qa-system-panel]`)})`, 'System settings disclosure');
  await press(read(`${tools} [data-book-qa-system-toggle]`));
  await press(read(`${quick} [data-d1-quick-choose="browser"]`));
  await wait(`${read(badge)}?.textContent.trim() === 'Browser TTS'`, 'Reader Browser TTS selection');
  await press(read(`${quick} [data-d1-quick-choose="local"]`));
  await wait(`${read(badge)}?.textContent.trim() === 'Local Audio'`, 'Reader Local Audio selection');
  await press(read(`${quick} [data-d1-quick-choose="preset"]`));
  const presetPicker = await evaluate(`Array.from(${read(quick)}.querySelectorAll('select')).find(x => [...x.options].some(o => o.value === ${q(seed.preset)}))?.outerHTML`);
  assert.ok(presetPicker);
  const choose = `(() => { const picker = Array.from(${read(quick)}.querySelectorAll('select')).find(x => [...x.options].some(o => o.value === ${q(seed.preset)}));
    setControlValue(picker, ${q(seed.preset)}); return true; })()`;
  await evaluate(choose);
  const review = `${quick} [data-d1-preset-review]`;
  await wait(`${read(review)}?.querySelector('button:last-child').textContent.trim() === 'Confirm'`, 'compact sidebar Confirm');
  assert.ok(await evaluate(`getComputedStyle(${read(review)}.querySelector('button:last-child')).whiteSpace === 'nowrap'`));
  await snap('sidebar-confirm-light.png');
  await named(review, 'Confirm');
  await wait(`${read(badge)}?.textContent.trim().startsWith('Preset')`, 'Reader Preset selection');
  await evaluate(`${read(`${tools} [data-book-qa-system-toggle]`)}.scrollIntoView({ block: 'end', behavior: 'instant' }); true`);
  await snap('sidebar-reader-light.png');

  await press(read(launcher));
  const studio = '[data-book-qa-audio-studio]';
  const presetExpanded = '[data-b7-expand-system="preset"]';
  await wait(`Boolean(${read(presetExpanded)})`, 'Preset settings open');
  if (!await evaluate(`${read(presetExpanded)}.getAttribute('aria-expanded') === 'true'`)) await press(read(presetExpanded));
  const settings = '[data-b7-player-area]';
  await named(`${settings} [data-b7-system-box="preset"]`, 'Details');
  await named(settings, 'Temporary Override');
  const modal = '[role=dialog][aria-labelledby="book-temporary-override-title"]';
  await wait(`Boolean(${read(modal)})`, 'temporary override editor');
  assert.equal(await evaluate(`${read(modal)}.querySelector('[aria-label="Override mode"] button[aria-pressed=true]').textContent.trim()`), 'Full');
  assert.ok(await evaluate(`Array.from(${read(modal)}.querySelectorAll('button')).some(x => x.textContent.includes('suggested voice') && x.textContent.includes('Sonia'))`));
  await named(modal, 'Part');
  const role = `${modal} select[aria-label="Override role"]`, voice = `${modal} label select`;
  const pick = uri => evaluate(`(() => { const select = ${read(voice)};
    setControlValue(select, [...select.options].find(option => option.value.includes(${q(uri)})).value); return true; })()`);
  await pick('fixture:libby');
  await set(role, 'heading');
  await pick('fixture:sonia');
  await set(role, 'narrator');
  await pick('fixture:libby');
  await named(modal, 'ID');
  await pick('fixture:gadis');
  await named(modal, 'EN');
  await set(role, `speaker:${seed.speaker}`);
  await pick('fixture:libby');
  await named(modal, 'Review');
  await wait(`${read(modal)}.textContent.includes('Review affected slots')`, 'Part review retains earlier selections');
  await snap('override-part-desktop-dark.png', true);
  await named(modal, 'Apply');
  await wait(`!${read(modal)}`, 'Part applied atomically');
  await named(settings, 'Edit Override');
  await named(modal, 'Full');
  assert.ok(await evaluate(`${read(modal)}.textContent.includes('Full replaces the current Part choices')`));
  await named(modal, 'Cancel');
  assert.equal(await evaluate('hf1c.b.presetPlayback.readExplicitOverride(hf1c.packageContext).applied.mode'), 'part');

  await named(studio, 'Close');
  const player = "fixtureProps('[data-global-player]', 'readPlayer')()";
  const act = (prop, args) => `fixtureProps('[data-text-structured-player]', '${prop}')(${args}); true`;
  const stop = async () => {
    await press(read('[data-global-player] button[aria-label="Stop playback"]'));
    await wait(`${player}.transport.phase === 'idle'`, 'Reader stopped');
  };
  await evaluate('fixtureSpeechDuration = 5000; ' + act('onPlayBookHeading', "null, 'text-only'"));
  await wait("fixtureSpeech.at(-1)?.voice === 'fixture:libby'", 'Part Title uses exact temporary voice');
  await stop();
  await evaluate(act('onPlayBookHeading', "hf1c.card.id, 'text-only'"));
  await wait("fixtureSpeech.at(-1)?.voice === 'fixture:sonia'", 'Part Headings uses independent temporary voice');
  await stop();
  await evaluate(act('onPlaybackRepresentationModeChange', "'full'"));
  await wait("fixtureProps('[data-text-structured-player]', 'playbackRepresentationMode') === 'full'", 'Full representation selected');
  await evaluate('fixtureSpeech.length = 0; ' + act('onPlayCard', "hf1c.card.id, { playbackChannelMode: 'text-only' }"));
  await wait(`fixtureSpeech.length > 0`, 'Full or heading begins');
  if (await evaluate("fixtureSpeech.at(-1)?.voice === 'fixture:sonia'")) await evaluate('fixtureEndStep(); true');
  await wait(`fixtureSpeech.at(-1)?.voice === 'fixture:libby' && ${player}.nowPlaying?.actualRepresentation === 'full'`, 'Part Narrator applies to Full Paragraph');
  await snap('reader-actual-override-light.png');
  await stop();
  await evaluate('fixtureSpeech.length = 0; ' + act('onPlayCard', "hf1c.scene.id, { playbackChannelMode: 'text-only' }"));
  await wait('fixtureSpeech.length > 0', 'scoped Full Conversation starts');
  if (await evaluate("fixtureSpeech.at(-1)?.voice === 'fixture:sonia'")) await evaluate('fixtureEndStep(); true');
  await wait('fixtureSpeech.some(event => event.voice === "fixture:libby")', 'ready Full Conversation defers to its exact Part cast');
  await stop();
  await evaluate(`window.hf1Unit = hf1c.scene.units.find(row => row.speakerId === ${q(seed.speaker)}); fixtureSpeech.length = 0; `
    + act('onPlayUnit', '{ workspaceId: hf1c.doc.id, workspaceUid: hf1c.doc.uid, blockId: hf1c.scene.id, unitId: hf1Unit.id }'));
  await wait('fixtureSpeech.at(-1)?.voice === "fixture:libby"', 'Full Unit applies the captured Speaker override through Split');
  await stop();
  const scale = await evaluate(`(async () => {
    const { b, doc, recipe, card, packageContext } = hf1c;
    const { createBookQaPresetPlayback } = await import('/src/services/bookQaPresetPlaybackService.js');
    const { canonicalJsonStringify } = await import('/src/domain/text/textCanonicalFingerprintDomain.js');
    const snapshot = structuredClone(b.session.getSnapshot());
    const sample = snapshot.segments.find(segment => segment.id === card.segments.at(-1).id);
    for (let index = 0; index < 280; index++) snapshot.segments.push({ ...sample, id: 'hf1-scale-' + index, uid: crypto.randomUUID(), order: sample.order + index + 1 });
    const service = createBookQaPresetPlayback({ getSnapshot: () => snapshot, getDurableSnapshot: async () => ({ snapshotFingerprint: canonicalJsonStringify(snapshot) }),
      audio: b.audio, preferences: { get: b.packages.getPlayback, subscribe: b.packages.subscribePlayback } });
    const preview = await service.previewExplicitOverride({ packageContext, mode: 'full', choices: { all: { text: { identity: fixtureInventory[0] } } } });
    await service.applyExplicitOverride(preview);
    const result = { count: preview.counts.all.text, bankSize: service.captureOverrides(packageContext).size,
      sameRecipe: JSON.stringify(b.packages.list(doc.uid).find(row => row.packageId === recipe.packageId)) === JSON.stringify(recipe),
      composed: (await b.audio.readRuntime(hf1c.composedRow.request, { withUrl: false })).status, sameSynthesisCalls: fixtureSynthesisCalls === hf1c.initialCalls };
    service.dispose();
    return result;
  })()`);
  assert.ok(scale.count >= 280);
  assert.equal(scale.bankSize, 1);
  assert.equal(scale.composed, 'ready');
  assert.ok(scale.sameRecipe && scale.sameSynthesisCalls);

  await press(read(launcher));
  await wait(`Boolean(${read(presetExpanded)})`, 'Preset settings reopened');
  if (!await evaluate(`${read(presetExpanded)}.getAttribute('aria-expanded') === 'true'`)) await press(read(presetExpanded));
  if (await evaluate(`[...${read(settings)}.querySelectorAll('button')].some(button => button.textContent.trim() === 'Details')`)) {
    await named(`${settings} [data-b7-system-box="preset"]`, 'Details');
  }
  await named(settings, 'Edit Override');
  await metrics(390, 844, true);
  await wait('innerWidth === 390', '390 px override view');
  await snap('override-part-mobile390-light.png');
  await named(modal, 'ID');
  await set(role, 'narrator');
  await set(voice, '');
  await named(modal, 'Review');
  await named(modal, 'Apply');
  await wait(`!${read(modal)}`, 'individual ID removal applied');
  assert.ok(await evaluate(`(() => { const { narrator } = hf1c.b.presetPlayback.readExplicitOverride(hf1c.packageContext).applied.choices;
    return narrator.text.identity.voiceURI === 'fixture:libby' && !narrator.meaning; })()`));
  await named(settings, 'Clear All');
  await named(modal, 'Review');
  await wait(`${read(modal)}.textContent.includes('Apply to clear')`, 'clear all confirmation');
  await named(modal, 'Apply');
  await wait(`!${read(modal)}`, 'override cleared');
  assert.equal(await evaluate('Boolean(hf1c.b.presetPlayback.readExplicitOverride(hf1c.packageContext).applied)'), false);
  await press(read(`[data-c4-preset-download-link="${seed.preset}"]`), 'Player Settings opens the linked preset scope');
  await press(read('[data-b7-preset-scope="selected"]'));
  await wait(`Boolean(${read('[data-b7-preset-use-all]')})`, 'Selected can narrow a linked scope');
  await press(read('[data-b7-preset-use-all]'));
  assert.equal(await evaluate(`Boolean(${read('[data-b7-preset-use-all]')})`), false);
  await press(read('[data-book-qa-studio-close]'));
  await metrics(360, 800, true);
  await wait('innerWidth === 360', '360 px Quick Audio view');
  await press(read('[data-book-qa-quick-audio-trigger="mobile"]'));
  const popover = '[data-book-qa-quick-audio-popover]';
  await wait(`Boolean(${read(popover)})`, 'mobile Quick Audio opens');
  assert.equal(await evaluate(`[...${read(popover)}.querySelectorAll('button')].filter(x => x.textContent.trim() === 'Audio Control Center').length`), 1);
  await snap('quick-audio-mobile360-dark.png', true);
  assert.equal(await evaluate("Boolean(document.querySelector('vite-error-overlay'))"), false);
  console.log('PASS E07/E09 linked UI, native heading and Full playback, 360/390 px and scalable Full ' + JSON.stringify(scale));
}
