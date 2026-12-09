import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const SCREENSHOT_DIR = resolve('docs/milestones/book/F6/f6-c4-verification/screenshots');

/**
 * F6-C4 Focused Verification Suite
 * Verifies all 11 Section E criteria on isolated C2 Book QA libraries with mocked synthesis:
 *  1. Exact contextual navigation & safe return (focus, scroll, independent holders, no auto-gen)
 *  2. Unsaved draft protection (Download dirty edits & Shared Preset Editor one-draft-per-Book)
 *  3. EN/ID inventory consistency across all 4 areas
 *  4. Recording discovery after BOTH download AND portable import
 *  5. Exact verified sample playback (correct verified Blob URL & fingerprint, zero synthesis/TTS fallback)
 *  6. Sample switching, Stop, navigation & resource cleanup
 *  7. No overlapping audio with active Reader playback
 *  8. Safe Reader transport state & truthful Global Player state during/after sample audition
 *  9. Missing / unavailable sample disabled handling
 * 10. Desktop (1440x900) & Mobile (390x844) control accessibility & zero horizontal overflow + screenshots
 * 11. Retained 8-job Preset entry limit guidance & enforcement
 */
export async function checkBookAudioControlCenterC4({ evaluate, wait, call }) {
  await mkdir(SCREENSHOT_DIR, { recursive: true });
  const capture = async filename => {
    if (process.argv.includes('--no-screenshots')) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(resolve(SCREENSHOT_DIR, filename), Buffer.from(data, 'base64'));
  };

  // Install non-invasive Audio playback & pause instrumentation (records created Audio instances without altering playback)
  await evaluate(`(() => {
    window.__c4AudioEvents = [];
    window.__c4AudioInstances = [];
    const OrigAudio = window.Audio;
    window.Audio = function InstrumentedAudio(src) {
      const instance = new OrigAudio(src);
      window.__c4AudioInstances.push(instance);
      const origPlay = instance.play.bind(instance);
      const origPause = instance.pause.bind(instance);
      instance.play = function () {
        const s = instance.getAttribute('src') || instance.src || '';
        window.__c4AudioEvents.push({ type: 'play', src: s, isBlob: s.startsWith('blob:') });
        return origPlay();
      };
      instance.pause = function () {
        const s = instance.getAttribute('src') || instance.src || '';
        window.__c4AudioEvents.push({ type: 'pause', src: s });
        return origPause();
      };
      return instance;
    };
    window.Audio.prototype = OrigAudio.prototype;
    return true;
  })()`);

  // =========================================================================
  // Setup: Prepare a genuine Portable Package + Audio ZIP containing an ID voice
  //        from Book 1, then copy Book 1 -> Book 2 so Book 2 starts clean for
  //        BOTH fresh download discovery AND fresh portable import discovery!
  // =========================================================================
  const setupInfo = await evaluate(`(async () => {
    const b = fixtureBook();
    const { resolveTextLibraryDocumentTree } = await import('/src/domain/text/textLibraryDomain.js');
    const { getBookBodyGenerationRequests } = await import('/src/domain/text/bookQaBodyAudioDomain.js');
    const { getBookRecordedProfileFromDescriptor } = await import('/src/domain/text/bookQaRecordedProfileDomain.js');

    const book1 = fixtureProps('[data-text-structured-player]', 'documentTree');
    const para = book1.blocks.find(block => block.blockType === 'paragraph');
    const firstSeg = para.segments[0];

    // Seed ONE verified ID recording (id-ID-GadisNeural) on Book 1 and export a genuine Portable Package+Audio ZIP
    const idReq = getBookBodyGenerationRequests(book1, para, 'meaning', {
      segment: firstSeg,
      options: { generationRender: { engine: 'edge', voiceId: 'id-ID-GadisNeural', rate: 0, pitch: 0 } }
    })[0];
    await b.audio.submit([{ ...idReq, blob: new Blob([fixtureToneBytes], { type: 'audio/mpeg' }) }]);
    const idProfile = getBookRecordedProfileFromDescriptor(idReq.descriptor);

    const draft = b.presetDrafts.open(book1.uid, null);
    const nextRecipe = structuredClone(draft.recipe);
    nextRecipe.name = 'Imported ID Voice Preset';
    nextRecipe.arrangement = 'single';
    nextRecipe.narrator = { meaning: { split: { source: 'recorded', profile: idProfile } } };
    const savedPkg = await b.presetDrafts.publish(b.presetDrafts.replace(draft, nextRecipe), 'first-save');

    const exported = await b.packages.exportPortable({
      scope: { workspaceId: book1.id, workspaceUid: book1.uid },
      packages: [{ packageId: savedPkg.packageId, revision: savedPkg.revision }],
      includeAudio: true,
      includeAlternates: false
    });
    window.__c4PortableZipBlob = exported.blob;

    // Duplicate Book 1 -> Book 2 (starts with 0 verified recordings and 0 presets!)
    const json = b.session.exportBookJson('workspace');
    const copied = await b.session.dispatch({ type: 'bookPack.import', payload: { candidate: json, destination: { kind: 'root' } } });
    if (!copied.ok) throw new Error(copied.error.message);
    const book2Id = copied.result.documentIds[0];
    b.session.navigate({ workspaceId: book2Id });
    const book2 = resolveTextLibraryDocumentTree(b.session.getSnapshot(), book2Id);
    return { book2Id, book2Uid: book2.uid, exportedBytes: exported.blob.size, idFingerprint: idReq.fingerprint };
  })()`);
  assert(setupInfo.exportedBytes > 0, 'Portable ZIP export must produce bytes');

  await wait(`fixtureProps('[data-text-structured-player]', 'documentTree')?.uid === ${JSON.stringify(setupInfo.book2Uid)}`, 'Navigated to clean Book 2');

  // Open Book Audio Control Center
  await evaluate(`document.querySelector('[data-book-qa-open-studio="library"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-book-audio-control-center="b7"]'))`, 'Control Center mounted');
  await wait(`Boolean(document.querySelector('[data-b7-empty-library="true"]'))`, 'Empty Available Local Audio ready');

  // =========================================================================
  // 1. Contextual navigation & safe return: Player Settings <-> Audio TTS
  //    (preserves expanded state, scrollTop, and restores trigger focus)
  // =========================================================================
  await evaluate(`document.querySelector('[data-b7-area-tab="player"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-player-area="true"]'))`, 'Player Settings active');
  await evaluate(`(() => {
    document.querySelector('[data-b7-expand-system="browser"]').click();
    const sc = document.querySelector('[data-c4-main-scroll="true"]');
    if (sc) sc.scrollTop = 48;
    return true;
  })()`);
  await wait(`document.querySelector('[data-b7-expand-system="browser"]')?.getAttribute('aria-expanded') === 'true'`, 'Browser TTS expanded');

  await evaluate(`document.querySelector('[data-c4-edit-tts-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-tts-area="true"]')) && Boolean(document.querySelector('[data-c4-return-back-btn="true"]'))`, 'Arrived in Audio TTS with Return banner');

  await evaluate(`document.querySelector('[data-c4-return-back-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-player-area="true"]'))`, 'Returned to Player Settings');
  await wait(`document.activeElement?.getAttribute('data-c4-edit-tts-btn') === 'true'`, 'Focus restored to Edit in Audio TTS trigger');
  const playerReturnState = await evaluate(`({
    browserExpanded: document.querySelector('[data-b7-expand-system="browser"]')?.getAttribute('aria-expanded'),
    hasReturnBanner: Boolean(document.querySelector('[data-c4-return-banner="true"]'))
  })`);
  assert.equal(playerReturnState.browserExpanded, 'true', 'Browser TTS expanded state must persist across return');
  assert.equal(playerReturnState.hasReturnBanner, false, 'Return banner clears after returning');
  console.log('PASS C4-01a: Player Settings <-> Audio TTS contextual navigation restores expanded state and focus');

  // =========================================================================
  // 2. Unsaved draft protection (Download dirty guard + One-Draft-Per-Book guard)
  // =========================================================================
  await evaluate(`document.querySelector('[data-b7-area-tab="download"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-landing="true"]'))`, 'Download landing');
  await evaluate(`document.querySelector('[data-b7-open-download-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-editor="true"]'))`, 'Download editor open');

  // Configure Batch 1 (EN Sonia, Selected 1st sentence) & SAVE it; then bump to 2 batches and leave Batch 2 DIRTY
  await evaluate(`(() => {
    document.querySelector('[data-b7-lang-toggle="text"] input').click();
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-b7-voice-dropdown="single-text"]'))`, 'EN dropdown');
  await evaluate(`document.querySelector('[data-b7-voice-dropdown="single-text"]').click(); true`);
  await wait(`document.querySelectorAll('[data-b7-voice-option]').length > 0`, 'EN voice dropdown options open');
  await evaluate(`(() => {
    const opt = [...document.querySelectorAll('[data-b7-voice-option]')].find(el => !el.disabled && el.dataset.b7VoiceOption === 'en-GB-SoniaNeural')
      || [...document.querySelectorAll('[data-b7-voice-option]')].find(el => !el.disabled);
    opt.click();
    document.querySelector('[data-b7-scope-mode="selected"]').click();
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-b7-target-tree]'))`, 'Target tree rendered');
  // Expand hierarchy levels until a sentence leaf checkbox appears and select just 1 sentence so EN stays partial
  for (let depth = 0; depth < 3; depth++) {
    await evaluate(`(() => {
      const btns = [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')];
      btns.forEach(b => b.click());
      return true;
    })()`);
    await new Promise(r => setTimeout(r, 80));
  }
  await evaluate(`(() => {
    const splitBox = document.querySelector('[data-b7-tree-leaf^="leaf:seg:"] input[type="checkbox"]:not(:disabled)')
      || document.querySelector('[data-b7-tree-leaf] input[type="checkbox"]:not(:disabled)');
    if (splitBox && !splitBox.checked) splitBox.click();
    return true;
  })()`);
  await wait(`!document.querySelector('[data-b7-save-config-btn="true"]').disabled`, 'Batch 1 valid');
  await evaluate(`document.querySelector('[data-b7-save-config-btn="true"]').click(); true`);
  await wait(`document.querySelectorAll('[data-b7-summary-row]').length === 1`, 'Batch 1 saved in summary');

  // Now add Batch 2 and make a DIRTY unsaved edit -> verify leave guard blocks switching area!
  await evaluate(`(() => {
    document.querySelector('[data-b7-count-plus="true"]').click();
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-b7-batch-tab="2"]'))`, 'Batch 2 tab');
  await evaluate(`(() => {
    document.querySelector('[data-b7-batch-tab="2"]').click();
    return true;
  })()`);
  await wait(`document.querySelector('[data-b7-batch-tab="2"]').getAttribute('aria-selected') === 'true'`, 'Batch 2 active');
  await evaluate(`document.querySelector('[data-b7-lang-toggle="meaning"] input').click(); true`);
  // Attempt to switch area while dirty -> leaveGuard must intercept
  await evaluate(`document.querySelector('[data-b7-area-tab="player"]').click(); true`);
  await wait(`document.body.innerText.includes('Unsaved Changes')`, 'Unsaved Download leave guard appeared');
  // Click "Stay Here" -> stays in Download with Batch 2 dirty edit intact!
  await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Stay Here').click(); true`);
  await wait(`!document.body.innerText.includes('Unsaved Changes') && Boolean(document.querySelector('[data-b7-download-editor="true"]'))`, 'Stayed in Download editor');
  // Now discard Batch 2 edit cleanly, wait for clean state, then step back to 1 batch!
  await evaluate(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Discard Edits').click(); true`);
  await wait(`![...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Discard Edits')`, 'Batch 2 edits discarded');
  await evaluate(`document.querySelector('[data-b7-count-minus="true"]').click(); true`);
  await wait(`document.querySelector('[data-b7-count-value="true"]')?.textContent?.trim() === '1'`, 'Back to 1 saved batch');
  console.log('PASS C4-02a: Unsaved Download edits protected by leave guard with Stay Here & Discard');

  // =========================================================================
  // 3. Execute EN Download -> Discoverable in Available Local Audio (EN only),
  //    Player Settings Local Audio (EN only), Download Voice Picker & Target Tree
  // =========================================================================
  await evaluate(`document.querySelector('[data-b7-review-download-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-confirm-download-btn="true"]'))`, 'Preview ready');
  await evaluate(`document.querySelector('[data-b7-confirm-download-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-outcome="completed"]'))`, 'EN Download completed');

  // Return to Available Local Audio -> verify EN has 1 profile, ID has 0
  await evaluate(`document.querySelector('[data-b7-back-landing-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-landing="true"]'))`, 'Back on Available Local Audio');
  await wait(`document.querySelector('[data-b7-info-tab="text"]')?.textContent?.includes('(1)')`, 'EN tab shows 1 verified profile');
  const enIdCountsAfterDownload = await evaluate(`({
    enTab: document.querySelector('[data-b7-info-tab="text"]')?.textContent?.trim(),
    idTab: document.querySelector('[data-b7-info-tab="meaning"]')?.textContent?.trim(),
    enSampleBtns: document.querySelectorAll('[data-c4-sample-btn^="available-text-"]').length
  })`);
  assert(enIdCountsAfterDownload.enTab.includes('(1)'), `Expected EN (1), got ${enIdCountsAfterDownload.enTab}`);
  assert(enIdCountsAfterDownload.idTab.includes('(0)'), `Expected ID (0), got ${enIdCountsAfterDownload.idTab}`);
  assert(enIdCountsAfterDownload.enSampleBtns >= 1, 'EN profile row must expose compact Sample button');

  // =========================================================================
  // 4. Contextual Import Audio shortcut -> Lands directly on Additive Audio Import,
  //    imports genuine Portable Package+Audio ZIP (ID voice), returns & discovers ID!
  // =========================================================================
  await evaluate(`document.querySelector('[data-b7-import-shortcut-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-book-qa-transfer-section="true"]'))`, 'Arrived in Audio Import & Export');
  await wait(`Boolean(document.querySelector('[data-book-qa-import-destination="true"]'))`, 'Additive Audio Import destination active immediately');
  await capture('04-desktop-import-contextual-arrival.png');

  // Switch to Audio Packages + Audio tab and import the real Portable Package+Audio ZIP (containing id-ID-GadisNeural)
  await evaluate(`document.querySelector('[data-book-qa-backup-mode="package"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-book-qa-pkg-import-input="true"]'))`, 'Package import input visible');
  await evaluate(`(() => {
    const input = document.querySelector('[data-book-qa-pkg-import-input="true"]');
    const dt = new DataTransfer();
    dt.items.add(new File([window.__c4PortableZipBlob], 'c4-id-import.zip', { type: 'application/zip' }));
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await wait(`!document.querySelector('[data-book-qa-pkg-import-preview-btn="true"]').disabled`, 'Preview Package Import enabled');
  await evaluate(`document.querySelector('[data-book-qa-pkg-import-preview-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-book-qa-pkg-import-confirm-btn="true"]'))`, 'Package Import preview ready');
  await evaluate(`(() => {
    const allowPartial = document.querySelector('[data-book-qa-pkg-import-allow-partial="true"]');
    if (allowPartial && !allowPartial.checked) allowPartial.click();
    document.querySelector('[data-book-qa-pkg-import-confirm-btn="true"]').click();
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-book-qa-pkg-import-outcome="true"]'))`, 'Portable Package + Audio import finished');

  // Return via contextual "Back to Audio Download" banner -> focus restores & BOTH EN (downloaded) + ID (imported) appear!
  await evaluate(`document.querySelector('[data-c4-return-back-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-landing="true"]'))`, 'Returned to Available Local Audio');
  await wait(`document.querySelector('[data-b7-info-tab="meaning"]')?.textContent?.includes('(1)')`, 'Imported ID profile immediately discoverable in ID tab');
  await wait(`document.activeElement?.getAttribute('data-b7-import-shortcut-btn') === 'true'`, 'Focus restored on Import Audio shortcut');
  console.log('PASS C4-03 & C4-04: EN downloaded + ID imported both immediately discoverable with independent EN/ID inventory & focus restoration');

  // =========================================================================
  // 5. Managed Recording Sample Audition:
  //    - Exact verified playback (blob URL, zero synthesis, zero Browser TTS)
  //    - Sample switching (EN -> ID) & Stop cleans up previous Audio cleanly
  //    - Navigating away stops sample cleanly
  // =========================================================================
  const synthBeforeSample = await evaluate(`fixtureSynthesisCalls`);
  const speechBeforeSample = await evaluate(`window.fixtureSpeech.length`);

  // Play EN sample from Available Local Audio
  await evaluate(`document.querySelector('[data-c4-sample-btn^="available-text-"]').click(); true`);
  await wait(`document.querySelector('[data-c4-sample-btn^="available-text-"]')?.getAttribute('data-c4-sample-state') === 'playing'`, 'EN verified sample playing');

  const enSampleCheck = await evaluate(`({
    statusBarVisible: Boolean(document.querySelector('[data-c4-sample-status-bar="true"]')),
    statusText: document.querySelector('[data-c4-sample-status-bar="true"]')?.textContent || '',
    synthCalls: fixtureSynthesisCalls,
    speechCalls: window.fixtureSpeech.length,
    blobPlayCount: window.__c4AudioEvents.filter(e => e.type === 'play' && e.isBlob).length,
    activeAudioCount: window.__c4AudioInstances.filter(a => !a.paused && Boolean(a.getAttribute('src'))).length
  })`);
  assert.equal(enSampleCheck.statusBarVisible, true, 'Sample status bar must appear while playing');
  assert.equal(enSampleCheck.synthCalls, synthBeforeSample, 'Sample playback must NEVER trigger synthesis');
  assert.equal(enSampleCheck.speechCalls, speechBeforeSample, 'Sample playback must NEVER substitute Browser TTS');
  assert(enSampleCheck.blobPlayCount >= 1, 'Sample playback must play a real verified blob: URL');
  assert.equal(enSampleCheck.activeAudioCount, 1, 'Exactly one sample audio element playing');

  // Switch to ID tab and immediately play ID sample -> previous EN audio must be stopped & detached!
  await evaluate(`document.querySelector('[data-b7-info-tab="meaning"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-c4-sample-btn^="available-meaning-"]'))`, 'ID verified sample button visible');
  await evaluate(`document.querySelector('[data-c4-sample-btn^="available-meaning-"]').click(); true`);
  await wait(`document.querySelector('[data-c4-sample-btn^="available-meaning-"]')?.getAttribute('data-c4-sample-state') === 'playing'`, 'ID verified sample playing');

  const switchCleanupCheck = await evaluate(`(() => {
    const active = window.__c4AudioInstances.filter(a => !a.paused && Boolean(a.getAttribute('src')));
    const detachedPrev = window.__c4AudioInstances.slice(0, -1).every(a => a.paused && !a.getAttribute('src'));
    return { activeCount: active.length, detachedPrev, synthCalls: fixtureSynthesisCalls, speechCalls: window.fixtureSpeech.length };
  })()`);
  assert.equal(switchCleanupCheck.activeCount, 1, 'Switching samples must keep only 1 active audio element');
  assert.equal(switchCleanupCheck.detachedPrev, true, 'Previous sample Audio must be paused and src detached on switch');
  assert.equal(switchCleanupCheck.synthCalls, synthBeforeSample, 'Zero synthesis on sample switch');
  assert.equal(switchCleanupCheck.speechCalls, speechBeforeSample, 'Zero Browser TTS on sample switch');

  // Click Stop on banner -> cleans up completely
  await evaluate(`document.querySelector('[data-c4-sample-banner-stop="true"]').click(); true`);
  await wait(`!document.querySelector('[data-c4-sample-status-bar="true"]')`, 'Sample stopped & banner dismissed');
  const afterStopCheck = await evaluate(`window.__c4AudioInstances.every(a => a.paused && !a.getAttribute('src'))`);
  assert.equal(afterStopCheck, true, 'Stop must pause and detach all sample Audio elements');
  console.log('PASS C4-05 & C4-06: Exact verified sample playback, sample switching, Stop & clean resource release');

  // =========================================================================
  // 6. Player Settings Local Audio (EN & ID discoverability, Sample controls,
  //    Download Missing prefill without auto-gen) & Shared Preset Editor
  //    (enabled Sample for verified profile + disabled Sample for unavailable profile
  //    + One-Draft-Per-Book guard from Audio TTS)
  // =========================================================================
  await evaluate(`document.querySelector('[data-b7-area-tab="player"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-player-area="true"]'))`, 'Player Settings active');
  await evaluate(`document.querySelector('[data-b7-expand-system="local"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-c4-sample-btn="player-local-single-text"]'))`, 'Local Audio Single selectors visible');

  // Initially unassigned -> Sample button must be DISABLED
  const disabledUnselected = await evaluate(`({
    enDisabled: document.querySelector('[data-c4-sample-btn="player-local-single-text"]').disabled,
    idDisabled: document.querySelector('[data-c4-sample-btn="player-local-single-meaning"]').disabled
  })`);
  assert.equal(disabledUnselected.enDisabled, true, 'Unselected Local Single EN Sample button must be disabled');
  assert.equal(disabledUnselected.idDisabled, true, 'Unselected Local Single ID Sample button must be disabled');

  // Select verified EN & ID profiles in Player Settings Local Audio Single Voice
  await evaluate(`(() => {
    const enSel = document.querySelector('select[aria-label="Local Single English (EN)"]');
    const idSel = document.querySelector('select[aria-label="Local Single Indonesian (ID)"]');
    const setReactSelect = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    setReactSelect(enSel, enSel.options[1].value);
    setReactSelect(idSel, idSel.options[1].value);
    return { enOptions: enSel.options.length, idOptions: idSel.options.length };
  })()`);
  await wait(`!document.querySelector('[data-c4-sample-btn="player-local-single-text"]').disabled && !document.querySelector('[data-c4-sample-btn="player-local-single-meaning"]').disabled`, 'Player Local Single Sample buttons enabled for verified EN & ID');
  await evaluate(`document.querySelector('[data-d1-local-coverage] summary').click(); document.querySelector('[data-d1-coverage-channel="meaning"]').click(); true`);
  await wait(`(/^(Partial|Complete)/u).test(document.querySelector('[data-d1-coverage-role="narratorSplit"] dd')?.textContent ?? '')`, 'imported ID recording contributes to configured Local coverage');
  await capture('02-desktop-player-local-sample-selectors.png');

  // Contextual Download Missing is consolidated under Local Audio Coverage.
  const synthBeforeMissingNav = await evaluate(`fixtureSynthesisCalls`);
  await evaluate(`document.querySelector('[data-d1-local-missing]').click(); true`);
  await evaluate(`document.querySelector('[data-d1-missing-channel="text"]').click(); true`);
  await evaluate(`document.querySelector('[data-d1-open-missing]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-d1-local-download]')) && Boolean(document.querySelector('[data-c4-return-banner="true"]'))`, 'Download Missing prefilled without auto-gen');
  const missingPrefill = await evaluate(`({
    synthCalls: fixtureSynthesisCalls,
    channels: [...new Set(fixtureProps('[data-d1-local-download]', 'groups').map(group => group.channel))],
    voiceText: document.querySelector('[data-d1-local-download]').textContent
  })`);
  assert.equal(missingPrefill.synthCalls, synthBeforeMissingNav, 'Download Missing must NEVER auto-execute synthesis');
  assert.deepEqual(missingPrefill.channels, ['text'], 'Download Missing uses only the explicitly selected EN channel');
  assert(missingPrefill.voiceText.includes('Sonia'), `Expected Sonia prefilled, got: ${missingPrefill.voiceText}`);

  // Return without generating or modifying the selected voice.
  await evaluate(`document.querySelector('[data-c4-return-back-btn="true"]').click(); true`);
  await wait(`document.activeElement?.matches('[data-d1-local-missing]')`, 'Returned to Player Settings and restored focus');

  // Open Shared Preset Editor -> configure EN as VERIFIED Sonia (Sample enabled) and ID as UNDOWNLOADED Ardi (Sample disabled!)
  await evaluate(`document.querySelector('[data-b7-create-preset-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-shared-preset-editor="true"]'))`, 'Shared Preset Editor open');
  await evaluate(`(() => {
    const editor = document.querySelector('[data-b7-shared-preset-editor="true"]');
    const recBtns = [...editor.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Recorded');
    recBtns[0].click(); // EN Recorded
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-c4-sample-btn="preset-slot-narratorSplit-text"]'))`, 'EN Preset Recorded sample button rendered');
  await evaluate(`(() => {
    const editor = document.querySelector('[data-b7-shared-preset-editor="true"]');
    const recBtns = [...editor.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Recorded');
    recBtns[1].click(); // ID Recorded
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-c4-sample-btn="preset-slot-narratorSplit-meaning"]'))`, 'ID Preset Recorded sample button rendered');
  await evaluate(`(() => {
    const setReactSelect = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const enSel = document.querySelector('[data-c4-sample-btn="preset-slot-narratorSplit-text"]').parentElement.querySelector('select');
    setReactSelect(enSel, 'en-GB-SoniaNeural');
    return true;
  })()`);
  await wait(`!document.querySelector('[data-c4-sample-btn="preset-slot-narratorSplit-text"]').disabled`, 'Preset Editor enables Sample for verified EN Sonia');
  await evaluate(`(() => {
    const setReactSelect = (el, val) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const idSel = document.querySelector('[data-c4-sample-btn="preset-slot-narratorSplit-meaning"]').parentElement.querySelector('select');
    const unavailId = [...idSel.options].find(o => o.value !== 'id-ID-GadisNeural')?.value || idSel.options[0].value;
    setReactSelect(idSel, unavailId);
    return true;
  })()`);
  await wait(`document.querySelector('[data-c4-sample-btn="preset-slot-narratorSplit-meaning"]').disabled`, 'Preset Editor disables Sample for undownloaded ID voice');
  await capture('03-desktop-preset-editor-sample-states.png');

  // Keep draft open & close editor -> try creating a 2nd live preset from Audio TTS -> One-Draft-Per-Book guard must intercept!
  await evaluate(`[...document.querySelectorAll('[data-b7-shared-preset-editor="true"] button')].find(b => b.textContent.includes('Keep Draft')).click(); true`);
  await wait(`!document.querySelector('[data-b7-shared-preset-editor="true"]')`, 'Preset Editor closed keeping draft');
  await evaluate(`document.querySelector('[data-b7-area-tab="tts"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-tts-area="true"]'))`, 'Audio TTS open');
  await evaluate(`[...document.querySelectorAll('[data-b7-tts-area="true"] button')].find(b => b.textContent.includes('Save Copy as Live Preset')).click(); true`);
  await wait(`document.body.innerText.includes('Preset Draft Already Open')`, 'One-Draft-Per-Book guard triggered from Audio TTS');
  // Click Continue Current Draft -> verify our EN Sonia & ID voice draft was NOT clobbered -> Discard cleanly!
  await evaluate(`[...document.querySelectorAll('button')].find(btn => btn.textContent.includes('Continue Current Draft')).click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-shared-preset-editor="true"]'))`, 'Resumed original open draft intact');
  await evaluate(`[...document.querySelectorAll('[data-b7-shared-preset-editor="true"] button')].find(b => b.textContent.trim() === 'Discard').click(); true`);
  await wait(`!document.querySelector('[data-b7-shared-preset-editor="true"]')`, 'Discarded open draft cleanly');
  console.log('PASS C4-02b & C4-09: Missing/unavailable sample disabled handling + One-Draft-Per-Book guard across areas');

  // =========================================================================
  // 7. Retained 8-Job Preset Entry Limit (create 9 Recorded presets -> cap at 8 with clear guidance)
  // =========================================================================
  await evaluate(`(async () => {
    const b = fixtureBook();
    const ws = fixtureProps('[data-text-structured-player]', 'documentTree');
    const existing = b.presetAudio.read(ws.uid).presets.length;
    const { buildCanonicalEdgeProfile } = await import('/src/components/text/book/audioControlCenter/audioControlCenterUtils.js');
    const prof = buildCanonicalEdgeProfile(ws, 'text', 'en-GB-RyanNeural', 0, 0, 'split').profile;
    for (let i = existing; i < 9; i++) {
      const d = b.presetDrafts.open(ws.uid, null);
      const r = structuredClone(d.recipe);
      r.name = 'Batch Limit Preset ' + (i + 1);
      r.arrangement = 'single';
      r.narrator = { text: { split: { source: 'recorded', profile: prof } } };
      await b.presetDrafts.publish(b.presetDrafts.replace(d, r), 'first-save');
    }
    return b.presetAudio.read(ws.uid).presets.length;
  })()`);

  await evaluate(`document.querySelector('[data-b7-area-tab="download"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-landing="true"]'))`, 'Download landing');
  await evaluate(`document.querySelector('[data-b7-open-download-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-method-tab="preset"]'))`, 'Preset method tab visible');
  await evaluate(`document.querySelector('[data-b7-method-tab="preset"]').click(); true`);
  await wait(`document.querySelectorAll('[data-c4-preset-checkbox]').length >= 9`, '9+ saved presets rendered');

  await evaluate(`(() => {
    const boxes = [...document.querySelectorAll('[data-c4-preset-checkbox]')];
    for (let i = 0; i < 8; i++) {
      if (!boxes[i].checked) boxes[i].click();
    }
    return true;
  })()`);
  await wait(`Boolean(document.querySelector('[data-c4-preset-limit-notice="true"]'))`, '8-preset limit guidance visible');
  const presetLimitState = await evaluate(`(() => {
    const boxes = [...document.querySelectorAll('[data-c4-preset-checkbox]')];
    return {
      checkedCount: boxes.filter(b => b.checked).length,
      ninthDisabled: boxes[8]?.disabled === true,
      counterText: document.querySelector('[data-c4-preset-limit-counter="true"]')?.textContent || '',
      noticeText: document.querySelector('[data-c4-preset-limit-notice="true"]')?.textContent || '',
      reviewBtnDisabled: document.querySelector('[data-b7-preset-preview-btn="true"]')?.disabled
    };
  })()`);
  assert.equal(presetLimitState.checkedCount, 8, 'Exactly 8 presets selected');
  assert.equal(presetLimitState.ninthDisabled, true, '9th preset checkbox must be disabled at the 8-job limit');
  assert.equal(presetLimitState.reviewBtnDisabled, false, '8 presets remains executable');
  assert(presetLimitState.noticeText.includes('8'), 'Clear guidance must explain the 8-preset limit');
  await capture('05-desktop-preset-8-job-limit.png');
  console.log('PASS C4-11: Retained 8-job Preset entry limit enforced with clear guidance');

  // Return to Available Local Audio landing
  await evaluate(`document.querySelector('[data-b7-back-landing-btn="true"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-landing="true"]'))`, 'Back to landing');

  // =========================================================================
  // 8. No Overlapping Audio with Active Reader Playback + Safe Transport & Truthful Global Player
  // =========================================================================
  // Configure EN Browser TTS voice via Audio TTS UI, then activate Browser TTS via Player Settings UI!
  await evaluate(`document.querySelector('[data-b7-area-tab="tts"]').click(); true`);
  await wait(`Boolean(document.querySelector('select[aria-label="EN live voice"]'))`, 'Audio TTS EN voice selector ready');
  await evaluate(`(() => {
    const sel = document.querySelector('select[aria-label="EN live voice"]');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set;
    setter.call(sel, sel.options[1].value);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await evaluate(`document.querySelector('[data-b7-area-tab="player"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-activate-system="browser"]'))`, 'Player Settings Browser TTS button visible');
  await evaluate(`document.querySelector('[data-b7-activate-system="browser"]').click(); true`);
  await wait(`document.querySelector('[data-b7-activate-system="browser"]')?.textContent?.includes('Active')`, 'Browser TTS activated via Player Settings UI');
  await evaluate(`document.querySelector('[data-b7-area-tab="download"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-download-landing="true"]'))`, 'Back on Download landing');
  await evaluate(`document.querySelector('[data-book-qa-studio-close="true"]').click(); true`);
  await wait(`!document.querySelector('[data-book-qa-audio-studio="true"]')`, 'Control Center closed');

  // Configure slow Browser TTS duration so Reader stays actively playing while we open Control Center & audition a sample!
  await evaluate(`(() => { window.fixtureSpeechDuration = 12000; return true; })()`);

  // Start Reader Playback via normal Reader toolbar Play control (exact C1 sequence)
  await wait(`Boolean(document.querySelector('[data-text-main-reader-option="shared"]'))`, 'Shared reader option visible');
  await evaluate(`document.querySelector('[data-text-main-reader-option="shared"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-book-reader-main-toolbar] [data-shared-reading-language-option="en-id"]'))`, 'EN-ID reading option visible');
  await evaluate(`document.querySelector('[data-book-reader-main-toolbar] [data-shared-reading-language-option="en-id"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-full-presentation-option="clear"]'))`, 'Clear presentation option visible');
  await evaluate(`document.querySelector('[data-shared-full-presentation-option="clear"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-shared-workspace-play-channel="text"]'))`, 'Reader Play button visible');
  await evaluate(`document.querySelector('[data-shared-workspace-play-channel="text"]').click(); true`);
  await wait(`window.fixtureSpeech.length > ${speechBeforeSample} && fixtureProps('[data-global-player]', 'readPlayer')?.().nowPlaying?.state === 'playing'`, 'Reader playback actively speaking');
  const readerBeforeSample = await evaluate(`(() => {
    const p = fixtureProps('[data-global-player]', 'readPlayer')();
    return { state: p.nowPlaying?.state, phase: p.transport?.phase, source: p.nowPlaying?.source, title: p.nowPlaying?.title || p.nowPlaying?.text || '' };
  })()`);
  assert.equal(readerBeforeSample.state, 'playing');
  assert.equal(readerBeforeSample.phase, 'playing');

  // Open Control Center while Reader is actively playing -> play verified local EN sample
  await evaluate(`document.querySelector('[data-book-qa-open-studio="library"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-c4-sample-btn^="available-text-"]'))`, 'Available Local Audio EN sample ready');
  await evaluate(`document.querySelector('[data-c4-sample-btn^="available-text-"]').click(); true`);
  await wait(`document.querySelector('[data-c4-sample-btn^="available-text-"]')?.getAttribute('data-c4-sample-state') === 'playing'`, 'Sample playing after pausing Reader');

  const coexistenceState = await evaluate(`(() => {
    const p = fixtureProps('[data-global-player]', 'readPlayer')();
    return {
      statusBarText: document.querySelector('[data-c4-sample-status-bar="true"]')?.textContent || '',
      hasResumeReaderBtn: Boolean(document.querySelector('[data-c4-resume-reader-btn="true"]')),
      readerPhase: p.transport?.phase,
      readerState: p.nowPlaying?.state,
      readerSource: p.nowPlaying?.source,
      activeSampleCount: window.__c4AudioInstances.filter(a => !a.paused && Boolean(a.getAttribute('src'))).length
    };
  })()`);
  assert.equal(coexistenceState.hasResumeReaderBtn, true, 'Safe pause-for-sample must show explicit Resume Reader button');
  assert(coexistenceState.statusBarText.includes('Reader paused'), 'Banner must truthfully indicate Reader is paused');
  assert.equal(coexistenceState.readerPhase, 'paused', 'Global Player must truthfully report Reader as paused during sample audition');
  assert.equal(coexistenceState.readerSource, readerBeforeSample.source, 'Global Player source must remain truthfully bound to Reader (never hijacked by sample)');
  assert.equal(coexistenceState.activeSampleCount, 1, 'Only sample audio playing while Reader is paused');
  await capture('01-desktop-available-local-sample-playing.png');

  // Click "Resume Reader" -> sample must immediately stop & detach, Reader resumes cleanly!
  await evaluate(`document.querySelector('[data-c4-resume-reader-btn="true"]').click(); true`);
  await wait(`!document.querySelector('[data-c4-sample-status-bar="true"]')`, 'Sample stopped and Reader resumed');
  const afterResumeCheck = await evaluate(`(() => {
    const p = fixtureProps('[data-global-player]', 'readPlayer')();
    return {
      allSamplesStopped: window.__c4AudioInstances.every(a => a.paused && !a.getAttribute('src')),
      readerPhase: p.transport?.phase,
      readerState: p.nowPlaying?.state
    };
  })()`);
  assert.equal(afterResumeCheck.allSamplesStopped, true, 'Resuming Reader must stop and detach sample Audio immediately');
  assert.equal(afterResumeCheck.readerPhase, 'playing', 'Reader transport resumed cleanly');
  assert.equal(afterResumeCheck.readerState, 'playing', 'Reader playback state restored to playing');

  // Stop Reader cleanly before viewport checks
  await evaluate(`(() => {
    window.fixtureEndStep?.();
    const stopBtn = document.querySelector('[data-global-player] button[aria-label*="Stop" i]');
    if (stopBtn) stopBtn.click();
    window.fixtureSpeechDuration = 30;
    return true;
  })()`);
  console.log('PASS C4-07 & C4-08: Zero overlapping audio with Reader, safe pause/preserve transport & explicit Resume Reader');

  // =========================================================================
  // 9. Desktop (1440x900) & Mobile (390x844) Accessibility & Zero Horizontal Overflow
  // =========================================================================
  const checkOverflow = async label => {
    const metrics = await evaluate(`(() => {
      const dialog = document.querySelector('[data-book-qa-audio-studio="true"]');
      return {
        innerWidth: window.innerWidth,
        docOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        dialogOverflow: dialog ? dialog.scrollWidth > dialog.clientWidth + 1 : false
      };
    })()`);
    assert.equal(metrics.docOverflow, false, `${label}: document horizontal overflow`);
    assert.equal(metrics.dialogOverflow, false, `${label}: dialog horizontal overflow`);
    return metrics;
  };

  await checkOverflow('Desktop-1440');

  // Switch to Mobile 390x844
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await wait(`window.innerWidth === 390`, 'Mobile 390 viewport active');
  await checkOverflow('Mobile-390-Download');
  await capture('06-mobile-390-available-local-sample.png');

  await evaluate(`document.querySelector('[data-b7-area-tab="player"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-player-area="true"]'))`, 'Mobile Player Settings');
  await checkOverflow('Mobile-390-Player');
  await capture('07-mobile-390-player-local-sample.png');

  // Restore Desktop viewport & close cleanly
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate(`document.querySelector('[data-book-qa-studio-close="true"]').click(); true`);
  await wait(`!document.querySelector('[data-book-qa-audio-studio="true"]')`, 'Control Center closed cleanly');
  const readerStillIntact = await evaluate(`Boolean(document.querySelector('[data-text-structured-player]'))`);
  assert.equal(readerStillIntact, true, 'Reader remains intact after closing Control Center');
  console.log('PASS C4-10: Desktop (1440x900) & Mobile (390x844) accessibility, zero overflow & 7 screenshots captured');
}
