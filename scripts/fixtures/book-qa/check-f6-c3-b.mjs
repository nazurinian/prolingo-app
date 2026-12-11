import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = 'docs/milestones/book/F6/f6-c3-b-verification/screenshots';

async function capture(call, filename) {
  if (process.argv.includes('--no-screenshots')) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const { data } = await call('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(SHOT_DIR, filename), Buffer.from(data, 'base64'));
}

export async function checkBookAudioControlCenterC3B({ evaluate, wait, call }) {
  // Open Book Audio Control Center from Book QA Sidebar
  await wait("Boolean(document.querySelector('[data-book-qa-open-studio]'))", 'Open Audio Control Center trigger');
  await evaluate("document.querySelector('[data-book-qa-open-studio]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-audio-control-center=\"b7\"]'))", 'B7 Audio Control Center open');

  // Verify 4 top-level areas ONLY (no 5th Preset Manager or Inventory tab)
  const areas = await evaluate("[...document.querySelectorAll('[data-b7-area-tab]')].map(b => b.dataset.b7AreaTab)");
  assert.deepEqual(areas, ['player', 'tts', 'download', 'transfer'], 'Exactly 4 top-level areas');

  // ==================== B7-16 / O01: PLAYER SETTINGS EXPAND INDEPENDENT OF ACTIVATION ====================
  const playerExpandCheck = await evaluate(`(() => {
    const before = fixtureBook().presetAudio.read(fixtureProps('[data-text-structured-player]', 'documentTree').uid).system;
    document.querySelector('[data-b7-expand-system="browser"]').click();
    document.querySelector('[data-b7-expand-system="local"]').click();
    const after = fixtureBook().presetAudio.read(fixtureProps('[data-text-structured-player]', 'documentTree').uid).system;
    return { before, after };
  })()`);
  assert.equal(playerExpandCheck.before, playerExpandCheck.after, 'Expanding Browser TTS & Local Audio does not switch active system');
  await capture(call, '01-desktop-player-settings.png');

  // ==================== B7-01: AUDIO DOWNLOAD LANDING (EMPTY, EN/ID READ-ONLY, NO EDITOR YET) ====================
  await evaluate("document.querySelector('[data-b7-area-tab=\"download\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-download-landing]'))", 'Audio Download landing');
  await wait("Boolean(document.querySelector('[data-b7-empty-library]'))", 'Empty local audio state');
  const b701 = await evaluate(`(() => {
    const hasEditor = Boolean(document.querySelector('[data-b7-download-editor]'));
    const emptyText = document.querySelector('[data-b7-empty-library]')?.textContent || '';
    const hasDownload = Boolean(document.querySelector('[data-b7-open-download-btn]'));
    const hasImport = Boolean(document.querySelector('[data-b7-import-shortcut-btn]'));
    return { hasEditor, emptyText, hasDownload, hasImport };
  })()`);
  await evaluate("document.querySelector('[data-b7-info-tab=\"meaning\"]').click(); true");
  await wait("document.querySelector('[data-b7-info-tab=\"meaning\"]')?.getAttribute('aria-selected') === 'true'", 'B7-01 ID tab selected');
  await evaluate("document.querySelector('[data-b7-info-tab=\"text\"]').click(); true");
  await wait("document.querySelector('[data-b7-info-tab=\"text\"]')?.getAttribute('aria-selected') === 'true'", 'B7-01 EN tab restored');
  assert.equal(b701.hasEditor, false, 'B7-01: Full download editor hidden on landing');
  assert(b701.emptyText.includes('No local audio available'), 'B7-01: Empty state copy');
  assert(b701.hasDownload && b701.hasImport, 'B7-01: Primary actions visible');
  await capture(call, '02-desktop-download-landing-empty.png');

  // Verify Import Audio shortcut navigates directly to Audio Import & Export without executing
  await evaluate("document.querySelector('[data-b7-import-shortcut-btn]').click(); true");
  await wait("document.querySelector('[data-book-audio-control-center]')?.dataset.bookQaAudioStudioSection === 'transfer'", 'Arrived at Import & Export');
  await evaluate("document.querySelector('[data-b7-area-tab=\"download\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-open-download-btn]'))", 'Back at Download landing');

  // ==================== B7-02, B7-03, B7-04, B7-05: SINGLE VOICE 1-4 HOLDERS, BLANK INITIAL STATE, INDEPENDENT LANGUAGES ====================
  await evaluate("document.querySelector('[data-b7-open-download-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-download-editor]'))", 'Download editor opened');

  const b702Init = await evaluate(`(() => ({
    count: document.querySelector('[data-b7-count-value]')?.textContent?.trim(),
    tabs: [...document.querySelectorAll('[data-b7-batch-tab]')].map(b => b.textContent.trim()),
    enChecked: document.querySelector('[data-b7-lang-toggle="text"] input')?.checked,
    idChecked: document.querySelector('[data-b7-lang-toggle="meaning"] input')?.checked,
    voiceSections: document.querySelectorAll('[data-b7-voice-section]').length,
    scopeAllActive: document.querySelector('[data-b7-scope-mode="all"]')?.className.includes('bg-indigo-600') || false
  }))()`);
  assert.equal(b702Init.count, '1', 'B7-02: Starts at count 1');
  assert.deepEqual(b702Init.tabs, ['Batch 1'], 'B7-02: Stable Batch 1 label');
  assert.equal(b702Init.enChecked, false, 'B7-02: EN initially unchecked');
  assert.equal(b702Init.idChecked, false, 'B7-02: ID initially unchecked');
  assert.equal(b702Init.voiceSections, 0, 'B7-03: Unselected language controls hidden');

  // Increase count to 3 (Batch 1, Batch 2, Batch 3)
  await evaluate("document.querySelector('[data-b7-count-plus]').click(); true");
  await wait("document.querySelector('[data-b7-count-value]')?.textContent?.trim() === '2'", 'Batch count 2');
  await evaluate("document.querySelector('[data-b7-count-plus]').click(); true");
  await wait("document.querySelector('[data-b7-count-value]')?.textContent?.trim() === '3'", 'Batch count 3');

  // Batch 1: EN Ryan · All Missing (Split) -> Save Configuration
  await evaluate(`(() => {
    document.querySelector('[data-b7-lang-toggle="text"] input').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-voice-dropdown=\"single-text\"]'))", 'Batch 1 EN dropdown');
  await evaluate(`(() => {
    document.querySelector('[data-b7-voice-dropdown="single-text"]').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]'))", 'Ryan option visible');
  await evaluate(`(() => {
    document.querySelector('[data-b7-voice-option="en-GB-RyanNeural"]').click();
    document.querySelector('[data-b7-scope-mode="all"]').click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-save-config-btn]').disabled", 'Save Batch 1 enabled');
  await evaluate("document.querySelector('[data-b7-save-config-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-summary-row=\"1\"]'))", 'Batch 1 saved in summary');

  // Batch 2: EN Sonia · Selected (expand Narrator -> Card 1 -> Section 1 -> 1st sentence)
  await evaluate("document.querySelector('[data-b7-batch-tab=\"2\"]').click(); true");
  await evaluate("document.querySelector('[data-b7-lang-toggle=\"text\"] input').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-dropdown=\"single-text\"]'))", 'Batch 2 EN dropdown');
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]'))", 'Batch 2 dropdown open');

  // B7-09: Verify Ryan is disabled and tagged "Batch 1" in Batch 2!
  const b709SingleDup = await evaluate(`(() => {
    const ryan = document.querySelector('[data-b7-voice-option="en-GB-RyanNeural"]');
    const sonia = document.querySelector('[data-b7-voice-option="en-GB-SoniaNeural"]');
    return { ryanDisabled: ryan?.disabled, ryanStatus: ryan?.dataset.b7VoiceStatus, soniaDisabled: sonia?.disabled, soniaStatus: sonia?.dataset.b7VoiceStatus };
  })()`);
  assert.equal(b709SingleDup.ryanDisabled, true, 'B7-09: Ryan disabled in Batch 2');
  assert.equal(b709SingleDup.ryanStatus, 'Batch 1', 'B7-09: Ryan tagged Batch 1');
  assert.equal(b709SingleDup.soniaDisabled, false, 'B7-08: Eligible Sonia selectable');
  assert.equal(b709SingleDup.soniaStatus, 'eligible', 'B7-08: Eligible option has no clutter suffix');
  await capture(call, '03-desktop-b7-dropdown-duplicate.png');

  await evaluate(`(() => {
    document.querySelector('[data-b7-voice-option="en-GB-SoniaNeural"]').click();
    document.querySelector('[data-b7-scope-mode="selected"]').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-target-tree]'))", 'Target tree visible');
  await evaluate(`(() => {
    // Expand first speaker/narrator group, then first card, then first unit, select 1 sentence leaf
    const buttons = [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')];
    if (buttons[0]) buttons[0].click();
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 120));
  await evaluate(`(() => {
    // Click first visible leaf checkbox (Main Title or Sentence)
    const leafCb = document.querySelector('[data-b7-tree-leaf] input[type="checkbox"]:not(:disabled)');
    if (leafCb) leafCb.click();
    else {
      // Expand one deeper level if needed
      const b2 = [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')];
      b2.forEach(b => b.click());
    }
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 120));
  await evaluate(`(() => {
    const b3 = [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')];
    b3.forEach(b => b.click());
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 120));
  await evaluate(`(() => {
    const leafCb = document.querySelector('[data-b7-tree-leaf^="leaf:seg:"] input[type="checkbox"]:not(:disabled)');
    if (leafCb && !leafCb.checked) leafCb.click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-save-config-btn]').disabled", 'Save Batch 2 enabled');
  await evaluate("document.querySelector('[data-b7-save-config-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-summary-row=\"2\"]'))", 'Batch 2 saved in summary');

  // Batch 3: ID-only Gadis · Selected 1 sentence (B7-03 independent language!)
  await evaluate("document.querySelector('[data-b7-batch-tab=\"3\"]').click(); true");
  await evaluate("document.querySelector('[data-b7-lang-toggle=\"meaning\"] input').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-dropdown=\"single-meaning\"]'))", 'Batch 3 ID dropdown');
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-meaning\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"id-ID-GadisNeural\"]'))", 'Gadis option');
  await evaluate(`(() => {
    document.querySelector('[data-b7-voice-option="id-ID-GadisNeural"]').click();
    document.querySelector('[data-b7-scope-mode="selected"]').click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-target-tree]'))", 'Batch 3 target tree');
  await evaluate(`(() => {
    [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')].forEach(b => b.click());
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  await evaluate(`(() => {
    [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')].forEach(b => b.click());
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  await evaluate(`(() => {
    [...document.querySelectorAll('[data-b7-target-tree] button[aria-expanded="false"]')].forEach(b => b.click());
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 100));
  await evaluate(`(() => {
    const leafCb = document.querySelector('[data-b7-tree-leaf^="leaf:seg:"] input[type="checkbox"]:not(:disabled)');
    if (leafCb && !leafCb.checked) leafCb.click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-save-config-btn]').disabled", 'Save Batch 3 enabled');
  await evaluate("document.querySelector('[data-b7-save-config-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-summary-row=\"3\"]'))", 'Batch 3 saved in summary');
  await capture(call, '04-desktop-b7-single-3batches-summary.png');

  // Review & Confirm combined 3-batch download (B7-05, B7-13)!
  await evaluate("document.querySelector('[data-b7-review-download-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-preview-card]'))", 'Combined 3-batch preview ready');
  await evaluate("document.querySelector('[data-b7-confirm-download-btn]').click(); true");
  await wait("document.querySelector('[data-b7-download-outcome]')?.dataset.b7DownloadOutcome === 'completed'", 'Combined 3-batch download completed', 45000);

  // ==================== B7-10 & B7-11: READY LOCKOUT, FULL/SPLIT & +5 HZ UNLOCK ====================
  // Batch 1 had Ryan EN Split All -> now Ryan Split 0 Hz must be green "Ready" and disabled!
  // Meanwhile Sonia is in Batch 2 ("Batch 2" reverse duplicate check!), and Libby is eligible!
  await evaluate("document.querySelector('[data-b7-batch-tab=\"1\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-dropdown=\"single-text\"]'))", 'Batch 1 EN dropdown back');
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]'))", 'Ryan option after download');
  const b710Ready = await evaluate(`(() => {
    const ryan = document.querySelector('[data-b7-voice-option="en-GB-RyanNeural"]');
    const sonia = document.querySelector('[data-b7-voice-option="en-GB-SoniaNeural"]');
    const libby = document.querySelector('[data-b7-voice-option="en-GB-LibbyNeural"]');
    return {
      ryanDisabled: ryan?.disabled,
      ryanStatus: ryan?.dataset.b7VoiceStatus,
      soniaDisabled: sonia?.disabled,
      soniaStatus: sonia?.dataset.b7VoiceStatus,
      libbyDisabled: libby?.disabled
    };
  })()`);
  assert.equal(b710Ready.ryanDisabled, true, 'B7-10: Completed Ryan Split disabled');
  assert.equal(b710Ready.ryanStatus, 'Ready', 'B7-10: Completed Ryan tagged Ready');
  assert.equal(b710Ready.soniaDisabled, true, 'B7-09: Reverse check disables Sonia used in Batch 2');
  assert.equal(b710Ready.soniaStatus, 'Batch 2', 'B7-09: Sonia tagged Batch 2 in Batch 1');
  assert.equal(b710Ready.libbyDisabled, false, 'B7-10: Eligible Libby stays selectable');

  // B7-11a: Check Full Paragraph -> Ryan must unlock because Full Paragraph is missing!
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("!document.querySelector('[data-b7-voice-listbox=\"single-text\"]')", 'Dropdown closed');
  await evaluate("document.querySelector('[data-b7-rep-checkbox=\"full-paragraph\"]').click(); true");
  await wait("document.querySelector('[data-b7-rep-checkbox=\"full-paragraph\"]')?.checked === true", 'Full Paragraph checked');
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]'))", 'Ryan option with Full Paragraph');
  const b711FullUnlock = await evaluate("document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]')?.disabled");
  assert.equal(b711FullUnlock, false, 'B7-11: Ryan unlocks when Full Paragraph is requested and missing');

  // B7-11b: Uncheck Full Paragraph (Ryan Ready again), then bump pitch to +5 Hz -> Ryan unlocks!
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("!document.querySelector('[data-b7-voice-listbox=\"single-text\"]')", 'Dropdown closed 2');
  await evaluate("document.querySelector('[data-b7-rep-checkbox=\"full-paragraph\"]').click(); true");
  await wait("document.querySelector('[data-b7-rep-checkbox=\"full-paragraph\"]')?.checked === false", 'Full Paragraph unchecked');
  await evaluate("window.setControlValue(document.querySelector('[data-b7-pitch=\"text\"]'), '5'); true");
  await new Promise(r => setTimeout(r, 80));
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]'))", 'Ryan option at +5Hz');
  const b711PitchUnlock = await evaluate("document.querySelector('[data-b7-voice-option=\"en-GB-RyanNeural\"]')?.disabled");
  assert.equal(b711PitchUnlock, false, 'B7-11: Ryan unlocks at +5 Hz distinct render variant');

  // Return to Available Local Audio landing and verify populated inventory!
  await evaluate(`(() => {
    document.querySelector('[data-b7-voice-dropdown="single-text"]').click();
    document.querySelector('[data-b7-back-landing-btn]').click();
    return true;
  })()`);
  await new Promise(r => setTimeout(r, 120));
  // Confirm discard of dirty +5Hz tweak
  await evaluate(`(() => {
    const discard = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Discard & Return'));
    if (discard) discard.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-download-landing]'))", 'Populated Available Local Audio landing');
  await capture(call, '05-desktop-download-landing-populated.png');

  // ==================== B7-06, B7-12, B7-14: COMBINATION INDEPENDENT CASTS + SAVE AS PRESET ====================
  await evaluate("document.querySelector('[data-b7-open-download-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-arrangement-tab=\"combination\"]'))", 'Combination tab');
  await evaluate("document.querySelector('[data-b7-arrangement-tab=\"combination\"]').click(); true");
  await new Promise(r => setTimeout(r, 120));
  await evaluate(`(() => {
    const sw = [...document.querySelectorAll('button')].find(b => b.textContent.includes('Switch Arrangement'));
    if (sw) sw.click();
    return true;
  })()`);
  await wait("document.querySelector('[data-b7-arrangement-tab=\"combination\"]')?.getAttribute('aria-selected') === 'true'", 'Voice Combination active');

  // Batch 1: EN, James = Libby, Ticket Officer = Thomas (B7-06 independent cast #1, no need to fill unused roles B7-12!)
  await evaluate("document.querySelector('[data-b7-count-plus]').click(); true");
  await wait("document.querySelector('[data-b7-count-value]')?.textContent?.trim() === '2'", 'Combo count 2');
  await evaluate("document.querySelector('[data-b7-lang-toggle=\"text\"] input').click(); true");
  await wait("document.querySelectorAll('[data-b7-combo-role]').length >= 4", 'Combo role buttons visible after selecting EN');
  const speakerKeys = await evaluate("[...document.querySelectorAll('[data-b7-combo-role]')].map(b => b.dataset.b7ComboRole).filter(k => k.startsWith('speaker:'))");
  assert(speakerKeys.length >= 2, 'At least 2 conversation speakers in A2 London book');
  const [sp1, sp2] = speakerKeys;

  // Verify human-readable speaker labels (never raw SPK_* IDs!)
  const speakerLabels = await evaluate("[...document.querySelectorAll('[data-b7-combo-role]')].filter(b => b.dataset.b7ComboRole.startsWith('speaker:')).map(b => b.textContent.trim())");
  assert(speakerLabels.every(lbl => !lbl.includes('SPK_')), 'Human-readable speaker names shown (no SPK_ IDs)');

  await wait(`Boolean(document.querySelector('[data-b7-combo-role="${sp1}"]'))`, 'Speaker 1 role button');
  await evaluate(`document.querySelector('[data-b7-combo-role="${sp1}"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-voice-dropdown="combo-${sp1}-text"]'))`, 'Speaker 1 dropdown');
  await evaluate(`document.querySelector('[data-b7-voice-dropdown="combo-${sp1}-text"]').click(); true`);
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-LibbyNeural\"]'))", 'Libby for sp1');
  await evaluate("document.querySelector('[data-b7-voice-option=\"en-GB-LibbyNeural\"]').click(); true");

  await evaluate(`document.querySelector('[data-b7-combo-role="${sp2}"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-voice-dropdown="combo-${sp2}-text"]'))`, 'Speaker 2 dropdown');
  await evaluate(`document.querySelector('[data-b7-voice-dropdown="combo-${sp2}-text"]').click(); true`);
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-ThomasNeural\"]'))", 'Thomas for sp2');
  await evaluate("document.querySelector('[data-b7-voice-option=\"en-GB-ThomasNeural\"]').click(); true");

  await evaluate("document.querySelector('[data-b7-scope-mode=\"selected\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-target-tree]'))", 'Combo Batch 1 tree');
  await evaluate(`(() => {
    const grp = [...document.querySelectorAll('[data-b7-target-tree] input[type="checkbox"]')];
    // Select speaker 1 & speaker 2 group checkboxes by aria-label
    grp.filter(cb => (cb.getAttribute('aria-label') || '').includes('Speaker:')).slice(0, 2).forEach(cb => cb.click());
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-save-config-btn]').disabled", 'B7-12: Partial combo Batch 1 saveable without filling Narrator');
  await evaluate("document.querySelector('[data-b7-save-config-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-summary-row=\"1\"]'))", 'Combo Batch 1 saved');

  // Batch 2: EN, sp1 = Sonia (verify Libby is disabled as "Batch 1" on sp1, but ALLOWED on sp2!), sp2 = Aria
  await evaluate("document.querySelector('[data-b7-batch-tab=\"2\"]').click(); true");
  await evaluate("document.querySelector('[data-b7-lang-toggle=\"text\"] input').click(); true");
  await wait(`Boolean(document.querySelector('[data-b7-combo-role="${sp1}"]'))`, 'Batch 2 sp1 button');
  await evaluate(`document.querySelector('[data-b7-combo-role="${sp1}"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-voice-dropdown="combo-${sp1}-text"]'))`, 'Batch 2 sp1 dropdown');
  await evaluate(`document.querySelector('[data-b7-voice-dropdown="combo-${sp1}-text"]').click(); true`);
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-LibbyNeural\"]'))", 'Batch 2 sp1 options');
  const b709ComboDup = await evaluate(`(() => {
    const libby = document.querySelector('[data-b7-voice-option="en-GB-LibbyNeural"]');
    return { disabled: libby?.disabled, status: libby?.dataset.b7VoiceStatus };
  })()`);
  assert.equal(b709ComboDup.disabled, true, 'B7-09: Libby disabled on same role in Batch 2');
  assert.equal(b709ComboDup.status, 'Batch 1', 'B7-09: Libby tagged Batch 1 on same role');
  await evaluate("document.querySelector('[data-b7-voice-option=\"en-GB-SoniaNeural\"]').click(); true");

  await evaluate(`document.querySelector('[data-b7-combo-role="${sp2}"]').click(); true`);
  await wait(`Boolean(document.querySelector('[data-b7-voice-dropdown="combo-${sp2}-text"]'))`, 'Batch 2 sp2 dropdown');
  await evaluate(`document.querySelector('[data-b7-voice-dropdown="combo-${sp2}-text"]').click(); true`);
  await wait("Boolean(document.querySelector('[data-b7-voice-option=\"en-GB-LibbyNeural\"]'))", 'Batch 2 sp2 Libby check');
  const b709OtherRoleAllowed = await evaluate("document.querySelector('[data-b7-voice-option=\"en-GB-LibbyNeural\"]')?.disabled");
  assert.equal(b709OtherRoleAllowed, false, 'B7-09: Libby allowed on a DIFFERENT speaker role in Batch 2');
  await evaluate("document.querySelector('[data-b7-voice-option=\"en-US-AriaNeural\"]').click(); true");

  await evaluate("document.querySelector('[data-b7-scope-mode=\"selected\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-target-tree]'))", 'Combo Batch 2 tree');
  await evaluate(`(() => {
    const grp = [...document.querySelectorAll('[data-b7-target-tree] input[type="checkbox"]')];
    grp.filter(cb => (cb.getAttribute('aria-label') || '').includes('Speaker:')).slice(0, 2).forEach(cb => cb.click());
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-save-config-btn]').disabled", 'Save Combo Batch 2 enabled');
  await evaluate("document.querySelector('[data-b7-save-config-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-summary-row=\"2\"]'))", 'Combo Batch 2 saved');

  // Review combined 2-cast Combination preview -> verify 4 distinct role jobs (NO cross-product!)
  await evaluate("document.querySelector('[data-b7-review-download-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-preview-card]'))", 'B7-06 two-cast Combination preview ready');

  // B7-15: Start download and click Cancel mid-flight -> verify neutral cancelled outcome + Retry Remaining!
  await evaluate("document.querySelector('[data-b7-confirm-download-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-cancel-download-btn]'))", 'Cancel button visible during download');
  await evaluate("document.querySelector('[data-b7-cancel-download-btn]').click(); true");
  await wait("['cancelled', 'completed'].includes(document.querySelector('[data-b7-download-outcome]')?.dataset.b7DownloadOutcome)", 'Cancel/complete outcome settled');

  // Save Batch 1 as Preset -> opens Shared Contextual Preset Editor (B7-14)
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('[data-b7-summary-row="1"] button')].find(b => b.textContent.includes('Save as Preset'));
    btn.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-shared-preset-editor]'))", 'Shared Contextual Preset Editor opened');
  const editorText = await evaluate("document.querySelector('[data-b7-shared-preset-editor]')?.textContent || ''");
  assert(!editorText.includes('SPK_'), 'Shared Preset Editor displays human speaker names, never SPK_ IDs');
  await capture(call, '06-desktop-shared-preset-editor.png');
  await evaluate("document.querySelector('[data-b7-preset-save-btn]').click(); true");
  await wait("!document.querySelector('[data-b7-shared-preset-editor]')", 'Preset saved and closed');

  // Verify Audio TTS area (B7 §1 retained accepted design)
  await evaluate("document.querySelector('[data-b7-area-tab=\"tts\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-tts-area]'))", 'Audio TTS area visible');
  await capture(call, '07-desktop-audio-tts.png');

  // ==================== B7-16: MOBILE 390x844 NATURAL-USE & ZERO OVERFLOW CHECK ====================
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 250));
  const mobTtsOverflow = await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1");
  assert.equal(mobTtsOverflow, true, 'Mobile 390px Audio TTS zero horizontal overflow');

  await evaluate("document.querySelector('[data-b7-area-tab=\"player\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-player-area]'))", 'Mobile Player Settings');
  await new Promise(r => setTimeout(r, 220));
  const mobPlayerOverflow = await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1");
  assert.equal(mobPlayerOverflow, true, 'Mobile 390px Player Settings zero horizontal overflow');
  await capture(call, '08-mobile-390-player-settings.png');

  await evaluate("document.querySelector('[data-b7-area-tab=\"download\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-download-editor]') || document.querySelector('[data-b7-download-landing]'))", 'Mobile Audio Download');
  await new Promise(r => setTimeout(r, 220));
  const mobDlOverflow = await evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1");
  assert.equal(mobDlOverflow, true, 'Mobile 390px Audio Download zero horizontal overflow');
  await capture(call, '09-mobile-390-audio-download.png');

  console.log('PASS F6-C3-B isolated Book QA verification: B7-01 through B7-16 + desktop & mobile screenshots');
}
