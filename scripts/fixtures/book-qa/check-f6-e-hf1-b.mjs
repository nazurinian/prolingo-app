import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkOwnerDownloadCorrections({ evaluate, wait, call }) {
  const seeded = await evaluate(`(async () => {
    const b = fixtureBook(), docRecord = b.session.getSnapshot().documents.find(row => row.title.startsWith('Stress'));
    b.session.navigate({ workspaceId: docRecord.id });
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');
    const doc = resolveTextLibraryDocumentTree(b.session.getSnapshot(), docRecord.id);
    const card = doc.blocks.at(-1), [first, second, third] = card.segments.filter(s => s.text && s.meaning);
    const scope = { workspaceId: doc.id, workspaceUid: doc.uid };
    const render = (segment, channel, pitch = 0) => getBookBodyGenerationRequests(doc, card, channel, { segment,
      options: { generationRender: { engine: 'edge', voiceId: channel === 'text' ? 'en-GB-SoniaNeural' : 'id-ID-GadisNeural', pitch, rate: 0 } } })[0];
    const recorded = (segment, channel, pitch) => ({ source: 'recorded', profile: getBookRecordedProfileFromDescriptor(render(segment, channel, pitch).descriptor) });
    const live = { source: 'live', live: { identity: fixtureInventory[0] } };
    const split = assignment => ({ split: assignment });
    const unit = card.units.find(row => row.id === second.unitId);
    const owner = segment => ({ cardId: card.id, cardUid: card.uid, segmentId: segment.id, segmentUid: segment.uid });
    const save = async (recipe, prior) => {
      const draft = b.presetDrafts.open(doc.uid, prior?.packageId);
      return b.presetDrafts.publish(b.presetDrafts.replace(draft, { ...draft.recipe, ...recipe }), prior ? 'update' : 'first-save');
    };
    await b.audio.submit([{ ...render(first, 'text'), blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) }]);
    const ready = await save({ name: 'Ready in saved scope', narrator: { text: split(recorded(first, 'text')) }, downloadScope: {
      text: { representations: ['split'], selected: [{ representation: 'split', ownerUid: first.uid }] }
    } });
    const liveOnly = await save({ name: 'Browser voices', narrator: { text: split(live) } });
    const empty = await save({ name: 'Unconfigured' });
    const recordedOnly = await save({ name: 'Different render', narrator: { text: split(recorded(third, 'text', 8)) }, downloadScope: {
      text: { representations: ['split'], selected: [{ representation: 'split', ownerUid: third.uid }] }
    } });
    const mixed = await save({ name: 'Narrator cast', narrator: { text: split(recorded(first, 'text')), meaning: split(recorded(first, 'meaning')) },
      exceptions: [{ ...owner(second), unitId: unit.id, unitUid: unit.uid, channel: 'text', representation: 'split', assignment: live }] });
    const stamp = () => ({ expectedRevision: b.session.getState().revision, expectedCoverageRevision: b.audio.getCoverageRevision(), isCurrent: () => true });
    const packageContext = { workspaceUid: doc.uid, packageId: mixed.packageId, revision: mixed.revision };
    const route = b.presetAudio.describeNavigation({ action: 'download', scope: { ...scope, selected: [owner(first), owner(second)] },
      channels: ['text','meaning'], representations: ['split'], packageContext });
    const currentInventory = () => b.presetAudio.verifyInventory({ scope, ...stamp() });
    const inventory = await currentInventory();
    const damaged = { ...inventory, slots: inventory.slots.map(slot => slot.ownerUid === first.uid && slot.channel === 'text'
      ? { ...slot, stored: slot.stored.map(recording => ({ ...recording, status: 'metadata-only' })) } : slot) };
    const repair = b.presetDownloads.projectPresets({ scope, inventory: damaged }).get(ready.packageId).rows[0].status;
    const projection = b.presetDownloads.projectPresets({ scope, inventory, route });
    const pinned = projection.get(mixed.packageId).rows.filter(row => row.status === 'missing');
    const blocked = await Promise.resolve().then(() => b.presetDownloads.previewPresets({ scope, channels: ['text'], representations: ['split'], route,
      presets: [{ ...packageContext, targets: [{ ownerUid: third.uid, channel: 'text', representation: 'split' }] }], ...stamp() }))
      .then(() => '', error => error.code);
    const multi = await b.presetDownloads.previewPresets({ scope, channels: ['text','meaning'], representations: ['split'], ...stamp(), presets: [
      { ...packageContext, targets: pinned.slice(0, 1) }, { packageId: recordedOnly.packageId, revision: recordedOnly.revision,
        targets: [{ ownerUid: third.uid, channel: 'text', representation: 'split' }] }
    ] });
    window.hf1b = { b, doc, card, first, second, third, mixed, ready, liveOnly, empty, scope, render, recorded, split, save, stamp };
    window.hf1bInventory = 0;
    const verify = b.presetAudio.verifyInventory;
    b.presetAudio.verifyInventory = request => {
      hf1bInventory++;
      if (window.hf1bFailRefresh) return Promise.reject(new Error('Fixture refresh failure'));
      return verify(request);
    };
    window.hf1bEvents = [];
    const confirm = b.presetDownloads.confirm;
    b.presetDownloads.confirm = (plan, settings) => confirm(plan, { ...settings, onWorkProgress(event) {
      hf1bEvents.push({ ...event, inventoryCalls: hf1bInventory });
      settings.onWorkProgress(event);
    } });
    return { ready: ready.packageId, liveOnly: liveOnly.packageId, empty: empty.packageId, mixed: mixed.packageId,
      first: first.uid, second: second.uid, blocked, repair, pinned: pinned.map(({ channel }) => channel),
      work: multi.jobs.flatMap(job => job.rows).filter(row => row.action === 'synthesize').map(row => [row.ownerUid, row.channel, row.request.descriptor.pitch]) };
  })()`);
  assert.equal(seeded.blocked, 'INVALID_AUDIO_SCOPE');
  assert.equal(seeded.repair, 'repair');
  assert.deepEqual(seeded.pinned, ['meaning', 'meaning']);
  assert.deepEqual(seeded.work.map(row => row.slice(1)), [['meaning', 0], ['text', 8]]);

  const click = async selector => {
    const element = `document.querySelector(${JSON.stringify(selector)})`;
    await wait(`${element} && !${element}.matches(':disabled')`, selector);
    await evaluate(`${element}.click(); true`);
  };
  const named = async (scope, label) => {
    const element = `[...document.querySelectorAll(${JSON.stringify(scope + ' button')})].find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
    await wait(`${element} && !${element}.matches(':disabled')`, label);
    await evaluate(`${element}.click(); true`);
  };
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf1-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async name => {
    if (process.argv.includes('--no-screenshots')) return;
    const png = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name, gallery), Buffer.from(png.data, 'base64'));
  };
  await wait("fixtureProps('[data-text-structured-player]', 'documentTree')?.id === hf1b.doc.id", 'stress Book displayed');
  await click('[data-book-qa-open-studio="workspace"]');
  await click('[data-b7-area-tab="download"]');
  await named('[data-b7-download-landing]', 'Download Audio');
  await click('[data-b7-method-tab="preset"]');
  await evaluate("document.documentElement.classList.remove('dark'); true");
  const preset = id => `[data-c4-preset-checkbox="${id}"]`;
  const row = id => `document.querySelector(${JSON.stringify(preset(id))})?.closest('label')?.textContent`;
  await wait(`${row(seeded.ready)}?.includes('Ready in scope')`, 'ready before review');
  for (const [id, label] of [[seeded.liveOnly, 'Live Only'], [seeded.empty, 'Not configured'], [seeded.ready, 'Ready in scope']]) {
    assert.ok((await evaluate(row(id))).includes(label));
    assert.ok(await evaluate(`document.querySelector('${preset(id)}').disabled`));
  }
  await click(preset(seeded.mixed));
  await click('[data-hf4-preset-apply-selection]');
  await click('[data-b7-preset-scope="selected"]');
  await snap('download-presets-light.png');
  const tree = '[data-b7-target-tree]';
  await wait(`Boolean(document.querySelector('${tree}'))`, 'selected tree');
  await evaluate(`(() => { for (const button of document.querySelectorAll('${tree} button[aria-expanded=false]')) button.click(); return true; })()`);
  await wait(`Boolean(document.querySelector('${tree} button[aria-expanded=false]'))`, 'cards expanded from role');
  await evaluate(`(() => { for (const button of document.querySelectorAll('${tree} button[aria-expanded=false]')) button.click(); return true; })()`);
  await wait(`Boolean(document.querySelector('${tree} button[aria-expanded=false]'))`, 'sections available');
  await evaluate(`(() => { for (const button of document.querySelectorAll('${tree} button[aria-expanded=false]')) button.click(); return true; })()`);
  const selectedLeaf = `[data-b7-tree-leaf*="${seeded.second}"]`;
  await wait(`document.querySelector('${selectedLeaf}')?.textContent.includes('ID only')`, 'live EN and missing ID in one leaf');
  const idChannel = "[...document.querySelectorAll('[data-b7-preset-download] label')].find(label => label.textContent.trim() === 'Indonesian (ID)').querySelector('input')";
  await evaluate(`${idChannel}.click(); true`);
  await wait(`document.querySelector('${selectedLeaf}')?.textContent.endsWith('Live') && document.querySelector('${selectedLeaf} input').disabled`, 'live leaf in EN is locked');
  await evaluate(`${idChannel}.click(); true`);
  await click(`${selectedLeaf} input`);
  await click('[data-b7-preset-preview-btn]');
  await wait(`document.querySelector('[data-b7-preview-card]')?.textContent.includes('1 new audio clip')`, 'one selected sentence review');
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await wait('innerWidth === 390', '390 px download view');
  await evaluate(`document.querySelector('${selectedLeaf}').scrollIntoView({ block: 'center', behavior: 'instant' }); true`);
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'));
  await snap('download-selected-mobile390.png');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await click('[data-b7-preset-scope="all"]');
  await click('[data-b7-preset-preview-btn]');
  await click('[data-b7-confirm-download-btn]');
  await evaluate('window.fixtureFailureAt = 37; true');
  await wait('hf1bEvents.some(e => e.processed >= 6 && e.committed === 0)', 'large batch advances before durable commit');
  await evaluate("document.querySelector('[data-b7-download-progress]').scrollIntoView({block:'center', behavior:'instant'}); true");
  await snap('download-progress-light.png');
  await wait(`document.querySelector('[data-b7-download-outcome=failed]')?.textContent.includes('32 saved')`, 'targeted provider failure after first receipt', 40000);
  const larger = await evaluate(`({ events: hf1bEvents.length, first: hf1bEvents.find(e => e.processed > 0), last: hf1bEvents.at(-1), calls: fixtureSynthesisCalls,
    inventoryCounts: [...new Set(hf1bEvents.map(event => event.inventoryCalls))],
    targeted: document.querySelector('[data-b7-download-outcome=failed]').textContent })`);
  assert.ok(larger.last.total >= 70);
  assert.equal(larger.last.committed, 32);
  assert.equal(larger.last.remaining, larger.last.total - 32);
  assert.equal(larger.inventoryCounts.length, 1);
  assert.ok(larger.events < larger.last.processed);
  assert.match(larger.targeted, /Sentence.* (EN|ID).*provider/su);
  await evaluate("document.querySelector('[data-b7-download-outcome=failed]').scrollIntoView({block:'center'}); true");
  await snap('download-failure-light.png');

  await evaluate('fixtureFailureAt = null; fixtureSynthesisDelay = 65; hf1bEvents.length = 0; true');
  await click('[data-b7-retry-btn]');
  await click('[data-b7-confirm-download-btn]');
  await wait('hf1bEvents.some(e => e.committed === 32)', 'retry accepts only missing second batch');
  await click('[data-b7-cancel-download-btn]');
  await wait(`document.querySelector('[data-b7-download-outcome=cancelled]')?.textContent.includes('32 saved')`, 'cancel after receipt is neutral');
  assert.equal(await evaluate('hf1bEvents.at(-1).total'), larger.last.remaining);

  await evaluate('fixtureSynthesisDelay = 25; hf1bFailRefresh = true; hf1bEvents.length = 0; true');
  await click('[data-b7-retry-btn]');
  await click('[data-b7-confirm-download-btn]');
  await wait(`document.querySelector('[data-b7-download-outcome=failed]')?.textContent.includes('Verified inventory could not refresh')`, 'refresh failure is distinct');
  const refresh = await evaluate(`({ text: document.querySelector('[data-b7-download-outcome=failed]').textContent, terminal: hf1bEvents.at(-1) })`);
  assert.ok(refresh.terminal.committed > 0 && refresh.terminal.remaining === 0);
  assert.match(refresh.text, new RegExp(refresh.terminal.committed + ' saved'));
  await evaluate('hf1bFailRefresh = false; true');
  await click('[data-b7-retry-btn]');
  await wait(`${row(seeded.mixed)}?.includes('Ready')`, 'verified completion locks Mixed before review');
  await evaluate(`(async () => { const a = hf1b; a.ready = await a.save({ name: 'Renamed ready preset' }, a.ready); return true; })()`);
  await wait(`${row(seeded.ready)}?.includes('Renamed ready preset') && ${row(seeded.ready)}?.includes('Ready in scope')`, 'rename leaves ready locked');
  await evaluate(`(async () => { const a = hf1b; a.ready = await a.save({ narrator: { text: a.split(a.recorded(a.first, 'text', 12)) } }, a.ready); return true; })()`);
  await wait(`!document.querySelector('${preset(seeded.ready)}')?.disabled`, 'exact pitch change unlocks');
  await evaluate(`(async () => { const a = hf1b; a.liveOnly = await a.save({ narrator: { text: a.split(a.recorded(a.third, 'text', 16)) } }, a.liveOnly); return true; })()`);
  await wait(`!document.querySelector('${preset(seeded.liveOnly)}')?.disabled && ${row(seeded.liveOnly)}.includes('Recorded')`, 'Live-to-Recorded edit unlocks missing audio');
  console.log('PASS E02–E06 targeted provider, immutable per-preset selection, readiness, cancel/retry, refresh failure, large batch ' + JSON.stringify(larger));
}
