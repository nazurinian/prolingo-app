# ProLingo V6 — A4-UI Package B Implementation Report
## Preflight PA-RF01..RF03 + UI3 Central Card Audio Manager + UI4 Audio Library & Transfer

- **Executor:** Gemini Neon High
- **Reviewer:** Zurey
- **Repository:** `nazurinian/prolingo-app`
- **Branch:** `test/text-v2-uat`
- **Worktree:** `prolingo-p12-integration-qa`
- **Starting Checkpoint:** `93cd15ed3175728f45ca6cf379346a74f0812aae` (clean worktree verified prior to edits; Package A baseline was `c1c314439ae4511f9eeba31b58be70a4fd89d88b`)
- **Working Tree State:** Uncommitted for independent source review and owner UAT (no commit, push, deploy, dependency install, DB schema/store bump, or release-version change).
- **Status:** Package B engineering **COMPLETE** in isolated Book QA (`dist-uat/`). Independent review, owner manual UAT, live Edge synthesis, and physical-device acceptance remain **NOT CONFIRMED**. **Package C (`UI5`), A5, A6, canonical v2, and production activation remain NOT STARTED / NO-GO.**

---

## 1. Scope & Non-Goals

### Authorized Scope Implemented
1. **Mandatory Package A Preflight Reconciliation (`PA-RF01`, `PA-RF02`, `PA-RF03`)**
2. **UI3 — Central Card Audio Settings Manager** (`BookQaCardsAudioSection.jsx`) wired into `BookQaAudioStudio.jsx` (`Cards` tab)
3. **UI4 — Audio Library & Transfer** (`BookQaAudioLibrarySection.jsx`, `BookQaTransferSection.jsx`) wired into `BookQaAudioStudio.jsx` (`Audio Library` and `Transfer` tabs)

### Explicitly Preserved Boundaries (Non-Goals)
- **Package C (`UI5`) NOT started:** Existing Reader panels (`[data-book-body-audio]`, `[data-book-heading-audio]`, `[data-book-portable-audio]`, `[data-book-playback-settings]`) remain mounted and untouched in the Reader so A1b-G, A3, and A3-G regression paths continue working seamlessly until Package C.
- **Zero production leakage:** All Package B UI stays behind the existing `BookQaHost.jsx` injection boundary. Production `dist/` excludes `BookQaHost`, `data-book-qa-cards-manager`, `data-book-qa-audio-library`, `data-book-qa-transfer-section`, `data-book-qa-audio-studio`, and `data-book-qa-sidebar`.
- **No core engine/storage redesign:** Zero changes to DB schema/version/stores, RF/FULL fingerprint math, or canonical v1 paths.

---

## 2. Mandatory Preflight Disposition (`PA-RF01` – `PA-RF03`)

| Finding | Root Cause | Resolution | Verification |
| --- | --- | --- | --- |
| **PA-RF01** — Truthful recorded playback policy | `BookQaExactProfilePicker.jsx` previously derived preferred recording from `currentPin \|\| currentPriority[0]` and treated saved priority entries as fallbacks even under `custom-local` or `tts-only`. | Added `summarizeBookCatalogPolicy(catalog, channel, audioSourceMode)` in `bookQaAudioUiUtils.js` reading directly from Core1 `catalog.slots[].preferred`, `permittedAlternates`, `generation`, and `effectivePin`. `BookQaExactProfilePicker.jsx` now separates **Saved Exact Pin (This Scope)**, **Saved Ordered Priority (This Scope)**, **Edge Recording Target**, **Preferred Actual Playback**, **Permitted Local Alternatives**, and **Verified Stored Recording Inventory**—truthfully distinguishing `local-first` (Priority #1 leads even if a different Custom Local pin is saved), `custom-local` (applicable pin only; explicitly states saved priority is not used as fallback), `tts-only` (disabled while preserving saved settings), and mixed aggregate scopes. | Node unit test (`audit-book-qa-a4-ui-pkg-b-preflight.mjs` 2/2 PASS) + Live browser proof (`PA-RF01/RF02` PASS in `artifacts/a4-ui-package-b-evidence.json`). |
| **PA-RF02** — Shared picker effect key & request lifecycle | `BookQaExactProfilePicker.jsx` previously depended on object/callback identities (`optionsFor`, `catalogScope`) and did not subscribe to `connection.audio.subscribeCoverage` or immediately hide stale results on key change. | Added `getConnectionToken`, `extractSerializableAudioChannelOptions` (strips Browser voice DOM objects), and `buildBookCatalogRequestKey` (`canonicalJsonStringify` over connection token, `dbName`, `audioName`, full owner scope, serializable channel options, `revision`, `coverageRevision`, `reloadNonce`). `BookQaExactProfilePicker.jsx` subscribes to both `connection.session` and `connection.audio.subscribeCoverage`, uses `buildBookCatalogRequestKey` as the sole semantic `useEffect` key (syncing `latestRef` in `useLayoutEffect`), immediately hides prior results on key change, aborts superseded calls via `AbortController`, and rejects delayed stale callbacks checking signal, `requestId`, key, `revision`, and `coverageRevision`. | Node unit test (`audit-book-qa-a4-ui-pkg-b-preflight.mjs` 2/2 PASS) + Live browser source-switch re-evaluation proof (`PA-RF01/RF02`). |
| **PA-RF03** — Handoff API naming accuracy | `A4_UI_Package_A_Integration_Handoff.md` L44 referenced `connection.audio.planMissing` / `generateMissing`. | Corrected `A4_UI_Package_A_Integration_Handoff.md` L44 to the actual approved Core3/Core2 public facade methods: `connection.audio.previewGenerateMissing`, `connection.audio.executeGenerateMissing`, and `connection.audio.verifyFullUnitEligibility`. | Source inspection verified. |

---

## 3. Native API Mapping & Key Implementation Highlights

### UI3 — Central Card Audio Settings Manager (`BookQaCardsAudioSection.jsx`)
- **Master–Detail Overview:** Lists all authored Paragraph and Conversation Cards in authored Workspace order with live search, filter pills (`All`, `Paragraph`, `Conversation`, `Overridden`), effective EN summary, and separate badges for **Card override** (`isBookCardOwnAudioDirty`) vs **Sentence override count** (`isBookSegmentAudioDirty`).
- **Atomic Card Apply / Discard:** Maintains an explicit local Card draft (`baseline` vs `draft`, capturing `workspaceId/Uid`, `cardId/Uid`, `capturedRevision`). `CommitOnReleaseRange` performs zero writes during drag; clicking **Apply Card Changes** commits all Card Generic and Conversation Card-Speaker changes in **one single `block.update` (`cardAudioProfile`) transaction** fenced by `expectedRevision`.
- **Dirty-Draft Navigation Guards:** Exposes `useImperativeHandle` (`isDirty()`, `requestTransition(label, proceed)`) consumed by `BookQaAudioStudio.jsx`. Guards Card switching, Studio tab switching, Close button, `Escape`, backdrop click, and sets native `<dialog closedby="none">` while dirty so light-dismiss cannot bypass the guard.
- **Explicit-Equal-to-Parent & Stale-Draft Recovery:** Supports staging an explicit Listening Speed equal to the inherited parent value (`Custom · Inherit`), preserves the unsaved draft on `STALE_RESULT`, surfaces explicit **Refresh Library**, and lets the user **Rebase Draft** onto the refreshed revision without silent overwrites.
- **Independent Sentence Editors:** Lists authored Units (Sections / Turns with registered Speaker badge) and Sentences; commits strictly `browserVoice` and `edgeVoice` via independent `segment.update` (`segmentAudioProfile`, fenced by `workspaceUid`, `cardUid`, `unitUid`, `segmentUid`). Card Apply and Card Reset never alter Sentence overrides; Sentence Reset never alters Card settings.

### UI4 — Audio Library (`BookQaAudioLibrarySection.jsx`) & Transfer (`BookQaTransferSection.jsx`)
- **Active-Workspace-Only Coverage & Policy:** Reuses the exact same `useBookQaBodyCoverage` projection (`summarizeActiveWorkspaceSplitCoverage`) as the Sidebar and Studio header so summary and detail counts stay consistent. Pairs it with a PA-RF02-fenced `connection.audio.verifyProfileCatalog` inventory card that aggregates `entry.readySlots` per channel/representation without ever scanning inactive Workspaces or triggering `/api/tts` on open/browse.
- **Full Section / Turn Eligibility:** Calls read-only `connection.audio.verifyFullUnitEligibility` ONLY (never `prepareFullUnit`!). Clearly separates **Runtime Full Unit Playback** (labeled **`Eligible for composition`** with the actual uniform effective rate e.g. `0.8×` / `1.1×`) from **Listening ZIP Unit WAV** (e.g., **`Requires 1× for Listening ZIP`** / `unsupported-unit-rate` at non-`1×`, switching to `Eligible for Listening ZIP (1×)` at `1.0×`).
- **Scoped Generate Missing (`previewGenerateMissing` → `executeGenerateMissing`):**
  - Supports Workspace, Card, Sentence (`split` only), Individual Main Title, and Individual Card Heading scopes, EN / ID / EN+ID channels, and applicable representations.
  - Preserves the **exact immutable preview handle object reference** returned by `connection.audio.previewGenerateMissing` verbatim (never cloned or serialized) and passes it directly to `executeGenerateMissing` with a Core3-compliant stable `generationPaneKey` (stable across accepted audio-only batch commits, invalidated on navigation/scope/option changes).
  - Confirmation view explicitly displays `alreadyAvailable`, `missingExact`, `estimatedUniqueEdgeSynthesis`, `compositions`, `prerequisites` (with highlighted Split prerequisite disclosure on Full-only Conversation selections), `verifiedPhysicalReuse`, `blocked` (including off-target pin `generation-profile-mismatch` and `exact-byte-repair`), and `noContent` / `otherVerified`.
  - Live phase/progress reporting (`confirming`, `edge`, `verify-prerequisites`, `compose`, `complete`), functional **Cancel Generation** preserving committed partial batches, `AUDIO_PLAN_STALE` discard + prompt, and `REFRESH_REQUIRED` / `STALE_RESULT` explicit Refresh preserving `stopped.operationId` in the collapsed `Advanced · Technical RF & Byte Proofs` disclosure (zero RF/FULL hashes in ordinary learner rows).
- **Contextual Exact-Byte Repair:** Exposed strictly on preview rows with a valid `request` and repairable state (`metadata-only`, `corrupt`, or `exact-byte-repair`), invoking `connection.audio.repair(row.request, file)` directly.
- **Two-Card Transfer (`BookQaTransferSection.jsx`):**
  - Shared Transfer Scope selector (`Selected Workspace` | `Connected Library`) + `Check Coverage & Profiles` (`connection.audio.verifyCoverage` + `BookQaCoverageTable`).
  - **Portable Audio ZIP (`PL_PORTABLE · Manifest v3`):** Toggleable alternates (default ON), `connection.audio.exportPortable`, and additive idempotent import (`connection.audio.importPortable`) with live batch progress and Cancel.
  - **Listening Audio ZIP (`PL_LISTENING · 1× WAV Contract`):** Profile selector (`Current Profiles Only`, `Include compatible alternate profiles`, or exact verified Edge profile), channel & representation filters, explicit `1.0×` Unit WAV contract notice, and `connection.audio.exportNormal`.

### Real Defects Caught & Fixed During Live Browser Verification
1. **Multi-item Global Priority tuple validation (`BookQaWorkspaceAudioSection.jsx`, `BookQaCardsAudioSection.jsx`):** `getTextStructuredGlobalAudioPlaybackOrder` appends `id` and `source` keys that `validateBookRecordedPriority` rejects when adding a second item or reordering. Fixed by normalizing stored priority entries through `readBookExactRecordedProfile`.
2. **Official domain metadata getters (`bookQaAudioUiUtils.js`):** Replaced hardcoded metadata key lookups in `readWorkspaceProfileState`, `readCardProfileState`, and `readSentenceProfileState` with the official domain getters (`getTextStructuredVoiceOverrideProfile`, `getTextStructuredSpeakerVoiceProfileV2`, `getTextStructuredAudioDownloadProfile`, `getTextStructuredPlaybackRateProfile`, `getTextStructuredLocalAudioProfile`, `getTextStructuredAudioPlaybackOrder`).
3. **Core3 `isCurrent` pane authority (`BookQaAudioLibrarySection.jsx`):** Replaced revision-based `isCurrent` with a stable `generationPaneKey` per Core3 handoff so multi-batch audio-only commits do not self-invalidate mid-execution.
4. **Catalog abort / post-preview contention (`BookQaAudioLibrarySection.jsx`):** Cleared `catalogState.loading` on abort, paused auto-catalog reads during active Preview/Execute/Repair, and tracked `catalogResolvedKeyRef` so post-preview renders never redundantly re-scan IDB or contend with Transfer tab switches.
5. **Core2 runtime rate & Core1 profile inventory display (`BookQaAudioLibrarySection.jsx`):** Read `runtime.rate` (not `playbackRate`) for uniform non-`1×` runtime eligibility display and aggregated verified `catalog.profiles[].readySlots` per channel & representation.

---

## 4. Exact Changed-File Manifest

### Modified Files
- [A4_UI_Package_A_Integration_Handoff.md](A4_UI_Package_A_Integration_Handoff.md) — `PA-RF03` API name correction (`previewGenerateMissing`, `executeGenerateMissing`, `verifyFullUnitEligibility`).
- [src/components/text/book/bookQaAudioUiUtils.js](src/components/text/book/bookQaAudioUiUtils.js) — `PA-RF01` (`summarizeBookCatalogPolicy`), `PA-RF02` (`getConnectionToken`, `extractSerializableAudioChannelOptions`, `buildBookCatalogRequestKey`), Core3 error formatting, UI3 `readCardProfileState` / `readSentenceProfileState`, official domain metadata getters.
- [src/components/text/book/BookQaExactProfilePicker.jsx](src/components/text/book/BookQaExactProfilePicker.jsx) — `PA-RF01` truthful policy readouts + `PA-RF02` semantic effect key, coverage subscription, stale hiding, and abort/fencing.
- [src/components/text/book/BookQaWorkspaceAudioSection.jsx](src/components/text/book/BookQaWorkspaceAudioSection.jsx) — Exact 9-field tuple normalization (`readBookExactRecordedProfile`) for Global Playback Priority multi-item add/reorder.
- [src/components/text/book/BookQaAudioStudio.jsx](src/components/text/book/BookQaAudioStudio.jsx) — Wired UI3 (`BookQaCardsAudioSection`) + UI4 (`BookQaAudioLibrarySection`, `BookQaTransferSection`), removed temporary Studio bridge panels, added `cardsSectionRef` dirty-draft navigation guards and dynamic `closedby={effectiveCardsDirty ? 'none' : 'any'}`.
- [scripts/audit-book-qa-a1a-browser.mjs](scripts/audit-book-qa-a1a-browser.mjs) — Registered `BOOK_QA_A4_UI_PACKAGE_B_AUDIT=1` suite, fixture `/api/tts` + MP3 routes, autoplay flag, and production exclusion assertions for Package B UI.
- [ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md](ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md) — Recorded Package B uncommitted engineering checkpoint under Section 11.4.
- [A1a_Book_QA_Persistence_Capability_Ledger.md](A1a_Book_QA_Persistence_Capability_Ledger.md) — Recorded A4-UI Package B capability update without marking A4 fully accepted.

### Created Files
- [src/components/text/book/BookQaCardsAudioSection.jsx](src/components/text/book/BookQaCardsAudioSection.jsx) — UI3 Central Card Audio Settings Manager.
- [src/components/text/book/BookQaAudioLibrarySection.jsx](src/components/text/book/BookQaAudioLibrarySection.jsx) — UI4 Audio Library (Coverage, Policy & Stored Inventory, Full Unit Eligibility, Scoped Generate Missing, Contextual Exact-Byte Repair, Collapsed Technical Proofs).
- [src/components/text/book/BookQaTransferSection.jsx](src/components/text/book/BookQaTransferSection.jsx) — UI4 Two-Card Audio Transfer (`PL_PORTABLE` v3 + `PL_LISTENING` 1× WAV).
- [scripts/audit-book-qa-a4-ui-pkg-b-preflight.mjs](scripts/audit-book-qa-a4-ui-pkg-b-preflight.mjs) — Node unit tests for `PA-RF01` and `PA-RF02`.
- [scripts/fixtures/book-qa/check-a4-ui-package-b-browser.mjs](scripts/fixtures/book-qa/check-a4-ui-package-b-browser.mjs) — Live headless browser verification + 10-screenshot suite for Package B.
- [artifacts/a4-ui-package-b-evidence.json](artifacts/a4-ui-package-b-evidence.json) — Machine-readable Package B browser verification evidence.
- `artifacts/a4-ui-package-b-screenshots/01-*.png` through `10-*.png` — 10 responsive visual verification screenshots.
- [A4_UI_Package_B_Implementation_Report.md](A4_UI_Package_B_Implementation_Report.md) — This implementation report.
- [A4_UI_Package_B_Integration_Handoff.md](A4_UI_Package_B_Integration_Handoff.md) — Package C (`UI5`) integration handoff.

---

## 5. Verification Commands, Counts & Exit Codes

| Check | Command | Result | Exit Code |
| --- | --- | --- | ---: |
| ESLint (all Package B & modified Book QA UI) | `npx.cmd eslint src/components/text/book/BookQaAudioLibrarySection.jsx src/components/text/book/BookQaTransferSection.jsx src/components/text/book/BookQaCardsAudioSection.jsx src/components/text/book/BookQaAudioStudio.jsx src/components/text/book/BookQaExactProfilePicker.jsx src/components/text/book/bookQaAudioUiUtils.js src/components/text/book/BookQaWorkspaceAudioSection.jsx` | 0 errors, 0 warnings | `0` |
| Normal Production Build | `npm.cmd run build` | `dist/` built cleanly; zero Book QA / UAT chunks | `0` |
| Isolated UAT Build | `$env:VITE_ENABLE_TEXT_UAT='true'; npm.cmd run build:uat` | `dist-uat/` built cleanly (`BookUatTabs` isolated) | `0` |
| Release Isolation Audit | `node scripts/audit-text-uat-release.mjs` | PASS (flags/branch/artifact isolation/secret canary/API guard) | `0` |
| Node Suite — Package B Preflight | `node scripts/audit-book-qa-a4-ui-pkg-b-preflight.mjs` | 2/2 PASS (`PA-RF01`, `PA-RF02`) | `0` |
| Node Suites — Core1, Core2, Core3, A3, A3-G | `node scripts/audit-book-qa-a4-core1.mjs`, `core2`, `core3`, `a3`, `a3g` | Core1 9/9, Core2 10/10, Core3 8/8, A3 4/4, A3-G 6/6 — **39/39 total Node checks PASS** | `0` |
| Browser — A3 + A3-G + Core1 + Core2 + Core3 + Package A | `BOOK_QA_A3_AUDIT=1 ... BOOK_QA_A4_UI_PACKAGE_A_AUDIT=1 node scripts/audit-book-qa-a1a-browser.mjs` | All A3, A3-G, Core1, Core2, Core3, and Package A (UI1-01..06, UI2-01..06) assertions PASS (0 regressions) | `0` (re-verified in combined Package A+B below) |
| Browser — Package A + Package B Combined | `$env:BOOK_QA_A4_UI_PACKAGE_A_AUDIT='1'; $env:BOOK_QA_A4_UI_PACKAGE_B_AUDIT='1'; node scripts/audit-book-qa-a1a-browser.mjs` | **PASS** — Package A 12/12 + Package B 11/11 (`B-01`, `PA-RF01/RF02`, `UI3-01..03`, `UI4-01..06`, `UI3/UI4-Mobile`), 0 browser runtime errors, 0 storage writes, 0 authority violations, production `dist/` exclusion verified | `0` |
| Browser — A1b-G Hardening Standalone | `$env:BOOK_QA_HARDENING_AUDIT='1'; node scripts/audit-book-qa-a1a-browser.mjs` | **PASS** — 0 runtime errors, canonical sentinels unchanged | `0` |
| Browser — A1b-G Hardening + Portable Audio Combined | `$env:BOOK_QA_HARDENING_AUDIT='1'; $env:BOOK_QA_PORTABLE_AUDIO_AUDIT='1'; node scripts/audit-book-qa-a1a-browser.mjs` | **PASS** — 0 runtime errors, canonical sentinels unchanged | `0` |
| Whitespace / Patch Hygiene | `git diff --check` | Clean (no trailing whitespace or conflict markers) | `0` |

---

## 6. Visual Verification Screenshot Catalog (`artifacts/a4-ui-package-b-screenshots/`)

All 10 screenshots were captured live against `dist-uat/` and visually inspected:

| # | File | Viewport / Theme | Verified Visual & Functional Proof |
| --- | --- | --- | --- |
| 1 | `01-cards-overview.png` | 1440×920 Light | Master–Detail Card list in authored order (`All`, `Paragraph`, `Conversation`, `Overridden`), search, EN summary, Card/Sentence badges, clean Paragraph editor. |
| 2 | `02-paragraph-card-editor.png` | 1440×920 Light | Dirty Paragraph Card draft (`0.8×`, Ana EN Edge voice, `1 unsaved change`, header `Unsaved Card Draft`, enabled `Discard` & `Apply Card Changes`). |
| 3 | `03-conversation-card-editor.png` | 1440×920 Light | Conversation Card (`2. Buying a Train Ticket`) with `Card Generic`, `James *`, `Ticket Officer`, `Emma` scope tabs and `2 unsaved changes` staged for one atomic Apply. |
| 4 | `04-sentence-override-editor.png` | 1440×920 Light | Expanded independent Sentence editor (`Turn 1 · James`) showing strictly EN/ID Browser TTS & Edge Recording voices (`Ryan (UK)` Custom) with independent Reset and zero speed/pin controls. |
| 5 | `05-audio-library-coverage.png` | 1440×920 Light | Full Section / Turn Eligibility clearly showing **Runtime Full Unit Playback: `Eligible for composition`** at uniform `0.8×` (EN) and `1.1×` (ID) alongside **Listening ZIP Unit WAV: `Requires 1× for Listening ZIP`**. |
| 6 | `06-generate-missing-confirmation.png` | 1440×920 Light | Bilingual Full-Conversation-only preview explicitly disclosing **24 Split prerequisites**, 24 Edge Synthesis, 2 Full Compositions, 0 Blocked, collapsed `Advanced · Technical RF & Byte Proofs`, and zero RF hash leaks. |
| 7 | `07-generate-missing-progress.png` | 1440×920 Light | Completed bilingual generation (`26 recordings committed, 2 Full compositions created`, `Committed in 2 verified batches`, Studio header updated to `40/74 Split ready`). |
| 8 | `08-transfer-two-cards.png` | 1440×920 Light | Verified `BookQaCoverageTable` above the two-card Transfer architecture: **Portable Audio ZIP (`PL_PORTABLE · Manifest v3`)** + Additive Import vs **Listening Audio ZIP (`PL_LISTENING · 1× WAV Contract`)**. |
| 9 | `09-mobile-390-ui3-cards.png` | 390×844 Light | Responsive single-column mobile Cards Manager with zero horizontal overflow (`doc: false, dlg: false`). |
| 10 | `10-mobile-360-ui4-dark.png` | 360×800 Dark | Narrow mobile Dark Audio Library showing `40/74 Split ready`, `EN - English · 5 stored profiles`, verified profile inventory (`Ana (en-US)`), and zero horizontal overflow (`doc: false, dlg: false`). |

---

## 7. Remaining Limitations & Next Phase

- **Package C (`UI5`) — NOT STARTED:** Removal of the legacy Reader accordions (`[data-book-body-audio]`, `[data-book-heading-audio]`, `[data-book-portable-audio]`, `[data-book-playback-settings]`), the Heading Show/Read bridge inside the Audio Control Center / Reader boundary, and any intentional selector migrations in historical A1b-G/A3/A3-G browser tests belong exclusively to Package C.
- **Unconfirmed Acceptance Gates:** Independent reviewer verification (Zurey), owner manual UAT, live Edge backend synthesis smoke, physical desktop/Android device testing (A6), A5 Reader/Player presentation polish, and canonical v2 / production activation (`R0`–`R3`) remain **NOT CONFIRMED / NO-GO**.
