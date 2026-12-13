# ProLingo V6 N0-B — Independent Pre-Stable Visual & UX Audit

**Date:** 2026-12-13  
**Workspace:** `prolingo-app` · **Branch:** `v6-beta` · **Audited Baseline:** `e1070f8` (runtime source identical to accepted R1-C/R1-D baseline `052d7d59d4f236dbc1f81858978e78f968755202`)  
**Scope:** Audit-only (zero application source changes, zero push, zero deployment). Conducted independently without consulting N0-A.  
**Contracts Applied:** [Pre-Stable Release Contract](../../../current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) · [Master Roadmap](../../../current/PROLINGO_V6_MASTER_ROADMAP.md) · [Master Handoff](../../../current/PROLINGO_V6_MASTER_HANDOFF.md) · [R1-B3 Playback & Adaptive Reading Contract](../../../current/PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md) · [R1-C Consolidated Owner & Neon Queue](../R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#consolidated-owner-and-neon-queue)

---

## 1. Executive Summary & Overall Assessment

ProLingo V6 has matured into a remarkably capable bilingual English ↔ Indonesian learning platform. Across 46 freshly captured rendered screenshots and live DOM geometry probes covering Desktop (`1440×900`), Intermediate/Narrow Desktop (`900×800` and `790×800` with sidebar open), and Mobile (`360×800`) in both Light and Dark themes, **zero horizontal page overflow (`0 px`)** occurred on any tested screen, and the core Book Shared Reader, Audio Control Center, and Table vocabulary card foundations are functionally sound.

However, from a senior product-design and frontend-engineering perspective, **the application currently presents as three different eras stitched together rather than one cohesive pre-Stable product**:

1. **Critical Mobile & Accessibility Defects (P0):**
   - At `360 px`, the Book AppBar's `"Choose audio"` fallback button pushes the `Table | Book | Legacy` environment switcher **directly on top of the ProLingo microphone icon** ([31-book-reader-mobile-dark.jpg](n0b-evidence/31-book-reader-mobile-dark.jpg)).
   - In the portaled mobile Quick Audio popover in Dark mode, `Playback Level` and its `Sentence` dropdown render as **near-invisible dark text on a dark `#0f172a` surface (~1.4:1 contrast)** ([34-book-quick-audio-mobile-dark.jpg](n0b-evidence/34-book-quick-audio-mobile-dark.jpg)).
   - [index.html](../../../../index.html#L8) sets `maximum-scale=1.0, user-scalable=no`, blocking mobile pinch-to-zoom (WCAG 2.1 SC 1.4.4 violation).
   - Preset Ready-to-Download renders literal `' ? '` separators (`AudioDownloadArea.jsx:1986-1987`), and the Restore confirmation `<dialog>` is pinned `16 px` from the top edge of the viewport because its parent `<section className="space-y-4">` overrides `<dialog className="m-auto">` via higher CSS specificity (`(0,3,0)` vs `(0,1,0)`).

2. **High-Impact Layout, Geometry & Interaction Instability (P1):**
   - **Global Player Height Disparity:** Book's compact bar measures **`98 px` desktop / `147.8 px` mobile** versus Table's **`61–62 px` desktop / `89 px` mobile** (+61% to +66% taller), caused primarily by an extra third `BookPlaybackInfo` status row that frequently duplicates the header status pill (`• Ready` + `Idle · ...` + `Ready to play`).
   - **Mobile Above-the-Fold Collapse:** On a `360×800` phone, Book chrome consumes **100% of the initial viewport** (`48 px` AppBar + `~415 px` toolbar + `~190 px` squeezed header + `148 px` player), hiding the first reading sentence completely behind the bottom player ([31-book-reader-mobile-dark.jpg](n0b-evidence/31-book-reader-mobile-dark.jpg)).
   - **Book Header Flexbox Squeeze:** Because the title column uses `min-w-0 flex-1` beside a `shrink-0` stats + `Card Audio Settings` group, Flexbox shrinks the title down to **`99 px` wide** (4 vertical lines with orphan closing `)` at `790 px` desktop and `360 px` mobile) instead of wrapping controls onto a second row ([26-book-reader-narrow-desktop-790-dark.jpg](n0b-evidence/26-book-reader-narrow-desktop-790-dark.jpg)).
   - **Speed Slider Blink & Focus Loss (N-B01):** Live DOM mutation tracing proved the Book Playback Speed slider toggles `disabled: true` + `opacity: 0.45` for `74 ms` on release and **permanently drops keyboard focus** (`finalActiveIsSlider: false`).
   - **Active Table Row Dark-Mode Contrast:** Active Table cards switch to saturated `bg-blue-600`, rendering the blue Edit icon (`text-blue-500`) nearly invisible (~1.2:1) and causing harsh red/teal chromatic clash ([10-gp-table-playing-desktop-dark.jpg](n0b-evidence/10-gp-table-playing-desktop-dark.jpg)).
   - **Table Desktop Inset Scrollbar:** With 20 rows on `1440 px` desktop, Table's vertical scrollbar floats **`144 px` inset from the right viewport edge** (`scrollerRight: 1296` vs `mainRight: 1440`), inconsistent with Book's right-edge scroll ownership ([46-table-scrollbar-20rows-desktop-light.jpg](n0b-evidence/46-table-scrollbar-20rows-desktop-light.jpg)).
   - **Dark-Theme Border & Checkbox Glare in Audio Download:** Eight buttons in `AudioDownloadArea` use uncolored Tailwind `border` (`rgb(229, 231, 235)` white outlines in dark mode), and missing `html.dark { color-scheme: dark; }` leaves native checkboxes blinding white ([53-acc-download-configure-desktop-dark.jpg](n0b-evidence/53-acc-download-configure-desktop-dark.jpg)).

3. **Shell Identity, Copy, Empty States & Data Surfaces (P1–P2):**
   - The **Landing Page** wraps `v6.0.3-beta.10-rc.1` onto an orphan 60 px `rc.1` line, advertises outdated `Gemini AI` and developer changelog copy (`Playback Refactor`), omits **Book** and **Legacy (Coming Soon)**, offers no **Startup Destination** preference, and leaves desktop users with **no Home button** and **no Theme toggle when on Legacy**.
   - **Book Data** suffers from a translucent dark sticky header (`rgba(30, 41, 59, 0.95)`) where scrolled cards bleed through ([19-book-data-info-scrolled-dark.jpg](n0b-evidence/19-book-data-info-scrolled-dark.jpg)), raw 10-digit byte strings (`10.737.467.037 bytes`), flat Storage `<dl>` typography, a `~260 px` 4-row mobile modal header, and unstyled empty Book states.
   - **Mixed Indonesian/English microcopy** (`Mulai Latihan`, `Study Queue Kosong`, `Belum Load`, `Belum dites`, `BYOK vault belum dikonfigurasi di server.`) and internal `Checkpoint: BOOK-V2-R1-A-BETA-RC1` metadata undermine production polish.

---

## 2. Audit Methodology, Environment & Honest Limitations

### 2.1 Verification Setup
- **Engine:** Headless Microsoft Edge (`msedge.exe`, `--headless=new`) controlled via Chrome DevTools Protocol (CDP) with fresh temporary `--user-data-dir` profiles per run.
- **Disposable Origins:** Loopback Vite `stable-test` dev server at `http://127.0.0.1:5198` (primary 45-state sweep) and `http://127.0.0.1:5199` (supplemental 8-state sweep). No production origin, live storage, or private Owner archive was accessed.
- **Test Data:** Publicly tracked synthetic examples only — [table-complete.csv](../../../user/examples/table-complete.csv), a generated 20-row synthetic CSV (`AUDIT_001`–`AUDIT_020`) for scroll testing, and [book-mixed-complete.json](../../../user/examples/book-mixed-complete.json).
- **Viewports & Themes:** Desktop (`1440×900`), Intermediate Desktop (`900×800`, sidebar open), Narrow Desktop (`790×800`, sidebar open), and Narrow Mobile (`360×800`, `2×` DPR) across Light and Dark themes.
- **Visual Evidence Set:** 46 curated screenshots stored in [n0b-evidence/](n0b-evidence/), every one directly inspected visually alongside DOM bounding-box, computed-style, accessibility, and mutation measurements.

### 2.2 Limitations & Deferred R2 Checks
- **Deterministic Speech Fixture:** Playback screenshots (`10`, `11`, `42`–`45`, `54`) used an injected deterministic `speechSynthesis` mock (`Sonia UK`, `Gadis ID`). They verify UI layout, state indicators, and dimensions, **not** live TTS provider reliability, MediaSession lock-screen controls, or physical Android audio playback (all deferred to R2).
- **N-B02 Restore Confirmation & Preset Ready Preview:** Both [BookDatabaseManagementPanel.jsx](../../../../src/components/text/management/BookDatabaseManagementPanel.jsx#L101) (`space-y-4` overriding `<dialog className="m-auto">`) and [AudioDownloadArea.jsx](../../../../src/components/text/book/audioControlCenter/AudioDownloadArea.jsx#L1986) (`join(' ? ')`) were confirmed via exact source and computed-CSS verification rather than running a full binary ZIP restore or live Edge synthesis in the audit profile.
- **Build & Runtime Unchanged:** Per audit-only rules, no `npm run build` or source edits were executed.

---

## 3. Quantitative DOM & Geometry Baseline

| Surface / Metric | Measured Value (N0-B Live Edge) | Reference / Target | Evidence |
| --- | --- | --- | --- |
| Horizontal page overflow (all 46 states) | **`0 px`** across `1440`, `900`, `790`, `360 px` | `0 px` | All captures |
| Global Player — Desktop `1440 px` (Table Ready / Active) | **`61 px`** / **`62 px`** | Compact baseline (`~61–62 px`) | [05](n0b-evidence/05-table-master-desktop-dark.jpg), [10](n0b-evidence/10-gp-table-playing-desktop-dark.jpg) |
| Global Player — Desktop `1440 px` (Book Ready / Active) | **`98 px`** / **`98 px`** (+36–37 px) | Align to `~62–68 px` (2 rows) | [41](n0b-evidence/41-gp-book-ready-desktop-dark.jpg), [42](n0b-evidence/42-gp-book-playing-desktop-dark.jpg) |
| Global Player — Mobile `360 px` (Table Ready) | **`89 px`** | Compact baseline (`~89–96 px`) | [12](n0b-evidence/12-table-master-mobile-dark.jpg) |
| Global Player — Mobile `360 px` (Book Ready / Active / Paused) | **`147.8 px`** / **`147.8 px`** / **`147.8 px`** (+58.8 px) | Align to `~92–96 px` (2 rows) | [31](n0b-evidence/31-book-reader-mobile-dark.jpg), [45](n0b-evidence/45-gp-book-playing-mobile-dark.jpg) |
| Table Desktop Scrollbar Right Edge (`1440 px`, 20 rows) | `scrollerRight: 1296 px` vs `mainRight: 1440 px` (**`144 px` inset**) | `0 px` inset (right edge of main pane) | [46](n0b-evidence/46-table-scrollbar-20rows-desktop-light.jpg) |
| Book Main Title Width (`900 px` / `790 px` desktop, sidebar open) | **`209 px`** (2 lines) / **`99 px`** (4 lines, orphan `)`) | Full-row wrap before `< 224 px` | [25](n0b-evidence/25-book-reader-intermediate-900-dark.jpg), [26](n0b-evidence/26-book-reader-narrow-desktop-790-dark.jpg) |
| Book Data Sticky Header Background (Dark Mode, scrolled `320 px`) | **`rgba(30, 41, 59, 0.95)`** (`133 px` desktop, `~260 px` mobile) | 100% opaque surface (`rgb(30, 41, 59)`) | [19](n0b-evidence/19-book-data-info-scrolled-dark.jpg), [23](n0b-evidence/23-book-data-json-mobile-dark.jpg) |
| Sidebar Speed Slider Commit Mutation Trace (N-B01) | `disabled: true`, `opacity: 0.45` for **`74 ms`**, focus lost (`false`) | `0` disabled transitions; focus retained | Live DOM trace |
| Audio Download Configure Dark Mode Uncolored Borders | **`8 / 17`** buttons rendered `rgb(229, 231, 235)` light borders | `0` uncolored borders in dark mode | [53](n0b-evidence/53-acc-download-configure-desktop-dark.jpg) |
| Unlabeled Icon-Only `<button>` Elements | Landing: **`3`** · Table Row: **`2`/row** · Learn Sidebar: **`16`** | `0` unlabeled interactive buttons | Live DOM audit |

---

## 4. Prioritised Findings Register

Each finding distinguishes **Observation (verified evidence)**, **Root Cause (exact source)**, **Design Recommendation (proposal)**, **Functional Boundaries**, and **Verification Criteria**.

### P0 — Critical Visual, Accessibility & Broken-Rendering Defects

#### F-01 · Mobile `360 px` Book AppBar Logo Collision on `"Choose audio"` State *(Independent Discovery)*
- **Observation:** When Book opens with the `"Choose audio"` fallback label on the mobile Quick Audio trigger, the button widens to `~128 px`, squeezing the left brand container and causing `Table | Book | Legacy` to **overlap the purple ProLingo microphone icon** ([31-book-reader-mobile-dark.jpg](n0b-evidence/31-book-reader-mobile-dark.jpg), [34-book-quick-audio-mobile-dark.jpg](n0b-evidence/34-book-quick-audio-mobile-dark.jpg)). Once the label resolves to `"1×"`, the collision disappears ([50-book-focus-mobile-dark.jpg](n0b-evidence/50-book-focus-mobile-dark.jpg)).
- **Root Cause:** [App.jsx](../../../../src/App.jsx#L8737-L8741) returns the 12-character string `'Choose audio'` for `bookQaQuickAudioSpeedLabel` when no system/package is active, and [Header.jsx](../../../../src/components/layout/Header.jsx#L268-L276) renders it uncapped inside the `48 px` mobile AppBar alongside `nav[aria-label="Environments"]` and two `36 px` icon buttons.
- **Recommended Direction:** Keep the mobile AppBar trigger strictly compact (`Audio` or `1.0×`, `max-w-[68px] truncate` or icon + compact speed/dot indicator) while preserving `"Choose audio"` inside `aria-label` and the popover header. Give the brand container `shrink-0` so the environment nav never collides with the logo.
- **Functional Boundary:** Presentation-only; preserve Quick Audio trigger behavior, `aria-expanded`, and playback system selection.
- **Verification:** Capture `360×800` Book in both initial unresolved (`Choose audio`) and active (`1.0×`) states; confirm `brandRect.right <= envNavRect.left - 4`.

#### F-02 · Near-Invisible Dark-Mode `Playback Level` Control in Mobile Quick Audio Popover *(Independent Discovery)*
- **Observation:** In [34-book-quick-audio-mobile-dark.jpg](n0b-evidence/34-book-quick-audio-mobile-dark.jpg), the `Playback Level` label and `Sentence` `<select>` value render in dark black text directly over a `#0f172a` dark background (~1.4:1 contrast — fails WCAG AA 4.5:1 severely).
- **Root Cause:** [BookReadingControls.jsx](../../../../src/components/text/book/audioControlCenter/BookReadingControls.jsx#L8-L14) omits explicit text color utilities (`text-slate-700 dark:text-slate-200` on `<label>` and `text-slate-800 dark:text-slate-100` on `<select>`). When portaled to `document.body` via `BookQaQuickAudioPopover`, it loses the app shell's inherited `dark:text-slate-200`.
- **Recommended Direction:** Add explicit theme-aware text, border, and focus-ring tokens (`text-slate-700 dark:text-slate-200`, `text-slate-900 dark:text-slate-100`, `SHARED_CONTROL_TOKENS.focusRing`) to `BookReadingControls` and `BookQaQuickAudioPopover`.
- **Functional Boundary:** Preserve R1-B3 level/style/visibility option bindings and disabled states.
- **Verification:** Inspect `360×800` dark and light Quick Audio popover; verify computed contrast `>= 7:1` for label and select text.

#### F-03 · Mobile Viewport Zoom Lock & Broken Public Metadata *(Independent Discovery + Contract §4)*
- **Observation:** [index.html](../../../../index.html#L8) declares `maximum-scale=1.0, user-scalable=no`, blocking pinch-to-zoom for low-vision users (WCAG 2.1 SC 1.4.4 failure). The `<title>` uses inconsistent casing (`Prolingo`), `<meta name="description">` is absent, `theme-color` is commented out, and the favicon points to `/src/assets/logo.svg`.
- **Root Cause:** Legacy boilerplate left in [index.html](../../../../index.html#L5-L16).
- **Recommended Direction:** Replace viewport with `width=device-width, initial-scale=1.0, viewport-fit=cover`; update `<title>` to `ProLingo — Bilingual Vocabulary & Structured Reading`; add accurate `<meta name="description">`, light/dark `theme-color` meta tags, and a verified public favicon asset.
- **Functional Boundary:** Do not alter `manifest.json` UAT overrides in `vite.config.js` or break PWA startup contracts (R2 verifies installability).
- **Verification:** Inspect built `dist/index.html` metadata and verify pinch-zoom capability + clean favicon load (`200 OK`).

#### F-04 · Literal `' ? '` Separators in Preset Ready-to-Download Summary *(Contract §4.2)*
- **Observation:** Ready-to-Download preset breakdown outputs literal question marks (e.g., `EN ? Maisie (UK - Child) ? generate ? 5`).
- **Root Cause:** [AudioDownloadArea.jsx](../../../../src/components/text/book/audioControlCenter/AudioDownloadArea.jsx#L1985-L1987) hardcodes `.join(' ? ')` and `{label} ? {rows.length}` (character-encoding corruption of middle dot `' · '`).
- **Recommended Direction:** Replace both `' ? '` occurrences with `' · '` (matching every other summary row in `AudioDownloadArea.jsx`, e.g., line 1925) and format each breakdown item as a clean theme-aware pill (`rounded-md border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 px-2 py-0.5`).
- **Functional Boundary:** Preserve exact grouping keys, voice names, action labels (`generate`/`reuse`/`compose`), and counts.
- **Verification:** Render Preset Ready-to-Download preview in Light & Dark themes; assert zero `?` separator artifacts and accurate counts.

#### F-05 · Restore Confirmation Popup Pinned to Top of Viewport *(N-B02 · Contract §4.4)*
- **Observation:** The destructive Restore confirmation dialog appears at the top edge (`top: 16 px`) instead of centered vertically in the viewport.
- **Root Cause:** [BookDatabaseManagementPanel.jsx](../../../../src/components/text/management/BookDatabaseManagementPanel.jsx#L101) places `<BookConfirmationDialog>` as a direct child of `<section className="space-y-4">`. Tailwind's `.space-y-4 > :not([hidden]) ~ :not([hidden])` selector has specificity `(0,3,0)` and injects `margin-top: 1rem; margin-bottom: 0px;`, overriding `BookConfirmationDialog.jsx:18`'s `.m-auto` (`(0,1,0)`), breaking native `<dialog>` vertical centering!
- **Recommended Direction:** Portal `BookConfirmationDialog` via `createPortal(..., document.body)` (or wrap with `fixed inset-0 !m-auto`) so no ancestor `space-y-*` utility can ever override `<dialog>` centering anywhere in the app. Add `prolingo-modal-dialog` class for scroll-chaining containment (`overscroll-behavior: contain`).
- **Functional Boundary:** Preserve native `showModal()`, `Escape` cancel, initial focus on `Cancel`, and explicit destructive confirmation semantics.
- **Verification:** Open Restore confirmation inside scrolled `Book Data → Backup & Restore`; verify `Math.abs(rect.top - (innerHeight - rect.height)/2) <= 2` on desktop and `360 px` mobile.

---

### P1 — High-Impact Usability, Layout, Contrast & Cross-Environment Consistency

#### F-06 · Global Player Geometry Disparity & Tripled Status Metadata Across Book vs Table *(Contract §4.5)*
- **Observation:** Switching from Table to Book causes the fixed bottom bar to jump from **`61 px` → `98 px` on desktop** (+37 px) and **`89 px` → `147.8 px` on mobile** (+58.8 px, consuming 18.5% of an `800 px` mobile screen) ([05](n0b-evidence/05-table-master-desktop-dark.jpg) vs [41](n0b-evidence/41-gp-book-ready-desktop-dark.jpg); [12](n0b-evidence/12-table-master-mobile-dark.jpg) vs [31](n0b-evidence/31-book-reader-mobile-dark.jpg)). On Book, the compact bar repeats status across **three** separate slots: `[• Ready]` pill, `Idle · No playback target selected`, AND a dedicated `32–48 px` bottom `<p data-player-book-status>` (`Ready to play` / `Waiting for audio...`).
- **Root Cause:** [BottomPlayerBar.jsx](../../../../src/components/layout/BottomPlayerBar.jsx#L140) uses `border-t-2` for Book vs `border-t` for Table idle, and line 503 mounts `<BookPlaybackInfo>` (which reserves `min-h-12 sm:min-h-8` — `48 px` mobile / `32 px` desktop — in [BookPlaybackInfo.jsx](../../../../src/components/text/presentation/BookPlaybackInfo.jsx#L43)) as an extra third row below the transport controls.
- **Recommended Direction (Compact 2-Row Unified Player — detailed in §5.2):**
  1. Adopt Table's compact two-row metadata geometry (`~62–66 px` desktop, `~90–96 px` mobile) across **both** environments with identical `border-t-2` top accent seam (eliminating the `61 → 62 px` 1 px Table state jitter too!).
  2. Fold Book's concise audio evidence (actual source + voice/precision when audible, or target position during Waiting/Ready) directly into the two stable metadata rows without duplicating authored position or status badges.
  3. Replace the always-reserved `48 px` bottom warning line with an **adjacent compact notice indicator button** (amber icon pill right beside the status/details trigger when `bookOutcomeMessage` or buffering is active) that opens an accessible popover/overlay displaying the full notice detail without shifting bar height by even `1 px`.
  4. Keep full diagnostic metadata (`BookPlaybackInfo` detail, timeline, technical fields) inside the expanded drawer and preserve the Reader's separate `[data-reader-book-status]` strip untouched.
- **Functional Boundary:** Strictly preserve target continuity (never mix a newly queued target with previous media metadata), actual source/precision truth, Reader status, transport ownership across environment switches, and `aria-live`/status accessibility.
- **Verification:** Measure `[data-global-player]` height in Table & Book across Ready, Waiting, Playing, Paused, Warning, and Expanded at `1440 px`, `900 px`, and `360 px` in Light & Dark themes; confirm `0 px` height jump on ordinary phase transitions and `<= 4 px` parity between Table and Book.

#### F-07 · Book Header Mid-Word Title Squeeze at Narrow Desktop & Mobile Widths *(Contract §4.3)*
- **Observation:** At `790 px` desktop with sidebar open ([26-book-reader-narrow-desktop-790-dark.jpg](n0b-evidence/26-book-reader-narrow-desktop-790-dark.jpg)) and `360 px` mobile ([31-book-reader-mobile-dark.jpg](n0b-evidence/31-book-reader-mobile-dark.jpg)), `"Mixed example (complete)"` is crushed into a **`99 px`-wide column**, breaking into 4 lines with a lonely orphan `)` on line 4. Even at `900 px` desktop ([25-book-reader-intermediate-900-dark.jpg](n0b-evidence/25-book-reader-intermediate-900-dark.jpg)), it wraps prematurely to `209 px`.
- **Root Cause:** [SharedParagraphCardReader.jsx](../../../../src/components/text/presentation/SharedParagraphCardReader.jsx#L151-L182) pairs `<div className="min-w-0 flex-1">` (which allows shrinking to `0 px`) with a sibling `<div className="... shrink-0">` (`~320 px` wide for stats + `Card Audio Settings`), so `flex-wrap` never triggers wrapping of the controls onto a second row.
- **Recommended Direction:** Give the title column `basis-[min(100%,18rem)] flex-1` (or CSS container query on `[data-shared-book-header]`) so when available width cannot comfortably hold both title (`>= 288 px`) and secondary controls side-by-side, the stats + `Card Audio Settings` group drops cleanly onto a compact secondary row below the title & subtitle. Remove aggressive mid-word breaking on normal titles (`overflow-wrap: break-word` only as a last resort for genuinely unbroken tokens).
- **Functional Boundary:** Preserve existing wide-desktop single-row alignment, FULL VIEW toolbar, Full Structured/Full Clear content layouts, and Card Audio Settings drawer behavior.
- **Verification:** Inspect long titles + bilingual subtitles (`A Journey to London` / `Mixed example (complete)`) at `1440 px`, `1024 px`, `900 px`, `790 px` (sidebar open), and `360 px` mobile; verify zero orphan single-character wraps.

#### F-08 · Playback Speed Slider Blinking & Keyboard Focus Loss *(N-B01 · Contract §4.4)*
- **Observation:** Live DOM mutation tracking on the Sidebar speed slider confirmed that releasing a drag immediately flips `disabled: true` and `opacity: 0.45` for `74 ms` during the async IndexedDB write, visibly blinking the slider and **dropping keyboard focus** (`finalActiveIsSlider: false`). Both Sidebar Quick Audio and Audio Control Center share this exact component.
- **Root Cause:** [BookPlaybackSystemControls.jsx](../../../../src/components/text/book/audioControlCenter/BookPlaybackSystemControls.jsx#L161-L168) sets `setBusy(true)` inside `run()`, feeds `warning = disabled || busy` into `CommitOnReleaseRange`'s `disabled={warning}` prop (line 255) and `disabled:opacity-45` (line 260), and clears `setPreview(null)` in `finally` before subscription reconciliation.
- **Recommended Direction:** Do **not** disable the `<input type="range">` or fade its opacity during routine local preference commits (`busy` should guard overlapping commits via `inFlightRef` / queued latest value, not tear down focus and flash `opacity-45`!). Keep optimistic `draft` active inside `CommitOnReleaseRange` until `savedValue` matches or an error rolls it back; show an inline saving indicator only if a write exceeds `~250 ms` (or on error). Retain `disabled` strictly for real external locks (e.g., `disabled` prop from parent). *(Note: if Codex confirms any race condition in `ordinaryPlayback.dispatch` / `updatePlayback` when rapid sequential commits occur, queue/coalesce writes at the handler boundary rather than visually flashing the slider.)*
- **Functional Boundary:** Preserve single commit-on-release persistence, protected preference envelope writes, cross-tab concurrency conflict detection, and audio rate behavior.
- **Verification:** Drag and keyboard-nudge (`ArrowRight`) speed sliders in both Book Sidebar and Audio Control Center; assert `0` opacity/disabled flashes in MutationObserver and `document.activeElement === slider` after commit.

#### F-09 · Active Table Row Dark-Mode Contrast Failure *(Independent Discovery)*
- **Observation:** When a Table vocabulary row is actively playing in Dark mode ([10-gp-table-playing-desktop-dark.jpg](n0b-evidence/10-gp-table-playing-desktop-dark.jpg)), the card turns solid `bg-blue-600`, making the blue Edit icon nearly invisible (`~1.2:1` contrast) and creating jarring red/teal visual vibration on the Delete and Audio Download buttons.
- **Root Cause:** [MemoizedRow.jsx](../../../../src/components/table/MemoizedRow.jsx#L184-L186) styles Edit (`text-blue-500 border-blue-100 dark:border-blue-900`), Delete (`text-red-500`), and Audio Download without adapting to `isActive`, even though the surrounding card switches to `bg-blue-600`.
- **Recommended Direction:** When `isActive` is true, style the right-hand action rail buttons with crisp, high-contrast translucent light-on-blue surfaces (`bg-white/15 hover:bg-white/25 border-white/30 text-white` for Edit/Add/Audio and `bg-rose-500/25 hover:bg-rose-500/40 border-rose-200/50 text-rose-50` for Delete), ensuring `>= 4.5:1` contrast without redesigning Table's compact card geometry.
- **Functional Boundary:** Pure presentation tokens inside `MemoizedRow.jsx`; zero change to Table storage, virtualization height, audio actions, or playback state.
- **Verification:** Inspect playing Table row in Light & Dark modes on `1440 px` desktop; confirm every icon & badge meets WCAG AA contrast.

#### F-10 · Table Desktop Scrollbar Floats `144 px` Inset from Viewport Right Edge *(Contract §4)*
- **Observation:** On `1440 px` desktop with 20 vocabulary items ([46-table-scrollbar-20rows-desktop-light.jpg](n0b-evidence/46-table-scrollbar-20rows-desktop-light.jpg)), the vertical scrollbar sits at `x = 1296 px` — **`144 px` inside the `1440 px` main content edge** — leaving dead space to its right and feeling detached compared to Book's clean right-edge scrollbar ([24-book-reader-full-structured-desktop-light.jpg](n0b-evidence/24-book-reader-full-structured-desktop-light.jpg)).
- **Root Cause:** [MainAppShellView.jsx](../../../../src/components/layout/MainAppShellView.jsx#L423) constrains the outer container to `max-w-4xl mx-auto` *before* mounting `PlaylistViewport`, while [PlaylistViewport.jsx](../../../../src/components/table/PlaylistViewport.jsx#L170) puts `h-full overflow-y-auto` inside that centered `896 px` box.
- **Recommended Direction:** Move the desktop `h-full overflow-y-auto custom-scrollbar` scroll host to the full-width Table main content pane (matching Book's right-edge scroll ownership) and place `max-w-4xl mx-auto px-2 md:px-4` **inside** the scrolling viewport around the toolbar and virtualized list container. Preserve `listContainerRef` and `scrollTop` math for virtualization without introducing nested scrollbars!
- **Functional Boundary:** Preserve Table's centered `max-w-4xl` compact reading width, virtualization overscan (`OVERSCAN`), sticky `MasterDataToolbar`, mobile natural document scroll, and zero nested scrollbars.
- **Verification:** Measure `scrollerRight === mainRight` (`0 px` inset) on `1440 px` desktop with 20+ rows; verify smooth virtual scrolling, active-row auto-scroll, and unchanged mobile `360 px` behavior.

#### F-11 · Book Audio Download Crowded Controls, White Dark-Mode Outlines & Native Checkboxes *(Contract §4.2 + Independent Discovery)*
- **Observation:** In [53-acc-download-configure-desktop-dark.jpg](n0b-evidence/53-acc-download-configure-desktop-dark.jpg), `8 of 17` visible buttons in `AudioDownloadArea` render bright light-gray `rgb(229, 231, 235)` borders against `#0f172a` dark cards, and unchecked native `<input type="checkbox">` controls (`English (EN)`, `Indonesian (ID)`) glare as solid pure-white squares. In the Preset download configuration (`AudioDownloadArea.jsx:1900-1912`), `All Missing` / `Selected` buttons sit directly inline with `Split` / `Full` checkboxes with tight `gap-2` and bare `border` classes.
- **Root Cause:** (1) Bare `border` classes without `dark:border-slate-700` across [AudioDownloadArea.jsx](../../../../src/components/text/book/audioControlCenter/AudioDownloadArea.jsx#L906) (lines 906, 910, 912, 1040–1041, 1903, etc.); (2) missing `html.dark { color-scheme: dark; }` in [index.css](../../../../src/index.css) causing browser-light native checkboxes and scrollbars in dark mode; (3) flat single flex-row mixing scope segmented buttons and format checkboxes.
- **Recommended Direction:**
  1. Add `html.dark { color-scheme: dark; }` globally in [index.css](../../../../src/index.css) to fix native dark checkboxes, `<select>` menus, and scrollbars app-wide.
  2. Replace all bare `border` utilities in `AudioDownloadArea.jsx` with theme-aware `border-slate-300 dark:border-slate-700` (and active indigo/emerald tokens matching `SHARED_CONTROL_TOKENS`).
  3. Group `AudioDownloadArea` Configure controls into clear visual clusters: segmented pill track (`bg-slate-100 dark:bg-slate-900/80 p-0.5`) for `All Missing | Selected`, a separated labeled checkbox group for representations (`Split` / `Full`), and generous `gap-3` / `space-y-3` rhythm with clean responsive wrapping on `360 px`.
- **Functional Boundary:** Presentation-only; preserve download planning, preset projections, coverage badges, confirmation gates, and draft lifecycle.
- **Verification:** Inspect Audio Download Configure + Preset Ready-to-Download on `1440 px` and `360 px` in both Light & Dark themes; confirm `0` uncolored `rgb(229, 231, 235)` borders in dark mode.

#### F-12 · Landing Page Visual Hierarchy, Outdated Branding & Missing Startup Preference *(Contract §4)*
- **Observation:** [01-landing-desktop-light.jpg](n0b-evidence/01-landing-desktop-light.jpg) and [02-landing-desktop-dark.jpg](n0b-evidence/02-landing-desktop-dark.jpg) show `ProLingo v6.0.3-beta.10-` / `rc.1` breaking awkwardly onto a 2-line 60 px hero heading; outdated subtitle `Structured Data • Manual Builder • Playback Refactor`; promotional `Gemini AI` pill; Indonesian CTA `Mulai Latihan` mixed with English copy; 3 unlabeled theme buttons with an off-center dark-mode pill indicator; and zero explanation of **Table**, **Book**, or **Legacy (Coming Soon)**.
- **Root Cause:** [LandingPage.jsx](../../../../src/components/landing/LandingPage.jsx#L14-L58) predates Book V2 integration and has no startup destination preference wiring.
- **Recommended Direction (Requires Owner Review before Implementation — full concept in §5.1):** Redesign Landing Page into a calm, structured two-environment welcome screen featuring a crisp brand lockup (version as a subtle compact badge, not 60 px display text), direct entry cards for **Table** (Vocabulary Study) and **Book** (Structured Bilingual Reading), an understated **Legacy (Coming Soon)** note, provider-neutral **AI Voice & Local Audio** wording, accessible labeled Light/System/Dark toggle, and a persisted **Startup Destination** setting (`Landing Page` default, `Table`, `Book`, or `Last Environment`, never stranding users in Legacy).
- **Functional Boundary:** Do not change TTS engines, enable disabled providers, or block returning Home. **Owner review required before implementation.**
- **Verification:** Verify desktop (`1440 px`), tablet (`900 px`), and mobile (`360 px`) in Light & Dark modes, plus refresh/reopen persistence for each startup preference and invalid-destination fallback.

#### F-13 · Desktop Users Stranded Without `Home` or `Theme` Controls on Legacy & Collapsed Views *(Independent Discovery + Contract §4)*
- **Observation:** On desktop Legacy ([15-legacy-desktop-light.jpg](n0b-evidence/15-legacy-desktop-light.jpg)), the sidebar is hidden, leaving **zero Theme toggle** and **zero Home button** anywhere on screen. Across desktop Table and Book ([04](n0b-evidence/04-table-master-desktop-light.jpg), [24](n0b-evidence/24-book-reader-full-structured-desktop-light.jpg)), the ProLingo logo in the Header is a static `<div>` — there is no way for a desktop user to return to the Landing Page or access Startup Settings (only Mobile's overflow menu exposes `Home`, [14-shell-mobile-overflow-dark.jpg](n0b-evidence/14-shell-mobile-overflow-dark.jpg)).
- **Root Cause:** [Header.jsx](../../../../src/components/layout/Header.jsx#L175-L187) renders the brand mark as a non-interactive `<div>` and delegates Desktop Theme exclusively to sidebars (`SidebarTopControls.jsx`, `BookQaSidebar.jsx`).
- **Recommended Direction:** Make the Header brand lockup a clean, keyboard-accessible button (`aria-label="Go to ProLingo Home"`) or add a compact right-aligned desktop Shell Utility cluster (Home icon + Theme switcher + Startup Preference popover) visible consistently across **Table, Book, and Legacy** — even when the sidebar is collapsed or absent.
- **Functional Boundary:** Preserve `goHome()` cleanup of transient overlays without losing user data or active storage state.
- **Verification:** Navigate from Landing → Table → Book → Legacy → Home on desktop and mobile; verify Theme and Startup Settings remain reachable from every environment.

#### F-14 · Book Mobile `360 px` Above-the-Fold Chrome Saturation *(Independent Discovery)*
- **Observation:** On `360×800` mobile ([31-book-reader-mobile-dark.jpg](n0b-evidence/31-book-reader-mobile-dark.jpg)), **zero sentences of the active Book appear above the fold** because `48 px` AppBar + `~415 px` Reader Toolbar + `~190 px` squeezed Book Header + `148 px` Global Player consume `801 px`.
- **Root Cause:** Compounding of three presentation issues: (a) the `148 px` 3-row Global Player (F-06), (b) the 4-line squeezed Book Header (F-07), and (c) the mobile Reader Toolbar rendering 6 unwrapped rows (`Title`, `Full/Card/Focus/Segment`, `EN/ID + Reading Settings`, `FULL VIEW Structured/Clear`, 3 checkbox pills + 2 action buttons + `Book Player Settings`, plus a `32 px` `Ready to play` status strip).
- **Recommended Direction:** Fixing F-06 (`-55 px`) and F-07 (`-90 px`) immediately reclaims `~145 px` without touching the frozen Reader toolbar. As an optional Owner-reviewed polish, collapsing the secondary interaction checkboxes (`Tap to Play`, `Continue From Here`, `Follow Playback`, `Return to Playing`, `From selected`) into a compact expandable row on narrow mobile (`< 640 px`) would reclaim another `~120 px` while keeping all controls one tap away.
- **Functional Boundary:** Book Reader toolbar is frozen; keep toolbar condensation strictly opt-in / Owner-approved while prioritizing F-06 + F-07 first.
- **Verification:** Confirm at least Card 1 heading and initial reading lines are clearly visible above the fold on `360×800` without scrolling.

---

### P2 — Presentation Polish, Information Hierarchy, Copy & Secondary Accessibility

#### F-15 · Book Data Translucent Dark Sticky Header, Raw Byte Stats & Tall Mobile Modal Header *(R1-B2 Backlog + Independent Discovery)*
- **Observation:**
  1. Scrolling Book Data in Dark mode ([19-book-data-info-scrolled-dark.jpg](n0b-evidence/19-book-data-info-scrolled-dark.jpg)) visibly leaks stat cards behind the header (`rgba(30, 41, 59, 0.95)`).
  2. Storage figures render as raw integer bytes (`10.737.467.037 bytes`, `48.797 bytes`) with flat `<dt>`/`<dd>` hierarchy ([18-book-data-info-desktop-light.jpg](n0b-evidence/18-book-data-info-desktop-light.jpg)).
  3. At `360 px` mobile ([23-book-data-json-mobile-dark.jpg](n0b-evidence/23-book-data-json-mobile-dark.jpg)), the 6 tabs + 2 action buttons wrap into 4 rows (`~260 px`, 35% of modal height).
  4. Native `<textarea>` inside `DataFormatGuide` uses an unstyled browser scrollbar ([07](n0b-evidence/07-table-data-templates-desktop-light.jpg), [19](n0b-evidence/19-book-data-info-scrolled-dark.jpg)), and Copy/Download controls lack visual alignment across narrow Table sidebar vs wide Book modal.
- **Root Cause:** [BookQaDataManager.jsx](../../../../src/components/text/management/BookQaDataManager.jsx#L295) uses `dark:bg-slate-800/95` and `flex-wrap` tabs; [BookDataInformation.jsx](../../../../src/components/text/management/BookDataInformation.jsx#L5) formats only raw bytes; [DataFormatGuide.jsx](../../../../src/components/controls/DataFormatGuide.jsx#L64-L72) lacks `.custom-scrollbar` and responsive action alignment.
- **Recommended Direction:**
  - Make header 100% opaque (`bg-white dark:bg-slate-900` with crisp bottom border).
  - On `< 640 px`, render the 6 Book Data tabs as a single horizontally scrollable pill strip (`overflow-x-auto no-scrollbar flex-nowrap`) so the mobile sticky header shrinks from `~260 px` to `~112 px`!
  - Upgrade `BookDataInformation` with human-readable binary units (`9.6 KiB`, `47.7 KiB`, `10.0 GiB`) as primary values and exact byte counts as compact secondary monospace metadata (`9,867 bytes`), visually separating **Book-Specific Storage** cards from **Browser-Wide Site Estimates**.
  - Apply `.custom-scrollbar` to `DataFormatGuide` `<textarea>` and align `Copy text` + `Download file` consistently in a clean two-column or inline toolbar with copy-confirmation feedback badge.
- **Functional Boundary:** Read-only stats only; preserve exact counts, Book vs browser distinction, and all template/prompt contents derived from validators.
- **Verification:** Scroll `Book Data → Information` in Light & Dark at `1440 px` and `360 px`; verify zero bleed-through, readable units + exact bytes visible, and aligned template controls in both Table & Book.

#### F-16 · `Book backup restored.` Toast Requires Manual Dismiss *(N-B03 · Contract §4.4)*
- **Observation:** [BookProductionHost.jsx](../../../../src/components/text/management/BookProductionHost.jsx#L89-L92) displays `databaseNotice` with an unstyled bare `border` `Dismiss` button and no timeout.
- **Root Cause:** `databaseNotice` is plain string state with no auto-dismiss `useEffect` and no severity distinction.
- **Recommended Direction:** Auto-dismiss successful notices (`Book backup restored.`, `Previous Book library reopened.`) after `4500 ms` (pausing timer on hover/focus) while retaining an explicit accessible `Dismiss` button (`dark:border-slate-600`, `SHARED_CONTROL_TOKENS.focusRing`) and an emerald check icon. Keep errors and consequential warnings persistent until acknowledged.
- **Functional Boundary:** Preserve `role="status"` polite live-region announcement and restore/rollback outcome truthfulness.
- **Verification:** Confirm auto-dismiss after ~4.5 s, manual dismiss works immediately, and errors remain persistent.

#### F-17 · Contextual Paragraph Indentation & R1-B3 Presentation Polish *(N-B04 · Contract §4.4)*
- **Observation:** In [48-book-reader-contextual-bilingual-dark.jpg](n0b-evidence/48-book-reader-contextual-bilingual-dark.jpg) and [SharedBilingualUnitsBody.jsx](../../../../src/components/text/presentation/SharedBilingualUnitsBody.jsx#L1319-L1391), Paragraph sections indent their first sentence beneath the circular unit play button, creating an uneven left edge relative to the play rail and inconsistent indentation between primary paragraph blocks, grouped secondary blocks (`paragraphSecondaryStyle`), and Contextual lookup callouts (`paragraphNoIndentSecondaryStyle`).
- **Root Cause:** `paragraphPrimaryStyle` applies first-line `text-indent` uniformly in both Split Contextual and Grouped Contextual flows, even when an inline lead-in or contextual lookup callout disrupts traditional prose paragraph framing.
- **Recommended Direction:** Harmonize first-line paragraph indentation across Separated, Split Contextual, and Grouped Contextual modes using the existing `paragraphIndent` toggle token—removing awkward indent collision when inline controls/callouts lead a unit, while preserving user-controlled paragraph indent cleanly in pure prose streams.
- **Functional Boundary:** Scope-limited to existing Reader styles per R1-B3 contract; preserve all 5 playback combinations, visibility matrix, lookup behavior, and structural focus rails. Full Focus/Segment UAT stays in R2.
- **Verification:** Compare Paragraph + Mixed Workspaces in Separated vs Contextual (Split Sentence, Split Unit, Full Unit, Full Card) with `paragraphIndent` ON and OFF at `1440 px` and `360 px`.

#### F-18 · Unlabeled Icon Buttons & Sub-10 px Micro-Typography in Landing & Table *(Independent Discovery)*
- **Observation:** Automated DOM audit detected:
  - **Landing Page (`01`):** 3 theme switcher `<button>`s have zero `aria-label`, `title`, or `aria-pressed` (screen readers announce `"button, button, button"`).
  - **Table Master Rows (`04`):** 2 circular play buttons per row have neither `aria-label` nor visible text; 25 buttons measure `< 32×28 px`.
  - **Table Learn Sidebar (`06`):** 16 icon-only toggle buttons lack accessible names (`PlaybackSequenceBuilderView`), alongside 109 micro-text nodes (`7–9 px`, e.g., `text-[8px]` / `text-[9px]`).
- **Root Cause:** Missing `aria-label`/`aria-pressed` attributes in `LandingPage.jsx:46-54`, `MemoizedRow.jsx`, and `PlaybackSequenceBuilderView.jsx`; legacy `text-[8px]`/`text-[9px]` tokens across Table sidebar controls.
- **Recommended Direction:** Add descriptive `aria-label` and `aria-pressed` attributes to every icon-only button (Landing theme toggle, Table row play buttons, Learn sequence controls). Raise sub-10 px functional labels (`text-[8px]`, `text-[9px]`) to a readable minimum of `10–11 px` (`text-[10px]` / `text-[11px]`) where layout allows without inflating Table row height.
- **Functional Boundary:** Preserve exact Table virtualized row heights and Learn playback sequence behavior.
- **Verification:** Re-run DOM accessibility check; assert `unlabeledButtonsCount === 0` on Landing, Table, Book, and Legacy.

#### F-19 · Mixed Indonesian/English Microcopy & Internal Checkpoint Jargon *(Independent Discovery + Contract §4)*
- **Observation:** Production UI surfaces mix Indonesian and English inconsistently and display internal build telemetry:
  - Header brand lockup ([04](n0b-evidence/04-table-master-desktop-light.jpg)): `Checkpoint: BOOK-V2-R1-A-BETA-RC1` in `8 px` text.
  - Landing Page ([01](n0b-evidence/01-landing-desktop-light.jpg)): `Mulai Latihan`, `Mengikuti tema perangkat`, `Mode Gelap Aktif`, `Structured Data • Manual Builder • Playback Refactor`.
  - Table UI ([04](n0b-evidence/04-table-master-desktop-light.jpg), [08](n0b-evidence/08-table-system-desktop-light.jpg), [09](n0b-evidence/09-table-study-empty-desktop-light.jpg)): `Belum Load`, `Belum dites`, `BYOK vault belum dikonfigurasi di server.`, `Study Queue Kosong`, `Hapus Deck Ini`.
- **Root Cause:** Incremental v5 Indonesian strings left alongside canonical v6 English UI labels (`SHARED_UI_TERMINOLOGY` in `sharedDesignTokens.js`).
- **Recommended Direction:** Standardize production UI chrome to crisp, consistent English across all environments (matching Book and `SHARED_UI_TERMINOLOGY`), move internal `Checkpoint` identifiers out of the persistent AppBar (keep them in System diagnostics/About only), and update copy in `LandingPage`, `Table` empty states, and `System` status badges.
- **Functional Boundary:** Copy-only; never alter persisted keys, CSV headers, or API status codes.
- **Verification:** Visual audit across Landing, Table, Book, and Legacy confirms coherent English product copy and clean AppBar lockup.

#### F-20 · Unstyled Empty States (Book & Legacy) & Over-Truncated Table Header Deck Picker *(Independent Discovery)*
- **Observation:**
  1. **Book Empty State ([17-book-empty-desktop-light.jpg](n0b-evidence/17-book-empty-desktop-light.jpg)):** Plain top-left text `Select or create a Workspace in Data.`, unstyled 16 px `<p>Choose a Book to use Quick Audio.</p>` in the sidebar (`BookQaQuickAudio.jsx:36`), and an empty stub dropdown pill in the top header.
  2. **Legacy Placeholder ([15-legacy-desktop-light.jpg](n0b-evidence/15-legacy-desktop-light.jpg), [16-legacy-mobile-dark.jpg](n0b-evidence/16-legacy-mobile-dark.jpg)):** Unstyled text stranded at top-left (`App.jsx:9174-9177`) with no Coming Soon badge or navigation CTAs to Table/Book.
  3. **Table Header Deck Picker ([04-table-master-desktop-light.jpg](n0b-evidence/04-table-master-desktop-light.jpg)):** Hardcoded `lg:w-28` and `lg:w-24` (`Header.jsx:227,234`) truncate `audit-demo-table` to `audit-demo-ta` even with `> 300 px` of free header space on desktop.
- **Root Cause:** Minimal placeholder markup in `App.jsx:9174-9188`, `BookQaQuickAudio.jsx:36`, and narrow fixed widths in `Header.jsx:227-234`.
- **Recommended Direction:**
  - **Book Empty State:** Centered, calm empty card with Book icon, concise guidance, direct primary button `Open Book Data`, secondary link to `Data Format & Templates` (plus optional Starter Books entry point if approved by Owner), hide empty Header `<select>` stub when 0 Workspaces exist, and style sidebar Quick Audio empty note at `text-xs text-slate-500 dark:text-slate-400`.
  - **Legacy Placeholder:** Centered restrained card (`max-w-lg`) with subtle `Coming Soon` pill, concise purpose statement confirming existing Legacy records stay preserved, and two clean buttons (`Open Table` / `Open Book`).
  - **Table Header Deck Picker:** Relax desktop widths to responsive `lg:w-40 xl:w-52` (select) and `lg:w-32 xl:w-44` (Sheet Name input) with `min-w-0` shrink protection.
- **Functional Boundary:** Do not begin Legacy feature development; keep Starter Books strictly opt-in and Owner-approved.
- **Verification:** Inspect Empty Book, Legacy, and Table header on `1440 px`, `1024 px`, and `360 px` in Light & Dark modes.

---

## 5. Creative, Production-Quality Design Proposals

### 5.1 Landing Page & Startup Settings *(For Owner Review Before Implementation)*
Rather than a marketing splash page with gradients or generic cards, design a **calm, studio-grade language-learning launcher** grounded in ProLingo's slate + indigo/blue/violet palette:
- **Top Utility Strip:** Subtle wordmark lockup (`ProLingo` + compact pill `v6 Beta` / final release badge) on the left; accessible segmented `Light · Auto · Dark` switcher on the right.
- **Focused Hero:** Crisp headline (*"Bilingual English ↔ Indonesian Vocabulary & Reading Studio"*), one-sentence value statement explaining structured study + natural **AI Voice & Local Audio** (provider-neutral), and a clear **primary action** (`Continue` / `Start Studying`) alongside a compact **Startup Preference** selector (`Open on launch: Landing Page · Table · Book · Last Environment`, defaulting to `Landing Page` on first use and safely falling back to `Table` if a destination is unavailable; never allowing `Legacy`).
- **Environment Orientation Grid (2 primary + 1 quiet footer strip):**
  - **Table — Vocabulary Study:** Compact CSV-backed vocabulary decks, Study Queue, Memory Drill, Mastery tracking, and staged audio. Direct `Open Table →` button.
  - **Book — Structured Reading:** Bilingual Paragraph, Conversation & Mixed Workspaces, Shared Reader (`Full / Card / Focus / Segment`), multi-voice Audio Presets, and Full Backup & Restore. Direct `Open Book →` button.
  - **Legacy — Coming Soon:** Quiet single-line status bar below the two environments noting that the line-based workflow is reserved for post-Stable release while preserved records remain protected.

### 5.2 Unified Compact Global Player Architecture (Table & Book Alignment)
Use Table's proven compact geometry as the shared shell anchor across **both** environments:
- **Desktop Compact Bar (`~62–64 px` fixed height across Ready / Waiting / Playing / Paused):**
  - Left: `40×40` domain icon badge + **exactly 2 metadata lines**:
    - **Row 1:** Primary title (`Mixed example (complete)` or Table word) + single semantic status pill (`• Ready`, `Spinner Waiting`, `EN · Browser TTS` / `EN · Local`, `Paused`).
    - **Row 2:** Concise position & audio evidence (`P1 · SC1/1 · SG1/2 · EN · Sonia (UK)` during active playback; `Target · P1 · SC1/1 · SG1/2 · EN` during Waiting; `Ready · Select a Card or press Play` when idle). Never repeat status words already shown in the Row 1 pill, and never blend new target metadata with previous audio evidence.
  - Right: Existing transport controls (`Prev`, `Play/Pause`, `Next`, `Stop`) + **Adjacent Compact Notice Indicator** (a `32 px` amber exclamation pill button shown *only* when a playback outcome notice or buffering warning exists — opening a lightweight accessible popover above the bar with the full message and `aria-describedby` / `role="status"`!) + `Details ^` button.
- **Mobile Compact Bar (`~90–94 px` fixed height across Ready / Waiting / Playing / Paused):**
  - Top strip: `32×32` icon + 2 crisp lines (`Title + compact status pill` on line 1; `position / voice evidence` on line 2).
  - Bottom strip: `Stop` | `Prev · Play/Pause · Next` | `[Notice icon if active] + Expand ^`.
  - **Zero third row below transport**, saving **`~54 px`** on every mobile Book screen and **`~34 px`** on every desktop Book screen with **zero layout shift** across states!

### 5.3 Book Data `Information` & `Data Format & Templates` Hierarchy
- **Opaque Sticky Header + Single-Row Mobile Tab Strip:** Solid `bg-white dark:bg-slate-900` sticky header with horizontally scrollable single-row tabs on mobile (`< 640 px`), reclaiming `~148 px` of vertical editing space inside the modal on phones.
- **Two-Tier Storage Card Layout:**
  - *Tier 1 — Active Book Inventory:* 7 compact metric tiles (`Workspaces`, `Cards`, `Units`, `Sentences`, `Recording bindings`, `Presets`, `Saved preferences`) with `text-xs text-slate-500` labels and `text-lg font-bold tabular-nums` figures.
  - *Tier 2 — Storage Breakdown (2 distinct side-by-side panels):*
    - **Book Library Footprint:** `Book audio stored` + `Book records (UTF-8)` displaying human-readable size prominently (`9.6 KiB`, `0 B`) with exact bytes cleanly underneath (`9,867 bytes`).
    - **Browser Site Estimates:** `Site usage estimate` + `Site quota estimate` (`47.7 KiB` / `10.0 GiB`, with exact bytes in muted `font-mono` + subtle note that browser estimates include all site data and overhead).
- **Aligned Template Bar (Table & Book parity):** Consistent single-row control bar pairing the template selector with icon-labeled `Copy` (with inline `Copied` state pill) and `Download` buttons, above a `.custom-scrollbar` monospace preview box.

---

## 6. Proposed Implementation Batches (Neon Pre-Stable Execution Plan)

Each batch is scoped for atomic local commits, independent verification, and clear Owner sign-off gates. No batch alters frozen Book Reader feature contracts, Table storage schemas, Legacy archives, or playback/recovery engines.

| Batch | Focus & Included Findings | Scope & Contract Alignment | Owner Gate & Verification |
| --- | --- | --- | --- |
| **Batch N1 — P0 Critical Fixes & Dark-Theme Hygiene** | F-01 (`360 px` logo collision), F-02 (invisible Quick Audio dark `Playback Level`), F-03 (`index.html` zoom lock & metadata), F-04 (Audio Download ` ? ` separators), F-05 (Restore confirmation `space-y-4` centering), global `html.dark { color-scheme: dark }` | Highest-severity bugs with zero architectural risk; unblocks clean mobile & dark-mode UX immediately. | Engineering verification + focused Edge screenshots (`1440 px`, `360 px`, Light/Dark). |
| **Batch N2 — Global Player Compact Alignment** | F-06 (2-row Table/Book height parity, deduplicated metadata, adjacent compact notice indicator + accessible overlay, uniform `border-t-2`) | Contract §4.5 & `prolingo-ui-design` Global Player architecture. | Measure Ready/Waiting/Playing/Paused/Warning/Expanded in Table & Book at `1440`, `900`, `360 px` + run `check-global-player-target.mjs`. |
| **Batch N3 — Book Reader Responsive Header, Slider Stability & Audio Download Polish** | F-07 (Book header wrap at narrow desktop/mobile), F-08 (N-B01 speed slider blink & focus preservation), F-11 (Audio Download dark borders, grouping & spacing), F-17 (N-B04 Contextual paragraph indentation) | Contracts §4.2, §4.3, §4.4 (N-B01, N-B04). Preserves frozen Reader behavior. | Edge captures at `1440`, `900`, `790`, `360 px`; MutationObserver slider trace; Contextual indentation matrix. |
| **Batch N4 — Book Data, Templates & Toast Polish** | F-15 (opaque sticky header, mobile single-row tabs, human-readable storage + exact bytes, aligned Table/Book `DataFormatGuide` + `.custom-scrollbar`), F-16 (N-B03 auto-dismiss `Book backup restored` notice), F-20 (Book empty state & Table header deck widths) | Contract §4.1, R1-B2 presentation backlog, N-B03. | Scrolled Light/Dark Book Data captures (`1440`, `360 px`), Table sidebar template parity, notice auto-dismiss test. |
| **Batch N5 — Table Right-Edge Scrollbar, Active-Row Contrast & Accessibility Pass** | F-09 (active Table row dark-mode icon contrast), F-10 (Table desktop right-edge scroll ownership), F-18 (unlabeled buttons & micro-text cleanup), F-19 (English microcopy standardization & AppBar checkpoint removal) | Contract §4 (Table scrollbar) + WCAG AA compliance. Preserves Table virtualization & storage. | 20-row Table desktop scroll geometry (`0 px` right inset), active-row contrast audit, `0` unlabeled buttons check. |
| **Batch N6 — Landing Page, Startup Settings, Shell Home/Theme & Docs** | F-12 (Landing Page redesign + Startup Settings + provider-neutral AI Voice copy), F-13 (Header Home & Theme reachability across Table/Book/Legacy), F-20 (Legacy Coming Soon card), optional Starter Books & root `README.md` alignment | Contract §4 (Landing Page, Startup Settings, AI Voice branding, Documentation). | **Explicit Owner design review required BEFORE Batch N6 implementation.** Verify startup persistence, fallback, and desktop/mobile refresh. |

---

## 7. Complete Visual Evidence Index

All 46 freshly captured audit screenshots are stored under [n0b-evidence/](n0b-evidence/) (synthetic public data only; zero private Owner content):

- **Landing Page:** [01 Desktop Light](n0b-evidence/01-landing-desktop-light.jpg) · [02 Desktop Dark](n0b-evidence/02-landing-desktop-dark.jpg) · [03 Mobile Dark](n0b-evidence/03-landing-mobile-dark.jpg)
- **Table Environment:** [04 Master Desktop Light](n0b-evidence/04-table-master-desktop-light.jpg) · [05 Master Desktop Dark](n0b-evidence/05-table-master-desktop-dark.jpg) · [06 Learn Sidebar Light](n0b-evidence/06-table-learn-desktop-light.jpg) · [07 Data & Templates Light](n0b-evidence/07-table-data-templates-desktop-light.jpg) · [08 System Sidebar Light](n0b-evidence/08-table-system-desktop-light.jpg) · [09 Study Empty Light](n0b-evidence/09-table-study-empty-desktop-light.jpg) · [12 Master Mobile Dark](n0b-evidence/12-table-master-mobile-dark.jpg) · [13 Mobile Controls Dark](n0b-evidence/13-table-mobile-tools-dark.jpg) · [14 Mobile Overflow Menu Dark](n0b-evidence/14-shell-mobile-overflow-dark.jpg) · [46 20-Row Desktop Scrollbar Inset Light](n0b-evidence/46-table-scrollbar-20rows-desktop-light.jpg)
- **Legacy Placeholder:** [15 Desktop Light](n0b-evidence/15-legacy-desktop-light.jpg) · [16 Mobile Dark](n0b-evidence/16-legacy-mobile-dark.jpg)
- **Book Empty & Reader Views:** [17 Book Empty Desktop Light](n0b-evidence/17-book-empty-desktop-light.jpg) · [24 Full Structured Desktop Light](n0b-evidence/24-book-reader-full-structured-desktop-light.jpg) · [25 Intermediate 900 px Dark](n0b-evidence/25-book-reader-intermediate-900-dark.jpg) · [26 Narrow Desktop 790 px Dark](n0b-evidence/26-book-reader-narrow-desktop-790-dark.jpg) · [28 Book Player Settings Dark](n0b-evidence/28-book-player-settings-desktop-dark.jpg) · [31 Full Structured Mobile 360 px Dark](n0b-evidence/31-book-reader-mobile-dark.jpg) · [34 Quick Audio Mobile Dark](n0b-evidence/34-book-quick-audio-mobile-dark.jpg) · [48 Contextual Desktop Dark](n0b-evidence/48-book-reader-contextual-bilingual-dark.jpg) · [49 Card View Desktop Light](n0b-evidence/49-book-reader-card-bilingual-light.jpg) · [50 Focus Mobile Dark](n0b-evidence/50-book-focus-mobile-dark.jpg) · [51 Segment Mobile Dark](n0b-evidence/51-book-segment-mobile-dark.jpg)
- **Book Data Manager:** [18 Information Desktop Light](n0b-evidence/18-book-data-info-desktop-light.jpg) · [19 Information Scrolled Dark](n0b-evidence/19-book-data-info-scrolled-dark.jpg) · [20 Backup & Restore Dark](n0b-evidence/20-book-data-backup-desktop-dark.jpg) · [22 Cards & Sentences Editor Light](n0b-evidence/22-book-data-cards-editor-desktop-light.jpg) · [23 JSON Transfer Mobile Dark](n0b-evidence/23-book-data-json-mobile-dark.jpg)
- **Book Audio Control Center:** [35 Player Settings Dark](n0b-evidence/35-acc-player-desktop-dark.jpg) · [36 Audio Download Dark](n0b-evidence/36-acc-download-desktop-dark.jpg) · [37 Audio Download Light](n0b-evidence/37-acc-download-desktop-light.jpg) · [38 Audio Download Mobile Dark](n0b-evidence/38-acc-download-mobile-dark.jpg) · [39 Audio TTS Light](n0b-evidence/39-acc-tts-desktop-light.jpg) · [40 Audio Import & Export Dark](n0b-evidence/40-acc-transfer-desktop-dark.jpg) · [53 Audio Download Configure Dark](n0b-evidence/53-acc-download-configure-desktop-dark.jpg)
- **Global Player Cross-Environment Comparison:** [10 Table Active Desktop Dark](n0b-evidence/10-gp-table-playing-desktop-dark.jpg) · [11 Table Expanded Desktop Dark](n0b-evidence/11-gp-table-expanded-desktop-dark.jpg) · [41 Book Ready Desktop Dark](n0b-evidence/41-gp-book-ready-desktop-dark.jpg) · [42 Book Active Desktop Dark](n0b-evidence/42-gp-book-playing-desktop-dark.jpg) · [43 Book Expanded Desktop Dark](n0b-evidence/43-gp-book-expanded-desktop-dark.jpg) · [44 Book Expanded Mobile Dark](n0b-evidence/44-gp-book-expanded-mobile-dark.jpg) · [45 Book Active Mobile Dark](n0b-evidence/45-gp-book-playing-mobile-dark.jpg) · [54 Book Focus Active Desktop Dark](n0b-evidence/54-gp-book-playing-active-desktop-dark.jpg)
