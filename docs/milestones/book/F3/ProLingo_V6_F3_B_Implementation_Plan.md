# ProLingo V6 — F3-B Implementation Plan (Accepted Decisions D1–D5)

**Status:** Planning Complete · **Awaiting F3-A Baseline Acceptance Before Any Source Edits**
**Observed Worktree Baseline:** `e2e2b26ce1c1215b21a4ff52e536e4d1572dc6a8` (read-only inspection only; zero edits made to shared worktree while Codex implements F3-A)
**Scope:** Full delivery of Owner-accepted decisions **D1–D5**, Automatic Generation Preview, RF06 preservation, and Watchpoint verification. No canonical v2 activation, push, or deployment.

---

## 1. Coordination Contract with Codex F3-A

Codex's F1-B audit (`e2e2b26`) defines three foundation fixes currently underway in **F3-A**:

| F3-A Defect | Core Area Codex Owns | How F3-B Integrates Cleanly |
| --- | --- | --- |
| **F1B-01** Passive browsing interrupts package playback | `src/App.jsx` playback authority key & stop effect | F3-B preserves the playing Book's captured authority check and only passes read-only display metadata (`activeAudioPackage`, `packagePlaybackState`) into Reader status pills (`D4`). |
| **F1B-02** Concurrent tabs overwrite saved package preferences | `src/services/persistence/bookQaPackagePlaybackPreferences.js` & `bookQaSessionService.js` | F3-B writes all playback mode/speed/TTS/policy edits strictly through the F3-A scoped-intent `connection.packages.updatePlayback` API (never bypassing or caching parallel preference copies). |
| **F1B-03** Deleting retained package in TTS Only leaves hidden lock | `reconcilePlayback` & lock state | F3-B reads lock state exclusively from the F3-A reconciled `packagePlaybackState`, ensuring the header switcher, Quick Audio, and `Cast & Playback` always agree when returning to Standard Mode. |

**Additional Core Scope Owned by F3-B (Authorized by D5):**
- **Package-aware Listening ZIP (`D5`):** Extend `exportBookNormalAudio` ([bookNormalAudioService.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/services/audio/bookNormalAudioService.js#L73-L227)) and `connection.audio.exportNormal` ([bookQaAudioSessionService.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/services/bookQaAudioSessionService.js#L950-L960)) to accept an optional validated `packageContext` using the existing `listBookPackagePortableRequirements` ([bookPortableAudioDomain.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/domain/text/bookPortableAudioDomain.js#L63-L83)) and 1× Unit WAV contract, keeping `packageContext: null` 100% backward compatible.
- **No database schema changes:** Canonical Text v1 and isolated Book QA v2 (`bookAudioPackagesV1`) remain schema-identical; A6-HF3 stream integrity (`server.js`) stays untouched.

---

## 2. RF06 Preservation & RF01–RF18 Alignment

- **RF06 Floating-Label Design Preserved:** Verified in `git show 830c4f3` at [TextStructuredPlayer.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/TextStructuredPlayer.jsx#L1190-L1200) (`<fieldset className="... SHARED_SURFACE_TOKENS.panelInset" data-book-heading-visibility><legend className="px-1 font-semibold">Title and Heading visibility</legend>`). This accepted floating-label `<fieldset><legend>` pattern will be **preserved intact** in Reading Settings and reused consistently inside `BookPlaybackSettings.jsx` to fix its Dark-Mode contrast defect (`UX-02`).
- **RF01–RF18 Reconciliation Note:** As documented in F1-A and confirmed in Codex's F1-B, a separate consolidated `RF01–RF18` markdown file is not present in the repository; all committed RF records (`A2-HF1 RF01–11`, `A4-UAT-RF01`, `D4 RF04–09`, `C2-HF1 RF01–04`, `A6-HF1 RF01–02`, `A6-HF2`, `A6-HF3 RF11`) plus the owner's Package/Picker/Control-coherence feedback are mapped into the six delivery units below.

---

## 3. Staged Atomic Commit Plan (Units B1–B6)

Once F3-A commits are completed and accepted on `test/text-v2-uat`, F3-B will execute sequentially in **6 recoverable, independently verified commits**:

### Unit B1 — D4: Reader Control Tightening & Fixed `BookPlaybackSettings`
**Goal:** Immediate everyday reading comfort & Dark-Mode contrast fix while keeping the reading body untouched.
- **Files:**
  - [BookPlaybackSettings.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/BookPlaybackSettings.jsx): Apply ProLingo Tailwind dark/light tokens (`text-slate-800 dark:text-slate-100`, `SHARED_SURFACE_TOKENS.panelInset`, `[color-scheme:light] dark:[color-scheme:dark]`) reusing the accepted RF06 floating-label `<fieldset><legend>` pattern. Show 5 everyday settings up front (`Default Language Order`, `Repeat`, `Audio Style (Split/Full)`, `Play After Stop`, `Read Main Title & Headings`); collapse `Per-Action Profiles` (`Manual Sentence`, `Manual Card`, `Manual Section/Turn`, `From Here`) and `Timing Delays (7)` into clean `<details>` disclosures with dirty indicators when customized.
  - [TextStructuredPlayer.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/TextStructuredPlayer.jsx) & [SharedBilingualLayoutToolbar.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/presentation/SharedBilingualLayoutToolbar.jsx):
    - Keep `headingVisibilityControls` (`RF06`) completely intact.
    - Style `bookReaderControls` (`Tap to Play`, `Continue`, `Follow`, `Return to Playing`, `From selected Sentence`, `Player Settings`) using `SHARED_CONTROL_TOKENS` pills/buttons (eliminating the raw unstyled rectangular borders).
    - Consolidate the Shared Reader top toolbar from 6 stacked rows into **2 calm rows** (Row 1: Mode + Language + Reading + Player + Play All; Row 2: Full Structured/Clear + interaction chips + active audio authority badge).
    - Pass active package summary into `TextStructuredPlayer` so the Workspace status badge truthfully displays **`Package: <Name> · <Mode>`** (or `TTS Only (Package locked)`) instead of stale `LOCAL FIRST`.
  - [TextMainReaderControl.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/TextMainReaderControl.jsx): Unify display labels to `Classic | Shared` across both states (removing mixed Indonesian/English `Tampilan Lama` ↔ `Classic` label flipping while preserving `data-text-main-reader-option` selectors).
- **Focused Verification:** `A5-C`, `A5-D`, `A6-HF2` + automated Light/Dark contrast check on `BookPlaybackSettings` and 1440 px / 390 px toolbar geometry check.

---

### Unit B2 — D3: Intelligent Package Profile Management (`Pick Existing`, `Alternatives`, `Auto-Match`)
**Goal:** Make selecting existing recordings, managing alternative local fallbacks, and pairing installed Browser voices effortless inside Audio Packages.
- **Files:**
  - [bookQaAudioUiUtils.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/bookQaAudioUiUtils.js): Add symmetric `matchEdgeVoiceToBrowser(edgeVoiceId, channel, deviceInventory)` — strictly verifies `deviceInventory.loaded`, exact base language (`en`/`id`), and unique person/locale match (`en-GB-SoniaNeural` ↔ `Microsoft Sonia Online (Natural) - English (United Kingdom)`). Returns `{ matched: false, identity: null, reason }` on zero or ambiguous matches — **never guesses or falls back to OS default**.
  - [BookQaExactProfilePicker.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaExactProfilePicker.jsx):
    - Support `mode="package-primary"` and `mode="package-alternative"` (preserving Standard A4 `pin`/`priority` untouched).
    - Support `representationFilter` (`'split' | 'full' | 'heading' | null`), `headingReady` counting, and optional `packageContext` forwarding into `verifyProfileCatalog` (already supported by [bookQaAudioCoverageService.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/services/audio/bookQaAudioCoverageService.js#L148-L149)!).
    - Clearly distinguish *"Verified for this role"* vs. *"Verified elsewhere in Workspace (profile reuse)"* with verified clip counts.
  - [BookQaPackagesPanel.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaPackagesPanel.jsx):
    - Replace the flat 1,479 px / 23-dropdown `Edit Package` wall with compact **Role Tabs** (`Narrator` | `Speakers` | `Title & Headings` | `Card Exceptions`).
    - Wire **`Pick Existing`** (`BookQaExactProfilePicker`) into every role/channel (Narrator Split/Full, every Speaker, Headings, and Card/Sentence Exceptions!).
    - Add an **`Alternative Local Recordings`** list (`Add Existing Alternative`, Move Up/Down, Remove, enforcing core cap ≤ 8 and exact uniqueness against the primary profile) per role assignment!
    - Add **`Full Paragraph uses same voice as Split Narrator`** toggle (defaults ON when equal/unassigned; expandable override).
    - Hide redundant `Exact Edge Voice` dropdown when `Heading Authority` is `Unassigned`; collapse Render Rate/Pitch under `Fine-Tuning`.
    - Add explicit **`Auto-Match Installed Voices`** checkboxes in `From Current Settings` & `Create from Existing` (default checked for verified unique matches, previewing exact matched voices before confirm!) plus a 1-click **`Auto-Match Installed Voices`** action inside `Edit Package` draft (stages confirmed `{ identity, method: 'confirmed', providerVoiceId }` pairings; requires explicit Save).
    - Improve `Create from Existing` (Adoption) grouping by role (`Headings`, `Narrator`, `Speakers`) instead of flat raw slot keys.
- **Focused Verification:** Package CRUD, `Pick Existing` on Narrator/Speaker/Heading, `Alternatives` add/reorder/remove & playback verification, `Auto-Match` (unique match vs. ambiguous/absent device voice), `A6-HF1` Standard A4 regression.

---

### Unit B3 — D1 & D2: Single Audio Authority + Three Calm Studio Tabs + Inline Card Exceptions
**Goal:** Eliminate split-brain duplication, dead tabs, tab teleports, naming drift, and 60 px blank voids.
- **Files:**
  - [BookQaAudioStudio.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaAudioStudio.jsx):
    - Replace 4 tabs with **3 calm tabs**: **`Cast & Playback`**, **`Packages & Library`**, **`Export & Backup`**.
    - Keep backward-compatible request routing: `onOpenAudioStudio('cards', cardTarget)` routes smoothly into **`Cast & Playback`** with the inline **Card & Sentence Exceptions** drawer expanded and scrolled/focused to `cardTarget`!
    - Integrate compact inline save status feedback directly into the Studio header (eliminating the ~60 px permanent dead void from `BookQaSaveStatus.jsx` on every tab!).
    - Keep explicit dirty-draft guards on tab switch, Active Package switch, and modal close (using F3-A's reconciled lock state cleanly).
  - [BookQaWorkspaceAudioSection.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaWorkspaceAudioSection.jsx) & [BookQaPackageWorkspacePanel.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaPackageWorkspacePanel.jsx):
    - **Strict Single Authority (`D1`):** When an Audio Package is active, **do NOT render Standard A4 Bands 1–3 below it**. When in `Standard Mode (No Package)`, show Standard A4 Bands 1–3 + inline `Card Overrides` + a clean `+ Save as Audio Package` shortcut.
    - **Remove the misleading A4 `Edge Recording Target` dropdown** from `BookQaPackageWorkspacePanel.jsx`. Replace the Green zone with a truthful **Package Cast & Recordings** overview where each role (`Title & Headings`, `Narrator`, `Speakers`) displays its exact saved voice + verified coverage chip + 1-click **`Pick Existing`** (staging directly into an inline Package Save/Discard bar!) + **`Complete Missing`**.
    - **No Tab Teleports:** Clicking `Follow Browser TTS → Confirm Capture` stages the pairing into an inline Package Draft bar right in `Cast & Playback` (Save / Discard in place) instead of yanking the user to `Packages & Library`!
    - **Inline Card & Sentence Exceptions (`D2`):** Embed a clean collapsible `Card & Sentence Exceptions` section inside `Cast & Playback`:
      - In **Package Mode**: browses Cards/Sentences, shows active Package exceptions, supports `Pick Existing` or Edge voice + explicit Save/Discard into the Package recipe (never mutating Standard A4!).
      - In **Standard Mode**: embeds `BookQaCardsAudioSection` cleanly (preserving atomic Apply/Discard, dirty guards, and `BookQaExactProfilePicker`).
    - Replace the 5-pill flat mode row with a clearer two-part Listening selector (`Play Recordings` + `When missing:` dropdown `Auto Matched TTS / Custom Browser TTS / Alternative Recording / Skip` + collapsible Advanced Chain, OR `Browser TTS Only`).
  - [BookQaQuickAudio.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaQuickAudio.jsx), [BookQaQuickAudioPopover.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaQuickAudioPopover.jsx), [BookQaSidebar.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaSidebar.jsx):
    - Standardize labels to **`Audio Control Center`** and **`Audio Package`** everywhere (fixing `Audio Studio` / `Recipe` / `Voices` drift).
    - Replace the awkward 5-button 2-column grid in Quick Audio with the clean two-part `Play Recordings | TTS Only` + compact `Missing fallback` selector.
- **Focused Verification:** Single-authority switching (Package ↔ Standard Mode ↔ TTS Only), inline Follow TTS capture without tab teleport, inline Card/Sentence exceptions Save/Discard & stale revision fences, 1440 px & 390 px zero overflow & reduced scroll height.

---

### Unit B4 — D3: Automatic Generation Preview (`BookQaGenerateModal.jsx`)
**Goal:** Eliminate the blank modal void and redundant manual preview click while strictly preserving immutable preview handles, freshness fences, and explicit synthesis confirmation.
- **Files:**
  - [BookQaGenerateModal.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaGenerateModal.jsx):
    - Trigger a debounced (`150 ms`) automatic preview upon opening and whenever `paneKey` changes (cancelled cleanly via `AbortController` on rapid changes or unmount; skipped during `executeBusy`, `repairBusyRowId`, or completed `genResult`).
    - Settle background coverage reads via `onBeforeAudioOp?.()` before requesting preview to avoid `AUDIO_BUSY` races.
    - When an external revision or coverage change invalidates the current preview while idle, immediately drop `previewHandleRef.current = null`, disable `Confirm & Generate`, surface a clear stale indicator, and allow fresh preview (never auto-executing!).
    - Default `Complete Missing` on Workspace scope to `Split Sentences` checked (with clear expandable `Full Cards & Headings` chips) so everyday learners immediately see exact missing sentence counts without accidentally queuing 80+ heading/full clips, while preserving all 6 representations on demand.
    - Show a concise cast voice summary on `Job 1 (Saved Package Targets)` so users know which voices will be synthesized before confirming.
- **Focused Verification:** Auto-preview on open, rapid parameter toggle abort/freshness, external revision stale invalidation, explicit confirmation guard (`Confirm & Generate` disabled until fresh handle matches `paneKey + revision + coverageRevision`), batch variant preview + cancel + retry.

---

### Unit B5 — D5: Package-Aware Listening ZIP & Intent-Based `Export & Backup`
**Goal:** Deliver truthful Package-aware Listening ZIP (including 1× Unit WAV alignment with the package inspector) and replace 4 jargon-heavy transfer panels with 2 clear user-intent cards.
- **Core Files:**
  - [bookNormalAudioService.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/services/audio/bookNormalAudioService.js):
    - Accept optional `packageContext = null` in `exportBookNormalAudio`.
    - When `packageContext == null`: run **100% unchanged** legacy/Standard behavior.
    - When `packageContext != null`:
      - Require single Workspace scope (`workspaceId != null`) and validate via `getBookPackageContext(doc, { packageContext })` (fail closed with `STALE_AUDIO_PACKAGE` if missing or revision mismatch).
      - Resolve targets via `listBookPackagePortableRequirements(targets, recipe, preferences, includeAlternate)` and match against `rowsByKey` (accepting verified bound rows regardless of Standard A4 `'current'` vs `'other-profile'` classification).
      - Export exact primary rows (and recipe-ordered package `alternatives` if `includeAlternate` is true, deduplicated cleanly); report missing/unassigned/blocked slots honestly in `omissions`.
      - For `representations.includes('unit')`: build `currentSplit` strictly from the package's exact Split requirements and pass `resolveRate: () => 1` into `findBookUnitCompositionInputs` — matching `verifyBookUnitListeningZipEligibility` in `bookQaUnitPlaybackService.js` 1-to-1!
      - Include `authority` metadata in the returned `report` (`{ mode: 'package', packageId, revision, packageName }` vs `{ mode: 'workspace-default' }`).
  - [bookQaAudioSessionService.js](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/services/bookQaAudioSessionService.js):
    - In `exportNormal`: clone & validate plain `packageContext` if supplied (stripping any native objects, rejecting stale revisions against the durable snapshot under the audio lock before running `exportBookNormalAudio`).
- **UI Files:**
  - [BookQaTransferSection.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaTransferSection.jsx) & [BookQaAudioLibrarySection.jsx](file:///c:/Users/HikamSeif/Documents/@%20Lain-Lain/2000%20Most%20Frequently%20Used%20Words/prolingo-p12-integration-qa/src/components/text/book/BookQaAudioLibrarySection.jsx):
    - Reorganize `Export & Backup` into **2 User-Intent Cards**:
      1. **Back Up & Share for ProLingo (Portable ZIP)** — unified export checkboxes (`[x] Include Audio Packages`, `[x] Include Verified Recordings`, `[ ] Include Alternative Recordings`) dispatching `exportPackagePortable` or `exportPortable` seamlessly, plus one unified Import ZIP zone (previewing Portable Package ZIP when companion present, or Audio-Only Portable ZIP otherwise — preserving full lineage/partial-approval/recovery guarantees!).
      2. **Export for Phone, Car & Music Players (Listening ZIP)** — explicit `Voice Source` selector defaulting to **`Active Package: <Name>`** when a package is active, with explicit options for **`Standard Workspace Defaults`** and **`Single Exact Profile`**, reporting exact authority & exported/omitted counts.
    - Update the `Recordings` Unit eligibility inspector disclosure so it accurately reflects the now-aligned Package-aware Listening ZIP authority.
- **Focused Verification:** New Node unit test + browser E2E round-trip verifying Package-aware Listening ZIP (Split, Full Card, Heading, 1× Unit WAV with baked `-20%` render + `1.2×` live speed, stale package failure, `includeAlternate` ordering, AND Standard A4 fallback compatibility) + Portable Package ZIP & Audio-Only Portable ZIP round trips.

---

### Unit B6 — Suite Alignment, Full Verification Gate & Owner Handoff
**Goal:** Leave zero drifted fixtures, full automated green gate, and a clean handoff ready for Owner daily-usage video validation and UI freeze.
- Update drifted checks in `check-a41-c2-browser.mjs`, `check-a41-c2-hf1.mjs`, and `check-a5-d.mjs` to cover both the updated 3-tab single-authority flows AND Package-aware Listening ZIP (while keeping legacy/Standard A4 compatibility assertions intact).
- Run complete verification matrix:
  - Node: `A4 Core1`, `A4 Core2`, `A4.1 A/B/C1`, `A6-HF3` (`--experimental-test-module-mocks`), new `D5 Package Listening ZIP` & `D3 Auto-Match` tests.
  - Browser (`text-uat` headless Edge): F3-A regressions, `A4.1-C2`, `A4.1-C2-HF1`, `A5-C`, `A5-D`, `A6`, `A6-HF1`, `A6-HF2`, plus Dark/Light & Desktop/390 px Mobile visual verification.
  - Build: `npm run build` + `VITE_ENABLE_TEXT_UAT=true npm run build:uat` + `git diff --check`.
- Deliver consolidated F3-B Handoff Report with all commit SHAs, verification evidence, and Owner Experience Acceptance guide.

---

## 4. Watchpoint Verification Matrix

| Watchpoint | Concrete Guard & Automated Proof Planned |
| --- | --- |
| **1. Package-aware Listening ZIP correctness & compatibility** | Fail closed on stale `packageContext` (`STALE_AUDIO_PACKAGE`); preserve exact 1× Unit WAV input rule independent of live listening multiplier; verify baked render suffix (`_R-20Pct`) in ZIP filenames; prove `packageContext: null` matches legacy Standard A4 byte-for-byte. |
| **2. Automatic Preview freshness & explicit confirmation** | Abort superseded preview calls via `AbortController`; never call `executeGenerationBatch`/`executeGenerateMissing` automatically; assert `Confirm & Generate` stays disabled on stale revision/coverage (`AUDIO_PLAN_STALE`) until a fresh immutable handle matching `paneKey + revision + coverageRevision` is returned. |
| **3. Browser voice identity matching** | `matchEdgeVoiceToBrowser` enforces `loaded === true`, exact base language, and unique match only; zero silent OS default fallback; ambiguous/missing devices return `matched: false`; saved pairing always uses core `{ identity, method: 'confirmed', providerVoiceId }` after explicit user confirmation. |
| **4. Single-authority control behavior** | Assert zero Standard A4 Band 1–3 DOM nodes rendered while a Package is active; switching Header dropdown to `Standard Mode` restores Standard A4 cleanly; verify F3-A reconciled locks agree across Header, Quick Audio, and `Cast & Playback` (including after deleting a retained package in TTS Only). |
| **5. Scoped exception ownership & Save/Discard** | Inline Card/Sentence exceptions under Package Mode edit ONLY the package recipe draft (`document.update` `audioPackage`) with `expectedRecipeRevision` and dirty-draft guards; under Standard Mode edit ONLY Card/Sentence overrides with atomic `block.update` Apply/Discard. No cross-mutation. |
| **6. Exact profile coverage & alternative ordering** | `Pick Existing` displays exact verified counts per representation (`split`, `full`, `heading`); `Alternatives` enforces unique profiles distinct from primary, cap ≤ 8, deterministic order preservation on save/reload, and ordered fallback playback + optional export in `Local + Alternative Local`. |

---

## 5. Readiness Gate

- **Current Action:** Stopped cleanly after read-only audit and planning. **Zero application source files modified.**
- **Ready to Execute:** As soon as you confirm that Codex's **F3-A** commits are completed and accepted on `test/text-v2-uat`, I will sync cleanly (fast-forward check), inspect the final F3-A interfaces, and execute **Units B1 → B6** sequentially with atomic commits and focused verification per unit.
