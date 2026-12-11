import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

export async function checkA6Hotfix({ evaluate, wait, call, baseline }) {
  const q = JSON.stringify;
  const reader = '[data-text-structured-player]';
  const panel = '[data-shared-reading-settings-panel]:not([hidden])';
  const headings = panel + ' [data-book-heading-visibility]';
  const studio = '[data-book-qa-audio-studio]';
  const scroll = '[data-book-qa-studio-scroll]';
  const find = selector => `[...document.querySelectorAll(${q(selector)})].find(el => el.getClientRects().length && !el.disabled)`;
  const click = async selector => {
    await wait(`Boolean(${find(selector)})`, selector, 4500);
    await evaluate(`${find(selector)}.click(); true`);
  };
  const touch = async (point, dx = 0, dy = 210) => {
    await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    for (let i = 1; i <= 10; i++) {
      await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + dx * i / 10, y: point.y - dy * i / 10 }] });
    }
    await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await delay(220);
  };
  const viewport = async width => {
    const mobile = width < 768;
    await call('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 760 : 900, deviceScaleFactor: 1, mobile });
    await call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    await wait(`innerWidth === ${width}`, 'viewport');
  };
  const mode = async name => {
    const selector = `[data-shared-reader-mode-option="${name}"]`;
    await click(selector);
    await wait(`${find(selector)}?.getAttribute('aria-pressed') === 'true'`, name + ' mode selected');
  };
  await click('[data-text-main-reader-option="shared"]');
  await viewport(390);
  await wait("document.body.style.overflow !== 'hidden'", 'mobile sidebar released');

  const swipeBody = async (label, surface = null) => {
    const before = await evaluate(`(() => {
      window.scrollTo({top: 0, behavior: 'instant'});
      const root = document.querySelector(${q(reader)});
      const wanted = ${surface ? `root.querySelector(${q(surface)})` : 'null'};
      if (wanted) wanted.scrollIntoView({ block: 'center', behavior: 'instant' });
      const target = wanted?.getBoundingClientRect() || [...root.querySelectorAll('[data-shared-card-id], [data-shared-card-segment], [data-shared-focus-carousel]')]
        .map(el => el.getBoundingClientRect()).find(r => r.bottom > 330 && r.top < 600);
      const x = target ? Math.round(target.left + Math.min(80, target.width / 2)) : Math.round(innerWidth / 2);
      const y = target ? Math.min(600, Math.max(350, Math.round(target.top + 20))) : 520;
      return { x, y, found: Boolean(wanted), window: scrollY, local: root.scrollTop, range: root.scrollHeight - root.clientHeight,
        overscroll: getComputedStyle(root).overscrollBehaviorY, hit: document.elementFromPoint(x, y)?.outerHTML.slice(0, 160) };
    })()`);
    await touch({ x: before.x, y: before.y });
    const after = await evaluate(`[scrollY, document.querySelector(${q(reader)}).scrollTop]`);
    console.log('Reader touch', label, JSON.stringify({ before, after }));
    if (surface && !baseline) assert(before.found, 'intended Reader surface is mounted');
    if (!baseline) assert(after[0] > before.window + 20 || after[1] > before.local + 20, label);
  };
  await swipeBody('390 Full Structured');
  const openSettings = () => click('[data-shared-reading-settings-toggle]');
  const closeSettings = () => click('[data-shared-reading-settings-close]');
  const readTheme = () => evaluate(`(() => {
    const field = document.querySelector(${q(headings)}), label = field.querySelector('label');
    const s = getComputedStyle(field), l = getComputedStyle(label), c = getComputedStyle(label.querySelector('input'));
    return { field: s.color, fieldBg: s.backgroundColor, border: s.borderTopColor,
      control: l.color, background: l.backgroundColor, accent: c.accentColor, colorScheme: c.colorScheme };
  })()`);
  const system = value => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] });
  const theme = name => evaluate(`fixtureProps('[data-mobile-appbar-actions]', 'setTheme')(${q(name)}); true`);
  const verifyThemes = async width => {
    await viewport(width);
    for (const [name, preferred, expected] of [['light', 'dark', 'light'], ['dark', 'light', 'dark'], ['system', 'dark', 'dark'], ['system', 'light', 'light']]) {
      await system(preferred);
      await theme(name);
      await wait(`document.documentElement.classList.contains(${q(expected)})`, name + ' theme');
      await openSettings();
      await wait(`Boolean(document.querySelector(${q(headings)}))`, 'Heading controls');
      const appearance = await readTheme();
      assert.equal(appearance.colorScheme, expected);
      assert.notEqual(appearance.control, 'rgb(0, 0, 0)');
      assert.notEqual(appearance.background, 'rgba(0, 0, 0, 0)');
      const checkbox = headings + ' input';
      const previous = await evaluate(`document.querySelector(${q(checkbox)}).checked`);
      await click(checkbox);
      const uncheckedOrChecked = await readTheme();
      assert.notEqual(uncheckedOrChecked.background, appearance.background);
      await click(checkbox);
      assert.equal(await evaluate(`document.querySelector(${q(checkbox)}).checked`), previous);
      await closeSettings();
    }
    console.log('PASS Title and Heading Light, Dark and live System updates at', width);
  };
  await system('dark');
  await wait("document.documentElement.classList.contains('dark')", 'system dark');
  await openSettings();
  await wait(`Boolean(document.querySelector(${q(headings)}))`, 'Title and Heading controls');
  const beforeTheme = await readTheme();
  console.log('Mobile system dark heading styles', JSON.stringify(beforeTheme));
  if (!baseline) {
    assert.notEqual(beforeTheme.control, 'rgb(0, 0, 0)');
    assert.notEqual(beforeTheme.fieldBg, 'rgba(0, 0, 0, 0)');
  }
  await closeSettings();
  await swipeBody('390 after Reading Settings');
  if (baseline) {
    await evaluate(`document.querySelector(${q(reader)}).style.overscrollBehaviorY = 'auto'; true`);
    await swipeBody('390 baseline with Reader containment temporarily removed');
    await evaluate(`document.querySelector(${q(reader)}).style.overscrollBehaviorY = ''; true`);
  }

  if (!baseline) {
    const expandCard = async () => {
      const collapsed = '[data-shared-card-role="paragraph"] button[aria-label="Expand card"]';
      if (await evaluate(`!document.querySelector('[data-shared-card-embedded-body]') && Boolean(document.querySelector(${q(collapsed)}))`)) {
        await click(collapsed);
      }
      await wait("Boolean(document.querySelector('[data-shared-card-embedded-body]'))", 'Card expanded', 3500);
    };
    const focusDrag = async (orientation, dx, dy) => {
      await click(`[data-shared-focus-orientation-option="${orientation}-focus"]`);
      const track = `[data-shared-part-track="${orientation}"]`;
      await wait(`document.querySelector(${q(track)})?.swiper?.initialized`, orientation + ' Swiper');
      await delay(220);
      const start = await evaluate(`(() => {
        const t = document.querySelector(${q(track)});
        t.scrollIntoView({block:'center',behavior:'instant'});
        const r = t.getBoundingClientRect();
        return {x: Math.round(r.left + r.width * 0.65), y: Math.round(Math.min(620, r.top + r.height * 0.66)),
          index: t.swiper.activeIndex, top: scrollY, launches: fixtureSpeech.length};
      })()`);
      await touch({ x: start.x, y: start.y }, dx, dy);
      const result = await wait(`(() => {
        const sw = document.querySelector(${q(track)}).swiper;
        return sw.activeIndex !== ${start.index} && {index:sw.activeIndex, top:scrollY, launches:fixtureSpeech.length};
      })()`, orientation + ' touch changes actual Swiper index', 2500);
      assert.equal(result.launches, start.launches, 'a Focus drag does not tap to play');
      assert(Math.abs(result.top - start.top) <= 2, 'Focus axis gesture stays in its carousel');
      console.log('Focus touch', orientation, start.index, '→', result.index);
    };
    const horizontalHandoff = async () => {
      const inner = '[data-shared-part-track="horizontal"] .swiper-slide-active [data-shared-focus-inner-scroll]';
      const state = () => evaluate(`(() => {
        const el = document.querySelector(${q(inner)}), r = el.getBoundingClientRect();
        return {x:Math.round(r.left + r.width / 2), y:Math.round(r.top + r.height * 0.7),
          top:scrollY, inner:el.scrollTop, max:el.scrollHeight - el.clientHeight, index:el.closest('.swiper').swiper.activeIndex};
      })()`);
      const start = await state();
      assert(start.max > 20, 'overflowing Focus text fixture');
      await touch({ x: start.x, y: start.y }, 0, 122);
      const within = await state();
      assert(within.inner > start.inner && within.top === start.top, 'Focus text owns scroll before its boundary');
      await delay(500);
      await evaluate(`document.querySelector(${q(inner)}).scrollTo({top:100000,behavior:'instant'}); true`);
      const edge = await state();
      await touch({ x: edge.x, y: edge.y }, 0, 145);
      let after = await state();
      if (after.top === edge.top) {
        // A fresh gesture at a stationary boundary can follow a cancelled touch fling.
        await delay(300);
        await touch({ x: after.x, y: after.y }, 0, 145);
        after = await state();
      }
      console.log('Horizontal Focus inner and boundary touch', JSON.stringify({ start, within, edge, after }));
      assert(after.top > edge.top + 20 && after.index === start.index, 'vertical handoff from Focus text to Reader at the boundary');
    };
    for (const width of [360, 390]) {
      await viewport(width);
      await mode('full');
      await click('[data-shared-full-presentation-option="structured"]');
      await swipeBody(width + ' Full Structured text', '[data-shared-card-segment]');
      await click('[data-shared-full-presentation-option="clear"]');
      await swipeBody(width + ' Full Clear text', '[data-shared-card-segment]');
      await mode('card');
      await expandCard();
      await swipeBody(width + ' Card body', '[data-shared-card-body], [data-shared-card-embedded-body]');
      await mode('focus');
      await expandCard();
      await swipeBody(width + ' Focus Reader body', '[data-book-card-heading]');
      await focusDrag('horizontal', -138, 0);
      await horizontalHandoff();
      await focusDrag('vertical', 0, -153);
      await mode('segment');
      await expandCard();
      await wait("Boolean(document.querySelector('[data-shared-segment-channel-block]'))", 'Segment study surface', 3500);
      await swipeBody(width + ' Segment body', '[data-shared-segment-channel-block]');
    }
    await mode('full');
    const readText = '[data-shared-card-segment][data-shared-card-channel="text"]';
    const tapSetting = enabled => evaluate(`(() => {
      const input = [...document.querySelectorAll('[data-book-interaction] label')]
        .find(el => el.textContent.trim() === 'Tap to Play').querySelector('input');
      if (input.checked !== ${enabled}) input.click();
      return true;
    })()`);
    const activateSentence = index => evaluate(`document.querySelectorAll(${q(readText)})[${index}].click(); true`);
    const plays = await evaluate('fixtureSpeech.length');
    await tapSetting(false);
    await wait(`document.querySelector(${q(readText)})?.getAttribute('aria-label') === 'Select EN sentence'`, 'selection action is active', 4000);
    await activateSentence(0);
    await wait(`document.querySelector(${q(readText)}).dataset.bookSelectedChannel === 'text'`, 'activation selects Sentence', 4000);
    assert.equal(await evaluate('fixtureSpeech.length'), plays);
    await tapSetting(true);
    await wait(`document.querySelector(${q(readText)})?.getAttribute('aria-label') !== 'Select EN sentence'`, 'Tap to Play action is active', 4000);
    await activateSentence(1);
    await wait(`fixtureSpeech.length > ${plays}`, 'Tap to Play launches Browser TTS', 4000);
    console.log('PASS Sentence selection and Tap to Play');
    await verifyThemes(390);
    await click('[data-mobile-appbar-overflow]');
    await evaluate(`[...document.querySelectorAll('[data-mobile-appbar-overflow-menu] [role="menuitem"]')]
      .find(el => el.textContent.trim() === 'Audio Control Center').click(); true`);
    await click('[aria-label="Close Audio Control Center"]');
    await wait(`!document.querySelector(${q(studio)})`, 'Studio closed');
    await swipeBody('390 after Audio Control Center');
    await verifyThemes(1440);
  }

  await viewport(1440);
  await click('[data-book-qa-open-studio="workspace"]');
  await click('[data-book-qa-narrator-edit-toggle]');
  await click('[data-book-qa-speaker-toggle]');
  const narrator = '[aria-label="Workspace Narrator channels"]';
  const speaker = '[data-book-qa-speaker-editor]';
  const global = '[data-book-qa-global-channel="text"] select';
  const watchChange = async (selector, status, options = {}) => {
    const before = await evaluate(`(() => {
      const el = ${find(selector)}, root = document.querySelector(${q(studio)}), body = document.querySelector(${q(scroll)});
      el.scrollIntoView({block:'center',behavior:'instant'}); el.focus({preventScroll:true});
      const select = el.tagName === 'SELECT';
      const next = select ? ([...el.options].find(o => o.value && o.value !== el.value && !o.disabled)
        || [...el.options].find(o => o.value !== el.value && !o.disabled))?.value : null;
      const trace = [], sample = () => {
        const current = document.querySelector(${q(selector)});
        const frame = [document.querySelector(${q(studio)}) === root, current === el, el.disabled,
          document.activeElement === el, body.scrollTop, Math.round(el.getBoundingClientRect().top)];
        if (JSON.stringify(frame) !== JSON.stringify(trace.at(-1))) trace.push(frame);
      };
      sample();
      const timer = setInterval(sample, 4);
      window.hf2Sample = () => { clearInterval(timer); sample(); return { trace, value: el.value }; };
      if (select) setControlValue(el, next); else el.click();
      return { next };
    })()`);
    if (status) await wait(`Boolean(document.querySelector(${q(status)}))`, status, 6500);
    await delay(100);
    const result = await evaluate('hf2Sample()');
    console.log('Studio update', selector, JSON.stringify(result));
    if (!baseline) {
      assert(result.trace.every(row => row[0] && row[1]), 'Studio and editor retain DOM identity');
      if (options.apply) {
        assert(await evaluate("document.activeElement.matches('[data-book-qa-card-detail] h3')"), 'Apply hands focus to its Card heading after committing');
      } else {
        assert(result.trace.at(-1)[3], 'focus retained after update');
        assert(result.trace.every(row => !row[2]), 'focused editor remains focusable during update');
      }
      const positionIndex = options.reject || options.recover ? 5 : 4;
      assert(result.trace.every(row => Math.abs(row[positionIndex] - result.trace[0][positionIndex]) <= 1),
        'scroll is stable, including the visible control position when error feedback changes');
      if (options.reject) assert.notEqual(result.value, before.next, 'rejected value was not published');
      else if (before.next !== null) assert.equal(result.value, before.next, 'updated control value');
    }
  };
  const status = '[data-book-qa-workspace-audio-status]';
  await watchChange(global);
  for (const area of [narrator, speaker]) {
    await watchChange(area + ' [data-book-qa-bilingual-pane="meaning"] select', status);
  }
  if (!baseline) {
    const narratorVoice = narrator + ' [data-book-qa-bilingual-pane="meaning"] select';
    await evaluate(`(() => {
      const session = fixtureBook().session, dispatch = session.dispatch;
      session.dispatch = async (...args) => {
        session.dispatch = dispatch;
        await new Promise(resolve => setTimeout(resolve, 95));
        return { ok:false, error:{ code:'INVALID_AUDIO_TARGET', message:'Fixture rejected this save' } };
      };
      return true;
    })()`);
    await watchChange(narratorVoice, '[data-book-qa-workspace-audio-error]', { reject: true });
    await watchChange(narratorVoice, status, { recover: true });
    await watchChange(narratorVoice, status);
    await viewport(390);
    await click(narrator + ' [data-book-qa-bilingual-tab="meaning"]');
    await watchChange(narratorVoice, status);
    await watchChange(narratorVoice, status);
    assert(await evaluate(`document.querySelector(${q(narrator + ' [data-book-qa-bilingual-tab="meaning"]')}).getAttribute('aria-pressed') === 'true'`));
    const persisted = await evaluate(`(() => {
      const snap = fixtureBook().session.getSnapshot();
      const id = fixtureBook().session.getState().view.selection.workspaceId;
      const value = document.querySelector(${q(narratorVoice)}).value;
      return Boolean(value) && JSON.stringify(snap.documents.find(doc => doc.id === id).metadata).includes(value);
    })()`);
    assert(persisted, 'scope edits reached the native persisted snapshot');
    await viewport(1440);
  }
  await click('[data-book-qa-inline-standard-cards-toggle]');
  const card = '[aria-label="Card Audio channels"]';
  await watchChange(card + ' [data-book-qa-bilingual-pane="meaning"] select');
  await watchChange('[data-book-qa-card-apply]', '[data-book-qa-cards-status]', { apply: true });
  await click('[data-book-qa-studio-tab="library"]');
  await click('[data-book-qa-pkg-create-current]');
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-name-input]'))", 'create name');
  await evaluate("setControlValue(document.querySelector('[data-book-qa-pkg-name-input]'), 'HF2'); true");
  await click('[data-book-qa-pkg-form-submit]');
  const verifiedCoverage = "[data-book-qa-pkg-exact-coverage]:not([aria-busy=true] *)";
  await wait(`document.querySelector(${q(verifiedCoverage)})?.textContent.includes('0/')`, 'initial package coverage');
  const packageName = '[data-book-qa-pkg-edit-name]';
  if (!baseline) {
    await click('[data-book-qa-pkg-edit-btn]');
    await wait(`Boolean(document.querySelector(${q(packageName)}))`, 'package draft name');
    await evaluate(`setControlValue(document.querySelector(${q(packageName)}), 'HF2 unsaved'); true`);
    await wait("document.querySelector('[data-book-qa-audio-studio]').dataset.bookQaPackagesDirty === 'true'", 'dirty package draft');
  }
  await evaluate(`(() => {
    const selector = '[data-book-qa-pkg-exact-coverage]', original = document.querySelector(selector);
    window.hf2CoverageRemoved = false;
    const watch = new MutationObserver(() => { if (document.querySelector(selector) !== original) hf2CoverageRemoved = true; });
    watch.observe(document.querySelector(${q(scroll)}), { childList: true, subtree: true });
    window.hf2CoverageResult = () => { watch.disconnect(); return hf2CoverageRemoved; };
    return true;
  })()`);
  await click('[data-book-qa-pkg-activate-btn]');
  await wait("document.querySelector('[data-book-qa-studio-package-select]').value", 'package activated');
  if (!baseline) {
    await evaluate(`(() => {
      const select = document.querySelector('[data-book-qa-studio-package-select]');
      const id = select.value;
      select.focus({preventScroll:true});
      setControlValue(select, '');
      setControlValue(select, id);
      return true;
    })()`);
    assert.equal(await evaluate(`document.querySelector(${q(packageName)}).value`), 'HF2 unsaved');
    assert(await evaluate("document.activeElement.matches('[data-book-qa-studio-package-select]')"));
  }
  await wait(`document.querySelector(${q(verifiedCoverage)})?.textContent.includes('0/')`, 'current coverage after package activation');
  const removed = await evaluate('hf2CoverageResult()');
  console.log('Package verification replaced coverage summary:', removed);
  if (!baseline) assert.equal(removed, false);
}
