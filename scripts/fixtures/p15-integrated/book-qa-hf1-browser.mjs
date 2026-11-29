import assert from 'node:assert/strict';

const selector = {
  gate: '[data-book-qa-host="disconnected"]',
  indicator: '[data-book-qa-indicator]',
  dataModal: '[data-book-data-manager]',
  refresh: '[aria-label="Refresh isolated Book QA library"]',
  player: '[data-global-player]'
};
const quoted = JSON.stringify;

export async function checkBookQaHostBoundaries({
  call, evaluate, waitFor, clickButton, navigate, chooseOptIn, readAudit, probe, qaDbName, uatOrigin
}) {
  const passed = [];
  const check = async (label, run) => { await run(); passed.push(label); console.log('PASS', label); };
  const present = query => `Boolean(document.querySelector(${quoted(query)}))`;
  const click = async query => {
    await waitFor(`${present(query)} && !document.querySelector(${quoted(query)}).disabled`);
    await evaluate(`document.querySelector(${quoted(query)}).click(); true`);
  };
  const change = (query, value) => evaluate(`(() => {
    const input = document.querySelector(${quoted(query)});
    if (!input) throw Error('Missing input ' + ${quoted(query)});
    const prototype = input.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${quoted(value)});
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    return true;
  })()`);
  const field = (label, value) => change(`[aria-label=${quoted(label)}]`, value);
  const open = async (dbName, action) => {
    await navigate(uatOrigin, `/?qa=book-qa&db=${dbName}`);
    await waitFor(`${present(selector.gate)} && location.search.includes(${quoted(dbName)})`);
    await chooseOptIn();
    await clickButton(action);
    await waitFor(present(selector.indicator));
  };
  const state = dbName => probe(`module.readCompleteLibrary(${quoted(dbName)})`);
  const current = () => evaluate('window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection").bookQaConnection.session.getState()');
  const settle = () => waitFor(`!window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection").bookQaConnection.session.getState().pending`);
  const select = async workspaceId => {
    await change('[data-app-header] select', workspaceId);
    await waitFor(`document.querySelector('[data-app-header] select')?.value === ${quoted(workspaceId)}`);
  };
  const refresh = () => evaluate('window.__bookQaProps("[data-book-qa-indicator]", "onBookQaRefresh").onBookQaRefresh().then(() => true, error => error.code || error.message)');
  const openBookData = async () => {
    await click(`${selector.indicator} button:last-of-type`);
    await waitFor(`document.querySelector('${selector.dataModal}')?.open`);
  };
  const closeBookData = async () => {
    if (await evaluate(`Boolean(document.querySelector('${selector.dataModal}')?.open)`)) {
      await evaluate(`[...document.querySelectorAll('${selector.dataModal} button')].find(btn => btn.textContent.trim() === 'Back to Reader')?.click(); true`);
      await waitFor(`!document.querySelector('${selector.dataModal}')`);
    }
  };
  const bookTab = label => evaluate(`(() => {
    const btn = [...document.querySelectorAll('${selector.dataModal} button')].find(item => item.getClientRects().length && !item.disabled && item.textContent.trim() === ${quoted(label)});
    if (!btn) throw Error('Missing Book Data button ' + ${quoted(label)});
    btn.click();
    return true;
  })()`);
  const openSamplesIn = async (scopeSelector) => {
    const sysOpen = await evaluate(`Boolean(document.querySelector(${quoted(scopeSelector + ' [data-book-qa-samples-toggle]')})?.getClientRects().length)`);
    if (!sysOpen) await click(`${scopeSelector} [data-book-qa-system-toggle]`);
    const samplesOpen = await evaluate(`Boolean(document.querySelector(${quoted(scopeSelector + ' [data-book-qa-sample-actions]')})?.getClientRects().length)`);
    if (!samplesOpen) await click(`${scopeSelector} [data-book-qa-samples-toggle]`);
    await waitFor(`Boolean(document.querySelector(${quoted(scopeSelector + ' [data-book-qa-sample-actions]')})?.getClientRects().length)`);
  };
  const alternate = 'prolingo_text_library_d3b_qa_hf1_empty';

  const original = await state(qaDbName);
  await check('Empty second library, exact DB targets and unchanged first library', async () => {
    await open(alternate, 'Initialize empty v2 library');
    const empty = await state(alternate);
    assert.equal(empty.snapshot.schemaVersion, 2);
    assert.deepEqual(empty.snapshot.documents, []);
    assert.equal((await readAudit()).opens.at(-1).name, alternate);
  });
  await check('UI creates and renames Collection and Workspace, moves and selects stable identity', async () => {
    await openBookData();
    await click('[data-dm-nav-library]');
    await click('[data-dm-toggle-create-collection]');
    await field('New Collection title', 'HF1 collection');
    await click('[data-dm-submit-create-collection]');
    await settle();
    await click('[data-dm-nav-root]');
    await click('[data-dm-toggle-create-workspace]');
    await field('New Workspace title', 'HF1 workspace');
    await click('[data-dm-submit-create-workspace]');
    await settle();
    await waitFor(`document.querySelector('[data-app-header] select')?.selectedOptions[0]?.textContent.includes('HF1 workspace')`);
    const before = (await state(alternate)).snapshot.documents[0];
    const collection = (await state(alternate)).snapshot.collections[0];
    await bookTab('Workspace & Speakers');
    await field('Workspace Title', 'HF1 renamed');
    await field('Workspace Collection', collection.id);
    await click('[data-dm-workspace-save]');
    await settle();
    await waitFor(`document.querySelector('[data-app-header] select')?.selectedOptions[0]?.textContent.includes('HF1 renamed')`);
    await bookTab('Library');
    await click(`[data-dm-collection="${collection.id}"]`);
    await click(`[data-dm-collection-edit-toggle="${collection.id}"]`);
    await field('Collection title ' + collection.id, 'HF1 renamed collection');
    await click(`[data-dm-collection-save="${collection.id}"]`);
    await settle();
    const after = (await state(alternate)).snapshot.documents[0];
    assert.equal(after.id, before.id);
    assert.ok(before.uid);
    assert.equal(after.uid, before.uid);
    assert.equal(after.collectionId, collection.id);
    await closeBookData();
    await click(`[data-book-qa-workspace-item="${before.id}"]`);
    assert.equal((await current()).view.selection.workspaceId, before.id);
  });

  await check('T1 Main Title input, repair-safe mode changes and reconnect in the real App', async () => {
    const title = '[data-book-main-title]';
    const mainEn = `${selector.dataModal} fieldset input[required]`;
    const mainId = `${selector.dataModal} fieldset input:not([type="checkbox"]):not([required])`;
    const inherited = `${selector.dataModal} fieldset input[type="checkbox"]`;
    await openBookData();
    await click('[data-dm-nav-root]');
    await click('[data-dm-toggle-create-workspace]');
    await field('New Workspace title', 'T1 catalogue label');
    await click('[data-dm-submit-create-workspace]');
    await settle();
    await waitFor(`document.querySelector('[data-app-header] select')?.selectedOptions[0]?.textContent.includes('T1 catalogue label')`);
    await bookTab('Workspace & Speakers');
    await click(inherited);
    await change(mainEn, '');
    const before = await state(alternate);
    await click('[data-dm-workspace-save]');
    assert.deepEqual(await state(alternate), before);
    await change(mainEn, 'T1 independent title');
    await change(mainId, 'Judul utama');
    await click('[data-dm-workspace-save]');
    await settle();
    const document = (await state(alternate)).snapshot.documents.find(item => item.title === 'T1 catalogue label');
    assert.deepEqual(document.metadata.bookMainTitleV1, { mode: 'custom', en: 'T1 independent title', id: 'Judul utama' });
    await closeBookData();
    assert.equal(await evaluate(`document.querySelectorAll('${title}').length`), 1);
    assert.equal(await evaluate(`document.querySelector('${title} [lang="en"]')?.textContent`), 'T1 independent title');
    assert.equal(await evaluate(`document.querySelector('${title} [lang="id"]')?.textContent`), 'Judul utama');
    // T1 asserted the Body-empty workspace action with no audible Title.
    await click('[data-book-heading-audio] summary');
    await click('[aria-label="Read Main Title"]');
    await waitFor(`document.querySelector('[data-book-heading-status]')?.textContent.includes('saved')`);
    assert.equal(await evaluate(`document.querySelector('button[title="Play Workspace from start"]')?.disabled`), true);
    await click('[data-book-heading-audio] summary');

    await openBookData();
    await bookTab('Workspace & Speakers');
    await click(inherited);
    await field('Workspace Title', 'T1 linked title');
    await click('[data-dm-workspace-save]');
    await settle();
    await waitFor(`document.querySelector('[data-app-header] select')?.selectedOptions[0]?.textContent.includes('T1 linked title')`);
    await closeBookData();
    await open(alternate, 'Load / Connect existing v2 library');
    await select(document.id);
    const reloaded = (await state(alternate)).snapshot.documents.find(item => item.id === document.id);
    assert.equal(reloaded.uid, document.uid);
    assert.deepEqual(reloaded.metadata.bookMainTitleV1, { mode: 'workspace-name', id: 'Judul utama' });
    await waitFor(`document.querySelector('${title} [lang="en"]')?.textContent === 'T1 linked title'`);
    assert.equal(await evaluate(`document.querySelector('${title} [lang="id"]')?.textContent`), 'Judul utama');
  });

  await check('T1 disposable v2 Heading transaction, Refresh and Classic/Full Reader projection', async () => {
    await openSamplesIn('[data-book-qa-sidebar]');
    await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-sample-actions] button')].find(item => item.textContent.trim() === 'Mixed')?.click(); true`);
    await waitFor(`document.querySelector('[data-app-header] select')?.selectedOptions[0]?.textContent.trim() === 'Book QA · Mixed sample'`, 30000);
    await waitFor(`![...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-sample-actions] button')].find(item => item.textContent.trim() === 'Mixed')?.disabled`, 30000);
    const before = (await state(alternate)).snapshot;
    const document = before.documents.find(item => item.title === 'Book QA · Mixed sample');
    const [paragraph, scene] = before.blocks.filter(item => item.documentId === document.id);
    assert.deepEqual(document.metadata.bookMainTitleV1, { mode: 'workspace-name' });
    assert.equal(paragraph.metadata.bookHeadingV1.id, 'Latihan harian');
    assert.equal(scene.metadata.bookHeadingV1.id, 'Latihan percakapan');
    const execute = payload => probe(`module.executeBookTransaction(${quoted(alternate)}, ${quoted(document.id)}, ${quoted({ type: 'block.update', payload })})`);
    const invalid = await execute({ id: paragraph.id, heading: { en: '', id: 'Forbidden' } });
    assert.equal(invalid.error.code, 'BOOK_CARD_HEADING_INVALID');
    assert.deepEqual((await state(alternate)).snapshot, before);
    const metadataInjection = await execute({ id: paragraph.id, metadata: { paragraphRoleV1: 'title' } });
    assert.equal(metadataInjection.ok, false);
    assert.deepEqual((await state(alternate)).snapshot, before);
    const mutation = { id: paragraph.id, heading: { en: 'Updated heading', id: 'Judul baru' } };
    const forbidden = await evaluate(`window.__bookQaProps('[data-book-qa-indicator]', 'bookQaConnection').bookQaConnection.session.dispatch({ type: 'audioPreferences.reset', payload: {} })`);
    assert.equal(forbidden.error.code, 'CAPABILITY_UNAVAILABLE');
    const receipt = await execute(mutation);
    assert.equal(receipt.ok && receipt.authoritative, true);
    const updated = (await state(alternate)).snapshot;
    for (const store of ['segments', 'contentUnits', 'audioVariants']) assert.deepEqual(updated[store], before[store]);
    assert.equal(updated.blocks.find(item => item.id === paragraph.id).uid, paragraph.uid);
    assert.equal(await refresh(), true);
    const english = `[data-book-card-heading="${paragraph.id}"]`;
    const indonesian = `[data-book-card-heading-id="${paragraph.id}"]`;
    const showParagraph = async () => {
      await click('[data-book-heading-audio] summary');
      await click('[aria-label="Show Paragraph Heading"]');
    };
    await showParagraph();
    await waitFor(`document.querySelector(${quoted(english)})?.textContent.trim() === 'Updated heading'`);
    assert.equal(await evaluate(`document.querySelector(${quoted(indonesian)})?.textContent`), 'Judul baru');
    await open(alternate, 'Load / Connect existing v2 library');
    await select(document.id);
    await showParagraph();
    await waitFor(`document.querySelector(${quoted(indonesian)})?.textContent === 'Judul baru'`);
    await click('[data-text-main-reader-option="shared"]');
    await click('[data-shared-reader-mode-option="full"]');
    await waitFor(present('[data-shared-book-page]'));
    assert.equal(await evaluate(`document.querySelectorAll('[data-book-main-title]').length`), 1);
    assert.equal(await evaluate(`document.querySelector('[data-shared-book-page] ' + ${quoted(english)})?.textContent.trim()`), 'Updated heading');
    assert.equal(await evaluate(`document.querySelector('[data-shared-book-page] ' + ${quoted(indonesian)})?.textContent`), 'Judul baru');
    assert.equal(await evaluate(`document.querySelector('[data-shared-book-page] [data-book-card-heading-id="${scene.id}"]')?.textContent`), 'Latihan percakapan');
    await click('[aria-label="Show Paragraph Heading"]');
    assert.equal(await evaluate(`document.querySelector('[data-shared-book-page] [data-shared-book-card="${paragraph.id}"] h3')?.textContent ?? null`), null);
  });

  await check('T1 stale title writer and committed-but-unaccepted receipt never replay', async () => {
    const workspaceId = (await state(alternate)).snapshot.documents.find(item => item.title === 'T1 linked title').id;
    const result = await probe(`module.runBookTitleReceiptReview(${quoted(alternate)}, ${quoted(workspaceId)})`);
    assert.equal(result.winner, true);
    assert.equal(result.stale, 'STALE_RESULT');
    assert.equal(result.rejected.code, 'INVALID_RESPONSE');
    assert.equal(result.rejected.committed, true);
    assert.equal(result.rejected.reloadRequired, true);
    assert.equal(result.blocked.code, 'REFRESH_REQUIRED');
    assert.deepEqual(result.beforeRefresh, { mode: 'custom', en: 'T1 conflict winner', id: 'Judul utama' });
    assert.deepEqual(result.afterRefresh, { mode: 'custom', en: 'T1 committed without accepted receipt', id: 'Judul utama' });
    assert.deepEqual(result.persisted, result.afterRefresh);
    assert.equal(result.calls, 1);
  });

  await open(qaDbName, 'Load / Connect existing v2 library');
  assert.deepEqual(await state(qaDbName), original, 'Second library commands changed first library');
  await check('Real Reader and Global Player transport retain audible ownership across navigation', async () => {
    await click('[data-text-main-reader-option="shared"]');
    await waitFor(present('[data-shared-card-embedded]'));
    await click(`${selector.player} button[aria-label="Start playback"]`);
    await waitFor('window.__bookQaSpeech.some(event => event[0] === "speak")');
    const before = (await current()).view.selection.workspaceId;
    const next = original.snapshot.documents.find(document => document.id !== before);
    const events = await evaluate('window.__bookQaSpeech.length');
    await select(next.id);
    assert.equal((await current()).view.selection.workspaceId, next.id);
    assert.equal(await evaluate('window.__bookQaSpeech.length'), events);
    await click(`${selector.player} button[aria-label="Pause playback"]`);
    await click(`${selector.player} button[aria-label="Resume playback"]`);
    await click(`${selector.player} button[aria-label="Stop playback"]`);
    assert.ok(await evaluate('["pause", "resume", "cancel"].every(type => window.__bookQaSpeech.some(event => event[0] === type))'));
  });

  await check('External move, invalid Refresh, mutation lock and deleted selection recovery', async () => {
    const selected = (await current()).view.selection.workspaceId;
    const collectionId = original.snapshot.collections.find(item => item.id !== (original.snapshot.documents.find(d => d.id === selected)?.collectionId))?.id;
    assert.ok(collectionId);
    assert.ok((await probe(`module.executeExternal(${quoted(qaDbName)}, ${quoted({ workspaceId: selected })}, ${quoted({ type:'document.update', payload:{ id: selected, collectionId } })})`)).ok);
    assert.equal(await refresh(), true);
    assert.deepEqual((await current()).view.selection, { workspaceId: selected, collectionId });
    const prior = await current();
    await probe(`module.setMetaValue(${quoted(qaDbName)}, 'schemaVersion', 99)`);
    assert.notEqual(await refresh(), true);
    await waitFor(present('[data-book-qa-refresh-error]'));
    assert.deepEqual((await current()).view.selection, prior.view.selection);
    const blocked = await evaluate('window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection").bookQaConnection.session.dispatch({type:"collection.create",payload:{title:"must not persist"}})');
    assert.equal(blocked.error.code, 'REFRESH_REQUIRED');
    await probe(`module.setMetaValue(${quoted(qaDbName)}, 'schemaVersion', 2)`);
    assert.equal(await refresh(), true);
    assert.ok((await probe(`module.executeExternal(${quoted(qaDbName)}, ${quoted({ workspaceId: selected })}, ${quoted({ type:'document.delete', payload:{ id: selected } })})`)).ok);
    assert.equal(await refresh(), true);
    assert.deepEqual((await current()).view.selection, { collectionId });
  });

  await check('Mobile opens Reader-first and exposes only Book QA capabilities', async () => {
    await open(qaDbName, 'Load / Connect existing v2 library');
    const before = await state(qaDbName);
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await waitFor(present('[data-book-qa-quick-audio-trigger="mobile"]'));
    await click('[data-mobile-controls-toggle]');
    await waitFor(present('[data-mobile-tools-surface]:not([hidden]) [data-book-qa-mobile-drawer]'));
    const backend = await evaluate(`(async () => {
      const { structuredTextAudioSidebarControls: audio } = window.__bookQaProps('[data-mobile-tools-surface] > div', 'structuredTextAudioSidebarControls');
      return { health: await audio.onEdgeHealthCheck(), reset: audio.onResetGlobalEdge() };
    })()`);
    assert.deepEqual(backend, { health: null, reset: null });
    assert.equal(await evaluate(`document.querySelectorAll('[data-text-edge-health-action], [data-text-audio-import-zip], input[type="file"]').length`), 0);
    await openSamplesIn('[data-book-qa-mobile-drawer]');
    assert.ok(await evaluate(`!document.querySelector('[data-book-qa-mobile-drawer] [data-book-qa-sample-actions]').textContent.includes('Legacy')`));
    assert.deepEqual(await state(qaDbName), before);
  });

  await check('Mobile creates a native v2 sample through the same catalogue contract', async () => {
    const before = await state(qaDbName);
    const sample = button => button.textContent.trim() === 'Paragraph' && !button.disabled;
    const action = `[...document.querySelectorAll('[data-book-qa-mobile-drawer] [data-book-qa-sample-actions] button')].find(${sample})`;
    await waitFor(`Boolean(${action})`);
    await evaluate(`${action}.click(); true`);
    await waitFor(`Boolean(${action}) && ${JSON.stringify(before.snapshot.documents.length)} < window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection").bookQaConnection.session.getSnapshot().documents.length`, 30000);
    const after = await state(qaDbName);
    const created = after.snapshot.documents.find(document => before.snapshot.documents.every(old => old.id !== document.id));
    assert.equal(created?.documentType, 'paragraph');
    assert.ok(after.snapshot.segments.some(segment => segment.documentId === created.id && segment.text === 'I practise English every day.'));
    assert.equal(after.snapshot.audioVariants.length, before.snapshot.audioVariants.length);
  });
  return passed;
}
