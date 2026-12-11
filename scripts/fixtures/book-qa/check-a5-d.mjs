import assert from 'node:assert/strict';

export async function checkA5Integration({ evaluate, wait, call }) {
  const q = JSON.stringify;
  const reader = '[data-text-structured-player]';
  const toolbar = '[data-book-reader-main-toolbar]';
  const player = '[data-global-player]';
  const dialog = '[role="dialog"][aria-label="Book Player Settings"]';
  const enabled = selector => wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector, 3500);
  const click = async selector => {
    await enabled(selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const button = (scope, label) => evaluate(`[...document.querySelectorAll(${q(scope + ' button')})]
    .find(button => button.textContent.trim() === ${q(label)}).click(); true`);
  const opened = () => wait(`Boolean(document.querySelector(${q(dialog)}))`, 'Book Player Settings opens');
  const configure = async options => {
    await click('[data-book-open-player-settings]');
    await opened();
    for (const [label, value, legend] of options) await evaluate(`(() => {
      const panel = document.querySelector(${q(dialog)});
      const group = ${legend ? `[...panel.querySelectorAll('fieldset')].find(node => node.querySelector(':scope > legend')?.textContent === ${q(legend)})` : 'panel'};
      const select = [...group.querySelectorAll('label')].find(node => node.firstChild.textContent.trim() === ${q(label)}).querySelector('select');
      setControlValue(select, ${q(value)});
      return true;
    })()`);
    await button(dialog, 'Close');
    await wait(`!document.querySelector(${q(dialog)})`, 'Book Player Settings closes');
  };
  const toggle = (label, checked) => evaluate(`(() => {
    const input = [...document.querySelectorAll('[data-book-interaction] label')].find(label => label.textContent.trim() === ${q(label)}).querySelector('input');
    if (input.checked !== ${checked}) input.click();
    return true;
  })()`);
  const transport = label => click(`${player} [aria-label="${label}"]`);
  const idle = () => wait("document.querySelector('[data-global-player]').dataset.playerPhase === 'idle'", 'idle transport');
  const stop = async () => { await transport('Stop playback'); await idle(); };
  const read = (filter, label) => wait(`(() => {
    const p = fixturePlayback().nowPlaying;
    return (${filter}) && p;
  })()`, label, 5000);
  const finishStep = () => evaluate('fixtureEndStep(); true');
  const mode = name => click(`${toolbar} [data-shared-reader-mode-option="${name}"]`);
  const style = name => click(`[data-shared-full-presentation-option="${name}"]`);
  const card = id => `[data-shared-card-id="${id}"]`;
  const utterances = () => evaluate('fixtureSpeech.length');
  const segment = (id, channel = 'text') => `[data-shared-card-segment="${id}"][data-shared-card-channel="${channel}"]`;
  await evaluate(`window.fixtureSpeechDuration = 60000;
    window.fixturePlayback = () => fixtureProps(${q(player)}, 'readPlayer')();
    window.fixtureTree = () => fixtureProps(${q(reader)}, 'documentTree');
    true`);
  await click('[data-text-main-reader-option="shared"]');
  await enabled(toolbar);
  await click(`${toolbar} [data-shared-reading-language-option="en-id"]`);
  const mixed = await evaluate(`(() => {
    const tree = fixtureTree(), [p, c] = tree.blocks;
    return { id: tree.id, uid: tree.uid, paragraph: p.id, conversation: c.id, first: p.segments[0].id,
      selected: p.segments[1].id, nextUnit: p.units[1].segments[0].id };
  })()`);
  await configure([['Global sequence', 'text-meaning']]);
  await style('clear');

  const en = '[data-shared-workspace-play-channel="text"]';
  const id = '[data-shared-workspace-play-channel="meaning"]';
  const generic = '[data-shared-workspace-play]';
  let before = await utterances();
  await click(en);
  const enStart = await read("p.state === 'playing' && p.channel === 'text'", 'Workspace EN starts');
  await finishStep();
  await read("p.state === 'playing' && p.channel === 'text' && p.precision === 'segment'", 'Workspace EN remains monolingual after title');
  assert.equal(enStart.commandTarget.documentChannel, 'text-only');
  assert.equal(enStart.playbackPolicy.sequence, 'text-only');
  assert.equal(await evaluate(`document.querySelector(${q(en)}).getAttribute('aria-label')`), 'Stop Workspace EN');
  assert.equal(await evaluate(`document.querySelector(${q(generic)}).getAttribute('aria-label')`), 'Play Workspace');
  assert((await evaluate(`fixtureSpeech.slice(${before}).map(item => item.voice)`)).every(voice => voice === 'fixture:sonia'));
  before = await utterances();
  await click(id);
  const idStart = await read("p.state === 'playing' && p.channel === 'meaning'", 'Workspace ID replaces EN');
  assert.notEqual(idStart.sessionId, enStart.sessionId);
  assert.equal(idStart.commandTarget.documentChannel, 'meaning-only');
  assert((await evaluate(`fixtureSpeech.slice(${before}).map(item => item.voice)`)).every(voice => voice === 'fixture:gadis'));
  await click(id);
  await idle();
  await click(generic);
  const all = await read("p.state === 'playing' && p.channel === 'text'", 'Generic Workspace play runs global profile');
  assert.equal(all.commandTarget.documentChannel, undefined);
  assert.equal(all.playbackPolicy.sequence, 'text-meaning');
  const launches = await utterances();
  await style('structured');
  await mode('card');
  await mode('focus');
  await mode('segment');
  await mode('full');
  await style('clear');
  assert.equal(await utterances(), launches);
  assert.equal((await evaluate('fixturePlayback().nowPlaying')).sessionId, all.sessionId);
  await finishStep();
  const bilingual = await read("p.state === 'playing' && p.channel === 'meaning'", 'Generic Workspace retains bilingual sequence');
  assert.equal(bilingual.sessionId, all.sessionId);
  await stop();
  console.log('PASS A5-D Workspace channels, actual TTS voice, identity, generic profile and view switching');

  await toggle('Tap to Play', false);
  await click(`${card(mixed.paragraph)} ${segment(mixed.selected, 'meaning')}`);
  await click(`[data-shared-clear-from-here="${mixed.paragraph}"]`);
  const selected = await read(`p.segment?.id === ${q(mixed.selected)} && p.scope === 'from-here'`, 'Full Clear starts selected Sentence');
  assert.equal(selected.commandTarget.segmentId, mixed.selected);
  await click(`[data-shared-clear-card-from-here="${mixed.paragraph}"]`);
  const cardStart = await read(`p.segment?.id === ${q(mixed.first)} && p.scope === 'from-here'`, 'Full Clear starts Card anchor separately');
  assert.notEqual(cardStart.sessionId, selected.sessionId);
  await stop();
  await configure([['From Here boundary', 'unit'], ['Repeat', 'twice', 'From Here'], ['Channel sequence', 'meaning-only', 'From Here']]);
  await mode('segment');
  const box = `[data-shared-segment-study-box="${mixed.paragraph}"]`;
  const surface = channel => `${box} [data-study-box-channel="${channel}"]`;
  for (const [tap, continuation, path, result] of [
    [false, false, 'surface', null], [false, true, 'inline', null],
    [true, false, 'surface', 'segment'], [true, true, 'inline', 'from-here']
  ]) {
    await toggle('Tap to Play', tap);
    await toggle('Continue From Here', continuation);
    await click(surface('meaning') + (path === 'inline' ? ' [role="button"]' : ''));
    await wait(`document.querySelector(${q(surface('meaning'))})?.dataset.studyBoxSelectedEdge === 'meaning'`, 'Study Box authoritative ID selection');
    if (!result) {
      await idle();
      continue;
    }
    const step = await read(`p.state === 'playing' && p.scope === ${q(result)} && p.channel === 'meaning'`, 'Study Box plays through shared command');
    if (continuation) {
      assert.equal(step.boundary, 'unit');
      assert.equal(step.repeatCount, 2);
      await transport('Pause playback');
      await read("p.state === 'paused' && p.channel === 'meaning'", 'Study Box pause preserves actual ID');
      await wait(`document.querySelector(${q(surface('meaning'))})?.dataset.studyBoxChannelState === 'paused'`, 'Study Box paused state');
      await transport('Resume playback');
      await read("p.state === 'playing'", 'Study Box resumes playback');
    }
    await stop();
  }
  await toggle('Tap to Play', false);
  await click(surface('meaning'));
  await click(`${box} [data-study-box-action="play-en"]`);
  await read("p.state === 'playing' && p.channel === 'text' && p.scope === 'segment'", 'Dedicated EN overrides selected ID');
  assert(await evaluate(`document.querySelector(${q(surface('meaning'))}).dataset.studyBoxSelectedEdge === 'meaning'
    && document.querySelector(${q(surface('text'))}).dataset.studyBoxChannelState === 'playing'`));
  await stop();
  const initialFocus = await evaluate(`document.querySelector(${q(box)}).dataset.sharedSegmentFocus`);
  await evaluate(`(() => {
    const box = document.querySelector(${q(box)});
    const controls = [...box.querySelectorAll('button')];
    const next = controls.find(button => /Next sentence/i.test(button.getAttribute('aria-label') || '') && !button.disabled)
      || controls.find(button => /Previous sentence/i.test(button.getAttribute('aria-label') || '') && !button.disabled);
    next.click();
    return true;
  })()`);
  await wait(`document.querySelector(${q(box)}).dataset.sharedSegmentFocus !== ${q(initialFocus)}`, 'Study Box navigation updates focus');
  assert(await evaluate(`!document.querySelector(${q(box + ' [data-study-box-selected-edge]')})`));
  console.log('PASS A5-D selected and Card From Here, Study Box surface/inline, Tap/Continue, independent ID selection and EN playing, navigation/pause');

  await configure([['Requested audio representation', 'full'], ['Global sequence', 'text-only']]);
  await mode('full');
  await style('clear');
  await click(en);
  await read("p.state === 'playing' && p.precision === 'heading'", 'Full command starts saved title');
  await finishStep();
  const full = await read("p.state === 'playing' && p.precision === 'card'", 'Full Card plays with Card precision');
  assert.equal(full.segment, null);
  assert.equal(full.timeline, null);
  await mode('segment');
  await enabled(`${box} [data-study-box-replace-full]`);
  const isLocked = () => evaluate(`[...document.querySelectorAll(${q(box + ' [data-study-box-action]')})].every(button => button.disabled)
    && document.querySelector(${q(surface('meaning') + ' [role="button"]')}).getAttribute('aria-disabled') === 'true'`);
  assert(await isLocked());
  await toggle('Tap to Play', true);
  await click(surface('meaning'));
  await click(`${card(mixed.paragraph)} [data-shared-segment-context] ${segment(mixed.nextUnit)}`);
  await wait(`document.querySelector(${q(box)}).dataset.sharedSegmentFocus === ${q(mixed.nextUnit)}`, 'Locked Full still allows Study Box navigation');
  await transport('Pause playback');
  const paused = await read("p.state === 'paused' && p.precision === 'card'", 'Full Pause remains owned');
  assert.equal(paused.sessionId, full.sessionId);
  assert(await isLocked());
  await click(`${box} [data-study-box-replace-full]`);
  await enabled(`${box} [data-study-box-action="play-en"]`);
  await mode('full');
  await style('clear');
  await click(generic);
  await read("p.state === 'playing' && p.precision === 'heading' && !p.commandTarget.documentChannel", 'Fresh generic Full command replaces quick play');
  await finishStep();
  const fresh = await read("p.state === 'playing' && p.precision === 'card'", 'New Full Card owner');
  assert.notEqual(fresh.sessionId, full.sessionId);
  await mode('segment');
  await enabled(`${box} [data-study-box-replace-full]`);
  assert(await isLocked());
  await click(`${box} [data-study-box-replace-full]`);
  await click(`${box} [data-study-box-action="play-en"]`);
  const split = await read("p.state === 'playing' && p.precision === 'segment'", 'Explicit Full replacement starts Split');
  assert.notEqual(split.sessionId, fresh.sessionId);
  await stop();
  console.log('PASS A5-D Full ownership survives browse/Pause, fresh sessions cannot inherit replacement permission');
  const studioTab = tab => click(`[data-book-qa-studio-tab="${tab}"]`);
  await click('[data-book-qa-open-studio="library"]');
  await studioTab('transfer');
  await enabled('[data-book-qa-transfer-section]');
  const packageInfo = await evaluate(`(async () => {
    const connection = fixtureBook();
    const workspace = fixtureTree();
    const block = workspace.blocks[0], unit = block.units[0];
    const legacy = fixtureProps('[data-book-qa-transfer-section]', 'preferences');
    const prefs = { ...legacy, edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural',
      edgeRate: legacy.edgeRate === -20 ? -15 : -20 };
    const { captureBookBodyPackageProfiles, getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const options = { text: { preferences: prefs }, meaning: { preferences: prefs } };
    const approval = ({ channel, profile }) => ({
      identity: fixtureInventory[channel === 'text' ? 0 : 1], providerVoiceId: profile.voiceId, method: 'confirmed'
    });
    const recipe = { name: 'Integrated A5-D voices', policy: 'auto', ...captureBookBodyPackageProfiles(workspace, options, approval),
      heading: captureBookHeadingPackageProfiles(workspace, options, approval) };
    const packageId = crypto.randomUUID();
    const result = await connection.session.dispatch({ type: 'document.update', payload: { id: workspace.id,
      audioPackage: { workspaceUid: workspace.uid, action: 'create', packageId, recipe }
    } }, { expectedRevision: connection.session.getState().revision });
    if (!result.ok) throw Error(result.error.message);
    const seed = preferences => connection.audio.submit(unit.segments.map(segment => ({
      ...getBookBodyGenerationRequests(workspace, block, 'text', { segment, options: { preferences } })[0],
      blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' })
    })));
    await seed(prefs);
    await connection.packages.updatePlayback(workspace.uid, { packageId });
    window.fixtureSeedCurrent = () => seed(legacy);
    return { packageId, last: unit.segments.at(-1).id, packageRenderRate: prefs.edgeRate };
  })()`);
  await studioTab('library');
  await click('[data-book-qa-lib-subview-btn="recordings"]');
  await click('[data-book-qa-check-unit-eligibility]');
  const packageZipStatus = '[data-book-qa-unit-eligibility-channel="text"] [data-book-qa-unit-zip-status="eligible"]';
  await wait(`Boolean(document.querySelector(${q(packageZipStatus)}))`, 'package-specific Unit WAV check eligible');
  assert(await evaluate(`document.querySelector(${q(packageZipStatus)}).textContent.includes('active Audio Package')`));
  await studioTab('transfer');
  await enabled('[data-book-qa-listening-authority]');
  await evaluate("setControlValue(document.querySelector('[data-book-qa-listening-channels]'), 'text'); true");
  for (const rep of ['main-title', 'heading', 'full', 'split']) await click(`[data-book-qa-listening-rep="${rep}"]`);
  const exported = () => evaluate("fixtureExportedBlobs.filter(blob => blob.type === 'application/zip').length");
  const inspectLastZip = () => evaluate(`(async () => {
    const { parseTextStructuredAudioZipCentralDirectory, readTextStructuredAudioZipRuntimeBlob } = await import('/src/services/audio/textStructuredAudioZipArchiveService.js');
    const { validateBookAudioBytes } = await import('/src/services/audio/bookQaAudioBytes.js');
    const archiveFile = fixtureExportedBlobs.filter(blob => blob.type === 'application/zip').at(-1);
    const entries = await parseTextStructuredAudioZipCentralDirectory(archiveFile, { strict: true });
    const zipEntry = entries[0];
    const bytes = await readTextStructuredAudioZipRuntimeBlob({ archiveFile, zipEntry, mimeType: 'audio/wav' });
    return { count: entries.length, filename: zipEntry.filename, sampleRate: (await validateBookAudioBytes(bytes, 'wav')).sampleRate };
  })()`);
  // 1. D5 Package-Aware Listening ZIP (default Voice Source = Active Audio Package)
  const initialZipCount = await exported();
  await click('[data-book-qa-listening-export-btn]');
  await wait("document.querySelector('[data-book-qa-transfer-status]')?.textContent.includes('1 1× Unit WAV')", 'active package exports its own 1× Unit WAV');
  assert.equal(await exported(), initialZipCount + 1);
  const pkgZip = await inspectLastZip();
  assert.equal(pkgZip.count, 1);
  assert.match(pkgZip.filename, /Full_Section\//);
  assert(pkgZip.filename.includes(`_R${packageInfo.packageRenderRate}Pct`));
  assert.equal(pkgZip.sampleRate, 48000);
  // 2. Explicit Standard Mode (backward-compatible workspace-default authority) still rejects package-only inputs until seeded
  await evaluate("setControlValue(document.querySelector('[data-book-qa-listening-authority-select]'), 'standard'); true");
  const beforeStdCount = await exported();
  await click('[data-book-qa-listening-export-btn]');
  await wait("document.querySelector('[data-book-qa-transfer-status]')?.textContent.includes('No eligible listening audio')", 'package-only inputs do not authorize legacy Standard export');
  assert.equal(await exported(), beforeStdCount);
  await evaluate('fixtureSeedCurrent()');
  await click('[data-book-qa-listening-export-btn]');
  await wait("document.querySelector('[data-book-qa-listening-report-authority]')?.dataset.bookQaListeningReportAuthority === 'workspace-default' && document.querySelector('[data-book-qa-transfer-status]')?.textContent.includes('1 1× Unit WAV')", 'legacy current inputs export an actual Standard Unit WAV');
  const zip = await inspectLastZip();
  assert.equal(zip.count, 1);
  assert.match(zip.filename, /Full_Section\//);
  assert(!zip.filename.includes(`_R${packageInfo.packageRenderRate}Pct`));
  assert.equal(zip.sampleRate, 48000);
  const secondaryPackage = await evaluate(`(async () => {
    const b = fixtureBook(), workspace = fixtureTree(), packageId = crypto.randomUUID();
    window.fixtureListeningDispatch = async (action, id) => {
      const result = await b.session.dispatch({ type: 'document.update', payload: { id: workspace.id, audioPackage: {
        action, packageId: id, workspaceUid: workspace.uid,
        ...(action === 'create' ? { recipe: { name: 'Explicit Listening choice', policy: 'auto', narrator: {}, heading: {}, speakers: [], exceptions: [] } }
          : { expectedRecipeRevision: 1 })
      } } }, { expectedRevision: b.session.getState().revision });
      if (!result.ok) throw Error(result.error.message);
    };
    await fixtureListeningDispatch('create', packageId);
    await b.packages.updatePlayback(workspace.uid, { packageId });
    const native = b.audio.exportNormal;
    window.fixtureListeningGate = null;
    b.audio.exportNormal = async request => {
      const gate = window.fixtureListeningGate = { request };
      await new Promise(resolve => { gate.release = resolve; });
      return native(request);
    };
    return packageId;
  })()`);
  assert.equal(await evaluate("document.querySelector('[data-book-qa-listening-authority-select]').value"), 'standard',
    'an explicit Standard choice survives changes to the active playback package');
  await evaluate(`setControlValue(document.querySelector('[data-book-qa-listening-authority-select]'), ${q('pkg:' + secondaryPackage)}); true`);
  await click('[data-book-qa-listening-export-btn]');
  await wait('Boolean(fixtureListeningGate?.release)', 'Listening export request captured');
  await evaluate(`(async () => {
    await fixtureListeningDispatch('delete', ${q(secondaryPackage)});
    fixtureListeningGate.release();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-transfer-error=STALE_AUDIO_PACKAGE]'))", 'deleted captured package rejects export');
  assert.equal(await exported(), beforeStdCount + 1);
  assert.equal(await evaluate("document.querySelector('[data-book-qa-listening-export-btn]').disabled"), true);
  assert.equal(await evaluate("document.querySelector('[data-book-qa-listening-authority-select]').value"), 'pkg:' + secondaryPackage);
  await evaluate(`(async () => {
    await fixtureBook().packages.updatePlayback(fixtureTree().uid, { packageId: ${q(packageInfo.packageId)} });
    setControlValue(document.querySelector('[data-book-qa-listening-authority-select]'), ${q('pkg:' + packageInfo.packageId)});
    window.fixtureListeningGate = null;
    return true;
  })()`);
  await click('[data-book-qa-listening-export-btn]');
  await wait('Boolean(fixtureListeningGate?.release)', 'next export captured');
  await click('[data-book-qa-transfer-cancel]');
  assert.equal(await evaluate('fixtureListeningGate.request.signal.aborted'), true);
  await evaluate('fixtureListeningGate.release(); true');
  await wait("document.querySelector('[data-book-qa-transfer-status]')?.textContent.includes('cancelled')", 'Listening cancellation settles');
  assert.equal(await exported(), beforeStdCount + 1);
  await click('[data-book-qa-studio-close]');
  console.log('PASS A5-D Listening authority, correct WAV inputs, stale selection and cancellation', JSON.stringify({ pkgZip, zip }));

  await configure([['Requested audio representation', 'split'], ['Channel sequence', 'text-meaning', 'From Here'],
    ['Channel Delay', '1200'], ['Play after Stop', 'continue']]);
  await toggle('Tap to Play', false);
  await mode('full');
  await style('clear');
  await click(`${card(mixed.paragraph)} ${segment(packageInfo.last)}`);
  await click(`[data-shared-clear-from-here="${mixed.paragraph}"]`);
  const local = await read(`p.precision === 'segment' && p.segment?.id === ${q(packageInfo.last)} && p.channel === 'text' && p.source !== 'tts'`, 'package exact EN recording');
  assert.equal(local.voice, 'en-GB-SoniaNeural');
  assert.equal(local.boundary, 'unit');
  assert.equal(local.repeatCount, 2);
  assert(await evaluate('Boolean(fixturePlayback().media && fixturePlayback().nowPlaying.timeline)'));
  const gap = await read("p.state === 'waiting' && p.waitingForAudio", 'package EN-to-ID wait retains last media');
  assert.deepEqual([gap.sessionId, gap.source, gap.voice, gap.channel, gap.segment.id], [local.sessionId, local.source, local.voice, local.channel, local.segment.id]);
  assert.equal(gap.timeline, null);
  assert.equal(await evaluate('fixturePlayback().media'), null);
  const fallback = await read("p.state === 'playing' && p.channel === 'meaning' && p.source === 'tts'", 'ID fallback follows package identity');
  assert.equal(fallback.segment.id, packageInfo.last);
  assert.equal(fallback.sessionId, local.sessionId);
  assert.match(fallback.voice, /Gadis/i);
  await mode('focus');
  await toggle('Follow Playback', false);
  await click(`${card(mixed.paragraph)} [data-shared-focus-next]`);
  const swiperIndex = index => wait(`document.querySelector(${q(card(mixed.paragraph) + ' .prolingo-focus-swiper')})?.swiper?.activeIndex === ${index}`, 'Focus actual Swiper index');
  await swiperIndex(1);
  await click('[data-book-return-to-playing]');
  await swiperIndex(0);
  assert.equal((await evaluate('fixturePlayback().nowPlaying')).sessionId, fallback.sessionId);
  assert(await evaluate("[...document.querySelectorAll('[data-book-interaction] label')].find(node => node.textContent.trim() === 'Follow Playback').querySelector('input').checked === false"));
  await toggle('Follow Playback', true);
  await stop();
  await transport('Start playback');
  await read("p.state === 'playing' && p.channel === 'meaning' && p.source === 'tts'", 'Continue replays last ID step');
  await stop();
  await configure([['Play after Stop', 'restart']]);
  await transport('Start playback');
  const restarted = await read("p.state === 'playing' && p.channel === 'text' && p.source !== 'tts'", 'Restart replays original EN anchor');
  assert.equal(restarted.segment.id, packageInfo.last);
  await read("p.state === 'playing' && p.channel === 'meaning' && p.repeatPass === 1", 'first pass ID fallback');
  await finishStep();
  await read("p.state === 'playing' && p.channel === 'text' && p.repeatPass === 2", 'second pass starts within original Unit bound');
  const lastStep = await read("p.state === 'playing' && p.channel === 'meaning' && p.repeatPass === 2", 'second pass ID fallback');
  assert.equal(lastStep.segment.id, packageInfo.last);
  assert.equal(lastStep.sessionId, restarted.sessionId);
  await finishStep();
  await idle();
  console.log('PASS A5-D package recording to TTS, truthful waiting, Continue/Restart, repeat and Unit boundary');

  const workspaces = await evaluate(`[...new Set([...document.querySelectorAll('[data-book-qa-workspace-item]')]
    .filter(node => /morning by the river|information desk/i.test(node.textContent)).map(node => node.dataset.bookQaWorkspaceItem))]`);
  assert.equal(workspaces.length, 2);
  for (const workspaceId of workspaces) {
    await click(`[data-book-qa-workspace-item="${workspaceId}"]`);
    await wait(`fixtureTree()?.id === ${q(workspaceId)}`, 'standalone Workspace connected');
    await mode('full');
    await style('clear');
    await click(en);
    let body = await read(`p.state === 'playing' && p.precision !== 'none' && p.workspace?.id === ${q(workspaceId)}`, 'standalone Workspace EN starts');
    for (let heading = 0; heading < 3 && body.precision === 'heading'; heading += 1) {
      const lastSlot = body.heading.slot;
      await finishStep();
      body = await read(`p.state === 'playing' && p.precision !== 'none' && p.heading?.slot !== ${q(lastSlot)}`, 'standalone native playback advances');
    }
    assert.equal(body.precision, 'segment');
    assert.equal(body.source, 'tts');
    assert.equal(body.channel, 'text');
    assert(body.segment.id && body.card.uid && body.workspace.uid);
    assert(body.card.kind === 'conversation' ? Boolean(body.speaker?.name) : !body.speaker);
    await stop();
  }
  console.log('PASS A5-D standalone Paragraph and Conversation plus Mixed native playback identities');

  await mode('focus');
  await enabled('[data-book-focus-sub-toolbar]');
  if (!await evaluate("Boolean(document.querySelector('.prolingo-focus-swiper'))")) {
    await click('button[aria-label="Expand card"]');
  }
  await enabled('.prolingo-focus-swiper');
  for (const [width, height, mobile, direction] of [[1440, 900, false, 'vertical'], [390, 844, true, 'horizontal']]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await click(`[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="${direction}-focus"]`);
    const geometry = `(() => {
      const el = document.querySelector('.prolingo-focus-swiper-' + ${q(direction)});
      const swiper = el?.swiper;
      if (!swiper || document.documentElement.clientWidth !== ${width}
        || document.querySelector('[data-global-player]').classList.contains('fixed') !== ${mobile}) return false;
      const rect = el.getBoundingClientRect();
      const active = swiper.slides[swiper.activeIndex]?.getBoundingClientRect();
      const offset = ${q(direction)} === 'vertical'
        ? Math.abs(active.top + active.height / 2 - rect.top - rect.height / 2)
        : Math.abs(active.left + active.width / 2 - rect.left - rect.width / 2);
      const button = document.querySelector('[data-book-reader-main-toolbar] [data-shared-reading-settings-toggle]').getBoundingClientRect();
      return { index: swiper.activeIndex, offset, toolbarFits: button.right <= ${width} && button.left >= 0, width: document.documentElement.scrollWidth };
    })()`;
    const layout = await wait(geometry, 'Responsive Focus geometry and Reading Settings at ' + width, 5000);
    assert(layout.offset <= 3 && layout.toolbarFits && layout.width === width, JSON.stringify(layout));
  }
  await click('[data-book-open-player-settings]');
  await opened();
  assert(await evaluate(`document.querySelector(${q(dialog)}).getBoundingClientRect().right <= 390`));
  await button(dialog, 'Close');
  console.log('PASS A5-D responsive 1440/390 controls and actual Swiper centering');

  const sharedPresentation = await evaluate(`(async () => {
    const { bindNowPlayingRuntime, readOwnedNowPlaying } = await import('/src/domain/playback/nowPlayingDomain.js');
    const { presentGlobalPlayer, resolveGlobalPlayerTransport } = await import('/src/domain/playback/globalPlayerPresentationDomain.js');
    const tree = fixtureTree(), block = tree.blocks[0], segment = block.segments[0];
    const context = { sessionId: 7, context: 'text-structured', documentTree: tree, continuousPresentation: true, scope: 'document' };
    const refs = { playbackContextRef: { current: context }, playbackSessionRef: { current: 7 }, stopSignalRef: { current: false } };
    const publish = bindNowPlayingRuntime(refs, { cardId: block.id, segmentId: segment.id, channel: 'text', representation: 'split' });
    const present = (audible, session = context) => presentGlobalPlayer({
      nowPlaying: readOwnedNowPlaying(refs, 'main', { isPlaying: true }),
      transport: resolveGlobalPlayerTransport({ session, audible, structuredView: session?.context === 'text-structured' })
    });
    publish({ source: 'tts', voice: 'Legacy test voice' });
    const playing = present(true);
    publish(null);
    const waiting = present(false);
    const table = { sessionId: 8, context: 'master', kind: 'independent' };
    refs.playbackContextRef.current = table;
    refs.playbackSessionRef.current = 8;
    const word = bindNowPlayingRuntime(refs, { item: { id: 'word-1', word: 'test', displayId: 1 }, part: 'word', playedText: 'test' });
    word({ source: 'tts', voice: 'Table voice' });
    const tablePlaying = present(true, table);
    word(null);
    const tableEnded = present(false, null);
    return { playing: playing.compactStatus, waiting: waiting.compactStatus, betweenSteps: waiting.betweenSteps,
      retained: waiting.playbackInfo, bookStatus: waiting.playbackStatus,
      tablePlaying: tablePlaying.compactStatus, tableEnded: tableEnded.title };
  })()`);
  assert.equal(sharedPresentation.playing, 'Playing · EN · Split · TTS');
  assert.equal(sharedPresentation.waiting, 'Between audio steps · EN · Split · Last source: TTS');
  assert(sharedPresentation.betweenSteps);
  assert(sharedPresentation.retained.some(([label, value]) => label === 'Voice' && value === 'Legacy test voice'));
  assert.equal(sharedPresentation.bookStatus, null);
  assert.equal(sharedPresentation.tablePlaying, 'Playing · EN · TTS');
  assert.equal(sharedPresentation.tableEnded, null);
  console.log('PASS A5-D shared non-Book structured waiting and Table active/settled presentation');

}
