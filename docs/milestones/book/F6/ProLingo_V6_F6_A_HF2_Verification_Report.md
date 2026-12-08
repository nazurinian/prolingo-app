# ProLingo V6 — F6-A-HF2 Targeted Micro-Fix Verification Report

**Date:** 2026-12-09  
**Branch:** `test/text-v2-uat`  
**Baseline:** `b1fcba5280aa686ebd30ebb4482b014fdca646e7`  
**Implementation Commit:** `50ce7e3791ba7437b1faeb6481f3e563c843ae5e`  
**Review Reference:** [ProLingo_V6_F6_A_HF1_Independent_Acceptance_Review.md](ProLingo_V6_F6_A_HF1_Independent_Acceptance_Review.md)

---

## Summary of Implemented Corrections

| Scope | Resolution | Changed Files |
| :--- | :--- | :--- |
| **1. Recorded Audio Terminology** | Standardized Book user-facing recording labels to **`Local Audio`** across both permanent playback-information surfaces, Global Player Details (`Source` / `Last source: Local Audio`), and MediaSession album metadata for all verified Book recordings (Split, Package, Heading, Full Card, Full Unit). Preserved internal `source` identifiers (`generated`, `local-rf`, `full-artifact`, `unit-composition`, `tts`), RF identity, playback logic, and Table/Legacy terminology. Tightened `check-a5-a.mjs` and `check-a6.mjs` to require `Local Audio`. | `src/domain/playback/globalPlayerPresentationDomain.js`, `scripts/fixtures/book-qa/check-a5-a.mjs`, `scripts/fixtures/book-qa/check-a6.mjs` |
| **2. Compact Playback Controls & Desktop Layout** | Replaced `SkipForward` (`▷|`) with `ListStart` for all Reader `Continue / From Here` actions so they never collide with Global Player `Next`. Added short semantic pill tags in Full Clear (**`Sentence`** vs **`Card`**), Reader Interaction (**`From selected`**), and non-embedded Card header (**`Card`**), plus readable `11 px` inline **`EN`** / **`ID`** pills and neutral-vs-indigo tone differentiation. Scaled desktop controls proportionally (`28 px` toolbar, `32 px` card/unit/study controls) while retaining `40–44 px` mobile touch targets and existing long-press hint behavior. Moved **Desktop Layout** (`Standard` / `Expanded`) into **Reading Settings**, restoring a single-row `40 px` Reader Interaction bar at `1440 px` while preserving saved preferences and Reading Width independence. | `src/components/text/presentation/BookPlaybackButton.jsx`, `src/components/text/presentation/SharedParagraphCardReader.jsx`, `src/components/text/presentation/SharedBilingualLayoutToolbar.jsx`, `src/components/text/TextStructuredPlayer.jsx`, `scripts/fixtures/book-qa/check-f6-a-hf1.mjs` |
| **3. Playback Status Synchronization** | Updated `BookPlaybackInfo` ownership check to resolve `nowPlaying?.workspace?.uid ?? (transport?.phase !== 'idle' ? transport.workspace?.uid : null)` so Reader and Global Player stay 100% synchronized (`Starting playback…`) during session replacement without flashing `Ready to play`, without leaking stale voices into replacement sessions, and without leaking across unrelated Workspaces. Kept inter-audio delay retention intact. Reduced redundant `Ready` / `Starting` repetition by using concise Book status badges (`Ready`, `Starting`, `Waiting`, `Paused`, `Playing`) and keeping `[data-player-context]` reserved (`min-h-4`) without echoing the phase label when no authored/ready target is present. | `src/components/text/presentation/BookPlaybackInfo.jsx`, `src/domain/playback/globalPlayerPresentationDomain.js`, `src/components/layout/BottomPlayerBar.jsx` |
| **4. Accurate Role Labels** | Updated `nowPlayingDomain.js` (`readStructuredIdentity`) and `globalPlayerPresentationDomain.js` (`resolveBookPlaybackRole`) so: Main Title & Card Headings always report **`Narrator`**; assigned Conversation Turn/Sentence reports the actual speaker (e.g., **`James`**); unassigned Conversation Turn/Sentence reports **`Unassigned speaker`**; and **`Multi-speaker`** is reported only when actual Full Conversation Card playback includes multiple speakers (a single-speaker Full Conversation Card reports that speaker; an all-unassigned Full Conversation Card reports **`Unassigned speaker`**). | `src/domain/playback/nowPlayingDomain.js`, `src/domain/playback/globalPlayerPresentationDomain.js` |

---

## Verification Results

All checks ran against the isolated `text-uat` dev server (`127.0.0.1:5173`) in disposable Book QA Libraries using isolated Microsoft Edge profiles at `1440×900` (Desktop) and `390×844` (Mobile):

| Check | Result | Key Evidence |
| :--- | :--- | :--- |
| **HF2 independent verification harness** | **PASS** | `Reader Interaction` single row (`barH: 40 px`), desktop controls `28–32 px`, mobile touch targets `40–44 px` with `overflowX: false`; Full Clear `Sentence` vs `Card` buttons (`32 px`) and distinct `ListStart` icon; Split Package & Details drawer show `Local Audio` (zero `Generated`); `MutationObserver` recorded **0 desync frames** across session replacement (`Starting playback…` synchronized on both surfaces, badge `Starting`, clean reserved context); all 7 role-label cases verified (`Main Title`, `Conversation Scene Heading`, assigned `James`, live `Unassigned speaker`, multi-speaker Full Card, single-speaker Full Card, unassigned Full Card). |
| `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-a-hf1` | **PASS** | Theme palettes, Sentence Lists, horizontal/vertical Focus odd & even geometry, JSON picker cancel, Desktop Layout in Reading Settings, Book Data Master–Detail/drafts/reorders/CRUD/`STALE_RESULT`, mobile touch long-press hint. |
| `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a5-a` | **PASS** | Tightened `Local Audio` assertion on Package Split recording, 1600 ms gap retention, Pause/Resume, Browser TTS switch, Stop/Continue/Restart, Follow Playback, Full Card, responsive mobile height stability & zero-start warnings. |
| `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a6` | **PASS** | Tightened `Local Audio` MediaSession metadata assertion, seekable recording timeline, pause/resume/cancel/replay, paused session replacement, anchor PCM integrity. |
| `node scripts/fixtures/book-qa/check-a5-b-browser.mjs --hf1` | **PASS** | Focus navigation, orientation remount, scoped keyboard/wheel/drag, Follow Playback & Return to Playing. |
| **ESLint (changed runtime files)** | **PASS (0 new issues)** | Zero diagnostics in `nowPlayingDomain.js`, `globalPlayerPresentationDomain.js`, `BookPlaybackInfo.jsx`, `BookPlaybackButton.jsx`, `BottomPlayerBar.jsx`, `SharedParagraphCardReader.jsx`; zero new diagnostics in `TextStructuredPlayer.jsx` or `SharedBilingualLayoutToolbar.jsx`. |
| `npm run build` | **PASS** | Clean production build (`dist/`, 9.34 s). |
| `VITE_ENABLE_TEXT_UAT=true npm run build:uat` | **PASS** | Clean isolated `text-uat` build (`dist-uat/`, 10.22 s). |

---

## Representative Evidence Screenshots

| Proof Area | Screenshot |
| :--- | :--- |
| Distinguishable Full Clear adjacent actions (`Sentence` vs `Card`, distinct `ListStart` icon vs Global Player `Next`) | [hf2-full-clear-distinguishable-buttons.png](visuals/hf2/hf2-full-clear-distinguishable-buttons.png) |
| Single-row Desktop Reader Interaction (`40 px`), proportional `28–32 px` controls, readable `EN`/`ID` pills, clean idle player (Light & Dark) | [hf2-desktop-reader-light.png](visuals/hf2/hf2-desktop-reader-light.png) · [hf2-desktop-reader-dark.png](visuals/hf2/hf2-desktop-reader-dark.png) |
| Desktop Layout moved inside Reading Settings (separate from Reading Width) | [hf2-reading-settings-desktop-layout.png](visuals/hf2/hf2-reading-settings-desktop-layout.png) |
| Consistent `Local Audio` on Reader, Global Player, and Global Player Details (`Last source: Local Audio`) | [hf2-local-audio-and-details.png](visuals/hf2/hf2-local-audio-and-details.png) |
| Synchronized session-replacement `Starting playback…` across Reader and Global Player (`Starting` badge, zero `Ready to play` flash) | [hf2-session-replacement-sync.png](visuals/hf2/hf2-session-replacement-sync.png) |
| Accurate role labels: assigned speaker (`James`) and unassigned turn (`Unassigned speaker`) | [hf2-role-assigned-speaker.png](visuals/hf2/hf2-role-assigned-speaker.png) · [hf2-role-unassigned-speaker.png](visuals/hf2/hf2-role-unassigned-speaker.png) |
| Mobile (`390×844`) touch targets (`40–44 px`), readable `EN`/`ID`/`From selected` pills, zero overflow | [hf2-mobile-reader-dark.png](visuals/hf2/hf2-mobile-reader-dark.png) |

---

## Remaining Owner Retest Requirements

The automated and headless-browser gates for F6-A-HF1 + F6-A-HF2 are green. Physical/OS verification remains open for owner acceptance prior to UI Freeze:

1. **Perceived Focus sharpness at the owner's physical Windows display scaling** (odd and even items, Horizontal and Vertical Focus).
2. **Physical mobile device touch interaction** (compact `EN`/`ID`/`From selected` tap comfort and long-press hint without accidental playback on release).
3. **Native Windows OS file-picker Cancel** inside `Book Data -> JSON Transfer` (confirming `Book Data` remains open on `JSON Transfer`).
4. **Owner visual sign-off on F6-A-HF2** (distinct `Sentence`/`Card` actions, `Local Audio` terminology, `Desktop Layout` inside `Reading Settings`, and synchronized `Starting playback…` transition).

---

## F6-A-HF2-P1 Final UI Polish Addendum

Applied two targeted presentation-only adjustments on top of `70bf9a4`:

1. **Book Data Editor Layout (`BookDataHierarchyPicker.jsx`, `DataManagementStructuredEditor.jsx`):** Replaced the 3-column Desktop grid with three stacked horizontal regions — Row 1 (`Cards` horizontal overflow strip + `New Card`), Row 2 (`Sections`/`Turns` horizontal overflow strip), and Row 3 (full-width `1068 px` Editor with Sentence selector and existing Create/Update controls). Adapted Card and Unit reorder icons to `←`/`→` on Desktop (`lg:`) while preserving `↑`/`↓` and full-width dropdowns (`308 px`, `overflowX: false`) on Mobile (`390×844`), along with all existing selection, draft retention, CRUD, reorder commands, and transaction guards.
2. **Global Player Idle Context (`globalPlayerPresentationDomain.js`):** Added concise fallback context **`Idle · No playback target selected`** when no target is selected and no session is active, keeping the permanent `Ready to play` line below it and maintaining `0 px` layout shift (`98 px` Desktop) when selecting a target or starting playback.

- **Verification:** Independent P1 layout/context/mobile check **PASS**, `--f6-a-hf1` **PASS**, `--a5-a` **PASS**, `VITE_ENABLE_TEXT_UAT=true npm run build:uat` **PASS**.
- **Screenshots:** [hf2-p1-book-data-stacked-desktop.png](visuals/hf2/hf2-p1-book-data-stacked-desktop.png) · [hf2-p1-global-player-idle.png](visuals/hf2/hf2-p1-global-player-idle.png)
