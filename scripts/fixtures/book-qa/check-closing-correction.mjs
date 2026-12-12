import assert from 'node:assert/strict';

async function seedClosingBook() {
  const book = window.fixtureBook();
  const document = window.fixtureProps('[data-text-structured-player]', 'documentTree');
  const card = document.blocks.find(row => row.blockType === 'paragraph');
  const [first, second, third, fourth] = card.segments;
  const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
  const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
  const request = (segment, voiceId, channel = 'text') => getBookBodyGenerationRequests(document, card, channel, {
    segment, options: { generationRender: { engine: 'edge', voiceId, rate: 0, pitch: 0 } }
  })[0];
  const sonia = request(first, 'en-GB-SoniaNeural');
  const gadis = request(first, 'id-ID-GadisNeural', 'meaning');
  const ryan = request(second, 'en-GB-RyanNeural');
  const profile = clip => getBookRecordedProfileFromDescriptor(clip.descriptor);
  await book.audio.submit([sonia, gadis, ryan].map(clip => ({ ...clip,
    blob: new Blob([window.fixtureToneBytes], { type: 'audio/mpeg' }) })));
  await book.ordinaryPlayback.dispatch(document.uid, { type: 'set-entry', system: 'local', arrangement: 'single',
    target: { scope: 'all', channel: 'text', representation: 'split' }, expected: null, value: profile(ryan) });
  const save = fields => {
    const draft = book.presetDrafts.open(document.uid);
    return book.presetDrafts.publish(book.presetDrafts.replace(draft, { ...draft.recipe, ...fields }), 'first-save');
  };
  const recordedPreset = (name, clip, segment) => ({
    name, narrator: { text: { split: { source: 'recorded', profile: profile(clip) } } },
    downloadScope: { text: { representations: ['split'], selected: [{ representation: 'split', ownerUid: segment.uid }] } }
  });
  const recorded = await save(recordedPreset('Closing Sonia', sonia, third));
  const later = await save(recordedPreset('Closing Ryan', ryan, fourth));
  const live = await save({ name: 'Closing Live', narrator: { text: { split: {
    source: 'live', live: { identity: window.fixtureInventory[0] }
  } } } });
  const scope = { workspaceId: document.id, workspaceUid: document.uid };
  const activate = async recipe => book.presetPlayback.activate(await book.presetPlayback.previewActivation({
    scope, packageContext: { workspaceUid: document.uid, packageId: recipe.packageId, revision: recipe.revision },
    channels: ['text'], representations: ['split']
  }));
  window.closing = { book, document, scope, activate, live, third: request(third, sonia.descriptor.voiceId),
    fourth: request(fourth, ryan.descriptor.voiceId), checks: [], inventory: book.presetAudio.verifyInventory,
    coverageDelay: 0, outcomes: [] };
  const coverage = book.audio.readCoverage;
  book.audio.readCoverage = async (entry, ...args) => {
    window.closing.checks.push(entry.fingerprint);
    if (window.closing.coverageDelay) await new Promise(resolve => setTimeout(resolve, window.closing.coverageDelay));
    return coverage(entry, ...args);
  };
  await activate(recorded);
  return { id: document.id, card: card.id, recorded: recorded.packageId, later: later.packageId };
}

export async function checkClosingBookCorrection({ evaluate, wait, call }) {
  const q = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  const all = selector => '[...document.querySelectorAll(' + JSON.stringify(selector) + ')]';
  const clickNode = async (node, label) => {
    await wait('Boolean(' + node + ' && !' + node + '.matches(":disabled"))', label, 10000);
    await evaluate(node + '.click(); true');
  };
  const click = selector => clickNode(q(selector), selector);
  const button = (scope, label) => clickNode(all(scope + ' button') + '.find(b=>b.textContent.trim()===' + JSON.stringify(label) + ')', label);
  const quick = '[data-book-qa-sidebar] [data-book-qa-quick-audio]';
  const system = (name, root = quick) => root + ' [data-d1-quick-choose=' + name + ']';
  const selectSystem = async (name, root) => {
    const node = system(name, root);
    await click(node);
    await wait(q(node) + '?.getAttribute("aria-pressed")==="true"', name + ' selected');
  };
  const tab = name => '[data-b7-area-tab=' + name + ']';
  const centre = quick + ' [data-book-qa-open-studio=workspace]';
  const activeStudio = '[data-book-qa-audio-studio][open]';
  const close = '[data-book-qa-studio-close]';
  const coverage = '[data-text-workspace-compact-readiness] [data-book-split-coverage]';
  const badge = '[data-book-qa-active-readiness]';
  const play = id => '[data-text-player-card="' + id + '"] [data-text-card-play-compact]';
  const stop = '[data-global-player] button[aria-label="Stop playback"]';
  const bookButton = id => '[data-book-qa-sidebar] [data-book-qa-workspace-item="' + id + '"]';
  const draftButton = all(activeStudio + ' header button') + '.find(b=>b.textContent.trim()==="Resume Download Draft")';
  const waitCoverage = text => wait(q(coverage) + '?.innerText.includes(' + JSON.stringify(text) + ') && '
    + q(coverage) + '.dataset.bookSplitCoverage==="settled"', text);
  const seed = await evaluate('(' + seedClosingBook.toString() + ')()');
  await waitCoverage('Preset Split');
  await selectSystem('local');
  await waitCoverage('1/74 ready');
  assert.match(await evaluate(q(coverage) + '.innerText'), /Local Split/u);
  assert.match(await evaluate(q(badge) + '.innerText'), /Local Split\s+1\/74 ready/u);
  assert.match(await evaluate(q(badge) + '.title'), /Unassigned 37/u);

  await selectSystem('browser');
  await waitCoverage('Live');
  assert.match(await evaluate(q(coverage) + '.innerText'), /ready/u);
  assert.match(await evaluate(q(badge) + '.innerText'), /Live.*ready/u);
  assert.equal(await evaluate(q(coverage) + '.dataset.bookCoverageSystem'), 'browser');
  assert.match(await evaluate(q(coverage) + '.className'), /bg-purple-100/u);
  const proofCount = await evaluate('closing.checks.length');
  await evaluate('window.fixtureSpeechDuration=8000; true');
  await click(play(seed.card));
  const transport = 'fixtureProps("[data-global-player]","readPlayer")()';
  await wait(transport + '.transport.phase==="playing"', 'Browser playback running');
  const playback = await evaluate(transport + '.nowPlaying.sessionId');
  for (const [name, expected] of [['preset', '1/74 ready'], ['local', '1/74 ready'], ['browser', 'Live'],
    ['local', '1/74 ready'], ['preset', '1/74 ready']]) {
    await selectSystem(name);
    await waitCoverage(expected);
    assert.equal(await evaluate(transport + '.nowPlaying.sessionId'), playback);
    assert.equal(await evaluate('closing.checks.length'), proofCount);
  }
  await click(stop);

  await call('Emulation.setDeviceMetricsOverride', { width: 360, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await wait('innerWidth===360 && document.documentElement.classList.contains("dark")', '360 px dark');
  const size = () => evaluate(q('[data-text-workspace-compact-readiness]') + '.getBoundingClientRect().height');
  const settledHeight = await size();
  await evaluate('closing.coverageDelay=450; void closing.book.refresh(); true');
  await wait(q(coverage) + '?.dataset.bookSplitCoverage==="checking"', 'real invalidation shows neutral checking');
  assert.match(await evaluate(q(coverage) + '.innerText'), /Checking/u);
  assert.equal(await size(), settledHeight);
  await waitCoverage('1/74 ready');
  assert.equal(await size(), settledHeight);
  assert.ok(await evaluate('closing.checks.length > ' + proofCount));
  await click('[data-book-qa-quick-audio-trigger=mobile]');
  const mobile = '[data-book-qa-quick-audio-popover=mobile]';
  const group = mobile + ' [aria-label="Audio Representation"]';
  const frames = await evaluate('(' + String(readRepresentationFrames) + ')(' + q(group) + ')');
  assert.deepEqual([frames.rowFrame, frames.trackFrame], [true, true]);
  assert.ok(frames.rowHeight <= 38 && frames.buttonHeight >= 32 && frames.sameLine && frames.aligned && frames.scrollWidth === 360);
  assert.equal(await evaluate(q(group + ' [data-hf4-representation=split]') + '.getAttribute("aria-pressed")'), 'true');
  await click(group + ' [data-hf4-representation=full]');
  assert.equal(await evaluate(q(group + ' [data-hf4-representation=full]') + '.getAttribute("aria-pressed")'), 'true');
  await click(group + ' [data-hf4-representation=split]');
  await click(mobile + ' [aria-label="Close Quick Audio"]');

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate('(async()=>{const h=closing;await h.activate(h.live);'
    + 'h.book.presetAudio.verifyInventory=async()=>{throw Error("Fixture inventory failure");};'
    + 'const d=h.book.presetDrafts.open(h.document.uid,h.live.packageId);'
    + 'await h.book.presetDrafts.publish(h.book.presetDrafts.replace(d,{...d.recipe,name:"Closing Live revised"}),"update");return true;})()');
  await wait(q(system('local')) + '?.disabled===true && ' + q(system('preset')) + '?.disabled===false', 'Live preset independent of failed Local inventory');
  await selectSystem('browser');
  await selectSystem('preset');
  await evaluate('window.fixtureSpeech.length=0;true');
  await click(play(seed.card));
  await wait('fixtureSpeech.some(call=>call.voice==="fixture:sonia")', 'exact restored Live voice');
  await click(stop);
  await evaluate('closing.book.presetAudio.verifyInventory=closing.inventory; void closing.book.refresh(); true');
  await wait(q(system('local')) + '?.disabled===false', 'Local inventory recovered');

  await click(centre);
  await click(tab('download'));
  await click('[data-b7-open-download-btn]');
  await click('[data-b7-arrangement-tab=combination]');
  await click('[data-b7-back-landing-btn]');
  assert.match(await evaluate(q('[data-b7-download-landing] section p') + '.innerText'), /^1 download batch · This connected session$/u);
  await click(close);
  const other = await evaluate(all('[data-book-qa-sidebar] [data-book-qa-workspace-item]')
    + '.find(row=>row.dataset.bookQaWorkspaceItem!==' + JSON.stringify(seed.id) + ').dataset.bookQaWorkspaceItem');
  await click(bookButton(other));
  await click(centre);
  assert.equal(await evaluate('Boolean(' + draftButton + ')'), false);
  await click(close);
  await click(bookButton(seed.id));
  await click(centre);
  await clickNode(draftButton, 'Book A draft retained');
  assert.equal(await evaluate(q('[data-b7-arrangement-tab=combination]') + '.getAttribute("aria-selected")'), 'true');
  await click('[data-b7-method-tab=preset]');
  for (const id of [seed.recorded, seed.later]) await click('[data-c4-preset-checkbox="' + id + '"]');
  await click('[data-hf4-preset-apply-selection]');
  assert.match(await evaluate(q('[data-hf4-preset-stage=configure]') + '.innerText'), /language and format targets \(100%\)/u);
  await click('[data-b7-preset-preview-btn]');
  await wait('Boolean(' + q('[data-b7-confirm-download-btn]') + ')', 'two exact download jobs approved');
  assert.equal(await evaluate('fixtureSynthesisCalls'), 0);
  await evaluate('(' + holdSecondRequest.toString() + ')()');
  await click('[data-b7-confirm-download-btn]');
  await wait('Boolean(closing.release)', 'second scoped provider request held after the first receipt');
  await click(close);
  await click(centre);
  await button(activeStudio + ' header', 'View Download Progress');
  assert.match(await evaluate(q('[data-b7-download-progress]') + '.innerText'), /1 saved/u);
  await click(close);
  await click(bookButton(other));
  await wait('fixtureProps("[data-text-structured-player]","documentTree")?.id === ' + JSON.stringify(other), 'Book B selected');
  await evaluate('closing.release(); true');
  await wait('!closing.book.audio.pending', 'operation settled after switching Books');
  await click(bookButton(seed.id));
  await click(centre);
  await click(tab('download'));
  const result = '[data-b7-download-outcome]';
  await wait(q(result) + '?.innerText.includes("switched Books")', 'interruption outcome remains with Book A');
  assert.match(await evaluate(q(result) + '.innerText'), /1 saved · 1 remaining/u);
  assert.deepEqual(await evaluate('(async()=>{const h=closing;return await Promise.all([h.third,h.fourth].map(async clip=>'
    + '(await h.book.audio.readRuntime(clip,{withUrl:false})).status));})()'), ['ready', 'missing']);
  await button('[data-b7-download-landing]', 'Review Remaining');
  await click('[data-hf4-preset-edit-selection]');
  await click('[data-c4-preset-checkbox="' + seed.recorded + '"]');
  await click('[data-hf4-preset-apply-selection]');
  await click('[data-b7-preset-preview-btn]');
  await wait('Boolean(' + q('[data-b7-confirm-download-btn]') + ')', 'remaining work requires a fresh exact approval');
  assert.match(await evaluate(q('[aria-label="Download by language and voice"]') + '.innerText'), /Ryan.*generate.*1/u);
  assert.equal(await evaluate('fixtureSynthesisCalls'), 1);
  console.log('PASS Closing correction: exact coverage and proof reuse, stable 360px layout, independent Live readiness, Book drafts, retained receipt and re-review');
}

function readRepresentationFrames(group) {
  const row = group.parentElement.getBoundingClientRect();
  const label = group.previousElementSibling.getBoundingClientRect();
  const track = group.getBoundingClientRect();
  return { rowFrame: getComputedStyle(group.parentElement).boxShadow !== 'none',
    trackFrame: getComputedStyle(group).boxShadow !== 'none', rowHeight: row.height,
    buttonHeight: group.firstElementChild.getBoundingClientRect().height,
    sameLine: label.right <= track.left, aligned: row.right <= innerWidth, scrollWidth: document.documentElement.scrollWidth };
}

function holdSecondRequest() {
  const fetch = window.fetch.bind(window);
  let calls = 0;
  window.fetch = async (input, options) => {
    const url = typeof input === 'string' ? input : input?.url;
    if (url?.includes('/api/tts') && ++calls === 2) {
      await new Promise(resolve => { window.closing.release = resolve; });
      options?.signal?.throwIfAborted();
    }
    return fetch(input, options);
  };
  return true;
}
