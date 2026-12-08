import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = process.env.PROLINGO_QA_ORIGIN || 'http://127.0.0.1:5173';
const library = `prolingo_text_library_d3b_qa_a5c_${Date.now()}`;
const targetUrl = `${origin}/?qa=book-qa&db=${library}`;

const profile = await mkdtemp(join(tmpdir(), 'prolingo-a5c-'));
const browser = spawn(
  process.env.P15_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0',
    '--autoplay-policy=no-user-gesture-required', '--window-size=1440,900',
    '--user-data-dir=' + profile, 'about:blank'
  ],
  { windowsHide: true, stdio: 'ignore' }
);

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

  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__a5cErrors = [];
      window.addEventListener('error', e => window.__a5cErrors.push(String(e.message || e.error)));
      window.addEventListener('unhandledrejection', e => window.__a5cErrors.push(String(e.reason)));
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
              }, 4000);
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
            }, 5000);
          }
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
  await wait(`Boolean(document.querySelector('[data-text-structured-player]'))`, 'Book QA workspace loaded');
  await evaluate(`document.querySelector('[data-text-main-reader-option="shared"]')?.click(); true`);
  await wait(`Boolean(document.querySelector('[data-book-reader-main-toolbar]'))`, 'Shared Book Reader mounted');

  // =========================================================================
  // 1. Full Structured vs Full Clear + Central Card Audio Settings + Session Continuity
  // =========================================================================
  await evaluate(`document.querySelector('[data-book-reader-main-toolbar] [data-shared-reader-mode-option="full"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-book-page="true"]'))`, 'Full Book Page mounted');

  const structuredCheck = await evaluate(`(() => {
    const page = document.querySelector('[data-shared-book-page="true"]');
    return {
      presentation: page.getAttribute('data-shared-full-presentation'),
      roleBadges: page.querySelectorAll('[data-shared-card-role-label]').length,
      perCardPlay: page.querySelectorAll('[data-shared-card-play="true"]').length,
      centralAudioBtn: Boolean(page.querySelector('[data-shared-central-card-audio-toggle="true"]')),
      clearPlayGroup: Boolean(page.querySelector('[data-shared-full-clear-play-group="true"]'))
    };
  })()`);
  assert.equal(structuredCheck.presentation, 'structured');
  assert(structuredCheck.roleBadges >= 3, JSON.stringify(structuredCheck));
  assert(structuredCheck.perCardPlay >= 3, JSON.stringify(structuredCheck));
  assert.equal(structuredCheck.centralAudioBtn, true, 'Central Card Audio Settings required in Full Structured');
  assert.equal(structuredCheck.clearPlayGroup, false);

  // Open Central Card Audio Settings panel and verify authored Card list
  await evaluate(`document.querySelector('[data-shared-central-card-audio-toggle="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-central-card-audio-panel="true"]'))`, 'Central Card Audio panel open');
  const centralCount = await evaluate(`document.querySelectorAll('[data-shared-central-card-audio-item]').length`);
  assert(centralCount >= 3, `Expected authored Cards in central manager, got ${centralCount}`);
  await evaluate(`document.querySelector('[data-shared-central-card-audio-toggle="true"]').click(); true`);

  // Switch to Full Clear
  await evaluate(`document.querySelector('[data-shared-full-presentation-option="clear"]').click(); true`);
  await wait(`document.querySelector('[data-shared-book-page="true"]')?.getAttribute('data-shared-full-presentation') === 'clear'`, 'Switched to Full Clear');

  const clearCheck = await evaluate(`(() => {
    const page = document.querySelector('[data-shared-book-page="true"]');
    return {
      presentation: page.getAttribute('data-shared-full-presentation'),
      roleBadges: page.querySelectorAll('[data-shared-card-role-label]').length,
      perCardPlay: page.querySelectorAll('[data-shared-card-play="true"]').length,
      unitPlayButtons: page.querySelectorAll('[data-shared-unit-play]').length,
      sceneCastBars: page.querySelectorAll('[data-shared-scene-cast]').length,
      centralAudioBtn: Boolean(page.querySelector('[data-shared-central-card-audio-toggle="true"]')),
      clearPlayGroup: Boolean(page.querySelector('[data-shared-full-clear-play-group="true"]')),
      hasEnPlay: Boolean(page.querySelector('[data-shared-workspace-play-channel="text"]')),
      hasIdPlay: Boolean(page.querySelector('[data-shared-workspace-play-channel="meaning"]')),
      hasAllPlay: Boolean(page.querySelector('[data-shared-workspace-play="true"]'))
    };
  })()`);
  assert.equal(clearCheck.presentation, 'clear');
  assert.equal(clearCheck.roleBadges, 0, 'Full Clear must not repeat P/C card badges');
  assert.equal(clearCheck.perCardPlay, 0, 'Full Clear must not repeat per-Card play groups');
  assert.equal(clearCheck.unitPlayButtons, 0, 'Full Clear must not show per-Unit play buttons');
  assert.equal(clearCheck.sceneCastBars, 0, 'Full Clear must not show scene cast bars');
  assert.equal(clearCheck.centralAudioBtn, true, 'Central Card Audio Settings required in Full Clear');
  assert.equal(clearCheck.clearPlayGroup, true, 'One top Workspace EN/ID/Play group required in Full Clear');
  assert(clearCheck.hasEnPlay && clearCheck.hasIdPlay && clearCheck.hasAllPlay, JSON.stringify(clearCheck));
  console.log('PASS 1a: Full Structured vs Full Clear layout & Central Card Audio Settings (' + centralCount + ' Cards)');

  // Start Workspace EN playback from Full Clear top group -> switch Clear -> Structured -> Clear without resetting playback!
  await evaluate(`document.querySelector('[data-shared-workspace-play-channel="text"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-card-status-pill="true"]') || window.speechSynthesis?.speaking)`, 'Full Clear playback started');
  await delay(150);
  const mediaBeforeSwitch = await evaluate(`({ speaking: window.speechSynthesis.speaking, media: document.querySelector('[data-player-media-label]')?.dataset.playerMediaLabel || '' })`);
  await evaluate(`document.querySelector('[data-shared-full-presentation-option="structured"]').click(); true`);
  await delay(120);
  const afterToStructured = await evaluate(`({ presentation: document.querySelector('[data-shared-book-page="true"]')?.getAttribute('data-shared-full-presentation'), speaking: window.speechSynthesis.speaking, pill: Boolean(document.querySelector('[data-shared-card-status-pill="true"]')) })`);
  assert.equal(afterToStructured.presentation, 'structured');
  assert.equal(afterToStructured.speaking, true, 'Switching Clear -> Structured must NOT reset active audio');
  await evaluate(`document.querySelector('[data-shared-full-presentation-option="clear"]').click(); true`);
  await delay(120);
  const afterBackToClear = await evaluate(`({ presentation: document.querySelector('[data-shared-book-page="true"]')?.getAttribute('data-shared-full-presentation'), speaking: window.speechSynthesis.speaking })`);
  assert.equal(afterBackToClear.presentation, 'clear');
  assert.equal(afterBackToClear.speaking, true, 'Switching Structured -> Clear must NOT reset active audio');
  await evaluate(`document.querySelector('[data-global-player] [aria-label="Stop playback"]')?.click(); true`);
  await delay(150);
  console.log('PASS 1b: Switching Full Structured <-> Full Clear preserves active playback session; actual media: ' + JSON.stringify(mediaBeforeSwitch.media));

  // =========================================================================
  // 2. Fit Container vs Comfortable Width, Notebook Guide Lines, Contextual Inspection
  // =========================================================================
  const fitWidth = await evaluate(`(() => {
    const body = document.querySelector('[data-shared-reading-body="true"]');
    return {
      attr: body?.getAttribute('data-shared-reading-width'),
      width: Math.round(body?.getBoundingClientRect().width || 0)
    };
  })()`);
  assert.equal(fitWidth.attr, 'fit');

  await evaluate(`document.querySelector('[data-shared-reading-settings-toggle="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-appearance-width="comfortable"]'))`, 'Reading Width controls open');
  await evaluate(`document.querySelector('[data-shared-appearance-width="comfortable"]').click(); true`);
  await delay(120);
  const comfortableWidth = await evaluate(`(() => {
    const body = document.querySelector('[data-shared-reading-body="true"]');
    return {
      attr: body?.getAttribute('data-shared-reading-width'),
      width: Math.round(body?.getBoundingClientRect().width || 0)
    };
  })()`);
  assert.equal(comfortableWidth.attr, 'comfortable');
  assert(fitWidth.width > comfortableWidth.width, `Fit Container (${fitWidth.width}px) should exceed Comfortable (${comfortableWidth.width}px) on 1440px desktop`);
  await evaluate(`document.querySelector('[data-shared-appearance-width="fit"]').click(); true`);
  await delay(80);
  console.log('PASS 2a: Reading Width Fit Container (' + fitWidth.width + 'px) vs Comfortable (' + comfortableWidth.width + 'px)');

  // Bilingual EN-ID -> Notebook Guide Lines toggle independence
  await evaluate(`document.querySelector('[data-book-reader-main-toolbar] [data-shared-reading-language-option="en-id"]').click(); true`);
  await delay(100);
  await evaluate(`document.querySelector('[data-shared-bilingual-style-option="notebook"]')?.click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-notebook-guides-option="true"]'))`, 'Notebook Guide Lines toggle visible');
  const guidesToggle = await evaluate(`(() => {
    const cb = document.querySelector('[data-shared-notebook-guides-option="true"]');
    const before = document.querySelector('[data-shared-notebook-guides]')?.getAttribute('data-shared-notebook-guides');
    cb.click();
    return { before };
  })()`);
  await delay(120);
  const guidesAfter = await evaluate(`document.querySelector('[data-shared-notebook-guides]')?.getAttribute('data-shared-notebook-guides')`);
  assert.notEqual(guidesAfter, guidesToggle.before, 'Notebook Guide Lines should toggle cleanly');
  console.log('PASS 2b: Notebook Guide Lines independent toggle (' + guidesToggle.before + ' -> ' + guidesAfter + ')');

  // Contextual inspection MUST NOT start playback
  await evaluate(`document.querySelector('[data-shared-bilingual-style-option="contextual"]')?.click(); true`);
  await delay(120);
  await evaluate(`document.querySelector('[data-shared-reading-settings-toggle="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-contextual-select]'))`, 'Contextual inspect button visible');
  await evaluate(`document.querySelector('[data-shared-contextual-select]').click(); true`);
  await delay(180);
  const contextualCheck = await evaluate(`({
    panelOpen: Boolean(document.querySelector('[data-shared-contextual-panel]')),
    speaking: window.speechSynthesis.speaking
  })`);
  assert.equal(contextualCheck.panelOpen, true, 'Contextual translation panel should open on inspect click');
  assert.equal(contextualCheck.speaking, false, 'Contextual inspection must NOT start playback');
  console.log('PASS 2c: Contextual translation inspection opens without starting playback');

  // =========================================================================
  // 3. Segment Study Box: One per Card, Selected Edge EN blue / ID purple, Playing BG, Paired Underline, Pause
  // =========================================================================
  await evaluate(`document.querySelector('[data-book-reader-main-toolbar] [data-shared-reader-mode-option="segment"]').click(); true`);
  await delay(180);
  await evaluate(`[...document.querySelectorAll('button[aria-label="Expand card"]')].forEach(b => b.click()); true`);
  await wait(`Boolean(document.querySelector('[data-shared-segment-study-box]'))`, 'Segment Study Box mounted');

  const studyCountCheck = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-shared-card-expanded="true"]')];
    const perCardBoxes = cards.map(c => c.querySelectorAll('[data-shared-segment-study-box]').length);
    return { cards: cards.length, perCardBoxes };
  })()`);
  assert(studyCountCheck.cards >= 1 && studyCountCheck.perCardBoxes.every(n => n === 1), `Exactly one Study Box per expanded Card: ${JSON.stringify(studyCountCheck)}`);

  // Ensure Tap to Play is OFF so clicking EN/ID blocks selects edge only
  await evaluate(`(() => {
    const tap = [...document.querySelectorAll('[data-book-interaction] label')]
      .find(l => /tap/i.test(l.textContent || ''))?.querySelector('input');
    if (tap && tap.checked) tap.click();
    return true;
  })()`);
  await delay(80);
  await evaluate(`document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="text"]').click(); true`);
  await delay(80);
  const enSelectedEdge = await evaluate(`document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="text"]')?.getAttribute('data-study-box-selected-edge')`);
  assert.equal(enSelectedEdge, 'text', 'EN channel block should show selected blue edge');
  await evaluate(`document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="meaning"]').click(); true`);
  await delay(80);
  const idSelectedEdge = await evaluate(`document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="meaning"]')?.getAttribute('data-study-box-selected-edge')`);
  assert.equal(idSelectedEdge, 'meaning', 'ID channel block should show selected purple edge');
  assert.equal(await evaluate(`window.speechSynthesis.speaking`), false, 'Selection with Tap OFF must not play audio');

  // Play EN -> EN playing background + ID paired underline -> Pause -> Pause state
  await evaluate(`document.querySelector('[data-shared-segment-study-box] [data-study-box-action="play-en"]').click(); true`);
  await wait(`document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="text"]')?.getAttribute('data-study-box-channel-state') === 'playing'`, 'Study Box EN playing');
  const playingAndPaired = await evaluate(`({
    enState: document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="text"]')?.getAttribute('data-study-box-channel-state'),
    idPaired: document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="meaning"]')?.getAttribute('data-study-box-paired')
  })`);
  assert.equal(playingAndPaired.enState, 'playing');
  assert.equal(playingAndPaired.idPaired, 'true', 'Sibling ID channel should show paired underline while EN plays');

  await evaluate(`document.querySelector('[data-global-player] [aria-label="Pause playback"]')?.click(); true`);
  await wait(`document.querySelector('[data-shared-segment-study-box] [data-study-box-channel="text"]')?.getAttribute('data-study-box-channel-state') === 'paused'`, 'Study Box EN paused');
  await evaluate(`document.querySelector('[data-global-player] [aria-label="Stop playback"]')?.click(); true`);
  await delay(150);
  console.log('PASS 3: Segment Study Box (1 per Card, EN blue / ID purple edge, playing BG, paired underline, pause state)');

  // =========================================================================
  // 4. Mobile 390×844 Responsive Check (Full Clear & Segment Study Box)
  // =========================================================================
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await delay(300);
  const mobileSegment = await evaluate(`({ w: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth })`);
  assert(mobileSegment.sw <= 391, `Mobile Segment overflow: ${JSON.stringify(mobileSegment)}`);

  await evaluate(`document.querySelector('[data-book-reader-main-toolbar] [data-shared-reader-mode-option="full"]').click(); true`);
  await delay(250);
  const mobileClear = await evaluate(`({
    w: document.documentElement.clientWidth,
    sw: document.documentElement.scrollWidth,
    presentation: document.querySelector('[data-shared-book-page="true"]')?.getAttribute('data-shared-full-presentation'),
    clearPlayGroup: Boolean(document.querySelector('[data-shared-full-clear-play-group="true"]')),
    centralAudio: Boolean(document.querySelector('[data-shared-central-card-audio-toggle="true"]'))
  })`);
  assert(mobileClear.sw <= 391 && mobileClear.presentation === 'clear' && mobileClear.clearPlayGroup && mobileClear.centralAudio,
    `Mobile Full Clear check failed: ${JSON.stringify(mobileClear)}`);
  console.log('PASS 4: Mobile 390×844 Full Clear & Segment Study Box (zero overflow, all controls reachable)');

  console.log('ALL A5-C BROWSER CHECKS PASSED');
} catch (err) {
  try {
    const diag = await evaluate(`({ url: location.href, errors: window.__a5cErrors || [], text: document.body?.innerText?.slice(0, 400) || '' })`);
    console.error('DIAG:', JSON.stringify(diag));
  } catch {}
  throw err;
} finally {
  try { socket?.close(); } catch {}
  try { browser.kill(); } catch {}
}
