import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { normalizeTextReaderAppearanceState, updateTextReaderAppearanceState } from '../../../src/domain/text/textCardPresentationStateDomain.js';
import { describeBookSplitCoverage, shouldDownloadTextStructuredCoverageSlot, summarizeTextStructuredAudioCoverage } from '../../../src/domain/text/textStructuredAudioCoverageDomain.js';
import { buildTextStructuredRuntimeAudioKey } from '../../../src/domain/text/textStructuredAudioRuntimeDomain.js';

export async function checkDesktopPolish({ evaluate, wait, call }) {
  const q = JSON.stringify;
  const baseline = process.argv.includes('--baseline');
  const output = process.env.F6_A_SCREENSHOTS;
  const click = async selector => {
    await wait(`Boolean(document.querySelector(${q(selector)}) && !document.querySelector(${q(selector)}).disabled)`, selector);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };
  const labeledButton = async (selector, label) => {
    const expression = `[...document.querySelectorAll(${q(selector + ' button')})]
      .find(node => node.textContent.trim() === ${q(label)} && !node.disabled)`;
    await wait(`Boolean(${expression})`, label);
    await evaluate(`(${expression}).click(); true`);
  };
  const take = async (name, selector) => {
    if (!output) return;
    await mkdir(output, { recursive: true });
    const clip = await evaluate(`(() => {
      const node = document.querySelector(${q(selector)});
      const {left, top, right, bottom} = node.getBoundingClientRect();
      const x = Math.max(0, Math.floor(left)), y = Math.max(0, Math.floor(top));
      return { x, y, width: Math.min(innerWidth, Math.ceil(right)) - x,
        height: Math.min(innerHeight, Math.ceil(bottom)) - y, scale: 1 };
    })()`);
    const shot = await call('Page.captureScreenshot', { clip });
    await writeFile(join(output, `${baseline ? 'before' : 'after'}-${name}.png`), Buffer.from(shot.data, 'base64'));
  };
  await click('[data-text-main-reader-option="shared"]');
  const toolbar = '[data-book-reader-main-toolbar]';
  const mode = value => click(`${toolbar} [data-shared-reader-mode-option="${value}"]`);
  const language = value => click(`${toolbar} [data-shared-reading-language-option="${value}"]`);
  await language('en-id');
  await evaluate(`(() => {
    const { session } = fixtureBook();
    const workspace = session.getSnapshot().documents.find(row => /Stress/u.test(row.title));
    session.navigate({ workspaceId: workspace.id });
    return true;
  })()`);
  await mode('focus');
  await click('[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="horizontal-focus"]');
  for (const id of await evaluate("[...document.querySelectorAll('[data-shared-card-id]:has(button[aria-label=\"Expand card\"])')].map(node => node.dataset.sharedCardId)")) {
    await click(`[data-shared-card-id="${id}"] button[aria-label="Expand card"]`);
  }
  const track = '[data-shared-card-id] .prolingo-focus-swiper-horizontal';
  await wait(`[...document.querySelectorAll(${q(track)})].some(node => node.swiper?.slides.length >= 3)`, 'horizontal Focus with 3 or more items');
  await evaluate(`window.f6Track = () => [...document.querySelectorAll(${q(track)})].find(node => node.swiper?.slides.length >= 3);
    f6Track().scrollIntoView({ block: 'center', behavior: 'instant' }); true`);
  const measurements = [];
  for (let index = 0; index < 3; index++) {
    await evaluate(`f6Track().swiper.slideTo(${index}, 0); true`);
    await wait(`f6Track().swiper.activeIndex === ${index} && f6Track().querySelector('[data-shared-focus-slot="current"]').dataset.sharedPartSlideIndex === '${index}'`, 'settled horizontal Focus item');
    measurements.push(await evaluate(`(() => {
      const track = f6Track(), slide = track.querySelector('[data-shared-focus-slot="current"]');
      const inner = slide.querySelector('.prolingo-focus-slide-inner');
      const first = inner.querySelector('[data-text-player-segment]');
      const { x, width } = inner.getBoundingClientRect();
      return { x, width, textX: first?.getBoundingClientRect().x, progress: slide.progress,
        inner: getComputedStyle(inner).transform, wrapper: getComputedStyle(track.swiper.wrapperEl).transform,
        offset: x + width / 2 - track.getBoundingClientRect().x - track.clientWidth / 2 };
    })()`));
  }
  await evaluate('f6Track().swiper.slideTo(1, 0); true');
  await wait(`f6Track().querySelector('[data-shared-focus-slot="current"]').dataset.sharedPartSlideIndex === '1'`, 'second Focus item');
  if (output) {
    await evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
      f6Track().scrollIntoView({ block: 'center', behavior: 'instant' });
      resolve(true);
    })))`);
    await take('focus-desktop', track + ':has([data-shared-part-slide-index="2"])');
  }
  console.log('F6-A horizontal Focus geometry', JSON.stringify(measurements));
  if (baseline) return;
  for (const measurement of measurements) {
    assert(Math.abs(measurement.offset) <= 2, JSON.stringify(measurement));
    assert(Math.abs(measurement.x - Math.round(measurement.x)) < 0.05, JSON.stringify(measurement));
    assert.equal(measurement.inner, 'none');
  }
  const speakerColumns = await evaluate(`(() => {
    const grid = f6Track().querySelector('[data-shared-focus-slot="current"] [data-shared-turn-aligned-grid]');
    if (!grid) return null;
    const { gridTemplateColumns, columnGap } = getComputedStyle(grid);
    return { columns: gridTemplateColumns.split(' ').map(parseFloat), gap: parseFloat(columnGap) };
  })()`);
  assert(speakerColumns?.columns.length === 2 && speakerColumns.columns[0] >= 104
    && speakerColumns.columns[0] <= 152 && speakerColumns.gap > 0, JSON.stringify(speakerColumns));

  const wheel = async (deltaX, deltaY) => {
    const center = await wait(`(() => {
      const rect = f6Scroll.getBoundingClientRect();
      const x = Math.round(rect.left + rect.width / 2), y = Math.round(rect.top + Math.min(40, rect.height / 2));
      return document.elementFromPoint(x, y)?.closest('[data-shared-focus-inner-scroll]') === f6Scroll && { x, y };
    })()`, 'focused Unit pointer target', 5000);
    await evaluate('window.f6ReaderStart ??= f6Reader.scrollTop; true');
    await call('Input.dispatchMouseEvent', { type: 'mouseWheel', ...center, deltaX, deltaY });
  };
  await evaluate(`(() => {
    const track = f6Track();
    const scroll = track.querySelector('[data-shared-focus-slot="current"] [data-shared-focus-inner-scroll]');
    const filler = document.createElement('div');
    filler.style.height = '950px';
    scroll.append(filler);
    window.f6Scroll = scroll;
    window.f6Reader = document.querySelector('[data-text-structured-player]');
    track.scrollIntoView({ block: 'center', behavior: 'instant' });
    return true;
  })()`);
  await wheel(0, 150);
  await wait('f6Scroll.scrollTop > 50', 'wheel scroll within focused unit', 5000);
  assert(await evaluate('Math.abs(f6Reader.scrollTop - f6ReaderStart) < 5 && f6Track().swiper.activeIndex === 1'));
  await evaluate('f6Scroll.scrollTop = f6Scroll.scrollHeight; true');
  await wheel(0, 150);
  await wait('f6Reader.scrollTop > f6ReaderStart + 40', 'wheel chains to Reader at bottom of focused unit', 5000);
  assert.equal(await evaluate('f6Track().swiper.activeIndex'), 1);
  await evaluate('f6Scroll.lastElementChild.remove(); true');

  assert.deepEqual(['sm', 'md', 'lg', 'xl'].map(primaryFontSize =>
    normalizeTextReaderAppearanceState({ primaryFontSize }).secondaryFontSize), ['xs', 'xs', 'sm', 'md']);
  assert.equal(normalizeTextReaderAppearanceState().readingWidth, 'fit');
  assert.deepEqual(
    updateTextReaderAppearanceState({ readingWidth: 'comfortable', secondaryFontSize: 'lg' }, { primaryFontSize: 'sm' }),
    normalizeTextReaderAppearanceState({ readingWidth: 'comfortable', primaryFontSize: 'sm', secondaryFontSize: 'lg' })
  );
  const reading = `${toolbar} [data-shared-reading-settings-toggle]`;
  const readingPanel = '[data-shared-reading-settings-panel]:not([hidden])';
  const styles = `${readingPanel} [data-shared-bilingual-style-option]`;
  await click(reading);
  await click(`${styles}[data-shared-bilingual-style-option="interlinear"]`);
  await click(reading);
  for (const mono of ['en-only', 'id-only']) {
    await language(mono);
    await click(reading);
    assert(await evaluate(`[...document.querySelectorAll(${q(styles)})].length === 4 &&
      [...document.querySelectorAll(${q(styles)})].every(node => node.disabled)`));
    await click(reading);
  }
  await language('en-id');
  await click(reading);
  assert(await evaluate(`document.querySelector(${q(styles + '[data-shared-bilingual-style-option="interlinear"]')}).ariaPressed === 'true'`));
  await click(reading);
  console.log('PASS F6-A reading defaults, mono style retention and Focus wheel handoff');

  const interaction = '[data-book-interaction]';
  const settings = '[role="dialog"][aria-label="Book Player Settings"]';
  const interactionInput = (root, name) => `${root} input[aria-label="${name}"]`;
  const checked = selector => evaluate(`document.querySelector(${q(selector)}).checked`);
  async function toggle(root, name, value) {
    const selector = interactionInput(root, name);
    if (await checked(selector) !== value) await click(selector);
    assert.equal(await checked(selector), value);
  }
  await evaluate(`window.f6Player = () => fixtureProps('[data-global-player]', 'readPlayer')();
    window.fixtureSpeechDuration = 3500; true`);
  await click('[data-book-open-player-settings]');
  await wait(`Boolean(document.querySelector(${q(settings)}))`, 'Book Player Settings');
  await toggle(settings, 'Tap to Play', false);
  await toggle(settings, 'Continue From Here', false);
  const follow = await checked(interactionInput(settings, 'Follow Playback'));
  await labeledButton(settings, 'Close');
  assert.equal(await checked(interactionInput(interaction, 'Tap to Play')), false);
  assert.equal(await checked(interactionInput(interaction, 'Follow Playback')), follow);
  await mode('segment');
  const sentence = '[data-shared-segment-context] [data-shared-card-channel="meaning"][role="button"]';
  const selected = await wait(`document.querySelector(${q(sentence)})?.dataset.textPlayerSegment`, 'ID Sentence in Segment reading context');
  await click(sentence);
  await wait(`document.querySelector(${q(sentence)})?.dataset.bookSelectedChannel === 'meaning'`, 'Tap off selects the Sentence');
  assert.equal(await evaluate('f6Player().transport.phase'), 'idle');
  await toggle(interaction, 'Tap to Play', true);
  await click(sentence);
  await wait(`f6Player().nowPlaying.segment?.id === ${q(selected)} && f6Player().nowPlaying.channel === 'meaning'
    && f6Player().nowPlaying.scope === 'segment'`, 'Tap on plays the selected ID Sentence');
  const player = '[data-global-player]';
  const stop = () => click(`${player} [aria-label="Stop playback"]`);
  await stop();
  await wait("f6Player().transport.phase === 'idle'", 'stopped');
  await toggle(interaction, 'Continue From Here', true);
  await click(sentence);
  await wait(`f6Player().nowPlaying.segment?.id === ${q(selected)} && f6Player().nowPlaying.scope === 'from-here'`, 'Tap uses the From Here profile when enabled');
  await stop();
  await wait("f6Player().transport.phase === 'idle'", 'stopped');
  console.log('PASS F6-A shared settings and Segment selection / playback ownership');

  const fullGroup = '[data-shared-full-clear-play-group]';
  const measure = () => evaluate(`(() => {
    const global = document.querySelector(${q(player)}), group = document.querySelector(${q(fullGroup)});
    const buttons = [...group.querySelectorAll('button')].map(b => b.getBoundingClientRect());
    return { height: global.getBoundingClientRect().height, viewport: document.documentElement.clientWidth,
      documentWidth: document.documentElement.scrollWidth,
      groupFits: buttons.every(r => r.y === buttons[0].y && r.right <= group.getBoundingClientRect().right && r.right <= innerWidth),
      statusFits: global.scrollWidth <= global.clientWidth };
  })()`);
  await mode('full');
  await click('[data-shared-full-presentation-option="clear"]');
  for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true], [320, 720, true]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await wait(`innerWidth === ${width} && document.querySelector(${q(player)}).classList.contains('fixed') === ${mobile}`, 'responsive Player');
    const idle = await measure();
    await click(`${fullGroup} [data-shared-workspace-play-channel="text"]`);
    await wait("f6Player().transport.phase === 'playing'", 'Full Clear EN active');
    const playing = await measure();
    await click('[data-book-full-clear-pause]');
    await wait("f6Player().transport.phase === 'paused'", 'Full Clear Pause retains ownership');
    const paused = await measure();
    for (const current of [idle, playing, paused]) {
      assert(current.groupFits && current.documentWidth === current.viewport && current.statusFits, JSON.stringify(current));
      assert.equal(current.height, idle.height, JSON.stringify({ idle, current }));
    }
    if (width === 390) await take('player-mobile', player);
    await click(`${fullGroup} [aria-label="Stop Workspace EN"]`);
    await wait("f6Player().transport.phase === 'idle'", 'Full Clear Stop');
    if (width === 390) {
      await evaluate(`(async () => {
        const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
        const { captureBookBodyPackageProfiles } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
        const { captureBookHeadingPackageProfiles } = await import('/src/domain/text/bookQaHeadingAudioDomain.js');
        const connection = fixtureBook();
        const workspace = resolveTextLibraryDocumentTree(connection.session.getSnapshot(), connection.session.getState().view.selection.workspaceId);
        const preferences = { edgeTextVoiceId: 'en-US-AnaNeural', edgeMeaningVoiceId: 'id-ID-GadisNeural', edgeRate: 0 };
        const options = { text: { preferences }, meaning: { preferences } };
        const recipe = { name: 'F6 warning fixture', policy: 'auto', ...captureBookBodyPackageProfiles(workspace, options),
          heading: captureBookHeadingPackageProfiles(workspace, options) };
        const packageId = crypto.randomUUID();
        const saved = await connection.session.dispatch({ type: 'document.update', payload: { id: workspace.id,
          audioPackage: { workspaceUid: workspace.uid, action: 'create', packageId, recipe }
        } }, { expectedRevision: connection.session.getState().revision });
        if (!saved.ok) throw Error(saved.error.message);
        await connection.packages.updatePlayback(workspace.uid, { packageId });
        window.f6WarningWorkspace = workspace.uid;
        return true;
      })()`);
      await click(`${fullGroup} [data-shared-workspace-play-channel="text"]`);
      const warning = await wait("document.querySelector('[data-book-playback-outcome=zero-start]')?.textContent", 'rendered zero-start outcome');
      assert.match(warning, /No audio played/u);
      const status = await evaluate(`(() => {
        const text = document.querySelector('[data-book-playback-outcome]');
        const style = getComputedStyle(text);
        return { height: text.clientHeight, scrollHeight: text.scrollHeight, width: text.clientWidth, scrollWidth: text.scrollWidth,
          lines: Math.round(text.clientHeight / parseFloat(style.lineHeight)) };
      })()`);
      assert(status.height === status.scrollHeight && status.width === status.scrollWidth, JSON.stringify(status));
      const warned = await measure();
      assert.equal(warned.height, idle.height + Math.max(0, status.lines - 2) * 16);
      console.log('PASS F6-A real zero-start warning fits the mobile status region', JSON.stringify({ height: warned.height, lines: status.lines }));
      await take('player-mobile-warning', player);
      await evaluate('fixtureBook().packages.updatePlayback(f6WarningWorkspace, { packageId: null })');
    }
    console.log('PASS F6-A player and Full Clear', JSON.stringify({ width, idle, playing, paused }));
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await wait("innerWidth === 1440 && !document.querySelector('[data-global-player]').classList.contains('fixed')", 'desktop layout restored');

  const manager = '[data-book-data-manager]';
  const modal = 'dialog[open]:not([data-book-data-manager])';
  const checkCentered = () => evaluate(`(() => {
    const dialog = document.querySelector(${q(modal)});
    const r = dialog.getBoundingClientRect();
    return Math.abs(r.x + r.width / 2 - innerWidth / 2) <= 1
      && Math.abs(r.y + r.height / 2 - innerHeight / 2) <= 1
      && document.activeElement.textContent === 'Cancel';
  })()`);
  await click('[data-book-qa-open-data="sidebar"]');
  await wait(`document.querySelector(${q(manager)})?.open`, 'Book Data dialog');
  await labeledButton(manager, 'Cards, Units & Sentences');
  const firstCard = '[data-dm-card-id]:first-of-type';
  const cardToggle = `${firstCard} > div [data-book-data-branch-toggle]`;
  const card = await wait(`document.querySelector(${q(firstCard)})?.dataset.dmCardId`, 'first Card');
  const firstUnit = `[data-dm-card-id="${card}"] [data-dm-unit-id]`;
  await click(cardToggle);
  assert.equal(await evaluate(`Boolean(document.querySelector(${q(firstUnit)}))`), false);
  await click(cardToggle);
  await wait(`Boolean(document.querySelector(${q(firstUnit)}))`, 'Card restores visible Units');
  const unit = await evaluate(`document.querySelector(${q(firstUnit)}).dataset.dmUnitId`);
  const unitToggle = `[data-book-data-branch-toggle="${unit}"]`;
  await click(unitToggle);
  assert.equal(await evaluate(`Boolean(document.querySelector('[data-dm-unit-id="${unit}"] [data-dm-segment-id]'))`), false);
  await click(unitToggle);
  await click(`[data-dm-unit-id="${unit}"] [data-dm-select-segment]`);
  await wait("document.querySelector('[data-book-data-parent]')?.textContent.includes('Sentence 1')", 'Workspace / Card / Unit / Sentence context');
  const revision = await evaluate('fixtureBook().session.getState().revision');
  for (const [selector, title] of [
    [`[data-dm-unit-delete="${unit}"]`, 'Delete Unit?'],
    [`[data-dm-card-delete="${card}"]`, 'Delete Card?'],
    ['[data-dm-workspace-delete]', 'Delete Workspace?']
  ]) {
    if (title.includes('Workspace')) await labeledButton(manager, 'Workspace & Speakers');
    await click(selector);
    await wait(`document.querySelector(${q(modal + ' h3')})?.textContent === ${q(title)}`, title);
    assert(await checkCentered(), title);
    if (title === 'Delete Card?') await take('confirmation-desktop', modal);
    await labeledButton(modal, 'Cancel');
    assert.equal(await evaluate('fixtureBook().session.getState().revision'), revision);
    assert(await evaluate(`document.querySelector(${q(manager)}).open`));
  }
  await labeledButton(manager, 'JSON Transfer');
  assert(await evaluate(`Boolean(document.querySelector(${q(manager + ' input[type="file"]')}))`));
  await labeledButton(manager, 'Back to Reader');
  await click('[data-book-qa-system-toggle]');
  await click('[data-book-qa-samples-toggle]');
  await labeledButton('[data-book-qa-sample-actions]', 'Paragraph');
  await wait(`document.querySelector(${q(modal + ' h3')})?.textContent === 'Create QA Sample Workspace?'`, 'sample confirmation');
  assert(await checkCentered());
  await labeledButton(modal, 'Cancel');
  assert.equal(await evaluate('fixtureBook().session.getState().revision'), revision);
  const originalIds = await evaluate('fixtureBook().session.getSnapshot().documents.map(doc => doc.id)');
  await labeledButton('[data-book-qa-sample-actions]', 'Paragraph');
  await labeledButton(modal, 'Create sample');
  const created = await wait(`(() => {
    const ids = fixtureBook().session.getSnapshot().documents.map(doc => doc.id);
    return ids.length === ${originalIds.length + 1} && ids;
  })()`, 'confirmed sample appended');
  assert(originalIds.every(id => created.includes(id)));
  const sample = created.find(id => !originalIds.includes(id));
  await wait("fixtureProps('[data-book-qa-sidebar]', 'textLibraryCommandBusy') === false", 'sample authoring completed');
  await evaluate(`fixtureBook().session.navigate({ workspaceId: ${q(sample)} })`);
  await click('[data-book-qa-open-data="sidebar"]');
  await labeledButton(manager, 'Workspace & Speakers');
  const deleteSample = `[data-dm-workspace-delete="${sample}"]`;
  await click(deleteSample);
  await wait(`Boolean(document.querySelector(${q(modal)}))`, 'sample delete confirmation open');
  const intervening = await evaluate(`fixtureBook().session.dispatch({
    type: 'document.update', payload: { id: ${q(sample)}, title: 'F6 renamed sample' }
  })`);
  assert(intervening.ok, JSON.stringify(intervening));
  await labeledButton(modal, 'Confirm change');
  await wait("Boolean(document.querySelector('[data-book-data-error=STALE_RESULT]'))", 'stale confirmation is rejected');
  assert(await evaluate(`fixtureBook().session.getSnapshot().documents.some(doc => doc.id === ${q(sample)})`));
  await click(deleteSample);
  await labeledButton(modal, 'Confirm change');
  await wait(`!fixtureBook().session.getSnapshot().documents.some(doc => doc.id === ${q(sample)})`, 'fresh confirmation deletes only the selected sample');
  assert.deepEqual(await evaluate('fixtureBook().session.getSnapshot().documents.map(doc => doc.id)'), originalIds);
  console.log('PASS F6-A Book Data branches, centered cancellation, create-only sample and stale-revision protection');

  const segments = [{ id: 'one', text: 'Reconciliation' }, { id: 'two', text: 'Missing' }];
  const reconciliation = { status: 'reconciliation-required' };
  const summary = summarizeTextStructuredAudioCoverage({ documentTree: { blocks: [{ segments }] },
    coverageMap: { [buildTextStructuredRuntimeAudioKey('one', 'text')]: reconciliation } });
  assert.equal(summary.missing, 1);
  assert.equal(summary.reconciliationRequired, 1);
  assert.equal(summary.needDownload, 2);
  assert.match(describeBookSplitCoverage(summary), /Reconciliation required 1.*Missing 1/u);
  assert(shouldDownloadTextStructuredCoverageSlot(reconciliation));
  console.log('PASS F6-A reconciliation-required coverage remains distinct and eligible');
}
