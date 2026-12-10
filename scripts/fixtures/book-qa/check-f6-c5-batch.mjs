import assert from 'node:assert/strict';

export async function checkFourCastWorkflow({ evaluate, wait }) {
  const enabled = selector => wait(`Boolean(document.querySelector(${JSON.stringify(selector)}) &&
    !document.querySelector(${JSON.stringify(selector)}).disabled)`, selector);
  const click = async selector => {
    await enabled(selector);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click(); true`);
  };
  await evaluate(`(() => {
    const api = fixtureBook().presetDownloads;
    const originalPreview = api.previewHolders;
    const originalConfirm = api.confirm;
    window.c5Approvals = [];
    window.c5Confirmations = [];
    api.previewHolders = async request => {
      const plan = await originalPreview(request);
      c5Approvals.push(plan);
      if (window.c5HoldPreview) {
        window.c5HoldPreview = false;
        await new Promise(resolve => { window.c5ReleasePreview = resolve; });
      }
      return plan;
    };
    api.confirm = (plan, options) => {
      c5Confirmations.push(plan);
      return originalConfirm(plan, options);
    };
    return true;
  })()`);
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await click('[data-b7-area-tab="download"]');
  await click('[data-b7-open-download-btn]');
  await click('[data-b7-arrangement-tab="combination"]');
  const expected = await evaluate(`(async () => {
    const { getTextStructuredSegmentSpeakerId } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const book = fixtureProps('[data-text-structured-player]', 'documentTree');
    window.c5BookUid = book.uid;
    window.c5OriginalPlayback = fixtureBook().presetAudio.read(book.uid).system;
    return Object.fromEntries(book.blocks.flatMap(card => card.segments.map(segment => [
      segment.uid, { role: card.blockType === 'paragraph' ? 'narratorSplit' : 'speaker:' + getTextStructuredSegmentSpeakerId(segment),
        cardUid: card.uid, text: Boolean(segment.text?.trim()), meaning: Boolean(segment.meaning?.trim()) }
    ])));
  })()`);
  const cast = (batch, index, channel) => ({
    voiceId: channel === 'text'
      ? ['en-GB-SoniaNeural', 'en-GB-RyanNeural', 'en-GB-LibbyNeural', 'en-GB-ThomasNeural'][(batch + index) % 4]
      : ['id-ID-GadisNeural', 'id-ID-ArdiNeural'][(batch + index) % 2],
    rate: (index + 1) * 5, pitch: (batch + 1) * 2
  });
  const format = selector => `[data-b7-rep-checkbox="${selector}"]`;
  const channelToggle = channel => `[data-b7-lang-toggle="${channel}"] input`;
  const tab = batch => `[data-b7-batch-tab="${batch}"]`;
  const chooseRole = role => click(`[data-b7-combo-role=${JSON.stringify(role)}]`);
  const voice = (role, channel) => `[data-b7-voice-dropdown=${JSON.stringify('combo-' + role + '-' + channel)}]`;
  const option = id => `[data-b7-voice-option="${id}"]`;
  const review = '[data-b7-review-download-btn]';
  const save = '[data-b7-save-config-btn]';
  const confirm = '[data-b7-confirm-download-btn]';
  const summary = '[data-b7-download-summary]';
  let roles;
  const setRender = async (role, channel, rate, pitch) => {
    for (const [position, value] of [rate, pitch].entries()) {
      const dropdown = voice(role, channel);
      await evaluate(`(() => {
        const button = document.querySelector(${JSON.stringify(dropdown)});
        const inputs = button.parentElement.parentElement.querySelectorAll('input[type=range]');
        setControlValue(inputs[${position}], ${JSON.stringify(String(value))});
        return true;
      })()`);
    }
  };
  for (let batch = 0; batch < 4; batch++) {
    if (batch > 0) {
      await click('[data-b7-count-plus]');
      const blank = `[data-b7-summary-row="${batch + 1}"]`;
      await wait(`document.querySelector(${JSON.stringify(review)}).disabled &&
        document.querySelector(${JSON.stringify(blank)})?.textContent.includes('Not configured')`, 'new blank holder blocks the full review');
      assert.equal(await evaluate('c5Approvals.length'), 0);
      if (batch === 1) {
        await click('[data-b7-count-minus]');
        await enabled(review);
        await click('[data-b7-count-plus]');
        await wait(`document.querySelector(${JSON.stringify(review)}).disabled`, 'explicit expansion includes blank holder again');
      }
    }
    await click(tab(batch + 1));
    for (const channel of ['text', 'meaning']) await click(channelToggle(channel));
    await wait("document.querySelectorAll('[data-b7-combo-role]').length > 4", 'bilingual cast editor');
    roles ??= await evaluate("Array.from(document.querySelectorAll('[data-b7-combo-role]'), el => el.dataset.b7ComboRole)");
    for (const [index, role] of roles.entries()) {
      await chooseRole(role);
      for (const channel of ['text', 'meaning']) {
        const row = cast(batch, index, channel);
        await setRender(role, channel, row.rate, row.pitch);
        await click(voice(role, channel));
        await click(option(row.voiceId));
      }
    }
    for (const rep of ['main-title', 'paragraph-heading', 'scene-heading', 'full-paragraph']) await click(format(rep));
    if (batch === 0) await click(format('full-conversation'));
    if (batch < 3) await click('[data-b7-scope-mode="all"]');
    else {
      await click('[data-b7-scope-mode="selected"]');
      const target = Object.keys(expected).find(uid => expected[uid].role === 'narratorSplit' && expected[uid].text && expected[uid].meaning);
      // Expanding the real hierarchy leaves selection untouched. Select exactly one Split Sentence.
      await evaluate(`(async () => {
        const root = document.querySelector('[data-b7-target-tree]');
        const toggle = () => root.querySelector('button[aria-expanded="false"]');
        while (toggle()) { toggle().click(); await new Promise(resolve => setTimeout(resolve, 0)); }
        return true;
      })()`);
      await click(`[data-b7-tree-leaf="leaf:seg:${target}"] input`);
      await evaluate(`window.c5SelectedSentence = ${JSON.stringify(target)}; true`);
    }
    await click(save);
  }
  assert.equal(await evaluate(`document.querySelectorAll('${summary}').length`), 1);
  assert.equal(await evaluate("document.querySelectorAll('[data-b7-summary-row]').length"), 4);
  assert.equal(await evaluate('fixtureSynthesisCalls'), 0, 'saving four UI holders never generates');

  const role = 'narratorSplit';
  const index = roles.indexOf(role);
  const last = cast(3, index, 'text');
  await click(tab(1));
  await chooseRole(role);
  await setRender(role, 'text', last.rate, last.pitch);
  await wait(`document.querySelector(${JSON.stringify(review)}).disabled`, 'one dirty included holder blocks the four-holder review');
  await click(voice(role, 'text'));
  const reverseDuplicate = await evaluate(`document.querySelector(${JSON.stringify(option(last.voiceId))})?.dataset.b7VoiceStatus`);
  assert.equal(reverseDuplicate, 'Batch 4');
  await click(voice(role, 'text'));
  await evaluate("Array.from(document.querySelectorAll('button')).find(btn => btn.textContent.trim() === 'Discard Edits').click(); true");
  await enabled(review);

  await evaluate('window.c5HoldPreview = true; true');
  await click(review);
  await wait('Boolean(window.c5ReleasePreview)', 'first review queued before UI publication');
  await setRender(role, 'text', 45, 19);
  await evaluate('c5ReleasePreview(); true');
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(await evaluate(`Boolean(document.querySelector('${confirm}'))`), false,
    'a review resolving after the holder was edited must not expose its stale approval');
  await evaluate("Array.from(document.querySelectorAll('button')).find(btn => btn.textContent.trim() === 'Discard Edits').click(); true");
  await click(review);
  await enabled(confirm);
  const observed = await evaluate(`(() => {
    const approval = c5Approvals.at(-1);
    const rows = approval.preview.jobs.flatMap(job => job.rows).filter(row => row.request);
    const captures = rows.filter(row => row.representation === 'split').map(row => [
      row.ownerUid, row.channel, row.request.descriptor.voiceId, row.request.descriptor.rate, row.request.descriptor.pitch
    ]);
    return { jobs: approval.preview.jobs.length, captures, selected: c5SelectedSentence,
      full: rows.filter(row => row.representation === 'full-conversation').map(row => ({
        ownerUid: row.ownerUid, channel: row.channel, inputs: row.request.descriptor.composition.map(input =>
          rows.find(candidate => candidate.fingerprint === input.renderFingerprint)?.request.descriptor.voiceId)
      })) };
  })()`);
  assert(observed.jobs > 8);
  const wanted = new Set();
  for (const [uid, row] of Object.entries(expected)) for (const channel of ['text', 'meaning']) {
    if (!row[channel]) continue;
    for (let batch = 0; batch < 4; batch++) {
      if (batch === 3 && uid !== observed.selected) continue;
      const profile = cast(batch, roles.indexOf(row.role), channel);
      wanted.add(JSON.stringify([uid, channel, profile.voiceId, profile.rate, profile.pitch]));
    }
  }
  assert.deepEqual(new Set(observed.captures.map(row => JSON.stringify(row))), wanted);
  assert(observed.full.length > 0 && observed.full.every(row => row.inputs.length >= 2 && row.inputs.every(Boolean)));
  assert.equal(await evaluate('fixtureSynthesisCalls'), 0);
  await click(confirm);
  await wait(`Number(document.querySelector('[data-b7-download-progress]')?.textContent.match(/([0-9]+) saved/u)?.[1] ?? 0) > 0`, 'first committed work is reflected in progress');
  await click('[data-b7-cancel-download-btn]');
  await wait("document.querySelector('[data-b7-download-outcome]')?.dataset.b7DownloadOutcome === 'cancelled'", 'neutral cancelled outcome');
  await click('[data-b7-retry-btn]');
  await enabled(confirm);
  const retry = await evaluate(`({ count: c5Confirmations.length, ready: c5Approvals.at(-1).preview.totals.ready,
    priorMissing: c5Confirmations[0].preview.totals.missing, missing: c5Approvals.at(-1).preview.totals.missing,
    scope: c5Approvals.at(-1).preview.jobs.length })`);
  assert.equal(retry.count, 1);
  assert(retry.ready > 0 && retry.missing < retry.priorMissing && retry.scope === observed.jobs);
  await click(confirm);
  const retryOutcome = await wait(`(() => {
    const outcome = document.querySelector('[data-b7-download-outcome]');
    return outcome && { status: outcome.dataset.b7DownloadOutcome, message: outcome.innerText };
  })()`, 'retry finishes and refreshes inventory', 120000);
  assert.equal(retryOutcome.status, 'completed', retryOutcome.message);
  await click(review);
  await wait('c5Approvals.length === 4', 'completed work verified in the refreshed preview');
  const after = await evaluate(`({ missing: c5Approvals.at(-1).preview.totals.missing, confirmed: c5Confirmations.length,
    synthesis: fixtureSynthesisCalls, playbackUnchanged: fixtureBook().presetAudio.read(c5BookUid).system === c5OriginalPlayback })`);
  assert.equal(after.confirmed, 2);
  assert.equal(after.missing, 0);
  assert(after.playbackUnchanged, 'downloading does not activate a playback system');
  assert(after.synthesis > 0);

  await evaluate(`Array.from(document.querySelectorAll('[data-b7-summary-row="4"] button'))
    .find(button => button.textContent.trim() === 'Save as Preset').click(); true`);
  await wait("Boolean(document.querySelector('[data-b7-shared-preset-editor]'))", 'selected holder reaches shared editor');
  await click('[data-b7-preset-save-btn]');
  await wait("!document.querySelector('[data-b7-shared-preset-editor]')", 'selected holder saved');
  const scope = await evaluate(`fixtureBook().presetDrafts.list(c5BookUid)
    .find(({ recipe }) => recipe.name.endsWith('Batch 4')).recipe.downloadScope`);
  for (const channel of ['text', 'meaning']) {
    assert.deepEqual(scope[channel].representations, ['split']);
    assert.deepEqual(scope[channel].selected.map(row => [row.ownerUid, row.representation]), [[observed.selected, 'split']]);
  }
  assert.equal(await evaluate('fixtureBook().presetAudio.read(c5BookUid).system === c5OriginalPlayback'), true);
  await click('[data-b7-back-landing-btn]');
  await wait("Boolean(document.querySelector('[data-b7-download-landing] [data-c4-sample-btn^=available-text]'))", 'verified recording visible on refreshed Download landing');
  await click('[data-b7-info-tab="meaning"]');
  await wait("Boolean(document.querySelector('[data-b7-download-landing] [data-c4-sample-btn^=available-meaning]'))", 'verified Indonesian recording visible on refreshed landing');
  console.log(`PASS D08/C5 four included holders require saving, four bilingual casts (${observed.jobs} jobs), exact scopes, reverse duplicate, stale approval, partial cancel and completed retry, refreshed EN/ID inventory and selected-holder preset`);

  const presetBox = '[data-b7-system-box="preset"]';
  const list = 'fixtureBook().presetDrafts.list(c5BookUid)';
  const buttonByLabel = (container, label) => `Array.from((${container}).querySelectorAll('button')).find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
  const presetButton = (suffix, label) => buttonByLabel(`Array.from(document.querySelectorAll('${presetBox} strong')).find(node =>
    node.textContent.endsWith(${JSON.stringify(suffix)}))?.parentElement.parentElement.parentElement ?? document.createElement('div')`, label);
  const press = async (lookup, label) => {
    await wait(`Boolean((${lookup}) && !(${lookup}).disabled)`, label);
    await evaluate(`(${lookup}).click(); true`);
  };
  await click('[data-b7-area-tab="player"]');
  const expand = '[data-b7-expand-system="preset"]';
  await enabled(expand);
  if (await evaluate(`document.querySelector('${expand}').getAttribute('aria-expanded') === 'false'`)) await click(expand);
  await press(presetButton('Batch 4', 'Edit'), 'open saved preset');
  const name = '[data-b7-preset-name-input]';
  await wait(`Boolean(document.querySelector('${name}'))`, 'preset name input');
  await evaluate(`setControlValue(document.querySelector('${name}'), 'C5 Exact Sentence'); true`);
  await click('[data-b7-preset-save-btn]');
  await wait(`${list}.some(({ recipe }) => recipe.name === 'C5 Exact Sentence' && recipe.revision === 2)`, 'UI update advances saved revision');
  await press(presetButton('C5 Exact Sentence', 'Details'), 'preset details');
  await press(presetButton('C5 Exact Sentence', 'Duplicate'), 'duplicate preset in Player Settings');
  await wait(`${list}.some(({ recipe }) => recipe.name.startsWith('C5 Exact Sentence') && recipe.name !== 'C5 Exact Sentence')`, 'duplicate published inactive');
  assert.equal(await evaluate('fixtureBook().presetAudio.read(c5BookUid).system === c5OriginalPlayback'), true);
  await press(presetButton('C5 Exact Sentence', 'Activate'), 'explicit preset activation review');
  const confirmationDialog = "document.querySelector('[role=dialog][aria-modal=true] h4')?.closest('[role=dialog]') ?? document.createElement('div')";
  await press(buttonByLabel(confirmationDialog, 'Confirm'), 'confirm activation');
  await wait('fixtureBook().presetAudio.read(c5BookUid).system === "preset"', 'preset activates only on confirmation');
  if (await evaluate(`Boolean(${presetButton('C5 Exact Sentence', 'Details')})`)) {
    await press(presetButton('C5 Exact Sentence', 'Details'), 'active preset details');
  }
  await press(presetButton('C5 Exact Sentence', 'Delete'), 'delete active preset');
  await press(buttonByLabel(confirmationDialog, 'Delete Preset'), 'confirm active preset deletion');
  await wait(`!${list}.some(({ recipe }) => recipe.name === 'C5 Exact Sentence') && fixtureBook().presetAudio.read(c5BookUid).system !== 'preset'`,
    'active preset deletion clears activation');
  assert.equal(await evaluate(`${list}.some(({ recipe }) => recipe.name.startsWith('C5 Exact Sentence'))`), true);
  console.log('PASS C5 Player Settings preset update, duplicate, explicit activation and active deletion without removing the copy');
}
