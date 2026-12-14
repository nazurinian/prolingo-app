# ProLingo V6 — FPM-04R Independent Engineering Review

- **Phase:** FPM-04R — Independent Engineering Review of FPM-04A–E & Post-E Integration Delta
- **Reviewer / Agent:** Neon
- **Repository / Branch:** `prolingo-app` / `v6-beta`
- **Starting Baseline HEAD:** `daaef5216a45186def52001b88b1531f60259c95`
- **Reviewed Candidate Runtime HEAD:** `60b65c593dfbb0f4332b6b676aead317842e5e74`
- **Reviewed Documentation HEAD:** `3d58e0b76dbae77dd877c9b31bfdb92b9fe24452`
- **Production Build Verification (`npm run build` on `60b65c59` / `3d58e0b7`):** **PASS** (`vite v7.2.6`, `2,144 modules`, `dist/assets/index-BpHarCuk.js` `3,480.42 kB` / `939.97 kB` gzip, `11.54s`, exit code `0`; pre-existing chunk-size and browser-data warnings only).
- **Review Scope:** Read-only engineering verification. Zero production runtime, storage, schema, or release-metadata edits performed.

---

## Executive Readiness Decision

**Decision: CONDITIONAL — Require a targeted core hotfix (`FPM-04F`) before accepting FPM-04 as complete and starting FPM-05.**

FPM-04A–E made genuinely solid architectural progress: Table immutable publications, active-media lock protection (`withTableMedia`), cross-CSV speech-hash isolation, unified Card/Batch job planning and settled telemetry, Book `Information` lock serialization (`inspectionTail`), Local `firstPlayable` witness short-circuiting, Book `reviewRecordings` per-pass deduplication and `verifyRead` reduction, intermediate-width Table row virtualization (`stride=208`, zero `#3 Ability` clipping), independent desktop Layout Expand, fresh empty Table + managed Standard/Full+EXP demos, Clear View detachment, and desktop Sidebar/Details Navigation V2 continuity all **work cleanly and were independently verified**.

However, **all six coordinator findings (`FPM-R01` through `FPM-R06`) are confirmed** — five of them (`FPM-R01` through `FPM-R05`) are concrete correctness, data-management, or regression defects empirically reproduced against the exact final candidate (`60b65c59`), plus a confirmed attachment overwrite defect in `FPM-R06`. None requires broad reimplementation: a small, surgical hotfix (`FPM-04F`, ~6 targeted edits) will close every confirmed defect cleanly without disturbing the verified FPM-04A–E foundations.

---

## 1. Instruction-Fulfillment Matrix (FPM-04A–E + Post-E Delta)

| Checkpoint / Commit | Scope | Status | Independent Assessment & Gaps |
| :--- | :--- | :---: | :--- |
| **FPM-04A** (`0305b95`) | Table recording identity, publication isolation, release guard, working-copy detachment, source-layer safety | **Partial (Gaps: R01–R04, R06)** | Immutable UUID publications, cross-CSV speech hash (`spokenKey`), `withTableMedia` active-playback protection, Clear View detachment, and source-layer dirty refusal + high-water preservation work well. **Gaps:** `playableInventory` couples playback to generator rate/pitch (`R03`); `tableRecording.project` overwrites overlapping-NO rows (`R04`); cross-tab `objectUrlCache` serves stale bytes after peer release (`R02`); no safe retained-recording release path for owned/orphaned/legacy records (`R01`); automatic folder restore yields 0 playable audio silently (`R06`). |
| **FPM-04B** (`f1e1576`) | Unified Table Card & Batch jobs, ownership lock, settled accounting, recovery, export & pressure pause | **Partial (Gaps: R01, R04, R05)** | `planTableJob`, `tableOperation` exclusion, settled counts (`processed = generated + skippedReady + failed`), blank-part omission, retry staleness check, storage-pressure pause, ZIP size/collision splitting, and guarded `recoverInterruptedAudioBatchSessions` work cleanly. **Gaps:** Manual ZIP exporters (`exportCurrentSelectionZip`, `exportBatchSessions`) record history & counts from requested list instead of actually packaged records (`R05`); `exportCurrentSelectionMp3` drops overlapping-NO siblings (`R04`); Batch-owned publications cannot be released once Batch history is deleted (`R01`). |
| **FPM-04C** (`fc9f031`) | Book Local witness, Preset review deduplication, readiness stability, `Book Data → Information` coordination | **Fulfilled (with 2 minor caveats)** | `Book Data → Information` contention is **fixed** (verified live: simultaneous `Refresh counts` + `Active DB` succeeded with zero blocked alert). Local `firstPlayable` witness short-circuit + single-witness lock recheck is sound. Preset `reviewRecordings` cuts `verifyRead` from `N` (96) to `2` and deduplicates intra-pass repeats (`96 → 90`), preserving `STALE_PRESET_ACTIVATION` rejection. **Caveats:** Preset activation still runs 2 full sequential `readVerifiedBinding` passes (`45 + 45 = 90`); `useBookQaPlaybackReadiness.js:186` still includes `ordinaryActive` in `presetStamp` (brief `checking` flash on ordinary ↔ preset switches). |
| **FPM-04D** (`d942464`) | Measured Table viewport, intermediate-width bands, toolbar hide/reveal, Global Player track/Details/seek/Repeat | **Fulfilled (visual polish deferred to FPM-05)** | Verified live at `1024×800` (Sidebar open, `726px` col): `stride=208`, `r3Height=192`, zero clipping on `#3 Ability`. Independent `prolingo_table_desktop_layout` Expand persists. Global Player reserves invariant `h-8` `PlayerTimeline`, unified top track (`idle`/`recording`/`speech`), steady untimed Browser TTS activity, Table owned recording seek with stale-drag guard (`drag.current === media`), and all 5 Repeat modes + icons (`CirclePlay`, `List`, `Repeat2`, `Repeat1`, `Shuffle`). Filtered tab return uses `masterFilteredPlaylist`. |
| **FPM-04E** (`6106984`) | Fresh empty Table, Standard & Full+EXP demos, `TableDataCommands`, direct desktop Sidebar/Details continuity, Reconnect | **Partial (Gaps: R01, R06)** | Fresh empty Table (`state="fresh"`, 0 rows, no active pointer), Standard (no EXP values) & Full+EXP editable demos with collision-safe suffixes (`Demo Standard 2`), rename refusal on collision, unified Reconnect consent (`departure.js:13–15`), and direct desktop Table ↔ Book Sidebar+Details continuity + Back/Forward all verified live. **Gaps:** `TableDataCommands` lacks safe retained-recording release (`R01`) and bulk legacy attachment/export (`R06`); `legacyAttachment` state overwrites existing voices per `mapKey` (`App.jsx:9108`). |
| **Post-E Delta** (`60b65c5`) | Protected mode clear, separate export evidence, retry `missingOnly` & regeneration cost consent | **Fulfilled (build verified)** | Candidate builds cleanly (`npm run build` exit 0). `clearAudioStagingForMode('table')` safely fails closed (`{ status: 'protected' }`), `retry` preserves `session.missingOnly` and prompts before paid regeneration (`App.jsx:7792`), and `stop` checks before browser ZIP dispatch (`browserZipService.js`). |

---

## 2. Disposition of Coordinator Findings (FPM-R01–R06)

### FPM-R01 — Retained Audio Management
- **Disposition:** **CONFIRMED** *(Severity: High — Incomplete Approved Requirement / Permanent Orphan Deadlock)*
- **Independent Evidence:**
  - `[Source-Level]` `TableDataCommands.jsx:20–36` and `App.jsx:9070–9111` expose only `exportRecording(row)` and `attach(row)` (for `!row.publication`) — **no retained-recording release command exists**.
  - `[Source-Level]` `clearTableAudioStaging` (`App.jsx:8399–8409`) filters strictly for `r.hasBlob && r.publication && !r.batchSessionId` with `tableOwner: null`. However, unified Card + Batch generation (`audioBatchDownloadService.js:37, 97`) **always** stamps `batchSessionId = 'BATCH_' + crypto.randomUUID()`. Consequently, `clearTableAudioStaging` releases `0` records for all FPM-04 generated audio.
  - `[Observed — Live Two-Tab Browser Probe]` Seeding a real `BATCH_DELETED_HISTORY`-owned Table publication and invoking both `clearAudioStagingForMode('table')` and `releaseAudioStagingBlobs([id], { tableOwner: null })` returned `{"modeClear":{"status":"protected","released":0,"deletedMetadata":0},"standaloneRelease":0,"stillHasBin":true}`.
  - `[Source-Level]` Deleting a Batch history entry (`deleteBatchSessionHistory`, `App.jsx:8243`), deleting or switching away from a deck (`activeTableAudioBatchSessions` filters by current `playlist`, `App.jsx:1910`), or regenerating a slot (leaving publication #1 behind) renders those `BATCH_*` publications **permanently unreleasable** via UI because `releaseAudioStagingBlobs` (`audioStagingIndexedDbService.js:374`) requires `previous.batchSessionId === tableOwner` and rejects unverified legacy records (`!previous.publication || !previous.metadata?.render`).
  - `[Source-Level — Book Check]` Confirmed in `src/domain/text/textLibraryCommandDomain.js:384–406`: `deleteDocument` removes structure and `audioVariants` metadata while leaving stored Book recordings intact by default (matching policy; unrelated Book recovery architecture left untouched).
- **Practical Impact:** Users cannot safely reclaim storage from deleted decks, deleted Batch history, superseded regenerations, or explicitly confirmed legacy staging records without wiping browser site storage.

### FPM-R02 — Cross-Tab Release and Cached Playback
- **Disposition:** **CONFIRMED** *(Severity: High — Correctness / Stale Authority Defect)*
- **Independent Evidence:**
  - `[Observed — Live Two-Tab Browser Probe]`
    1. **Active playback protection (`PASS`):** Tab 1 held `withTableMedia` (shared lock `'prolingo-table-media'`); Tab 2 attempted `tableOperation(() => releaseAudioStagingBlobs([id], { tableOwner: 'BATCH_OWNER_1' }), { release: true })` → returned `{"status":"protected"}`.
    2. **Idle release (`PASS`):** After Tab 1 released `withTableMedia`, Tab 2 released the publication → `{"released":1,"hasBin":false}`.
    3. **Subsequent playback after peer release (`DEFECT REPRODUCED`):** Calling `getAudioStagingObjectUrl(id)` in Tab 1 after Tab 2 deleted the blob returned `{"hasBinInIdb":false,"returnedSameCachedUrl":true,"fetchedStaleBytes":"SENTINEL_BYTES_12345"}`.
  - `[Source-Level]` `getAudioStagingObjectUrl` (`audioStagingIndexedDbService.js:315–329`) returns `objectUrlCache.get(id).url` unconditionally on cache hit, and `releaseAudioStagingBlobs` (`line 379`) only revokes `objectUrlCache` in the *releasing* tab. Neither an O(1) `hasStagedBinary(id)` verification nor a cross-tab release invalidation message exists.
- **Practical Impact:** After releasing a recording in Tab B, Tab A can still play deleted bytes from its warm in-memory `objectUrlCache` (especially before refresh or via retained attachment/state), violating publication authority. No full storage scan is needed: an O(1) `hasStagedBinary(id)` check on `getAudioStagingObjectUrl` cache hits (inside the `withTableMedia` shared lock) plus a lightweight `BroadcastChannel` eviction on release resolves this cleanly.

### FPM-R03 — Playback Versus Generation Compatibility
- **Disposition:** **CONFIRMED** *(Severity: High — Functional Regression)*
- **Independent Evidence:**
  - `[Observed — Executed Node Module Verification]` Importing `src/domain/audio/tableRecording.js` directly with a valid `en-GB-SoniaNeural` Edge recording generated at `edgeRate=0, edgePitch=0`:
    - `playableInventory(inv, [item], { edgeRate: 0, edgePitch: 0 })` → `1` playable variant.
    - `playableInventory(inv, [item], { edgeRate: -10, edgePitch: 0 })` → `0` playable variants (dropped!).
    - `playableInventory(inv, [item], { edgeRate: 0, edgePitch: 5 })` → `0` playable variants (dropped!).
  - `[Source-Level]` `App.jsx:1900–1905` feeds current generator `{ edgeRate, edgePitch }` into `playableInventory`, which checks strict `intent.render === v.render` (`tableRecording.js:44–46`).
- **Practical Impact:** Adjusting the Edge generator rate or pitch slider immediately makes all previously generated local Edge recordings disappear from Local Playback, `tableAudioVoiceOptions`, Card Ready indicators, and Batch Library ZIP re-export (`App.jsx:8181`), even though they accurately speak the exact same text (`speech` hash matches!). Playback compatibility must validate `speech` (`spokenKey(item, part)`) + valid voice/scope (preferring exact current `render` when multiple variants of the same voice exist), while keeping full `render` matching strictly for generation eligibility (`missingOnly` / `READY` coverage).

### FPM-R04 — Recording Identity Across Datasets
- **Disposition:** **CONFIRMED** *(Severity: High — Correctness & Coverage Defect on Supported Multi-Book / Overlapping-NO Datasets)*
- **Independent Evidence:**
  - `[Source-Level — Supported Dataset Proof]` `audioDownloadCoverageDomain.js:156–157` explicitly documents multi-book datasets where `NO_000001` appears in two books (`byScopedKey`).
  - `[Observed — Executed Node Module Verification]` On a 2-row multi-book dataset (`BOOKA_0001` "Apple" at `NO=1` and `BOOKB_0001` "Bridge" at `NO=1`, both `stableId = NO_000001`, both having valid staged recordings):
    - `tableRecording.project()` (`tableRecording.js:22`: `new Map(playlist.map(item => [getStableAudioIdentity(item), item]))`) overwrote `BOOKA_0001` with `BOOKB_0001`.
    - `playableInventory` dropped `BOOKA_0001` completely (`surviving=["BOOKB_0001"]`).
    - `buildTableAudioBatchCoverage` reported `ready = 1/2` (false missing slot!).
    - **`attachToRows` stamped BOTH Book A's and Book B's variants with Book B's `attachedSpeech`** (`attachedSpeeches[0] === attachedSpeeches[1] === true`), corrupting attachment identity for Book A!
  - `[Source-Level]` `exportCurrentSelectionMp3` (`App.jsx:8059`) deduplicates with `` `${slot.mapKey}|${voiceId}` `` — omitting `vocabId/bookId` (unlike `exportCurrentSelectionZip` at `App.jsx:8128`, which includes `vocabId || bookId`) — silently skipping Book B's MP3 on overlapping-NO batch MP3 exports.
- **Practical Impact:** Supported multi-book / overlapping-NO datasets lose valid recordings from playback and coverage, get mis-stamped during `attachToRows`, and produce incomplete direct MP3 exports. (Invalid fixtures with duplicate `VOCAB_ID` remain properly rejected by import validation.)

### FPM-R05 — Export Outcome and Delivery History
- **Disposition:** **CONFIRMED** *(Severity: Medium–High — Correctness / False Delivery Evidence)*
- **Independent Evidence:**
  - `[Source-Level]` `exportTableAudioRecordZipGroups` (`audioBatchExportService.js:58–70`) skips unreadable blobs (`if (!blob) continue;`) and returns `results`, where each group carries `records: exportedRecords` (the **actually packaged** subset).
  - `[Source-Level]` Both `exportCurrentSelectionZip` (`App.jsx:8153–8161`) and `exportBatchSessions` (`App.jsx:8210–8228`) ignore `results.flatMap(r => r.records)` and instead pass the **requested** `exportRecords` array to `recordAudioDownloadHistoryDurably(...)`, log `${exportRecords.length} Ready audio`, and return `{ status: 'completed', exportedCount: exportRecords.length }`.
  - Even when every binary read returns `null` (`results.length === 0`, zero browser downloads triggered), both paths still write durable `'browser-zip'` history and report full completion. (By contrast, `audioBatchDownloadService.js:127–128` and `exportCurrentSelectionMp3` at `App.jsx:8077–8091` correctly track only actually packaged/triggered records.)
- **Practical Impact:** Delivery history and session summaries can falsely claim files were exported when binaries were unreadable/omitted. Counts and durable history must distinguish requested, available, missing/unreadable, packaged, and browser-triggered (and never treat a browser trigger as durable disk receipt).

### FPM-R06 — Existing Folder/ZIP and Legacy Compatibility
- **Disposition:** **CONFIRMED** *(Severity: Medium–High — Practical Usability & Attachment Defect)*
- **Independent Evidence:**
  - `[Source-Level]` **Silent automatic folder restore:** `loadAudioFolderFiles` (`App.jsx:8331–8337`, called with `{ automatic: true }` at `App.jsx:8591`) scans folder files and sets `audioStatusTable = 'success'`, yet forces `setTableAudioFolderVariantInventory({})` because `!options.automatic` is false. Because `tableAudioUiMap` (`App.jsx:1939`) and `getLocalAudioUrl` (`App.jsx:2354`) intentionally ignore raw `localAudioMapTable`, automatic folder restore appears connected while silently producing **0 playable recordings** and offering no prompt or one-click "Confirm & Attach Folder to Current Deck" button.
  - `[Source-Level]` **`legacyAttachment` voice overwrite bug (`App.jsx:9108`):** `setLegacyAttachment(prev => ({ ...prev, ...attached }))` replaces the entire `prev[mapKey]` array instead of merging via `mergeTableAudioVariantInventories(attached, prev)`. Attaching a second voice for the same slot clobbers the first attached voice.
  - `[Source-Level]` **Impractical 1-by-1 legacy staging recovery (`TableDataCommands.jsx:20–36`):** V5/V6 unverified staging recordings can only be exported or attached one record at a time via a 30-item `<select>` with an individual `window.confirm()` per file — unusable for real learners with hundreds of existing V5/V6 recordings.
- **Practical Impact:** Safety against wrong association is preserved, but existing V5/V6 Folder and legacy-staging users face unnecessary friction (silent empty folder restore, 1-by-1 confirmations, and multi-voice overwrite) that pushes them toward unnecessary regeneration.

---

## 3. Additional Material Findings & Classification

| ID | Category | Severity | Source / Evidence | Summary |
| :--- | :--- | :---: | :--- | :--- |
| **FPM-R07** | Incomplete optimization / Performance caveat | Low–Medium | `bookQaPresetPlaybackService.js:50–55, 225–260` (`[Observed — Node Measurement]`) | Measured on canonical Mixed Book + 40 segments via `reviewRecordings` API: `passes=2`, `innerCalls=96`, `uniqueBindingsRead=90` (`45 + 45`), `verifyRead=2` (down from `96` in fallback), `durable=2`, `staleRejected=STALE_PRESET_ACTIVATION`. `reviewRecordings` genuinely removes per-clip `verifyRead` overhead and intra-pass duplicates while preserving staleness authority, but still performs 2 full sequential `readVerifiedBinding` passes (acceptable if latency is verified on large Books; do not overclaim single-pass cost). |
| **FPM-R08** | Minor readiness transition flicker | Low | `useBookQaPlaybackReadiness.js:186–187` (`[Source-Level]`) | `presetStamp` includes `ordinaryActive = Boolean(value?.ordinary?.system)`. Switching Browser/Local ↔ Preset flips `ordinaryActive` and briefly drops `readiness.preset` to `'checking'` even when no temporary overrides exist. Scoping this dependency to active override presence eliminates unnecessary flicker. |
| **FPM-R09** | Legacy copy hygiene (FPM-05 / minor) | Low | `App.jsx:7396, 7400, 8065, 8135, 8190, 8347, 8370` (`[Source-Level]`) | Residual Indonesian `alert()` prompts remain in Table source picker, manual MP3/ZIP export, and ZIP attach handlers. Suitable for FPM-05 copy & dialog cleanup (replace native `alert()` with accessible English feedback). |
| **FPM-R10** | Visual work assigned to FPM-05 | N/A (Deferred to FPM-05) | `BottomPlayerBar.jsx:683–687`, `TableDataCommands.jsx`, `PlaylistViewport.jsx:206` | Compact Table Repeat currently uses a raw `<select>` in the compact bar; `TableDataCommands` is unstyled functional chrome; `data-master-toolbar-shell` still carries `dark:bg-slate-900` tray class. All intentionally reserved for Neon's FPM-05 design implementation. |

---

## 4. Verification of Original FPM-02 Reproduced Defects & Core Priorities

| Original Defect / Priority | Evidence Type | Result | Details |
| :--- | :--- | :---: | :--- |
| Cross-CSV incorrect recording association | Executed Node (`tableRecording.js`) | **PASS** | `Ability0` → `1` match; changed text `Different` at same `NO_000001` & `X_0001` → `0` matches. |
| Warm cache replacement isolation (single-tab) | Source (`audioStagingIndexedDbService.js:102–103`) | **PASS** | Each Table write appends a unique `crypto.randomUUID()` publication ID, giving new bytes a distinct cache address. *(Cross-tab release still regresses via `FPM-R02`.)* |
| Old Batch owner vs newer publication release | Source + Live 2-Tab Browser | **PASS** | `releaseAudioStagingBlobs` checks `previous.batchSessionId === tableOwner`, `publication`, `render`, and other sessions' `audioIds`. |
| Active media vs release | Live 2-Tab Browser (`withTableMedia`) | **PASS** | Holding shared `'prolingo-table-media'` lock in Tab 1 caused Tab 2's `{ release: true }` to return `{"status":"protected"}`. |
| Clear View detachment & reload safety | Live Built Browser (`dist/`) | **PASS** | Clear View emptied rows (`0`), cleared `prolingo_active_deck` (`null`), preserved saved decks (`decksCount=2`), transitioned to `state="inactive"`. |
| Source-layer replacement with dirty/manual changes | Source (`App.jsx:7408–7414`, `datasetImportFileService.js:222–226`, `sourceImportStateDomain.js:21`) | **PASS** | Refuses replacement when `isCsvDirty || dirtySourceKeys.length`; secondary layers preserve monotonic `maxAssignedNo`/`maxManualId`; fresh MAIN resets `sourcePack`; Study Queue clears on dataset load. |
| Fresh empty Table, Standard & Full+EXP demos, collision suffix | Live Built Browser (`dist/`) | **PASS** | Fresh Table starts with `state="fresh"`, 0 rows, `activeDeck=null`. Standard Demo (5 rows, empty EXP cells), `Demo Standard 2` suffix, and `Demo Full + EXP` (with EXP1–5) all create editable decks cleanly. |
| Table Batch accounting, blank omission, retry staleness, ZIP split | Executed Node (`audioBatchDownloadService.js`, `audioStagingDomain.js`) | **PASS** | Blank sentence omitted (`planned=word`); changed word on retry rejected (`Content or voice settings changed`); ZIP splits on 64 MiB cap and case-insensitive filename collision (`chunks=3`). |
| Book `Data → Information` contention | Live Built Browser (`dist/`) | **PASS** | Initial open AND simultaneous `Refresh counts` + `Active DB` clicks in the same turn succeeded cleanly with `Book schema V2`, `Ready` monitor, and zero blocked alerts. |
| Book Local witness & Preset review API | Executed Node + Source | **PASS (with R07 caveat)** | `reviewRecordings` cuts `verifyRead` from `96 → 2`, deduplicates `96 → 90`, rejects stale commit with `STALE_PRESET_ACTIVATION`; Local `firstPlayable` stops at first ready witness outside lock and re-verifies that single witness inside lock. |
| Intermediate-width Table (`1024px` + Sidebar open) clipping | Live Built Browser (`dist/`) | **PASS** | `colWidth=726px`, `stride=208px`, `r3Height=192px`, `#3 Ability` Indonesian sentence `clippedByRow=false`, `clippedBySelf=false`. |
| Desktop Layout Expand & Sidebar/Details continuity + Back/Forward | Live Built Browser (`dist/`) | **PASS** | `prolingo_table_desktop_layout` persists `'expanded'`. Direct Table → Book kept Sidebar + Details open (`history.length: 3 → 4`); Back closed Details first while staying in Book; Forward reopened Details. |
| Global Player track, Details `h-8`, Table seek, Repeat | Source + Live Built Browser | **PASS** | `PlayerTimeline` wraps range/bar in invariant `h-8`; compact track exposes `idle`/`recording`/`speech`; Table seek gated on owned recording + `drag.current === media`; 5 Repeat modes present. |

---

## 5. Required Targeted Corrections (`FPM-04F` — Minimal, Surgical Scope)

Do **not** reimplement FPM-04A–E. Apply only these six focused fixes before FPM-05:

1. **Close `FPM-R01` (Safe Explicit Retained-Audio Release):**
   - Add a guarded explicit retained-recording release helper in `audioStagingIndexedDbService.js` + `App.tableData` (`tableOperation(..., { release: true })`) that verifies inside the IndexedDB readwrite transaction: (a) mode is `'table'`, (b) no *other* active/historical Batch session references the ID (unless explicitly releasing that session or unreferenced/orphaned publications whose `batchSessionId` no longer exists in `BATCH_STORE`), and (c) allows explicitly confirmed release of individual or filtered unreferenced retained/superseded/legacy Table recordings while continuing to reject shared/ambiguous/protected media. Optionally support explicit opt-in "Delete deck + its unreferenced recordings" strictly on user consent while keeping content deletion retaining audio by default.
2. **Close `FPM-R02` (Cross-Tab Stale `objectUrlCache` Authority):**
   - In `getAudioStagingObjectUrl` (`audioStagingIndexedDbService.js:315–329`), verify `await hasStagedBinary(id)` (single O(1) `getKey(id)` lookup) on cache hit — if missing, revoke and delete the stale cache entry and return `null` — and broadcast a lightweight `BroadcastChannel` eviction notice (`{ type: 'released', ids }`) from `releaseAudioStagingBlobs` so peer tabs proactively revoke stale URLs and refresh metadata without scanning storage.
3. **Close `FPM-R03` (Decouple Local Playback Validity from Generator Rate/Pitch):**
   - In `tableRecording.js:41–47` (`playableInventory`), validate playback against exact **`speech` identity (`spokenKey(item, part)`)** parsed from `v.render` (element `[1]`) plus valid `engine`/`voiceId`, rather than matching current generator `edgeRate`/`edgePitch`. Keep full `recordingIntent().render === v.render` strictly for generation eligibility (`buildTableAudioBatchCoverage` / `planTableJob`). When multiple render variants of the same voice exist for one slot, let playback selection prefer the one matching current generator rate/pitch (or newest `createdAt`).
4. **Close `FPM-R04` (Multi-Book / Overlapping-NO Identity Projection & MP3 Dedup):**
   - In `tableRecording.js:21–35` (`project`), index `playlist` by `getStableAudioIdentity(item)` to an **array of candidate rows** (`Map<stableId, item[]>`) and match each variant to the specific row satisfying `isTableAudioScopeMatch(variant, row)` (falling back only if unscoped and unambiguous).
   - In `App.jsx:8059` (`exportCurrentSelectionMp3`), align the dedup key with `exportCurrentSelectionZip` (`App.jsx:8128`): `` `${spec.mapKey}|${String(variant.voiceId || '').toLowerCase()}|${String(spec.vocabId || spec.bookId || '').toUpperCase()}` ``.
5. **Close `FPM-R05` (Truthful Manual ZIP Export History & Counts):**
   - In `exportCurrentSelectionZip` (`App.jsx:8153–8161`) and `exportBatchSessions` (`App.jsx:8210–8228`), derive `const packaged = results.flatMap(group => group.records || [])` and write `recordAudioDownloadHistoryDurably`, session `lastManualZipUnavailableCount`, logs, and return status (`'completed'` vs `'partial'` vs `'unavailable'`) strictly from `packaged` versus `exportRecords`, distinguishing requested, available, missing/unreadable, packaged, and browser-triggered outcomes.
6. **Close `FPM-R06` (Practical Folder Re-Attach, Bulk Legacy Recovery & Multi-Voice Merge):**
   - Merge `legacyAttachment` via `mergeTableAudioVariantInventories(attached, prev)` at `App.jsx:9108` instead of shallow object spread overwrite.
   - Retain scanned automatic-restore folder candidates in a pending "unattached folder" state (showing a clear notice + one-click `"Confirm & Attach Folder to Current Deck"` action) instead of silently setting `audioStatusTable = 'success'` with `{}` inventory.
   - Add a batch/deck-scoped `"Attach Matching Legacy Recordings"` (and `"Export Unverified ZIP"`) action alongside single-row controls in `tableData` so V5/V6 users with large libraries do not have to click confirm hundreds of times. *(Optional low-risk bonus: scope `ordinaryActive` in `useBookQaPlaybackReadiness.js:186` to actual active overrides to close `FPM-R08`.)*

---

## 6. Remaining Unverified Behaviour & Deferred Qualification

To maintain strict epistemic integrity, the following were **not** executed during FPM-04R and remain unverified or deferred to dedicated qualification gates:

- **Real TTS providers (Edge backend & Gemini API):** Zero paid/live provider requests were executed (per policy). Controlled fixtures and synthetic blobs were used for all verification.
- **Physical mobile devices & mobile browser quirks:** Headless desktop/emulated Chromium (`360×800`) was exercised; physical Android/iOS touch scrolling, address-bar resize dynamics, OS media-session lockscreen controls, and screen-lock/tab-suspension interruption remain deferred to physical-device qualification and Owner UAT.
- **Live Book Local & Preset audio playback with full binary corpus:** Verified via unit/service fixtures (`verifyBookRecordedProfileCatalog` + `bookQaPresetPlaybackService` with `reviewRecordings`) and live `Book Data → Information` browser run; end-to-end live browser Book playback across Combination, Preset override edits, recording replacement, and real large-Book (>100 segment) wall-clock timing should be exercised once `FPM-04F` lands.
- **True mid-flight storage OOM / process-kill / OS crash recovery:** Verified via source review and prior FPM-04B synthetic interruption checks, not real browser quota exhaustion or process termination.
- **Table real audio seek across Folder and attached ZIP sources:** `BottomPlayerBar.jsx:178–193, 853` and `App.jsx:2291` were verified by source inspection; live interactive seek dragging across Staging, Folder, and ZIP streams should be checked in an end-to-end playback pass after `FPM-04F`.
- **Note on disposable browser mobile resize artifact:** In one automated run that switched an open desktop viewport (`1024×800`) directly to emulated mobile (`360×800`) via CDP without reloading, `rows` were present in DOM while the toolbar height read `0` (likely due to desktop-to-mobile responsive transition while Sidebar state transitioned). Fresh mobile viewport startup & directional scroll hide/reveal should be included in the post-`FPM-04F` / FPM-05 mobile pass.

---

## 7. Evidence Artifacts (Scratch — Outside Checkout)

- Core module & Book `reviewRecordings` verification script: `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\verify-fpm04r-core.mjs`
- Disposable built-candidate (`dist/`) browser suite: `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\verify-fpm04r-browser.mjs` and `verify-fpm04r-browser2.mjs`
- Live two-tab Chromium IndexedDB + Web Locks verification (`FPM-R01` & `FPM-R02`): `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\verify-fpm04r-twotab.mjs`
