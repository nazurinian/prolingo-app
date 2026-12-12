# ProLingo V6 — F4-HF1-D Independent Integration Review

**Date:** 8 December 2026  
**Repository / Branch:** `nazurinian/prolingo-app` · `test/text-v2-uat`  
**Review Range:** `3795ad094867111d2c3406468a0ae4e10287bcba` → `f1dc3fae69f0fdd7756395fbd338673be009085b`  
**Reviewed Commits:**
- `caf1799` — Persistence Write Integrity
- `41aa032` — Verified Read and Journal Isolation
- `93c1e0b` — Playback Reliability
- `f1dc3fa` — Consolidated Correction Report

**Verdict:** **GO for F4 Desktop Owner Functional Acceptance.**  
All ten accepted F4-HF1 findings are genuinely resolved with zero blocking regressions. One low-severity cosmetic Reader coverage-label gap (`'reconciliation-required'` counting under `Missing` in the Reader card header) and one cross-tab durable-snapshot cache boundary are documented below for subsequent owner review. **UI Freeze remains deferred to F6; physical Android functional qualification and canonical V2 activation (R0–R3) remain pending / NO-GO.**

---

## 1. Independent Disposition of All Ten Findings

| # | Finding | Commit | Independent Verdict | Key Verification Evidence |
| :---: | --- | :---: | :---: | --- |
| **01** | False write acknowledgement at 6→7 digit `audioVariant` boundary | `caf1799` | **RESOLVED** | [`textDataManagementDomain.js#L59-L60`](../../../../src/domain/text/textDataManagementDomain.js#L59-L60), [`#L260`](../../../../src/domain/text/textDataManagementDomain.js#L260) & [`textDataManagementPersistenceService.js#L724`](../../../../src/services/persistence/textDataManagementPersistenceService.js#L724) sort `audioVariants` by UTF-16 code unit (`<` / `>`) matching IndexedDB primary-key order (`TXTAUDIO_1000000` before `TXTAUDIO_999999`). Canonical Text v1 normalization, allocated IDs, authored orders, and pre-1,000,000 fingerprints are unchanged. Verified in Node & live disposable Edge (`status: "committed"` for both `999999` and `1000000`). |
| **02** | Aborted create-only initialization leaves unusable empty DB shell | `caf1799` | **RESOLVED** | [`textDataManagementPersistenceService.js#L157-L175`](../../../../src/services/persistence/textDataManagementPersistenceService.js#L157-L175), [`#L512-L530`](../../../../src/services/persistence/textDataManagementPersistenceService.js#L512-L530) run store creation and `stageFullReplaceOnTx` inside the single `versionchange` transaction. Aborting leaves no DB (`UNINITIALIZED`) and allows same-name retry (`retried: "ok"`), while existing databases (including higher-version `VersionError`) remain protected (`EXISTING_DB_PROTECTED`). Verified in live disposable Edge. |
| **03** | Workspace language edit strands dependent Audio Package metadata | `caf1799` | **RESOLVED** | [`textDataManagementDomain.js#L188-L197`](../../../../src/domain/text/textDataManagementDomain.js#L188-L197) + [`bookQaAudioPackageDomain.js#L103`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L103) validate prospective normalized Workspace languages via `hasCompatibleBookAudioPackages(prospective)` and fail closed with `INCOMPATIBLE_PACKAGE_LANGUAGE`. Confirmed independently in Node & Edge: incompatible edit is blocked; deleting the Package allows the edit without losing variants/bytes; a previously stranded Workspace can be edited back to compatible languages. |
| **04** | Cold playback coupled to Web Locks & write-capable recovery | `41aa032` | **RESOLVED** | [`bookQaAudioStagingService.js#L25-L45`](../../../../src/services/persistence/bookQaAudioStagingService.js#L25-L45), [`#L124-L150`](../../../../src/services/persistence/bookQaAudioStagingService.js#L124-L150) & [`bookQaAudioSessionService.js#L104-L114`](../../../../src/services/bookQaAudioSessionService.js#L104-L114), [`#L818-L853`](../../../../src/services/bookQaAudioSessionService.js#L818-L853), [`#L1046-L1052`](../../../../src/services/bookQaAudioSessionService.js#L1046-L1052) decouple verified reads from Web Locks and journal mutation; readonly opens abort `onupgradeneeded` rather than creating a missing staging DB. Verified with `navigator.locks` undefined (`0` `readwrite` transactions during reads; writes still fail closed with `AUDIO_LOCK_UNAVAILABLE`). |
| **05** | Accepted Package action completes silently with no eligible source | `93c1e0b` | **RESOLVED** | [`textStructuredPlaybackSessionService.js#L193-L315`](../../../../src/services/playback/textStructuredPlaybackSessionService.js#L193-L315), [`bookPlaybackDomain.js#L209-L238`](../../../../src/domain/text/bookPlaybackDomain.js#L209-L238), [`App.jsx#L2105-L2109`](../../../../src/App.jsx#L2105-L2109), [`#L2400-L2415`](../../../../src/App.jsx#L2400-L2415), [`BottomPlayerBar.jsx#L348-L353`](../../../../src/components/layout/BottomPlayerBar.jsx#L348-L353) count starts/misses and retain a compact, Workspace-scoped status line in Global Player for `zero-start`, `skipped`, `partial`, `failed`, `stale`, and `rejected`, while leaving normal `completed` playback visually identical to accepted F3-B UI. |
| **06** | Native speech hangs indefinitely when terminal callbacks are omitted | `93c1e0b` | **RESOLVED** | [`audioPlaybackSideEffectService.js#L130-L190`](../../../../src/services/audio/audioPlaybackSideEffectService.js#L130-L190) & [`playbackRuntimeControlService.js#L86`](../../../../src/services/playback/playbackRuntimeControlService.js#L86) add a Book-scoped (`continuous`) startup (8 s) and progress-aware terminal watchdog (`onboundary` refreshes clock). Verified in Node & Edge: paused and mobile-suspended intervals are excluded (`resetWatchClock` runs synchronously on Resume), `utteranceGeneration++` precedes `synth.cancel()` so synchronous/delayed cancel events are fenced, and Stop/replacement clear the interval cleanly. |
| **07** | Unrelated unresolved journal poisons healthy reads & Refresh loop | `41aa032` | **RESOLVED** | [`bookQaAudioSessionService.js#L95-L115`](../../../../src/services/bookQaAudioSessionService.js#L95-L115), [`#L104-L161`](../../../../src/services/bookQaAudioSessionService.js#L104-L161), [`#L1025-L1028`](../../../../src/services/bookQaAudioSessionService.js#L1025-L1028) & [`bookQaSessionService.js#L70-L224`](../../../../src/services/bookQaSessionService.js#L70-L224) prove each asset's own commit evidence (origin job, later reusing committed job, or exact-byte restoration row without `batchSessionId`). Confirmed in Node & Edge: healthy playback and Portable export succeed alongside an unrelated `committed-unaccepted` job; explicit Refresh (`recoverAudio: true`) publishes authoritative Text state, surfaces `journalIssue`, keeps reads unblocked, and gates subsequent Text/audio writes with `AUDIO_RECONCILIATION_REQUIRED`. |
| **08** | Collapsed runtime errors & erased `'No permitted audio available'` status | `41aa032`, `93c1e0b` | **RESOLVED** *(1 minor cosmetic Reader label gap — §2.1)* | [`bookQaBodyAudioService.js#L25-L49`](../../../../src/services/audio/bookQaBodyAudioService.js#L25-L49) & [`App.jsx#L2400-L2415`](../../../../src/App.jsx#L2400-L2415), [`#L4428-L4459`](../../../../src/App.jsx#L4428-L4459) map typed errors (`corrupt`, `stale`, `busy`, `reconciliation-required`, `media-error`, `read-failed`) without collapsing them to anonymous misses, and `finishBookPlayback` publishes `bookPlaybackOutcome` *after* `forceStopAll()` so the status is retained rather than erased. |
| **09** | Cold `getVoices()` inventory treated as permanent skip | `93c1e0b` | **RESOLVED** | [`audioRuntimeLifecycleService.js#L90-L113`](../../../../src/services/audio/audioRuntimeLifecycleService.js#L90-L113), [`App.jsx#L4458-L4473`](../../../../src/App.jsx#L4458-L4473), [`bookQaAudioUiUtils.js#L810-L828`](../../../../src/components/text/book/bookQaAudioUiUtils.js#L810-L828) wait up to 750 ms per Book playback session (`book.voiceInventoryWait`, cancelled by `book.cancel.signal` on Stop/navigation/replacement, paused cleanly via `waitWhilePaused()`), distinguish `checking` / `unpaired` / `ambiguous` / `unavailable`, and report `voice-inventory-timeout` if voices never populate. Verified in Node & Edge (`delayed inventory with native paired speech` reached `speak`/`start`/`end`). |
| **10** | Package `custom-tts` / `Browser TTS Only` cross-region & unnamed default failure | `93c1e0b` | **RESOLVED** | [`bookQaAudioPackageDomain.js#L153-L205`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L153-L205), [`BookQaPackageWorkspacePanel.jsx#L519-L545`](../../../../src/components/text/book/BookQaPackageWorkspacePanel.jsx#L519-L545), [`#L769-L826`](../../../../src/components/text/book/BookQaPackageWorkspacePanel.jsx#L769-L826) preserve strict unique exact pairing for Auto, allow explicit Custom tuples and inherited named voices across regions when base language and script match (`sameSpokenLanguage`), allow unnamed Custom/TTS-Only slots to use the browser's language-directed default (`usesNativeDefault: true`), and keep `canFollowTts` guarded by `customTts.voice` + strict `matchingLanguage`. |

---

## 2. Confirmed Regressions, Minor Defects & Design Boundaries

**Blocking Regressions:** **None found.**  
**Accepted F3-B Desktop & Mobile UI/UX Preservation:** Confirmed. `BottomPlayerBar.jsx` adds only a conditional compact `role="status"` line (`mb-1 text-xs`) that renders exclusively when `bookOutcomeMessage` is non-null (omitted on normal `completed` playback). Studio 3-tab structure, Single Audio Authority, Generate Missing confirmation/preview fences, and Transfer cards remain intact.

### 2.1 Confirmed Minor Non-Blocking Defect (For Subsequent Owner-Approved Polish)

1. **Reader card header & sentence badge collapse `'reconciliation-required'` to `Missing` (Low severity, cosmetic):**
   - **Source:** [`textStructuredAudioCoverageDomain.js#L159-L170`](../../../../src/domain/text/textStructuredAudioCoverageDomain.js#L159-L170) (`summarizeTextStructuredAudioCoverage`) and [`TextStructuredPlayer.jsx#L105-L117`](../../../../src/components/text/TextStructuredPlayer.jsx#L105-L117) (`coverageBadgeLabel`).
   - **Evidence:** When `useBookQaBodyCoverage` / `audio.readCoverage` returns `'reconciliation-required'` for a recording whose staging job lacks a valid commit marker, Studio Package coverage ([`BookQaPackagesPanel.jsx#L422`](../../../../src/components/text/book/BookQaPackagesPanel.jsx#L422)) classifies it as `repair` and the coverage table ([`BookQaCoverageTable.jsx#L19-L20`](../../../../src/components/text/BookQaCoverageTable.jsx#L19-L20)) renders `reconciliation required`. However, `summarizeTextStructuredAudioCoverage` has no branch for `'reconciliation-required'` and falls into `else counts.missing += 1`, so the Reader card header displays `Missing N` (reproduced in Node: 1 `'reconciliation-required'` + 7 `'missing'` rendered as `Missing 8`).
   - **Impact:** Cosmetic labeling mismatch in the Reader card header only when an unresolved audio commit affects that slot; does not allow unverified playback, does not affect Studio coverage or Generate Missing safety, and does not block F4 Desktop Functional Acceptance.

### 2.2 Documented Design Boundary (Not a Regression — Verify Expectations)

1. **Per-snapshot durable cache & cross-tab stale behavior (`durablePlaybackSnapshots`):**
   - **Source:** [`bookQaAudioSessionService.js#L186-L195`](../../../../src/services/bookQaAudioSessionService.js#L186-L195).
   - **Observed behavior (confirmed in Node):** The first cold playback read of an in-memory snapshot `S1` runs `loadState()` to verify `S1` matches durable IndexedDB and caches the boolean promise in `durablePlaybackSnapshots.set(S1, ...)`.
     - If Tab B modified IndexedDB *before* Tab A's first read of `S1`, Tab A detects `stale` immediately and fails closed on local audio until Refresh.
     - If Tab B modifies IndexedDB *after* Tab A has already verified `S1` as `true`, subsequent reads against `S1` reuse the cached `true` without re-polling `loadState()` (parity with the pre-`41aa032` `recovered = true` model, and still re-verified whenever Tab A publishes a new snapshot).
     - When a cold read returns `{ status: 'stale', reason: 'STALE_RESULT' }`, `findBookBodyRuntime` returns `null`; in Standard Mode (or Package Auto with a paired Browser voice), playback falls through to speaking Tab A's in-memory text via Browser TTS rather than halting the session.

---

## 3. Diagnostic Evidence Correction Confirmation

Independently confirmed in [`textStructuredSpeakerIdentityDomain.js#L16`](../../../../src/domain/text/textStructuredSpeakerIdentityDomain.js#L16) and [`inspect-book-qa-runtime-readonly.js#L399`](inspect-book-qa-runtime-readonly.js#L399):
- Production stores `segment.metadata.speakerIdentityV1` directly as a trimmed string (e.g., `'SPK_06B2E4AF'`), not as `{ speakerId }`.
- The corrected standalone probe now mirrors `getTextStructuredSegmentSpeakerId` (`String(segment.metadata?.speakerIdentityV1 ?? '').trim() || null`), and the withdrawal note is properly recorded in both [`ProLingo_V6_F4_HF1_Independent_Live_Database_Investigation.md`](ProLingo_V6_F4_HF1_Independent_Live_Database_Investigation.md) and [`ProLingo_V6_F4_HF1_Consolidated_Correction_Report.md`](ProLingo_V6_F4_HF1_Consolidated_Correction_Report.md).
- **Evidence limitations confirmed:** The standalone console probe is a point-in-time storage-only estimate (cannot exercise live Web Locks, IndexedDB transaction lifetimes, full recipe/binding validators, media decoding, or prior session intent), and sampled Split bytes do not certify unsampled targets, Full artifacts, or composition dependencies.

---

## 4. Independent Verification Summary

All experiments targeted isolated/disposable storage only; the owner's `prolingo_text_library_d3b_qa_book_a2_manual` database was untouched.

| Independent Check | Result | Scope Covered |
| --- | --- | --- |
| Focused Node regression rerun (`check-f3-voice-profiles.mjs`, `check-a6-hf3.mjs`, `check-a41-c2-hf1.mjs`) | **12/12 PASS** | Auto-Match strictness, Custom/TTS-Only locale & unnamed defaults, voice wait cancellation/timeout, HF3 stream truncation protection, A4.1 C2 coverage. |
| Independent adversarial Node integration harness (`verify_f4_hf1_d_integration.mjs`) | **6/6 suites PASS** | 6→7 digit primary-key sort; `INCOMPATIBLE_PACKAGE_LANGUAGE` + stranded recovery + delete-then-edit; readonly verified reads without Web Locks (`0` `readwrite` tx); unrelated broken job isolation; own provisional job -> `reconciliation-required`; reused later committed job -> `ready`; restored row without origin job -> `ready`; Refresh publishing Text while gating writes (`AUDIO_RECONCILIATION_REQUIRED`); cross-tab cold stale vs. cached `true`; script-mismatch rejection (`zh-Hans` vs `zh-Hant`); watchdog pause exclusion & generation-fenced timeout; Reader `reconciliation-required` label gap; `speakerIdentityV1` direct string accessor. |
| Disposable Microsoft Edge (`Edg/158.0.4370.61`) verification (`run-persistence-investigation.mjs`) | **26/26 observations PASS** | Real IDB atomic create-only rollback + retry + `EXISTING_DB_PROTECTED`, 7-digit write commit & reopen, guarded language edit, Web Locks disabled verified read, unrelated unresolved journal isolation + Portable export, Ana-style EN zero-start outcome, Gadis-style ID exact recording playback, partial bilingual Card (4 starts / 4 misses), intentional Skip outcome, ordered alternatives, delayed voice inventory -> native speech, and speech callback fault timeout. |
| Previously reported full regression gate (`f1dc3fa`) | Accepted as supporting baseline | 87/87 Node tests, historical writer reopen (`a5a11da`, `339f36e`, `d89fd1f`), F3-A1/A2/C, A6, A5-D, C2 Edge suites, normal + `text-uat` builds, release audit, and zero new lint warnings. |

---

## 5. GO / NO-GO Decision for F4 Desktop Functional Acceptance

- **F4 Desktop Owner Functional Acceptance:** **GO**
- **UI Freeze:** **NO-GO (deferred to F6 per owner-approved roadmap)**
- **Canonical V2 Migration / Activation (R0–R3):** **NO-GO (LOCKED)**

---

## 6. Minimal Desktop Owner Test Guidance (F4 Functional Acceptance)

Existing and newly initialized disposable QA Libraries may be mixed as appropriate. Keep the original persistent Library (`prolingo_text_library_d3b_qa_book_a2_manual`) free of destructive actions (no Reset/Delete/re-initialize) unless separately authorized.

1. **Original Library (`prolingo_text_library_d3b_qa_book_a2_manual` at `127.0.0.1:4173` in Microsoft Edge — read-only functional check):**
   - Connect using the existing name, keeping the saved Package, source, and policy untouched.
   - Play the sampled *A Journey to London* Paragraph Sentence in **EN Split** -> confirm Global Player shows the retained no-eligible-source explanation (`No audio played. (EN) The Package has no matching recording or paired Browser voice.`) rather than failing silently.
   - Play the same Sentence in **ID Split** -> confirm the exact Gadis recording plays cleanly and returns to ordinary compact idle state (no amber warning line).
   - Open the previously tested **Standard Mode** Paragraph Workspace -> confirm normal playback starts and stops cleanly.
2. **Disposable QA Library (new `prolingo_text_library_d3b_qa_*` name — write, Package & transfer functional checks):**
   - Initialize the A2 demo on a fresh disposable name; verify Standard Mode EN/ID Split + Full playback and Workspace browsing while playing (Pause/Resume/Seek/Stop in Global Player).
   - Create an Audio Package, verify `Auto-Match`, `Custom Browser TTS` / `Browser TTS Only`, `Alternative Local Recordings`, and `Skip Missing` outcomes.
   - Confirm one small live Edge generation (Preview -> `Confirm & Generate`), play back the generated clip, and verify one Listening ZIP export + one Portable backup export/import round-trip.

---

## 7. Remaining Physical-Device & Release Qualification Requirements

Updated across [`PROLINGO_V6_MASTER_ROADMAP.md`](../../../current/PROLINGO_V6_MASTER_ROADMAP.md), [`PROLINGO_V6_MASTER_HANDOFF.md`](../../../current/PROLINGO_V6_MASTER_HANDOFF.md), [`PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md`](../../../current/PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md), [`docs/releases/README.md`](../../../releases/README.md), [`docs/README.md`](../../../README.md), and [`README.md`](../../../../README.md) (historical milestone records preserved untouched):

1. **F4 · Desktop Functional Acceptance:** Confirm desktop functional correctness (current gate — **GO**).
2. **F5-A · Desktop UI/UX Evaluation:** Natural desktop usage + recorded video feedback focused on comfort and intuitiveness.
3. **F5-B · Mobile UI/UX Evaluation:** Natural mobile usage + recorded video feedback focused on comfort and intuitiveness.
4. **F6 · Consolidated Final Corrections, Acceptance & UI Freeze:** Implement approved F5-A/F5-B UX changes (plus optional low-severity polish such as §2.1 Reader `'reconciliation-required'` coverage badge), run regressions, obtain final owner acceptance, and apply **UI Freeze**.
5. **Mandatory Physical Android Functional Qualification (Required Before Stable — NOT Replaced by F5-B UI/UX Evaluation):** Real physical Android playback, device voice inventory, touch scrolling, Focus carousel, app switching, screen-off pause/resume, real lock-screen/notification MediaSession metadata and transport actions, live HTTPS/PWA Edge synthesis, and external Listening ZIP playback.
6. **R0 → R1 → R2 → R3:** Non-destructive schema v1 → v2 migration rehearsal (`R0`), separate explicitly authorized canonical V2 activation (`R1`), release hardening including physical Android qualification (`R2`), and production Stable promotion (`R3`).
