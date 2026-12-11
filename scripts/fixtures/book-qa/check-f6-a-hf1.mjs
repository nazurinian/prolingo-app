import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalizeTextReaderAppearanceState, updateTextReaderAppearanceState } from '../../../src/domain/text/textCardPresentationStateDomain.js';
import { summarizeTextStructuredAudioCoverage, shouldDownloadTextStructuredCoverageSlot } from '../../../src/domain/text/textStructuredAudioCoverageDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../../../src/domain/text/textStructuredAudioRuntimeDomain.js';

export async function checkOwnerCorrections({ evaluate, wait, call }) {
  const baseline = process.argv.includes('--reference');
  const output = process.env.F6_HF1_SCREENSHOTS;
  const q = JSON.stringify;
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector, 6500);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const pointer = async selector => evaluate(`(() => {
    const target = document.querySelector(${q(selector)});
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    const rect = target.getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  })()`);
  const nativeClick = async selector => {
    const point = await pointer(selector);
    await call('Input.dispatchMouseEvent', { ...point, type: 'mousePressed', button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { ...point, type: 'mouseReleased', button: 'left', clickCount: 1 });
  };
  const setField = (selector, value) => evaluate(`(() => {
    const node = document.querySelector(${q(selector)});
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value').set.call(node, ${q(value)});
    node.dispatchEvent(new Event('input', { bubbles: true }));
    node.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  const key = async (key, windowsVirtualKeyCode) => {
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode });
  };
  const shot = async (name, expression) => {
    if (!output) return;
    await mkdir(output, { recursive: true });
    const clip = expression && await evaluate(`(() => {
      const node = ${expression};
      const {left, top, right, bottom} = node.getBoundingClientRect();
      const x = Math.max(0, Math.floor(left)), y = Math.max(0, Math.floor(top));
      return { x, y, width: Math.min(innerWidth, Math.ceil(right)) - x, height: Math.min(innerHeight, Math.ceil(bottom)) - y, scale: 1 };
    })()`);
    const image = await call('Page.captureScreenshot', clip ? { clip } : {});
    await writeFile(join(output, `${baseline ? 'reference' : 'corrected'}-${name}.png`), Buffer.from(image.data, 'base64'));
  };
  const cards = '[data-text-player-card]';
  const toolbar = '[data-book-reader-main-toolbar]';
  const mode = value => click(`${toolbar} [data-shared-reader-mode-option="${value}"]`);
  const workspace = title => evaluate(`(() => {
    const { session } = fixtureBook();
    const row = session.getSnapshot().documents.find(doc => doc.title.includes(${q(title)}));
    if (!row || !session.navigate({ workspaceId: row.id })) throw Error('Workspace selection failed');
    return row.id;
  })()`);
  const expandCards = async () => {
    const collapsed = await evaluate(`[...document.querySelectorAll(${q(cards)})]
      .filter(node => node.querySelector('button[aria-label="Expand card"]')).map(node => node.dataset.textPlayerCard)`);
    for (const id of collapsed) await click(`${cards}[data-text-player-card="${id}"] button[aria-label="Expand card"]`);
  };
  await click('[data-text-main-reader-option="shared"]');
  await click(`${toolbar} [data-shared-reading-language-option="en-id"]`);
  for (const [theme, dark] of [['light', false], ['dark', true]]) {
    await evaluate(`document.documentElement.classList.toggle('dark', ${dark});
      new Promise(resolve => setTimeout(() => resolve(true), 250))`);
    const palettes = await evaluate(`[...document.querySelectorAll('[data-book-interaction] label:has(input[type=checkbox])')].map(node => {
      const { borderColor, boxShadow } = getComputedStyle(node);
      return { borderColor, boxShadow };
    })`);
    assert.equal(palettes.length, 3);
    if (!baseline) assert(palettes.every(control => control.boxShadow === 'none' && !/255, 255, 255/.test(control.borderColor)));
    console.log('HF1 Reader interaction palette', theme, JSON.stringify(palettes));
    await shot('reader-' + theme, "document.querySelector('[data-book-interaction]').parentElement");
  }
  if (process.argv.includes('--theme-only')) return;
  if (!baseline) {
    for (const primaryFontSize of ['sm', 'md', 'lg', 'xl']) {
      assert.equal(normalizeTextReaderAppearanceState({ primaryFontSize }).secondaryFontSize, 'sm');
    }
    assert.equal(updateTextReaderAppearanceState({ secondaryFontSize: 'lg' }, { primaryFontSize: 'xl' }).secondaryFontSize, 'lg');
    assert.equal(normalizeTextReaderAppearanceState().readingWidth, 'fit');
    const readingSettings = `${toolbar} [data-shared-reading-settings-toggle]`;
    await click(`${toolbar} [data-shared-reading-language-option="en-only"]`);
    await click(readingSettings);
    assert(await evaluate("[...document.querySelectorAll('[data-shared-bilingual-style-option]')].every(node => node.disabled)"));
    await click(readingSettings);
    await click(`${toolbar} [data-shared-reading-language-option="en-id"]`);
  }
  await mode('card');
  const sentenceLists = [];
  for (const name of ['A Journey to London', 'At the information desk']) {
    await workspace(name);
    await wait(`Boolean(document.querySelector(${q(cards)}))`, 'Workspace Cards');
    await expandCards();
    const ids = await evaluate(`[...document.querySelectorAll(${q(cards)})].filter(node => node.querySelector('[data-sentence-list-toggle]'))
      .filter((node, i, all) => all.findIndex(card => card.dataset.sharedCardRole === node.dataset.sharedCardRole) === i)
      .map(node => ({ id: node.dataset.textPlayerCard, role: node.dataset.sharedCardRole }))`);
    for (const { id, role } of ids) {
      const card = `[data-text-player-card="${id}"]`;
      await click(`${card} [data-sentence-list-toggle]`);
      await wait(`document.querySelector(${q(card + ' [data-sentence-list-toggle]')}).ariaExpanded === 'true'`, 'Sentence List toggle opened');
      const count = () => evaluate(`document.querySelectorAll(${q(card + ' [data-text-segment-audio-availability]')}).length`);
      const openCount = await count();
      await click(`${card} [data-sentence-list-toggle]`);
      await wait(`document.querySelector(${q(card + ' [data-sentence-list-toggle]')}).ariaExpanded === 'false'`, 'Sentence List toggle closed');
      const closedCount = await count();
      sentenceLists.push({ name, role, openCount, closedCount });
      if (!baseline) {
        assert(openCount > 0, JSON.stringify({ name, role, openCount }));
        assert.equal(closedCount, 0);
      }
    }
  }
  assert(sentenceLists.some(row => row.role === 'scene') && sentenceLists.some(row => row.role === 'paragraph'), JSON.stringify(sentenceLists));
  console.log('HF1 Sentence Lists', JSON.stringify(sentenceLists));

  await workspace('Stress');
  await mode('focus');
  await expandCards();
  for (const [kind, option] of [['horizontal', 'horizontal-focus'], ['vertical', 'vertical-focus']]) {
    await click(`[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="${option}"]`);
    const selector = `.prolingo-focus-swiper-${kind}`;
    await wait(`[...document.querySelectorAll(${q(selector)})].some(node => node.swiper?.slides.length >= 4)`, kind + ' Stress carousel');
    await evaluate(`window.hfTrack = () => [...document.querySelectorAll(${q(selector)})].find(node => node.swiper?.slides.length >= 4); true`);
    const samples = [];
    for (let index = 0; index < 4; index++) {
      await evaluate(`hfTrack().swiper.slideTo(${index}, 0); true`);
      await wait(`hfTrack().querySelector('[data-shared-focus-slot="current"]')?.dataset.sharedPartSlideIndex === '${index}'`, 'Focus item at rest');
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))');
      samples.push(await evaluate(`(() => {
        const track = hfTrack(), current = track.querySelector('[data-shared-focus-slot="current"] .prolingo-focus-slide-inner');
        const { transform, transformStyle, willChange, backfaceVisibility } = getComputedStyle(current);
        const wrapped = getComputedStyle(track.swiper.wrapperEl).transform;
        const neighbor = track.querySelector('[data-shared-part-neighbor] .prolingo-focus-slide-inner');
        return { index: track.swiper.activeIndex, transform, transformStyle, willChange, backfaceVisibility, wrapped,
          adjacentDepth: getComputedStyle(neighbor).transform.startsWith('matrix3d') };
      })()`));
      if (index === 1 && output) {
        await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
          hfTrack().scrollIntoView({ block: 'center', behavior: 'instant' }); resolve(true);
        })))`);
        await shot('focus-' + kind, 'hfTrack()');
      }
    }
    console.log('HF1 ' + kind + ' geometry', JSON.stringify(samples));
    if (!baseline) for (const item of samples) {
      assert.equal(item.transform, 'none', JSON.stringify(item));
      assert.equal(item.transformStyle, 'flat');
      assert.equal(item.backfaceVisibility, 'visible');
      assert.equal(item.willChange, 'auto');
      assert(item.adjacentDepth);
    }
  }
  const bookData = '[data-book-data-manager]';
  const bookDataButton = async label => {
    await wait(`document.querySelector(${q(bookData)})?.open`, 'Book Data modal');
    await evaluate(`[...document.querySelectorAll(${q(bookData + ' button')})].find(node => node.textContent.trim() === ${q(label)}).click(); true`);
  };
  await click('[data-book-qa-open-data="sidebar"]');
  if (!baseline) {
    const search = await evaluate(`(() => {
      const input = document.querySelector(${q(bookData + ' input[type=search]')});
      const label = input.previousElementSibling.getBoundingClientRect(), field = input.getBoundingClientRect();
      return { gap: field.left - label.right, centered: Math.abs(label.y + label.height / 2 - field.y - field.height / 2) <= 1 };
    })()`);
    assert(search.gap >= 12 && search.centered, JSON.stringify(search));
  }
  await bookDataButton('JSON Transfer');
  await evaluate(`window.hfPickerCancel = [];
    document.addEventListener('cancel', event => hfPickerCancel.push({ tag: event.target.tagName, trusted: event.isTrusted }), true); true`);
  await call('Page.setInterceptFileChooserDialog', { enabled: true, cancel: true });
  await nativeClick(`${bookData} input[type=file]`);
  const picker = await wait('hfPickerCancel.find(entry => entry.tag === "INPUT")', 'browser file-input cancel', 3500);
  const dataOpen = await evaluate(`Boolean(document.querySelector(${q(bookData)})?.open)`);
  console.log('HF1 JSON picker', JSON.stringify({ picker, dataOpen }));
  if (baseline) return;
  assert(picker.trusted && dataOpen);
  assert(await evaluate(`document.querySelector(${q(bookData + ' button[aria-pressed=true]')}).textContent === 'JSON Transfer'`));
  await call('Page.setInterceptFileChooserDialog', { enabled: false });
  await evaluate(`(() => {
    const field = document.querySelector(${q(bookData + ' input[type=file]')});
    const input = new DataTransfer();
    input.items.add(new File(['{invalid'], 'invalid-book.json', { type: 'application/json' }));
    field.files = input.files;
    field.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await wait(`Boolean(document.querySelector(${q(bookData + ' [role=alert]')})) &&
    !document.querySelector('[data-book-json-preview]')`, 'invalid JSON stays outside import preview');
  await key('Escape', 27);
  await wait(`!document.querySelector(${q(bookData)})`, 'intentional Escape closes Book Data');

  const readerLayout = '[data-book-desktop-layout]';
  const readLayout = () => evaluate(`(() => {
    const viewport = document.querySelector('[data-text-structured-player]');
    const content = document.querySelector('[data-book-reader-content]');
    return { layout: content.dataset.bookReaderContent, room: viewport.clientWidth, width: content.offsetWidth,
      fullViewport: Math.abs(viewport.getBoundingClientRect().right - viewport.parentElement.getBoundingClientRect().right) < 1,
      overflow: getComputedStyle(viewport).overflowY, scrollable: viewport.scrollHeight > viewport.clientHeight };
  })()`);
  const standard = await readLayout();
  assert(standard.layout === 'standard' && standard.width <= 896 && standard.fullViewport && standard.overflow === 'auto' && standard.scrollable,
    JSON.stringify(standard));
  const readingSettings = `${toolbar} [data-shared-reading-settings-toggle]`;
  await click(readingSettings);
  await click('[data-shared-appearance-width=comfortable]');
  await setField(readerLayout, 'expanded');
  await wait("Boolean(document.querySelector('[data-book-reader-content=expanded]'))", 'Expanded layout');
  await click(readingSettings);
  const expanded = await readLayout();
  assert(expanded.width > standard.width && expanded.fullViewport && expanded.overflow === standard.overflow, JSON.stringify(expanded));
  assert(await evaluate("Boolean(document.querySelector('[data-shared-reading-width=comfortable]'))"));
  console.log('HF1 Desktop viewport', JSON.stringify({ standard, expanded }));
  await shot('reader-expanded', "document.querySelector('[data-text-structured-player]')");

  await workspace('A Journey to London');
  await click('[data-book-qa-open-data="sidebar"]');
  await bookDataButton('Cards, Units & Sentences');
  const selected = kind => evaluate(`document.querySelector('[data-book-editor-picker="${kind}"] [aria-current=true]')?.dataset.dmSelect${kind[0].toUpperCase() + kind.slice(1)}`);
  const row = (kind, id) => `[data-dm-select-${kind}="${id}"]`;
  const selector = (name, value) => `[data-dm-${name}="${value}"]`;
  const field = name => `[aria-label=${q(name)}]`;
  const note = 'HF1 retained draft';
  const layout = '[data-book-master-detail]';
  await wait(`Boolean(document.querySelector(${q(layout)}))`, 'Book Master–Detail');
  const [card, unit, sentence] = await Promise.all(['card', 'unit', 'segment'].map(selected));
  assert(card && unit && sentence);
  const sibling = await evaluate(`[...document.querySelectorAll('[data-dm-select-segment]')].map(node => node.dataset.dmSelectSegment).find(id => id !== ${q(sentence)})`);
  assert(sibling);
  const counts = () => evaluate(`[...['card-id','unit-id','segment-edit-form'].map(name => document.querySelectorAll('[data-dm-' + name + ']').length)]`);
  assert.deepEqual(await counts(), [1, 1, 1]);
  await setField(field('Sentence note ' + sentence), note);
  await click(row('segment', sibling));
  await wait(`document.querySelector(${q(row('segment', sibling))}).ariaCurrent === 'true'`, 'other Sentence selected');
  assert.deepEqual(await counts(), [1, 1, 1]);
  await click(row('segment', sentence));
  assert(await evaluate(`document.querySelector(${q(field('Sentence note ' + sentence))}).value === ${q(note)}`));
  await click(selector('segment-clear-draft', sentence));
  assert(await evaluate(`document.querySelector(${q(field('Sentence note ' + sentence))}).value !== ${q(note)}`));
  for (const [name, id, data] of [
    ['segment', sentence, 'segments'],
    ['unit', unit, 'contentUnits'],
    ['card', card, 'blocks']
  ]) {
    const order = () => evaluate(`fixtureBook().session.getSnapshot()[${q(data)}].find(item => item.id === ${q(id)}).order`);
    const before = await order();
    await click(selector(name + '-down', id));
    await wait(`fixtureBook().session.getSnapshot()[${q(data)}].find(item => item.id === ${q(id)}).order !== ${before}`, name + ' reordered');
    assert.equal(await selected('segment'), sentence);
    assert.equal(await selected('unit'), unit);
    assert.equal(await selected('card'), card);
    await click(selector(name + '-up', id));
    await wait(`fixtureBook().session.getSnapshot()[${q(data)}].find(item => item.id === ${q(id)}).order === ${before}`, name + ' order restored');
  }
  await shot('book-data-desktop', "document.querySelector('[data-book-data-manager]')");

  const addedTitle = 'HF1 fixture Card';
  await click('[data-book-editor-new-card]');
  await setField(field('New Card title'), addedTitle);
  await click('[data-dm-create-card-submit]');
  const created = await wait(`fixtureBook().session.getSnapshot().blocks.find(record => record.title === ${q(addedTitle)})?.id`, 'Card created');
  await wait(`document.querySelector(${q(row('card', created))})?.ariaCurrent === 'true'`, 'new Card selected');
  await click(selector('card-edit-toggle', created));
  await setField(field('Card note ' + created), 'Card note');
  await click(selector('card-save', created));
  await wait(`fixtureBook().session.getSnapshot().blocks.find(record => record.id === ${q(created)})?.metadata?.note === 'Card note'`, 'Card metadata saved');
  const existingUnits = await evaluate(`fixtureBook().session.getSnapshot().contentUnits
    .filter(record => record.blockId === ${q(created)}).map(record => record.id)`);
  await click(selector('open-create-unit', created));
  await setField(field('New Unit note ' + created), 'First unit note');
  await click(selector('create-unit-submit', created));
  const createdUnit = await wait(`fixtureBook().session.getSnapshot().contentUnits
    .find(record => record.blockId === ${q(created)} && !${q(existingUnits)}.includes(record.id))?.id`, 'Unit created');
  await wait(`document.querySelector(${q(row('unit', createdUnit))})?.ariaCurrent === 'true'`, 'new Unit selected');
  await click(selector('unit-edit-toggle', createdUnit));
  await setField(field('Unit note ' + createdUnit), 'Updated unit note');
  await click(selector('unit-save', createdUnit));
  await wait(`fixtureBook().session.getSnapshot().contentUnits.find(record => record.id === ${q(createdUnit)})?.metadata?.note === 'Updated unit note'`, 'Unit metadata saved');
  await click('[data-book-editor-add-sentence]');
  await setField(field('Add Sentence text ' + createdUnit), 'Fixture English');
  await setField(field('Add Sentence meaning ' + createdUnit), 'Fixture Indonesian');
  await click(selector('add-sentence-submit', createdUnit));
  const createdSentence = await wait(`fixtureBook().session.getSnapshot().segments.find(record => record.unitId === ${q(createdUnit)})?.id`, 'bilingual Sentence created');
  await setField(field('Sentence meaning ' + createdSentence), 'Revised translation');
  await click(selector('segment-save', createdSentence));
  await wait(`fixtureBook().session.getSnapshot().segments.find(record => record.id === ${q(createdSentence)})?.meaning === 'Revised translation'`, 'Sentence saved');

  const confirm = async (label = 'Confirm change') => {
    const modal = 'dialog[open]:not([data-book-data-manager])';
    await wait(`Boolean(document.querySelector(${q(modal)}))`, 'Book confirmation');
    await evaluate(`[...document.querySelectorAll(${q(modal + ' button')})].find(node => node.textContent.trim() === ${q(label)}).click(); true`);
  };
  await click(selector('segment-delete', createdSentence));
  await confirm('Cancel');
  assert(await evaluate(`fixtureBook().session.getSnapshot().segments.some(record => record.id === ${q(createdSentence)})`));
  for (const [kind, id, data] of [
    ['segment', createdSentence, 'segments'], ['unit', createdUnit, 'contentUnits'], ['card', created, 'blocks']
  ]) {
    await click(selector(kind + '-delete', id));
    if (kind === 'card') {
      const interveningWrite = await evaluate(`(() => {
        const { session } = fixtureBook();
        return session.dispatch({ type: 'document.update', payload: {
          id: session.getState().view.selection.workspaceId, title: 'HF1 fixture Workspace'
        } });
      })()`);
      assert(interveningWrite.ok);
      await confirm();
      await wait("Boolean(document.querySelector('[data-book-data-error=STALE_RESULT]'))", 'stale deletion rejected');
      assert(await evaluate(`fixtureBook().session.getSnapshot().blocks.some(record => record.id === ${q(id)})`));
      await click(selector(kind + '-delete', id));
    }
    await confirm();
    await wait(`!fixtureBook().session.getSnapshot()[${q(data)}].some(record => record.id === ${q(id)})`, kind + ' deleted');
  }
  console.log('PASS HF1 Book Data editor context, retained drafts, scoped reorder and CRUD');

  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await wait(`innerWidth === 390 && document.querySelector(${q(layout)}).getBoundingClientRect().right <= innerWidth`, 'mobile editor');
  assert(await evaluate(`[...document.querySelectorAll(${q(layout + ' select')})].slice(0, 2).every(node => node.getBoundingClientRect().width >= 220)`));
  const mobileCard = '[data-book-editor-picker=card] select';
  const otherCard = await evaluate(`[...document.querySelector(${q(mobileCard)}).options].find(option => !option.selected).value`);
  await setField(mobileCard, otherCard);
  await wait(`document.querySelector('[data-dm-card-id]')?.dataset.dmCardId === ${q(otherCard)}`, 'mobile Card chooser changes editing context');
  assert(await evaluate(`(() => {
    const header = document.querySelector('[data-dm-card-id]').firstElementChild;
    return header.firstElementChild.clientWidth >= header.clientWidth - 2;
  })()`), 'Card title has the full detail column width on mobile');
  await shot('book-data-mobile', "document.querySelector('[data-book-data-manager]')");
  await bookDataButton('Back to Reader');
  await wait("!document.querySelector('[data-book-desktop-layout]')", 'Desktop layout control removed on mobile');
  await evaluate("window.fixtureSpeechDuration = 1800; window.hfPlayer = () => fixtureProps('[data-global-player]', 'readPlayer')(); true");
  await click(`${toolbar} [data-shared-reader-mode-option="segment"]`);
  await expandCards();
  const playSentence = '[data-study-box-action="play-segment"]:not(:disabled)';
  await wait(`Boolean(document.querySelector(${q(playSentence)}))`, 'compact Play Sentence action');
  const target = await pointer(playSentence);
  await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [target] });
  await wait("document.querySelector('[data-book-touch-hint]')?.textContent.includes('Play')", 'touch hint after long press');
  await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await evaluate('new Promise(resolve => setTimeout(() => resolve(true), 200))');
  assert.equal(await evaluate('hfPlayer().transport.phase'), 'idle');
  await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [target] });
  await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait("hfPlayer().transport.phase === 'playing' && hfPlayer().nowPlaying.scope === 'segment'", 'short tap plays the selected Sentence');
  await click('[data-global-player] [aria-label="Stop playback"]');

  const reconcile = { status: 'reconciliation-required' };
  const coverage = summarizeTextStructuredAudioCoverage({
    documentTree: { blocks: [{ segments: [{ id: 'one', text: 'Present' }, { id: 'two', text: 'Missing' }] }] },
    coverageMap: { [buildTextStructuredRuntimeAudioKey('one', 'text')]: reconcile }
  });
  assert.equal(coverage.missing, 1);
  assert.equal(coverage.reconciliationRequired, 1);
  assert(shouldDownloadTextStructuredCoverageSlot(reconcile));
  console.log('PASS HF1 mobile Book Data and touch hint, playback scope and reconciliation coverage');
}
