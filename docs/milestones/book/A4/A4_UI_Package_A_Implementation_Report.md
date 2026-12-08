# ProLingo V6 — A4-UI Package A Implementation Report
## UI1 Navigation Shell & Quick Audio + UI2 Audio Control Center Shell & Workspace Audio

| Field | Value |
|---|---|
| **Executor** | Gemini Neon |
| **Reviewer** | Zurey *(Independent review: **NOT CONFIRMED**)* |
| **Repository / Branch** | `nazurinian/prolingo-app` · `test/text-v2-uat` |
| **Worktree** | `prolingo-p12-integration-qa` |
| **Accepted Starting Checkpoint** | `c1c314439ae4511f9eeba31b58be70a4fd89d88b` |
| **Working Tree Status** | Uncommitted *(held for review; no commit, push, or deploy performed)* |
| **Authorized Scope** | **A4-UI Package A ONLY** (UI1 + UI2) |
| **Release / Canonical v2 Status** | **NO-GO** *(Book QA remains isolated v2; canonical Text remains v1; live Legacy remains gated)* |
| **Evidence Artifact** | [artifacts/a4-ui-package-a-evidence.json](artifacts/a4-ui-package-a-evidence.json) |
| **Handoff Document** | [A4_UI_Package_A_Integration_Handoff.md](A4_UI_Package_A_Integration_Handoff.md) |

---

## 1. Scope, Non-Goals, and Governance Status

### Implemented Scope (Package A Only)
- **UI1 — Navigation Shell & Quick Audio:**
  - Slim collapsible Book QA desktop sidebar (`264 px` expanded, smooth full-width collapse) replacing the Book QA dead-end sidebar sections (`AUDIO`, `DATA`, `SYSTEM` dead-ends and the obsolete A1a `DesktopDataWorkspace` mini card) **strictly when `bookQaMode === true`** (Table and normal-app Text/Legacy remain untouched).
  - Library Tree (`Root (Default)` + Custom Collections) with Workspace search filter, active Workspace highlight, authored Card/Sentence counts, and **active-Workspace-only** verified Split readiness derived from the single `useBookQaBodyCoverage` projection (never scanning inactive Workspaces).
  - Shared truthful **Global Quick Audio** (`BookQaQuickAudio`) mounted in three surfaces: Desktop Expanded Sidebar, Desktop Collapsed Sidebar AppBar Popover, and Mobile 1-Tap AppBar Bottom Sheet — exposing Global Audio Source (`Local First`, `Custom Local` with truthful no-pin fallback notice, `Browser TTS Only`), EN/ID Global Default Listening Speed (`CommitOnReleaseRange`, zero Sidebar/Reader remounts), scoped dirty-only Reset, and a truthful active Workspace/Speaker/Card override disclosure banner.
  - Single entry points (`Audio Control Center`, `Audio Library` opening the same Studio on `library`, `Book Data` opening `BookQaDataManager`, and collapsible `System` utility panel with Theme, on-demand Edge Server health check without mount-time network pings, isolated DB info + Refresh, System Logs, and discreet QA v2 sample actions).
  - Removal of the duplicate disabled `Table`/`Text` mode toggle in Book QA mobile AppBar (preserving the single `BookUatTabs` `Table | Legacy | Book` strip) and Reader-first mobile landing (`mobileTab === 'player'`).
- **UI2 — Audio Control Center Shell & Workspace Audio:**
  - Single native `<dialog>` Audio Control Center (`BookQaAudioStudio`) with `showModal()`, `closedby="any"` + pointerdown/pointerup backdrop light-dismiss, Escape cancellation, scroll-chaining containment (`overscroll-behavior: contain`), `OVERLAY_SOURCES.AUDIO_STUDIO` coordination, focus restoration, and 4 approved top-level tabs (`Workspace Audio` [compact `Voices` on `<380 px`], `Cards`, `Audio Library`, `Transfer`).
  - Complete **Workspace Audio** mental model wired directly to Core1 native APIs:
    1. **Global Defaults** (`Session-only in Book QA` badge, Main Title & Card Heading note, visually separated **Listening** vs **Recording** zones, `BrowserTtsVoiceOptgroups`, `EdgeVoiceOptgroups`, collapsible `Render Rate & Pitch` with `CommitOnReleaseRange`, `applyBookGlobalAudioChange` & `isBookGlobalAudioDirty`).
    2. **Workspace Narrator** (Paragraph & Mixed Workspaces: compact EN/ID summary rows + expandable inline editor persisting via `document.update` `bodyAudioProfile` `kind: 'paragraph'`, preserving explicit-equal-to-parent overrides, scoped dirty Reset via `isBookWorkspaceAudioDirty`, truthful error/`STALE_RESULT` banner with explicit Refresh and zero automatic replay).
    3. **Workspace Speakers** (Conversation & Mixed Workspaces: compact summary rows keyed by stable `speaker.id`, **Expanded Speaker Editor** for EN/ID Listening & Recording settings, collapsed **`Advanced · Speaker Synchronization`** disclosure via typed `speakerSync` command with accurate native-scope copy and active badge).
  - **Exact Recorded Profile Picker** (`BookQaExactProfilePicker`) calling `connection.audio.verifyProfileCatalog` on demand for the active Workspace/scope with `AbortController` cancellation and revision/`coverageRevision` fencing, separating Edge Recording Target / Preferred Exact Recording / Permitted Local Alternatives / Verified Stored Recordings, displaying exact `Split: X/Y Sentences ready` and `Full: X/Y Cards ready` counts (never implying whole-Workspace availability from 1 Sentence), hiding technical compatibility tuples behind `Technical details` (zero RF hashes in ordinary learner views), and passing `entry.profile` verbatim for both `localProfile` pins and `playbackPriority` lists.
  - Honest, functional Package A temporary bridges for `Cards`, `Audio Library`, and `Transfer` tabs (mounting real existing panels only while their Studio tab is active so zero duplicate DOM nodes collide with closed-Studio Reader panels).

### Explicit Non-Goals Respected
- Did **not** implement Package B (`UI3` Central Card Audio Settings Manager, `UI4` dedicated Audio Library & Transfer replacements).
- Did **not** perform Package C (`UI5` removal of legacy Reader panels `[data-book-body-audio]`, `[data-book-heading-audio]`, `[data-book-portable-audio]`, `[data-book-playback-settings]`).
- Did **not** touch A5 Reader/Focus/Global Player redesign, A6 physical acceptance, Core1/Core2/Core3 logic, IndexedDB schema/stores, `package.json` dependencies, or release version (`6.0.3-beta.9-uat.2`).
- Did **not** commit, push, deploy, or touch owner manual testing databases.

### Verification Governance Distinction
| Gate | Status |
|---|---|
| **Executor Automated & Visual Verification (Neon)** | **PASS** *(all required Node, browser, hardening, build, release, lint, and 8-screenshot checks recorded below)* |
| **Independent Source & Runtime Review (Zurey)** | **NOT CONFIRMED** *(awaiting review)* |
| **Owner Manual UAT** | **NOT CONFIRMED** *(awaiting owner testing)* |
| **Production & Canonical v2 Activation** | **NO-GO** |

---

## 2. Preflight Old-to-New Control Mapping

| Existing Visible Control (Book QA) | Approved Replacement (Package A) | Real State & Command Authority | Scope & Persistence | Required Regression | Old Control Removal Eligibility |
|---|---|---|---|---|---|
| Book QA Sidebar `AUDIO / DATA / SYSTEM` dead-end notices (`MainAppShellView.jsx` L197, 272, 283, 294) | `BookQaSidebar` (`264 px` slim rail): Library Tree + Search, Global Quick Audio, single entry points (`Audio Control Center`, `Audio Library`, `Book Data`, `System`) | `textLibraryCatalog`, `handleTextLibrarySelectDocument`, `useBookQaBodyCoverage`, `applyBookGlobalAudioChange`, `onOpenBookQaData`, `onBookQaRefresh` | Library & Workspace selections: Book QA session; Global Quick Audio: session-only in Book QA; Theme/Logs: UI session | `audit-book-qa-a1a-browser.mjs`, `check-a4-ui-package-a-browser.mjs`, `audit-text-uat-release.mjs` | **Replaced in UI1** (Book QA only; Table & normal Text unchanged) |
| Obsolete Book QA `DesktopDataWorkspace` (`OPEN DATA WORKSPACE`) & `MobileDataControls` (`data-book-qa-tools-limit`) | Single **`Book Data`** entry (`BookQaDataManager`) + `BookQaSidebar`/`BookQaMobileDrawer` Library Tree + discreet `QA Sample Workspaces` inside collapsed `System` | `BookQaHost` `setDataOpen(true)` → `BookQaDataManager`; `handleCreateBookQaSample` | Persisted transactional v2 commands in isolated `prolingo_text_library_d3b_qa_*` | `audit-book-qa-a1a-browser.mjs`, `book-qa-hf1-browser.mjs`, `check-a3-browser.mjs` | **Retired in Book QA in UI1** (normal Text v1 `DesktopDataWorkspace` untouched) |
| Duplicate disabled `Table`/`Text` mode switch in Book QA mobile Header (`Header.jsx` L201–217) | Single UAT mode bar (`BookUatTabs`: `Table \| Legacy \| Book`) + 1-tap Mobile Quick Audio chip (`data-book-qa-quick-audio-trigger="mobile"`) | `BookUatTabs.jsx` route navigation; `BookQaQuickAudioPopover` → `applyBookGlobalAudioChange` | Route query `?qa=...`; Quick Audio session-only | `check-a3g-browser.mjs`, `check-a4-ui-package-a-browser.mjs` | **Removed in Book QA in UI1** (normal app & Table unchanged) |
| Legacy Reader `[data-book-body-audio]` Global/Workspace profile controls | Audio Control Center → **`Workspace Audio`** (`BookQaWorkspaceAudioSection` + `BookQaExactProfilePicker`) | `applyBookGlobalAudioChange`, `document.update` (`bodyAudioProfile`, `speakerSync`), `connection.audio.verifyProfileCatalog` | Global: session-only; Workspace Narrator, Speakers, Speaker Sync: persisted in Book QA v2 | `check-a4-core1-browser.mjs`, `check-a4-ui-package-a-browser.mjs`, `check-hardening.mjs` | **Deferred to UI5** (Reader panel retained intact for Package A compatibility) |
| Legacy Reader `[data-book-heading-audio]` & `[data-book-portable-audio]` | Temporary real bridges inside Studio `Audio Library` and `Transfer` tabs (mounted only when tab is active) | Existing `BookQaHeadingAudioPanel` & `BookQaPortableAudioPanel` | Existing persisted v2 audio & Portable v3 / Listening 1× ZIP contracts | `check-portable-audio.mjs`, `check-a3-browser.mjs`, `check-a4-core3-browser.mjs` | **Deferred to UI4/UI5** |

---

## 3. Sequential Checkpoint Record & Changed Files

### Intermediate Checkpoint 1 — UI1 (Verified Before UI2 Integration)
- **Changed / Created Files at UI1 Checkpoint:**
  - Created: `src/components/text/book/bookQaAudioUiUtils.js`, `src/components/text/book/BookQaQuickAudio.jsx`, `src/components/text/book/BookQaQuickAudioPopover.jsx`, `src/components/text/book/BookQaSidebar.jsx`, `src/components/text/book/BookQaMobileDrawer.jsx`
  - Modified: `src/App.jsx`, `src/components/layout/Header.jsx`, `src/components/layout/MainAppAuxiliaryViews.jsx`, `src/components/layout/MainAppShellView.jsx`, `src/components/layout/MobileTools.jsx`, `src/components/layout/SidebarShell.jsx`, `src/components/text/management/BookQaHost.jsx`, `src/components/text/presentation/sharedOverlayCoordinator.js`, `src/index.css`
  - Test locator adaptations for replaced UI1 surfaces: `scripts/audit-book-qa-a1a-browser.mjs`, `scripts/fixtures/p15-integrated/book-qa-hf1-browser.mjs`
- **UI1 Intermediate Verification Outcomes:**
  - `npm.cmd run build` → exit 0 (`dist/` built cleanly; Book QA UI excluded)
  - `VITE_ENABLE_TEXT_UAT=true npm.cmd run build:uat` → exit 0 (`dist-uat/` built cleanly)
  - `node scripts/audit-text-uat-release.mjs` → exit 0 (PASS)
  - `npx.cmd eslint` on all new UI1 files → 0 errors, 0 warnings
  - 61/61 Book QA Node tests → exit 0 (PASS)
  - `node scripts/audit-book-qa-a1a-browser.mjs` → exit 0 (9/9 HF1 checks PASS, production isolation PASS, `browserRuntimeErrors: []`)

### Final Package A Changed-File Inventory (UI1 + UI2)
- **New Production-Isolated Book QA UI Modules (`src/components/text/book/`):**
  - `src/components/text/book/bookQaAudioUiUtils.js` — pure formatting, active-only coverage summary, truthful override inspection, explicit-vs-inherited state readers, error formatting.
  - `src/components/text/book/BookQaQuickAudio.jsx` — shared Global Quick Audio control surface.
  - `src/components/text/book/BookQaQuickAudioPopover.jsx` — desktop collapsed popover & mobile 1-tap bottom sheet with overlay coordination and focus restoration.
  - `src/components/text/book/BookQaSidebar.jsx` — slim `264 px` Book QA navigation rail (`BookQaSidebar` + reusable `BookQaNavigationContent`).
  - `src/components/text/book/BookQaMobileDrawer.jsx` — mobile Book QA navigation & system drawer.
  - `src/components/text/book/BookQaExactProfilePicker.jsx` — on-demand `verifyProfileCatalog` exact recorded profile selector with `AbortController` cancellation, revision fencing, Split/Full slot counts, and collapsible technical tuple.
  - `src/components/text/book/BookQaWorkspaceAudioSection.jsx` — Global Defaults (Listening vs Recording + collapsible Render Rate & Pitch), Workspace Narrator, Workspace Speakers (Expanded Speaker Editor), and `Advanced · Speaker Synchronization`.
  - `src/components/text/book/BookQaAudioStudio.jsx` — single native `<dialog>` Audio Control Center shell with 4 tabs and honest Package A temporary bridges.
- **Modified Application Shell & Host Files:**
  - `src/components/text/management/BookQaHost.jsx` — passes Book QA UI1/UI2 components as props into `App` (guarantees zero production `dist/` leakage).
  - `src/App.jsx` — session-only `handleApplyBookGlobalAudio` (ref-serialized to prevent sequential reset clobbering), Quick Audio & single Audio Studio overlay state, explicit on-demand Book QA Edge health check, Reader-first mobile default in Book QA.
  - `src/components/layout/Header.jsx` — desktop collapsed Quick Audio & Audio Studio triggers, mobile 1-tap Quick Audio chip, removal of duplicate disabled Table/Text toggle in Book QA, Book QA mobile overflow actions, compact mobile indicator fitting `360 px`.
  - `src/components/layout/SidebarShell.jsx` — `w-[264px]` slim desktop rail in `bookQaMode` (`w-72` preserved for Table & normal Text).
  - `src/components/layout/MainAppShellView.jsx` — mounts `bookQaSidebarSlot`, `bookQaQuickAudioSlot`, `bookQaAudioStudioSlot` strictly when `bookQaMode === true`.
  - `src/components/layout/MobileTools.jsx` & `src/components/layout/MainAppAuxiliaryViews.jsx` — mounts `bookQaMobileDrawerSlot` strictly when `bookQaMode === true`.
  - `src/components/text/presentation/sharedOverlayCoordinator.js` — adds `OVERLAY_SOURCES.QUICK_AUDIO` and `OVERLAY_SOURCES.AUDIO_STUDIO`.
  - `src/index.css` — adds native `dialog.prolingo-modal-dialog:modal` and `::backdrop` scroll-chaining rules (`overscroll-behavior: contain`).
- **Test & Verification Files:**
  - `scripts/fixtures/book-qa/check-a4-ui-package-a-browser.mjs` *(new)* — 12 end-to-end Package A UI1/UI2 browser checks + 8 responsive screenshot captures + `artifacts/a4-ui-package-a-evidence.json`.
  - `scripts/audit-book-qa-a1a-browser.mjs` — adapted sidebar locator (`[data-book-qa-sidebar], .w-72`), sample trigger locator (`[data-book-qa-sample-actions]`), Refresh check (`[data-book-qa-library-tree]`), and added `BOOK_QA_A4_UI_PACKAGE_A_AUDIT=1` hook + production tree-shaking assertion.
  - `scripts/fixtures/p15-integrated/book-qa-hf1-browser.mjs` — adapted Collection/Workspace CRUD & T1 Main Title locators from retired A1a `DesktopDataWorkspace` to A3 `Book Data` (`BookQaDataManager`), and adapted mobile check to Reader-first + `BookQaMobileDrawer` (all behavioral assertions preserved).
  - `scripts/fixtures/a1b-2a/check-portable-audio.mjs` — adapted line 218 mobile viewport transition to close mobile Controls only if open (since UI1 starts mobile Reader-first; mobile Portable ZIP import assertion preserved verbatim).
- **Evidence & Documentation Artifacts:**
  - `artifacts/a4-ui-package-a-evidence.json`
  - `artifacts/a4-ui-package-a-screenshots/01-desktop-expanded-sidebar.png` … `08-narrow-360-and-error-state.png`
  - `A4_UI_Package_A_Implementation_Report.md`, `A4_UI_Package_A_Integration_Handoff.md`, `ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md`

---

## 4. Verification Results Ledger

| Verification Command / Suite | Result | Counts / Key Measurements | Exit Code |
|---|---|---|---|
| `npx.cmd eslint src/components/text/book/* src/components/text/management/BookQaHost.jsx` | **PASS** | 0 errors, 0 warnings across all 8 new Package A files + `BookQaHost.jsx`; zero new diagnostics on modified layout files vs `c1c31443` | `0` |
| `npm.cmd run build` (normal production build) | **PASS** | `dist/assets/index-C35HLsGk.js` (2,102.62 kB); excludes all Book QA UI1/UI2 modules | `0` |
| `$env:VITE_ENABLE_TEXT_UAT='true'; npm.cmd run build:uat` | **PASS** | `dist-uat/assets/BookUatTabs-CC2aMQbm.js` (248.14 kB); isolated UAT build clean | `0` |
| `node scripts/audit-text-uat-release.mjs` | **PASS** | Release version `6.0.3-beta.9-uat.2`, DB schema v1, PWA/manifest isolation, canary exclusion, API guards | `0` |
| `node --test scripts/audit-book-qa-a4-core1.mjs ... audit-book-qa-hf1-session.mjs` (9 suites) | **PASS** | **61/61** Node tests passed (0 failed, 0 skipped) | `0` |
| `BOOK_QA_A4_CORE1_AUDIT=1 BOOK_QA_A4_CORE2_AUDIT=1 BOOK_QA_A4_CORE3_AUDIT=1 BOOK_QA_A3_AUDIT=1 BOOK_QA_A3G_AUDIT=1 node scripts/audit-book-qa-a1a-browser.mjs` | **PASS** | All A1a, HF1, A3, A3-G, Core1, Core2, Core3, and production isolation checks passed; `browserRuntimeErrors: []` | `0` |
| `BOOK_QA_HARDENING_AUDIT=1 node scripts/audit-book-qa-a1a-browser.mjs` (standalone) | **PASS** | All A1b-G generation, 64 MiB batch, recovery, Full Paragraph, Conversation fallback & isolation checks passed; `browserRuntimeErrors: []` | `0` |
| `BOOK_QA_HARDENING_AUDIT=1 BOOK_QA_PORTABLE_AUDIO_AUDIT=1 node scripts/audit-book-qa-a1a-browser.mjs` (combined) | **PASS** | All Portable v3, Listening 1× WAV, mobile ZIP import, offline playback hardening & production isolation checks passed; `browserRuntimeErrors: []` | `0` |
| `BOOK_QA_A4_UI_PACKAGE_A_AUDIT=1 node scripts/audit-book-qa-a1a-browser.mjs` | **PASS** | **12/12** UI1/UI2 checks passed; `sidebarMetrics.width: 264`, `readinessBadges: 1`, `duplicateModeSwitch: 0`, `hasRfHashLeak: false`, `STALE_RESULT` banner + Refresh verified, `overflowX: false` at 1440/390/360 px, `storageWrites: 0`, `authorityViolations: 0`, `databaseDeletes: 0`, `providerRequests: 0`, `browserRuntimeErrors: []` | `0` |
| `git diff --check` | **PASS** | Zero whitespace or conflict-marker issues | `0` |

### Bugs Discovered and Fixed During Executor Verification
1. **CSS `uppercase` on Custom Collection Headers (`BookQaSidebar.jsx`):** `uppercase` altered rendered collection title casing (`innerText` returned all-caps). Removed `uppercase` from custom Collection headers so learner-authored casing renders faithfully.
2. **Speaker Preview `speakerId` Metadata Shape (`bookQaAudioUiUtils.js`):** Initial `syntheticSegment` passed top-level `speakerId` instead of `buildTextStructuredSegmentSpeakerIdentityMetadata({}, speakerId)`, causing Speaker summary rows to display Global voices instead of Speaker-specific overrides (`Ryan`, `Libby`, `Ardi`). Fixed and verified in `06-expanded-speaker-editor.png`.
3. **Catalog Full Representation & Slot Status Mapping (`BookQaExactProfilePicker.jsx`):** Updated Full slot matching to `String(slot.representation || '').startsWith('full')` (`full-paragraph`, `full-conversation`) and read slot issues from `slot.preferred?.status` and `slot.stored[]` to match `bookQaAudioCoverageService.js` exactly.
4. **React 19 `react-hooks/set-state-in-effect` (`BookQaExactProfilePicker.jsx`):** Replaced synchronous `setState` inside `useEffect` with derived `requestKey` state so ESLint passes with 0 errors / 0 warnings.

---

## 5. Responsive Screenshot Evidence (All 8 Captured & Visually Inspected)

| # | Screenshot | Viewport / Theme | Verified Visual & Functional Proof |
|---|---|---|---|
| 1 | [01-desktop-expanded-sidebar.png](artifacts/a4-ui-package-a-screenshots/01-desktop-expanded-sidebar.png) | 1440×920 · Light | `264 px` slim sidebar, Library tree (`Root (Default)` + active `A Journey to London` with `0/74 Split ready` only on active Workspace), Global Quick Audio, single entry points, single `Table \| Legacy \| Book` UAT strip. |
| 2 | [02-desktop-collapsed-sidebar.png](artifacts/a4-ui-package-a-screenshots/02-desktop-collapsed-sidebar.png) | 1440×920 · Light | Collapsed sidebar exposes AppBar `Quick Audio 1.0×` and `Audio Studio` triggers; Quick Audio popover opens cleanly with Escape dismissal and focus restoration. |
| 3 | [03-mobile-reader-quick-audio.png](artifacts/a4-ui-package-a-screenshots/03-mobile-reader-quick-audio.png) | 390×844 · Light | Mobile Reader-first landing, 1-tap AppBar `1.0×` Quick Audio chip, Quick Audio bottom sheet sitting cleanly above Global Player Bar (`bottom: 764 px`), zero horizontal overflow. |
| 4 | [04-workspace-audio-light.png](artifacts/a4-ui-package-a-screenshots/04-workspace-audio-light.png) | 1440×920 · Light | Native `<dialog>` Audio Control Center (`Workspace Audio \| Cards \| Audio Library \| Transfer`), `Session-only in Book QA` badge, distinct indigo Listening vs emerald Recording panels, expanded `Render Rate & Pitch`. |
| 5 | [05-workspace-audio-dark.png](artifacts/a4-ui-package-a-screenshots/05-workspace-audio-dark.png) | 1440×920 · Dark | High-contrast dark surfaces across Global Defaults, Listening/Recording zones, and Workspace Narrator summary. |
| 6 | [06-expanded-speaker-editor.png](artifacts/a4-ui-package-a-screenshots/06-expanded-speaker-editor.png) | 1440×920 · Light | Expanded Speaker Editor for `James` (`Speaker 1`, `EN: Ryan (en-GB) · 0.9× \| ID: Ardi (id-ID) · 1.0×`, `0.9× Custom · Inherit`), Ticket Officer (`Libby`) & Emma (`Sonia`) summary rows, truthful `James EN (0.9×)` override banner live in sidebar behind dialog. |
| 7 | [07-exact-recorded-profile-picker.png](artifacts/a4-ui-package-a-screenshots/07-exact-recorded-profile-picker.png) | 1440×920 · Light | Live `verifyProfileCatalog` inventory showing 3 distinct verified profiles (`Sonia Default`, `Sonia +20% / +10 Hz`, `Ana Default`), each honestly displaying `Split: 1/37 Sentences ready` & `Full: 0/4 Cards ready`, collapsed `Technical details`, zero RF hashes. |
| 8 | [08-narrow-360-and-error-state.png](artifacts/a4-ui-package-a-screenshots/08-narrow-360-and-error-state.png) | 360×800 · Light | Full-screen narrow mobile Audio Studio with compact `Voices \| Cards \| Library \| Transfer` tabs on one row, zero horizontal overflow, real `STALE_RESULT` error banner with `Refresh Library` action, and persisted `Sonia (en-GB) · +20% / +10 Hz` pin intact. |

---

## 6. Known Limitations & Next Authorized Step

- **Temporary Package A Bridges:** Studio tabs `Cards`, `Audio Library`, and `Transfer` currently host honest functional bridges to the existing Reader Book QA panels (`BookQaBodyAudioPanel`, `BookQaHeadingAudioPanel`, `BookQaPortableAudioPanel`), which remain mounted in the Reader until **Package B (UI3/UI4)** and **Package C (UI5)** are authorized.
- **Not Confirmed / Deferred:** Live upstream Edge provider synthesis, physical Android/iOS browser voices and touch gestures, independent source review (Zurey), and owner manual UAT remain **NOT CONFIRMED**.
- **Recommended Gate Decision:** **READY FOR INDEPENDENT REVIEW (A4-UI Package A — UI1 + UI2 only)**; proceed to Package B only after Zurey review and owner authorization.
