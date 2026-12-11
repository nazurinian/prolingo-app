import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

export async function checkCopyAndValidation({ evaluate, wait, call }) {
  const gallery = new URL('../../../docs/milestones/book/F6/f6-e-hf3-evidence/', import.meta.url);
  await mkdir(gallery, { recursive: true });
  const snap = async file => {
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(file, gallery), Buffer.from(data, 'base64'));
  };
  const q = selector => `document.querySelector(${JSON.stringify(selector)})`;
  const click = async selector => {
    await wait(`${q(selector)} && !${q(selector)}.disabled`, selector);
    await evaluate(`${q(selector)}.click(); true`);
  };
  const button = async (scope, label) => {
    const query = `[...${q(scope)}.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
    await wait(`${q(scope)} && ${query} && !${query}.disabled`, label);
    await evaluate(`${query}.click(); true`);
  };
  const editor = '[aria-label="Shared Contextual Preset Editor"]';
  const name = '[data-b7-preset-name-input]';
  const save = '[data-b7-preset-save-btn]';
  const copy = '[data-hf3-copy-live-preset]';
  const draft = 'hf3copy.b.presetDrafts.get(hf3copy.doc.uid)';
  const discard = () => button(editor, 'Discard');

  await evaluate(`(() => {
    const b = fixtureBook(), doc = fixtureProps('[data-text-structured-player]', 'documentTree');
    const original = [...fixtureInventory];
    const custom = { voiceURI: 'fixture:james', name: 'Microsoft James Online (Natural) - English (United States)', lang: 'en-US' };
    const set = (arrangement, target, value) => b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-entry', system: 'browser', arrangement, target, expected: null, value });
    window.hf3copy = { b, doc, original, custom, set };
    return true;
  })()`);
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await click('[data-b7-expand-system="preset"]');
  await click('[data-b7-create-preset-btn]');
  const revision = await evaluate('hf3copy.b.session.getState().revision');
  await click(save);
  await wait(`${q('#book-preset-required-name')}?.textContent === 'Please enter a preset name.' && document.activeElement === ${q(name)}`, 'blank name inline validation and focus');
  await evaluate(`setControlValue(${q(name)}, '   '); true`);
  await click(save);
  assert.equal(await evaluate(`${q(name)}.getAttribute('aria-invalid') === 'true' && hf3copy.b.session.getState().revision === ${revision}`), true);
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await wait('innerWidth === 390 && document.documentElement.classList.contains("light")', 'mobile light');
  await snap('preset-name-required-mobile390.png');
  await evaluate(`setControlValue(${q(name)}, 'Corrected'); true`);
  await wait(`!${q('#book-preset-required-name')}`, 'corrected name clears inline error');
  await discard();

  await click('[data-b7-area-tab="tts"]');
  await evaluate('fixtureSetInventory([]); true');
  await click(copy);
  await wait("document.body.textContent.includes('No Browser voice can be copied yet')", 'no implicit voice gives recovery guidance');
  assert.equal(await evaluate(draft), null);
  await evaluate('fixtureSetInventory([hf3copy.original[0]]); true');
  await click(copy);
  await wait(`Boolean(${q(editor)})`, 'Browser Default copying opens shared editor');
  assert.deepEqual(await evaluate(`(() => { const r = ${draft}.recipe; return [r.arrangement, r.narrator.text.split.live.identity.voiceURI,
    r.narrator.meaning ?? null, r.mainTitle.text.heading.live.identity.voiceURI, ${q(editor)}.textContent.includes('unavailable on this device')]; })()`),
    ['single', 'fixture:sonia', null, 'fixture:sonia', true]);
  await click(save);
  await wait(`!${q(editor)}`, 'partial copy saved inactive');
  await click(copy);
  assert.match(await evaluate(`${draft}.recipe.name`), /\(1\)$/u);
  await discard();

  await evaluate(`(async () => {
    const { b, doc, set, custom } = hf3copy;
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'set-browser-speed', expected: null, value: { text: 1.1, meaning: 0.9, linked: false } });
    await set('single', { scope: 'all', channel: 'text' }, { voice: custom, pitch: 0.85 });
    return true;
  })()`);
  await click(copy);
  const custom = await evaluate(`${draft}.recipe.narrator.text.split.live`);
  assert.equal(custom.identity.voiceURI, 'fixture:james', 'unavailable authored voice retained');
  assert.equal(custom.rate, 1.1);
  assert.equal(custom.pitch, 0.85);
  await discard();
  await evaluate('fixtureSetInventory([hf3copy.custom, ...hf3copy.original]); true');
  await click(copy);
  assert.deepEqual(await evaluate(`${draft}.recipe.narrator.text.split.live`), custom);
  assert.equal(await evaluate(`${q(editor)}.textContent.includes('unavailable on this device')`), false);
  await discard();
  await evaluate('fixtureSetInventory([hf3copy.original[0]]); true');

  await evaluate(`(async () => {
    const { b, doc, set, custom, original } = hf3copy;
    const { getTextStructuredSegmentSpeakerId } = await import('/src/domain/text/textStructuredSpeakerIdentityDomain.js');
    const block = doc.blocks.find(row => row.blockType === 'conversation');
    const segment = block.segments.find(row => getTextStructuredSegmentSpeakerId(row));
    const unit = block.units.find(row => row.id === segment.unitId);
    const speakerId = getTextStructuredSegmentSpeakerId(segment);
    const channel = 'text';
    const sonia = { voice: original[0], rate: 1.2, pitch: 0.95 };
    await b.ordinaryPlayback.dispatch(doc.uid, { type: 'select-arrangement', system: 'browser', arrangement: 'combination', expected: 'single' });
    await set('combination', { scope: 'heading', channel, representation: 'heading' }, sonia);
    await set('combination', { scope: 'narrator', channel, representation: 'split' }, sonia);
    await set('combination', { scope: 'narrator', channel, representation: 'full' }, { voice: custom });
    await set('combination', { scope: 'speaker', channel, representation: 'split', speakerId }, sonia);
    await set('combination', { scope: 'sentence', channel, representation: 'split', cardId: block.id, cardUid: block.uid,
      unitId: unit.id, unitUid: unit.uid, segmentId: segment.id, segmentUid: segment.uid }, { voice: custom, rate: 1.33 });
    window.hf3copy.owner = segment.uid;
    return true;
  })()`);
  await click(copy);
  assert.deepEqual(await evaluate(`(() => {
    const r = ${draft}.recipe, live = slot => slot.live.identity.voiceURI;
    return [r.arrangement, live(r.mainTitle.text.heading), live(r.heading.text.heading), live(r.narrator.text.split),
      live(r.narrator.text.full), live(r.speakers[0].channels.text.split), r.exceptions[0].segmentUid === hf3copy.owner,
      r.exceptions[0].assignment.live.rate, Boolean(r.narrator.meaning)];
  })()`), ['combination', 'fixture:sonia', 'fixture:sonia', 'fixture:sonia', 'fixture:james', 'fixture:sonia', true, 1.33, false]);
  await click(save);
  await wait(`!${q(editor)}`, 'Combination saved inactive');
  assert.deepEqual(await evaluate(`[hf3copy.b.presetAudio.read(hf3copy.doc.uid).system, hf3copy.b.packages.list(hf3copy.doc.uid).length,
    hf3copy.b.ordinaryPlayback.get(hf3copy.doc.uid).value.ordinary.browser.selected, fixtureSynthesisCalls]`), ['browser', 2, 'combination', 0]);
  await click('[data-b7-area-tab="player"]');
  if (!(await evaluate(`${q('[data-b7-expand-system=preset]')}.getAttribute('aria-expanded') === 'true'`))) await click('[data-b7-expand-system=preset]');
  const saved = await evaluate('hf3copy.b.packages.list(hf3copy.doc.uid)[0].packageId');
  await button(`[data-hf2-preset-card="${saved}"]`, 'Edit');
  assert.equal(await evaluate(`${q(save)}.disabled && Number(getComputedStyle(${q(save)}).opacity) < 0.6`), true);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await wait('document.documentElement.classList.contains("dark")', 'dark editor');
  await snap('preset-clean-update-desktop-dark.png');
  console.log('PASS HF3-01/02 blank and whitespace focus, clean disabled presentation, partial Browser Default, custom Single, Combination and exact exception copy');
}
