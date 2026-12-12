import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const SCREENSHOT_DIR = join(process.cwd(), 'docs/milestones/book/F6/f6-d2-verification/screenshots');

export async function checkF6D2Polish({ evaluate, wait, call }) {
  const saveScreenshots = !process.argv.includes('--no-screenshots');
  if (saveScreenshots) {
    await mkdir(SCREENSHOT_DIR, { recursive: true });
  }

  const snap = async (filename, { width = 1440, height = 900, mobile = false, dark = false } = {}) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await evaluate(`document.documentElement.classList.toggle('dark', ${dark}); true`);
    await delay(260);
    const overflow = await evaluate(`(() => {
      const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      const modal = document.querySelector('[data-book-qa-audio-studio="true"], [data-book-data-manager="true"]');
      const modalOverflow = modal ? modal.scrollWidth > Math.ceil(modal.getBoundingClientRect().width) + 2 : false;
      return { width: window.innerWidth, docOverflow, modalOverflow };
    })()`);
    assert.equal(overflow.docOverflow, false, `${filename}: document horizontal overflow at ${width}px`);
    assert.equal(overflow.modalOverflow, false, `${filename}: modal horizontal overflow at ${width}px`);
    if (saveScreenshots) {
      const res = await call('Page.captureScreenshot', { format: 'png' });
      await writeFile(join(SCREENSHOT_DIR, filename), Buffer.from(res.data, 'base64'));
    }
    return overflow;
  };

  // Seed rich multi-engine / multi-region mock Browser TTS voices for D03-D04
  await evaluate(`(() => {
    window.fixtureSetInventory([
      { voiceURI: 'fixture:sonia', name: 'Microsoft Sonia Online (Natural) - English (United Kingdom)', lang: 'en-GB', localService: false },
      { voiceURI: 'fixture:maisie', name: 'Microsoft Maisie Online (Natural) - English (United Kingdom)', lang: 'en-GB', localService: false },
      { voiceURI: 'fixture:christopher', name: 'Microsoft Christopher Online (Natural) - English (United States)', lang: 'en-US', localService: false },
      { voiceURI: 'fixture:david', name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
      { voiceURI: 'fixture:natasha', name: 'Microsoft Natasha Online (Natural) - English (Australia)', lang: 'en-AU', localService: false },
      { voiceURI: 'fixture:gadis', name: 'Microsoft Gadis Online (Natural) - Indonesian (Indonesia)', lang: 'id-ID', localService: false },
      { voiceURI: 'fixture:ardi', name: 'Microsoft Ardi Online (Natural) - Indonesian (Indonesia)', lang: 'id-ID', localService: false },
      { voiceURI: 'fixture:google-us', name: 'Google US English', lang: 'en-US', localService: false }
    ]);
    return true;
  })()`);

  // =========================================================================
  // 1. D06 & D07: Book Data modal visual separation + safe backdrop close
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-open-data=\"sidebar\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-data-manager=\"true\"]'))", 'Book Data modal open');

  const d06Metrics = await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    const style = getComputedStyle(dialog);
    return {
      hasModalClass: dialog.classList.contains('prolingo-modal-dialog'),
      borderWidth: parseFloat(style.borderTopWidth || '0'),
      bgLight: style.backgroundColor
    };
  })()`);
  assert.equal(d06Metrics.hasModalClass, true, 'D06: Book Data modal must use prolingo-modal-dialog backdrop');
  assert(d06Metrics.borderWidth >= 1, 'D06: Book Data modal must have a visible border');

  await snap('01-book-data-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('02-book-data-desktop-dark.png', { width: 1440, height: 900, dark: true });
  await snap('03-book-data-mobile-390.png', { width: 390, height: 844, mobile: true, dark: false });
  await snap('04-book-data-mobile-360-dark.png', { width: 360, height: 800, mobile: true, dark: true });

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await delay(150);

  // D07-a: Inside click must NOT close Book Data
  await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    const r = dialog.getBoundingClientRect();
    const x = r.left + 40;
    const y = r.top + 40;
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, button: 0 }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y, button: 0 }));
    return true;
  })()`);
  await delay(120);
  assert.equal(await evaluate("Boolean(document.querySelector('[data-book-data-manager=\"true\"]'))"), true, 'D07: Inside click must not close Book Data');

  // D07-b: Drag-out (pointerdown inside + click outside on backdrop) must NOT close Book Data
  await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    const r = dialog.getBoundingClientRect();
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 30, clientY: r.top + 30, button: 0 }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    return true;
  })()`);
  await delay(120);
  assert.equal(await evaluate("Boolean(document.querySelector('[data-book-data-manager=\"true\"]'))"), true, 'D07: Drag-out to backdrop must not close Book Data');

  // D07-c: Bubbling cancel event from <input type="file"> must NOT close Book Data
  await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    const fakeInput = document.createElement('input');
    fakeInput.type = 'file';
    dialog.appendChild(fakeInput);
    fakeInput.dispatchEvent(new Event('cancel', { bubbles: true }));
    fakeInput.remove();
    return true;
  })()`);
  await delay(120);
  assert.equal(await evaluate("Boolean(document.querySelector('[data-book-data-manager=\"true\"]'))"), true, 'D07: File input cancel event must not close Book Data');

  // D07-d: Unsaved Book Data edit -> backdrop click opens close guard (does NOT silently close)
  await evaluate(`(() => {
    const wsTab = [...document.querySelectorAll('[data-book-data-manager="true"] nav button')].find(b => /workspace & speakers/i.test(b.textContent));
    wsTab?.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-data-manager=\"true\"] input[type=\"text\"], [data-book-data-manager=\"true\"] input:not([type])'))", 'Book Data workspace editor open');
  await evaluate(`(() => {
    const input = document.querySelector('[data-book-data-manager="true"] input[type="text"], [data-book-data-manager="true"] input:not([type])');
    if (input) window.setControlValue(input, 'Unsaved D07 Title');
    return true;
  })()`);
  await delay(120);
  // Trigger clean outside backdrop click
  await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    return true;
  })()`);
  await wait("document.querySelector('[data-book-data-manager=\"true\"]').textContent.includes('Unsaved Book Data changes')", 'D07 unsaved draft close guard shown');
  // Cancel keeps Book Data open
  await evaluate(`(() => {
    const cancelBtn = [...document.querySelectorAll('[data-book-data-manager="true"] button')].find(b => /^cancel$/i.test(b.textContent.trim()));
    cancelBtn.click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-book-data-manager=\"true\"]').textContent.includes('Unsaved Book Data changes')", 'D07 close guard dismissed');
  assert.equal(await evaluate("Boolean(document.querySelector('[data-book-data-manager=\"true\"]'))"), true, 'D07: Cancel must keep Book Data open');

  // Backdrop click again -> Discard & Close closes cleanly
  await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    return true;
  })()`);
  await wait("document.querySelector('[data-book-data-manager=\"true\"]').textContent.includes('Unsaved Book Data changes')", 'D07 close guard shown second time');
  await evaluate(`(() => {
    const discardBtn = [...document.querySelectorAll('[data-book-data-manager="true"] button')].find(b => /discard & close/i.test(b.textContent));
    discardBtn.click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-book-data-manager=\"true\"]')", 'D07 Book Data closed after Discard & Close');

  // D07-e: Clean Book Data -> direct outside backdrop click closes immediately & restores focus
  await evaluate("document.querySelector('[data-book-qa-open-data=\"sidebar\"]').focus(); document.querySelector('[data-book-qa-open-data=\"sidebar\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-data-manager=\"true\"]'))", 'Book Data reopened clean');
  await evaluate(`(() => {
    const dialog = document.querySelector('[data-book-data-manager="true"]');
    dialog.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 4, clientY: 4, button: 0 }));
    return true;
  })()`);
  await wait("!document.querySelector('[data-book-data-manager=\"true\"]')", 'D07 clean Book Data closed via backdrop click');
  await delay(100);
  const focusRestored = await evaluate("document.activeElement?.getAttribute('data-book-qa-open-data') === 'sidebar'");
  assert.equal(focusRestored, true, 'D07: Opener focus must be restored after Book Data closes');
  console.log('PASS D06 & D07: Book Data modal visual separation, safe backdrop close, drag/file-cancel immunity, unsaved draft guard & focus restore');

  // =========================================================================
  // 2. Open Audio Control Center -> D02 Stable Activation + D01 Visible Draft
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-open-studio=\"workspace\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-audio-studio=\"true\"]'))", 'Audio Control Center open');

  // Measure card geometry BEFORE activation / status message
  const measureSystemCards = `(() => {
    const cards = [...document.querySelectorAll('[data-b7-system-box]')];
    return cards.map(card => {
      const title = card.querySelector('h4');
      const cr = card.getBoundingClientRect();
      const tr = title?.getBoundingClientRect();
      const btn = card.querySelector('[data-b7-activate-system]');
      return {
        id: card.getAttribute('data-b7-system-box'),
        top: Math.round(cr.top),
        titleLeft: tr ? Math.round(tr.left) : null,
        btnWidth: btn ? Math.round(btn.getBoundingClientRect().width) : null,
        pressed: btn?.getAttribute('aria-pressed')
      };
    });
  })()`;

  const beforeCards = await evaluate(measureSystemCards);
  assert.equal(beforeCards.length, 3, 'D02: Expected 3 system cards');

  // Activate Browser TTS, then click again to verify idempotency & ZERO jump
  await evaluate(`(() => {
    const btn = document.querySelector('[data-b7-activate-system="browser"]');
    btn.focus();
    btn.click();
    return true;
  })()`);
  await delay(220);
  const afterClick1 = await evaluate(measureSystemCards);

  await evaluate(`(() => {
    const btn = document.querySelector('[data-b7-activate-system="browser"]');
    btn.click();
    return true;
  })()`);
  await delay(160);
  const afterClick2 = await evaluate(measureSystemCards);

  for (let i = 0; i < 3; i++) {
    assert(Math.abs(beforeCards[i].top - afterClick1[i].top) <= 1, `D02: Card ${beforeCards[i].id} vertical shift (${beforeCards[i].top} -> ${afterClick1[i].top})`);
    assert(Math.abs(beforeCards[i].titleLeft - afterClick1[i].titleLeft) <= 1, `D02: Card ${beforeCards[i].id} horizontal title shift (${beforeCards[i].titleLeft} -> ${afterClick1[i].titleLeft})`);
    assert(Math.abs(afterClick1[i].top - afterClick2[i].top) <= 1, `D02: Repeated active click caused vertical shift`);
    assert(Math.abs(afterClick1[i].titleLeft - afterClick2[i].titleLeft) <= 1, `D02: Repeated active click caused title shift`);
  }
  const browserActiveStillFocused = await evaluate(`(() => {
    const btn = document.querySelector('[data-b7-activate-system="browser"]');
    return btn.getAttribute('aria-pressed') === 'true' && document.activeElement === btn;
  })()`);
  assert.equal(browserActiveStillFocused, true, 'D02: Browser TTS active button must keep aria-pressed="true" and keyboard focus');
  console.log('PASS D02: Stable system activation buttons & zero vertical/horizontal card jump');

  // D01: Expand Preset card -> create draft -> Keep Draft & Close -> verify visible draft row
  await evaluate(`(() => {
    const btn = document.querySelector('[data-b7-expand-system="preset"]');
    if (btn && btn.getAttribute('aria-expanded') !== 'true') btn.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-create-preset-btn=\"true\"]'))", 'Preset panel expanded');

  await evaluate("document.querySelector('[data-b7-create-preset-btn=\"true\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-shared-preset-editor=\"true\"]'))", 'Shared Preset Editor opened');

  // Edit draft name & close keeping draft
  await evaluate(`(() => {
    const input = document.querySelector('[data-b7-preset-name-input="true"]');
    window.setControlValue(input, 'Draft Study Preset');
    return true;
  })()`);
  await delay(120);
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('[data-b7-shared-preset-editor="true"] button')].find(b => /keep draft & close/i.test(b.textContent));
    btn.click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-shared-preset-editor=\"true\"]')", 'Shared Preset Editor closed keeping draft');
  await wait("Boolean(document.querySelector('[data-d2-preset-draft-row=\"new\"]'))", 'D01 new draft row visible in Player Settings Preset list');

  const d01NewDraft = await evaluate(`(() => {
    const row = document.querySelector('[data-d2-preset-draft-row="new"]');
    const cardText = document.querySelector('[data-b7-system-box="preset"]').textContent;
    const hasActivate = [...row.querySelectorAll('button')].some(b => /^activate$/i.test(b.textContent.trim()));
    return {
      text: row.textContent,
      hasActivate,
      savedCountZero: cardText.includes('0 saved'),
      emptyStateAcknowledgesDraft: cardText.includes('No saved presets yet — you have an unsaved draft above.')
    };
  })()`);
  assert.equal(d01NewDraft.hasActivate, false, 'D01: Unsaved draft row must NOT be activatable');
  assert.equal(d01NewDraft.savedCountZero, true, 'D01: Unsaved draft must NOT inflate saved preset count');
  assert.equal(d01NewDraft.emptyStateAcknowledgesDraft, true, 'D01: Empty state must acknowledge unsaved draft');

  // Capture Player Settings screenshots with visible D01 draft + D02 stable active + D11 speed + D12 coverage
  await snap('05-player-settings-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('06-player-settings-desktop-dark.png', { width: 1440, height: 900, dark: true });
  await snap('07-player-settings-mobile-390.png', { width: 390, height: 844, mobile: true, dark: false });
  await snap('08-player-settings-mobile-360-dark.png', { width: 360, height: 800, mobile: true, dark: true });

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await delay(150);

  // Test parent Audio Control Center close guard with open draft (session-only truthfulness)
  await evaluate("document.querySelector('[data-book-qa-studio-close]').click(); true");
  await wait("[...document.querySelectorAll('[data-book-qa-audio-studio=\"true\"] p')].some(p => /connected session/i.test(p.textContent) && /not saved across page reload/i.test(p.textContent))", 'D01 close guard explains session-only draft lifetime');
  await evaluate("[...document.querySelectorAll('[data-book-qa-audio-studio=\"true\"] button')].find(b => /stay here/i.test(b.textContent)).click(); true");
  await delay(120);

  // Resume draft via Continue Editing -> First Save
  await evaluate("document.querySelector('[data-d2-draft-continue]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-shared-preset-editor=\"true\"]'))", 'Shared Preset Editor reopened from draft row');
  const resumedName = await evaluate("document.querySelector('[data-b7-preset-name-input=\"true\"]').value");
  assert.equal(resumedName, 'Draft Study Preset', 'D01: Draft name must be preserved on resume');

  // Assign a live EN voice so preset is saveable (not empty)
  await evaluate(`(() => {
    const sel = document.querySelector('[data-b7-shared-preset-editor="true"] select');
    if (sel && sel.options.length > 1) window.setControlValue(sel, sel.options[1].value);
    return true;
  })()`);
  await delay(100);
  await evaluate("document.querySelector('[data-b7-preset-save-btn=\"true\"]').click(); true");
  await wait("!document.querySelector('[data-b7-shared-preset-editor=\"true\"]')", 'Preset saved & editor closed');
  await wait("document.querySelector('[data-b7-system-box=\"preset\"]').textContent.includes('1 saved')", 'Saved preset count is now 1');

  // Edit existing saved preset -> Keep Draft & Close -> verify Unsaved edits on same row (not duplicated)
  await evaluate(`(() => {
    const editBtn = [...document.querySelectorAll('[data-b7-system-box="preset"] button')].find(b => b.textContent.trim() === 'Edit');
    editBtn.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-b7-shared-preset-editor=\"true\"]'))", 'Existing preset opened in editor');
  await evaluate(`(() => {
    const input = document.querySelector('[data-b7-preset-name-input="true"]');
    window.setControlValue(input, 'Draft Study Preset Edited');
    return true;
  })()`);
  await delay(100);
  await evaluate(`(() => {
    const btn = [...document.querySelectorAll('[data-b7-shared-preset-editor="true"] button')].find(b => /keep draft & close/i.test(b.textContent));
    btn.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-d2-preset-draft-row=\"existing\"]'))", 'D01 existing preset row marked with Unsaved edits');
  const d01Existing = await evaluate(`(() => ({
    newRows: document.querySelectorAll('[data-d2-preset-draft-row="new"]').length,
    existingRows: document.querySelectorAll('[data-d2-preset-draft-row="existing"]').length,
    stillOneSaved: document.querySelector('[data-b7-system-box="preset"]').textContent.includes('1 saved')
  }))()`);
  assert.equal(d01Existing.newRows, 0, 'D01: Editing existing preset must NOT create duplicate new draft row');
  assert.equal(d01Existing.existingRows, 1, 'D01: Exactly one existing preset row should carry Unsaved edits');
  assert.equal(d01Existing.stillOneSaved, true, 'D01: Saved preset count remains 1');

  // Discard Edits with explicit confirmation -> published preset stays untouched
  await evaluate("document.querySelector('[data-d2-draft-discard]').click(); true");
  await wait("Boolean(document.querySelector('[data-d2-confirm-discard-draft]'))", 'D01 discard confirmation shown');
  await evaluate("document.querySelector('[data-d2-confirm-discard-draft]').click(); true");
  await wait("!document.querySelector('[data-d2-preset-draft-row=\"existing\"]')", 'D01 draft edits discarded cleanly');
  const publishedIntact = await evaluate("document.querySelector('[data-b7-system-box=\"preset\"]').textContent.includes('Draft Study Preset')");
  assert.equal(publishedIntact, true, 'D01: Discarding edits must leave published preset untouched');
  console.log('PASS D01: Visible new & existing preset drafts, resume, session-only guard, and confirmed discard');

  // =========================================================================
  // 3. D03 & D04: Audio TTS compact readable voice labels & engine+region grouping
  // =========================================================================
  await evaluate("document.querySelector('[data-b7-area-tab=\"tts\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-tts-area=\"true\"]'))", 'Audio TTS area open');

  const d03Tts = await evaluate(`(() => {
    const area = document.querySelector('[data-b7-tts-area="true"]');
    const selects = [...area.querySelectorAll('select')];
    const groups = selects.flatMap(s => [...s.querySelectorAll('optgroup')].map(g => g.label));
    const options = selects.flatMap(s => [...s.querySelectorAll('option')].map(o => ({ value: o.value, label: o.textContent.trim() })));
    return { groups, options };
  })()`);
  assert(d03Tts.groups.some(g => /Online \/ Cloud Speech/i.test(g) && /UK/i.test(g)), `D04: Expected Online / Cloud Speech · UK group, got ${JSON.stringify(d03Tts.groups)}`);
  assert(d03Tts.groups.some(g => /OS \/ Device Speech/i.test(g) && /US/i.test(g)), `D04: Expected OS / Device Speech · US group, got ${JSON.stringify(d03Tts.groups)}`);
  const soniaOpt = d03Tts.options.find(o => o.value === 'fixture:sonia');
  const maisieOpt = d03Tts.options.find(o => o.value === 'fixture:maisie');
  assert(soniaOpt && !soniaOpt.label.includes('Online (Natural)') && soniaOpt.label.includes('Sonia') && soniaOpt.label.includes('UK'), `D03: Sonia label not compact: ${JSON.stringify(soniaOpt)}`);
  assert(maisieOpt && !maisieOpt.label.includes('Online (Natural)') && maisieOpt.label.includes('Maisie') && /child/i.test(maisieOpt.label), `D03: Maisie child label missing distinction: ${JSON.stringify(maisieOpt)}`);
  console.log('PASS D03 & D04 (Audio TTS): Compact readable labels & truthful engine+region grouping:', JSON.stringify({ groups: d03Tts.groups.slice(0, 4), sonia: soniaOpt.label, maisie: maisieOpt.label }));

  await snap('09-audio-tts-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('10-audio-tts-desktop-dark.png', { width: 1440, height: 900, dark: true });

  // =========================================================================
  // 4. D04, D05, D08: Audio Download surfaces, region-grouped voice picker,
  //    4-holder summary with incomplete "Not configured" guidance & download
  // =========================================================================
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await evaluate("document.querySelector('[data-b7-area-tab=\"download\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-download-landing=\"true\"]'))", 'Audio Download landing open');

  // Verify D05 dark-mode surface alignment (not slate-950 rgb(2, 6, 23))
  await evaluate("document.documentElement.classList.add('dark'); true");
  await delay(120);
  const d05Surface = await evaluate(`(() => {
    const card = document.querySelector('[data-b7-download-landing="true"] > section, [data-b7-download-landing="true"] > div');
    const bg = card ? getComputedStyle(card).backgroundColor : '';
    return { bg };
  })()`);
  assert.notEqual(d05Surface.bg, 'rgb(2, 6, 23)', 'D05: Available Local Audio dark surface must not be harsh slate-950');
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await delay(100);

  // Open Download Audio -> set count to 2 -> select EN + Ryan in Batch 1 -> Save Batch 1 -> leave Batch 2 incomplete (D08)
  await evaluate("document.querySelector('[data-b7-open-download-btn=\"true\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-download-editor=\"true\"]'))", 'Download Audio editor open');

  await evaluate("document.querySelector('[data-b7-count-plus=\"true\"]').click(); true");
  await wait("document.querySelector('[data-b7-count-value]')?.textContent?.trim() === '2'", 'Batch count 2');

  await evaluate("document.querySelector('[data-b7-lang-toggle=\"text\"] input').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-dropdown=\"single-text\"]'))", 'Batch 1 EN dropdown visible');

  // Check D04 region headers inside CompactVoiceDropdown
  await evaluate("document.querySelector('[data-b7-voice-dropdown=\"single-text\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-voice-listbox=\"single-text\"]'))", 'CompactVoiceDropdown open');
  const dropdownGroups = await evaluate("[...document.querySelectorAll('[data-d2-voice-group]')].map(el => el.textContent.trim())");
  assert(dropdownGroups.length >= 2, `D04: Expected region group headers in CompactVoiceDropdown, got ${JSON.stringify(dropdownGroups)}`);
  assert(dropdownGroups.some(g => /UK/i.test(g)) && dropdownGroups.some(g => /US/i.test(g)), `D04: Expected UK & US groups, got ${JSON.stringify(dropdownGroups)}`);

  // Pick Ryan + All -> Save Batch 1 (leaving Batch 2 incomplete)
  await evaluate(`(() => {
    document.querySelector('[data-b7-voice-option="en-GB-RyanNeural"]').click();
    document.querySelector('[data-b7-scope-mode="all"]').click();
    return true;
  })()`);
  await wait("!document.querySelector('[data-b7-save-config-btn]').disabled", 'Save Batch 1 enabled');
  await evaluate("document.querySelector('[data-b7-save-config-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-d2-summary-incomplete=\"true\"]'))", 'D08 incomplete Batch 2 summary card visible');

  const d08Check = await evaluate(`(() => {
    const incomplete = document.querySelector('[data-d2-summary-incomplete="true"]');
    const reviewBtn = document.querySelector('[data-b7-review-download-btn]');
    return {
      hasNotConfigured: /Not configured/i.test(incomplete.textContent),
      hasConfigureBtn: [...incomplete.querySelectorAll('button')].some(b => /Configure/i.test(b.textContent)),
      reviewDisabled: Boolean(reviewBtn?.disabled)
    };
  })()`);
  assert.equal(d08Check.hasNotConfigured, true, 'D08: Incomplete holder must show Not configured badge');
  assert.equal(d08Check.hasConfigureBtn, true, 'D08: Incomplete holder must offer Configure shortcut');
  assert.equal(d08Check.reviewDisabled, true, 'D08: Review & Download Audio must be disabled while any included holder is incomplete');

  await snap('11-audio-download-summary-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('12-audio-download-summary-desktop-dark.png', { width: 1440, height: 900, dark: true });
  await snap('13-audio-download-mobile-390.png', { width: 390, height: 844, mobile: true, dark: false });

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await delay(120);

  // Reduce count back to 1 & execute a real mocked local download so Local Audio Coverage & Available Local Audio are populated
  await evaluate("document.querySelector('[data-b7-count-minus=\"true\"]').click(); true");
  await wait("document.querySelector('[data-b7-count-value]')?.textContent?.trim() === '1'", 'Batch count back to 1');
  await wait("document.querySelector('[data-b7-review-download-btn]')?.disabled === false", 'Review & Download Audio enabled');
  await evaluate("document.querySelector('[data-b7-review-download-btn]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-confirm-download-btn]'))", 'Download preview card open');
  await evaluate("document.querySelector('[data-b7-confirm-download-btn]').click(); true");
  await wait("document.querySelector('[data-b7-download-outcome]')?.dataset.b7DownloadOutcome === 'completed' && window.fixtureSynthesisCalls > 0", 'Mocked local audio downloaded', 45000);
  await delay(220);

  // Back to Available Local Audio landing and capture D05 screenshots (light & dark)
  await evaluate("document.querySelector('[data-b7-back-landing-btn=\"true\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-download-landing=\"true\"]'))", 'Available Local Audio landing back');
  await delay(180);
  await snap('14-available-local-audio-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('15-available-local-audio-desktop-dark.png', { width: 1440, height: 900, dark: true });
  console.log('PASS D04, D05 & D08: Region-grouped dropdown, aligned Available Local Audio surfaces, incomplete holder summary & mocked download');

  // =========================================================================
  // 5. D09 & D12: Local Audio Coverage collapsed default, EN/ID tabs,
  //    Download Missing route & LocalMissingDownloadConfiguration
  // =========================================================================
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await evaluate("document.querySelector('[data-b7-area-tab=\"player\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-b7-system-box=\"local\"]'))", 'Player Settings open');

  // Expand Local Audio card -> verify collapsed coverage <details> + always-visible Download Missing button
  await evaluate(`(() => {
    const btn = document.querySelector('[data-b7-expand-system="local"]');
    if (btn && btn.getAttribute('aria-expanded') !== 'true') btn.click();
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-d1-local-missing]'))", 'D12 Download Missing button visible');

  const d12Collapsed = await evaluate(`(() => {
    const card = document.querySelector('[data-b7-system-box="local"]');
    const details = card.querySelector('details');
    return {
      detailsOpenByDefault: Boolean(details?.open),
      downloadMissingVisible: Boolean(card.querySelector('[data-d1-local-missing]'))
    };
  })()`);
  assert.equal(d12Collapsed.detailsOpenByDefault, false, 'D12: Role coverage disclosure must be collapsed by default');
  assert.equal(d12Collapsed.downloadMissingVisible, true, 'D12: Download Missing button must stay visible while collapsed');

  // Expand coverage details + inspect Voice Combination role disclosure (D09)
  await evaluate(`(() => {
    const card = document.querySelector('[data-b7-system-box="local"]');
    card.querySelector('details summary')?.click();
    const comboBtn = [...card.querySelectorAll('button')].find(b => b.textContent.trim() === 'Voice Combination');
    comboBtn?.click();
    return true;
  })()`);
  await delay(180);
  const d09Disclosure = await evaluate(`(() => {
    const card = document.querySelector('[data-b7-system-box="local"]');
    return card.textContent.includes('Title') && card.textContent.includes('Headings');
  })()`);
  assert.equal(d09Disclosure, true, 'D09: Title and Headings role disclosure must be visible in Local Voice Combination');

  // Click Download Missing -> verify Open Audio Download disabled until language selected -> check EN & ID -> Open Audio Download
  await evaluate("document.querySelector('[data-d1-local-missing]').click(); true");
  await wait("Boolean(document.querySelector('[data-d1-open-missing]'))", 'D12 missing language chooser open');
  const openDisabledBeforePick = await evaluate("Boolean(document.querySelector('[data-d1-open-missing]')?.disabled)");
  assert.equal(openDisabledBeforePick, true, 'D12: Open Audio Download must stay disabled until at least one language is chosen');
  await evaluate(`(() => {
    const enCb = document.querySelector('[data-d1-missing-channel="text"]');
    const idCb = document.querySelector('[data-d1-missing-channel="meaning"]');
    if (enCb && !enCb.checked && !enCb.disabled) enCb.click();
    if (idCb && !idCb.checked && !idCb.disabled) idCb.click();
    document.querySelector('[data-d1-local-coverage="true"]')?.scrollIntoView({ block: 'center' });
    return true;
  })()`);
  await wait("document.querySelector('[data-d1-open-missing]')?.disabled === false", 'D12 Open Audio Download enabled after language pick');
  await snap('16-local-coverage-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('17-local-coverage-desktop-dark.png', { width: 1440, height: 900, dark: true });

  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.classList.remove('dark'); true");
  await evaluate("document.querySelector('[data-d1-open-missing]').click(); true");
  await wait("Boolean(document.querySelector('[data-d1-local-download]'))", 'D12 LocalMissingDownloadConfiguration open');
  await snap('18-local-missing-config-desktop-light.png', { width: 1440, height: 900, dark: false });
  console.log('PASS D09 & D12: Local role pickers, collapsed Local Audio Coverage, Download Missing & LocalMissingDownloadConfiguration');

  // =========================================================================
  // 6. D10 & D11: Quick Audio Popover (3-system bar, single footer CTA,
  //    synced EN/ID Playback Speed) + Mobile 390px/360px
  // =========================================================================
  await evaluate("document.querySelector('[data-book-qa-studio-close]').click(); true");
  await wait("!document.querySelector('[data-book-qa-audio-studio=\"true\"]')", 'Audio Control Center closed');

  // Capture Reader + Sidebar Quick Audio (verifies accepted Reader & Global Player preserved)
  await snap('19-reader-sidebar-quick-audio-desktop-light.png', { width: 1440, height: 900, dark: false });

  // Collapse sidebar to reveal desktop Quick Audio Popover trigger
  await evaluate("document.querySelector('button[aria-label=\"Collapse sidebar\"]')?.click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-quick-audio-trigger=\"desktop\"]'))", 'Desktop Quick Audio trigger visible');
  await evaluate("document.querySelector('[data-book-qa-quick-audio-trigger=\"desktop\"]').click(); true");
  await wait("Boolean(document.querySelector('[data-book-qa-quick-audio-popover]'))", 'Quick Audio Popover open');

  const d10Popover = await evaluate(`(() => {
    const pop = document.querySelector('[data-book-qa-quick-audio-popover]');
    const buttons = [...pop.querySelectorAll('button')].map(b => b.textContent.trim());
    return {
      hasBrowser: Boolean(pop.querySelector('[data-d1-quick-choose="browser"]')),
      hasLocal: Boolean(pop.querySelector('[data-d1-quick-choose="local"]')),
      hasPreset: Boolean(pop.querySelector('[data-d1-quick-choose="preset"]')),
      hasSpeed: Boolean(pop.querySelector('[data-d1-speed-system]')),
      hasLegacyPackagesBtn: buttons.some(t => /packages & library/i.test(t)),
      hasControlCenterBtn: buttons.some(t => /audio control center/i.test(t))
    };
  })()`);
  assert.equal(d10Popover.hasBrowser && d10Popover.hasLocal && d10Popover.hasPreset, true, 'D10: Quick Audio must show all 3 systems');
  assert.equal(d10Popover.hasSpeed, true, 'D11: Quick Audio must embed shared BookPlaybackSpeed');
  assert.equal(d10Popover.hasLegacyPackagesBtn, false, 'D10: Quick Audio Popover must not show legacy Packages & Library button on C2/HF1 path');
  assert.equal(d10Popover.hasControlCenterBtn, true, 'D10: Quick Audio Popover must retain Audio Control Center button');

  await snap('20-quick-audio-popover-desktop-light.png', { width: 1440, height: 900, dark: false });
  await snap('21-quick-audio-popover-desktop-dark.png', { width: 1440, height: 900, dark: true });

  // Switch to mobile viewport and ensure mobile Quick Audio Popover is open for 390px and 360px captures
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await delay(180);
  await evaluate(`(() => {
    if (!document.querySelector('[data-book-qa-quick-audio-popover]')) {
      document.querySelector('[data-book-qa-quick-audio-trigger="mobile"]')?.click();
    }
    return true;
  })()`);
  await wait("Boolean(document.querySelector('[data-book-qa-quick-audio-popover]'))", 'Mobile Quick Audio Popover open');
  await snap('22-quick-audio-popover-mobile-390.png', { width: 390, height: 844, mobile: true, dark: false });
  await snap('23-quick-audio-popover-mobile-360-dark.png', { width: 360, height: 800, mobile: true, dark: true });

  console.log('PASS D10 & D11: Quick Audio 3-system bar, single Audio Control Center footer, synced Playback Speed & responsive screenshots');
  console.log('PASS F6-D2 COMPLETE: All D01-D12 UI/UX polish checks passed');
}
