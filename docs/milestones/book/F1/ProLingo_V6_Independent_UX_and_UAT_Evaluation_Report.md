# ProLingo V6 — Independent Product, UX & UAT Evaluation

**Evaluation Date:** 2026-12-07
**Repository / Branch:** `prolingo-app` (`prolingo-p12-integration-qa`) · `test/text-v2-uat`
**Verified Baseline HEAD:** `a5a11daeed7cc1497c49ead1803fc1243625ba66` (clean working tree; zero production source modifications)
**Interactive Redesign Prototype:** [ProLingo_V6_UX_Redesign_Proposal_Prototype.html](file:///C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/ProLingo_V6_UX_Redesign_Proposal_Prototype.html)

---

## 1. Executive Summary & Stable-Release Verdict

> [!WARNING]
> **Stable-Release Readiness: NO-GO (UX & Control Coherence Gate)**
> ProLingo's underlying Book playback engine, persistence integrity, mobile scrolling, MediaSession lifecycle, and clean reading typography are **technically strong**. However, **Audio Control Center**, **Audio Packages**, and **Book Player Settings** currently suffer from severe usability defects that make everyday use confusing even for the product owner. Fixing these targeted UX defects — without rewriting the comfortable Reader visual direction — is required before freezing the UI for daily use and Stable release.

### The Core Truth in Three Sentences

1. **The Reader body is genuinely comfortable and should be preserved.** Full Clear, Full Structured, Focus Carousel, and Segment Study Box deliver a calm, legible English-learning surface.
2. **The owner's confusion with Audio Packages is NOT user error — it is a verified "Split-Brain UI" defect.** When an Audio Package is active, `Workspace Audio` renders **two complete audio configuration systems stacked on top of each other** (`2,316 px` on desktop; `3,050 px` on mobile), an active-looking `Edge Recording Target` dropdown silently edits *inactive* Standard A4 settings, `Edit Package` has **zero Existing Recording Picker** and **zero Alternative Local editor**, and `Auto (Matched TTS)` fails out-of-the-box (`Unavailable TTS: 69`) because browser voice pairings are never populated on creation/adoption.
3. **One urgent Dark-Mode accessibility bug was caught visually:** `Book Player Settings` (`BookPlaybackSettings.jsx`) renders **near-black text on a dark navy background** for legends, labels, dropdowns, and buttons — making it almost unreadable in Dark Mode.

---

## 2. Functional UAT Results (Live Verified at HEAD `a5a11da`)

All automated checks below were executed fresh against an isolated Book QA v2 database (`prolingo_text_library_d3b_qa_*`) served by Vite in `--mode text-uat` (`VITE_ENABLE_TEXT_UAT=true`) using headless Microsoft Edge and real MP3 fixture audio (`tone-440.mp3`).

| Suite / Area | Command / Method | Live Result | What Was Verified vs. Limitations |
| --- | --- | --- | --- |
| **A6-HF3 Edge TTS Stream Integrity** | `node --experimental-test-module-mocks --test scripts/fixtures/book-qa/check-a6-hf3.mjs` | **PASS (6/6)** | Complete MP3, pre-header 500, post-header truncation rejection, zero staging/commit pollution on failure, client abort draining. *(Mocked upstream MsEdgeTTS)* |
| **A5-D Integrated Book Reader & Player** | `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a5-d` | **PASS (8/8)** | Channels, actual TTS voice, Study Box, Tap/Continue, Full ownership lock, Listening ZIP vs Package Unit check, Focus Swiper centering, non-Book structured waiting. *(Simulated speech & local MP3)* |
| **A6 Mobile Playback & MediaSession** | `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a6` | **PASS (7/7)** | Owned metadata, native pause/resume, recording seek, stable wait, 390 px mobile cancel/revalidation, Conversation precision, silent anchor PCM. *(Headless Edge; physical Android lock screen still PENDING)* |
| **A6-HF1 Picker & Bilingual Editors** | `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a6-hf1` | **PASS (RF01–02)** | `BookQaExactProfilePicker` on Global/Narrator/Speaker/Card/Card-Speaker in Standard A4, 360/390 px compact touch swipe & sliders. *(Covers Standard A4 only — does NOT cover Packages)* |
| **A6-HF2 Mobile Scroll, Theme & Studio Stability** | `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a6-hf2` | **PASS** | 360/390 px vertical Reader scroll across Full/Card/Focus/Segment, Light/Dark/System heading controls, Focus inner-scroll handoff, Studio focus/scroll stability, Package coverage DOM stability. |
| **A5-C Final Reader & Study Box** | `node scripts/fixtures/book-qa/check-a5-c-browser.mjs` | **PASS (7/7)** | Full Structured ↔ Full Clear continuity, Reading Width Fit vs Comfortable, Notebook Guide Lines, Contextual inspection, Study Box states, 390 px mobile zero overflow. |
| **A4.1-C2 Audio Studio E2E** | `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs` | **FAIL (Exit 1, line 340)** | **Verified Fixture Drift / UX Side-Effect:** Passed C2-01 & C2-03, then failed at `line 340` because C2-HF1 changed `Follow Browser TTS → Confirm Capture` to teleport the user out of `Workspace Audio` into `Packages & Library` → `Edit Package`. |
| **A4.1-C2-HF1 Package Hotfix Suite** | `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --hf1` | **FAIL (Exit 1, line 85)** | **Verified Fixture Drift:** Passed HF1 RF01, then failed at `line 85` because A6-HF2 kept `[data-book-qa-pkg-exact-coverage]` mounted with `—/—` (`aria-busy="true"`) while async verification loads, and the fixture read text before `aria-busy` cleared. |
| **Independent Live UX Exploration Probe** | Custom CDP script (`ux_eval_probe.mjs`, 18 desktop & mobile screenshots, 0 console/page errors) | **COMPLETED** | Verified live reload persistence (requires Book QA opt-in reconnect, retains Active Package cleanly), TTS Only locks, zero mobile horizontal overflow, plus **9 major UX/visual defects** documented below. |

### Evidence Classification Boundary
- **Verified in Real Browser (Headless Edge + Real IndexedDB + Real MP3):** DOM layout, responsive reflow (`360/390/1440 px`), Dark/Light CSS contrast, package CRUD, adoption, coverage verification, lock states, reload persistence, zero console/page errors.
- **Simulated Only:** `window.speechSynthesis` voice inventory/utterance events, MediaSession OS callbacks, `/api/tts` HTTP synthesis responses.
- **Not Verified (Requires Physical Device / Human):** Real Android Chrome/Edge lock-screen MediaSession controls, real OS TTS pause/resume latency, physical thumb-scroll feel, live upstream Microsoft Edge TTS network reliability (tracked separately as Post-Stable).

---

## 3. Independent UX Assessment & Verified Findings

### What Works Well (Preserve!)
- **Clean Reading Canvas:** Full Clear (`02-desktop-reader-full-clear.png`), Full Structured, Focus 3D Carousel, and Segment Study Box have calm typography, good contrast, and zero horizontal overflow on 390 px mobile.
- **Sound Data Safety & Persistence:** Deleting a package never deletes recordings; active package selection survives full browser reload; atomic Card apply/discard and dirty-draft guards prevent accidental data loss.
- **Color Coding Concept:** Blue for Listening vs. Green for Recording is intuitive *whenever the two zones actually control the same active authority*.

### Verified Findings Catalog (Prioritized by User Impact)

#### UX-01 · P0 (Critical) — Split-Brain `Workspace Audio`: Two Competing Audio Systems Stacked Vertically
- **Sources:** [BookQaWorkspaceAudioSection.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaWorkspaceAudioSection.jsx#L723-L759), [BookQaPackageWorkspacePanel.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaPackageWorkspacePanel.jsx#L536-L550)
- **What happens:**
  1. When an Audio Package is active, `Workspace Audio` mounts `BookQaPackageWorkspacePanel` **and leaves all three Standard A4 sections (`1. Global Defaults`, `2. Workspace Narrator`, `3. Workspace Speakers`) fully visible, full contrast, and interactive directly below it** (`2,316 px` / `3.23×` desktop viewport; `3,050 px` / `4.39×` mobile viewport). There is zero visual lock, dim, or collapse telling the user those bottom sections are ignored for active package playback.
  2. Even worse, inside the **Active Package** panel's own green `Recording · Edge Targets` card (`BookQaPackageWorkspacePanel.jsx:683–693`), the `Edge Recording Target` dropdown writes to **Standard A4 settings** (`onSaveNarratorEdge` / `onSaveSpeakerEdge`), NOT the Active Package! Directly below it, 10 px gray text quietly says `Saved package target: Sonia (en-GB)`. Meanwhile, `Follow Browser TTS` in that *same green card* edits the Package draft in another tab!
- **User Impact:** A user trying to change a Speaker's voice encounters **8 different places** across 4 tabs, 4 of which silently have zero effect while a package is active. This is the single biggest driver of the owner's confusion.

````carousel
![Active Package Workspace Audio Top — 5 modes, 5 scope tabs, Listening + Recording](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/09-studio-ws-with-pkg-top.png)
<!-- slide -->
![Scrolling down the SAME tab reveals full-brightness Standard A4 Global Defaults, Narrator & Speakers stacked right underneath!](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/10-studio-ws-with-pkg-scrolled.png)
````

---

#### UX-02 · P0 (Critical Visual / Accessibility Defect) — `Book Player Settings` Unreadable in Dark Mode + Overwhelming Flat Wall
- **Source:** [BookPlaybackSettings.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/BookPlaybackSettings.jsx#L15-L171)
- **What happens:**
  1. **Dark Mode Contrast Failure:** In Dark Mode, all `<legend>` headings, `<label>` captions, `<select>` option text, and the `Reset playback profiles` button render as **near-black text on a dark navy background** (unreadable without squinting).
  2. **Cognitive Overload:** Exposes **9 flat raw HTML `<fieldset>` boxes, 22 `<select>` dropdowns, and 1,302 px of scrolling** at once — including 5 separate playback profile groups and 7 separate 101-option millisecond delay dropdowns (`0..5000 ms`).

![Book Player Settings in Dark Mode — legends, labels, and select text are near-black on dark navy](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/04-desktop-player-settings.png)

---

#### UX-03 · P0 (High) — Selecting Existing Recordings for Package Narrators & Speakers Is Broken by Omission
- **Sources:** [BookQaPackagesPanel.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaPackagesPanel.jsx#L892-L1085), [BookQaExactProfilePicker.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaExactProfilePicker.jsx#L27-L60)
- **Direct Answer to Owner's Question (*"Why is selecting existing recordings for individual Package Narrators and Speakers so difficult?"*):**
  1. **`BookQaExactProfilePicker` is NEVER wired into `Edit Package`!** Standard A4 scopes (`Workspace Audio` & `Cards`) each have a 1-click **"Choose Recorded Profile"** picker that scans verified stored recordings. Inside `Edit Package`, that picker does not exist at all — users must manually hunt through a 300-voice Edge dropdown and blindly match the exact baked `Render Rate` (`-50%..+50%`) and `Render Pitch` (`-20..+20 Hz`) sliders from memory!
  2. **`Create from Existing` (Adoption) only creates brand-new packages:** Users cannot use it to pick an existing recording for one Narrator or Speaker inside an *existing* package. Its UI also shows raw ungrouped slot keys (`narrator · EN · split`, `James · EN · split`) in a cramped 224 px box.
  3. **`Alternative Local Recordings` (`assignment.alternatives`) has ZERO UI in `Edit Package`!** Although `Local + Alternative Local` is a top-level playback mode, users have **no way in `Edit Package` to add, view, or reorder alternative recordings** for any role.
  4. **Massive Flat Form:** `Edit Package` dumps **23 `<select>` dropdowns and 8 sliders (`1,479 px`)** simultaneously — including separate EN/ID cards for `Narrator · Full Paragraph Card` even when users simply want Full Paragraph to follow Split Narrator, plus a redundant second `Exact Edge Voice` dropdown when `Heading Authority` is already set to `Unassigned`.

````carousel
![Create from Existing (Adoption) — creation-only, flat ungrouped slot list](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/06-studio-pkg-adopt.png)
<!-- slide -->
![Edit Package — 23 dropdowns, 8 sliders, ZERO Existing Recording Picker, ZERO Alternative Local editor](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/08-studio-pkg-edit.png)
````

---

#### UX-04 · P1 (High) — Day-1 `Auto (Matched TTS)` Fails Out of the Box (`Unavailable TTS: 69`)
- **Sources:** [bookQaAudioPackageDomain.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/domain/text/bookQaAudioPackageDomain.js#L248-L254), [BookQaPackagesPanel.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaPackagesPanel.jsx#L531-L542)
- **What happens:** Creating a package via **From Current Settings** or **Create from Existing** leaves `assignment.browser` unset (`undefined`), while defaulting the package to **`Auto (Matched Browser TTS, otherwise Skip)`**. Even on Microsoft Edge with `Microsoft Sonia Online` and `Microsoft Gadis Online` installed, Predicted Playability immediately reports **`Usable TTS: 0` / `Unavailable TTS: 69`**, shows an alarming amber `Missing w/o Usable TTS (39)` button, and **silently skips every unrecorded sentence** unless the user manually assigns `Confirmed Browser Voice` across 10+ dropdowns in `Edit Package`.

![Packages Overview immediately after Create from Existing — shows Usable TTS: 0 and Unavailable TTS: 69 even with Edge voices installed](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/07-studio-packages-overview.png)

---

#### UX-05 · P1 (High) — Barren `Cards` Stub Tab & Unexpected Tab Teleports
- **Sources:** [BookQaCardsAudioSection.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaCardsAudioSection.jsx#L1124-L1147), [BookQaPackageWorkspacePanel.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaPackageWorkspacePanel.jsx#L580-L582)
- **What happens:**
  - While a package is active, the entire `Cards` tab turns into a nearly empty redirect stub (*"Use the X recipe draft... Legacy Card audio controls are inactive"*), stripping all Card voice summaries from the left list.
  - Clicking either `Edit Package Card Exception` (from `Cards`) OR `Follow Browser TTS → Confirm Capture` (from `Workspace Audio`) **teleports the user across tabs** into `Packages & Library` in unsaved draft mode (locking them from leaving until Save/Discard). This unexpected tab jump even broke `check-a41-c2-browser.mjs` at line 340.

![Cards tab with Active Package — whole top-level tab becomes an empty redirect stub](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/11-studio-cards-with-pkg.png)

---

#### UX-06 · P1 (Medium-High) — Reader Toolbar Stack Bloat, Mixed Language Labels & Stale Status Badge
- **Sources:** `TextStructuredPlayer.jsx`, `SharedBilingualLayoutToolbar.jsx`
- **What happens (verified visually in `01`, `01b`, `02`, `14`):**
  1. **Mixed Indonesian/English & Shifting Toggle Name:** Book QA defaults to **`Tampilan Lama`** next to **`Shared UI (Beta)`**; clicking `Shared UI (Beta)` renames the very same toggle to **`Classic | Shared`**.
  2. **6 Stacked Control Rows (~260 px desktop):** Above the comfortable reading area sit 6 separate wrapped control rows, culminating in a raw rectangular white-bordered **`Book Player Settings`** button that visually clashes with ProLingo's rounded pills.
  3. **Stale Audio Status Chip:** Even after activating an Audio Package (`14-mobile-reader.png`), the Reader's workspace status pill still displays **`LOCAL FIRST`** (Standard A4 wording) instead of the Active Package name (`Journey Cast · Auto`).
  4. **Sidebar Below-the-Fold Clipping (`01b`):** On 1440×900 desktop, `Audio Control Center` sits at the bottom edge of the sidebar, pushing `Packages & Library`, `Book Data`, and `System` off-screen.

````carousel
![Desktop Shared UI Full Clear — clean reading body, but 6 stacked toolbar rows and raw Book Player Settings button above it](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/02-desktop-reader-full-clear.png)
<!-- slide -->
![Mobile 390px Reader — defaults to Tampilan Lama, shows stale LOCAL FIRST badge even while a Package is active](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/14-mobile-reader.png)
````

---

#### UX-07 · P2 (Medium) — Overloaded `Transfer` Tab & Package/Listening ZIP Mismatch
- **Source:** [BookQaTransferSection.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaTransferSection.jsx#L142-L201)
- **What happens (`13-studio-transfer.png`):**
  - Displays **4 transfer blocks and 3 different ZIP types** (`Portable Package ZIP`, `Portable Audio ZIP`, `Listening Audio ZIP`) decorated with internal developer badges (`prolingo-book-audio-packages.json · Schema v1`, `PL_PORTABLE · Manifest v3`, `PL_LISTENING · 1× WAV Contract`).
  - **Silent Functional Mismatch (carried from §19 / verified in A5-D):** `Listening Audio ZIP` warns *"Unit WAVs use current workspace recording profiles, even with an active package"* — meaning a learner who configured an Audio Package can export a Listening ZIP with completely different (hidden A4) voices!

![Transfer tab — 4 sections and 3 overlapping ZIP formats with internal schema jargon](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/13-studio-transfer.png)

---

#### UX-08 · P2 (Medium) — Terminology Drift, Quick Audio Grid & Generate Modal Friction
- **Naming Drift Across Surfaces:** The same modal is labeled **`Audio Control Center`** (Desktop Sidebar & Mobile Overflow) vs. **`Audio Studio`** (Mobile Quick Audio button); its first tab is **`Workspace Audio`** on desktop vs. **`Voices`** on mobile; packages alternate randomly between **`Package`**, **`Recipe`**, and **`Cast`**.
- **Mobile Quick Audio (`15-mobile-quick-audio.png`):** Putting 5 playback mode buttons in a 2-column grid leaves an orphan `TTS Only` button on row 3, and terse labels (`Auto`, `Alt Local`, `Skip`) hide the fact that they are *missing-recording fallback policies*.
- **Generate Audio Modal (`12-studio-generate-modal.png`):** Opens with all **6 representations checked by default** (including Full Cards & Headings) and a giant blank bottom area requiring an extra manual click on `Preview Generation` before `Confirm & Generate` enables — even when launched from a 1-click `Complete Missing` button.

````carousel
![Mobile Quick Audio Popover — calls Studio "Audio Studio", 5 modes in 2-column grid leaves orphan button](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/15-mobile-quick-audio.png)
<!-- slide -->
![Generate Audio Modal — all 6 representations checked by default and blank empty area until manual Preview click](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/12-studio-generate-modal.png)
````

---

#### UX-09 · P2 (Low-Medium) — Permanent 56–64 px Empty Dead Void in Studio Tabs
- **Source:** [BookQaSaveStatus.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaSaveStatus.jsx#L4-L23)
- **What happens (`16-mobile-studio-ws-pkg.png`, `17-mobile-studio-packages.png`):** Always renders an `h-8` (32 px) container inside a `space-y-4` stack even when `pending` is false and `notice` is empty, creating a noticeable ~56–64 px blank gap at the top of `Workspace Audio`, `Cards`, and `Packages`. Moving save feedback into a compact inline status pill inside the Studio header preserves zero layout shift while reclaiming vertical screen space.

![Mobile Studio Packages — noticeable ~60px blank dark void between sub-tabs and Audio Packages card](C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/screenshots/17-mobile-studio-packages.png)

---

### Persona Walkthrough Summary

| Persona | Core Friction Observed |
| --- | --- |
| **First-Time User** | Lands on mixed Indonesian/English `Tampilan Lama`, sees 6 stacked toolbar rows, opens `Audio Control Center` → `Packages` → creates a package → presses Play → gets silence (`Unavailable TTS: 69`). |
| **Everyday English Learner** | Reader body is genuinely pleasant once in Full Clear/Structured, but Dark-Mode `Book Player Settings` is unreadable (`UX-02`), and Reader badge wrongly says `LOCAL FIRST` instead of their active package. |
| **Power User (Multi-Voice / Multi-Package)** | Cannot pick existing recordings per Narrator/Speaker inside `Edit Package` (`UX-03`), cannot configure `Alternative Local` lists at all, and gets lost in 8 redundant voice-editing spots (`UX-01`). |
| **Mobile User (390 px)** | Zero horizontal overflow and smooth touch scrolling (great A6-HF2 work!), but `Voices` tab scrolls `3,050 px` (`4.39` viewports) due to stacked duplicate A4 bands + 60 px blank status void. |
| **Returning User (After Days Away)** | Active package persists across reload cleanly, **but** returning to `Transfer` confronts 3 overlapping ZIP formats and returning to `Workspace Audio` confronts two stacked editors with no clear indication of which one governs playback. |

---

## 4. Reconciliation of Historical RF Records & Owner Findings (`RF01–RF18`)

> [!NOTE]
> **Record Transparency:** A single consolidated owner-authored `RF01–RF18` markdown ledger is **not committed** inside this worktree at `a5a11da`. Rather than inventing descriptions for undocumented IDs, the table below reconciles **every RF series verified in repository records and A6 hotfix commits**, mapped directly to our independent live findings.

| RF Record / Commit in Repo | Verified Status at `a5a11da` | Independent UX Reconciliation |
| --- | --- | --- |
| **A2-HF1 `RF01–RF11`** (`A2_HF1_Book_QA_Manual_UAT_Refinement_Report.md`) | Automated PASS (carried forward) | Core separation, continuous playback, Notebook guides, and Start From Here work solidly in the Reader. |
| **A4-UAT-RF01** (Exact Profile Picker `DataCloneError`) | Fixed in core; automated PASS | Picker works reliably in Standard A4 — **root UX gap is that it was never wired into `Edit Package` (`UX-03`)**. |
| **A4.1 D4 `RF04–RF09`** (`Shared Contract §10`) | Core invariants PASS; UX friction remains | Technical isolation of active vs. managed package (`RF09`) and explicit drafts (`RF08`) was over-applied as **cross-tab teleports (`UX-05`)** and **stacked duplicate Workspace UI (`UX-01`)**. |
| **A4.1-C2-HF1 `RF01–RF04`** (`3d64768`) | Core PASS; `RF03`/`RF04` caused UX regressions | `RF03` (Follow TTS → jump to Packages draft) broke `check-a41-c2-browser.mjs` and disorients users; `RF04` turned `Cards` into a barren redirect stub (`UX-05`). |
| **A6-HF1 `RF01–RF02`** (`06a5974`) | **PASS** (verified live) | Exact Profile Picker entry points (Standard A4) and responsive EN/ID bilingual columns work cleanly on 360/390/1440 px. |
| **A6-HF2** (`830c4f3` — Mobile scroll, dark headings, Focus touch, Tap to Play, Studio focus/scroll, Package coverage) | **PASS** (verified live) | Mobile Reader touch scrolling and Focus handoff feel solid. However, `BookQaSaveStatus` introduced a 60 px blank gap (`UX-09`), and keeping `—/—` mounted drifted `check-a41-c2-hf1.mjs`. Also dark-mode contrast was fixed for *Reading Settings* headings, while **`BookPlaybackSettings.jsx` Dark Mode (`UX-02`) was missed!** |
| **A6-HF3 `RF11`** (`a5a11da` — Incomplete Edge TTS HTTP stream abort) | **PASS (6/6)** (verified live) | Stream integrity protection is solid and must be preserved untouched. |
| **Owner Feedback (Audio Package & Existing Recording Selection Confusion)** | **REPRODUCED & ROOT-CAUSED** | Directly explained by **`UX-01`** (split-brain stacked A4 + misleading green dropdown), **`UX-03`** (no Existing Recording Picker or Alternatives editor in `Edit Package`), **`UX-04`** (Day-1 `Unavailable TTS: 69`), and **`UX-05`** (barren `Cards` stub + tab teleports). |

---

## 5. Recommended UI/UX Direction: "One Active Audio Model"

Respecting the owner's guidance — **preserve ProLingo's comfortable Reader visual language, dark/light tokens, and general navigation**, and focus surgically on eliminating split-brain confusion, hidden/missing pickers, jargon, and visual inconsistencies so the UI can be frozen for everyday learning.

### Before vs. After Architecture

```mermaid
flowchart LR
  subgraph BEFORE["Current UI (Split-Brain · 4 Tabs + 6 Reader Rows)"]
    B1["Workspace Audio\n(Active Package + Full Standard A4\nstacked: 2,316px / 3,050px)"]
    B2["Cards Tab\n(Empty redirect stub when\nPackage is active)"]
    B3["Packages & Library\n(23-select flat Edit form,\nNO Existing Picker, NO Alternatives)"]
    B4["Transfer Tab\n(4 boxes, 3 ZIP schemas,\nListening ZIP ignores Package)"]
  end

  subgraph AFTER["Proposed UI (Single Authority · 3 Calm Tabs + 2 Reader Rows)"]
    A1["1. Cast & Playback\n(Shows ONLY Active Package OR\nStandard Mode — never both;\nInline Pick Existing + Card Exceptions)"]
    A2["2. Packages & Library\n(Role-tabbed Edit Cast, Pick Existing,\nAlternatives list, 1-click Auto-Match TTS)"]
    A3["3. Export & Backup\n(2 Intent Cards: ProLingo Portable Backup\nvs. Music Player Listening ZIP)"]
  end

  B1 --> A1
  B2 --> A1
  B3 --> A2
  B4 --> A3
```

### Concrete Before-and-After Changes

| Surface | Before (Verified Current State) | After (Recommended Evolution) |
| --- | --- | --- |
| **Audio Control Center Tabs** | 4 tabs (`Workspace Audio`, `Cards`, `Packages & Library`, `Transfer`); `Cards` turns into a stub when a Package is active. | **3 calm tabs:** `Cast & Playback`, `Packages & Library`, `Export & Backup`. Card & Sentence exceptions live in a clean collapsible drawer inside `Cast & Playback` (works uniformly for both Package & Standard modes). |
| **Active Package vs. Standard A4** | Both rendered stacked vertically on `Workspace Audio` (`2,316 px` desktop / `3,050 px` mobile); green `Edge Recording Target` secretly edits inactive A4. | **Strict Single Authority:** Header switcher toggles `Package: Journey Cast` vs. `Standard Mode (No Package)`. While a Package is active, Standard A4 bands are **hidden completely**, and every control in `Cast & Playback` governs the Active Package honestly. |
| **Selecting Existing Recordings for Package Roles** | Impossible inside `Edit Package`; `Create from Existing` only creates new packages; no `Alternatives` UI. | Wire existing **`BookQaExactProfilePicker`** directly into every role/channel (`Pick Existing (N)` button) in both `Cast & Playback` and `Edit Package`. Add an **Alternative Local Recordings** list (`Add Existing Alternative`, reorder, remove) per role. |
| **Edit Package Layout** | Flat `1,479 px` wall of **23 selects + 8 sliders**; Narrator Split & Full always separate; redundant Heading voice select when Unassigned. | **Compact Role Tabs** (`Narrator` \| `Speakers` \| `Title & Headings` \| `Exceptions`). Default Narrator Full Paragraph to `[x] Same as Split Sentences`. Hide Voice/Rate/Pitch when Unassigned. Collapse Render Rate/Pitch under Fine-Tuning. |
| **Day-1 `Auto (Matched TTS)`** | `assignment.browser` left blank → immediately shows `Unavailable TTS: 69` and skips audio silently. | Add **`Auto-Match Installed Voices`** helper (runs automatically as pre-checked suggestions during `Create from Current` / `Create from Existing`, and as a 1-click button in `Edit Package`) pairing exact known Edge→Browser voices (e.g., `en-GB-SoniaNeural` ↔ `Microsoft Sonia Online`) using existing confirmed pairing schema. |
| **Follow Browser TTS Capture** | Clicking `Confirm Capture` teleports user to `Packages & Library` in unsaved draft mode. | Stage capture **inline** (or show a clean 1-click `Save to Package` bar in place) — **never yank the user to another tab**. |
| **Book Player Settings** | Unreadable black-on-navy text in Dark Mode; 9 raw HTML `<fieldset>`s, 22 dropdowns (`1,302 px`). | Apply ProLingo's existing Tailwind dark/light surface & text tokens; show **5 everyday settings** up front (`Language Order`, `Repeat`, `Split vs Full`, `Play After Stop`, `Read Titles/Headings`); collapse `Per-Action Profiles` and `Timing Delays (7)` in `<details>` disclosures. |
| **Reader Top Toolbar** | 6 stacked rows (~260 px); mixed `Tampilan Lama` / `Shared UI (Beta)` → `Classic \| Shared`; stale `LOCAL FIRST` chip; raw white-bordered `Book Player Settings` button. | **2 calm rows (~92 px):** Row 1 (`Full\|Card\|Focus\|Segment` + `EN\|ID\|EN-ID\|ID-EN` + `Reading` + styled `Player` + `▶ Play All`); Row 2 (`Structured\|Clear` + `Tap/Continue/Follow` chips + **actual Active Package pill**). Unify `Classic \| Shared` label and default Book QA to `Shared`. |
| **Transfer / Export** | 4 blocks, 3 ZIP schemas (`Portable Package`, `Portable Audio`, `Listening ZIP`) with dev badges; Listening ZIP ignores Active Package. | **2 Intent Cards:** (1) **Back Up & Share for ProLingo** (unified Portable ZIP with `[x] Packages` / `[x] Recordings` / `[ ] Alternatives` + Import) and (2) **Export for Music Players / Car** (Listening ZIP with explicit `Active Package` vs `Standard Workspace` selector). |
| **Generate Audio Modal** | All 6 representations checked by default; empty void until clicking `Preview Generation`. | Default `Complete Missing` to `Split Sentences` (with collapsible `Full Cards & Headings`) and **auto-run preview immediately on open** so 1 click shows exact targets & clip counts. |
| **Global Naming & Layout Polish** | `Audio Control Center` vs `Audio Studio`; `Package` vs `Recipe`; 60 px empty `BookQaSaveStatus` gap. | Standardize on **`Audio Control Center`** and **`Audio Package`** everywhere; move save status into an inline header badge. |

> [!TIP]
> **Explore the Clickable Proposal:** Open [ProLingo_V6_UX_Redesign_Proposal_Prototype.html](file:///C:/Users/HikamSeif/.gemini/antigravity/brain/3fc853c2-8fc0-468d-a2d7-474aa604ec9a/ProLingo_V6_UX_Redesign_Proposal_Prototype.html) in any browser to test Desktop vs. Mobile (`390 px`), Dark vs. Light mode, the single-authority `Cast & Playback` tab, the wired `Pick Existing Recording` modal, the fixed `Book Player Settings`, and the 2-row Reader bar.

---

## 6. Implementation Priorities: Essential Stable Fixes vs. Optional Future Polish

### Priority Tier 1 — Must Fix Before Freezing UI / Stable Release (Essential)

| # | Work Item | Scope Type | Complexity |
| --- | --- | --- | --- |
| **P1-1** | Fix Dark-Mode unreadable text in `BookPlaybackSettings.jsx` + collapse `Per-Action Profiles` & `Timing Delays` (`UX-02`) | **UI-Only** | Small |
| **P1-2** | Eliminate Split-Brain `Workspace Audio`: hide Standard A4 bands when a Package is active; remove/replace the misleading A4 `Edge Recording Target` dropdown inside `BookQaPackageWorkspacePanel.jsx` (`UX-01`) | **UI-Only** | Medium |
| **P1-3** | Wire `BookQaExactProfilePicker` (`Pick Existing Recording`) + `Alternative Local Recordings` editor + `Same as Split` Full toggle + Role Tabs into `BookQaPackagesPanel.jsx` (`UX-03`) | **UI-Only** *(uses existing `verifyProfileCatalog` + `assignment.alternatives` schema!)* | Medium |
| **P1-4** | Add 1-click **`Auto-Match Installed Browser Voices`** helper on package creation/adoption/edit so `Auto` mode works on Day 1 instead of `Unavailable TTS: 69` (`UX-04`) | **UI + Small Helper** *(reuses existing `browser: { identity, method: 'confirmed', providerVoiceId }` schema — zero DB migration)* | Small |
| **P1-5** | Remove unexpected tab teleports (`Follow Browser TTS` inline draft bar; unify Card Exceptions cleanly so `Cards` isn't a dead stub) + fix drifted `A4.1-C2` & `C2-HF1` test assertions (`UX-05`, `QA-01/02`) | **UI-Only + Test Sync** | Medium |
| **P1-6** | Tighten Reader bar (6 → 2 rows), unify `Classic \| Shared` label (drop `Tampilan Lama`), show Active Package pill instead of stale `LOCAL FIRST`, style `Book Player Settings` button (`UX-06`) | **UI-Only** | Small–Medium |
| **P1-7** | Align `Listening Audio ZIP` voice source with Active Package (or make the selector explicit) & simplify `Transfer` into 2 intent cards (`UX-07`) | **UI + Small Core Wiring** *(pass `packageContext` to normal Listening ZIP planner)* | Medium |
| **P1-8** | Move `BookQaSaveStatus` into Studio header badge (reclaim 60 px void), standardize `Audio Control Center` / `Audio Package` wording, auto-preview `Generate Audio` modal (`UX-08`, `UX-09`) | **UI-Only** | Small |

### Priority Tier 2 — Optional Post-Stable Enhancements (Do Not Block Freeze)
- **Live Edge TTS Server Reliability & Download Resilience** *(already tracked as a separate Post-Stable task)*.
- **Separate EN / ID Active Package Selection** *(already deferred in Contract §03/§11.1 — keep one bilingual active package for Stable)*.
- **Runtime Leading/Trailing Audio Silence Trim** *(keep Original Audio default until physical listening tests justify trimming)*.
- **Guided First-Run Onboarding Tooltip** for brand-new users opening Book mode for the first time.

---

## 7. Remaining Physical Verification & Lightweight Daily-Usage Owner UAT

To support the owner's goal — **freeze the UI structure after Tier 1 fixes and validate through natural daily English learning + short video feedback instead of an exhaustive manual checklist** — here is the minimal, high-signal verification plan:

### Step A — Automated Pre-Freeze Gate (Agent-Run, Zero Owner Effort)
1. Re-run `A4.1-C2`, `A4.1-C2-HF1`, `A5-C`, `A5-D`, `A6`, `A6-HF1`, `A6-HF2`, `A6-HF3` — **all green (0 skipped, 0 drifted)**.
2. Automated Dark + Light contrast & screenshot check on `BookPlaybackSettings`, `Audio Control Center` (Package active vs Standard mode), `Edit Package` (`Pick Existing` + `Alternatives`), and `390 px` mobile.

### Step B — Natural Daily-Usage & Video-Based Owner Validation (5 Short Scenarios, ~15 Min Total)
Instead of checking 50+ spreadsheet rows, simply use ProLingo naturally for **2–3 real reading sessions** (Desktop Edge/Chrome + Android phone) and record quick screen videos if anything feels clunky:

1. **Session 1 — Build & Customize a Cast (Desktop, ~5 min):**
   - Open *A Journey to London*, open `Audio Control Center`, create an Audio Package from existing recordings, swap one Narrator/Speaker using **`Pick Existing`**, add 1 Alternative recording, and confirm `Auto-Match` lights up installed Edge voices.
   - *Confirm:* You never wonder which screen controls playback and never get teleported unexpectedly across tabs.
2. **Session 2 — Everyday Reading & Listening (Desktop Dark Mode, ~4 min):**
   - Switch between `Full Clear`, `Full Structured`, `Focus`, and `Segment`. Open `Book Player Settings` in Dark Mode and adjust sequence/repeat.
   - *Confirm:* Toolbar feels calm, Dark Mode is crisp, and playback follows your Active Package smoothly across recorded clips and Auto TTS fallback.
3. **Session 3 — Complete Missing & Export (Desktop, ~3 min):**
   - Click `Complete Missing` on a single Card or Speaker (live Edge TTS smoke), then export a Portable Backup ZIP and a Listening ZIP.
   - *Confirm:* Auto-preview is clear, generation saves cleanly, and Listening ZIP matches your Active Package voices.
4. **Session 4 — Commute / Couch Mobile Test (Physical Android Phone, ~5 min):**
   - Open on Android Chrome/Edge, play a bilingual Book section, lock the screen, test Play/Pause/Next from the notification/lock screen, unlock, and browse Focus/Full Clear with thumb gestures.
   - *Confirm:* Lock-screen controls feel natural, TTS replays cleanly on resume without duplicate speech, and Quick Audio + Audio Control Center feel effortless one-handed.
5. **Session 5 — Returning Next Day:**
   - Reopen the browser the next day without touching settings and hit Play.
   - *Confirm:* Your Active Package, voices, speeds, and reading style are right where you left them.

---

*Evaluation completed with zero modifications to production application source, databases, or git history (`HEAD a5a11daeed7cc1497c49ead1803fc1243625ba66`, clean working tree).*
