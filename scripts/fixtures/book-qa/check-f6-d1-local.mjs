import assert from 'node:assert/strict';

export async function checkRoleScopedLocalAudio({ evaluate, wait }) {
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${JSON.stringify(selector)}))`, selector);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); true`);
  };
  const seed = await evaluate(`(async () => {
    const b = fixtureBook();
    const book = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { buildBookAtomicAudioRequest } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const { getTextStructuredSegmentSpeakerId, getTextStructuredSpeakerRegistry } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const { getBookRecordedProfileKey, getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const paragraph = book.blocks.find(block => block.blockType === 'paragraph' && block.segments.some(s => s.text?.trim() && s.meaning?.trim()));
    const conversation = book.blocks.find(block => block.blockType === 'conversation' && block.segments.some(s => s.text?.trim() && getTextStructuredSegmentSpeakerId(s)));
    const narrator = paragraph.segments.find(s => s.text?.trim() && s.meaning?.trim());
    const line = conversation.segments.find(s => s.text?.trim() && getTextStructuredSegmentSpeakerId(s));
    const speakerId = getTextStructuredSegmentSpeakerId(line);
    const speaker = getTextStructuredSpeakerRegistry(book).find(item => item.id === speakerId);
    const split = (block, segment, channel, voiceId, pitch = 0) => getBookBodyGenerationRequests(book, block, channel, { segment,
      options: { generationRender: { engine: 'edge', voiceId, rate: 0, pitch } } })[0];
    const requests = {
      title: buildBookAtomicAudioRequest(book, null, 'mainTitle', 'text', { voiceId: 'en-GB-ThomasNeural', rate: 0, pitch: 0 }),
      heading: buildBookAtomicAudioRequest(book, book.blocks.find(block => buildBookAtomicAudioRequest(book, block, 'heading', 'text', { voiceId: 'en-GB-LibbyNeural', rate: 0, pitch: 0 })), 'heading', 'text', { voiceId: 'en-GB-LibbyNeural', rate: 0, pitch: 0 }),
      narrator: split(paragraph, narrator, 'text', 'en-GB-SoniaNeural'),
      variant: split(paragraph, narrator, 'text', 'en-GB-SoniaNeural', 5),
      id: split(paragraph, narrator, 'meaning', 'id-ID-GadisNeural'),
      speaker: split(conversation, line, 'text', 'en-GB-RyanNeural'),
      shared: split(conversation, line, 'text', 'en-GB-SoniaNeural'),
      full: getBookBodyGenerationRequests(book, paragraph, 'text', { full: true,
        options: { generationRender: { engine: 'edge', voiceId: 'en-GB-SoniaNeural', rate: 0, pitch: 0 } } })[0]
    };
    const profile = request => getBookRecordedProfileFromDescriptor(request.descriptor);
    const unavailable = split(paragraph, narrator, 'text', 'en-GB-ThomasNeural');
    const route = {
      action: 'download', scope: { workspaceId: book.id, workspaceUid: book.uid },
      channels: ['text', 'meaning'], representations: ['split'],
      requirements: [{ owner: { role: 'narrator' }, channel: 'text', representation: 'split', profile: profile(requests.narrator) }]
    };
    const rejectsRoute = request => {
      try { b.presetAudio.describeNavigation(request); return null; }
      catch (error) { return [error.code, error.message]; }
    };
    const mixedRouteError = rejectsRoute(route);
    const capacityError = rejectsRoute({ ...route, channels: ['text'], requirements: Array(9).fill(route.requirements[0]) });
    const headingJobs = ['title', 'heading'].map(name => {
      const { cardId, cardUid } = requests[name].target;
      const scope = { workspaceId: book.id, workspaceUid: book.uid, ...(name === 'title' ? { heading: 'main-title' } : { cardId, cardUid }) };
      const block = book.blocks.find(item => item.uid === cardUid);
      const representation = name === 'title' ? 'main-title' : block.blockType === 'paragraph' ? 'paragraph-heading' : 'scene-heading';
      return { scope, channels: ['text'], representations: [representation], exactRequirement: { profile: profile(requests[name]) } };
    });
    const headingPlan = await b.presetDownloads.previewHolders({ arrangement: 'combination', holders: [headingJobs],
      expectedRevision: b.session.getState().revision, expectedCoverageRevision: b.audio.getCoverageRevision(),
      isCurrent: () => b.session.getState().view?.selection?.workspaceId === book.id });
    const headings = await b.presetDownloads.confirm(headingPlan);
    if (headings.committed !== 2 || headings.stopped) throw new Error('Could not seed the verified title and heading');
    await b.audio.submit(Object.entries(requests).filter(([name]) => !['title', 'heading'].includes(name))
      .map(([, request]) => ({ ...request, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) })));
    await b.ordinaryPlayback.dispatch(book.uid, { type: 'select-arrangement', system: 'local', arrangement: 'combination', expected: 'single' });
    await b.ordinaryPlayback.dispatch(book.uid, { type: 'set-entry', system: 'local', arrangement: 'combination',
      target: { scope: 'narrator', channel: 'text', representation: 'split' }, expected: null, value: profile(unavailable) });
    window.d1Book = book.uid;
    window.d1SeedCalls = fixtureSynthesisCalls;
    window.d1Reads = [];
    const realRead = b.audio.readRuntime;
    b.audio.readRuntime = (entry, options) => {
      if (options?.withUrl) d1Reads.push(entry.fingerprint);
      return realRead(entry, options);
    };
    return { speaker: speaker.label || speaker.displayName || speaker.name || speaker.id,
      keys: Object.fromEntries(Object.entries({ ...requests, unavailable }).map(([name, request]) => [name, getBookRecordedProfileKey(profile(request))])),
      intendedSample: requests.shared.fingerprint, mixedRouteError, capacityError };
  })()`);
  assert.deepEqual(seed.mixedRouteError, ['INVALID_PRESET_ROUTE', 'Capture a recording requirement for each selected channel.']);
  assert.deepEqual(seed.capacityError, ['INVALID_PRESET_ROUTE', 'Choose one to eight scoped recording requirements.']);
  await click('[data-book-qa-open-studio="workspace"]');
  await click('[data-b7-expand-system="local"]');
  const select = (role, channel) => `select[aria-label=${JSON.stringify(`Local Combination ${role} ${channel}`)}]`;
  const options = selector => evaluate(`Array.from(document.querySelector(${JSON.stringify(selector)}).options)
    .filter(option => option.value && !option.disabled).map(option => option.value)`);
  const choose = (selector, value) => evaluate(`setControlValue(document.querySelector(${JSON.stringify(selector)}), ${JSON.stringify(value)}); true`);
  const inspect = async role => {
    await evaluate(`Array.from(document.querySelectorAll('[data-b7-system-box="local"] button'))
      .find(button => button.textContent.trim() === ${JSON.stringify(role)}).click(); true`);
    await wait(`Boolean(document.querySelector(${JSON.stringify(select(role, 'EN'))}))`, 'Local selector for ' + role);
  };
  const narrator = select('Narrator Split', 'EN');
  await wait(`document.querySelector(${JSON.stringify(narrator)})?.options.length === 4`, 'verified narrator options and retained unavailable assignment');
  assert.deepEqual(new Set(await options(narrator)), new Set([seed.keys.narrator, seed.keys.variant]));
  assert.deepEqual(await options(select('Narrator Split', 'ID')), [seed.keys.id]);
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(narrator)}).selectedOptions[0].textContent.includes('Unavailable')`), true);
  const getPrefs = 'JSON.stringify(fixtureBook().ordinaryPlayback.get(d1Book).value)';
  const before = await evaluate(getPrefs);
  await evaluate(`fixtureProps(${JSON.stringify(narrator)}, 'onChange')({ target: { value: ${JSON.stringify(seed.keys.speaker)} } }); true`);
  assert.equal(await evaluate(getPrefs), before, 'selection handler rejects another role without clearing the saved setting');
  await inspect('Title');
  assert.deepEqual(await options(select('Title', 'EN')), [seed.keys.title]);
  await inspect('Headings');
  assert.deepEqual(await options(select('Headings', 'EN')), [seed.keys.heading]);
  await inspect('Narrator Full');
  assert.deepEqual(await options(select('Narrator Full', 'EN')), [seed.keys.full]);
  await inspect(seed.speaker);
  const speaker = select(seed.speaker, 'EN');
  assert.deepEqual(new Set(await options(speaker)), new Set([seed.keys.speaker, seed.keys.shared]));
  await choose(speaker, seed.keys.shared);
  await wait(`document.querySelector(${JSON.stringify(speaker)}).value === ${JSON.stringify(seed.keys.shared)} &&
    Boolean(document.querySelector('[data-c4-sample-btn^="player-local-combo-speaker:"][data-c4-sample-state="ready"]'))`, 'verified speaker sample ready');
  await click('[data-c4-sample-btn^="player-local-combo-speaker:"][data-c4-sample-state="ready"]');
  await wait(`d1Reads.at(-1) === ${JSON.stringify(seed.intendedSample)}`, 'shared profile sample resolves to speaker, not narrator');
  await evaluate(`Array.from(document.querySelectorAll('[data-b7-system-box="local"] button'))
    .find(button => button.textContent.trim() === 'Single Voice').click(); true`);
  const single = 'select[aria-label="Local Single English (EN)"]';
  await wait(`Boolean(document.querySelector(${JSON.stringify(single)}))`, 'Single selector stays channel-wide');
  assert.deepEqual(new Set(await options(single)), new Set([seed.keys.title, seed.keys.heading, seed.keys.narrator,
    seed.keys.variant, seed.keys.speaker, seed.keys.full]));
  await choose(single, seed.keys.title);
  await wait(`fixtureBook().ordinaryPlayback.get(d1Book).value.ordinary.local.single.entries.some(entry =>
    entry.channel === 'text' && entry.representation === 'heading')`, 'Single title-only profile binds to heading playback');
  assert.equal(await evaluate('fixtureSynthesisCalls'), await evaluate('d1SeedCalls'));
  console.log('PASS D09 EN/ID exact role options, saved unavailable intent, wrong-role rejection, shared-profile speaker sample');
}
