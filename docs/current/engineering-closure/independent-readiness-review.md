# ProLingo V6 — Independent Engineering Readiness Review (CP01–06, EC-C, EC-C-HF1)

**Date:** 14 December 2026 (Asia/Jakarta)  
**Reviewer:** Neon (independent review; read-only on application runtime)  
**Repository:** `prolingo-app` · **Branch:** `v6-beta`  
**Candidate HEAD reviewed:** `d9db6daf02f7585055b50c628c1d4a5260fcc8bb`  
**Runtime HEAD reviewed:** `7932075f849e4c0bf6de799ffc573e6913bc2eca`  
**Recommendation for CP07–09:** **GO** (subject to explicit Owner authorization and the CP07–09 engineering constraints below; CP10, combined Owner UAT, R2 qualification and R3 Stable remain on their existing gates)

---

## 1. Overall Independent Assessment

The engineering maturation delivered across CP01–06, EC-C (`349f95c`–`d48d416`) and EC-C-HF1 (`d5613fc`–`7932075`) transforms ProLingo's previously fragile cross-environment shell into a **coherent, well-bounded engineering foundation suitable for CP07–09 UI/UX maturation**.

Key systemic risks identified in Stage 1–3 and the prior Gap Review — multi-tab Table deck/Study/Mastery overwrites, passive delivery-history writes, eager Book provisioning on Landing, stale Book read/export authority, unbounded ordinary recording Blob URLs, ephemeral Book UI/interaction state across Home/reload, uncoordinated overlay history (`sharedOverlayCoordinator.js` vs native dialogs vs Home unmount), and incomplete storage safety reporting — have been addressed at their architectural roots rather than patched cosmetically.

No demonstrated engineering **BLOCKER** was found that prevents CP07–09 from proceeding. Remaining limitations are either well-contained **NON-BLOCKING** boundaries, normal **UI/UX** scope belonging to CP07–09, or **DEFERRED QUALIFICATION** gates already assigned to CP10, Owner UAT and R2.

---

## 2. Review by Domain (R1–R6)

### R1 — Engineering Maturation (CP01–06 & EC-C)
- **[POSITIVE] Coherent root-cause consolidation:** Moving from ad-hoc component state and scattered listeners to explicit, minimal single-purpose modules (`tableWriter.js`, `bookReadAuthority.js`, `bookRecordingUrls.js`, `departure.js`, `navigationPath.js`, `appNavigation.js`, `storageMonitor.js`, `storageInspection.js`) substantially improves predictability and maintainability.
- **[POSITIVE] Disciplined scope boundaries:** Schema versions, storage formats, release metadata, QA build isolation, and Owner-deferred policies (`P02` refresh precedence, `P04` starter policy, `D5` destructive retention and crash-atomic Table restore) were preserved intact.
- **[NON-BLOCKING] HF1 verification scope:** As transparently recorded in [checkpoints.md](checkpoints.md), HF1 did not run a full Vite build or browser pass on `7932075` (last full build and browser journeys were on `d48d416`). This review executed the committed Node suites and targeted HF1-01/HF1-03 behavioral probes directly on `7932075` (all passed); full bundle + browser verification of HF1-02/HF1-04 remains for CP07–09/CP10.

### R2 — Playback & Audio (including HF1-01)
- **[POSITIVE] Atomic recording leases & deferred materialization:** [bookRecordingUrls.js](../../../src/services/audio/bookRecordingUrls.js) binds prepared Blob handles to an invalidation epoch, lazily materializes object URLs at `acquire()`, enforces soft capacity limits (`16` entries / `32 MiB`) only on unleased entries, and defers revocation of invalidated entries until the final lease releases (`row.users === 0`).
- **[POSITIVE] Final read authority & HF1-01 pause recheck:** All five production call sites in `src/App.jsx` (`Full Unit`, ordinary body, heading, split/legacy, full card) route through `playStructuredRecording`, which injects `pauseStateRef` into [textStructuredAudioRuntimeService.js](../../../src/services/playback/textStructuredAudioRuntimeService.js#L18-L33). The `do { ... } while (waitWhilePaused && pauseStateRef?.current)` loop retains the lease across pauses, re-checks `isCurrent()`, and repeats `verifyStart()` after every intervening pause before `canStart()` and media creation.
- **[POSITIVE] Previously confirmed playback/UX defects addressed in CP05/C2:** Queued Speed writes, Global Player notice clearing (C2), empty-Book Play guard (G3), and `From selected` gating were resolved while preserving all five R1-B3 combinations (independently re-verified 7/7 via `scripts/check-book-adaptive-reading.mjs` on `7932075`).
- **[DEFERRED QUALIFICATION]** Real browser/Android pause-resume races, MediaSession/lockscreen control, live TTS providers, and physical Full Unit composition under load remain R2 / Owner UAT gates.

### R3 — Persistence & Data Integrity
- **[POSITIVE] Serialized origin-wide Table writer:** [tableWriter.js](../../../src/services/persistence/tableWriter.js) coordinates cooperating tabs behind the `prolingo-table-writer` Web Lock, compares affected decks against captured baselines before writing, fails closed without Web Locks or on invalid JSON, and pairs with C1a/C1b serialized progress backup/restore and scoped delivery-history updates.
- **[POSITIVE] Honest failure containment (E04):** Partial multi-key progress restore rollback failures are detected by raw readback verification and fenced against further unsafe mutation or export within the session, while keeping crash-atomic redesign deferred to Owner approval.
- **[POSITIVE] Demand-opened Book & read-only legacy classification:** Book provisioning no longer runs eagerly on Landing/Table visits, `BroadcastChannel` absence is handled via `bookChannel.js`, and Book UI/interaction choices persist separately (`prolingo_book_reader_ui_v1`, `prolingo_book_interaction_v1`) without mutating protected recovery envelopes.
- **[NON-BLOCKING] Accepted concurrency boundaries:** Pre-patch legacy tabs cannot participate in `prolingo-table-writer`, and cross-tab Book peer publication still cannot be vetoed remotely (session stays recoverable until confirmed reconnect). Both are documented and accepted.

### R4 — Navigation V2 & Operation Ownership (including HF1-02 & HF1-04)
- **[POSITIVE] Clean single-owner path & departure architecture:** [navigationPath.js](../../../src/services/navigation/navigationPath.js) models the product surface hierarchy independently of DOM/portal nesting, bounds browser history traversal with an explicit document epoch, guarded receipt requirement, 1 s watchdog, and local degraded fallback. [departure.js](../../../src/services/navigation/departure.js) + `useWorkOwner` guarantee unanimous busy/consent checks before one-use commit.
- **[POSITIVE] Sound HF1-02 and HF1-04 fixes:**
  - **HF1-02 (`2513101`):** Adding a document `focusin` listener in [CompactVoiceDropdown.jsx](../../../src/components/text/book/audioControlCenter/CompactVoiceDropdown.jsx#L85-L94) safely retires an open voice listbox (rendered inside `containerRef`, not a portal) before keyboard focus can open a sibling channel dropdown.
  - **HF1-04 (`7932075`):** Binding `BookQaDataManager`'s `environment` departure token (`departureToken = useMemo(() => Symbol(), [state, importToken])`) and emitting `importToken` synchronously via `useLayoutEffect` on `[reading, preview, destination, name]` in [BookQaDataManager.jsx](../../../src/components/text/management/BookQaDataManager.jsx#L49-L53) & [#L175-L219](../../../src/components/text/management/BookQaDataManager.jsx#L175-L219) closes the stale-consent window during async ENV traversal. Immediate `reconnect` / `library` / `delete` callers consume `prepareDeparture(...)?.()` synchronously.
- **[NON-BLOCKING] Single-kind path map constraint:** `resolvePath` ([navigationPath.js](../../../src/services/navigation/navigationPath.js#L14)) keys active surfaces by `node.kind`. Two simultaneously open surfaces sharing the same `kind` will shadow one another. Not a blocker today, but a hard constraint for CP07–09 surface registration.
- **[NON-BLOCKING] Double confirmation on peer Book reconnect with drafts:** [BookProductionHost.jsx](../../../src/components/text/management/BookProductionHost.jsx#L121-L122) prompts `window.confirm('Reconnect to the new library?...')` and immediately runs `prepareDeparture('reconnect')?.()`, which can trigger a second `window.confirm` from `BookQaDataManager` (and throw `'Reconnect cancelled or blocked by active work.'` into error state if cancelled). Safe/fail-closed, minor UX roughness; can be refined later or noted for CP10.
- **[DEFERRED QUALIFICATION]** Real Android hardware/gesture Back, bfcache restore, keyboard return across live voice dropdowns (HF1-02), and delayed traversal with mid-flight file reads (HF1-04) remain for CP10 / device UAT.

### R5 — Storage Monitoring & Performance (including HF1-03)
- **[POSITIVE] Honest, read-only, fail-closed storage DTOs:** [storageMonitor.js](../../../src/services/persistence/storageMonitor.js) separates `table`, `book`, and `origin` scopes, preserves dated snapshots while refreshing, deduplicates identical requests, propagates partial/unavailable/stale states without fabricating zeros, and enforces single-use 15 s expiring `planTrim`/`trimIdle` tokens strictly allowlisted to idle Book `recordings`.
- **[POSITIVE] Sound HF1-03 distinction:** [storageMonitor.js](../../../src/services/persistence/storageMonitor.js#L88-L90) now emits `count: null, status: 'unavailable'` for `downloads-running/draft/outcome` before ACC has observed an inventory, while keeping overall `book` summary `status: 'ok'` so `planTrim('book', ['recordings'], epoch)` is not falsely blocked. Once ACC mounts (and stays mounted across ENV switches via `open={!request.closed}`), `observeDownloads` reports exact `0`/`N` counts with `status: 'ok'`.
- **[POSITIVE] Targeted C9 work reduction:** Reusing frozen same-Workspace projections and cached Table maxima removes avoidable churn without speculative architectural rewrites.
- **[DEFERRED QUALIFICATION]** Representative large-library memory plateau, near-quota behavior, and cold-start profiling on Owner-like hardware remain R2 gates.

### R6 — CP07–09 Readiness & UI/UX Boundary
- **[UI/UX] Clear separation achieved:** Remaining visual, layout, wording, and ergonomic work — `P01` Landing simplification/carousel, `P02` Startup placement, `P03` Empty Book presentation, `P05` Table theme harmonisation, `P06`–`P07` Reader status/sidebar grouping, `G5` accessible English Table modals & landmarks, Focus/Segment `U1`–`U5` + remaining `F1`–`F5` copy/readiness polish, and Storage Monitor UI presentation — sits cleanly in CP07–09 without requiring core storage, playback, or navigation redesign.

---

## 3. Disposition of HF1-01 through HF1-04

| ID | Commit | Independent Assessment | Verification Basis | Disposition |
| --- | --- | --- | --- | --- |
| **HF1-01** | `d5613fc` | Sound. Pause-during-`verifyStart` loop protects all 5 production `playStructuredRecording` paths while preserving lease lifetime. | Source review + independent Node behavioral probe on `7932075` (2 verify calls, stale rejected after resume) + `check-engineering-closure.mjs` pass. | **Accepted for CP07–09** (real media pause/resume in CP10/R2) |
| **HF1-02** | `2513101` | Sound. `focusin` closes non-portal listbox when keyboard focus exits `containerRef`, preventing duplicate `'voice'` layer registration. | Source review (`CompactVoiceDropdown.jsx` & `navigationPath.js`). No browser keyboard run in this review. | **Accepted for CP07–09** (verify keyboard Tab/Shift+Tab return in browser during CP07–09/CP10) |
| **HF1-03** | `e290a7b` | Sound. Distinguishes unobserved downloads (`null` / `unavailable`) from empty inventories (`0` / `ok`) without blocking idle recording trim. | Source review + independent Node behavioral probe on `7932075` (unobserved vs observed empty + `planTrim`). | **Accepted for CP07–09** (CP07–09 UI must render `unavailable` rows honestly, not as `0`) |
| **HF1-04** | `7932075` | Sound. `Symbol()` departure token tracks both immutable `state` (drafts) and synchronous `importToken` (`reading`, `preview`, `destination`, `name`) changes across async ENV traversal; sync reconnect/replace paths already consume immediately. | Source review (`BookQaDataManager.jsx`, `departure.js`, `BookProductionHost.jsx`) + `check-engineering-closure.mjs` pass. | **Accepted for CP07–09** (browser delayed-traversal verification in CP10) |

---

## 4. Verification Executed & Explicit Limits

- **Independently executed on `7932075`:**
  1. `node scripts/check-engineering-closure.mjs` — **10/10 PASS** (C1a, C1b, C2, C3, C4, C5, C8a, C8b, C9, C10).
  2. `node scripts/check-book-adaptive-reading.mjs` — **7/7 PASS** (R1-B3 + HF1/HF2 adaptive reading invariants).
  3. Targeted inline Node probes for **HF1-01** (pause injected during `verifyStart`, verifying re-proof on resume and stale rejection) and **HF1-03** (unobserved `downloads-*` rows returning `null`/`unavailable` while preserving `planTrim`, transitioning to `0`/`ok` on `observeDownloads`).
- **Reused prior recorded evidence (not re-executed):** EC-C production build (`d48d416`, 2,139 modules), EC-C Edge browser journeys, Stage 1 compatible recovery rehearsal (`8cd3698` ↔ `ea31ffd`), and Stage 1–3 / Gap Review evidence within their stated limits.
- **Unverified on `7932075` (deferred to CP07–09 / CP10 / R2):** Full `npm run build` after HF1, live browser runs of HF1-02/HF1-04, physical Android/PWA/MediaSession/screen-reader/live-provider tests, Owner's actual origin read-only check (`P03`), and post-EC-C representative large-library memory/recovery qualification.

---

## 5. Engineering Constraints Mandatory During CP07–09

1. **Navigation V2 registration rules:** Register every new or refactored overlay/dialog/menu once through `useNavigationLayer` or `usePresentationOverlayFocus` with a valid parent `kind` in `navigationPath.js`. **Never register two simultaneous open surfaces with the same `kind`** (`resolvePath` maps by `kind`), never add a second `popstate` or direct `history.*` call, and put focus-restoration/clean-close logic inside the `dismiss` callback (because `appNavigation.js` intercepts `Escape` in the capture phase).
2. **Preserve `<MainApp>` & operation ownership:** Do not re-introduce Landing/Home unmounting of `<MainApp>` or unmount hidden `BookAudioControlCenter` / download owners during visual refactors (`P01`, `P05`). Route destructive actions or ENV exits through existing `prepareDeparture` / `requestVisit` boundaries.
3. **Consume `storageMonitor` DTOs strictly read-only:** Display measurement basis, capture time, scope, and row-level `status` (`unavailable`, `partial`, `stale`, `blocked`) honestly — **never coerce `null` / `unavailable` counts (such as unobserved `downloads-*` from HF1-03) to `0`**, never sum `origin` estimates with attributable bytes, never serialize or auto-execute `planTrim` tokens, and never add direct IndexedDB enumeration or cache deletion in UI components.
4. **Preserve protected & deferred boundaries:** Keep 288 px desktop sidebar (hidden by default per `D2`), two-row stable Global Player, Table right-edge scrollbar and virtualization, all five R1-B3 playback combinations, official ProLingo branding, isolated UAT build guards, and pending Owner decisions (`P02` refresh precedence, `P04` starter policy, `D5` retention/crash-atomic restore).
5. **No speculative data/schema/engine changes:** Keep CP07–09 strictly within presentation, accessibility, wording, layout, and approved UX polish; coordinate any overlapping runtime files serially.
