import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = process.env.PROLINGO_QA_ORIGIN || 'http://127.0.0.1:5173';
const library = `prolingo_text_library_d3b_qa_a5b_${Date.now()}`;
const targetUrl = `${origin}/?qa=book-qa&db=${library}`;

const profile = await mkdtemp(join(tmpdir(), 'prolingo-a5b-'));
const browser = spawn(
  process.env.P15_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0',
    '--autoplay-policy=no-user-gesture-required', '--window-size=1440,900',
    '--user-data-dir=' + profile, 'about:blank'
  ],
  { windowsHide: true, stdio: 'ignore' }
);

const hotfix = process.argv.includes('--hf1');
let socket;
let evaluate;
const poll = async (read, label, ms = 25000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const result = await read();
    if (result) return result;
    await delay(80);
  }
  throw new Error('Timed out: ' + label);
};

try {
  const port = await poll(async () => {
    try { return (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split(/\s+/u)[0]; }
    catch { return null; }
  }, 'Edge DevTools');

  const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then(r => r.json());
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data }) => {
    const reply = JSON.parse(data);
    const done = pending.get(reply.id);
    if (done) { pending.delete(reply.id); done(reply); }
  });

  const call = async (method, params = {}) => {
    const id = ++seq;
    const reply = await new Promise(resolve => {
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
    if (reply.error) throw new Error(reply.error.message);
    return reply.result;
  };

  evaluate = async expression => {
    const reply = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) {
      throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
    }
    return reply.result.value;
  };
  const wait = (expr, label, ms = 25000) => poll(() => evaluate(expr), label, ms);

  const drag = async (x1, y1, x2, y2, steps = 10) => {
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1, y: y1 });
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 });
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      await call('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: Math.round(x1 + (x2 - x1) * t),
        y: Math.round(y1 + (y2 - y1) * t),
        buttons: 1
      });
      await delay(18);
    }
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 });
    await delay(350);
  };

  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__a5bErrors = [];
      window.addEventListener('error', e => window.__a5bErrors.push(String(e.message || e.error)));
      window.addEventListener('unhandledrejection', e => window.__a5bErrors.push(String(e.reason)));
      (() => {
        const voices = [
          { name: 'Microsoft Ava Online (Natural) - English (United States)', lang: 'en-US', default: true, localService: false, voiceURI: 'ava' },
          { name: 'Microsoft Gadis Online (Natural) - Indonesian (Indonesia)', lang: 'id-ID', default: false, localService: false, voiceURI: 'gadis' }
        ];
        const synth = {
          speaking: false,
          paused: false,
          pending: false,
          _timer: null,
          _utter: null,
          getVoices: () => voices,
          addEventListener: () => {},
          removeEventListener: () => {},
          cancel() {
            window.clearTimeout(this._timer);
            this._timer = null;
            this.speaking = false;
            this.paused = false;
            this._utter = null;
          },
          pause() {
            this.paused = true;
            window.clearTimeout(this._timer);
          },
          resume() {
            if (!this.paused) return;
            this.paused = false;
            if (this._utter) {
              const u = this._utter;
              this._timer = window.setTimeout(() => {
                this.speaking = false;
                u.onend?.({});
              }, 3500);
            }
          },
          speak(utterance) {
            this.cancel();
            this._utter = utterance;
            this.speaking = true;
            this.paused = false;
            window.setTimeout(() => utterance.onstart?.({}), 20);
            this._timer = window.setTimeout(() => {
              this.speaking = false;
              utterance.onend?.({});
            }, ${hotfix ? 60000 : 4000});
          }
        };
        window.__a5bFinishStep = () => {
          const utterance = synth._utter;
          if (!utterance || !synth.speaking) throw new Error('No active fixture utterance');
          synth.cancel();
          utterance.onend?.({});
        };
        try {
          window.SpeechSynthesisUtterance = class {
            constructor(text = '') {
              this.text = String(text ?? '');
              this.lang = '';
              this.voice = null;
              this.rate = 1;
              this.pitch = 1;
              this.volume = 1;
            }
          };
          Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => synth });
        } catch {}
      })();
    `
  });

  await call('Page.navigate', { url: targetUrl });
  await wait(`Boolean(document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]'))`, 'Book QA opt-in');
  await evaluate(`(() => {
    const input = document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]');
    if (!input.checked) input.click();
    return true;
  })()`);
  await wait(`[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Initialize A2 demo library' && !b.disabled)`, 'Initialize A2 button');
  await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Initialize A2 demo library').click(); true`);
  await wait(`Boolean(document.querySelector('[data-text-structured-player]'))`, 'Book QA workspace player mounted', 25000);
  await evaluate(`(() => {
    const sharedBtn = document.querySelector('[data-text-main-reader-option="shared"]');
    if (sharedBtn) sharedBtn.click();
    return true;
  })()`);

  if (hotfix) {
    await checkFocusLifecycle({ call, wait, drag });
  } else {
  // =========================================================================
  // PHASE 1: Isolated React + Swiper 14.4.0 Prototype Verification (0/1/2/3/5 Units)
  // =========================================================================
  const protoResult = await evaluate(`(async () => {
    const findDep = name => performance.getEntriesByType('resource').map(r => r.name).find(u => u.includes('/node_modules/.vite/deps/' + name));
    const React = (await import(findDep('react.js'))).default;
    const reactDomMod = await import(findDep('react-dom_client.js'));
    const createRoot = reactDomMod.createRoot || reactDomMod.default?.createRoot;
    const { SharedNestedFocusCarousel } = await import('/src/components/text/presentation/SharedFocusCarousel.jsx');

    const host = document.createElement('div');
    host.id = 'a5b-proto-host';
    host.style.cssText = 'position:fixed;inset:40px auto auto 40px;width:760px;z-index:99999;background:#fff;padding:16px;border:2px solid #6366f1;border-radius:16px;';
    document.body.appendChild(host);
    const root = createRoot(host);

    const makeUnits = count => Array.from({ length: count }, (_, i) => ({
      id: 'u-' + (i + 1),
      viewKey: 'unit-vk-' + (i + 1),
      kind: 'section',
      title: 'Section ' + (i + 1),
      segments: [
        { id: 'seg-' + (i + 1) + '-1', text: 'Unit ' + (i + 1) + ' first sentence.', meaning: 'Kalimat pertama unit ' + (i + 1) + '.' },
        { id: 'seg-' + (i + 1) + '-2', text: 'Unit ' + (i + 1) + ' second sentence.', meaning: 'Kalimat kedua unit ' + (i + 1) + '.' }
      ]
    }));

    const renderCase = async ({ count, orientation, selectedIndex }) => {
      const units = makeUnits(count);
      const selected = units[selectedIndex] || null;
      const card = { id: 'proto-card', blockType: 'paragraph', title: 'Proto Card', units };
      root.render(React.createElement(SharedNestedFocusCarousel, {
        orientation,
        card,
        units,
        bilingualLayout: 'interlinear',
        selection: {
          selectedUnitIndex: selectedIndex,
          selectedUnitViewKey: selected?.viewKey || null,
          audibleUnitViewKey: null,
          isCardPrecisionPlaying: false
        },
        onSelectUnit: () => {},
        onPlaySegment: () => {},
        renderUnitHeader: ({ unit, unitIndex, totalUnits }) => React.createElement('span', null, (unit.title || 'U') + ' (' + (unitIndex + 1) + '/' + totalUnits + ')')
      }));
      await new Promise(r => setTimeout(r, 380));
      const shell = host.querySelector('[data-shared-focus-carousel="true"]');
      const slides = [...host.querySelectorAll('.swiper-slide')];
      const visibleSlides = slides.filter(s => getComputedStyle(s).visibility !== 'hidden' && Number.parseFloat(getComputedStyle(s.querySelector('.prolingo-focus-slide-inner'))?.opacity || '1') > 0.05);
      const activeSlide = slides[selectedIndex] || null;
      const swiperEl = host.querySelector('.swiper');
      let centerDeltaPx = null;
      if (activeSlide && swiperEl) {
        const sr = swiperEl.getBoundingClientRect();
        const ar = activeSlide.getBoundingClientRect();
        centerDeltaPx = orientation === 'vertical-focus'
          ? Math.round(Math.abs((ar.top + ar.height / 2) - (sr.top + sr.height / 2)))
          : Math.round(Math.abs((ar.left + ar.width / 2) - (sr.left + sr.width / 2)));
      }
      const neighborTransforms = slides
        .filter((_, idx) => Math.abs(idx - selectedIndex) === 1)
        .map(s => s.querySelector('.prolingo-focus-slide-inner')?.style.transform || '');
      const hiddenSlots = slides
        .filter((_, idx) => Math.abs(idx - selectedIndex) > 1)
        .map(s => ({
          slot: s.getAttribute('data-shared-focus-slot'),
          visibility: s.style.visibility,
          inert: s.hasAttribute('inert'),
          opacity: Number.parseFloat(s.querySelector('.prolingo-focus-slide-inner')?.style.opacity || '1')
        }));
      const uniqueIds = new Set(slides.map(s => s.getAttribute('data-shared-part-slide')));
      return {
        count,
        orientation,
        selectedIndex,
        empty: shell?.getAttribute('data-shared-focus-empty') === 'true',
        singleUnit: shell?.getAttribute('data-shared-focus-single-unit') === 'true',
        emptyEdgeSlots: shell?.getAttribute('data-shared-focus-slot-empty'),
        totalSlides: slides.length,
        uniqueSlideIds: uniqueIds.size,
        visibleCount: visibleSlides.length,
        centerDeltaPx,
        neighborTransforms,
        hiddenSlots
      };
    };

    const cases = [];
    for (const orientation of ['horizontal-focus', 'vertical-focus']) {
      cases.push(await renderCase({ count: 0, orientation, selectedIndex: 0 }));
      cases.push(await renderCase({ count: 1, orientation, selectedIndex: 0 }));
      cases.push(await renderCase({ count: 2, orientation, selectedIndex: 0 }));
      cases.push(await renderCase({ count: 2, orientation, selectedIndex: 1 }));
      cases.push(await renderCase({ count: 3, orientation, selectedIndex: 1 }));
      cases.push(await renderCase({ count: 5, orientation, selectedIndex: 2 }));
    }

    root.unmount();
    host.remove();
    return cases;
  })()`);

  for (const c of protoResult) {
    assert.equal(c.totalSlides, c.count, `No duplicated/wrapped slides for ${c.orientation} count=${c.count}`);
    assert.equal(c.uniqueSlideIds, c.count, `Unique slide IDs for ${c.orientation} count=${c.count}`);
    if (c.count === 0) {
      assert.equal(c.empty, true);
      assert.equal(c.emptyEdgeSlots, 'all');
    } else if (c.count === 1) {
      assert.equal(c.singleUnit, true);
      assert.equal(c.emptyEdgeSlots, 'both');
      assert.equal(c.visibleCount, 1);
      assert(c.centerDeltaPx <= 6, `Single unit centered (${c.orientation}): delta=${c.centerDeltaPx}`);
    } else if (c.count === 2) {
      assert.equal(c.visibleCount, 2);
      assert.equal(c.emptyEdgeSlots, c.selectedIndex === 0 ? 'previous' : 'next');
      assert(c.centerDeltaPx <= 6, `2-unit centered (${c.orientation}): delta=${c.centerDeltaPx}`);
    } else {
      assert.equal(c.visibleCount, 3, `Strict 3 visible slots for ${c.orientation} count=${c.count}`);
      assert.equal(c.emptyEdgeSlots, 'none');
      assert(c.centerDeltaPx <= 6, `Multi-unit centered (${c.orientation}): delta=${c.centerDeltaPx}`);
      assert(c.neighborTransforms.every(t => t.includes('scale(') && (t.includes('rotateY(') || t.includes('rotateX('))),
        `3D depth transforms present: ${JSON.stringify(c.neighborTransforms)}`);
      for (const h of c.hiddenSlots) {
        assert.equal(h.slot, 'hidden');
        assert.equal(h.visibility, 'hidden');
        assert.equal(h.inert, true);
        assert(h.opacity <= 0.01);
      }
    }
  }
  console.log('PASS Phase 1: Isolated React+Swiper prototype (0/1/2/3/5 Units × Horizontal & Vertical)');

  // Reduced motion check via Emulation.setEmulatedMedia
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

  // =========================================================================
  // PHASE 2: Integrated Book QA Reader (Desktop 1440×900)
  // =========================================================================
  await evaluate(`(() => {
    const sharedBtn = document.querySelector('[data-text-main-reader-option="shared"]');
    if (sharedBtn) sharedBtn.click();
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-book-reader-main-toolbar]'))`, 'Shared Book Reader mounted');
  await evaluate(`document.querySelector('[data-book-reader-main-toolbar] [data-shared-reader-mode-option="focus"]').click(); true`);
  await delay(200);
  await evaluate(`[...document.querySelectorAll('button[aria-label="Expand card"]')].forEach(b => b.click()); true`);
  await wait(`Boolean(document.querySelector('[data-shared-focus-carousel="true"]'))`, 'Focus mode carousel mounted');

  // Verify reduced motion flag is active on integrated carousel, then restore normal motion
  const reducedMotionActive = await evaluate(`document.querySelector('[data-shared-focus-carousel="true"]')?.getAttribute('data-shared-focus-reduced-motion')`);
  assert.equal(reducedMotionActive, 'true', 'Reduced motion should be reflected on Focus carousel');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await delay(150);
  const normalMotionActive = await evaluate(`document.querySelector('[data-shared-focus-carousel="true"]')?.getAttribute('data-shared-focus-reduced-motion')`);
  assert.equal(normalMotionActive, 'false', 'Normal motion should be restored');
  console.log('PASS Phase 2a: prefers-reduced-motion live toggle');

  // Inspect both Vertical Focus (default) and Horizontal Focus geometry on Desktop 1440×900
  const measureIntegratedFocus = async expectedOrientation => {
    await wait(`document.querySelector('[data-shared-focus-carousel="true"]')?.getAttribute('data-shared-focus-orientation') === ${JSON.stringify(expectedOrientation)}`, `Orientation ${expectedOrientation}`);
    await delay(220);
    return evaluate(`(() => {
      const carousels = [...document.querySelectorAll('[data-shared-focus-carousel="true"]')];
      const details = carousels.map(shell => {
        const swiper = shell.querySelector('.swiper');
        const slides = [...shell.querySelectorAll('.swiper-slide')];
        const active = shell.querySelector('.swiper-slide[data-shared-part-active="true"]');
        const visible = slides.filter(s => getComputedStyle(s).visibility !== 'hidden' && Number.parseFloat(getComputedStyle(s.querySelector('.prolingo-focus-slide-inner'))?.opacity || '1') > 0.05);
        const sr = swiper?.getBoundingClientRect();
        const ar = active?.getBoundingClientRect();
        const orientation = shell.getAttribute('data-shared-focus-orientation');
        const centerDeltaPx = (sr && ar)
          ? Math.round(Math.abs(orientation === 'vertical-focus'
              ? ((ar.top + ar.height / 2) - (sr.top + sr.height / 2))
              : ((ar.left + ar.width / 2) - (sr.left + sr.width / 2))))
          : null;
        return {
          orientation,
          totalSlides: slides.length,
          visibleSlides: visible.length,
          singleUnit: shell.getAttribute('data-shared-focus-single-unit') === 'true',
          emptyEdgeSlots: shell.getAttribute('data-shared-focus-slot-empty'),
          centerDeltaPx,
          innerScrollPresent: Boolean(shell.querySelector('[data-shared-focus-inner-scroll="true"]'))
        };
      });
      return {
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        carouselCount: carousels.length,
        details
      };
    })()`);
  };

  // Switch to Horizontal Focus first and verify geometry
  await evaluate(`document.querySelector('[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="horizontal-focus"]').click(); true`);
  const desktopHoriz = await measureIntegratedFocus('horizontal-focus');
  assert(desktopHoriz.carouselCount >= 1 && desktopHoriz.scrollWidth <= desktopHoriz.clientWidth + 1, JSON.stringify(desktopHoriz));
  for (const d of desktopHoriz.details) {
    assert(d.visibleSlides <= 3, `Horizontal visible slides <= 3: ${JSON.stringify(d)}`);
    assert(d.centerDeltaPx !== null && d.centerDeltaPx <= 8, `Horizontal centered: ${JSON.stringify(d)}`);
    assert.equal(d.innerScrollPresent, true);
  }
  console.log('PASS Phase 2b: Desktop 1440px Horizontal Focus geometry ' + JSON.stringify(desktopHoriz));

  // Real mouse drag across focused slide -> changes Unit, MUST NOT trigger Tap to Play!
  const dragSetup = await evaluate(`(() => {
    const multiShell = [...document.querySelectorAll('[data-shared-focus-carousel="true"]')]
      .find(el => el.querySelectorAll('.swiper-slide').length >= 2);
    if (!multiShell) return null;
    multiShell.scrollIntoView({ block: 'center', behavior: 'instant' });
    const active = multiShell.querySelector('.swiper-slide[data-shared-part-active="true"]');
    const beforeKey = active?.getAttribute('data-shared-part-slide');
    const r = active.getBoundingClientRect();
    return {
      beforeKey,
      x1: Math.round(r.left + r.width * 0.72),
      y1: Math.round(r.top + Math.min(80, r.height * 0.45)),
      x2: Math.round(r.left + r.width * 0.12),
      y2: Math.round(r.top + Math.min(80, r.height * 0.45))
    };
  })()`);
  assert(dragSetup, 'Expected multi-unit Focus carousel for drag test');
  await delay(120);
  await drag(dragSetup.x1, dragSetup.y1, dragSetup.x2, dragSetup.y2, 12);

  const afterDrag = await evaluate(`(() => {
    const multiShell = [...document.querySelectorAll('[data-shared-focus-carousel="true"]')]
      .find(el => el.querySelectorAll('.swiper-slide').length >= 2);
    const active = multiShell?.querySelector('.swiper-slide[data-shared-part-active="true"]');
    return {
      afterKey: active?.getAttribute('data-shared-part-slide'),
      speaking: window.speechSynthesis?.speaking || false,
      playingPill: Boolean(document.querySelector('[data-shared-card-status-pill="true"]'))
    };
  })()`);
  assert.notEqual(afterDrag.afterKey, dragSetup.beforeKey, `Mouse drag should advance focused Unit: ${JSON.stringify({ dragSetup, afterDrag })}`);
  assert.equal(afterDrag.speaking, false, 'Drag must NOT accidentally trigger Tap to Play');
  assert.equal(afterDrag.playingPill, false, 'Drag must NOT start playback');
  console.log('PASS Phase 2c: Real mouse drag advances Unit without accidental Tap to Play');

  // Passive outer page scroll must never change selected Unit
  await evaluate(`window.scrollBy(0, 260); true`);
  await delay(200);
  const afterOuterScrollKey = await evaluate(`(() => {
    const multiShell = [...document.querySelectorAll('[data-shared-focus-carousel="true"]')]
      .find(el => el.querySelectorAll('.swiper-slide').length >= 2);
    return multiShell?.querySelector('.swiper-slide[data-shared-part-active="true"]')?.getAttribute('data-shared-part-slide');
  })()`);
  assert.equal(afterOuterScrollKey, afterDrag.afterKey, 'Passive outer page scroll must not change selected Unit');
  console.log('PASS Phase 2d: Passive outer page scroll preserves selected Unit');

  // Switch to Vertical Focus and verify geometry + keyboard ArrowDown + long-content inner scroll
  await evaluate(`document.querySelector('[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="vertical-focus"]').click(); true`);
  const desktopVert = await measureIntegratedFocus('vertical-focus');
  assert(desktopVert.carouselCount >= 1 && desktopVert.scrollWidth <= desktopVert.clientWidth + 1, JSON.stringify(desktopVert));
  for (const d of desktopVert.details) {
    assert(d.visibleSlides <= 3, `Vertical visible slides <= 3: ${JSON.stringify(d)}`);
    assert(d.centerDeltaPx !== null && d.centerDeltaPx <= 8, `Vertical centered: ${JSON.stringify(d)}`);
    assert.equal(d.innerScrollPresent, true);
  }
  console.log('PASS Phase 2e: Desktop 1440px Vertical Focus geometry ' + JSON.stringify(desktopVert));

  // Verify inner scroll container handles long content internally without changing Unit
  const innerScrollCheck = await evaluate(`(() => {
    const multiShell = [...document.querySelectorAll('[data-shared-focus-carousel="true"]')]
      .find(el => el.querySelectorAll('.swiper-slide').length >= 2);
    const inner = multiShell?.querySelector('[data-shared-focus-inner-scroll="true"]');
    const beforeKey = multiShell?.querySelector('.swiper-slide[data-shared-part-active="true"]')?.getAttribute('data-shared-part-slide');
    const spacer = document.createElement('div');
    spacer.style.height = '900px';
    spacer.dataset.a5bSpacer = 'true';
    inner.appendChild(spacer);
    const maxScroll = inner.scrollHeight - inner.clientHeight;
    inner.scrollTop = 120;
    const wheelEvt = new WheelEvent('wheel', { deltaY: 60, bubbles: true, cancelable: true });
    inner.dispatchEvent(wheelEvt);
    const afterKey = multiShell?.querySelector('.swiper-slide[data-shared-part-active="true"]')?.getAttribute('data-shared-part-slide');
    const overscroll = getComputedStyle(inner).overscrollBehaviorY;
    const scrolled = inner.scrollTop;
    spacer.remove();
    inner.scrollTop = 0;
    return { maxScroll, scrolled, overscroll, sameUnit: beforeKey === afterKey };
  })()`);
  assert(innerScrollCheck.maxScroll > 100 && innerScrollCheck.scrolled >= 100 && innerScrollCheck.sameUnit && innerScrollCheck.overscroll === 'contain',
    JSON.stringify(innerScrollCheck));
  console.log('PASS Phase 2f: Long-content inner scroll bounded with overscroll-behavior: contain');

  // =========================================================================
  // PHASE 3: Playback Independence, Follow ON/OFF, One-Shot Return, Pause/Resume, Expanded Sentence List
  // =========================================================================
  // Start playback directly on a multi-unit Card (click its EN channel button or tap its first sentence)
  await evaluate(`(() => {
    const multiShell = [...document.querySelectorAll('[data-shared-focus-carousel="true"]')]
      .find(el => el.querySelectorAll('.swiper-slide').length >= 2);
    const cardEl = multiShell?.closest('[data-shared-card-id], [data-text-player-card]');
    const firstSeg = multiShell?.querySelector('.swiper-slide[data-shared-part-active="true"] [data-text-player-segment]');
    const enBtn = cardEl?.querySelector('[data-shared-card-play-channel="text"]');
    if (firstSeg) firstSeg.click();
    else if (enBtn) enBtn.click();
    else document.querySelector('[data-global-player] [aria-label="Start playback"]')?.click();
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-shared-card-status-pill="true"]'))`, 'Multi-unit Card playback started');
  await delay(250);

  // Verify Pause does not move Reader; Resume does not jump unnecessarily
  const beforePause = await evaluate(`({ scrollY: Math.round(window.scrollY), activeKey: document.querySelector('[data-shared-part-active="true"]')?.getAttribute('data-shared-part-slide') })`);
  await evaluate(`document.querySelector('[data-global-player] [aria-label="Pause playback"]')?.click(); true`);
  await delay(250);
  const afterPause = await evaluate(`({ scrollY: Math.round(window.scrollY), activeKey: document.querySelector('[data-shared-part-active="true"]')?.getAttribute('data-shared-part-slide') })`);
  assert.equal(afterPause.scrollY, beforePause.scrollY, 'Pause must not scroll Reader');
  assert.equal(afterPause.activeKey, beforePause.activeKey, 'Pause must not change Reader selection');

  await evaluate(`document.querySelector('[data-global-player] [aria-label="Resume playback"]')?.click(); true`);
  await delay(250);
  const afterResume = await evaluate(`({ scrollY: Math.round(window.scrollY) })`);
  assert(Math.abs(afterResume.scrollY - afterPause.scrollY) <= 12, `Resume should avoid unnecessary scrolling: ${JSON.stringify({ afterPause, afterResume })}`);
  console.log('PASS Phase 3a: Pause does not move Reader; Resume avoids unnecessary scrolling');

  // Browse away to another Unit on the playing Card -> independent cursor + inline Return to Playing (NO floating button)
  const divergeCheck = await evaluate(`(() => {
    const playingCard = document.querySelector('[data-shared-card-status-pill="true"]')?.closest('[data-shared-card-id], [data-text-player-card]');
    if (!playingCard) return false;
    const nextBtn = playingCard.querySelector('[data-shared-focus-next="true"]:not([disabled])')
      || playingCard.querySelector('[data-shared-focus-prev="true"]:not([disabled])');
    if (nextBtn) nextBtn.click();
    return Boolean(nextBtn);
  })()`);
  assert.equal(divergeCheck, true, 'Expected playing multi-unit Card to allow browsing to adjacent Unit');
  await delay(250);
  const returnCheck = await evaluate(`(() => {
    const returnBtn = document.querySelector('[data-shared-focus-return-to-playing="true"]');
    const floatingReturn = [...document.querySelectorAll('button')].filter(b =>
      /return to playing/i.test(b.textContent || '') && getComputedStyle(b).position === 'fixed'
    );
    return {
      hasInlineReturn: Boolean(returnBtn),
      floatingCount: floatingReturn.length
    };
  })()`);
  assert.equal(returnCheck.floatingCount, 0, 'Must NOT render a floating Return to Playing button');
  assert.equal(returnCheck.hasInlineReturn, true, 'Inline Return to Playing button should appear when browsed away');

  // Toggle Follow OFF, click Return to Playing -> returns one-shot WITHOUT enabling Follow
  await evaluate(`(() => {
    const followInput = [...document.querySelectorAll('[data-book-interaction] label')]
      .find(l => /follow/i.test(l.textContent || ''))?.querySelector('input');
    if (followInput && followInput.checked) followInput.click();
    return true;
  })()`);
  await delay(120);
  await evaluate(`document.querySelector('[data-shared-focus-return-to-playing="true"]')?.click(); true`);
  await delay(250);
  const afterReturn = await evaluate(`(() => {
    const followInput = [...document.querySelectorAll('[data-book-interaction] label')]
      .find(l => /follow/i.test(l.textContent || ''))?.querySelector('input');
    return {
      followStillOff: followInput ? followInput.checked === false : null,
      returnBtnGone: !document.querySelector('[data-shared-focus-return-to-playing="true"]')
    };
  })()`);
  assert.equal(afterReturn.followStillOff, true, 'One-shot Return to Playing must NOT enable Follow');
  assert.equal(afterReturn.returnBtnGone, true, 'One-shot Return should re-align Reader to audible Unit');

  // Re-enable Follow ON, expand Sentence List -> saved Follow stays ON while local auto-scroll is suspended
  await evaluate(`(() => {
    const followInput = [...document.querySelectorAll('[data-book-interaction] label')]
      .find(l => /follow/i.test(l.textContent || ''))?.querySelector('input');
    if (followInput && !followInput.checked) followInput.click();
    return true;
  })()`);
  await delay(100);
  const sentenceExpandCheck = await evaluate(`(() => {
    const toggle = document.querySelector('[data-sentence-list-toggle="true"]');
    if (!toggle) return { skipped: true };
    toggle.click();
    return { clicked: true };
  })()`);
  assert.equal(sentenceExpandCheck.skipped, undefined, 'Expected Sentence List toggle on Paragraph Card');
  await delay(100);
  const afterSentenceExpand = await evaluate(`(() => {
    const toggle = document.querySelector('[data-sentence-list-toggle="true"]');
    const followInput = [...document.querySelectorAll('[data-book-interaction] label')]
      .find(l => /follow/i.test(l.textContent || ''))?.querySelector('input');
    return {
      expanded: toggle?.getAttribute('aria-expanded') === 'true',
      followStillOn: followInput ? followInput.checked === true : true
    };
  })()`);
  assert.equal(afterSentenceExpand.expanded, true, 'Sentence List should expand');
  assert.equal(afterSentenceExpand.followStillOn, true, 'Expanding Sentence List must not mutate saved Follow preference');
  await evaluate(`document.querySelector('[data-sentence-list-toggle="true"]')?.click(); true`);
  await delay(100);
  const afterSentenceCollapse = await evaluate(`document.querySelector('[data-sentence-list-toggle="true"]')?.getAttribute('aria-expanded') === 'false'`);
  assert.equal(afterSentenceCollapse, true, 'Sentence List should collapse');
  console.log('PASS Phase 3b: Independent cursor, one-shot Return (no floating btn), Follow & Sentence List suspension');

  // Stop playback cleanly
  await evaluate(`document.querySelector('[data-global-player] [aria-label="Stop playback"]')?.click(); true`);
  await delay(200);

  // =========================================================================
  // PHASE 4: Mobile 390×844 Responsive Geometry (Horizontal & Vertical Focus)
  // =========================================================================
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await delay(350);

  const mobileVert = await measureIntegratedFocus('vertical-focus');
  assert(mobileVert.scrollWidth <= 391, `Mobile vertical overflow: ${JSON.stringify(mobileVert)}`);
  for (const d of mobileVert.details) {
    assert(d.visibleSlides <= 3, `Mobile vertical visible <= 3: ${JSON.stringify(d)}`);
    assert(d.centerDeltaPx !== null && d.centerDeltaPx <= 10, `Mobile vertical centered: ${JSON.stringify(d)}`);
  }

  await evaluate(`document.querySelector('[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="horizontal-focus"]').click(); true`);
  const mobileHoriz = await measureIntegratedFocus('horizontal-focus');
  assert(mobileHoriz.scrollWidth <= 391, `Mobile horizontal overflow: ${JSON.stringify(mobileHoriz)}`);
  for (const d of mobileHoriz.details) {
    assert(d.visibleSlides <= 3, `Mobile horizontal visible <= 3: ${JSON.stringify(d)}`);
    assert(d.centerDeltaPx !== null && d.centerDeltaPx <= 10, `Mobile horizontal centered: ${JSON.stringify(d)}`);
  }
  console.log('PASS Phase 4: Mobile 390×844 Horizontal & Vertical Focus geometry (zero overflow, centered, <=3 slots)');

  console.log('ALL A5-B BROWSER CHECKS PASSED');
  }
} catch (err) {
  try {
    const diag = await evaluate(`({ url: location.href, errors: window.__a5bErrors || [], text: document.body?.innerText?.slice(0, 500) || '' })`);
    console.error('DIAG:', JSON.stringify(diag));
  } catch {}
  throw err;
} finally {
  try { socket?.close(); } catch {}
  try { browser.kill(); } catch {}
}

async function checkFocusLifecycle({ call, wait, drag }) {
  const q = JSON.stringify;
  const toolbar = '[data-book-reader-main-toolbar]';
  const player = '[data-global-player]';
  const click = selector => evaluate(`(() => {
    const node = document.querySelector(${q(selector)});
    if (!node || node.disabled) throw Error('Unavailable control: ' + ${q(selector)});
    node.click();
    return true;
  })()`);
  const transport = label => click(`${player} [aria-label="${label}"]`);
  const orientation = direction => click(`[data-book-focus-sub-toolbar] [data-shared-focus-orientation-option="${direction}-focus"]`);
  const card = id => `[data-shared-card-id="${id}"]`;
  const track = id => `${card(id)} .prolingo-focus-swiper`;
  const rail = (id, index) => evaluate(`document.querySelectorAll(${q(card(id) + ' [data-shared-focus-rail-item]')})[${index}].click(); true`);
  const centered = (id, index, direction) => wait(`(() => {
    const state = hfGeometry(${q(id)});
    return state && state.index === ${index} && state.selected === ${index}
      && state.direction === ${q(direction)} && state.offset <= 3 && state;
  })()`, `${id} at actual ${direction} Swiper index ${index}`, 4500);

  await wait(`Boolean(document.querySelector(${q(toolbar)}))`, 'Shared Reader');
  await click(`${toolbar} [data-shared-reader-mode-option="focus"]`);
  await wait("Boolean(document.querySelector('[data-book-focus-sub-toolbar]'))", 'Focus toolbar');
  const collapsedCards = await evaluate(`[...document.querySelectorAll('[data-shared-card-id]')].filter(node =>
    node.querySelector('button[aria-label="Expand card"]')).map(node => node.dataset.sharedCardId)`);
  for (const id of collapsedCards) {
    await click(`${card(id)} button[aria-label="Expand card"]`);
    await wait(`Boolean(document.querySelector(${q(track(id))}))`, 'Expanded Focus Card ' + id, 4500);
  }
  await orientation('horizontal');
  await wait("document.querySelectorAll('.prolingo-focus-swiper').length >= 3", 'Book Focus Cards');
  const [first, second, third] = await evaluate(`(() => {
    const props = (selector, key) => {
      const node = document.querySelector(selector);
      let fiber = node[Object.keys(node).find(name => name.startsWith('__reactFiber$'))];
      if (fiber?.alternate) {
        let root = fiber;
        while (root.return) root = root.return;
        if (root.stateNode?.current !== root) fiber = fiber.alternate;
      }
      while (fiber && !Object.hasOwn(fiber.memoizedProps || {}, key)) fiber = fiber.return;
      return fiber?.memoizedProps?.[key];
    };
    window.hfPlaying = () => props('[data-global-player]', 'readPlayer')().nowPlaying;
    window.hfReader = () => document.querySelector('[data-text-structured-player]');
    window.hfList = id => document.querySelector('[data-shared-card-id="' + id + '"] [data-sentence-list-toggle]');
    window.hfGeometry = id => {
      const el = document.querySelector('[data-shared-card-id="' + id + '"] .prolingo-focus-swiper');
      const swiper = el?.swiper;
      if (!swiper || swiper.destroyed) return null;
      const selected = [...swiper.slides].findIndex(slide => slide.dataset.sharedPartActive === 'true');
      const slide = swiper.slides[swiper.activeIndex];
      const root = el.getBoundingClientRect(), rect = slide.getBoundingClientRect();
      const offset = swiper.isVertical()
        ? Math.abs(root.top + root.height / 2 - rect.top - rect.height / 2)
        : Math.abs(root.left + root.width / 2 - rect.left - rect.width / 2);
      return { index: swiper.activeIndex, selected, offset: Math.round(offset * 10) / 10, direction: swiper.params.direction };
    };
    const { blocks } = props('[data-text-structured-player]', 'documentTree');
    return blocks.slice(0, 3).map(block => ({ id: block.id, kind: block.blockType,
      units: block.units.map(unit => ({ id: unit.id, sentences: unit.segments.map(segment => segment.id) })),
      last: block.segments.at(-1).id }));
  })()`);
  assert.deepEqual([first.kind, second.kind, third.kind], ['paragraph', 'conversation', 'paragraph']);

  await centered(first.id, 0, 'horizontal');
  await click(`${card(first.id)} [data-shared-focus-next]`);
  const firstNext = await centered(first.id, 1, 'horizontal');
  await click(`${card(first.id)} [data-shared-focus-prev]`);
  await centered(first.id, 0, 'horizontal');
  await rail(first.id, 1);
  await centered(first.id, 1, 'horizontal');
  await evaluate(`window.hfOldSwiper = document.querySelector(${q(track(first.id))}).swiper; true`);
  await orientation('vertical');
  const remounted = await centered(first.id, 1, 'vertical');
  assert(await evaluate(`hfOldSwiper.destroyed && document.querySelector(${q(track(first.id))}).swiper !== hfOldSwiper`));
  await click(`${card(first.id)} [data-shared-focus-prev]`);
  await centered(first.id, 0, 'vertical');
  await orientation('horizontal');
  await centered(first.id, 0, 'horizontal');
  console.log('PASS HF1 RF01 Next/Previous, rail and orientation remount', JSON.stringify({ firstNext, remounted }));

  const scrollReader = top => evaluate(`hfReader().scrollTo({ top: ${top}, behavior: 'instant' }); true`);
  const focus = selector => evaluate(`document.querySelector(${q(selector)}).focus({ preventScroll: true }); true`);
  const press = async (key, windowsVirtualKeyCode) => {
    for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode });
  };
  const point = (selector, nearTop = false) => evaluate(`(() => {
    const node = document.querySelector(${q(selector)});
    const rect = node.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const top = Math.max(rect.top, 130);
    const bottom = Math.min(rect.bottom, innerHeight - 80);
    const y = Math.round(${nearTop} ? top + 12 : (top + bottom) / 2);
    if (!node.contains(document.elementFromPoint(x, y))) throw Error('Input target is obscured: ' + ${q(selector)});
    return { x, y };
  })()`);
  const wheel = async (selector, deltaX, deltaY, nearTop = false) => {
    const location = await point(selector, nearTop);
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...location });
    await call('Input.dispatchMouseEvent', { type: 'mouseWheel', ...location, deltaX, deltaY });
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1700, deviceScaleFactor: 1, mobile: false });
  await rail(second.id, 0);
  await scrollReader(0);
  await wait(`[...${q([first.id, second.id])}].every(id => {
    const el = document.querySelector('[data-shared-card-id="' + id + '"] .prolingo-focus-swiper');
    const r = el.getBoundingClientRect();
    return r.top >= 0 && r.bottom < innerHeight;
  })`, 'Two carousel tracks simultaneously visible');
  await focus(track(first.id));
  await press('ArrowRight', 39);
  await centered(first.id, 1, 'horizontal');
  await centered(second.id, 0, 'horizontal');
  await focus(track(second.id));
  await press('ArrowRight', 39);
  await centered(second.id, 1, 'horizontal');
  await centered(first.id, 1, 'horizontal');
  await focus(`${toolbar} [data-shared-reader-mode-option="focus"]`);
  await press('ArrowLeft', 37);
  await centered(first.id, 1, 'horizontal');
  await centered(second.id, 1, 'horizontal');

  await wheel(track(first.id), -75, 0);
  await centered(first.id, 0, 'horizontal');
  await centered(second.id, 1, 'horizontal');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await wait('innerHeight === 900 && hfReader().scrollHeight - hfReader().clientHeight >= 170', 'Scrollable Reader at 900 px');
  await scrollReader(0);
  await wheel(card(first.id) + ' [data-shared-focus-nav]', 0, 170, true);
  await wait('hfReader().scrollTop >= 50', 'outer wheel scrolls the Reader', 4500);
  await centered(first.id, 0, 'horizontal');
  await centered(second.id, 1, 'horizontal');

  await orientation('vertical');
  await centered(first.id, 0, 'vertical');
  await evaluate(`(() => {
    const node = document.querySelector(${q(track(first.id) + ' [data-shared-focus-inner-scroll]')});
    const filler = document.createElement('div');
    filler.id = 'hf-scroll-filler';
    filler.style.height = '950px';
    node.append(filler);
    return true;
  })()`);
  const inner = track(first.id) + ' [data-shared-focus-inner-scroll]';
  await scrollReader(250);
  await wheel(inner, 0, 150);
  await wait(`document.querySelector(${q(inner)}).scrollTop >= 50`, 'native wheel scrolls long Unit content');
  await centered(first.id, 0, 'vertical');
  await centered(second.id, 1, 'vertical');
  await evaluate("document.getElementById('hf-scroll-filler').remove(); true");

  await orientation('horizontal');
  await centered(first.id, 0, 'horizontal');
  const dragStart = await point(inner);
  await drag(dragStart.x + 65, dragStart.y, dragStart.x - 210, dragStart.y);
  await centered(first.id, 1, 'horizontal');
  await centered(second.id, 1, 'horizontal');
  assert(await evaluate("document.querySelector('[data-global-player]').dataset.playerPhase === 'idle'"));
  console.log('PASS HF1 RF02 scoped keyboard and wheel on two visible Cards, Reader and inner scrolling, drag without Tap to Play');

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await click('[data-book-open-player-settings]');
  const dialog = '[role="dialog"][aria-label="Book Player Settings"]';
  await wait(`Boolean(document.querySelector(${q(dialog)}))`, 'Book Player Settings');
  await evaluate(`(() => {
    const root = document.querySelector(${q(dialog)});
    const select = [...root.querySelectorAll('label')].find(label => label.firstChild.textContent.trim() === 'Global sequence').querySelector('select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'text-meaning');
    select.dispatchEvent(new Event('change', { bubbles: true }));
    [...root.querySelectorAll('button')].find(node => node.textContent.trim() === 'Close').click();
    return true;
  })()`);
  await wait(`!document.querySelector(${q(dialog)})`, 'Book Player Settings closed');
  await rail(first.id, 0);
  await centered(first.id, 0, 'horizontal');
  const firstSentence = first.units[0].sentences[0];
  const read = (filter, label) => wait(`(() => {
    const p = hfPlaying();
    return p.state === 'playing' && (${filter}) && p;
  })()`, label, 6000);
  const selectSentence = `${card(first.id)} [data-shared-card-segment="${firstSentence}"][data-shared-card-channel="text"]`;
  const follow = '[data-book-interaction] label';
  const setToggle = (label, checked) => evaluate(`(() => {
    const input = [...document.querySelectorAll(${q(follow)})].find(node => node.textContent.trim() === ${q(label)}).querySelector('input');
    if (input.checked !== ${checked}) input.click();
    return true;
  })()`);
  const followOn = () => evaluate(`[...document.querySelectorAll(${q(follow)})].find(node => node.textContent.trim() === 'Follow Playback').querySelector('input').checked`);
  const list = (id, expected) => wait(`hfList(${q(id)})?.getAttribute('aria-expanded') === ${q(String(expected))}`, 'Sentence List state');
  const toggleList = async (id, expected) => {
    await click(`${card(id)} [data-sentence-list-toggle]`);
    await list(id, expected);
  };
  await toggleList(third.id, true);
  await setToggle('Tap to Play', false);
  await click(selectSentence);
  await click('[data-book-selection-from]');
  const initial = await read(`p.segment?.id === ${q(firstSentence)} && p.channel === 'text'`, 'From Here starts EN');

  await setToggle('Follow Playback', false);
  await click(`${card(first.id)} [data-shared-focus-next]`);
  await centered(first.id, 1, 'horizontal');
  await click(`${card(first.id)} [data-shared-focus-return-to-playing]`);
  const returned = await centered(first.id, 0, 'horizontal');
  assert.equal(await followOn(), false);
  await setToggle('Follow Playback', true);
  await toggleList(first.id, true);

  const checkSuspended = async (label, advance) => {
    await scrollReader(0);
    await delay(120);
    const before = await evaluate(`(() => {
      const reader = hfReader();
      const sample = () => ({ reader: reader.scrollTop, window: window.scrollY });
      const before = sample();
      const movement = [];
      const capture = () => movement.push(sample());
      reader.addEventListener('scroll', capture);
      window.addEventListener('scroll', capture);
      window.hfStopScrollTrace = () => {
        reader.removeEventListener('scroll', capture);
        window.removeEventListener('scroll', capture);
        return { movement, after: sample() };
      };
      return before;
    })()`);
    assert.equal(before.reader, 0);
    let trace;
    try {
      await advance();
      await delay(450);
    } finally {
      trace = await evaluate('hfStopScrollTrace()');
    }
    const { movement, after } = trace;
    assert.deepEqual(movement, [], label);
    assert.deepEqual(after, before, label);
    return after;
  };

  const sameCard = await checkSuspended('Expanded active list suppresses EN → ID auto-scroll', async () => {
    await evaluate('__a5bFinishStep(); true');
    await read(`p.segment?.id === ${q(firstSentence)} && p.channel === 'meaning'`, 'ID audio starts');
  });
  const next = async () => {
    const before = await evaluate('hfPlaying().segment?.id ?? hfPlaying().heading?.slot + hfPlaying().card?.id');
    await transport('Next sentence');
    const cursor = await read(`(p.segment?.id ?? p.heading?.slot + p.card?.id) !== ${q(before)}`, 'next authored position');
    assert.equal(cursor.sessionId, initial.sessionId);
    return cursor;
  };
  const advanceTo = async segment => {
    for (let i = 0; i < 25; i += 1) {
      if (await evaluate(`hfPlaying().segment?.id === ${q(segment)}`)) return;
      await next();
    }
    assert.fail('Could not reach ' + segment);
  };
  await checkSuspended('Expanded active list suppresses Unit-transition auto-scroll', async () => {
    await advanceTo(first.units[1].sentences[0]);
    await centered(first.id, 1, 'horizontal');
  });
  assert(await followOn());
  const visibleSentence = id => `(() => {
    const target = document.querySelector(${q(card(id) + ' [data-text-player-segment-active]')});
    if (!target) return false;
    const viewport = hfReader().getBoundingClientRect(), sentence = target.getBoundingClientRect();
    return sentence.top >= viewport.top && sentence.bottom <= viewport.bottom;
  })()`;
  // Move entirely past the active Sentence. Its initial position can already be visible
  // after collapsing the list, which does not require any minimum scroll displacement.
  await scrollReader(await evaluate(`(() => {
    const target = document.querySelector(${q(card(first.id) + ' [data-text-player-segment-active]')});
    return Math.ceil(hfReader().scrollTop + target.getBoundingClientRect().bottom - hfReader().getBoundingClientRect().top + 40);
  })()`));
  await wait(`!${visibleSentence(first.id)}`, 'active Sentence is outside the Reader before collapse');
  await toggleList(first.id, false);
  const collapsed = await wait(`${visibleSentence(first.id)} && { top: hfReader().scrollTop }`, 'collapse reveals the active Sentence');
  await delay(320);
  await toggleList(first.id, true);
  await advanceTo(first.last);
  await scrollReader(0);
  const toClosed = await next();
  assert.equal(toClosed.card?.id, second.id);
  const closedDestination = await wait('hfReader().scrollTop >= 150 && hfReader().scrollTop', 'closed destination follows despite open origin list');
  await delay(320);
  await advanceTo(second.last);
  const openDestination = await checkSuspended('Pre-expanded destination suppresses Reader auto-scroll', async () => {
    const toExpanded = await next();
    assert.equal(toExpanded.card?.id, third.id);
    await list(third.id, true);
  });
  await toggleList(third.id, false);
  const destinationCollapsed = await wait('hfReader().scrollTop >= 150 && hfReader().scrollTop', 'destination collapse restores follow');
  assert(await followOn());
  await transport('Stop playback');
  assert.deepEqual(await evaluate('window.__a5bErrors'), []);
  console.log('PASS HF1 RF01 Follow and one-shot Return agree with Swiper centering', JSON.stringify({ returned, followIndex: 1 }));
  console.log('PASS HF1 RF03 actual scroll, local list suspension and destination policy', JSON.stringify({
    sameCard, collapsed, closedDestination, openDestination, destinationCollapsed, followPreference: true
  }));
}
