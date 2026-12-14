# ProLingo V6 — FPM-04F Targeted Independent Retest Report

- **Phase:** FPM-04F — Targeted Independent Retest of FPM-04 Core Closure
- **Reviewer / Agent:** Neon
- **Repository / Branch:** `prolingo-app` / `v6-beta`
- **Previous Runtime Reviewed (FPM-04R):** `60b65c593dfbb0f4332b6b676aead317842e5e74`
- **Exact Reviewed Candidate Runtime SHA:** `40ba77705694998a27d4941338cc37ebe0defec1`
- **Reviewed Documentation HEAD:** `6bd060e8b20ed30b7428c974e02f554e2b0f64e0`
- **Production Build Verification (`npm run build` on `40ba7770`):** **PASS** (`vite v7.2.6`, `2,144 modules`, `dist/assets/index-DVv_jEYS.js` `3,485.71 kB` / `941.90 kB` gzip, `12.64s`, exit code `0`; pre-existing chunk-size and browser-data warnings only).
- **Review Boundaries:** Targeted retest only, reusing accepted FPM-04R evidence. Zero production runtime, schema, storage, or release-metadata modifications performed.

---

## Executive Recommendation

**Decision: GO — Accept consolidated FPM-04 core (`40ba7770`) and proceed to FPM-05 UI/UX implementation.**

All seven targeted findings (`R01`–`R06` and `R08`) are **CLOSED** and empirically verified against the exact candidate (`40ba7770`) across pure module tests, true two-separate-tab Chromium IndexedDB/Web Locks/`BroadcastChannel` tests, and the freshly built production bundle (`dist/`). No material correctness or data-integrity blockers remain. The three Coordinator follow-up items are explicitly documented below without overclaiming unimplemented optional capabilities.

---

## 1. R01–R06 & R08 Closure Matrix

| Finding | Status | Verification Method | Key Independent Evidence on `40ba7770` |
| :--- | :---: | :--- | :--- |
| **R01** Retained audio management | **CLOSED** | Source + Live 2-Tab Browser + Built `dist/` UI | `releaseReviewedTableAudio` + `TableDataCommands` verified: (1) shared media lock returns `{"status":"protected"}`; (2) mutated/stale metadata releases `0` (`stillHasBin=true`); (3) active `running` and `interrupted` job publications stay protected (`hasBin=true`) while settled-history, orphaned, superseded, and legacy records release cleanly (`released=4`); (4) rendered UI `Select for release` → `Review release (2)` includes exact filenames/IDs in confirmation, updates count `Retained recordings (3) → (1)`, and alerts `Released 2 of 2`; (5) `Delete Deck` retains remaining staged audio intact (`blobsLeft=1`). |
| **R02** Cross-tab release & cached playback | **CLOSED** | Source + Live 2-Tab Chromium (`BroadcastChannel` + IDB) | Reproduced original FPM-04R scenario across **two separate browser tabs**: Tab 1 warmed `getAudioStagingObjectUrl`, Tab 2 released via `releaseReviewedTableAudio` → Tab 1's `observeTableRelease` received peer `BroadcastChannel` invalidation automatically AND Tab 1's warm `getAudioStagingObjectUrl` returned `null` (no stale URL or deleted bytes). Cold read after peer release returned `null` without caching (`usage: 0 → 0`). `getAudioStagingObjectUrl` performs an O(1) `hasStagedBinary(id)` check as the last async step before returning/publishing. |
| **R03** Playback vs generation compatibility | **CLOSED** | Source + Executed Node Module Suite | `playableInventory` validates `speech` (`spokenKey`) + recorded `engine`/`voiceId` independently of generator `edgeRate`/`edgePitch` (`playable=1` across `0/0`, `-10/0`, `0/+5`, while changed speech is rejected `0`). Missing-only Batch coverage (`buildTableAudioBatchCoverage`), Card download eligibility (`PlaylistViewport.jsx:241–246`), and exact-render Card export/release (`App.jsx:7858–8027`) strictly require matching `expectedRender` (`covSame.ready=1`, `covRate-10.needDownload=1`, `covPitch+5.needDownload=1`). |
| **R04** Recording identity across datasets | **CLOSED** | Source + Executed Node Module Suite | Multi-book overlapping-NO fixture (`BOOKA_0001` "Apple" & `BOOKB_0001` "Bridge" both at `NO_000001`): `tableRecording.project()` preserves **both** scoped rows (`playable=2`, `covReady=2/2`); `attachToRows` stamps distinct scoped `attachedSpeech` with `render: null, verified: false`; MP3 & selection ZIP deduplicate by `spec.render` (`dedupKeys=2`); **ambiguous unscoped NO-only variants are rejected** (`ambAttached=0`, `ambPlayable=0`). |
| **R05** Export outcome & delivery history | **CLOSED** | Source + Live Browser `dispatchTableZip` Harness | Verified all three outcomes against real `dispatchTableZip` + `browserZipService`: (1) **Partial** (4 requested, 1 missing, 1 unreadable, 2 readable across 2 groups, simulated browser dispatch throw on chunk 2) → `status="partial", missing=1, unreadable=1, packaged=2, dispatched=1`, **1** history entry; (2) **Unavailable** (2 unreadable) → `status="unavailable", dispatched=0`, **0** history entries; (3) **Completed** → `status="completed", packaged=2, dispatched=2`, **2** history entries. Confirmed `buildExportRecordFromSpec` (`App.jsx:8046`) attaches `render: spec.render` so merged Batch Library session counters (`App.jsx:8204–8215`) accurately attribute dispatched vs unavailable counts per session (`s1Sent=1, s1Unavail=1`). |
| **R06** Folder/ZIP & legacy compatibility | **CLOSED** | Source + Node Suite + Built `dist/` UI | (1) Restored Folder (`options.automatic=true` at `App.jsx:8323–8332`) captures `pendingFolder` (`Review folder (N pending)`) and gates trust via `approveFolder()` with deck-identity check; Folder/ZIP status derives from playable `externalCounts` (`App.jsx:1912–1917, 8710`); (2) Rendered `dist/` UI verified `Attach matching legacy (2)` preserves **both** voices (`en-GB-SoniaNeural` + `en-US-JennyNeural`) in Player via `mergeTableAudioVariantInventories` (no clobber); (3) Rendered `Export matching legacy ZIP` dispatched both voice-grouped ZIPs (`MASTER__Jenny__WORD__0001-0001.zip`, `MASTER__Sonia__WORD__0001-0001.zip`, `2/2 dispatched`) without regeneration. |
| **R08** Ordinary/Preset readiness switching | **CLOSED** | Source + Executed Node Module Suite | `useBookQaPlaybackReadiness.js:186` gates `ordinaryActive` on `presetService.hasOverrides(...)` (`bookQaPresetPlaybackService.js:239`). Verified: `beforeOverride=false` (switching ordinary ↔ Preset without overrides does not invalidate `presetStamp`), `withOverride=true` (setting a real temporary override activates gating), `afterOrdinarySwitch=false` (overrides prune on ordinary switch), and re-activation still executes **both** authoritative assessment passes (`reviewPasses=2`). |

---

## 2. Coordinator Follow-Up Dispositions

1. **Book retained-audio cleanup after workspace deletion (`Known Non-Blocking Gap — Outside FPM-04F Scope`):**
   - Verified via `textLibraryCommandDomain.js:384–406`, `bookQaAudioSessionService.js`, `bookQaAudioStagingService.js`, and `BookQaDataManager.jsx`: deleting a Book workspace removes structure and bindings while safely retaining stored binaries by default (no conflicting deletion path exists).
   - **However, Book currently has no user-facing workflow to inspect or safely release orphaned audio blobs left behind by deleted Book workspaces.** (`AudioDownloadArea` is scoped to the active workspace, and `StorageMonitorSection` only trims in-memory idle ObjectURLs.) This is an honest product/maintenance limitation to track separately; it does not block FPM-05 and unrelated Book recovery architecture remains untouched.
2. **Practical export access for playback-only legacy & external recordings (`Fulfilled for Legacy Staging; Intentionally Scoped for External/Different-Rate`):**
   - **Legacy unverified IndexedDB staging records (`!publication`):** Users now have practical single (`Export file`) and grouped (`Export matching legacy ZIP`) export directly from `TableDataCommands` without regeneration (verified live on `dist/`).
   - **Older-rate/pitch Edge recordings (`R03`):** Remain playable in Local Playback, individually exportable via `Retained recordings → Export file`, and group-exportable via historical `Batch Library` (which matches original `spec.render`). Exact-render Card/Consolidated ZIP intentionally requires matching current `expectedRender`.
   - **External attached Folder / ZIP recordings (`render: null`):** Already exist as external files outside ProLingo and remain playback-only rather than re-exported through exact-render Consolidated ZIP (preventing unverified filenames from masquerading as verified renders).
3. **Optional combined content-and-audio deletion (`Explicitly Unimplemented — Deferred Approved Capability`):**
   - Confirmed in source and live `dist/` test (`Delete Deck` left `blobsLeft=1` intact): content deletion retains audio by default.
   - **Optional combined content-and-audio deletion remains unimplemented** in FPM-04F and is explicitly recorded as deferred (not classified as fulfilled).

---

## 3. Remaining Non-Blocking Notes for FPM-05

- **Folder review discoverability (FPM-05 UX):** `Review folder (N pending)` currently lives inside `TableDataCommands` (Sidebar → Data), while users trigger `Refresh Folder` in Sidebar → Player. FPM-05 should surface pending-folder review near the Folder control as well as inside Table Data Manager.
- **Misleading Card export alert copy (`App.jsx:7910` + residual Indonesian alerts in `App.jsx:8065, 8342, 8368`):** When a slot has only a playback-only attached recording or a different-rate Edge recording, `exportTableAudioMp3` still shows `"Audio belum tersedia. Generate atau load Folder/ZIP terlebih dahulu."` — FPM-05 should replace this with clear English copy explaining exact-render vs playback-only export boundaries.
- **UI polish already assigned to FPM-05:** Styling `TableDataCommands`, compact Table Repeat popover/icons, Landing, Title Bar, circular Quick Audio, Book Full View, and Table Card visual refinement.

---

## 4. Separation of Verified Behaviour vs Deferred Qualification

- **Verified in FPM-04R + FPM-04F (reused & newly executed):** Production build (`40ba7770`), `R01`–`R06` and `R08` source + Node module tests + live two-separate-tab Chromium IndexedDB/Web Locks/`BroadcastChannel` tests + built `dist/` UI flows (`Export matching legacy ZIP`, multi-voice legacy attach, `Select for release` / `Review release (2)`, `Delete Deck` audio retention), plus FPM-04R's accepted results (`Book Data → Information` contention, intermediate-width `1024px` Table virtualization, desktop Layout Expand, Clear View detachment, fresh empty Table + demos, desktop Sidebar/Details Navigation V2 continuity).
- **Deferred / Unverified (not claimed as passed):**
  - Real paid Edge TTS / Gemini provider generation and live network failure recovery.
  - Physical mobile devices (Android/iOS touch scrolling, dynamic address-bar resize, OS MediaSession, background tab suspension, and real process-kill/quota OOM recovery).
  - Live browser end-to-end Book audio playback with full binary corpus (including interactive Folder/ZIP audio seeking, Combination, and live restored FileSystemDirectoryHandle permission prompts across browser restarts).
  - Formal Owner UAT and Stable release qualification.

---

## 5. Evidence Scripts (Scratch — Outside Checkout)

- Node module verification (`R03`, `R04`, `R06` merge, `R08`): `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\verify-fpm04f-node.mjs`
- Live two-separate-tab Chromium IndexedDB/Web Locks/`BroadcastChannel` verification (`R01`, `R02`, `R05`, `R06`): `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\verify-fpm04f-browser.mjs`
- Built `dist/` UI verification (`R01` reviewed group release, `R06` legacy ZIP export, `Delete Deck` audio retention): `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\verify-fpm04f-dist-ui.mjs`
