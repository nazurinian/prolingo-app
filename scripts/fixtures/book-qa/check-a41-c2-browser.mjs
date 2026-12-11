import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = process.env.PROLINGO_QA_ORIGIN || 'http://127.0.0.1:5173';
const r0Closure = process.argv.includes('--r0-closure');
const r0Owner = process.argv.includes('--r0-owner');
const r0Safety = process.argv.includes('--r0-safety-gate');
const r1Retained = process.argv.includes('--r1-retained-checkpoint');
const r1Management = process.argv.includes('--r1-book-database-management');
const r1Fresh = process.argv.includes('--r1-production-fresh');
const r1Readiness = process.argv.find(arg => ['--r1-preflight-portable', '--r1-preflight-legacy', '--r1-preflight-legacy-db'].includes(arg));
const r1Production = r1Management || r1Retained || r1Fresh || r1Readiness || process.argv.includes('--r1-production');
const r0 = r0Closure || r0Owner || r0Safety || process.argv.includes('--r0-migration');
if ((r0Owner || r0Safety) && origin !== 'http://127.0.0.1:5173') throw Error('R0 rehearsal requires the isolated loopback fixture origin');
if (r1Production && origin !== ((r1Retained || r1Management) ? 'http://127.0.0.1:5194' : 'http://127.0.0.1:5193')) throw Error('R1 verification requires its disposable loopback origin');
const extendedPresetFixture = r0 || ['--final-correction', '--closing-correction', '--global-player-target'].some(flag => process.argv.includes(flag))
  || process.argv.some(arg => /^--f6-(?:c2-(?:[abcd]|hf1)|c3-b(?:-hf1)?|c4|c5-(?:sample|batch)|d1-(?:local|playback)|d2|e-hf[12]-[abcd]|e-hf3-(?:readiness|copy|library)|e-hf4-[abcd])$/u.test(arg));
const library = (extendedPresetFixture ? 'prolingo_book_d3b_qa_c2_fixture_' : 'prolingo_text_library_d3b_qa_a41_c2_') + Date.now();
const targetUrl = `${origin}/?qa=book-qa&db=${library}`;

const profile = r0Safety ? resolve(process.env.PROLINGO_R0_SAFETY_PROFILE ?? '.') : await mkdtemp(join(tmpdir(), 'prolingo-a41-c2-'));
if (r0Safety && (dirname(profile).toLowerCase() !== resolve(tmpdir()).toLowerCase() || !/^prolingo-r0-safety-[a-z0-9]+$/iu.test(basename(profile)))) {
  throw Error('R0 safety rehearsal requires a new temporary test profile');
}
const browser = spawn(
  process.env.P15_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--no-first-run', '--disable-popup-blocking', '--remote-debugging-port=0',
    '--autoplay-policy=no-user-gesture-required', '--window-size=1440,900',
    '--user-data-dir=' + profile, 'about:blank'
  ],
  { windowsHide: true, stdio: 'ignore' }
);

let socket;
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
  socket = new WebSocket(targets.find(t => t.type === 'page' && t.url === 'about:blank').webSocketDebuggerUrl);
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

  const evaluate = async expression => {
    const reply = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) {
      throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
    }
    return reply.result.value;
  };
  const wait = (expr, label, ms = 25000) => poll(() => evaluate(expr), label, ms);

  const mp3Base64 = (await readFile(new URL('../a1b-1a/tone-440.mp3', import.meta.url))).toString('base64');

  const a6 = process.argv.includes('--a6') || process.argv.includes('--f3-a2');
  const a6Hooks = a6 ? (await import('./check-a6.mjs')).installA6Hooks.toString() : null;
  await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      ${r0 ? `
      window.fixtureCanonicalTouches = 0;
      for (const method of ['open', 'deleteDatabase']) {
        const original = indexedDB[method].bind(indexedDB);
        indexedDB[method] = (name, ...args) => {
          if (name === 'prolingo_text_library' || method === 'deleteDatabase') {
            window.fixtureCanonicalTouches++;
            throw new Error('R0 forbids canonical database access and database deletion');
          }
          return original(name, ...args);
        };
      }` : ''}
      window.fixtureProps = (selector, prop) => {
        const node = document.querySelector(selector);
        if (!node) return undefined;
        let fiber = node[Object.keys(node).find(key => key.startsWith('__reactFiber$'))];
        if (fiber?.alternate) {
          let root = fiber;
          while (root.return) root = root.return;
          if (root.stateNode?.current !== root) fiber = fiber.alternate;
        }
        while (fiber && !Object.hasOwn(fiber.memoizedProps ?? {}, prop)) fiber = fiber.return;
        return fiber?.memoizedProps?.[prop];
      };
      ${r1Production ? `
      window.fixtureV1Opens = 0;
      const openDatabase = indexedDB.open.bind(indexedDB);
      indexedDB.open = (name, ...args) => {
        if (name === 'prolingo_text_library') window.fixtureV1Opens++;
        return openDatabase(name, ...args);
      };
      indexedDB.deleteDatabase = () => { throw Error('R1 rehearsal forbids database deletion'); };` : ''}
      window.fixtureBook = () => fixtureProps('[data-book-qa-indicator]', 'bookQaConnection');
      window.fixtureToneBytes = Uint8Array.fromBase64(${JSON.stringify(mp3Base64)});
      window.fixtureInventory = [
        { voiceURI: 'fixture:sonia', name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB' },
        { voiceURI: 'fixture:gadis', name: 'Microsoft Gadis Online (Natural) - Indonesian (Indonesia)', lang: 'id-ID' }
      ];
      window.fixtureSpeech = [];
      const voiceEvents = new EventTarget();
      window.fixtureSetInventory = voices => {
        window.fixtureInventory = voices;
        voiceEvents.dispatchEvent(new Event('voiceschanged'));
      };
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          speaking: false, paused: false, pending: false,
          getVoices: () => window.fixtureInventory,
          addEventListener: voiceEvents.addEventListener.bind(voiceEvents),
          removeEventListener: voiceEvents.removeEventListener.bind(voiceEvents),
          speak(u) {
            const identity = u.voice ? { voiceURI: u.voice.voiceURI, name: u.voice.name, lang: u.voice.lang } : null;
            window.fixtureSpeech.push({ voice: identity?.voiceURI ?? null, identity, lang: u.lang,
              catalogueObject: window.fixtureInventory.includes(u.voice), rate: u.rate, pitch: u.pitch, text: u.text });
            const start = () => {
              window.fixtureStartSpeech = undefined;
              u.onstart?.();
              const timer = setTimeout(() => u.onend?.(), window.fixtureSpeechDuration ?? 30);
              window.fixtureEndStep = () => { clearTimeout(timer); u.onend?.(); };
            };
            if (u.text === window.fixtureHoldSpeechText) window.fixtureStartSpeech = start;
            else start();
          },
          cancel() {}, pause() {}, resume() {}
        }
      });
      ${a6Hooks ? '(' + a6Hooks + ')();' : ''}
      const origFetch = window.fetch.bind(window);
      window.fixtureSynthesisCalls = 0;
      window.fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : (input?.url || '');
        if (url.includes('/api/tts')) {
          window.fixtureSynthesisCalls++;
          await new Promise(r => setTimeout(r, window.fixtureSynthesisDelay ?? 25));
          if (window.fixtureFailureAt && window.fixtureSynthesisCalls >= window.fixtureFailureAt) {
            return new Response('Fixture provider failed', { status: 400 });
          }
          return new Response(window.fixtureToneBytes.slice(), {
            status: 200,
            headers: { 'Content-Type': 'audio/mpeg' }
          });
        }
        return origFetch(input, init);
      };
      // Capture exported blobs for C2-05 round-trip import test
      window.fixtureExportedBlobs = [];
      const origCreateObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = blob => {
        if (blob instanceof Blob) window.fixtureExportedBlobs.push(blob);
        return origCreateObjectURL(blob);
      };
    `
  });

  // Connect isolated Book QA v2 demo library
  await call('Page.navigate', { url: (r1Retained || r1Management) ? origin + '/manifest.json' : r1Production ? origin + '/@vite/client' : targetUrl });
  if (r1Retained || r1Management) await wait("location.pathname === '/manifest.json' && document.readyState === 'complete' && Boolean(document.querySelector('pre'))", 'Script-free checkpoint restore context');
  if (!r1Production) await wait("Boolean(document.querySelector('input[aria-label=\"Opt in to isolated Book QA storage\"]'))", 'Book QA opt-in');
  if (!r0Safety && !r1Production) {
    await evaluate(`(() => {
      const input = document.querySelector('input[aria-label="Opt in to isolated Book QA storage"]');
      if (!input.checked) input.click();
      return true;
    })()`);
    await wait("[...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Initialize A2 demo library' && !b.disabled)", 'Initialize A2 button');
    await evaluate("[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Initialize A2 demo library').click()");
    await wait("Boolean(window.fixtureBook?.()?.packages && document.querySelector('[data-text-structured-player]'))", 'Connected Book workspace');
  }

  // Helper to set React controlled input/select value cleanly
  const reactHelper = `
    window.setControlValue = (el, value) => {
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
  `;
  await evaluate(reactHelper);

  if (r1Management) {
    const { checkR1BookDatabaseManagement } = await import('./check-r1-book-database-management.mjs');
    await checkR1BookDatabaseManagement({ evaluate, wait, call, origin, profile });
  } else if (r1Retained) {
    const { checkR1RetainedCheckpoint } = await import('./check-r1-retained-checkpoint.mjs');
    await checkR1RetainedCheckpoint({ evaluate, wait, call, origin });
  } else if (r1Production) {
    const { checkR1Production } = await import('./check-r1-production.mjs');
    await checkR1Production({ evaluate, wait, call, origin, fresh: r1Fresh, readiness: r1Readiness });
  } else if (r0Safety) {
    const { checkR0Safety } = await import('./check-r0-safety.mjs');
    await checkR0Safety({ evaluate, wait, call });
  } else if (r0Owner) {
    const { checkR0Owner } = await import('./check-r0-owner.mjs');
    await checkR0Owner({ evaluate, wait, call, profile });
  } else if (r0Closure) {
    const { checkR0Closure } = await import('./check-r0-closure.mjs');
    await checkR0Closure({ evaluate, wait, call });
  } else if (r0) {
    const { checkR0Migration } = await import('./check-r0-migration.mjs');
    await checkR0Migration({ evaluate });
  } else if (process.argv.includes('--global-player-target')) {
    const { checkGlobalPlayerTarget } = await import('./check-global-player-target.mjs');
    await checkGlobalPlayerTarget({ evaluate, wait, call });
  } else if (process.argv.includes('--closing-correction')) {
    const { checkClosingBookCorrection } = await import('./check-closing-correction.mjs');
    await checkClosingBookCorrection({ evaluate, wait, call });
  } else if (process.argv.includes('--final-correction')) {
    const { checkFinalBookCorrection } = await import('./check-final-correction.mjs');
    await checkFinalBookCorrection({ evaluate, wait, call, reactHelper });
  } else if (process.argv.includes('--f6-e-hf4-a')) {
    const { checkBookVoiceCompatibility } = await import('./check-f6-e-hf4-a.mjs');
    await checkBookVoiceCompatibility({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf4-b')) {
    const { checkBookLibraryAndRepresentation } = await import('./check-f6-e-hf4-b.mjs');
    await checkBookLibraryAndRepresentation({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf4-c')) {
    const { checkBookTransitions } = await import('./check-f6-e-hf4-c.mjs');
    await checkBookTransitions({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf4-d')) {
    if (process.argv.includes('--interaction')) {
      const { checkBookHf4Interactions } = await import('./check-f6-e-hf4-d-interactions.mjs');
      await checkBookHf4Interactions({ evaluate, wait, call });
    } else {
      const { checkRegionalBookVoices } = await import('./check-f6-e-hf4-d.mjs');
      await checkRegionalBookVoices({ evaluate, wait, call, reactHelper });
    }
  } else if (process.argv.includes('--f6-e-hf3-readiness')) {
    const { checkReadiness } = await import('./check-f6-e-hf3-readiness.mjs');
    await checkReadiness({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf3-copy')) {
    const { checkCopyAndValidation } = await import('./check-f6-e-hf3-copy.mjs');
    await checkCopyAndValidation({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf3-library')) {
    const { checkLocalLibrary } = await import('./check-f6-e-hf3-library.mjs');
    await checkLocalLibrary({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf2-a')) {
    const { checkDraftClosure } = await import('./check-f6-e-hf2-a.mjs');
    await checkDraftClosure({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf2-b')) {
    const { checkSystemClosure } = await import('./check-f6-e-hf2-b.mjs');
    await checkSystemClosure({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf2-c')) {
    const { checkDownloadClosure } = await import('./check-f6-e-hf2-c.mjs');
    await checkDownloadClosure({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf2-d')) {
    const { checkSkipClosure } = await import('./check-f6-e-hf2-d.mjs');
    await checkSkipClosure({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf1-a')) {
    const { checkOwnerPlaybackCorrections } = await import('./check-f6-e-hf1-a.mjs');
    await checkOwnerPlaybackCorrections({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf1-b')) {
    const { checkOwnerDownloadCorrections } = await import('./check-f6-e-hf1-b.mjs');
    await checkOwnerDownloadCorrections({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-e-hf1-c')) {
    const { checkOwnerIntegrationCorrections } = await import('./check-f6-e-hf1-c.mjs');
    await checkOwnerIntegrationCorrections({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-d2')) {
    const { checkF6D2Polish } = await import('./check-f6-d2.mjs');
    await checkF6D2Polish({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-d1-playback') || process.argv.includes('--f6-d1-legacy')) {
    const { checkPlaybackSystemAlignment } = await import('./check-f6-d1-playback.mjs');
    await checkPlaybackSystemAlignment({ evaluate, wait, call, legacy: process.argv.includes('--f6-d1-legacy') });
  } else if (process.argv.includes('--f6-d1-local')) {
    const { checkRoleScopedLocalAudio } = await import('./check-f6-d1-local.mjs');
    await checkRoleScopedLocalAudio({ evaluate, wait });
  } else if (process.argv.includes('--f6-c5-sample')) {
    const { checkSampleOwnership } = await import('./check-f6-c5-sample.mjs');
    await checkSampleOwnership({ evaluate, wait });
  } else if (process.argv.includes('--f6-c5-batch')) {
    const { checkFourCastWorkflow } = await import('./check-f6-c5-batch.mjs');
    await checkFourCastWorkflow({ evaluate, wait });
  } else if (process.argv.includes('--f6-c4')) {
    const { checkBookAudioControlCenterC4 } = await import('./check-f6-c4.mjs');
    await checkBookAudioControlCenterC4({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-c3-b-hf1')) {
    const { checkBookBatchCapacity } = await import('./check-f6-c3-b-hf1.mjs');
    await checkBookBatchCapacity({ evaluate });
  } else if (process.argv.includes('--f6-c3-b')) {
    const { checkBookAudioControlCenterC3B } = await import('./check-f6-c3-b.mjs');
    await checkBookAudioControlCenterC3B({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-c2-hf1')) {
    const { checkBookPresetInterfaceAlignment } = await import('./check-f6-c2-hf1.mjs');
    await checkBookPresetInterfaceAlignment({ evaluate });
  } else if (process.argv.includes('--f6-c2-d')) {
    const { checkBookPresetTransfer } = await import('./check-f6-c2-d.mjs');
    await checkBookPresetTransfer({ evaluate });
  } else if (process.argv.includes('--f6-c2-c')) {
    const { checkBookPresetDownloads } = await import('./check-f6-c2-c.mjs');
    await checkBookPresetDownloads({ evaluate });
  } else if (process.argv.includes('--f6-c2-b')) {
    const { checkBookPresetPlayback } = await import('./check-f6-c2-b.mjs');
    await checkBookPresetPlayback({ evaluate, wait });
  } else if (process.argv.includes('--f6-c2-a')) {
    const { checkBookPresetDrafts } = await import('./check-f6-c2-a.mjs');
    await checkBookPresetDrafts({ evaluate });
  } else if (process.argv.includes('--f6-c1')) {
    const { checkBookOrdinaryPlayback } = await import('./check-f6-c1.mjs');
    await checkBookOrdinaryPlayback({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-a-hf1')) {
    const { checkOwnerCorrections } = await import('./check-f6-a-hf1.mjs');
    await checkOwnerCorrections({ evaluate, wait, call });
  } else if (process.argv.includes('--f6-a')) {
    const { checkDesktopPolish } = await import('./check-f6-a.mjs');
    await checkDesktopPolish({ evaluate, wait, call });
  } else if (process.argv.includes('--f3-c-drafts-preview')) {
    const { checkDraftsAndPreview } = await import('./check-f3-drafts-preview.mjs');
    await checkDraftsAndPreview({ evaluate, wait });
  } else if (process.argv.includes('--f3-a1')) {
    const { checkPackagePreferenceConsistency } = await import('./check-f3-a1.mjs');
    await checkPackagePreferenceConsistency({ evaluate, wait });
  } else if (process.argv.includes('--f3-a2')) {
    const { checkBookPlaybackOwnership } = await import('./check-f3-a2.mjs');
    await checkBookPlaybackOwnership({ evaluate, wait });
  } else if (process.argv.includes('--a6-hf2')) {
    const { checkA6Hotfix } = await import('./check-a6-hf2.mjs');
    await checkA6Hotfix({ evaluate, wait, call, baseline: process.argv.includes('--baseline') });
  } else if (process.argv.includes('--a6-hf1')) {
    const { checkAudioEditors } = await import('./check-a6-hf1.mjs');
    await checkAudioEditors({ evaluate, wait, call });
  } else if (a6) {
    const { checkA6 } = await import('./check-a6.mjs');
    await checkA6({ evaluate, wait, call });
  } else if (process.argv.includes('--a5-d')) {
    const { checkA5Integration } = await import('./check-a5-d.mjs');
    await checkA5Integration({ evaluate, wait, call });
  } else if (process.argv.includes('--a5-a') || process.argv.includes('--a5-a-responsive')) {
    const { checkA5Player } = await import('./check-a5-a.mjs');
    await checkA5Player({ evaluate, wait, call, responsiveOnly: process.argv.includes('--a5-a-responsive') });
  } else if (process.argv.includes('--hf1')) {
    const { checkC2Hotfix } = await import('./check-a41-c2-hf1.mjs');
    await checkC2Hotfix({ evaluate, wait });
  } else {

  // =========================================================================
  // C2-01: Four tabs, Packages default / Recordings secondary, Quick Switchers,
  //        Listening ABOVE Recording (stacked), wide EN/ID side-by-side
  // =========================================================================
  await wait("Boolean(document.querySelector('[data-book-qa-quick-package-switcher]'))", 'Sidebar Quick Package Switcher');
  await evaluate("document.querySelector('[data-book-qa-open-studio=\"library\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-audio-studio=\"true\"]'))", 'Audio Studio open');

  const c201 = await evaluate(`(() => {
    const tabs = [...document.querySelectorAll('[data-book-qa-studio-tab]')].map(el => el.dataset.bookQaStudioTab);
    const defaultSubview = document.querySelector('[data-book-qa-audio-library]')?.dataset.bookQaLibrarySubview;
    const hasStudioSwitcher = Boolean(document.querySelector('[data-book-qa-studio-package-switcher]'));
    const hasSidebarSwitcher = Boolean(document.querySelector('[data-book-qa-quick-package-switcher]'));
    return { tabs, defaultSubview, hasStudioSwitcher, hasSidebarSwitcher };
  })()`);
  assert.deepEqual(c201.tabs, ['workspace', 'library', 'transfer']);
  assert.equal(c201.defaultSubview, 'packages');
  assert(c201.hasStudioSwitcher && c201.hasSidebarSwitcher);

  // Switch to Workspace Audio & verify Listening stacked ABOVE Recording + EN/ID side-by-side
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"workspace\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-global-listening]') && document.querySelector('[data-book-qa-global-recording]'))", 'Workspace listening & recording zones');
  const stackWide = await evaluate(`(() => {
    const l = document.querySelector('[data-book-qa-global-listening]').getBoundingClientRect();
    const r = document.querySelector('[data-book-qa-global-recording]').getBoundingClientRect();
    const layout = document.querySelector('[data-book-qa-global-listening] [data-book-qa-bilingual-columns]')?.dataset.bookQaBilingualLayout;
    const overflow = document.documentElement.scrollWidth > window.innerWidth;
    return { listenBottom: Math.round(l.bottom), recordTop: Math.round(r.top), stacked: l.bottom <= r.top + 2, layout, overflow };
  })()`);
  assert(stackWide.stacked, 'Listening must be stacked above Recording, never side-by-side');
  assert.equal(stackWide.layout, 'side-by-side');
  assert.equal(stackWide.overflow, false);
  console.log('PASS C2-01 three calm tabs, Packages default, Quick Switchers, stacked Listening>Recording, wide EN/ID side-by-side');

  // =========================================================================
  // C2-03 (Part 1): Create from current + Create empty, NO silent activation,
  //                 explicit Edit draft/dirty guard/Save, Heading Follow Narrator
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"library\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-create-current]'))", 'Packages panel');
  await evaluate(`(() => {
    document.querySelector('[data-book-qa-pkg-create-current]').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-name-input]'))", 'Create package form');
  await evaluate(`(() => {
    setControlValue(document.querySelector('[data-book-qa-pkg-name-input]'), 'London Primary');
    document.querySelector('[data-book-qa-pkg-form-submit]').click();
    return true;
  })()`);
  await wait("document.querySelectorAll('[data-book-qa-pkg-item]').length === 1", 'First package created');

  // Verify creation did NOT auto-activate
  const noAutoAct = await evaluate(`(() => {
    const b = fixtureBook();
    const doc = b.session.getSnapshot().documents.find(d => d.id === b.session.getState().view.selection.workspaceId);
    return b.packages.getPlayback(doc.uid).value.packageId === null;
  })()`);
  assert(noAutoAct, 'Creating package must not auto-activate');

  // Explicitly activate London Primary
  await evaluate("document.querySelector('[data-book-qa-pkg-activate-btn]').click(); true");
  await wait("document.querySelector('[data-book-qa-studio-package-select]').value !== ''", 'Active package set');

  // Create a second Empty/Incomplete package & verify inspecting it does NOT change active playback
  await evaluate("document.querySelector('[data-book-qa-pkg-create-empty]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-name-input]'))", 'Create empty form');
  await evaluate(`(() => {
    setControlValue(document.querySelector('[data-book-qa-pkg-name-input]'), 'Empty Draft');
    document.querySelector('[data-book-qa-pkg-form-submit]').click();
    return true;
  })()`);
  await wait("document.querySelectorAll('[data-book-qa-pkg-item]').length === 2", 'Second empty package created');

  const independentManaged = await evaluate(`(() => {
    const activeVal = document.querySelector('[data-book-qa-studio-package-select]').value;
    const managedId = document.querySelector('[data-book-qa-pkg-detail]')?.dataset.bookQaPkgDetail;
    return { activeVal, managedId, independent: Boolean(activeVal && managedId && activeVal !== managedId) };
  })()`);
  assert(independentManaged.independent, 'Inspecting Empty Draft must not change Active Playback Package');

  // Edit Empty Draft -> switch to Headings role tab -> set Heading EN to Follow Package Narrator (Unassigned warning!) + dirty draft guard
  await evaluate("document.querySelector('[data-book-qa-pkg-edit-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-edit-form]'))", 'Edit Package form');
  await evaluate("document.querySelector('[data-book-qa-pkg-edit-role-tab=\"headings\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-heading-mode=\"text\"]'))", 'Heading mode select');
  await evaluate(`(() => {
    setControlValue(document.querySelector('[data-book-qa-pkg-heading-mode=\"text\"]'), 'follow-narrator');
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-heading-unassigned=\"text\"]'))", 'Unassigned linked Narrator warning');
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-modified-badge]'))", 'Modified unsaved badge');

  // Attempt switching tab while dirty -> must trigger dirty guard!
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"workspace\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-dirty-guard]'))", 'Dirty package guard displayed');
  // Save & Continue via explicit Save button inside edit form (first click Stay, then Save)
  await evaluate("document.querySelector('[data-book-qa-pkg-save-btn]').click(); true");
  await wait("!document.querySelector('[data-book-qa-pkg-edit-form]')", 'Recipe saved');

  // Duplicate Empty Draft -> verify count=3, then Delete the duplicate -> verify count=2
  await evaluate("document.querySelector('[data-book-qa-pkg-duplicate-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-name-input]'))", 'Duplicate input');
  await evaluate("document.querySelector('[data-book-qa-pkg-form-submit]').click(); true");
  await wait("document.querySelectorAll('[data-book-qa-pkg-item]').length === 3", 'Duplicated package created');
  await evaluate("document.querySelector('[data-book-qa-pkg-delete-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-confirm-delete]'))", 'Delete confirm');
  await evaluate("document.querySelector('[data-book-qa-pkg-confirm-delete]').click(); true");
  await wait("document.querySelectorAll('[data-book-qa-pkg-item]').length === 2", 'Deleted duplicate');

  // Verify separated Exact vs Playability coverage panels present
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-exact-coverage]') && document.querySelector('[data-book-qa-pkg-playability]'))", 'Separated coverage & playability');
  console.log('PASS C2-03 recipe CRUD, independent managed vs active, explicit draft/dirty guard, Heading unassigned warning, separated coverage');

  // =========================================================================
  // C2-02: Single Authority 2-part controls, locked audition & disabled Follow Browser TTS,
  //        unlock Custom TTS -> explicit inline Follow Browser TTS capture, TTS Only lock
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"workspace\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-package-workspace]'))", 'Active Package Workspace panel');
  await evaluate("document.querySelector('[data-book-qa-ws-scope-tab=\"heading\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-heading-authority=\"text\"]'))", 'Heading authority display');

  const c202Auto = await evaluate(`(() => {
    const sources = [...document.querySelectorAll('[data-book-qa-ws-pkg-source]')].map(b => b.dataset.bookQaWsPkgSource);
    const missingOpts = [...document.querySelectorAll('[data-book-qa-ws-pkg-missing-select] option')].map(o => o.value);
    const locked = document.querySelector('[data-book-qa-pkg-listen-channel="text"]')?.dataset.bookQaBrowserControlsLocked;
    const followDisabled = document.querySelector('[data-book-qa-follow-tts-btn="text"]')?.disabled;
    const headingAuth = document.querySelector('[data-book-qa-heading-authority="text"]')?.textContent || '';
    const l = document.querySelector('[data-book-qa-pkg-listening-zone]').getBoundingClientRect();
    const r = document.querySelector('[data-book-qa-pkg-recording-zone]').getBoundingClientRect();
    return { sources, missingOpts, locked, followDisabled, headingAuth, stacked: l.bottom <= r.top + 2 };
  })()`);
  assert.deepEqual(c202Auto.sources, ['local', 'tts-only']);
  assert(c202Auto.missingOpts.includes('auto') && c202Auto.missingOpts.includes('custom-tts') && c202Auto.missingOpts.includes('alternative-local') && c202Auto.missingOpts.includes('skip'));
  assert.equal(c202Auto.locked, 'true');
  assert.equal(c202Auto.followDisabled, true);
  assert(c202Auto.headingAuth.includes('Concrete Heading Profile'), 'Default Heading must be independent Concrete Heading Profile');
  assert(c202Auto.stacked, 'Package Listening must be stacked above Recording');

  // Unlock Custom Browser TTS -> pick Fixture Sonia at 1.2x -> Follow Browser TTS explicit preview & inline confirm
  await evaluate("setControlValue(document.querySelector('[data-book-qa-ws-pkg-missing-select]'), 'custom-tts'); true");
  await wait("document.querySelector('[data-book-qa-pkg-listen-channel=\"text\"]')?.dataset.bookQaBrowserControlsLocked === 'false'", 'Browser TTS unlocked in Custom TTS');
  await evaluate(`(() => {
    const sel = document.querySelector('[data-book-qa-pkg-custom-voice="text"]');
    const opt = [...sel.options].find(o => o.textContent.includes('Sonia'));
    setControlValue(sel, opt.value);
    return true;
  })()`);
  await wait("document.querySelector('[data-book-qa-follow-tts-btn=\"text\"]')?.disabled === false", 'Follow Browser TTS enabled after selecting available voice');
  await evaluate(`(() => {
    const rate = document.querySelector('[data-book-qa-pkg-custom-rate="text"]');
    setControlValue(rate, '1.2');
    return true;
  })()`);
  await wait("document.querySelector('[data-book-qa-pkg-custom-rate=\"text\"]')?.value === '1.2'", 'Custom Browser TTS speed updated to 1.2x');
  await evaluate("document.querySelector('[data-book-qa-follow-tts-btn=\"text\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-follow-tts-preview=\"text\"]'))", 'Follow Browser TTS explicit capture preview');
  await evaluate("document.querySelector('[data-book-qa-follow-tts-confirm=\"text\"]').click(); true");
  await wait("!document.querySelector('[data-book-qa-follow-tts-preview=\"text\"]') && Boolean(document.querySelector('[data-book-qa-inline-pkg-draft-bar]'))", 'Follow Browser TTS confirmed inline');
  await evaluate("document.querySelector('[data-book-qa-inline-pkg-discard]').click(); true");
  await wait("!document.querySelector('[data-book-qa-inline-pkg-draft-bar]')", 'Inline draft discarded cleanly');

  // Switch to Browser TTS Only -> verify header & sidebar package switchers + local speed locked
  await evaluate("document.querySelector('[data-book-qa-ws-pkg-mode=\"tts-only\"]').click(); true");
  await wait("document.querySelector('[data-book-qa-studio-package-switcher]')?.dataset.bookQaPackageLocked === 'true'", 'Studio package switcher locked in TTS Only');
  const ttsLockCheck = await evaluate(`(() => ({
    studioDisabled: document.querySelector('[data-book-qa-studio-package-select]').disabled,
    sidebarLocked: document.querySelector('[data-book-qa-quick-package-switcher]')?.dataset.bookQaPackageLocked,
    localSpeedLocked: document.querySelector('[data-book-qa-pkg-listen-channel="text"]')?.dataset.bookQaLocalSpeedLocked
  }))()`);
  assert.equal(ttsLockCheck.studioDisabled, true);
  assert.equal(ttsLockCheck.sidebarLocked, 'true');
  assert.equal(ttsLockCheck.localSpeedLocked, 'true');

  // Resume Local via header Resume Local button
  await evaluate("document.querySelector('[data-book-qa-studio-resume-local]').click(); true");
  await wait("document.querySelector('[data-book-qa-studio-package-switcher]')?.dataset.bookQaPackageLocked === 'false'", 'Resumed Local playback');
  console.log('PASS C2-02 all 5 modes, locked audition & Follow TTS guard, explicit capture, Heading authority, TTS Only lock');

  // =========================================================================
  // C2-04: Shared Generate Audio modal (captured origin, independent batch variants,
  //        immutable preview, alternative recording disclosure, execution)
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"library\"]').click(); true");
  // Select London Primary (first package) for generation
  await evaluate("document.querySelectorAll('[data-book-qa-pkg-item]')[0].click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-complete-all]'))", 'Complete Missing CTA ready');
  await evaluate("document.querySelector('[data-book-qa-pkg-complete-all]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-generate-modal=\"true\"]'))", 'Shared Generate modal open');

  const genOrigin = await evaluate("document.querySelector('[data-book-qa-generate-modal]').dataset.bookQaGenerateOrigin");
  assert.equal(genOrigin, 'packages');

  // Narrow scope to Single Sentence EN only + Add Variant (2 independent jobs!)
  await evaluate(`(() => {
    setControlValue(document.querySelector('[data-book-qa-gen-scope]'), 'sentence');
    setControlValue(document.querySelector('[data-book-qa-gen-channels]'), 'text');
    document.querySelector('[data-book-qa-gen-add-variant]').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-gen-job=\"1\"]'))", 'Second independent variant added');
  await evaluate(`(() => {
    setControlValue(document.querySelector('[data-book-qa-gen-job-rate="1-text"]'), '-20');
    document.querySelector('[data-book-qa-gen-preview-btn]').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-gen-preview-job=\"0\"]') && document.querySelector('[data-book-qa-gen-preview-job=\"1\"]'))", 'Per-job immutable batch preview rendered');
  const altDisclosed = await evaluate("Boolean(document.querySelector('[data-book-qa-gen-alt-disclosure]'))");
  assert(altDisclosed, 'Alternative recording variant must disclose exact package gap remains open');

  // Confirm & execute 2-job batch with simulated Edge TTS provider
  await evaluate("document.querySelector('[data-book-qa-gen-confirm-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-gen-status]'))", 'Batch generation completed');
  const genStatus = await evaluate("document.querySelector('[data-book-qa-gen-status]').textContent");
  assert(genStatus.includes('Batch complete') && genStatus.includes('2 jobs'), `Unexpected gen status: ${genStatus}`);
  await evaluate("document.querySelector('[data-book-qa-generate-close]').click(); true");
  await wait("!document.querySelector('[data-book-qa-generate-modal]')", 'Generate modal closed');

  // Verify Create from Existing (Adoption) discovers the verified recording just created!
  await evaluate("document.querySelector('[data-book-qa-pkg-create-existing]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-adopt-confirm]'))", 'Adoption preview with verified recording');
  await evaluate("document.querySelector('[data-book-qa-adopt-confirm]').click(); true");
  await wait("document.querySelectorAll('[data-book-qa-pkg-item]').length === 3", 'Adopted recipe created from existing verified audio');
  console.log('PASS C2-04 shared Generate modal, 2-job independent variants, immutable preview, alt disclosure, batch commit & Adoption');

  // =========================================================================
  // C2-05: Transfer — Book JSON disclosure, Portable Package Export (Recipes-Only
  //        & With Audio), Preview & Confirm Import (independent outcomes, no auto-activate)
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"transfer\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-transfer-card=\"portable-package\"]'))", 'Portable Package Transfer card');
  const transferCards = await evaluate(`(() => ({
    bookJson: Boolean(document.querySelector('[data-book-qa-transfer-card="book-json-notice"]')),
    portablePackage: Boolean(document.querySelector('[data-book-qa-transfer-card="portable-package"]')),
    audioOnlySwitch: Boolean(document.querySelector('[data-book-qa-backup-mode="audio"]')),
    listening: Boolean(document.querySelector('[data-book-qa-transfer-card="listening"]'))
  }))()`);
  assert(transferCards.bookJson && transferCards.portablePackage && transferCards.audioOnlySwitch && transferCards.listening);

  // Export Package + Verified Audio ZIP
  await evaluate("window.fixtureExportedBlobs = []; document.querySelector('[data-book-qa-pkg-export-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-export-report]'))", 'Package export report');
  const exportText = await evaluate("document.querySelector('[data-book-qa-pkg-export-report]').textContent");
  assert(exportText.includes('prolingo-book-audio-packages.json'), 'Export report must disclose actual companion filename');

  // Feed exported ZIP back into Portable Package Import input -> Preview -> Confirm!
  await evaluate(`(() => {
    const blob = window.fixtureExportedBlobs.at(-1);
    const file = new File([blob], 'london-packages.zip', { type: 'application/zip' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.querySelector('[data-book-qa-pkg-import-input]');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await wait("document.querySelector('[data-book-qa-pkg-import-preview-btn]')?.disabled === false", 'Import preview button enabled');
  await evaluate("document.querySelector('[data-book-qa-pkg-import-preview-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-import-preview]'))", 'Portable Package import preview');
  await evaluate("document.querySelector('[data-book-qa-pkg-import-confirm-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-import-outcome]'))", 'Portable Package import outcome');
  const importOutcome = await evaluate(`(() => ({
    assets: document.querySelector('[data-book-qa-pkg-import-assets-outcome]')?.textContent || '',
    recipes: document.querySelector('[data-book-qa-pkg-import-recipes-outcome]')?.textContent || ''
  }))()`);
  assert(importOutcome.assets.includes('Asset Outcome') && importOutcome.recipes.includes('Imported:'), 'Must report assets and recipes independently');
  console.log('PASS C2-05 Transfer Book JSON disclosure, Portable Package export & round-trip validated import with separate outcomes');

  // =========================================================================
  // C2-06: Responsive checks (Wide 1440, Half-Width 768, Mobile 390) + Dark Theme
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"workspace\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-listening-zone]'))", 'Workspace tab ready for responsive check');

  const checkViewport = async (label, width, height, mobile, dark) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await evaluate(`document.documentElement.classList.toggle('dark', ${dark}); true`);
    await delay(220);
    const m = await evaluate(`(() => {
      const dialog = document.querySelector('[data-book-qa-audio-studio="true"]');
      const dRect = dialog.getBoundingClientRect();
      const l = document.querySelector('[data-book-qa-pkg-listening-zone]').getBoundingClientRect();
      const r = document.querySelector('[data-book-qa-pkg-recording-zone]').getBoundingClientRect();
      const bi = document.querySelector('[data-book-qa-pkg-listening-zone] [data-book-qa-bilingual-columns]');
      return {
        label: ${JSON.stringify(label)},
        width: window.innerWidth,
        pageOverflow: document.documentElement.scrollWidth > window.innerWidth,
        dialogOverflow: dialog.scrollWidth > Math.ceil(dRect.width) + 2,
        stacked: l.bottom <= r.top + 2,
        bilingualLayout: bi?.dataset.bookQaBilingualLayout || 'unknown',
        dark: document.documentElement.classList.contains('dark')
      };
    })()`);
    assert.equal(m.pageOverflow, false, `${label}: page overflow detected`);
    assert.equal(m.dialogOverflow, false, `${label}: dialog horizontal overflow detected`);
    assert.equal(m.stacked, true, `${label}: Listening must stay above Recording`);
    if (width <= 768) {
      assert.equal(m.bilingualLayout, 'compact', `${label}: narrow/mobile must switch EN/ID to compact tabs/swipe`);
    } else {
      assert.equal(m.bilingualLayout, 'side-by-side', `${label}: wide desktop must show EN/ID side-by-side`);
    }
    return m;
  };

  const vpWide = await checkViewport('Wide-Light', 1440, 900, false, false);
  const vpHalf = await checkViewport('Half-Dark', 768, 900, false, true);
  const vpMobile = await checkViewport('Mobile-Dark', 390, 844, true, true);

  // Verify EN | ID compact tab switching on Mobile
  await evaluate("document.querySelector('[data-book-qa-pkg-listening-zone] [data-book-qa-bilingual-tab=\"meaning\"]').click(); true");
  await wait("document.querySelector('[data-book-qa-pkg-listening-zone] [data-book-qa-bilingual-pane=\"meaning\"]') !== null", 'Mobile ID pane switched');

  // Verify deleting active package clears active pointer to null (never silently selects another) & restores no-package A4 flow
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); document.querySelector('[data-book-qa-studio-tab=\"library\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-item]'))", 'Packages list ready');
  await evaluate(`(() => {
    const activeId = document.querySelector('[data-book-qa-studio-package-select]').value;
    document.querySelector(\`[data-book-qa-pkg-item="\${activeId}"]\`).click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-delete-btn]'))", 'Active package delete button');
  await evaluate("document.querySelector('[data-book-qa-pkg-delete-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-pkg-confirm-delete]'))", 'Confirm active delete');
  await evaluate("document.querySelector('[data-book-qa-pkg-confirm-delete]').click(); true");
  await wait("document.querySelector('[data-book-qa-studio-package-select]').value === ''", 'Deleting active recipe clears active pointer to null');

  // Verify no-package A4 Global Audio flow restored
  await evaluate("document.querySelector('[data-book-qa-studio-tab=\"workspace\"]').click(); true");
  await wait("!document.querySelector('[data-book-qa-package-workspace]') && Boolean(document.querySelector('[data-book-qa-global-defaults]'))", 'No-package A4 Workspace Audio restored');

  // Close Studio & verify Reader shortcuts remain intact
  await evaluate("document.querySelector('[data-book-qa-studio-close]').click(); true");
  await wait("!document.querySelector('[data-book-qa-audio-studio=\"true\"]')", 'Studio closed cleanly');
  const readerOk = await evaluate("Boolean(document.querySelector('[data-text-structured-player]'))");
  assert(readerOk, 'Reader remains intact after closing Audio Studio');

  console.log('PASS C2-06 responsive wide/half/mobile + light/dark + mobile EN/ID tabs + active delete clears pointer + no-package A4 + Reader intact:', JSON.stringify([vpWide, vpHalf, vpMobile]));
  }
} finally {
  socket?.close();
  if (r0Safety && browser.exitCode === null && browser.signalCode === null) {
    const exited = once(browser, 'exit');
    browser.kill();
    await exited;
  } else browser.kill();
}
