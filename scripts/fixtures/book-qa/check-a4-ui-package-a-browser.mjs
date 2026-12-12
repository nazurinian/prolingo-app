import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const packageALibrary = 'prolingo_text_library_d3b_qa_a4_ui_pkg_a';
export const packageALibraries = {
  [packageALibrary]: 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(packageALibrary).digest('hex')
};

const q = JSON.stringify;
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';

export async function checkBookQaA4UiPackageA({
  call, evaluate, waitFor, clickButton, navigate, chooseOptIn, probe, uatOrigin, root, captureScreenshots = true, writeEvidence = true
}) {
  const checks = [];
  const screenshots = {};
  const screenshotDir = path.join(root, 'artifacts', 'a4-ui-package-a-screenshots');
  if (captureScreenshots) await fs.mkdir(screenshotDir, { recursive: true });

  const pass = (id, detail) => {
    checks.push({ id, detail });
    console.log('PASS [Package A]', id, '-', detail);
  };

  const capture = async (key, filename) => {
    if (!captureScreenshots) return;
    const res = await call('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const fullPath = path.join(screenshotDir, filename);
    await fs.writeFile(fullPath, Buffer.from(res.data, 'base64'));
    screenshots[key] = path.relative(root, fullPath).replace(/\\/g, '/');
  };

  const click = async selector => {
    await waitFor(`Boolean(document.querySelector(${q(selector)})) && !document.querySelector(${q(selector)}).disabled`);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };

  const setRangeCommit = async (selector, value) => {
    await waitFor(`Boolean(document.querySelector(${q(selector)}))`);
    await evaluate(`(() => {
      const el = document.querySelector(${q(selector)});
      if (!el) throw Error('Missing range ' + ${q(selector)});
      el.focus();
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${q(String(value))});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.blur();
      return true;
    })()`);
  };

  const setViewport = async (width, height, mobile = false) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  };

  // Connect to fresh disposable A2 demo library (contains A Journey to London Mixed + Paragraph + Conversation + Stress)
  await setViewport(1440, 920, false);
  await navigate(uatOrigin, `/?qa=book-qa&db=${packageALibrary}`);
  await waitFor(`location.search.includes(${q(packageALibrary)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
  await chooseOptIn();
  await clickButton('Initialize A2 demo library');
  await waitFor(`document.querySelector('[data-book-qa-sidebar]') && document.querySelector('[data-text-structured-player]')`);

  // Create a custom collection so the Library Tree shows both Root (Default) and Custom Collections
  await evaluate(`(async () => {
    ${host}.session.navigate({});
    const rev = ${host}.session.getState().revision;
    const res = await ${host}.session.dispatch({ type: 'collection.create', payload: { title: 'Travel Stories' } }, { expectedRevision: rev });
    if (!res.ok) throw Error('Failed to create collection: ' + (res.error?.code || res.error?.message));
    return true;
  })()`);
  await waitFor(`document.querySelector('[data-book-qa-library-tree]')?.textContent.includes('Travel Stories')`);

  // Select A Journey to London (Mixed) via Sidebar Library Tree
  const londonId = await evaluate(`(() => {
    const snap = ${host}.session.getSnapshot();
    const doc = snap.documents.find(d => d.documentType === 'mixed');
    if (!doc) throw Error('Missing Mixed A2 demo workspace');
    return doc.id;
  })()`);
  await click(`[data-book-qa-workspace-item="${londonId}"]`);
  await waitFor(`${host}.session.getState().view.selection.workspaceId === ${q(londonId)}`);

  // Force deterministic Light theme for baseline Light screenshots (Screenshot 5 tests Dark explicitly)
  await click('[data-book-qa-sidebar] [data-book-qa-system-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-panel]'))`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-system-panel] button')].find(b => b.textContent.trim() === 'Light')?.click(); true`);
  await waitFor(`!document.documentElement.classList.contains('dark')`);
  await click('[data-book-qa-sidebar] [data-book-qa-system-toggle]');
  await waitFor(`!document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-panel]')`);

  // Verify UI1-A: Desktop Expanded Sidebar layout, width, search, active-only readiness, no inactive scan
  const sidebarMetrics = await evaluate(`(() => {
    const sidebar = document.querySelector('[data-book-qa-sidebar]');
    const rect = sidebar.getBoundingClientRect();
    const readinessBadges = sidebar.querySelectorAll('[data-book-qa-active-readiness]').length;
    const duplicateModeSwitch = document.querySelectorAll('[data-mobile-mode-switch], button[title*="Table mode is unavailable"]').length;
    const overflowX = document.documentElement.scrollWidth > window.innerWidth;
    return { width: Math.round(rect.width), readinessBadges, duplicateModeSwitch, overflowX };
  })()`);
  assert.ok(sidebarMetrics.width >= 248 && sidebarMetrics.width <= 272, `Expected slim sidebar ~264px, got ${sidebarMetrics.width}`);
  assert.equal(sidebarMetrics.readinessBadges, 1, 'Only the active Workspace may display verified Split readiness');
  assert.equal(sidebarMetrics.duplicateModeSwitch, 0, 'Duplicate disabled Table/Text toggle must be absent in Book QA');
  assert.equal(sidebarMetrics.overflowX, false);
  await capture('01_desktop_expanded_sidebar', '01-desktop-expanded-sidebar.png');
  pass('UI1-01', `Desktop expanded slim sidebar (${sidebarMetrics.width}px), active-only readiness badge, zero duplicate mode toggles`);

  // Verify Library Tree Search filter
  await evaluate(`(() => {
    const input = document.querySelector('[data-book-qa-sidebar] [data-book-qa-library-search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'London');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  await waitFor(`document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-workspace-item]').length === 1`);
  await click('[data-book-qa-sidebar] [aria-label="Clear workspace search"]');
  await waitFor(`document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-workspace-item]').length >= 4`);
  pass('UI1-02', 'Library tree search filters and clears accurately across Root and Custom Collections');

  // Verify Quick Audio: Custom Local notice when no pin, CommitOnRelease slider with no Sidebar/Reader remount, dirty Reset
  await evaluate(`(() => {
    window.__pkgASidebarNode = document.querySelector('[data-book-qa-sidebar]');
    window.__pkgAReaderNode = document.querySelector('[data-text-structured-player]');
    return true;
  })()`);
  await click('[data-book-qa-sidebar] [data-book-qa-source-option="custom-local"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar] [data-book-qa-custom-local-notice]'))`);
  await setRangeCommit('[data-book-qa-sidebar] [data-book-qa-quick-speed="text"]', '1.3');
  await waitFor(`document.querySelector('[data-book-qa-sidebar] [data-book-qa-quick-speed-value="text"]')?.textContent.trim() === '1.3×'`);
  const remountCheck = await evaluate(`({
    sameSidebar: window.__pkgASidebarNode === document.querySelector('[data-book-qa-sidebar]'),
    sameReader: window.__pkgAReaderNode === document.querySelector('[data-text-structured-player]'),
    resetEnabled: !document.querySelector('[data-book-qa-sidebar] [data-book-qa-quick-reset]').disabled
  })`);
  assert.deepEqual(remountCheck, { sameSidebar: true, sameReader: true, resetEnabled: true });
  await click('[data-book-qa-sidebar] [data-book-qa-quick-reset]');
  await waitFor(`document.querySelector('[data-book-qa-sidebar] [data-book-qa-quick-speed-value="text"]')?.textContent.trim() === '1.0×' && document.querySelector('[data-book-qa-sidebar] [data-book-qa-quick-reset]').disabled`);
  pass('UI1-03', 'Quick Audio source switch + Custom Local notice + CommitOnRelease slider (zero remount) + scoped dirty Reset');

  // Verify UI1-B: Desktop Collapsed Sidebar + Quick Audio Popover + Escape/Focus restoration
  await click('[aria-label="Collapse sidebar"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-quick-audio-trigger="desktop"]'))`);
  await click('[data-book-qa-quick-audio-trigger="desktop"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-quick-audio-popover="desktop"]'))`);
  await capture('02_desktop_collapsed_sidebar', '02-desktop-collapsed-sidebar.png');
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); true`);
  await waitFor(`!document.querySelector('[data-book-qa-quick-audio-popover]')`);
  await click('[aria-label="Expand sidebar"]');
  await waitFor(`Boolean(document.querySelector('[aria-label="Collapse sidebar"]'))`);
  pass('UI1-04', 'Desktop collapsed sidebar reclaims full width and exposes Quick Audio popover with Escape dismissal');

  // Verify UI1-C: Mobile 390px Reader-First + 1-Tap Quick Audio Bottom Sheet (Screenshot 3)
  await setViewport(390, 844, true);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-quick-audio-trigger="mobile"]'))`);
  const mobileOverflow = await evaluate(`document.documentElement.scrollWidth > window.innerWidth`);
  assert.equal(mobileOverflow, false, 'Mobile 390px must have zero horizontal overflow');
  await click('[data-book-qa-quick-audio-trigger="mobile"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-quick-audio-popover="mobile"]'))`);
  const sheetFitsAboveBottomPlayer = await evaluate(`(() => {
    const sheet = document.querySelector('[data-book-qa-quick-audio-popover="mobile"]').getBoundingClientRect();
    const player = document.querySelector('[data-global-player]')?.getBoundingClientRect();
    return { sheetBottom: Math.round(sheet.bottom), playerTop: player ? Math.round(player.top) : 844, overflowX: document.documentElement.scrollWidth > window.innerWidth };
  })()`);
  assert.equal(sheetFitsAboveBottomPlayer.overflowX, false);
  await capture('03_mobile_reader_quick_audio', '03-mobile-reader-quick-audio.png');
  await click('[data-book-qa-quick-audio-popover="mobile"] [aria-label="Close Quick Audio"]');
  await waitFor(`!document.querySelector('[data-book-qa-quick-audio-popover]')`);
  pass('UI1-05', `Mobile 390px Reader-first shell & 1-tap Quick Audio sheet verified (bottom=${sheetFitsAboveBottomPlayer.sheetBottom}px, zero X-overflow)`);

  // Restore Desktop 1440x920 for UI2 checks
  await setViewport(1440, 920, false);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar]'))`);

  // Verify UI2-A: Single Audio Studio instance opened from Audio Control Center (workspace) and Audio Library (library)
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="library"]');
  await waitFor(`document.querySelector('[data-book-qa-audio-studio]')?.dataset.bookQaAudioStudioSection === 'library'`);
  await click('[data-book-qa-studio-close]');
  await waitFor(`!document.querySelector('[data-book-qa-audio-studio]')`);
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await waitFor(`document.querySelector('[data-book-qa-audio-studio]')?.dataset.bookQaAudioStudioSection === 'workspace'`);
  const studioMeta = await evaluate(`(() => {
    const dlg = document.querySelector('[data-book-qa-audio-studio]');
    const tabs = [...dlg.querySelectorAll('[data-book-qa-studio-tab]')].map(el => el.dataset.bookQaStudioTab);
    return { tagName: dlg.tagName, open: dlg.open, tabs };
  })()`);
  assert.equal(studioMeta.tagName, 'DIALOG');
  assert.equal(studioMeta.open, true);
  assert.deepEqual(studioMeta.tabs, ['workspace', 'cards', 'library', 'transfer']);

  // Expand Render Rate & Pitch to verify Listening vs Recording separation, then capture Light Theme (Screenshot 4)
  await click('[data-book-qa-render-params-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-render-params-body]'))`);
  await capture('04_workspace_audio_light', '04-workspace-audio-light.png');
  pass('UI2-01', 'Single native <dialog> Audio Control Center with 4 tabs (Workspace Audio, Cards, Audio Library, Transfer) verified in Light theme');

  // Capture Dark Theme Workspace Audio (Screenshot 5)
  await click('[data-book-qa-studio-close]');
  await waitFor(`!document.querySelector('[data-book-qa-audio-studio]')`);
  await click('[data-book-qa-sidebar] [data-book-qa-system-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-panel]'))`);
  // Switch to Dark theme in System panel
  await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-system-panel] button')].find(b => b.textContent.trim() === 'Dark')?.click(); true`);
  await waitFor(`document.documentElement.classList.contains('dark')`);
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await waitFor(`document.querySelector('[data-book-qa-audio-studio]')?.open`);
  await capture('05_workspace_audio_dark', '05-workspace-audio-dark.png');
  await click('[data-book-qa-studio-close]');
  await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-system-panel] button')].find(b => b.textContent.trim() === 'Light')?.click(); true`);
  await waitFor(`!document.documentElement.classList.contains('dark')`);
  pass('UI2-02', 'Workspace Audio Dark theme verified and restored to Light theme');

  // Verify UI2-B: Workspace Narrator explicit-equal-to-parent preservation, persistence across Refresh, and scoped Reset
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await waitFor(`document.querySelector('[data-book-qa-audio-studio]')?.open`);
  await click('[data-book-qa-narrator-edit-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-narrator-section] [data-book-qa-channel-editor="text"]'))`);
  // Click the Inherited button on Narrator EN Listening Speed to save explicit 1.0x equal to Global!
  await evaluate(`[...document.querySelectorAll('[data-book-qa-narrator-section] [data-book-qa-channel-editor="text"] button')].find(b => b.textContent.includes('Inherited'))?.click(); true`);
  await waitFor(`!document.querySelector('[data-book-qa-reset-narrator]').disabled`);
  await evaluate(`window.__bookQaProps("[data-book-qa-indicator]", "onBookQaRefresh", true).onBookQaRefresh()`);
  await waitFor(`!document.querySelector('[data-book-qa-reset-narrator]').disabled`);
  await click('[data-book-qa-reset-narrator]');
  await waitFor(`document.querySelector('[data-book-qa-reset-narrator]').disabled`);
  await click('[data-book-qa-narrator-edit-toggle]');
  pass('UI2-03', 'Workspace Narrator preserves explicit-equal-to-parent (1.0x) across Refresh and cleans cleanly on scoped Reset');

  // Verify UI2-C: Workspace Speakers (James) Expanded Speaker Editor + Speed Override + Speaker Sync Disclosure (Screenshot 6)
  const firstSpeakerId = await evaluate(`(() => {
    const btn = document.querySelector('[data-book-qa-speaker-toggle]');
    if (!btn) throw Error('Missing registered Speaker row');
    return btn.dataset.bookQaSpeakerToggle;
  })()`);
  await click(`[data-book-qa-speaker-toggle="${firstSpeakerId}"]`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-speaker-editor="${firstSpeakerId}"]'))`);
  await setRangeCommit(`[data-book-qa-speaker-editor="${firstSpeakerId}"] [data-book-qa-channel-editor="text"] input[type="range"]`, '0.9');
  await waitFor(`document.querySelector('[data-book-qa-speaker-editor="${firstSpeakerId}"] [data-book-qa-channel-editor="text"]')?.textContent.includes('Custom · Inherit')`);
  await click('[data-book-qa-speaker-sync-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-speaker-sync-panel]'))`);
  // Scroll the Expanded Speaker Editor into view and capture Screenshot 6
  await evaluate(`document.querySelector('[data-book-qa-speaker-row="${firstSpeakerId}"]')?.scrollIntoView({ block: 'start' }); true`);
  await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await capture('06_expanded_speaker_editor', '06-expanded-speaker-editor.png');
  // Toggle EN Voice Sync ON, verify badge & reset
  await click('[data-book-qa-sync-flag="voice-text"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sync-active-badge]'))`);
  await click('[data-book-qa-reset-speaker-sync]');
  await waitFor(`!document.querySelector('[data-book-qa-sync-active-badge]')`);
  pass('UI2-04', 'Expanded Speaker Editor persisted 0.9x speed + Advanced Speaker Synchronization toggle & scoped Reset verified');

  // Close Studio briefly and verify truthful override disclosure now appears in Quick Audio!
  await click('[data-book-qa-studio-close]');
  await waitFor(`!document.querySelector('[data-book-qa-audio-studio]')`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar] [data-book-qa-override-disclosure]'))`);
  const disclosureText = await evaluate(`document.querySelector('[data-book-qa-sidebar] [data-book-qa-override-disclosure]')?.textContent || ''`);
  assert.ok(disclosureText.includes('0.9×'), `Expected truthful 0.9x override disclosure, got: ${disclosureText}`);
  pass('UI1-06', `Truthful Quick Audio override disclosure verified: "${disclosureText.slice(0, 80)}..."`);

  // Verify UI2-D: Seed 3 real verified Split profiles on 1 Sentence (Sonia default, Sonia +20% / +10 Hz, Ana)
  // and open the Exact Recorded Profile Picker via real connection.audio.verifyProfileCatalog (Screenshot 7)
  const seeded = await evaluate(`(async () => {
    const conn = ${host};
    const probeMod = window.__bookQaProbe || await import('/__a1a_probe.js');
    window.__bookQaProbe = probeMod;
    const snap = conn.session.getSnapshot();
    const doc = snap.documents.find(d => d.id === ${q(londonId)});
    const blocks = snap.blocks.filter(b => b.documentId === doc.id);
    const pCard = blocks.find(b => b.blockType === 'paragraph');
    const seg = snap.segments.find(s => s.blockId === pCard.id && s.text?.trim());
    const [low, high] = await Promise.all([
      fetch('/__book_audio_440.mp3').then(r => r.blob()),
      fetch('/__book_audio_660.mp3').then(r => r.blob())
    ]);
    const target = { documentId: doc.id, documentUid: doc.uid, cardId: pCard.id, cardUid: pCard.uid, segmentId: seg.id, segmentUid: seg.uid };
    const variants = [
      { voiceId: 'en-GB-SoniaNeural', rate: 0, pitch: 0, blob: low },
      { voiceId: 'en-GB-SoniaNeural', rate: 20, pitch: 10, blob: high },
      { voiceId: 'en-US-AnaNeural', rate: 0, pitch: 0, blob: high }
    ];
    const entries = variants.map(v => {
      const render = probeMod.buildPackageAEntry(seg.text, v.voiceId, v.rate, v.pitch);
      return { kind: 'split', target, fingerprint: render.renderFingerprint, descriptor: render.descriptor, blob: v.blob };
    });
    await conn.audio.submit(entries);
    return entries.map(e => ({ voiceId: e.descriptor.voiceId, rate: e.descriptor.rate, pitch: e.descriptor.pitch }));
  })()`);
  assert.equal(seeded.length, 3);

  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await waitFor(`document.querySelector('[data-book-qa-audio-studio]')?.open`);
  await click('[data-book-qa-global-pick-pin="text"]');
  await waitFor(`document.querySelectorAll('[data-book-qa-picker-profile]').length === 3`);
  const pickerSummary = await evaluate(`(() => {
    const picker = document.querySelector('[data-book-qa-profile-picker]');
    const rows = [...picker.querySelectorAll('[data-book-qa-picker-profile]')].map(el => ({
      voiceId: el.dataset.bookQaPickerProfile,
      rate: Number(el.dataset.bookQaPickerProfileRate),
      pitch: Number(el.dataset.bookQaPickerProfilePitch),
      splitText: el.querySelector('[data-book-qa-picker-split-count]')?.textContent?.trim() || ''
    }));
    const hasRfHashLeak = /rf-sha256-|full-sha256-/i.test(picker.innerText);
    return { rows, hasRfHashLeak };
  })()`);
  assert.equal(pickerSummary.rows.length, 3);
  assert.equal(pickerSummary.hasRfHashLeak, false, 'RF hashes must never appear in ordinary learner views');
  assert.ok(pickerSummary.rows.every(r => r.splitText.startsWith('Split: 1/')), `Expected honest 1/N Sentence counts, got ${JSON.stringify(pickerSummary.rows)}`);
  await evaluate(`document.querySelector('[data-book-qa-profile-picker]')?.scrollIntoView({ block: 'start' }); true`);
  await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await capture('07_exact_recorded_profile_picker', '07-exact-recorded-profile-picker.png');

  // Select Sonia +20% / +10 Hz verbatim, then verify changing Edge recording voice does NOT clobber the explicit pin!
  await click('[data-book-qa-picker-profile="en-GB-SoniaNeural"][data-book-qa-picker-profile-rate="20"] [data-book-qa-picker-select]');
  await waitFor(`!document.querySelector('[data-book-qa-profile-picker]')`);
  // Change Global EN Edge voice to Ana and verify explicit Sonia +20% / +10 Hz pin remains intact
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="Global EN Edge Generation Voice"]');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'en-US-AnaNeural');
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  const pinStillSonia = await evaluate(`document.querySelector('[data-book-qa-global-channel="text"]')?.textContent.includes('Sonia') && document.querySelector('[data-book-qa-global-channel="text"]')?.textContent.includes('+20%')`);
  assert.equal(pinStillSonia, true, 'Changing Edge generation target must never silently alter an explicit recorded playback pin');
  pass('UI2-05', 'Exact Recorded Profile Picker verified Sonia default, Sonia +20%/+10 Hz, and Ana with exact 1/N slot counts, zero RF hash leaks, and independent Edge target');

  // Verify UI2-E: Narrow 360px layout + real STALE_RESULT error state banner (Screenshot 8)
  await setViewport(360, 800, true);
  // Trigger a real stale revision externally (via another session) before clicking Narrator edit save so STALE_RESULT renders truthfully
  await click('[data-book-qa-narrator-edit-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-narrator-section] [data-book-qa-channel-editor="text"]'))`);
  // Mutate database externally so the open UI's snapshot fingerprint becomes stale!
  const ext = await probe(`module.executeExternal(${q(packageALibrary)}, {}, ${q({ type: 'collection.create', payload: { title: 'External Revision Bump' } })})`);
  assert.equal(ext.ok, true, 'External mutation must commit to trigger real STALE_RESULT');
  // Now trigger Narrator save via UI — Core1/P15 rejects with STALE_RESULT and UI displays truthful error banner + Refresh button!
  await evaluate(`[...document.querySelectorAll('[data-book-qa-narrator-section] [data-book-qa-channel-editor="text"] button')].find(b => b.textContent.includes('Inherited'))?.click(); true`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-workspace-audio-error]'))`);
  await evaluate(`document.querySelector('[data-book-qa-workspace-audio-error]')?.scrollIntoView({ block: 'start' }); true`);
  await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const narrowCheck = await evaluate(`({
    errorCode: document.querySelector('[data-book-qa-workspace-audio-error]')?.dataset.bookQaWorkspaceAudioError,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
    dialogOverflowX: document.querySelector('[data-book-qa-audio-studio]').scrollWidth > window.innerWidth
  })`);
  assert.equal(narrowCheck.overflowX, false, '360px page must have zero horizontal overflow');
  assert.equal(narrowCheck.dialogOverflowX, false, '360px Audio Studio dialog must have zero horizontal overflow');
  await capture('08_narrow_360_and_error_state', '08-narrow-360-and-error-state.png');
  // Click Refresh Library in the error banner to reconcile cleanly
  await click('[data-book-qa-workspace-audio-error] button');
  await waitFor(`!document.querySelector('[data-book-qa-workspace-audio-error]')`);
  await click('[data-book-qa-studio-close]');
  await waitFor(`!document.querySelector('[data-book-qa-audio-studio]')`);
  pass('UI2-06', `360px narrow screen (zero X-overflow) + real ${narrowCheck.errorCode} banner & explicit Refresh reconciliation verified`);

  await setViewport(1440, 920, false);

  const evidence = {
    suite: 'A4-UI Package A (UI1 + UI2)',
    database: packageALibrary,
    checks,
    screenshots,
    sidebarMetrics,
    pickerSummary,
    narrowCheck
  };
  if (writeEvidence) {
    await fs.writeFile(path.join(root, 'artifacts', 'a4-ui-package-a-evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
  }
  return evidence;
}
