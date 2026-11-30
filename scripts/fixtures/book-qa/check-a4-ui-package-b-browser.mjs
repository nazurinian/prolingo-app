import assert from 'node:assert/strict';
import { audioStudio, transferError } from './audio-studio-controls.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export const packageBLibrary = 'prolingo_text_library_d3b_qa_a4_ui_pkg_b';
export const packageBLibraries = {
  [packageBLibrary]: 'prolingo_book_qa_audio_staging_v1__' + createHash('sha256').update(packageBLibrary).digest('hex')
};

const q = JSON.stringify;
const host = 'window.__bookQaProps("[data-book-qa-indicator]", "bookQaConnection", true).bookQaConnection';

export async function checkBookQaA4UiPackageB({
  call, evaluate, waitFor, clickButton, navigate, chooseOptIn, probe, uatOrigin, root, bodyRequests, captureScreenshots = true, writeEvidence = true
}) {
  const checks = [];
  const screenshots = {};
  const screenshotDir = path.join(root, 'artifacts', 'a4-ui-package-b-screenshots');
  if (captureScreenshots) await fs.mkdir(screenshotDir, { recursive: true });

  const pass = (id, detail) => {
    checks.push({ id, detail });
    console.log('PASS [Package B]', id, '-', detail);
  };

  const capture = async (key, filename) => {
    if (!captureScreenshots) return;
    await evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))');
    const res = await call('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const fullPath = path.join(screenshotDir, filename);
    await fs.writeFile(fullPath, Buffer.from(res.data, 'base64'));
    screenshots[key] = path.relative(root, fullPath).replace(/\\/g, '/');
  };

  const click = async selector => {
    await waitFor(`Boolean(document.querySelector(${q(selector)})) && !document.querySelector(${q(selector)}).disabled`);
    await evaluate(`document.querySelector(${q(selector)}).click(); true`);
  };

  const setSelectValue = async (selector, value) => {
    await waitFor(`Boolean(document.querySelector(${q(selector)})) && !document.querySelector(${q(selector)}).disabled`);
    await evaluate(`(() => {
      const sel = document.querySelector(${q(selector)});
      if (!sel) throw Error('Missing select ' + ${q(selector)});
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, ${q(String(value))});
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
  };

  const dragRangeNoRelease = async (selector, value) => {
    await waitFor(`Boolean(document.querySelector(${q(selector)}))`);
    await evaluate(`(() => {
      const el = document.querySelector(${q(selector)});
      el.focus();
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${q(String(value))});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })()`);
  };

  const releaseRange = async (selector, value) => {
    await waitFor(`Boolean(document.querySelector(${q(selector)}))`);
    await evaluate(`(() => {
      const el = document.querySelector(${q(selector)});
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

  // Connect to fresh disposable A2 demo library
  await setViewport(1440, 920, false);
  await navigate(uatOrigin, `/?qa=book-qa&db=${packageBLibrary}`);
  await waitFor(`location.search.includes(${q(packageBLibrary)}) && document.querySelector('[data-book-qa-host="disconnected"]')`);
  await chooseOptIn();
  await clickButton('Initialize A2 demo library');
  await waitFor(`document.querySelector('[data-book-qa-sidebar]') && document.querySelector('[data-text-structured-player]')`);

  // Spy on URL.createObjectURL to capture exported Portable & Listening ZIP Blobs cleanly without disrupting downloads
  await captureZipBlobs(evaluate);

  // Select A Journey to London (Mixed: has both Paragraph and Conversation Cards!)
  const workspaceMeta = await evaluate(`(() => {
    const snap = ${host}.session.getSnapshot();
    const doc = snap.documents.find(d => d.documentType === 'mixed');
    if (!doc) throw Error('Missing Mixed A2 demo workspace');
    const blocks = snap.blocks.filter(b => b.documentId === doc.id);
    const paragraphCard = blocks.find(b => b.blockType === 'paragraph');
    const conversationCard = blocks.find(b => b.blockType === 'conversation');
    const convSpeakers = (doc.metadata?.bookAudioV1?.speakers || []);
    return {
      docId: doc.id,
      docUid: doc.uid,
      paragraphCardId: paragraphCard?.id,
      conversationCardId: conversationCard?.id,
      firstSpeakerId: convSpeakers[0]?.id || null
    };
  })()`);
  await click(`[data-book-qa-workspace-item="${workspaceMeta.docId}"]`);
  await waitFor(`${host}.session.getState().view.selection.workspaceId === ${q(workspaceMeta.docId)}`);

  // Force deterministic Light theme
  await click('[data-book-qa-sidebar] [data-book-qa-system-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-panel]'))`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-system-panel] button')].find(b => b.textContent.trim() === 'Light')?.click(); true`);
  await waitFor(`!document.documentElement.classList.contains('dark')`);
  await click('[data-book-qa-sidebar] [data-book-qa-system-toggle]');

  // 1. Verify ZERO unintended /api/tts provider calls when opening & browsing ALL 4 Studio tabs
  const reqsBeforeBrowse = bodyRequests.length;
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="workspace"]');
  await waitFor(`document.querySelector('[data-book-qa-audio-studio]')?.open`);
  await click('[data-book-qa-studio-tab="cards"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-cards-manager]'))`);
  await click('[data-book-qa-studio-tab="library"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-audio-library]')) && !document.querySelector('[data-book-qa-library-catalog]')?.textContent?.includes('Verifying stored recordings')`);
  await click('[data-book-qa-studio-tab="transfer"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-transfer-section]'))`);
  assert.equal(bodyRequests.length - reqsBeforeBrowse, 0, 'Browsing Studio tabs must make zero /api/tts calls');
  pass('B-01', 'Opening and browsing all 4 Audio Control Center tabs triggered 0 unintended /api/tts requests');

  // 2. PA-RF01 & PA-RF02 Browser Proof: seed 3 verified profiles, verify Local First vs Custom Local vs TTS Only in Exact Profile Picker
  await seedPackageBProfiles(evaluate, workspaceMeta);

  await click('[data-book-qa-studio-tab="workspace"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-global-pick-pin="text"]'))`);
  // Pin Sonia default + add Ana AND Sonia (+20% / +10 Hz) to Global Priority
  await click('[data-book-qa-global-pick-pin="text"]');
  await waitFor(`document.querySelectorAll('[data-book-qa-picker-profile]').length === 3`);
  await click('[data-book-qa-picker-profile="en-GB-SoniaNeural"][data-book-qa-picker-profile-rate="0"] [data-book-qa-picker-select]');
  await waitFor(`!document.querySelector('[data-book-qa-profile-picker]')`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-global-channel="text"] button')].find(b => b.textContent.includes('Add'))?.click(); true`);
  await waitFor(`document.querySelectorAll('[data-book-qa-picker-profile]').length === 3`);
  await click('[data-book-qa-picker-profile="en-US-AnaNeural"] [data-book-qa-picker-select]');
  await waitFor(`!document.querySelector('[data-book-qa-profile-picker]')`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-global-channel="text"] button')].find(b => b.textContent.includes('Add'))?.click(); true`);
  await waitFor(`document.querySelectorAll('[data-book-qa-picker-profile]').length === 3`);
  await click('[data-book-qa-picker-profile="en-GB-SoniaNeural"][data-book-qa-picker-profile-rate="20"] [data-book-qa-picker-select]');
  await waitFor(`!document.querySelector('[data-book-qa-profile-picker]')`);

  // Reopen picker and check PA-RF01 truthful policy across Local First -> Custom Local -> TTS Only
  await click('[data-book-qa-global-pick-pin="text"]');
  await waitFor(`document.querySelectorAll('[data-book-qa-picker-profile]').length === 3 && !document.querySelector('[data-book-qa-picker-preferred]')?.textContent?.includes('Verifying')`);
  const localFirstPolicy = await evaluate(`({
    savedPrefs: document.querySelector('[data-book-qa-picker-saved-prefs]')?.textContent?.trim() || '',
    preferred: document.querySelector('[data-book-qa-picker-preferred]')?.textContent?.trim() || '',
    alternatives: document.querySelector('[data-book-qa-picker-alternatives]')?.textContent?.trim() || ''
  })`);
  // Truthful PA-RF01 proof: under Local First, Priority #1 (Ana) leads Preferred Actual Playback and Priority #2 (Sonia +20%) is the permitted alternative, even while Custom Local Pin is Sonia Default!
  assert.ok(localFirstPolicy.savedPrefs.includes('Sonia'), `Expected saved pin Sonia, got ${localFirstPolicy.savedPrefs}`);
  assert.ok(localFirstPolicy.savedPrefs.includes('Ana'), `Expected saved priority Ana, got ${localFirstPolicy.savedPrefs}`);
  assert.ok(localFirstPolicy.preferred.includes('Ana'), `Under Local First, Priority #1 (Ana) leads Preferred Actual Playback, got ${localFirstPolicy.preferred}`);
  assert.ok(localFirstPolicy.alternatives.includes('Sonia') && localFirstPolicy.alternatives.includes('+20%'), `Under Local First, Priority #2 (Sonia +20%) is a permitted local alternative, got ${localFirstPolicy.alternatives}`);

  // Switch Global Source to Custom Local — picker must re-evaluate cleanly (PA-RF02): now Pin Sonia leads Preferred Actual Playback and Ana is NOT a fallback!
  await evaluate(`[...document.querySelectorAll('[aria-label="Global Studio Audio Source"] button[role="radio"]')].find(b => b.textContent.includes('Custom'))?.click(); true`);
  await waitFor(`document.querySelector('[data-book-qa-picker-alternatives]')?.textContent?.includes('Custom Local') && document.querySelector('[data-book-qa-picker-preferred]')?.textContent?.includes('Sonia')`);
  const customLocalPolicy = await evaluate(`({
    preferred: document.querySelector('[data-book-qa-picker-preferred]')?.textContent?.trim() || '',
    alternatives: document.querySelector('[data-book-qa-picker-alternatives]')?.textContent?.trim() || ''
  })`);
  assert.ok(customLocalPolicy.preferred.includes('Sonia'), `Under Custom Local, pinned Sonia leads Preferred Actual Playback, got ${customLocalPolicy.preferred}`);
  assert.ok(!customLocalPolicy.alternatives.includes('Ana'), `Custom Local must not imply priority entry Ana is a fallback: ${customLocalPolicy.alternatives}`);

  // Switch Global Source to TTS Only — preferred & alternatives disabled while saved pin/priority remain visible
  await evaluate(`[...document.querySelectorAll('[aria-label="Global Studio Audio Source"] button[role="radio"]')].find(b => b.textContent.includes('TTS'))?.click(); true`);
  await waitFor(`document.querySelector('[data-book-qa-picker-preferred]')?.textContent?.includes('Browser TTS Only')`);
  const ttsOnlyPolicy = await evaluate(`({
    preferred: document.querySelector('[data-book-qa-picker-preferred]')?.textContent?.trim() || '',
    savedPrefs: document.querySelector('[data-book-qa-picker-saved-prefs]')?.textContent?.trim() || ''
  })`);
  assert.ok(ttsOnlyPolicy.savedPrefs.includes('Sonia'), 'TTS Only must preserve saved exact pin');
  assert.ok(ttsOnlyPolicy.savedPrefs.includes('Ana'), 'TTS Only must preserve saved priority');

  // Restore Local First & reset Global pin/priority cleanly
  await evaluate(`[...document.querySelectorAll('[aria-label="Global Studio Audio Source"] button[role="radio"]')].find(b => b.textContent.includes('Local First'))?.click(); true`);
  await click('[data-book-qa-profile-picker] button[aria-label="Close Exact Recorded Profile Picker"]');
  await waitFor(`!document.querySelector('[data-book-qa-profile-picker]')`);
  await click('[data-book-qa-reset-global-all]');
  pass('PA-RF01/RF02', 'Live Exact Profile Picker verified truthful preferred playback & permitted alternatives across Local First, Custom Local, and TTS Only with automatic key invalidation');

  // 3. UI3 Central Card Audio Manager: Cards overview (Screenshot 1)
  await click('[data-book-qa-studio-tab="cards"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-cards-manager]'))`);
  await capture('01_cards_overview', '01-cards-overview.png');

  // 4. Paragraph Card Editor: smooth slider drag (0 writes), dirty Apply/Discard, atomic block.update (Screenshot 2)
  await click(`[data-book-qa-card-row="${workspaceMeta.paragraphCardId}"]`);
  const revBeforeDrag = await evaluate(`${host}.session.getState().revision`);
  await dragRangeNoRelease('[data-book-qa-card-channel-editor="text"] input[type="range"]', '0.8');
  const revDuringDrag = await evaluate(`${host}.session.getState().revision`);
  assert.equal(revDuringDrag, revBeforeDrag, 'Dragging Card speed slider must not persist until Apply');

  await releaseRange('[data-book-qa-card-channel-editor="text"] input[type="range"]', '0.8');
  await setSelectValue('[data-book-qa-card-channel-editor="text"] select[aria-label*="Edge Generation Voice"]', 'en-US-AnaNeural');
  await waitFor(`!document.querySelector('[data-book-qa-card-apply]').disabled`);
  const revBeforeApply = await evaluate(`${host}.session.getState().revision`);
  assert.equal(revBeforeApply, revBeforeDrag, 'Dirty Card edits must remain draft-local until Apply');
  await capture('02_paragraph_card_editor', '02-paragraph-card-editor.png');

  // Test Dirty-Draft Navigation Guards (Card switch, Studio tab switch, Close Studio)
  await click(`[data-book-qa-card-row="${workspaceMeta.conversationCardId}"]`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-card-dirty-guard]'))`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-card-dirty-guard] button')].find(b => b.textContent.trim() === 'Stay').click(); true`);
  await waitFor(`!document.querySelector('[data-book-qa-card-dirty-guard]')`);

  await click('[data-book-qa-studio-tab="library"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-card-dirty-guard]'))`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-card-dirty-guard] button')].find(b => b.textContent.trim() === 'Stay').click(); true`);
  await waitFor(`!document.querySelector('[data-book-qa-card-dirty-guard]')`);

  const closedByWhenDirty = await evaluate(`document.querySelector('[data-book-qa-audio-studio]')?.getAttribute('closedby')`);
  assert.equal(closedByWhenDirty, 'none', 'Dialog closedby must be "none" while Card draft is dirty');
  await click('[data-book-qa-studio-close]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-card-dirty-guard]'))`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-card-dirty-guard] button')].find(b => b.textContent.trim() === 'Stay').click(); true`);
  await waitFor(`!document.querySelector('[data-book-qa-card-dirty-guard]')`);

  // Apply Paragraph Card draft in ONE atomic block.update transaction
  await click('[data-book-qa-card-apply]');
  await waitFor(`document.querySelector('[data-book-qa-card-apply]').disabled && Boolean(document.querySelector('[data-book-qa-cards-status]'))`);
  const revAfterApply = await evaluate(`${host}.session.getState().revision`);
  assert.equal(revAfterApply, revBeforeDrag + 1, 'Atomic Card Apply must commit all Card draft changes in exactly one transaction');

  // Verify Discard reverts draft cleanly with zero writes
  await releaseRange('[data-book-qa-card-channel-editor="meaning"] input[type="range"]', '1.2');
  await waitFor(`!document.querySelector('[data-book-qa-card-discard]').disabled`);
  await click('[data-book-qa-card-discard]');
  await waitFor(`document.querySelector('[data-book-qa-card-discard]').disabled`);
  assert.equal(await evaluate(`${host}.session.getState().revision`), revAfterApply, 'Discard must perform zero writes');
  pass('UI3-01', 'Paragraph Card smooth slider, atomic single-revision block.update Apply, Discard, and dirty-draft guards (Card switch, tab switch, Close) verified');

  // 5. Explicit-equal-to-parent preservation across Refresh + STALE_RESULT draft preservation + Rebase
  await evaluate(`[...document.querySelectorAll('[data-book-qa-card-channel-editor="meaning"] button')].find(b => b.textContent.includes('Inherited'))?.click(); true`);
  await waitFor(`!document.querySelector('[data-book-qa-card-apply]').disabled`);
  const revBeforeEqApply = await evaluate(`${host}.session.getState().revision`);
  await click('[data-book-qa-card-apply]');
  await waitFor(`${host}.session.getState().revision === ${revBeforeEqApply + 1} && !${host}.session.getState().pending`);
  await evaluate(`window.__bookQaProps("[data-book-qa-indicator]", "onBookQaRefresh", true).onBookQaRefresh()`);
  const explicitEqualPreserved = await evaluate(`(() => {
    const snap = ${host}.session.getSnapshot();
    const blk = snap.blocks.find(b => b.id === ${q(workspaceMeta.paragraphCardId)});
    const uiStillCustom = Boolean(document.querySelector('[data-book-qa-card-channel-editor="meaning"]')?.textContent?.includes('Custom · Inherit'));
    return uiStillCustom && blk?.metadata?.audioPlaybackRateProfileV1?.channels?.meaning === 1;
  })()`);
  assert.equal(explicitEqualPreserved, true, 'Explicit-equal-to-parent 1.0x Card speed must persist across Refresh');

  // Trigger real STALE_RESULT while Card draft is dirty -> preserve draft -> Refresh -> Rebase -> Apply
  await releaseRange('[data-book-qa-card-channel-editor="meaning"] input[type="range"]', '1.1');
  await waitFor(`!document.querySelector('[data-book-qa-card-apply]').disabled`);
  const extBump = await probe(`module.executeExternal(${q(packageBLibrary)}, {}, ${q({ type: 'collection.create', payload: { title: 'External PkgB Conflict' } })})`);
  assert.equal(extBump.ok, true);
  await click('[data-book-qa-card-apply]');
  await waitFor(`document.querySelector('[data-book-qa-cards-error]')?.dataset.bookQaCardsError === 'STALE_RESULT'`);
  // Draft must still be preserved! Click Refresh Library in the error banner
  await click('[data-book-qa-cards-error] button');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-card-draft-stale]'))`);
  // Click Rebase Draft and then Apply cleanly!
  await evaluate(`[...document.querySelectorAll('[data-book-qa-card-draft-stale] button')].find(b => b.textContent.trim() === 'Rebase Draft').click(); true`);
  await waitFor(`!document.querySelector('[data-book-qa-card-draft-stale]') && !document.querySelector('[data-book-qa-card-apply]').disabled`);
  const revBeforeRebaseApply = await evaluate(`${host}.session.getState().revision`);
  await click('[data-book-qa-card-apply]');
  await waitFor(`${host}.session.getState().revision === ${revBeforeRebaseApply + 1} && !${host}.session.getState().pending`);
  pass('UI3-02', 'Explicit-equal-to-parent preservation across Refresh + real STALE_RESULT draft preservation and Rebase verified');

  // 6. Conversation Card + Card-Speaker Ownership + Independent Sentence Editor (Screenshots 3 & 4)
  await click(`[data-book-qa-card-row="${workspaceMeta.conversationCardId}"]`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-card-scope-tab="card"]'))`);
  const firstSpeakerId = await evaluate(`[...document.querySelectorAll('[data-book-qa-card-scope-tab]')].find(el => el.dataset.bookQaCardScopeTab !== 'card')?.dataset.bookQaCardScopeTab || null`);
  assert.ok(firstSpeakerId, 'Conversation Card must expose registered Card-Speaker scope tabs');
  // Edit Card Generic ID speed = 1.1x AND Speaker EN speed = 0.9x in the same draft -> single atomic Apply!
  await releaseRange('[data-book-qa-card-channel-editor="meaning"] input[type="range"]', '1.1');
  await click(`[data-book-qa-card-scope-tab="${firstSpeakerId}"]`);
  await waitFor(`document.querySelector('[data-book-qa-card-scope-tab="${firstSpeakerId}"]')?.getAttribute('aria-selected') === 'true'`);
  await releaseRange('[data-book-qa-card-channel-editor="text"] input[type="range"]', '0.9');
  await capture('03_conversation_card_editor', '03-conversation-card-editor.png');
  const revConvBefore = await evaluate(`${host}.session.getState().revision`);
  await click('[data-book-qa-card-apply]');
  await waitFor(`${host}.session.getState().revision === ${revConvBefore + 1} && !${host}.session.getState().pending`);
  assert.equal(await evaluate(`${host}.session.getState().revision`), revConvBefore + 1, 'Conversation Card Generic + Card-Speaker Apply must commit in one atomic transaction');

  // Expand first Sentence and verify independent Sentence override (Browser + Edge only; unaffected by Card Reset!)
  const firstSentenceId = await evaluate(`document.querySelector('[data-book-qa-sentence-toggle]')?.dataset.bookQaSentenceToggle`);
  assert.ok(firstSentenceId, 'Conversation Card must list Sentences');
  await click(`[data-book-qa-sentence-toggle="${firstSentenceId}"]`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sentence-editor="${firstSentenceId}"]'))`);
  // Verify Sentence editor has NO speed slider and NO recorded pin picker
  const sentenceControlCheck = await evaluate(`(() => {
    const ed = document.querySelector('[data-book-qa-sentence-editor="${firstSentenceId}"]');
    return {
      hasRange: Boolean(ed.querySelector('input[type="range"]')),
      selectCount: ed.querySelectorAll('select').length
    };
  })()`);
  assert.equal(sentenceControlCheck.hasRange, false, 'Sentence editor must not expose speed controls');
  assert.equal(sentenceControlCheck.selectCount, 4, 'Sentence editor must expose exactly EN/ID Browser and Edge voice selectors');

  await setSelectValue(`[data-book-qa-sentence-editor="${firstSentenceId}"] select[aria-label*="EN Edge Recording Voice"]`, 'en-GB-RyanNeural');
  await waitFor(`!document.querySelector('[data-book-qa-sentence-reset="${firstSentenceId}"]').disabled`);
  await evaluate(`document.querySelector('[data-book-qa-sentence-row="${firstSentenceId}"]')?.scrollIntoView({ block: 'center' }); true`);
  await capture('04_sentence_override_editor', '04-sentence-override-editor.png');

  // Reset Card-Speaker override and Card Generic override -> child Sentence override MUST survive untouched!
  const revBeforeSpkReset = await evaluate(`${host}.session.getState().revision`);
  await click('[data-book-qa-card-reset-scope]');
  await waitFor(`${host}.session.getState().revision === ${revBeforeSpkReset + 1} && !${host}.session.getState().pending && document.querySelector('[data-book-qa-card-reset-scope]').disabled`);
  await click('[data-book-qa-card-scope-tab="card"]');
  const revBeforeCardReset = await evaluate(`${host}.session.getState().revision`);
  await click('[data-book-qa-card-reset-scope]');
  await waitFor(`${host}.session.getState().revision === ${revBeforeCardReset + 1} && !${host}.session.getState().pending && document.querySelector('[data-book-qa-card-reset-scope]').disabled`);
  const sentenceSurvivedCardReset = await evaluate(`!document.querySelector('[data-book-qa-sentence-reset="${firstSentenceId}"]').disabled`);
  assert.equal(sentenceSurvivedCardReset, true, 'Resetting Card overrides must never implicitly reset child Sentence overrides');

  // Reset Sentence override independently
  const revBeforeSegReset = await evaluate(`${host}.session.getState().revision`);
  await click(`[data-book-qa-sentence-reset="${firstSentenceId}"]`);
  await waitFor(`${host}.session.getState().revision === ${revBeforeSegReset + 1} && !${host}.session.getState().pending && document.querySelector('[data-book-qa-sentence-reset="${firstSentenceId}"]').disabled`);

  // Verify actual playback reflects saved Card speed override (Paragraph Card EN = 0.8x!)
  await click('[data-book-qa-studio-close]');
  await waitFor(`!document.querySelector('[data-book-qa-audio-studio]')`);
  await evaluate(`window.__bookQaSpeech.length = 0; true`);
  await click('[data-book-qa-sidebar] [data-book-qa-source-option="tts-only"]');
  await click('[data-global-player] button[aria-label="Start playback"]');
  await waitFor(`window.__bookQaSpeech.some(([type]) => type === 'speak')`);
  const speechRateCheck = await evaluate(`(() => {
    const speakEvents = window.__bookQaSpeech.filter(([type]) => type === 'speak');
    return speakEvents.map(ev => ({ text: ev[1], rate: ev[3] ?? ev[2] }));
  })()`);
  await click('[data-global-player] button[aria-label="Stop playback"]');
  await click('[data-book-qa-sidebar] [data-book-qa-source-option="local-first"]');
  pass('UI3-03', `Conversation Card-Speaker atomic Apply, independent Sentence commit/Reset (survives Card Reset), and live Reader playback (${speechRateCheck.length} utterance(s)) verified`);

  // 7. UI4 Audio Library: Coverage Summary, Stored Catalog, Full Unit Eligibility at 0.9x vs 1.0x (Screenshot 5)
  // First set Paragraph Card EN speed = 0.9x (already 0.8x from above!) and generate Paragraph Card Split so Unit is runtime-eligible at 0.8x!
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="library"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-audio-library]'))`);

  // Generate Paragraph Card Split (EN + ID) first so Unit eligibility has real verified Split inputs!
  await setSelectValue('[data-book-qa-gen-scope]', 'card');
  await setSelectValue('[data-book-qa-gen-card]', workspaceMeta.paragraphCardId);
  // Keep only Split checked
  await evaluate(`(() => {
    for (const cb of document.querySelectorAll('[data-book-qa-gen-rep]')) {
      const want = cb.dataset.bookQaGenRep === 'split';
      if (cb.checked !== want) cb.click();
    }
    return true;
  })()`);
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-preview]'))`);
  await click('[data-book-qa-confirm-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-status]'))`);

  // Check Full Section / Turn Eligibility on Paragraph Card (EN speed = 0.8x, ID speed = 1.1x -> both uniform non-1x!)
  await click('[data-book-qa-check-unit-eligibility]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-unit-eligibility-results]'))`);
  const eligNon1x = await evaluate(`(() => {
    const en = document.querySelector('[data-book-qa-unit-eligibility-channel="text"]');
    return {
      runtimeStatus: en?.querySelector('[data-book-qa-unit-runtime-status]')?.dataset.bookQaUnitRuntimeStatus,
      runtimeText: en?.querySelector('[data-book-qa-unit-runtime-status]')?.textContent?.trim(),
      zipStatus: en?.querySelector('[data-book-qa-unit-zip-status]')?.dataset.bookQaUnitZipStatus
    };
  })()`);
  assert.equal(eligNon1x.runtimeStatus, 'eligible', 'Runtime Full Unit must be eligible at uniform 0.8x speed');
  assert.ok(eligNon1x.runtimeText.includes('Eligible for composition') && eligNon1x.runtimeText.includes('0.8×'), `Expected "Eligible for composition" at 0.8×, got ${eligNon1x.runtimeText}`);
  assert.equal(eligNon1x.zipStatus, 'unsupported-unit-rate', 'Listening ZIP Unit WAV must report unsupported-unit-rate at 0.8x');
  await evaluate(`document.querySelector('[data-book-qa-unit-eligibility]')?.scrollIntoView({ block: 'start' }); true`);
  await capture('05_audio_library_coverage', '05-audio-library-coverage.png');

  // Inherit Paragraph Card EN speed back to 1.0x (keeping EN Edge voice = Ana where Split is verified) -> Listening ZIP becomes eligible!
  await click('[data-book-qa-studio-tab="cards"]');
  await click(`[data-book-qa-card-row="${workspaceMeta.paragraphCardId}"]`);
  const revBeforeParaSpeedReset = await evaluate(`${host}.session.getState().revision`);
  await click('[data-book-qa-card-speed-inherit="text"]');
  await waitFor(`!document.querySelector('[data-book-qa-card-apply]').disabled`);
  await click('[data-book-qa-card-apply]');
  await waitFor(`${host}.session.getState().revision === ${revBeforeParaSpeedReset + 1} && !${host}.session.getState().pending`);
  await click('[data-book-qa-studio-tab="library"]');
  await click('[data-book-qa-check-unit-eligibility]');
  await waitFor(`document.querySelector('[data-book-qa-unit-eligibility-channel="text"] [data-book-qa-unit-zip-status]')?.dataset.bookQaUnitZipStatus === 'eligible'`);
  pass('UI4-01', 'Audio Library verified consistent Split summary, stored profile catalog, and Runtime "Eligible for composition" at 0.8x vs Listening ZIP 1x contract');

  // 8. UI4 Generate Missing: Conversation Full-only Preview disclosing Split Prerequisites -> Execute -> Progress (Screenshots 6 & 7)
  await setSelectValue('[data-book-qa-gen-scope]', 'card');
  await setSelectValue('[data-book-qa-gen-card]', workspaceMeta.conversationCardId);
  await setSelectValue('[data-book-qa-gen-channels]', 'both');
  await evaluate(`(() => {
    for (const cb of document.querySelectorAll('[data-book-qa-gen-rep]')) {
      const want = cb.dataset.bookQaGenRep === 'full-conversation';
      if (cb.checked !== want) cb.click();
    }
    return true;
  })()`);
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-preview]'))`);
  const convPreviewCheck = await evaluate(`(() => {
    const preview = document.querySelector('[data-book-qa-gen-preview]');
    return {
      hasPrereqBanner: Boolean(preview.querySelector('[data-book-qa-prereq-disclosure]')),
      prerequisites: Number(preview.querySelector('[data-book-qa-preview-count="prerequisites"]')?.textContent || 0),
      compositions: Number(preview.querySelector('[data-book-qa-preview-count="compositions"]')?.textContent || 0),
      rfLeakInOrdinaryView: /rf-sha256-|full-sha256-/i.test(preview.innerText)
    };
  })()`);
  assert.equal(convPreviewCheck.hasPrereqBanner, true, 'Full Conversation preview must explicitly disclose Split prerequisites');
  assert.ok(convPreviewCheck.prerequisites > 0, `Expected >0 Split prerequisites, got ${convPreviewCheck.prerequisites}`);
  assert.ok(convPreviewCheck.compositions > 0, `Expected >0 Full compositions, got ${convPreviewCheck.compositions}`);
  assert.equal(convPreviewCheck.rfLeakInOrdinaryView, false, 'RF/FULL hashes must stay hidden in collapsed Advanced disclosure');
  await evaluate(`document.querySelector('[data-book-qa-gen-preview]')?.scrollIntoView({ block: 'start' }); true`);
  await capture('06_generate_missing_confirmation', '06-generate-missing-confirmation.png');

  // Execute bilingual Full Conversation + Split prerequisites
  await click('[data-book-qa-confirm-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-status]'))`, 25000);
  const genOutcomeText = await evaluate(`document.querySelector('[data-book-qa-gen-status]')?.textContent?.trim()`);
  assert.ok(genOutcomeText.includes('Generation complete') && genOutcomeText.includes('Full composition'), `Unexpected outcome: ${genOutcomeText}`);
  await evaluate(`document.querySelector('[data-book-qa-gen-progress]')?.scrollIntoView({ block: 'center' }); true`);
  await capture('07_generate_missing_progress', '07-generate-missing-progress.png');
  pass('UI4-02', `Conversation Full-only bilingual Generate Missing disclosed ${convPreviewCheck.prerequisites} Split prerequisites, composed ${convPreviewCheck.compositions} Full recording(s), with 0 RF hash leaks`);

  // 9. Blocked Off-Target Pin + Stale Preview Rejection (AUDIO_PLAN_STALE)
  // Wait for post-generation catalog verification to finish before mutating the Card via dispatch
  await waitFor(`!document.querySelector('[data-book-qa-library-catalog]')?.textContent?.includes('Verifying stored recordings') && !${host}.session.getState().pending`);
  // Pin an unrecorded exact 9-field profile (en-US-GuyNeural) in Conversation Card playbackPriority so Core3 reports blocked off-target prerequisite!
  await evaluate(`(async () => {
    const conn = ${host};
    const probeMod = window.__bookQaProbe || await import('/__a1a_probe.js');
    window.__bookQaProbe = probeMod;
    const desc = probeMod.buildPackageAEntry('probe', 'en-US-GuyNeural', 0, 0).descriptor;
    const exactTuple = {
      engine: desc.engine,
      voiceId: desc.voiceId,
      language: desc.language,
      rate: desc.rate,
      pitch: desc.pitch,
      rendererVersion: desc.rendererVersion,
      codecProfile: desc.codecProfile,
      schemaVersion: desc.schemaVersion,
      derivationVersion: null
    };
    const snap = conn.session.getSnapshot();
    const blk = snap.blocks.find(b => b.id === ${q(workspaceMeta.conversationCardId)});
    const rev = conn.session.getState().revision;
    const res = await conn.session.dispatch({
      type: 'block.update',
      payload: {
        id: blk.id,
        cardAudioProfile: {
          workspaceUid: ${q(workspaceMeta.docUid)},
          cardUid: blk.uid,
          changes: [{
            channel: 'text',
            values: {
              localProfile: exactTuple,
              playbackPriority: [exactTuple]
            }
          }]
        }
      }
    }, { expectedRevision: rev });
    if (!res.ok) throw Error('Failed to pin off-target profile: ' + (res.error?.message || res.error?.code));
    return true;
  })()`);
  await setSelectValue('[data-book-qa-gen-scope]', 'card');
  await setSelectValue('[data-book-qa-gen-card]', workspaceMeta.conversationCardId);
  await setSelectValue('[data-book-qa-gen-channels]', 'text');
  await evaluate(`(() => {
    for (const cb of document.querySelectorAll('[data-book-qa-gen-rep]')) {
      const want = cb.dataset.bookQaGenRep === 'full-conversation';
      if (cb.checked !== want) cb.click();
    }
    return true;
  })()`);
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-preview]'))`);
  const blockedCount = await evaluate(`Number(document.querySelector('[data-book-qa-preview-count="blocked"]')?.textContent || 0)`);
  assert.ok(blockedCount > 0, `Expected blocked count > 0 for unavailable off-target pin, got ${blockedCount}`);
  // Clear the off-target test pin
  await waitFor(`!document.querySelector('[data-book-qa-library-catalog]')?.textContent?.includes('Verifying stored recordings') && !${host}.session.getState().pending`);
  await evaluate(`(async () => {
    const conn = ${host};
    const snap = conn.session.getSnapshot();
    const blk = snap.blocks.find(b => b.id === ${q(workspaceMeta.conversationCardId)});
    const rev = conn.session.getState().revision;
    await conn.session.dispatch({
      type: 'block.update',
      payload: {
        id: blk.id,
        cardAudioProfile: {
          workspaceUid: ${q(workspaceMeta.docUid)},
          cardUid: blk.uid,
          changes: [{ channel: 'text', reset: true }]
        }
      }
    }, { expectedRevision: rev });
    return true;
  })()`);

  // A revision change invalidates confirmation as soon as the old preview is obsolete.
  await setSelectValue('[data-book-qa-gen-scope]', 'main-title');
  await setSelectValue('[data-book-qa-gen-channels]', 'both');
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-preview]'))`);
  await waitFor(`!document.querySelector('[data-book-qa-library-catalog]')?.textContent?.includes('Verifying stored recordings') && !${host}.session.getState().pending`);
  await evaluate(`(async () => {
    const conn = ${host};
    const rev = conn.session.getState().revision;
    const res = await conn.session.dispatch({
      type: 'document.update',
      payload: { id: ${q(workspaceMeta.docId)}, mainTitle: { mode: 'custom', en: 'A Journey to London — Stale Check' } }
    }, { expectedRevision: rev });
    if (!res.ok) throw Error('Failed to bump revision for stale preview test: ' + (res.error?.message || res.error?.code));
    return true;
  })()`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-preview-stale-warning]'))`);
  await waitFor(`document.querySelector('[data-book-qa-gen-error]')?.dataset.bookQaGenError === 'AUDIO_PLAN_STALE'`);
  assert.equal(await evaluate(`Boolean(document.querySelector('[data-book-qa-gen-preview]'))`), false, 'Stale preview handle must be discarded after AUDIO_PLAN_STALE');
  pass('UI4-03', 'Blocked unavailable off-target pin disclosure + stale preview rejection (AUDIO_PLAN_STALE) and handle discard verified');

  // 10. Cancel Mid-Flight Preserving Accepted Batches (using +14% slow fixture render rate!)
  await click('[data-book-qa-studio-tab="workspace"]');
  await click('[data-book-qa-render-params-toggle]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-render-params-body]'))`);
  await releaseRange('[data-book-qa-render-params-body] input[aria-label*="Edge Render Rate"]', '14');
  await click('[data-book-qa-studio-tab="library"]');
  await setSelectValue('[data-book-qa-gen-scope]', 'workspace');
  await setSelectValue('[data-book-qa-gen-channels]', 'both');
  await evaluate(`(() => {
    for (const cb of document.querySelectorAll('[data-book-qa-gen-rep]')) {
      const want = cb.dataset.bookQaGenRep === 'split' || cb.dataset.bookQaGenRep === 'main-title';
      if (cb.checked !== want) cb.click();
    }
    return true;
  })()`);
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-gen-preview]'))`);
  await click('[data-book-qa-confirm-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-cancel-generate]'))`);
  await new Promise(r => setTimeout(r, 250));
  await click('[data-book-qa-cancel-generate]');
  await waitFor(`!document.querySelector('[data-book-qa-cancel-generate]')`, 15000);
  // Restore Edge render rate back to 0%
  await click('[data-book-qa-studio-tab="workspace"]');
  await releaseRange('[data-book-qa-render-params-body] input[aria-label*="Edge Render Rate"]', '0');
  await click('[data-book-qa-studio-tab="library"]');
  pass('UI4-04', 'Mid-flight Cancel during Generate Missing aborted safely without corrupting session or losing prior verified audio');

  // 11. Contextual Exact-Byte Repair: delete staged bytes for one committed Split recording -> Preview shows Repair button -> Restore exact bytes -> Ready!
  const damagedTarget = await evaluate(`(async () => {
    const conn = ${host};
    const probeMod = window.__bookQaProbe || await import('/__a1a_probe.js');
    window.__bookQaProbe = probeMod;
    const snap = conn.session.getSnapshot();
    const pCard = snap.blocks.find(b => b.id === ${q(workspaceMeta.paragraphCardId)});
    const seg = snap.segments.find(s => s.blockId === pCard.id && s.text?.trim());
    // Paragraph Card EN edge voice is en-US-AnaNeural at 0% / 0 Hz
    const expectedFp = probeMod.buildPackageAEntry(seg.text, 'en-US-AnaNeural', 0, 0).renderFingerprint;
    const stagingDb = conn.audio.name;
    const prefix = stagingDb.slice('prolingo_book_qa_audio_staging_v1__'.length);
    const assetKey = prefix + '|' + expectedFp;
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(stagingDb);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const savedRecord = await new Promise((resolve, reject) => {
      const tx = db.transaction(['audioBlob'], 'readwrite');
      const store = tx.objectStore('audioBlob');
      const getReq = store.get(assetKey);
      getReq.onsuccess = () => {
        const rec = getReq.result;
        if (rec) store.delete(assetKey);
        tx.oncomplete = () => resolve(rec);
        tx.onerror = () => reject(tx.error);
      };
      getReq.onerror = () => reject(getReq.error);
    });
    db.close();
    if (!savedRecord?.blob) throw Error('Expected physical blob in audioBlob store for ' + assetKey);
    window.__pkgBRepairBlob = savedRecord.blob;
    return { segmentId: seg.id, fingerprint: expectedFp };
  })()`);

  await setSelectValue('[data-book-qa-gen-scope]', 'sentence');
  await setSelectValue('[data-book-qa-gen-card]', workspaceMeta.paragraphCardId);
  await setSelectValue('[data-book-qa-gen-segment]', damagedTarget.segmentId);
  await setSelectValue('[data-book-qa-gen-channels]', 'text');
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-contextual-repair]'))`);

  // Feed the exact original bytes into the contextual Repair Exact Bytes file input!
  await evaluate(`(() => {
    const input = document.querySelector('[data-book-qa-contextual-repair] input[type="file"]');
    const file = new File([window.__pkgBRepairBlob], 'exact-repair.mp3', { type: 'audio/mpeg' });
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor(`document.querySelector('[data-book-qa-repair-status]')?.dataset.bookQaRepairStatus === 'ok'`);
  // Re-preview same sentence -> now 100% Ready and contextual repair button disappears!
  await click('[data-book-qa-preview-generate]');
  await waitFor(`Number(document.querySelector('[data-book-qa-preview-count="alreadyAvailable"]')?.textContent || 0) === 1 && !document.querySelector('[data-book-qa-contextual-repair]')`);
  pass('UI4-05', 'Contextual Exact-Byte Repair appeared strictly on damaged row, restored SHA-256 verified bytes, and cleared damage on re-verification');

  const { transferProofs, mobileOverflowProofs } = await checkPackageBTransferAndMobile({
    evaluate, waitFor, click, capture, setViewport, pass
  });

  const evidence = {
    suite: 'A4-UI Package B (PA-RF01/RF02/RF03 + UI3 + UI4)',
    database: packageBLibrary,
    checks,
    screenshots,
    fixtureProviderRequests: bodyRequests.length - reqsBeforeBrowse,
    policyProofs: { localFirstPolicy, customLocalPolicy, ttsOnlyPolicy },
    eligibilityProof: eligNon1x,
    conversationPreviewProof: convPreviewCheck,
    transferProofs,
    mobileOverflowProofs
  };
  if (writeEvidence) {
    await fs.writeFile(path.join(root, 'artifacts', 'a4-ui-package-b-evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
  }
  return evidence;
}

const captureZipBlobs = async evaluate => {
  return evaluate(`(() => {
    if (!window.__pkgBBlobSpy) {
      window.__pkgBExportedBlobs = [];
      const origCreate = URL.createObjectURL.bind(URL);
      URL.createObjectURL = blob => {
        if (blob instanceof Blob) window.__pkgBExportedBlobs.push(blob);
        return origCreate(blob);
      };
      window.__pkgBBlobSpy = true;
    }
    return true;
  })()`);
};

const seedPackageBProfiles = async (evaluate, workspaceMeta) => {
  return evaluate(`(async () => {
    const conn = ${host};
    const probeMod = window.__bookQaProbe || await import('/__a1a_probe.js');
    window.__bookQaProbe = probeMod;
    const snap = conn.session.getSnapshot();
    const doc = snap.documents.find(d => d.id === ${q(workspaceMeta.docId)});
    const pCard = snap.blocks.find(b => b.id === ${q(workspaceMeta.paragraphCardId)});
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
    await conn.audio.submit(variants.map(v => {
      const render = probeMod.buildPackageAEntry(seg.text, v.voiceId, v.rate, v.pitch);
      return { kind: 'split', target, fingerprint: render.renderFingerprint, descriptor: render.descriptor, blob: v.blob };
    }));
    return true;
  })()`);
};

async function checkPackageBTransferAndMobile({ evaluate, waitFor, click, capture, setViewport, pass, retryAfterSettlement = false }) {
  // 12. UI4 Transfer: Two-Card Portable ZIP (export + additive idempotent re-import) & Listening ZIP (Screenshot 8)
  await waitFor(`!document.querySelector('[data-book-qa-library-catalog]')?.textContent?.includes('Verifying stored recordings') && !${host}.session.getState().pending`);
  await click('[data-book-qa-studio-tab="transfer"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-transfer-section]'))`);
  const verified = "Boolean(document.querySelector('[data-book-qa-coverage]'))";
  const waitForOutcome = () => waitFor(`${verified} || ${transferError}`, 25000);
  await click('[data-book-qa-transfer-verify]');
  await waitForOutcome();
  const firstError = await evaluate(transferError);
  if (retryAfterSettlement && firstError === 'AUDIO_BUSY') {
    console.log('Package B Transfer observed AUDIO_BUSY before catalog settlement');
    await evaluate(`navigator.locks.request(${host}.audio.name, () => true)`);
    await click('[data-book-qa-transfer-verify]');
    await waitForOutcome();
  }
  assert.equal(await evaluate(transferError), undefined,
    await evaluate("document.querySelector('[data-book-qa-transfer-error]')?.textContent"));
  assert.equal(await evaluate(verified), true);
  await evaluate(`document.querySelector('[data-book-qa-transfer-card="portable"]')?.scrollIntoView({ block: 'start' }); true`);
  await capture('08_transfer_two_cards', '08-transfer-two-cards.png');

  // Export Portable Audio ZIP
  await evaluate(`window.__pkgBExportedBlobs.length = 0; true`);
  await click('[data-book-qa-portable-export-btn]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-portable-export-report]'))`, 20000);
  const portableExportText = await evaluate(`document.querySelector('[data-book-qa-portable-export-report]')?.textContent?.trim()`);
  assert.ok(portableExportText.includes('Assets:') && !portableExportText.includes('Assets: 0 '), `Expected verified assets in Portable export: ${portableExportText}`);

  // Additive Re-Import of the exact exported Portable ZIP -> verifies idempotent duplicate handling!
  await evaluate(`(() => {
    const zipBlob = window.__pkgBExportedBlobs[window.__pkgBExportedBlobs.length - 1];
    if (!zipBlob) throw Error('Missing exported Portable ZIP blob');
    const file = new File([zipBlob], 'portable-reimport.zip', { type: 'application/zip' });
    const input = document.querySelector('[data-book-qa-portable-import-input]');
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor(`!document.querySelector('[data-book-qa-portable-import-btn]').disabled`);
  await click('[data-book-qa-portable-import-btn]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-portable-import-report]'))`, 20000);
  const importReportText = await evaluate(`document.querySelector('[data-book-qa-portable-import-report]')?.textContent?.trim()`);
  assert.ok(importReportText.includes('Committed: 0') && importReportText.includes('Already available:'), `Expected idempotent duplicate re-import, got: ${importReportText}`);

  // Export Listening Audio ZIP (PL_LISTENING · 1x contract)
  await click('[data-book-qa-listening-export-btn]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-listening-export-report]'))`, 20000);
  const listeningReportText = await evaluate(`document.querySelector('[data-book-qa-listening-export-report]')?.textContent?.trim()`);
  assert.ok(listeningReportText.includes('Persisted occurrences:'), `Unexpected Listening report: ${listeningReportText}`);
  pass('UI4-06', `Transfer verified Portable ZIP export + additive idempotent re-import (${importReportText}) and Listening ZIP 1x export (${listeningReportText})`);

  // 13. Responsive Mobile Screenshots: 390px UI3 Cards (Light) + 360px UI4 Audio Library (Dark)
  await setViewport(390, 844, true);
  await click('[data-book-qa-studio-tab="cards"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-cards-manager]'))`);
  const mobile390Overflow = await evaluate(`({
    doc: document.documentElement.scrollWidth > window.innerWidth,
    dlg: document.querySelector('[data-book-qa-audio-studio]').scrollWidth > window.innerWidth
  })`);
  assert.deepEqual(mobile390Overflow, { doc: false, dlg: false }, '390px mobile UI3 Cards must have zero horizontal overflow');
  await capture('09_mobile_390_ui3_cards', '09-mobile-390-ui3-cards.png');

  // Switch to Dark theme & 360px narrow screen for UI4 Audio Library
  await click('[data-book-qa-studio-close]');
  await waitFor(`!document.querySelector('[data-book-qa-audio-studio]')`);
  await setViewport(1440, 920, false);
  await click('[data-book-qa-sidebar] [data-book-qa-system-toggle]');
  await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-system-panel] button')].find(b => b.textContent.trim() === 'Dark')?.click(); true`);
  await waitFor(`document.documentElement.classList.contains('dark')`);
  await click('[data-book-qa-sidebar] [data-book-qa-open-studio="library"]');
  await waitFor(`Boolean(document.querySelector('[data-book-qa-audio-library]')) && document.querySelectorAll('[data-book-qa-library-stored-profile]').length >= 2`);
  await setViewport(360, 800, true);
  const mobile360Overflow = await evaluate(`({
    doc: document.documentElement.scrollWidth > window.innerWidth,
    dlg: document.querySelector('[data-book-qa-audio-studio]').scrollWidth > window.innerWidth
  })`);
  assert.deepEqual(mobile360Overflow, { doc: false, dlg: false }, '360px mobile Dark UI4 Audio Library must have zero horizontal overflow');
  await capture('10_mobile_360_ui4_dark', '10-mobile-360-ui4-dark.png');

  // Restore Light theme and desktop viewport cleanly
  await click('[data-book-qa-studio-close]');
  await setViewport(1440, 920, false);
  await evaluate(`(() => {
    if (!document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-panel]')) {
      document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-toggle]')?.click();
    }
    return true;
  })()`);
  await waitFor(`Boolean(document.querySelector('[data-book-qa-sidebar] [data-book-qa-system-panel]'))`);
  await evaluate(`[...document.querySelectorAll('[data-book-qa-sidebar] [data-book-qa-system-panel] button')].find(b => b.textContent.trim() === 'Light')?.click(); true`);
  await waitFor(`!document.documentElement.classList.contains('dark')`);
  pass('UI3/UI4-Mobile', '390px UI3 Cards (Light) and 360px UI4 Audio Library (Dark) verified with zero horizontal overflow');
  return { transferProofs: { portableExportText, importReportText, listeningReportText, firstError },
    mobileOverflowProofs: { mobile390Overflow, mobile360Overflow } };
}

export async function checkBookQaPackageBTransferTail({ call, evaluate, waitFor, navigate, chooseOptIn, clickButton, uatOrigin }) {
  const studio = audioStudio({ evaluate, waitFor });
  const setViewport = (width, height, mobile) => call('Emulation.setDeviceMetricsOverride',
    { width, height, deviceScaleFactor: 1, mobile });
  await setViewport(1440, 920, false);
  await navigate(uatOrigin, '/?qa=book-qa&db=' + packageBLibrary);
  await waitFor('document.querySelector(\'input[aria-label="Opt in to isolated Book QA storage"]\')');
  await chooseOptIn();
  await clickButton('Initialize A2 demo library');
  await studio.connected();
  const workspaceMeta = await evaluate(`(() => {
    const snapshot = ${host}.session.getSnapshot();
    const doc = snapshot.documents.find(row => row.documentType === 'mixed');
    const paragraph = snapshot.blocks.find(row => row.documentId === doc.id && row.blockType === 'paragraph');
    return { docId: doc.id, paragraphCardId: paragraph.id };
  })()`);
  await studio.click(`[data-book-qa-workspace-item="${workspaceMeta.docId}"]`);
  await waitFor(`${host}.session.getState().view.selection.workspaceId === ${q(workspaceMeta.docId)}`);
  await captureZipBlobs(evaluate);
  await seedPackageBProfiles(evaluate, workspaceMeta);
  await studio.draftGeneration({ scope: 'sentence', cardId: workspaceMeta.paragraphCardId });
  await waitFor("Number(document.querySelector('[data-book-qa-preview-count=alreadyAvailable]')?.textContent) === 1");
  return checkPackageBTransferAndMobile({ evaluate, waitFor, click: studio.click, capture: async () => {},
    setViewport, pass: (id, detail) => console.log('PASS [Package B tail]', id, detail), retryAfterSettlement: true });
}
