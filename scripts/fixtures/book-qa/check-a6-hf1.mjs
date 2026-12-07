import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function checkAudioEditors({ evaluate, wait, call }) {
  const q = JSON.stringify;
  const picker = '[data-book-qa-profile-picker]';
  const studio = '[data-book-qa-audio-studio]';
  const scroll = '[data-book-qa-studio-scroll]';
  const exists = selector => wait(`Boolean(document.querySelector(${q(selector)}))`, selector);
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const button = (scope, label) => `[...document.querySelectorAll(${q(scope + ' button')})].find(b => b.textContent.trim() === ${q(label)} && !b.disabled)`;
  const press = async (key, code) => {
    for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code });
  };
  const directory = await mkdtemp(join(tmpdir(), 'prolingo-a6-hf1-'));
  const screenshot = async name => {
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    const path = join(directory, name + '.png');
    await writeFile(path, Buffer.from(data, 'base64'));
    console.log('Screenshot', path);
  };
  await click('[data-book-qa-open-studio="workspace"]');
  await click('[data-book-qa-global-advanced-toggle]');

  const openPicker = async (expression, mode, title) => {
    await wait(`Boolean(${expression})`, title + ' trigger');
    await evaluate(`(() => {
      const opener = ${expression};
      opener.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      window.hfOpener = opener;
      window.hfScroll = document.querySelector(${q(scroll)}).scrollTop;
      opener.click();
      return true;
    })()`);
    await wait(`document.querySelector(${q(picker)})?.closest('dialog').matches(':modal')`, title + ' modal');
    const visible = await evaluate(`(() => {
      const content = document.querySelector(${q(picker)});
      const dialog = content.closest('dialog');
      const r = dialog.getBoundingClientRect();
      return { visible: r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
        focus: dialog.contains(document.activeElement), mode: content.dataset.bookQaProfilePickerMode, caption: content.querySelector('h4').textContent };
    })()`);
    assert(visible.visible && visible.focus, JSON.stringify(visible));
    assert.equal(visible.mode, mode);
    assert(visible.caption.includes(title), JSON.stringify(visible));
  };
  const ready = async selector => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const status = await wait(`document.querySelector(${q(selector)}) ? 'ready' : document.querySelector('[data-book-qa-picker-error]')?.dataset.bookQaPickerError`, 'catalog outcome', 5000);
      if (status === 'ready') return;
      assert.equal(status, 'AUDIO_BUSY');
      await new Promise(resolve => setTimeout(resolve, 200));
      await click('[data-book-qa-picker-recheck]');
    }
    assert.fail('Scoped catalog remained busy');
  };
  const closePicker = async method => {
    if (method === 'escape') await press('Escape', 27);
    else if (method === 'backdrop') {
      for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: 2, y: 2, button: 'left', clickCount: 1 });
    } else await click('[aria-label="Close Exact Recorded Profile Picker"]');
    await wait(`!document.querySelector(${q(picker)})`, 'picker closed');
    assert(await evaluate(`document.querySelector(${q(studio)}).open && document.activeElement === hfOpener
      && document.querySelector(${q(scroll)}).scrollTop === hfScroll`), 'Studio, scroll and invoking focus preserved');
  };

  const global = '[data-book-qa-global-channel="text"]';
  const pin = expression => button(expression, 'Choose Recorded Profile');
  const priority = expression => button(expression, 'Add to Playback Priority');
  await openPicker(pin(global), 'pin', 'Global');
  await ready('[data-book-qa-picker-empty]');
  await press('Tab', 9);
  assert(await evaluate(`document.querySelector(${q(picker)}).contains(document.activeElement)`));
  await closePicker('escape');

  const info = await evaluate(`(async () => {
    const connection = fixtureBook();
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const tree = resolveTextLibraryDocumentTree(connection.session.getSnapshot(), connection.session.getState().view.selection.workspaceId);
    const paragraph = tree.blocks.find(card => card.blockType === 'paragraph');
    const conversation = tree.blocks.find(card => card.blockType === 'conversation');
    const preferences = { edgeTextVoiceId: 'en-GB-SoniaNeural', edgeRate: 0 };
    const entries = [paragraph, conversation].map(card => getBookBodyGenerationRequests(tree, card, 'text', {
      segment: card.segments[0], options: { preferences }
    })[0]);
    await connection.audio.submit(entries.map(entry => ({ ...entry, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) })));
    return { paragraph: paragraph.id, conversation: conversation.id, sentence: paragraph.segments[0].id };
  })()`);
  await openPicker(priority(global), 'priority', 'Global');
  await ready('[data-book-qa-picker-profile]');
  await screenshot('desktop-recorded-profile-picker');
  await closePicker('backdrop');

  await click('[data-book-qa-narrator-edit-toggle]');
  const narrator = '[aria-label="Workspace Narrator channels"]';
  await openPicker(pin(narrator), 'pin', 'Narrator');
  await closePicker('escape');
  await openPicker(priority(narrator), 'priority', 'Narrator');
  await closePicker('button');

  await click('[data-book-qa-speaker-toggle]');
  const speaker = '[data-book-qa-speaker-editor]';
  const speakerLabel = await evaluate(`document.querySelector(${q(speaker)}).getAttribute('aria-label').replace(' channels', '')`);
  await openPicker(pin(speaker), 'pin', speakerLabel);
  await closePicker('escape');
  await openPicker(priority(speaker), 'priority', speakerLabel);
  await closePicker('button');

  const geometry = selector => evaluate(`(() => {
    const root = document.querySelector(${q(selector)});
    const panes = [...root.querySelectorAll(':scope > [data-book-qa-bilingual-swipe-area] > [data-book-qa-bilingual-pane]')];
    const [en, id] = panes.map(p => p.getBoundingClientRect());
    return { wide: root.dataset.bookQaBilingualLayout === 'side-by-side', balanced: Math.abs(en.width - id.width) < 1,
      sideBySide: Math.abs(en.top - id.top) < 2 && id.left > en.right };
  })()`);
  const workspaceAreas = [narrator, speaker, '[aria-label="Global Listening defaults"]', '[aria-label="Global Recording Edge defaults"]'];
  for (const area of workspaceAreas) {
    assert.deepEqual(await geometry(area), { wide: true, balanced: true, sideBySide: true });
  }
  const compact = area => wait(`(() => {
    const root = document.querySelector(${q(area)});
    const t = root?.querySelector(':scope > [data-book-qa-bilingual-swipe-area]');
    return root?.dataset.bookQaBilingualLayout === 'compact' && t.clientWidth > 0
      && [...t.children].every(pane => Math.abs(pane.getBoundingClientRect().width - t.clientWidth) <= 1)
      && t.getBoundingClientRect().right <= innerWidth;
  })()`, 'one full-width panel in ' + area);
  for (const width of [360, 390]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    for (const area of workspaceAreas) await compact(area);
  }
  await call('Emulation.clearDeviceMetricsOverride');
  await wait(`document.querySelector(${q(speaker)}).dataset.bookQaBilingualLayout === 'side-by-side'`, 'desktop editor restored');
  await evaluate("document.documentElement.classList.remove('dark'); document.querySelector('[data-book-qa-speaker-editor]').scrollIntoView({block:'center',behavior:'instant'}); true");
  await screenshot('desktop-bilingual-speaker-light');
  await click('[data-book-qa-inline-standard-cards-toggle]');
  await click(`[data-book-qa-card-row="${info.paragraph}"]`);
  const card = '[aria-label="Card Audio channels"]';
  await openPicker(pin(card), 'pin', '');
  await ready('[data-book-qa-picker-select]');
  await click('[data-book-qa-picker-select]');
  await wait(`!document.querySelector(${q(picker)})`, 'verified pin applied to draft');
  const apply = '[data-book-qa-card-apply]';
  const discard = '[data-book-qa-card-discard]';
  const dirty = () => evaluate(`!document.querySelector(${q(apply)}).disabled`);
  assert(await dirty());
  await openPicker(priority(card), 'priority', '');
  await closePicker('escape');
  assert(await dirty());
  await click(discard);
  await wait(`document.querySelector(${q(apply)}).disabled`, 'discard resets Card draft');
  await openPicker(pin(card), 'pin', '');
  await ready('[data-book-qa-picker-select]');
  await click('[data-book-qa-picker-select]');
  await wait(`!document.querySelector(${q(picker)})`, 'verified pin applied to draft again');
  await click(apply);
  await wait(`document.querySelector(${q(studio)}).innerText.includes('in one atomic transaction.')`, 'apply commits Card draft');
  await click(`[data-book-qa-card-row="${info.conversation}"]`);
  await exists(`[data-book-qa-card-detail="${info.conversation}"]`);
  await click('[data-book-qa-card-scope-tab]:not([data-book-qa-card-scope-tab="card"])');
  await openPicker(pin(card), 'pin', '');
  await closePicker('escape');
  await openPicker(priority(card), 'priority', '');
  await closePicker('button');
  console.log('PASS RF01 Global, Narrator, Speaker, Card and Card-Speaker entry points, catalogs, dismissal and Card draft Apply/Discard');

  await click(`[data-book-qa-card-row="${info.paragraph}"]`);
  await click(`[data-book-qa-sentence-toggle="${info.sentence}"]`);
  const sentence = '[data-book-qa-sentence-editor]';
  await exists(sentence + ' [data-book-qa-bilingual-pane="meaning"]');
  assert.deepEqual(await geometry(card), { wide: true, balanced: true, sideBySide: true });
  assert.deepEqual(await geometry(sentence), { wide: true, balanced: true, sideBySide: true });
  const track = card + ' [data-book-qa-bilingual-swipe-area]';
  const tab = lang => card + ` [data-book-qa-bilingual-tab="${lang}"]`;
  const selected = lang => wait(`document.querySelector(${q(tab(lang))})?.getAttribute('aria-pressed') === 'true'`, lang + ' indicator');
  for (const width of [360, 390]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true });
    await wait(`innerWidth === ${width} && document.querySelector(${q(card)}).dataset.bookQaBilingualLayout === 'compact'`, 'compact Card at ' + width);
    await compact(sentence);
    await evaluate(`document.documentElement.classList.toggle('dark', ${width === 390}); true`);
    await click(tab('meaning'));
    await selected('meaning');
    assert(await evaluate(`(() => {
      const t = document.querySelector(${q(track)});
      return Math.abs(t.scrollLeft - t.clientWidth) <= 1 && getComputedStyle(t).scrollSnapType === 'x mandatory'
        && t.children.length === 2 && t.getBoundingClientRect().right <= innerWidth;
    })()`));
    await click(tab('text'));
    const point = await evaluate(`(() => {
      const el = document.querySelector(${q(track)});
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
      const r = el.getBoundingClientRect();
      return { x: r.right - 25, y: r.top + 14 };
    })()`);
    await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    for (let step = 1; step <= 8; step++) {
      await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x - step * 29, y: point.y }] });
    }
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await selected('meaning');
    await wait(`Math.abs(document.querySelector(${q(track)}).scrollLeft - document.querySelector(${q(track)}).clientWidth) <= 1`, 'native swipe snaps');
    const slider = card + ' [data-book-qa-card-speed-range="meaning"]';
    await evaluate(`document.querySelector(${q(slider)}).focus(); true`);
    await press('ArrowRight', 39);
    await selected('meaning');
    assert(await evaluate(`document.activeElement.matches(${q(slider)}) && getComputedStyle(document.activeElement).touchAction === 'pan-y'`));
    const drag = await evaluate(`(() => {
      const input = document.querySelector(${q(slider)});
      input.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const r = input.getBoundingClientRect();
      const fraction = (input.value - input.min) / (input.max - input.min);
      const x = r.left + 8 + fraction * (r.width - 16);
      return { x, y: r.top + r.height / 2, value: input.value, dx: fraction > 0.65 ? -50 : 50 };
    })()`);
    await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: drag.x, y: drag.y }] });
    for (let step = 1; step <= 5; step++) {
      await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: drag.x + drag.dx * step / 5, y: drag.y }] });
    }
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(`document.querySelector(${q(slider)}).value !== ${q(drag.value)}`, 'native slider drag updates value');
    assert(await evaluate(`Math.abs(document.querySelector(${q(track)}).scrollLeft - document.querySelector(${q(track)}).clientWidth) <= 1`));
    const draftValue = await evaluate(`document.querySelector(${q(slider)}).value`);
    await click(tab('text'));
    await selected('text');
    await click(tab('meaning'));
    await selected('meaning');
    assert.equal(await evaluate(`document.querySelector(${q(slider)}).value`), draftValue);
    await evaluate(`document.querySelector(${q(tab('meaning'))}).scrollIntoView({ block: 'start', behavior: 'instant' }); true`);
    await screenshot('mobile-' + width + '-bilingual-card');
    await openPicker(pin(card + ' [data-book-qa-bilingual-pane="meaning"]'), 'pin', '');
    if (width === 390) await screenshot('mobile-390-recorded-profile-picker-dark');
    await closePicker('escape');
  }
  console.log('PASS RF02 wide and 360/390 layouts, native touch snap, EN/ID navigation, keyboard and touch sliders, and retained values');
}
