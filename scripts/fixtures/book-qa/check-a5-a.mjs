import assert from 'node:assert/strict';

export async function checkA5Player({ evaluate, wait, call, responsiveOnly = false }) {
  const q = JSON.stringify;
  const player = '[data-global-player]';
  const settings = '[role="dialog"][aria-label="Book Player Settings"]';
  const toolbar = '[data-book-reader-main-toolbar]';
  const click = selector => evaluate(`document.querySelector(${q(selector)}).click(); true`);
  const button = (selector, text) => evaluate(`[...document.querySelectorAll(${q(selector + ' button')})]
    .find(node => node.textContent.trim() === ${q(text)}).click(); true`);
  const toggle = (selector, label, value) => evaluate(`(() => {
    const input = [...document.querySelectorAll(${q(selector + ' label')})]
      .find(node => node.textContent.trim() === ${q(label)}).querySelector('input');
    if (input.checked !== ${value}) input.click();
    return true;
  })()`);
  const select = (label, value, legend) => evaluate(`(() => {
    const root = ${legend ? `[...document.querySelectorAll(${q(settings + ' fieldset')})]
      .find(node => node.querySelector(':scope > legend')?.textContent === ${q(legend)})` : `document.querySelector(${q(settings)})`};
    const input = [...root.querySelectorAll('label')].find(node => node.firstChild.textContent.trim() === ${q(label)}).querySelector('select');
    setControlValue(input, ${q(value)});
    return input.value;
  })()`);
  const opened = () => wait(`Boolean(document.querySelector(${q(settings)}))`, 'Book settings dialog');
  const open = async () => { await click('[data-book-open-player-settings]'); await opened(); };
  const close = async () => {
    await button(settings, 'Close');
    await wait(`!document.querySelector(${q(settings)})`, 'Close settings');
  };
  const play = () => click(`${player} [aria-label="Start playback"]`);
  const stop = async () => {
    await click(`${player} [aria-label="Stop playback"]`);
    await wait("bookPlayback().transport.phase === 'idle'", 'stopped');
  };
  const interaction = '[data-book-interaction]';
  const readerMode = mode => click(`${toolbar} [data-shared-reader-mode-option="${mode}"]`);
  async function checkResponsive() {
    const reading = `${toolbar} [data-shared-reading-settings-toggle]`;
    const readingPanel = '[data-shared-reading-settings-panel]:not([hidden])';
    const horizontal = '[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="horizontal-focus"]';

    const measureToolbar = async (width, mobile, settled = true) => {
      const layout = await wait(`(() => {
        const main = document.querySelector(${q(toolbar)});
        const sub = document.querySelector('[data-book-focus-sub-toolbar]');
        const reading = main?.querySelector(${q('[data-shared-reading-settings-toggle]')});
        const language = main?.querySelector('[data-shared-reading-language-group]');
        const modes = main?.querySelector('[data-shared-reader-mode-option]')?.parentElement;
        if (!sub || !reading || !language || !modes || document.documentElement.clientWidth !== ${width}
          || Boolean(document.querySelector('[data-mobile-workspace-toolbar]')) !== ${mobile}
          || (${settled} && document.querySelector(${q(player)}).classList.contains('fixed') !== ${mobile})) return false;
        if (!${settled} && document.querySelector(${q(player)}).classList.contains('fixed')) throw Error('Fixture did not retain the desktop shell');
        const rect = node => node.getBoundingClientRect();
        const within = node => rect(node).left >= 0 && rect(node).right <= ${width} + 1 && rect(node).height > 0;
        return {
          width: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          bounds: Object.fromEntries(Object.entries({ modes, language, reading, orientation: sub, interaction: document.querySelector(${q(interaction)}) })
            .map(([name, node]) => [name, [Math.round(rect(node).left), Math.round(rect(node).right)]])),
          visible: [modes, language, reading, sub, document.querySelector(${q(interaction)})].every(within),
          separateOrientation: !main.contains(sub) && rect(sub).top >= rect(main).bottom
        };
      })()`, 'responsive Player / Reader controls');
      assert(layout.visible && layout.separateOrientation && layout.scrollWidth === width, JSON.stringify(layout));
      console.log('PASS A5-A toolbar ' + (settled ? '' : 'during resize handoff ') + JSON.stringify(layout));
    };

    const checkSettings = async width => {
      await click(reading);
      await wait(`document.querySelector(${q(readingPanel)})?.getBoundingClientRect().height > 0`, 'Reading Settings open');
      assert(await evaluate(`(() => {
        const panel = document.querySelector(${q(readingPanel)});
        const rect = panel.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= ${width} + 1 && panel.scrollWidth <= panel.clientWidth + 1;
      })()`), 'Reading Settings should fit the viewport at ' + width);
      await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })); true");
      await wait(`document.querySelector(${q(reading)})?.getAttribute('aria-expanded') === 'false'`, 'Reading Settings closed');
      await open();
      assert(await evaluate(`(() => {
        const rect = document.querySelector(${q(settings)}).getBoundingClientRect();
        return rect.left >= 0 && rect.right <= ${width} + 1;
      })()`), 'Book Player Settings should fit the viewport at ' + width);
      await close();
      console.log('PASS A5-A opened Reading Settings and Book Player Settings at ' + width + ' px');
    };

    await readerMode('focus');
    await measureToolbar(1440, false);
    await click(horizontal);
    await checkSettings(1440);

    // Keep the shell on its desktop render until the compact Reader has laid out.
    await evaluate(`(() => {
      const requestFrame = window.requestAnimationFrame;
      window.requestAnimationFrame = callback => requestFrame.call(window, time => {
        if (callback.name === 'applyViewport') window.fixtureViewportDeferred = true;
        else callback(time);
      });
      window.fixtureReleaseResize = () => {
        window.requestAnimationFrame = requestFrame;
        window.dispatchEvent(new Event('resize'));
        delete window.fixtureReleaseResize;
      };
      return true;
    })()`);
    try {
      await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
      await wait('window.fixtureViewportDeferred === true', 'deferred shell resize', 3000);
      await measureToolbar(390, true, false);
    } finally {
      await evaluate('window.fixtureReleaseResize(); true');
    }

    await measureToolbar(390, true);
    await checkSettings(390);
  }

  await click('[data-text-main-reader-option="shared"]');
  await wait(`Boolean(document.querySelector(${q(toolbar)}))`, 'Shared Book Reader');
  await click(`${toolbar} [data-shared-reading-language-option="en-id"]`);
  if (responsiveOnly) {
    await checkResponsive();
    return;
  }

  const started = (filter, label) => wait(`(() => {
    const p = bookPlayback().nowPlaying;
    return p.precision !== 'none' && (${filter}) ? p : null;
  })()`, label);

  const targets = await evaluate(`(async () => {
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    window.bookWorkspace = () => {
      const { session } = fixtureBook();
      return resolveTextLibraryDocumentTree(session.getSnapshot(), session.getState().view.selection.workspaceId);
    };
    window.bookPlayback = () => fixtureProps('[data-global-player]', 'readPlayer')();
    window.fixtureSpeechDuration = 250;
    const workspace = bookWorkspace();
    const card = workspace.blocks.find(row => row.blockType === 'paragraph' && row.units.length > 1);
    const [unit, otherUnit] = card.units;
    const [first, middle] = unit.segments;
    return { card: card.id, unit: unit.id, otherUnit: otherUnit.id,
      first: first.id, middle: middle.id };
  })()`);
  const segment = (id, channel = 'text') => `[data-shared-card-segment="${id}"][data-shared-card-channel="${channel}"]`;
  await click(`${player} [aria-label="Expand player details"]`);
  await click('[data-player-open-text-settings]');
  await opened();
  assert(await evaluate(`document.activeElement.matches(${q(settings)})`));
  const groups = await evaluate(`[...document.querySelectorAll(${q(settings + ' legend')})].map(node => node.textContent)`);
  for (const group of ['Global Play All', 'Manual Sentence', 'Manual Card', 'Manual Section / Turn', 'From Here', 'Title and Heading playback']) {
    assert(groups.includes(group), 'Missing ' + group);
  }
  assert.equal(await evaluate("document.querySelectorAll('[data-book-timing] select').length"), 7);
  await select('Global order', 'shuffle');
  await select('From Here boundary', 'card');
  await select('Channel Delay', '500');
  await toggle(settings, 'Read Main Title', false);
  await wait("bookWorkspace().metadata.bookHeadingReadV1?.mainTitle === false || [...document.querySelectorAll('[data-book-heading-playback] input')][0]?.checked === false", 'Read Title off');
  await button(settings, 'Reset playback profiles');
  assert(await evaluate(`(() => {
    const root = document.querySelector(${q(settings)});
    const label = text => [...root.querySelectorAll('label')].find(node => node.firstChild.textContent.trim() === text);
    const reset = text => [...root.querySelectorAll('button')].find(node => node.textContent.trim() === text);
    return label('Global order').querySelector('select').value === 'sequential'
      && label('From Here boundary').querySelector('select').value === 'document'
      && label('Channel Delay').querySelector('select').value === '500'
      && !root.querySelector('[data-book-heading-playback] input').checked
      && reset('Reset playback profiles').disabled && !reset('Reset playback delays').disabled;
  })()`));
  await select('Global order', 'shuffle');
  await button(settings, 'Reset playback delays');
  assert(await evaluate(`[...document.querySelectorAll(${q(settings + ' label')})].find(node => node.firstChild.textContent.trim() === 'Global order').querySelector('select').value === 'shuffle'`));
  await close();

  const reading = '[data-shared-reading-settings-toggle]';
  await click(reading);
  await wait("Boolean(document.querySelector('[data-book-heading-visibility] input'))", 'Title Show controls');
  await toggle('[data-book-heading-visibility]', 'Show Main Title', false);
  await click(reading);
  assert(!await evaluate("Boolean(document.querySelector('[data-book-main-title]'))"));
  await open();
  await toggle(settings, 'Read Main Title', true);
  await wait("[...document.querySelectorAll('[data-book-heading-playback] input')][0].checked", 'Read Title on while hidden');
  await select('Global order', 'sequential');
  await select('Channel sequence', 'text-only', 'Manual Sentence');
  await select('Channel sequence', 'meaning-text', 'From Here');
  await select('From Here boundary', 'unit');
  await close();
  await wait("document.activeElement.matches('[data-book-open-player-settings]')", 'Reader opener focus restored');
  await button('[data-text-compact-toolbar]', 'Play All');
  await started("p.heading?.slot === 'mainTitle'", 'hidden title plays');
  await stop();
  console.log('PASS A5-A settings, scoped Reset, keyboard focus and independent Show / Read');

  // The four text activation combinations share the same native authored target.
  for (const [tap, continuation, scope, output] of [
    [false, false, 'segment', 'text'],
    [false, true, 'from-here', 'meaning'],
    [true, false, 'segment', 'meaning'],
    [true, true, 'from-here', 'meaning']
  ]) {
    await toggle(interaction, 'Tap to Play', tap);
    await toggle(interaction, 'Continue From Here', continuation);
    await click(segment(targets.middle, 'meaning'));
    if (!tap) {
      assert.equal(await evaluate('bookPlayback().transport.phase'), 'idle');
      await wait("document.querySelector('[data-player-context]')?.textContent.includes('Selected target')", 'idle pending selection');
      await play();
    }
    const actual = await started(`p.segment?.id === ${q(targets.middle)}`, 'clicked authored Sentence starts');
    assert.equal(actual.scope, scope);
    assert.equal(actual.channel, output);
    assert.equal(actual.playbackPolicy.repeat, 'once');
    assert.equal(actual.playbackPolicy.order, 'sequential');
    await stop();
  }
  await toggle(interaction, 'Tap to Play', false);
  await toggle(interaction, 'Continue From Here', false);
  await click(segment(targets.middle));
  await click('[data-book-selection-from]');
  await started(`p.scope === 'from-here' && p.segment?.id === ${q(targets.middle)}`, 'explicit selected anchor From Here');
  await stop();
  await click(`[data-book-unit-from="${targets.unit}"]`);
  await started(`p.scope === 'from-here' && p.boundary === 'unit' && p.segment?.id === ${q(targets.first)}`, 'explicit Unit header From Here');
  await stop();
  console.log('PASS A5-A four interactions and selected / Unit From Here without Sentence List');

  await open();
  await select('Repeat', 'twice', 'From Here');
  await select('Channel sequence', 'text-meaning', 'From Here');
  await select('Channel Delay', '1600');
  await select('Repeat Delay', '300');
  await close();
  // Use verified native bytes for EN and a mapped Browser voice for the next ID step.
  await evaluate(`(async () => {
    const { captureBookBodyPackageProfiles, getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const connection = fixtureBook(), workspace = bookWorkspace();
    const card = workspace.blocks.find(row => row.id === ${q(targets.card)});
    const segment = card.segments.find(row => row.id === ${q(targets.middle)});
    const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0 };
    const options = { text: { preferences }, meaning: { preferences } };
    const approval = ({ channel, profile }) => ({ identity: fixtureInventory[channel === 'text' ? 0 : 1], method: 'confirmed', providerVoiceId: profile.voiceId });
    const recipe = { name: 'A5 owned playback', policy: 'auto', ...captureBookBodyPackageProfiles(workspace, options, approval),
      heading: captureBookHeadingPackageProfiles(workspace, options, approval) };
    const packageId = crypto.randomUUID();
    const saved = await connection.session.dispatch({ type: 'document.update', payload: { id: workspace.id,
      audioPackage: { workspaceUid: workspace.uid, action: 'create', packageId, recipe }
    } }, { expectedRevision: connection.session.getState().revision });
    if (!saved.ok) throw Error(saved.error.message);
    const [request] = getBookBodyGenerationRequests(workspace, card, 'text', { segment, options: options.text });
    const [full] = getBookBodyGenerationRequests(workspace, card, 'text', { full: true, options: options.text });
    await connection.audio.submit([request, full].map(entry => ({ ...entry, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) })));
    await connection.packages.updatePlayback(workspace.uid, { packageId });
    return true;
  })()`);
  await wait("document.querySelector('[data-book-qa-quick-package-select]')?.value || fixtureBook().packages.list(bookWorkspace().uid).some(recipe => recipe.name === 'A5 owned playback')", 'saved package');
  await click(segment(targets.middle));
  await click('[data-book-selection-from]');
  const recording = await started(`p.segment?.id === ${q(targets.middle)} && p.channel === 'text' && p.source && p.source !== 'tts'`, 'package EN recording');
  await wait("Boolean(bookPlayback().media && bookPlayback().nowPlaying.timeline)", 'actual recorded media timeline');
  await evaluate(`window.bookStatusNodes = ['[data-reader-book-status]', '[data-player-book-status]'].map(selector => document.querySelector(selector)); true`);
  const sample = () => evaluate(`(() => {
    const {nowPlaying: p, media} = bookPlayback();
    const label = name => document.querySelector(name)?.textContent.trim();
    return { session: p.sessionId, id: p.segment?.id, unit: p.unit?.id, channel: p.channel,
      source: p.source, voice: p.voice, timeline: Boolean(p.timeline), media: Boolean(media),
      player: document.querySelector('[data-player-media-label]')?.dataset.playerMediaLabel,
      card: label('[data-shared-card-status-pill]'), status: label('[data-player-book-status]'),
      reader: label('[data-reader-book-status]'), badge: label('[data-player-status]'),
      sameNodes: bookStatusNodes.every(node => node.isConnected),
      repeatedStatus: Boolean(document.querySelector('[data-book-workspace-status], [data-book-reader-media]')),
      contextAboveDetails: document.querySelector('[data-player-context]').getBoundingClientRect().bottom <
        document.querySelector('[data-player-book-status]').getBoundingClientRect().top
    };
  })()`);
  const audible = await sample();
  assert.match(audible.status, /EN.*Split.*Local Audio.*Sonia \(UK\)/u);
  assert(!audible.status.includes('Generated Audio'));
  assert.equal(audible.status, audible.reader);
  await wait("bookPlayback().transport.phase === 'waiting'", 'intentional gap');
  const waiting = await sample();
  for (const key of ['session', 'id', 'unit', 'channel', 'source', 'voice', 'player', 'card', 'status', 'reader', 'badge']) {
    assert(audible[key], 'Missing active evidence ' + key);
    assert.equal(waiting[key], audible[key], 'Changed during wait: ' + key);
  }
  assert(!waiting.timeline && !waiting.media);
  assert(audible.sameNodes && waiting.sameNodes && audible.contextAboveDetails && waiting.contextAboveDetails);
  assert(!audible.repeatedStatus && !waiting.repeatedStatus);
  await click(`${player} [aria-label="Pause playback"]`);
  await wait("bookPlayback().transport.phase === 'paused'", 'pause keeps gap ownership');
  const paused = await sample();
  assert.equal(paused.player, waiting.player);
  assert.equal(paused.badge, 'Paused');
  assert.equal(paused.status, audible.status);
  assert.equal(paused.reader, audible.reader);
  assert(!paused.timeline && !paused.media);
  await click(`${player} [aria-label="Resume playback"]`);
  const tts = await started("p.channel === 'meaning' && p.source === 'tts'", 'ID starts on mapped Browser voice');
  assert.equal(tts.sessionId, recording.sessionId);
  assert.match(tts.voice, /Gadis/i);
  assert.equal(tts.timeline, null);
  await wait("document.querySelector('[data-player-book-status]')?.textContent.includes('Gadis (ID)')", 'started ID voice in permanent status');
  const spoken = await sample();
  assert.match(spoken.status, /ID.*Split.*Browser TTS.*Gadis \(ID\)/u);
  assert.equal(spoken.status, spoken.reader);
  await stop();
  assert(await evaluate("!bookPlayback().nowPlaying.segment && !bookPlayback().media && !document.querySelector('[data-player-media-label]')"));
  assert(await evaluate(`document.querySelector('[data-player-context]')?.textContent.includes('Ready') && bookPlayback().transport.ready.channel === 'meaning'`));
  await play();
  const continued = await started("p.channel === 'meaning' && p.source === 'tts'", 'Continue replays stopped ID');
  assert.equal(continued.segment.id, targets.middle);
  await stop();
  await open();
  await select('Play after Stop', 'restart');
  await close();
  await play();
  const restarted = await started("p.channel === 'text' && p.source !== 'tts'", 'Restart replays bounded session start');
  assert.equal(restarted.segment.id, targets.middle);
  assert.equal(restarted.scope, 'from-here');
  assert.equal(restarted.repeatCount, 2);
  const secondPass = await started("p.repeatPass === 2 && p.channel === 'text'", 'same owned second pass');
  assert.equal(secondPass.sessionId, restarted.sessionId);
  assert.equal(secondPass.segment.id, targets.middle);
  await stop();
  console.log('PASS A5-A verified package recording to TTS, stable wait identity, Pause / Stop / Ready, Continue / Restart and repeat');

  await readerMode('focus');
  await toggle(interaction, 'Follow Playback', false);
  await click(`[data-book-unit-from="${targets.unit}"]`);
  const playing = await started(`p.unit?.id === ${q(targets.unit)}`, 'Focus playback started');
  const card = `[data-shared-card-id="${targets.card}"]`;
  const moveAway = () => evaluate(`(() => {
    const root = document.querySelector(${q(card)});
    const button = [...root.querySelectorAll('button')].find(node => node.dataset.sharedPartNext === 'true' && !node.disabled);
    if (button) button.click();
    return Boolean(button);
  })()`);
  assert(await moveAway(), 'Manual Focus navigation is reachable');
  await wait(`Boolean(document.querySelector(${q(card + ' [data-shared-part-focused-unit-id="' + targets.otherUnit + '"]')}))`, 'Follow off preserves manual Unit');
  assert.equal(await evaluate('bookPlayback().nowPlaying.sessionId'), playing.sessionId);
  await click('[data-book-return-to-playing]');
  await wait(`Boolean(document.querySelector(${q(card + ' [data-shared-part-focused-unit-id="' + targets.unit + '"]')}))`, 'Return to Playing reselects the audible Unit');
  assert(await evaluate(`[...document.querySelectorAll(${q(interaction + ' label')})].find(node => node.textContent.trim() === 'Follow Playback').querySelector('input').checked === false`));
  assert.equal(await evaluate('bookPlayback().nowPlaying.sessionId'), playing.sessionId);
  await toggle(interaction, 'Follow Playback', true);
  assert(await moveAway(), 'Follow permits temporary manual browsing');
  await wait(`Boolean(document.querySelector(${q(card + ' [data-shared-part-focused-unit-id="' + targets.otherUnit + '"]')}))`, 'Follow on preserves temporary browsing');
  await click(`${player} [aria-label="Next sentence"]`);
  await started(`p.segment?.id === ${q(targets.middle)} && p.state === 'playing'`, 'next real Sentence starts');
  await wait(`Boolean(document.querySelector(${q(card + ' [data-shared-part-focused-unit-id="' + targets.unit + '"]')}))`, 'Follow realigns on the next authored step');
  await readerMode('card');
  assert.equal(await evaluate('bookPlayback().nowPlaying.sessionId'), playing.sessionId);
  await stop();
  console.log('PASS A5-A Follow off/on, one-shot Return and view changes preserve the owner');

  await open();
  await select('Requested audio representation', 'full');
  await close();
  await click(`${card} [data-text-card-play-compact]`);
  const full = await started(`p.card?.id === ${q(targets.card)} && p.precision === 'card'`, 'native package Full Card');
  assert.equal(full.actualRepresentation, 'full');
  assert.equal(full.segment, null);
  assert.equal(full.unit, null);
  await stop();
  console.log('PASS A5-A Full Card reports Card precision');

  await checkResponsive();
  await readerMode('card');
  await toggle(interaction, 'Tap to Play', true);
  await toggle(interaction, 'Continue From Here', false);
  const statusHeight = () => evaluate(`[...document.querySelectorAll('[data-reader-book-status], [data-player-book-status]')]
    .map(node => node.getBoundingClientRect().height)`);
  const readyHeight = await statusHeight();
  await click(segment(targets.middle, 'meaning'));
  await started("p.channel === 'meaning' && p.source === 'tts'", 'mobile direct ID Sentence');
  assert.deepEqual(await statusHeight(), readyHeight);
  await wait("bookPlayback().bookOutcome?.status === 'completed'", 'completed Sentence returns to Ready');
  assert(await evaluate(`document.querySelector('[data-player-context]').textContent.includes('Ready')
    && [...document.querySelectorAll('[data-reader-book-status], [data-player-book-status]')].every(node => node.textContent === 'Ready to play')`));
  await evaluate('window.savedBookInventory = fixtureInventory; fixtureSetInventory([]); true');
  await click(segment(targets.middle, 'meaning'));
  await wait("Boolean(document.querySelector('[data-book-playback-outcome=zero-start]'))", 'typed no-audio outcome visible');
  assert.deepEqual(await statusHeight(), readyHeight);
  assert(await evaluate(`[...document.querySelectorAll('[data-reader-book-status], [data-player-book-status]')].every(node =>
    node.textContent.includes('No audio played') && node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight)`));
  await evaluate('fixtureSetInventory(savedBookInventory); true');
  console.log('PASS A5-A mobile statuses stay mounted and fit Ready, started, completed and zero-start');
}
