import assert from 'node:assert/strict';

export async function checkDraftsAndPreview({ evaluate, wait }) {
  const q = JSON.stringify;
  const enabled = selector => wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector, 6000);
  const click = async selector => {
    await enabled(selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const select = async (selector, value) => {
    await enabled(selector);
    await evaluate(`setControlValue(document.querySelector(${q(selector)}), ${q(value)}); true`);
  };
  const present = selector => wait(`Boolean(document.querySelector(${q(selector)}))`, selector, 6000);
  const absent = selector => wait(`!document.querySelector(${q(selector)})`, 'closed ' + selector, 6000);
  const draft = '[data-book-qa-inline-pkg-draft-bar]';
  const guard = '[data-book-qa-inline-pkg-dirty-guard]';
  const generation = '[data-book-qa-generate-modal]';
  const confirm = '[data-book-qa-gen-confirm-btn]';
  const done = '[data-book-qa-gen-status]';
  const generate = '[data-book-qa-ws-generate-active]';
  const context = await evaluate(`(async () => {
    const connection = fixtureBook();
    const workspace = fixtureProps('[data-text-structured-player]', 'documentTree');
    const { captureBookBodyPackageProfiles } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
    const options = { text: { preferences: { edgeTextVoiceId: 'en-GB-SoniaNeural' } },
      meaning: { preferences: { edgeMeaningVoiceId: 'id-ID-GadisNeural' } } };
    const recipe = { name: 'Draft owner', policy: 'auto', ...captureBookBodyPackageProfiles(workspace, options),
      heading: captureBookHeadingPackageProfiles(workspace, options) };
    const id = crypto.randomUUID();
    window.f3Doc = workspace;
    window.f3Pkg = id;
    window.f3Dispatch = async payload => {
      const result = await connection.session.dispatch({ type: 'document.update', payload: { id: workspace.id, ...payload } },
        { expectedRevision: connection.session.getState().revision });
      if (!result.ok) throw Error(result.error.message);
    };
    window.f3Recipe = () => connection.packages.list(workspace.uid).find(item => item.packageId === id);
    window.f3Update = patch => connection.packages.updatePlayback(workspace.uid, patch);
    await f3Dispatch({ audioPackage: { workspaceUid: workspace.uid, action: 'create', packageId: id, recipe } });
    await f3Update({ packageId: id });
    return { cardId: workspace.blocks[0].id, segmentId: workspace.blocks[0].units[0].segments[0].id };
  })()`);

  await click('[data-book-qa-open-studio="workspace"]');
  await click('[data-book-qa-inline-pkg-exceptions-toggle]');
  await select('[data-book-qa-inline-exc-card]', context.cardId);
  await select('[data-book-qa-inline-exc-scope]', 'seg:' + context.segmentId);
  await click('[data-book-qa-inline-exc-add]');
  await present(draft);
  await click(generate);
  await present(guard);
  await absent(generation);
  await click(`${guard} button:last-of-type`);
  await click('[data-book-qa-studio-tab="transfer"]');
  await present(guard);
  await click(`${guard} button:last-of-type`);
  await click('[data-book-qa-studio-close]');
  await present(guard);
  await click(`${guard} button:last-of-type`);
  // Apply the same preference publication that a storage event delivers.
  await evaluate('f3Update({ packageId: null })');
  await present('[data-book-qa-standard-mode-banner]');
  await present(draft);
  assert.match(await evaluate(`document.querySelector(${q(draft)}).textContent`), /original package/u);
  await click('[data-book-qa-inline-pkg-save]');
  await absent(draft);
  assert(await evaluate('f3Recipe().exceptions.some(item => item.segmentId && item.unitId && item.unitUid)'));
  assert.equal(await evaluate('f3Recipe().revision'), 2);
  const standardDrawer = '[data-book-qa-inline-standard-cards-toggle]';
  const standardGuard = '[data-book-qa-card-dirty-guard]';
  await click(standardDrawer);
  await click(`[data-book-qa-card-row="${context.cardId}"]`);
  await evaluate(`(() => {
    const select = document.querySelector('[aria-label="Card Audio channels"] [data-book-qa-bilingual-pane="text"] select');
    const option = [...select.options].find(item => item.textContent.includes('Sonia'));
    setControlValue(select, option.value);
    return true;
  })()`);
  await enabled('[data-book-qa-card-apply]');
  await click(standardDrawer);
  await present(standardGuard);
  await click('[data-book-qa-guard-stay]');
  await absent(standardGuard);
  await enabled('[data-book-qa-card-apply]');
  await evaluate('f3Update({ packageId: f3Pkg })');
  try { await present('[aria-label="Unsaved Standard Card draft"]'); }
  catch (error) {
    const state = await evaluate(`({
      studio: document.querySelector('[data-book-qa-audio-studio]')?.dataset,
      standardOpen: document.querySelector(${q(standardDrawer)})?.getAttribute('aria-expanded'),
      apply: Boolean(document.querySelector('[data-book-qa-card-apply]')),
      packageId: fixtureBook().packages.getPlayback(f3Doc.uid).value.packageId
    })`);
    throw Error(error.message + ' ' + JSON.stringify(state));
  }
  await select('[data-book-qa-studio-package-select]', '');
  await present('[data-book-qa-standard-mode-banner]');
  await enabled('[data-book-qa-card-apply]');
  await click('[data-book-qa-card-discard]');
  await evaluate('f3Update({ packageId: f3Pkg })');
  // Valid legacy fallback orders must be represented honestly and persist through source-only changes.
  await evaluate("f3Update({ policy: ['custom-tts', 'auto', 'skip'], source: 'tts-only' })");
  await click('[data-book-qa-ws-pkg-source="local"]');
  await wait("document.querySelector('[data-book-qa-ws-pkg-missing-select]')?.value === 'saved'", 'saved fallback order shown');
  assert.equal(await evaluate("fixtureBook().packages.getPlayback(f3Doc.uid).value.policy.join(',')"), 'custom-tts,auto,skip');
  console.log('PASS F3-C draft guards, owner preserved after activation changed, and source control preserves saved policy');

  await evaluate(`(() => {
    const audio = fixtureBook().audio;
    const nativePreview = audio.previewGenerateMissing;
    window.f3PreviewCalls = [];
    window.f3TtsRequests = 0;
    const fetchFixture = window.fetch;
    window.fetch = (input, init) => {
      if (String(input?.url ?? input).includes('/api/tts')) f3TtsRequests += 1;
      return fetchFixture(input, init);
    };
    audio.previewGenerateMissing = async request => {
      const probe = { request };
      f3PreviewCalls.push(probe);
      const result = await nativePreview(request);
      if (f3PreviewCalls[0] === probe) await new Promise(resolve => { probe.release = resolve; });
      return result;
    };
    return true;
  })()`);
  await click(generate);
  await wait('Boolean(f3PreviewCalls[0]?.release)', 'first planning result held');
  await select('[data-book-qa-gen-scope]', 'workspace');
  await select('[data-book-qa-gen-channels]', 'text');
  await click('[data-book-qa-gen-rep-preset="all"]');
  await enabled(confirm);
  const payload = await evaluate(`(() => {
    const request = f3PreviewCalls.at(-1).request;
    return { channels: request.channels, representations: request.representations, aborted: f3PreviewCalls[0].request.signal.aborted };
  })()`);
  assert.deepEqual(payload.channels, ['text']);
  assert(payload.representations.includes('full-conversation') && payload.representations.includes('full-paragraph')
    && payload.representations.includes('main-title') && payload.representations.includes('scene-heading'));
  assert.equal(payload.aborted, true);
  await evaluate('f3PreviewCalls[0].release(); true');
  const calls = await evaluate('f3PreviewCalls.length');
  await evaluate(`f3Dispatch({ mainTitle: { mode: 'custom', en: 'New title for auto-preview' } })`);
  await wait(`f3PreviewCalls.length > ${calls}`, 'changed Text revision replans without changing inputs');
  await enabled(confirm);
  await evaluate(`(() => {
    const { packageId, workspaceUid, revision, ...recipe } = f3Recipe();
    return f3Dispatch({ audioPackage: { packageId, workspaceUid, action: 'update', expectedRecipeRevision: revision,
      recipe: { ...recipe, name: 'Recipe revised' } } });
  })()`);
  await wait(`document.querySelector(${q(generation)}).textContent.includes('Reopen Generate Audio')`, 'stale captured recipe is explicit');
  assert.equal(await evaluate(`document.querySelector(${q(confirm)}).disabled`), true);
  await click('[data-book-qa-generate-close]');
  await absent(generation);
  await click(generate);
  await enabled(confirm);
  const origin = '[data-book-qa-generate-origin-badge]';
  assert.match(await evaluate(`document.querySelector(${q(origin)}).textContent`), /Package context/u);
  assert.deepEqual(await evaluate('f3PreviewCalls.at(-1).request.representations'), ['split']);
  assert.equal(await evaluate('f3PreviewCalls.at(-1).request.packageContext.revision'), 3);
  assert.equal(await evaluate('f3TtsRequests'), 0);
  await select('[data-book-qa-gen-scope]', 'sentence');
  await select('[data-book-qa-gen-channels]', 'text');
  await enabled(confirm);
  await click(confirm);
  await present(done);
  assert.equal(await evaluate('f3TtsRequests'), 1);
  await evaluate(`(() => {
    const fixtureFetch = window.fetch;
    window.fetch = (input, init) => {
      if (!String(input?.url ?? input).includes('/api/tts')) return fixtureFetch(input, init);
      window.f3CancelRequested = true;
      return new Promise((resolve, reject) => {
        const stop = () => { window.f3AbortObserved = true; reject(new DOMException('Fixture cancelled', 'AbortError')); };
        if (init.signal.aborted) stop();
        else init.signal.addEventListener('abort', stop, { once: true });
      });
    };
    return true;
  })()`);
  await select('[data-book-qa-gen-channels]', 'meaning');
  await enabled(confirm);
  await click(confirm);
  await wait('window.f3CancelRequested', 'explicitly approved provider request is held');
  await click('[data-book-qa-gen-cancel]');
  await wait('window.f3AbortObserved', 'provider request aborts');
  await enabled(confirm);
  assert(await evaluate("Boolean(document.querySelector('[data-book-qa-gen-error]'))"), 'automatic retry preview retains cancellation feedback');
  assert.deepEqual(await evaluate(`({
    status: document.querySelector('[data-book-qa-gen-error]').getAttribute('role'),
    progress: Boolean(document.querySelector('[data-book-qa-gen-progress]')),
    success: Boolean(document.querySelector(${q(done)}))
  })`), { status: 'status', progress: false, success: false });
  console.log('PASS F3-C preview debounce, stale approval, All representations, reopen, explicit Confirm, and cancellation recovery');
}
