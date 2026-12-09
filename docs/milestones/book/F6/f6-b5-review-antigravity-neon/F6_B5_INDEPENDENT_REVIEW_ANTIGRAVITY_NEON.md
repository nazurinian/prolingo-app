# ProLingo V6 — F6-B5 Independent Reconsideration of the Owner Audio UX Contract

| Metadata | Value |
| --- | --- |
| **Authoring Agent** | Antigravity (Gemini 4 Neon) |
| **Role** | Independent Senior Product Designer, UX Architect & Software Engineer |
| **Date** | 2026-12-09 |
| **Repository / Branch** | `nazurinian/prolingo-app` (local worktree branch `exploration/f6-neon`) |
| **Own Immutable Source Proposal SHA** | `3bef522d2f34308df29230bf85118c3a1b556d76` ([`F6-AUDIO-UX-PROPOSAL-ANTIGRAVITY-NEON.md`](../F6-AUDIO-UX-PROPOSAL-ANTIGRAVITY-NEON.md)) |
| **Owner Audio UX Contract SHA** | `037fe140205f0266c274308a41473cb28123fd9f` (`docs/milestones/book/F6/PROLINGO_V6_F6_B4_OWNER_AUDIO_UX_CONTRACT.md`) |
| **Accepted Runtime Baseline SHA** | `5326e487c93a136e21c10fc1db15f81a38828467` (F6-A accepted) |
| **PC Runtime Test Environment** | Disposable isolated Book QA DB `prolingo_text_library_d3b_qa_f6_b5_neon` on approved loopback origin `http://127.0.0.1:4173`, A2 Mixed Workspace (*A Journey to London*), local fixture TTS mock on `127.0.0.1:3001` (zero paid API calls, zero owner DB access), headless Edge (`1440×900` & `390×844`) with realistic Chrome+Edge mixed browser voice catalog |
| **Independence & Exposure Disclosure** | **Zero exposure** to any other agent's proposal, screenshots, prototype, review, or cross-agent comparison. Only this agent's own proposal (`3bef522`), the Owner Contract extracted directly from `037fe140`, and runtime code at `5326e487` were consulted. |
| **Interactive Simulated Prototype** | [`prototype/prolingo-f6-b5-revised-audio-prototype.html`](./prototype/prolingo-f6-b5-revised-audio-prototype.html) *(Simulated UI mockup only — NOT runtime proof)* |

---

## 1. Executive Conclusion

**Recommendation for Proceeding to F6-B6 Final Design Contract: `CONDITIONAL GO`** *(Design-contract readiness verdict only — NOT a runtime release verdict).*

The Owner Audio UX Contract (`037fe140`) is **architecturally and conceptually stronger than my original proposal (`3bef522`) on its core foundations**: separating the three genuinely distinct voice catalogs (*Live Browser/Device TTS*, *Generation Provider Voices*, and *Verified Saved Recordings*), replacing the Global/Workspace inheritance maze with **Single Voice** vs. **Voice Combination**, keeping **strict `Auto-Match` strict**, supporting **manual Local Audio combination without forcing Preset creation**, supporting **Live-Only and Mixed Presets**, and controlling pre-Stable scope cleanly.

At the same time, **re-testing baseline `5326e487` and auditing its code reveals four critical gaps and UX tensions in the Owner Contract that must be resolved in F6-B6 before implementation begins**:

1. **Split Live vs. Recording Preset Editing (`Audio TTS → Preset` vs. `Audio Download → Preset Editor`) creates a ping-pong trap for Mixed Presets** and risks revision conflicts between two separate edit surfaces. A **single Shared Contextual Preset Editor** (launched from Player / TTS / Download without creating a 5th top-level menu) solves Live-Only, Recording-Based, and Mixed Presets cleanly in one atomic draft with explicit `Update` / `Save As` / `Discard`.
2. **Baseline `bookAudioPackagesV1` (`schemaVersion: 1`) cannot store Live-Only Presets (O11), Mixed Primary Presets (O13), or Unconfigured-Slot fallback separate from strict Auto (O18)** because `validAssignment()` strictly requires an Edge `profile` on every slot. Claiming a thin UI rename gives parity would be false — an additive `bookAudioPackagesV1` recipe extension (or `v2` slot union) plus a dedicated Book QA ordinary-arrangement preference store is required.
3. **`Delete Recording` in Recording Inventory (§6.3) is an architectural trap for pre-Stable scope**: Book QA's staging DB and commit journal are strictly append-only and SHA-256 proof-verified (`bookQaAudioStagingService.js`). Deleting blobs safely requires a brand-new Web-Locked unbind + GC + reference-impact transaction and should be explicitly scoped or deferred past F6-C.
4. **Heavy responsibility inside `Player Settings`** (3 expandable system boxes + manual Local Combination + Book→Sentence missing tree + Preset CRUD + General Playback & Delays) needs a clean two-subview split (`Playback System & Presets` vs. `Playback Behaviour`) plus Mobile Reader chrome reduction (`665 px → ~150 px` from `3bef522`) to remain genuinely intuitive on smartphones.

---

## 2. Original Proposal (`3bef522`) vs. Owner Contract (`037fe140`) Comparison Matrix

| Dimension | My Original Proposal (`3bef522`) | Owner Audio UX Contract (`037fe140`) | Independent Reassessment & Verdict |
| --- | --- | --- | --- |
| **Voice Catalog Model** | Unified dropdown merging Downloaded, Edge Neural, and Browser Live voices per role. | **Three independent catalogs** (Browser/Device Live, Generation Provider, Verified Saved Recordings) sharing a consistent UI picker component. | **Owner is materially better.** My `3bef522` unified dropdown risked mutating generation intent when experimenting on Chrome/Safari. Keep catalogs strictly independent; share only the visual picker pattern. |
| **Primary Mental Model** | Single "Book Voice Cast" backed by `bookAudioPackagesV1` (all roles visible at once). | **Single Voice vs. Voice Combination** across 3 mutually exclusive playback systems (`Browser TTS`, `Local Audio`, `Preset`). | **Owner is materially better.** Casual users get a 2-picker `Single Voice` path without role walls; multi-speaker learners get explicit `Voice Combination` with zero Global/Workspace inheritance maze. |
| **Top-Level Navigation** | 5-tab Audio Studio (`Voices`, `Download`, `Recordings`, `Playback`, `Export`) + calm Reader. | **4 top-level areas** (`Player Settings`, `Audio TTS`, `Audio Download`, `Audio Import & Export`); no 5th top-level Preset Manager. | **Adopt Owner's 4 top-level areas**, *but* keep `3bef522`'s calm Reader & Mobile chrome slimming, and split `Player Settings` internally into `Playback System & Presets` vs. `Playback Behaviour` so it doesn't bloat. |
| **Preset Editing Surface** | All voice/cast editing in one `Voices` tab; presets are named snapshots of that cast. | Latest split: live-preset editing in `Audio TTS → Preset`; recording-preset editing in `Audio Download → Recording-Preset Editor`; Mixed is `OPEN`. | **Hybrid (Shared Contextual Preset Editor) is better than both.** Keeps 4 top-level areas (Owner) AND one atomic editor for Live-Only, Recorded, and Mixed Presets without ping-pong (refining `3bef522`). |
| **Manual Local Audio Without Preset** | Required editing the active Book Voice Cast directly. | Dedicated `Single Voice` & `Voice Combination` tabs inside `Player Settings → Local Audio` with no preset required. | **Owner is materially better.** Lets learners freely audition/combine stored Sonia, Ryan, and Libby profiles before deciding whether to save a named Preset. |
| **Live-Only & Mixed Presets (O11, O13)** | Missed! Assumed `bookAudioPackagesV1` Edge profiles always exist. | Explicit owner requirement: pure Live-Only presets (zero downloads) and Mixed Primary presets (e.g., Sonia saved + Chrome live James + Maisie missing). | **Owner exposed a real blind spot in `3bef522`.** Retain both, while explicitly scoping the required `bookAudioPackages` schema extension in §7. |
| **Fallback & Strict `Auto-Match`** | Proposed softening `Auto` to *"Read with device voice automatically"*. | Preserves all **4 policy families** with **strict `Auto-Match`** kept strict, while adding an explicit policy for unconfigured/empty slots. | **Owner is materially better.** Never silently redefine `Auto` to an arbitrary voice; distinguish strict `Auto` from explicit `Unconfigured Slot` and `Custom TTS` override. |
| **Download Batching & Deduplication** | Supported `+ Extra Voice` cloning scope; missed per-role batching and multi-preset batching. | `Default` supports **Single Voice batch** and **role-specific Combination batch**; `Preset` lands on **multi-preset batch with cross-preset dedup**. | **Owner is materially better** — and baseline `previewGenerationBatch` already supports most of it under the hood! |
| **Download Preview & Recovery UX** | Explicit voice/speaker/pitch breakdown per item, real progress bar, friendly `Retry Missing` CTA, fix `AUDIO_CANCELLED` bug. | Requires verified preview, reuse, missing targets, typed outcomes, retry missing-only, no stale plan confirm. | **Retain `3bef522`'s concrete preview/progress/recovery fixes** inside the Owner's `Audio Download` area. |
| **Reader & Mobile Polish** | Slimmed Mobile Reader chrome (`665 px → ~150 px`), fixed stale `Sonia` badges, re-enabled sentence `Voice` cue, removed broken priority duplicate. | Preserves F6-A Reader/Global Player fixes; demands clean mobile expanding details, no overflow/scroll lock, no stale badges (O21, O23). | **Retain `3bef522`'s Reader & Mobile fixes** — essential so ordinary users actually see book content on Mobile and accurate speaker voices in Reader. |
| **Pre-Stable Scope Discipline** | Proposed Library Cast Templates, 1-Step Complete Bundle, and Background Download Queue. | **Explicitly defers** new Complete Bundle, cross-book templates, background queue, local AI engines, and Import/Export redesign out of mandatory pre-Stable scope. | **Owner is materially better for Stable delivery.** Defer templates, 1-step bundle, and background queue cleanly to post-Stable so F6-C ships safely. |

---

## 3. Actual Baseline Observations & Evidence (`5326e487`)

All live tests below were executed on the owner's PC against baseline `5326e487` in a fresh disposable Book QA database (`prolingo_text_library_d3b_qa_f6_b5_neon`, approved loopback origin `http://127.0.0.1:4173`), using A2 *A Journey to London*, local fixture MP3 audio (`127.0.0.1:3001`), and a realistic **Chrome + Edge mixed browser voice catalog** (`Google US English`, `Google UK English Male`, `Google Bahasa Indonesia`, local `Microsoft David`, plus `Microsoft Sonia Online (Natural)`). **No personal data and no paid TTS APIs were touched.**

> **Explicit Epistemic Distinction:** Every entry below separates **(1) Observed Baseline Behaviour**, **(2) Proposed Future Behaviour**, **(3) Simulated Prototype Behaviour**, and **(4) Required Engineering Changes**.

### 3.1 Cross-Browser Catalog & Strict Auto-Match (`O04`, `O17`)
- **Observed Baseline (`evidence/b5-03`, `b5-04`):**
  - Browser live voice dropdowns display flat locale strings (`Google UK English Male · UK`, `Sonia · Natural · UK`, `David · US`) with **no browser/platform readout and no engine grouping** (`Browser Speech` vs. `OS System`).
  - When creating `Cast A British` from current settings with `Auto-pair installed Browser voices` checked, strict matching paired **only** `Microsoft Sonia Online (Natural)` (`localService: false` → `Usable TTS: 19` for Narrator + Emma EN), while all Chrome/local voices (`Google UK English Male`, `Google Bahasa Indonesia`, `Microsoft David`) stayed unmatched (`Unavailable TTS: 55`), leaving 55/74 lines silent under default `Auto`.
  - **Positive baseline capability observed (`b5-04`):** Package coverage already offers **`Missing w/o Usable TTS (55)`** alongside `Complete Missing (74)`.
- **Proposed Future / Simulated Prototype (`b5-mockup-01`, `b5-mockup-04`):** Truthful browser/engine inventory readout in `Player Settings → Browser TTS` (read-only) and engine-grouped pickers in `Audio TTS`; strict `Auto` stays strict while unavailable cross-browser saved intent is preserved and visibly flagged (`⚠ Unavailable on Chrome`).
- **Required Engineering Changes:** Add truthful browser/platform + `localService`/heuristic grouping metadata presentation in `Audio TTS` & `Player Settings → Browser TTS` (never faking provider detection where Web Speech API omits it).

### 3.2 Empty Preset List, Incomplete Blank Draft, and Live-Only / Mixed Preset Blockers (`O10`, `O11`, `O12`, `O13`, `O18`)
- **Observed Baseline (`evidence/b5-01`, `b5-07`, `b5-08`):**
  - Empty state (`b5-01`) correctly shows zero fictional presets (`No Audio Packages in this Workspace yet`), though leaking `"Standard A4 Book audio settings"`.
  - Clicking `+ Empty Recipe` creates `Blank Draft Test` with 74/74 `Unassigned` slots (`b5-07`). **Two baseline defects observed:** (a) the summary table renders `Unassigned` next to a misleading `Complete` action/badge on every role, and (b) **`Set Active for Playback` is enabled** on a 100% unassigned recipe (`Unavailable TTS: 74`), causing silent playback if activated under default `Auto`.
  - Entering `Edit Package` on `Blank Draft Test` (`b5-08`) proves that **when `Primary Recording Voice` is `— Unassigned —`, no Browser Live Voice picker appears at all** — confirmed in `bookQaAudioPackageDomain.js:41-49`, which strictly requires an Edge `profile` (`exact(assignment.profile, ...)`) and `browser.providerVoiceId === profile.voiceId`. Thus **Live-Only Presets (O11) and Mixed Primary Presets (O13) are structurally impossible in baseline `5326e487`**.
  - Inside `Edit Package`, only **`Save Recipe`** and **`Discard`** exist — there is **no `Save As` action** on a dirty draft (`O14`).
- **Proposed Future / Simulated Prototype (`b5-mockup-03`, `b5-mockup-05`):** Clean empty state; Shared Contextual Preset Editor allowing per-slot `Recorded` / `Live` / `Not Configured`; explicit `Update` vs. `Save As` vs. `Discard`; activation warning + explicit unconfigured-slot fallback on incomplete drafts.
- **Required Engineering Changes:** Additive recipe slot extension in `bookQaAudioPackageDomain.js` + `bookPortablePackageDomain.js` + `resolveBookPackageSlot()`, plus `Save As` command invoking `action: 'create'` with a new UUID from current draft state.

### 3.3 1-Clip Partial Profile & Misleading `NEEDS ATTENTION: stale / corrupt / repair` Defect (`O05`, `O18`)
- **Observed Baseline (`evidence/b5-05`):**
  - After downloading **1 single sentence** (`Card 1 Sentence 1`) in `Aria (en-US) · +15% / +6 Hz` plus all 37 EN sentences in `Sonia (en-GB) · Default render`:
    - **Works:** Baseline `Recordings` DOES list `Aria (en-US) · +15% / +6 Hz` as `Split: 1/37 Sentences ready · Full Cards: 0/4 ready` (proving 1-clip partial profiles are already discovered!).
    - **Gap:** Users cannot expand `Aria` to see *which* 1 sentence exists or *which* 36 are missing, cannot listen to a sample clip, and cannot click a prefilled missing-only download link.
    - **Confirmed Live Defect (`b5-05`):** Because `Cast A British` expects Ryan (12) + Libby (6) while Sonia (18) is stored for those slots, the top orange card falsely screams **`NEEDS ATTENTION: 18 stale / corrupt / repair`** even though **zero bytes are stale or corrupt**!
- **Proposed Future / Simulated Prototype (`b5-mockup-02`, `b5-mockup-06`):** Separate `Missing (Intended Voice)`, `Other Stored Profile Exists`, `Unconfigured Slot`, `Unavailable Browser Voice`, and true `Corrupt / Repair Required` (`0` in this case!); expandable `Book → Card → Section/Turn → Sentence` tree with prefilled `Open Missing Scope in Audio Download →`; `▶ Sample` playback via `connection.audio.readRuntime(entry)`.
- **Required Engineering Changes:** Reclassify `other-profile` separately from `stale / corrupt / repair` in `BookQaAudioLibrarySection` coverage aggregation; add hierarchical missing-tree presentation over existing `verifyBookRecordedProfileCatalog()` + `verifyBookAudioCoverage()` outputs; wire audition `<audio>` helper to `readRuntime()`.

### 3.4 Multi-Preset Batch & Role-Specific Batching (`O08`, `O16`) & Active Package Deletion (`O20`)
- **Observed Baseline (`evidence/b5-06`, `b5-09`):**
  - Opening `Generate Audio` from `Cast A British` (`b5-09`) pins a single package (`Captured Audio Package: Cast A British (rev #1)`). There is **no multi-preset selection UI** (O16), and `+ Add Variant` clones the entire `Target Scope` rather than letting users add Libby **only** to `James` inside a Whole-Book Combination batch (O08).
  - Deleting active `Cast A British` (`b5-06`) shows a strong safety confirmation (*"Stored audio recordings are never deleted. Active playback will clear to no-package A4 defaults."*) — good safety semantics, though leaking `"A4"` jargon.
- **Proposed Future / Simulated Prototype (`b5-mockup-06`):** `Audio Download → Preset` lands on multi-preset checkboxes with cross-preset dedup preview (`80 missing refs → 67 unique new clips, 13 shared deduped`); `Audio Download → Default → Voice Combination` supports per-role variant additions without duplicating other roles.
- **Required Engineering Changes:** Reuse existing `previewGenerationBatch` / `executeGenerationBatch` (`bookQaAudioSessionService.js:482-543`, which already accepts per-job `scope` & `packageContext` and deduplicates at execution via `checkReplannedJob`!); add pure preview-time unique-fingerprint dedup aggregation and handle >8 job batches cleanly.

| Baseline Evidence: Chrome Auto-Match (`55 Unavailable TTS`) | Baseline Evidence: 1-Clip Partial Aria + False `18 Corrupt/Stale` |
| :---: | :---: |
| ![Baseline Chrome Auto-Match](./evidence/b5-04-cast-a-active-coverage.png) | ![Baseline 1-Clip Partial & False Corrupt](./evidence/b5-05-partial-1clip-vs-complete.png) |

| Baseline Evidence: Blank Recipe Cannot Assign Live-Only Voice | Baseline Evidence: Single-Preset Only Generate Modal |
| :---: | :---: |
| ![Baseline Blank Recipe Edit](./evidence/b5-08-blank-draft-edit.png) | ![Baseline Single-Preset Download](./evidence/b5-09-gen-single-preset-only.png) |

---

## 4. Advantages & Weaknesses of the Owner Design (`037fe140`)

### 4.1 Genuine Advantages Worth Adopting Fully
1. **Strict Separation of Three Real Catalogs** (`Live TTS`, `Generation Provider`, `Verified Saved Recordings`) eliminates cross-browser lies and accidental intent mutation on Chrome, Safari, iOS, and Android.
2. **Single Voice vs. Voice Combination** is vastly clearer to ordinary learners than `Global / Workspace / Custom` inheritance cascades.
3. **Read-Only Expandable System Boxes in Player Settings** let users inspect inactive systems and presets safely without accidentally triggering playback switches or downloads.
4. **Manual Local Audio (`Single Voice` & `Voice Combination`) Directly in Player** respects real experimentation workflows before committing to a named Preset.
5. **Clear Separation of `Edit` vs. `Override` vs. `Download` vs. `Activate`** (with explicit `Update` / `Save As` / `Discard`) eliminates the baseline's chaotic side effects.
6. **Clean Pre-Stable Scope Boundary** protects Stable delivery by keeping Import/Export preservation intact and deferring local AI engines, complete bundles, and cross-book templates.

### 4.2 Confirmed Weaknesses, Duplication Risks & Technical Friction (Constructive Disagreements)

| # | Weakness in Owner Contract (`037fe140`) | Concrete User Journey / Engineering Impact | Recommended Fix |
| - | --- | --- | --- |
| **W1** | **Split Live vs. Recording Preset Editors (`Audio TTS → Preset` vs. `Audio Download → Recording-Preset Editor`)** | A user creating or editing the owner's own Mixed Preset (`O13`: Sonia saved + Chrome live James + Maisie missing) must jump between `Audio TTS` and `Audio Download`, facing two separate drafts, unclear `Save As`/`Update` boundaries, and a contradiction with §7 (*"Preset is a playback intent, not a generation task"*). Even for Recorded Presets, `Audio Download → Preset` gets overloaded with two conflicting modes: read-only download selection vs. voice editing. | Replace split preset editors with **ONE Shared Contextual Preset Editor** (opened from Player / TTS / Download; NOT a 5th top-level menu). Reuse the exact same Live picker & Recorded picker components inside one atomic draft & revision fence. |
| **W2** | **`Player Settings` Vertical Bloat (Especially on Mobile `390×844`)** | Putting 3 expandable system boxes + manual Local Combination editor + Book→Card→Section→Turn→Sentence missing tree + Preset CRUD/Override cards + General Playback (`Sequence`, `Repeat`, `Full/Split`, `Titles`, `Per-Action`, `7 Delays`) + Local Listening Speed into one `Player Settings` screen creates severe vertical scroll fatigue on Mobile. | Keep `Player Settings` as Area #1, split cleanly into **2 internal sub-tabs**: `Playback System & Presets` and `Playback Behaviour`, with drill-down sheets on Mobile for Local Combination and Detailed Missing Tree. |
| **W3** | **Hidden Cross-Coupling of Independently Stored Ordinary `Single` vs. `Combination` TTS** | If a user's active `Audio TTS` is `Voice Combination`, but `Player → Local Audio → Single Voice` reads their *inactive* saved `TTS Single Voice` for fallback (§4.2, §8), users can be surprised by an unexpected voice unless explicitly told *which* saved TTS slot is bound. | Keep both saved independently (good for switching without data loss!), **AND** always render the exact resolved fallback voice + origin pill (`Reads TTS Single Voice: Google US (Available) · [Change in Audio TTS]`) right inside the Local override card. |
| **W4** | **Baseline Cannot Persist Ordinary `Single`/`Combination` in Book QA or Live/Mixed Presets Without Targeted Persistence Work** | `bookQaGlobalAudioDomain.js` is currently **session-only in memory** (lost on page reload!), and `bookAudioPackagesV1` forbids slots without an Edge `profile`. Treating the redesign as a pure presentation adapter over A4 will silently fail `O03`, `O11`, `O13`, and `O18`. | Introduce (a) a tiny Web-Locked library-scoped `bookQaOrdinaryAudioPreferences` store (mirroring `bookQaPackagePlaybackPreferences.js`) and (b) an additive slot schema extension for `bookAudioPackages` (see §7). |
| **W5** | **`Delete Recording` in Inventory (§6.3) Is High-Risk Against Book QA's Append-Only Proof Model** | `bookQaAudioStagingService.js` has no delete API; deleting a blob without atomically unbinding all Text references + checking cross-preset impact triggers `AUDIO_REPAIR_BYTES_REQUIRED` / `AUDIO_RECONCILIATION_REQUIRED`. | **Keep `▶ Sample` audition in F6-C** (low risk via existing `readRuntime()`), and **defer `Delete Recording` to a dedicated atomic GC slice** (or post-Stable) unless the owner explicitly authorizes the extra two-phase unbind/GC engineering scope. |

---

## 5. Revised Recommendation (Best of Owner Contract + Retained `3bef522` Strengths)

Our revised architecture **honors every core MUST of the Owner Contract** while resolving Open Questions #1–#9 cleanly and preserving `3bef522`'s Reader, Mobile, and Preview clarity:

### Explicit Departures From Tentative Owner Directions (With Rationale)
1. **Departure #1 (Resolves Open Q1):** Instead of splitting Preset editing across `Audio TTS → Preset` and `Audio Download → Recording-Preset Editor`, use **one Shared Contextual Preset Editor** (a modal/drawer context — **NOT** a 5th top-level menu!). *Why:* One atomic draft, one revision fence, zero ping-pong for Mixed Presets (`O13`), keeps `Audio TTS` purely about live speech and `Audio Download` purely about downloading & verified recordings. *(If the owner strictly prefers keeping pure-live editing reachable from `Audio TTS`, a contextual `"Edit Live Preset… ↗"` link opens the exact same Shared Contextual Preset Editor pre-filtered to live presets — zero duplicate editor code or competing stores!)*
2. **Departure #2 (Refines §4):** Split `Player Settings` internally into **`Playback System & Presets`** and **`Playback Behaviour`** so the 3 expandable system cards remain immediately scannable on Desktop and `390×844` Mobile.
3. **Departure #3 (Refines §6.3):** Ship **`▶ Sample` audition** in F6-C (trivial via `readRuntime`), but **do not bundle `Delete Recording`** into the initial F6-C UX patch unless explicitly authorized as a separate proof-safe GC milestone (see §7.4).

### Core Design Principles Retained & Unified
- **4 Top-Level Areas Only:** `1. Player Settings`, `2. Audio TTS`, `3. Audio Download`, `4. Audio Import & Export`.
- **Consistent Source & Engine Language:** Purple (`🟣 Live TTS`) + explicit engine (`Chrome Browser Speech`, `OS System`, reserved `Future Local AI`); Green (`🟢 Saved Local Audio`) + explicit engine (`Edge Neural`, reserved `Future Local AI`); Mixed shows both; never color-only.
- **Calm Reader + Accurate Provenance (`3bef522` retained):** Fix stale `Sonia` badges in Conversation Reader, slim Mobile Reader header chrome (`665 px → ~150 px`), preserve the Global Player bar's live actual-source readout (`Local Audio` vs. `Browser TTS`) and uninterrupted cross-book playback.

---

## 6. Complete Menu Hierarchy, Visual Designs & User Journeys

### 6.1 Complete Revised Menu Hierarchy

```text
Book Workspace Reader (Calm Reading Surface + Global Bottom Player)
├── Reader Top Bar: Book Picker · Classic/Shared · Play All · [Audio] button (opens 4-Area Book Audio Hub)
├── Reader Cards & Units: Accurate resolved voice badges · Inline Ready/Partial/Live cues · Contextual links (no inline download execution)
└── Global Bottom Player: Actual Playing Voice + Actual Source (🟣 Live / 🟢 Local) · Speed · Scrubber · Return to Playing · Details

Book Audio Hub (4 Top-Level Areas — NO 5th Top-Level Preset Manager)
├── 1. Player Settings (Information, Active Playback Selection & General Behaviour Hub)
│   ├── Subview A: Playback System & Presets
│   │   ├── [Box 1] Browser TTS (🟣 Live · Expandable Read-Only · Engine/Voice Inventory · Link → Audio TTS)
│   │   ├── [Box 2] Local Audio (🟢 Saved · Expandable · Local Speed Multiplier)
│   │   │   ├── Tab: Single Voice (EN & ID large profile pickers; lists 1-clip partials truthfully)
│   │   │   ├── Tab: Voice Combination (Clickable Top Overview → Role/Channel verified profile pickers; no preset needed)
│   │   │   ├── Expandable Missing Tree (Book → Card → Section/Turn → Sentence; Ready/Composable/Missing/Unconfigured/Corrupt)
│   │   │   ├── Contextual Link → Audio Download (prefilled exact profiles + missing scope; never auto-starts)
│   │   │   └── Missing-Audio Override Card (Single → TTS Single; Combination → TTS Combination; explicit target + availability)
│   │   └── [Box 3] Preset (Expandable Read-Only List · Empty State · Active Indicator · Activate)
│   │       ├── Metadata CRUD: Create · Rename · Duplicate · Delete (safe fallback; never deletes shared audio)
│   │       ├── Explicit Playback Override Strip (temporary live/alt substitution; preferred voice & download target unchanged)
│   │       ├── Contextual Link → Edit Configuration (opens Shared Contextual Preset Editor pinned to ID + rev)
│   │       └── Contextual Link → Audio Download → Preset (prefilled preset ID + rev; hidden/disabled for Pure Live)
│   └── Subview B: Playback Behaviour (Consolidated Book Player Settings — NO legacy broken priority duplicate!)
│       ├── Sequence (EN/ID/EN→ID/ID→EN) · Order · Repeat · Full vs Split (Paragraph / Conversation)
│       ├── Title & Heading Show/Read · Reader Interaction (Tap to Play, Continue, Follow)
│       └── Advanced: Per-Action Profiles (Sentence / Card / Unit / From Here) · 7 Step Delays
│
├── 2. Audio TTS (Ordinary Live Configuration Only — Independent of Downloads & Presets)
│   ├── Arrangement: Single Voice | Voice Combination (saved independently; switching preserves both)
│   ├── Engine Filter: All Live Engines | Browser Speech | OS System | (Future Local AI slot)
│   ├── Clickable Top Overview Table (Role · EN Live · ID Live · Speed/Pitch · Device Availability)
│   ├── Collapsible Role Editors (Title & Headings → Narrator [Split/Full] → Speakers → Card/Sentence Exceptions)
│   └── Explicit Transitions: "Copy Compatible Voice to Download…" · "Save Copy as Live Preset…" · "Edit Live Preset… ↗"
│
├── 3. Audio Download (Always Accessible · Independent of Active Playback)
│   ├── Tab A: Default (Direct Download Job)
│   │   ├── Single Voice Batch (N independent voices over chosen scope — not playback cycling)
│   │   ├── Voice Combination Batch (Role-specific variants, e.g., add Libby ONLY to James; Narrator stays 1× Sonia)
│   │   ├── Engine · Language · Scope (Book/Role/Card/Unit/Sentence/Title/Headings) · Representations (Full vs Split)
│   │   ├── Explicit "Copy Compatible TTS Voice" helper · Explicit "Save Batch as Preset…" (requires choosing 1 Primary + optional Backups)
│   │   └── Verified Preview (Voice/Speaker/Pitch per row, Reuse vs New, Progress Bar, Cancel, Retry Missing Only)
│   ├── Tab B: Preset (Default Landing = Select 1..N Saved Presets — Read-Only Voices!)
│   │   ├── Multi-Preset Checkboxes (Pure Live shown informational/disabled; Mixed counts recording slots only; Complete = no-op)
│   │   ├── Cross-Preset Deduplicated Preview (Missing Preset Refs vs Unique New Clips vs Reused vs Composed)
│   │   └── Explicit "Edit Preset Configuration →" link (never edits inline during download selection)
│   └── Tab C: Recording Inventory (Shared Verified Library — Zero Copied Bytes)
│       ├── Book Offline Readiness Matrix (Sentences · Full Paragraphs · Full Conversations · Sections/Turns · Titles/Headings)
│       ├── Voice+Tone Grouped Cards (Role-aware progress + Book coverage · Non-truncated Rate/Pitch chips · No `prolingo-full-v1` splits)
│       └── Actions: ▶ Sample (exact stored clip) · Expand Exact Missing Scope · Open Missing-Only Download
│
├── 4. Audio Import & Export (Preserved Working Capabilities — Redesign Deferred per §0/§10)
│   ├── Portable Audio Backup & Restore (Audio Packages + Audio / Audio Files Only · Inactive Import · Verified Lineage)
│   ├── External Listening Audio Export (Phone / Car / MP3 Folders · Human-readable profile labels replacing raw fingerprint strings)
│   └── Link to Book Data JSON Transfer (clearly documented separation)
│
└── [Contextual Drawer/Modal — NOT a 5th Main Menu] Shared Contextual Preset Editor
    ├── Opened from: Player → Create/Edit Preset | Audio TTS → Save/Edit Live Preset | Audio Download → Save Batch / Edit Preset
    ├── Preset Name · Arrangement (Single | Combination) · Inferred Type Badge (Live-Only | Recorded | Mixed) · Fallback Policy
    ├── Clickable Top Overview Table → Collapsible Role Editors (each role picks Primary: 🟢 Recorded | 🟣 Live | Unconfigured)
    │   └── Reuses exact Audio TTS Live Picker for Live slots & Generation/Verified Picker for Recorded slots
    └── Explicit Commit Bar: [Discard Changes] · [Save As New Preset…] · [Update "<Name>" (rev #N → #N+1)] (never activates or downloads!)
```

### 6.2 Visual Mockups (Desktop & Mobile — Explicitly Labeled Simulated Prototypes)

> **Notice:** All visuals below are **simulated UI prototypes** illustrating the proposed F6-B5 design direction and do not represent implemented runtime features. Interactive HTML prototype: [`prototype/prolingo-f6-b5-revised-audio-prototype.html`](./prototype/prolingo-f6-b5-revised-audio-prototype.html).

#### 1. Player Settings Hub — 3 Independently Expandable Systems & Truthful Engine/Source Distinctions (`O01`, `O04`, `O24`)
![Simulated Desktop Player Hub](./mockups/b5-mockup-01-player-hub-expandable.png)

#### 2. Local Audio Manual Selection (`1-Clip Partial` + `Combination`), Detailed Missing Tree & Prefilled Download Link (`O05`, `O06`, `O07`, `O18`)
![Simulated Desktop Local Audio & Missing Tree](./mockups/b5-mockup-02-local-audio-missing-tree.png)

#### 3. Presets — Empty State, Live/Recorded/Mixed Switching, Metadata CRUD & Explicit Edit vs. Override (`O10`, `O11`, `O14`, `O15`, `O20`)
![Simulated Desktop Presets Empty, Switching & Edit vs Override](./mockups/b5-mockup-03-presets-empty-switching-override.png)

#### 4. Audio TTS — Clickable Overview Linked to Lower Hierarchical Editor & Cross-Browser Unavailable Intent (`O02`, `O03`, `O04`)
![Simulated Desktop Audio TTS Clickable Overview](./mockups/b5-mockup-04-audio-tts-clickable-overview.png)

#### 5. Shared Contextual Preset Editor — Live-Only, Recorded & Mixed Primary Creation + `Save As` vs. `Update` (`O11`, `O12`, `O13`, `O14`, `O17`)
![Simulated Desktop Shared Preset Editor](./mockups/b5-mockup-05-shared-preset-editor-mixed-saveas.png)

#### 6. Audio Download — Multi-Preset Cross-Dedup Batch, Role-Specific Combination Batch (`O08`, `O16`, `O25`) & Shared Recording Inventory
![Simulated Desktop Audio Download Batch & Dedup](./mockups/b5-mockup-06-audio-download-batch-dedup.png)

#### 7. Mobile (`390 × 844`) — Expandable Player Boxes, Mixed Preset Editor (`Update` vs. `Save As`) & Multi-Preset Download (`O23`)
![Simulated Mobile 390px Layouts](./mockups/b5-mockup-07-mobile-390-layouts.png)

### 6.3 Key End-to-End User Journeys (Covering Scenarios `O01–O25`)

1. **Inspecting Systems Safely Without Disrupting Playback (`O01`, `O21`):** User opens `Player Settings` while `London Commute Mix` plays in the background. User expands `Browser TTS` (sees Chrome 4 detected voices, `Inactive · Inspecting Only`) and `Local Audio` (sees `19/74 Ready`) — active transport and playing voice remain completely untouched.
2. **Configuring Ordinary Live TTS & Switching Single ↔ Combination (`O02`, `O03`, `O04`):** In `Audio TTS → Default`, user configures `Single Voice` (Google US / Google ID), then switches to `Voice Combination`, clicks `3. James` in the top overview table, and immediately edits James's lower card (`Google UK English Male`, `-5%` pitch) without re-selecting James. Switching back to `Single Voice` preserves both arrangements; opening on Safari preserves Chrome voice intent as `⚠ Unavailable on Safari` instead of silently replacing it.
3. **Experimenting With Partial Local Audio & Navigating to Download (`O05`, `O06`, `O07`):** In `Player Settings → Local Audio`, user picks `Aria +15%/+6Hz (1/13 verified · Partial)` for Narrator and `Ryan (12/12 Ready)` for James without creating a preset. Expanding the missing tree shows Card 1 S1 Ready and S2–S8 Missing (`0` corrupt!). Clicking `Open Missing Scope in Audio Download →` navigates to `Audio Download → Default` prefilled with `Aria +15%/+6Hz` and the exact 12 missing sentences — user confirms before any network call starts.
4. **Role-Specific Combination Batch & Safe Save-As-Preset (`O08`, `O09`, `O25`):** In `Audio Download → Default → Voice Combination`, user keeps Narrator = `Sonia (1×)` and clicks `+ Add Variant to James` to add `Libby` alongside `Ryan` ONLY for James. Preview shows `Sonia` reused (0 new), `Ryan` (12 new), `Libby` (12 new for James only). Clicking `Save Batch as Preset…` opens the Shared Contextual Preset Editor with a clear prompt to choose **1 Primary** voice for James (`Ryan`) and optionally place `Libby` into `Alternative Local` backups.
5. **Creating Live-Only, Recorded & Mixed Presets Without Downloads (`O10`, `O11`, `O12`, `O13`, `O17`):** From empty Preset list, user clicks `+ Create Preset`. For a Live-Only preset (`Chrome Instant Study`), user clicks `Quick Set: All Live-Only`, assigns Chrome voices, saves (zero download prompts; in `Audio Download → Preset` it displays `Live-only · Not downloadable`, and never auto-converts even if Sonia matches Edge). For a Mixed preset (`London Commute Mix`), user sets Narrator = `🟢 Recorded (Sonia)`, James = `🟣 Live (Google UK Male)`, Emma = `🟢 Recorded (Maisie, not yet downloaded)` and clicks `Save` — returning to Player inactive until explicitly activated.
6. **Edit (`Update` / `Save As` / `Discard`) vs. Temporary `Override` & Safe Return (`O14`, `O15`):** On active `British Cast`, James (`Ryan`) isn't downloaded yet. User sets a **Playback Override** to `Google UK English Male (Chrome Live)` in Player Settings — preferred `Ryan` and Download targets stay untouched. Later, user downloads `Ryan` via `Audio Download → Preset`; at the next safe playback step boundary (never mid-sentence!), playback seamlessly transitions to `Local Audio · Ryan (UK)` and clears the temporary missing-audio override. Separately, clicking `Edit Configuration` changes `Ryan` → `Sonia` in draft; user chooses `Save As New Preset` (creating `All-Sonia Cast` without altering `British Cast`), `Update` (bumping `rev #1 → #2`), or `Discard`.
7. **Multi-Preset Deduplicated Download (`O16`):** In `Audio Download → Preset`, user checks `British Cast` (55 missing refs) and `London Commute Mix` (25 missing refs; 12 live slots excluded). Preview calculates `80 missing refs → 67 unique new clips (13 shared Gadis ID Narrator clips deduplicated)`.

---

## 7. Engineering Feasibility, Compatibility & Required Changes

### 7.1 Reuse vs. New Engineering Map (Grounded in Baseline `5326e487`)

| Capability / Requirement | Existing Baseline Code | Reuse vs. Required Change | Backwards Compatibility Assessment |
| --- | --- | --- | --- |
| **Multi-Preset Batch & Role-Specific Batch Execution (`O08`, `O16`)** | `bookQaAudioSessionService.js:482-646` (`previewGenerationBatch`, `executeGenerationBatch`, `checkReplannedJob`) | **High Reuse + Targeted UI/Preview Delta.** Engine already supports per-job `scope` & `packageContext` and replans/reuses committed clips across sequential jobs. **Needed:** (a) preview-time cross-job unique fingerprint dedup summary; (b) allow >8 job batches (or chunked batch plans); (c) UI for multi-preset selection & per-role variants. | **100% compatible** with existing RF identity, staging DB, and commit journals. |
| **Sample Audition of Stored Clips (§6.3)** | `bookQaAudioSessionService.js:1046` (`readRuntime(entry, { withUrl: true })`) | **High Reuse.** Verified byte readback + managed Blob URL lifecycle already exists. **Needed:** lightweight isolated `<audio>` audition controller (pauses/yields cleanly to main playback). | **100% compatible**; zero storage change. |
| **Detailed Missing Tree & True Status Classification (`O05`, `O18`)** | `bookQaAudioCoverageService.js:53-215` (`verifyBookAudioCoverage` + `verifyBookRecordedProfileCatalog`) | **Presentation + Selector Refactor.** Both services already return per-slot status (`ready`, `missing`, `other-profile`, `stale`, `corrupt`, `unverified-composition`, `no-content`) and Unit eligibility. **Needed:** stop lumping `other-profile` into `NEEDS ATTENTION: stale / corrupt / repair`; build Book→Card→Unit→Sentence tree presenter; group `derivationVersion: 'prolingo-full-v1'` visually under the parent Voice+Tone card. | **100% compatible** with existing coverage services. |
| **Live-Only Presets (`O11`), Mixed Primary Presets (`O13`) & Unconfigured-Slot Policy (`O18`)** | `bookQaAudioPackageDomain.js:41-90` (`validAssignment`, `validateRecipe`), `:239-274` (`resolveBookPackageSlot`), `bookPortablePackageDomain.js` | **Genuine Additive Schema + Resolver Change Required.** Today `validAssignment` strictly demands `exact(assignment.profile)` (Edge recording) and `browser.providerVoiceId === profile.voiceId`. **Needed:** additive `bookAudioPackagesV1` slot extension (or `schemaVersion: 2` read/write support keeping `v1` fully readable): allow `{ preferredSource: 'recorded' | 'live', profile?, live?: { identity, rate?, pitch? }, browser?, alternatives?, policy? }` and explicit `unassignedPolicy` (`'ordinary-tts-combination' | 'custom-tts' | 'skip'`) separate from strict `'auto'`. Update `planBookGenerateMissing` to emit `action: 'none', reason: 'live-only'` for `preferredSource: 'live'` slots. | **Forward/backward caution (Honest):** Existing `v1` recorded recipes read & run 100% unchanged. **However**, older code at `5326e487` will reject `live`-primary recipes via `validateRecipe` if downgraded — Portable Package companion should bump `schemaVersion` (or stamp optional `livePrimary` capability) so older builds fail closed cleanly rather than silently stripping live roles. |
| **Ordinary `Single Voice` & `Voice Combination` Persistence (`O02`, `O03`, `O05`, `O06`)** | `bookQaGlobalAudioDomain.js` (session-only in memory!), `bookQaAudioOverrideDomain.js` (`bookBodyAudioProfilesV1`), `bookQaPackagePlaybackPreferences.js` | **New Book-Scoped Preference Store Required.** Do **NOT** claim a thin UI rename over A4 achieves parity: A4 Global settings do not persist across refresh in Book QA, and A4 has no distinct `Single` vs. `Combination` storage for Browser TTS or Local Audio. **Needed:** Web-Locked library-scoped store (`prolingo-book-audio-prefs-v1:[library, uid]`, mirroring `bookQaPackagePlaybackPreferences.js` with `navigator.locks` + `storage` cross-tab listener!) storing `{ activeSystem: 'tts' | 'local' | 'preset', ttsMode: 'single' | 'combination', localMode: 'single' | 'combination', singleTts, singleLocal, ... }` while projecting Workspace `Combination` cleanly over `bookBodyAudioProfilesV1`. | **Safe & isolated:** Zero writes to canonical v1 `localStorage`; A4 `bookBodyAudioProfilesV1` metadata remains readable via compatibility projection on first load. |
| **Playback System Switching Without `tts-only` Speed/Package Padlock (`O20`)** | `bookQaPackagePlaybackPreferences.js:163, 182`, `bookQaAudioPackageDomain.js:178-183` | **Small Resolver & Preference Simplification.** Moving `Browser TTS` to its own top-level mutually exclusive playback system removes the need for `source: 'tts-only'` inside a Package to lock `packageId` and `localSpeed`! Inside a Preset, `localSpeed` applies to recorded clips and `liveSpeed` applies to live steps independently. | **Clean simplification**; preserves existing `packageId` retention when switching to `Browser TTS` and back to `Preset`. |
| **Override Lifecycle & Safe Boundary Transitions (`O14`, `O15`)** | `App.jsx` playback loop, `bookQaPackagePlaybackPreferences.js`, `textStructuredAudioRuntimeService.js` | **Targeted Runtime Policy Addition.** Store active overrides in playback preferences (`overrides[]` with `targetKey`, `kind: 'missing-until-ready' | 'manual'`, `substitute`). Playback captures step resolution on step start (`canStart` / `playbackSessionRef`), never switching mid-sentence; on the **next step** after `coverageRevision` increments and exact recording verifies `ready`, `missing-until-ready` override auto-yields to exact Local Audio and updates Now Playing truthfully. | **Preserves captured-owner playback rules** and cross-book background playback. |
| **Delete Recording in Inventory (§6.3)** | `bookQaAudioStagingService.js` (append-only, no delete API), `bookQaAudioSessionService.js` (strict proof verification) | **Deeper Architectural Work (Recommended Deferral from F6-C).** Safe deletion requires Web-Locked cross-preset impact scan + atomic Text reference unbinding + journal receipt update + IndexedDB blob removal so `recover()` never triggers `AUDIO_RECONCILIATION_REQUIRED`. | **High regression risk if rushed** — explicitly isolate as a post-F6-C atomic contract if owner wants deletion before Stable. |
| **Reader Badges, Sentence Button & Broken Priority Cleanup (`O21`)** | `TextStructuredPlayer.jsx:575-618`, `TextStructuredPlaybackControls.jsx:56-86`, `BookQaGenerateModal.jsx:46` | **Low-Risk Targeted Fixes.** Resolve actual effective voice (from active system: TTS / Local / Preset) on Conversation Reader rows; replace disabled `"unavailable in A1a"` button with contextual voice info/jump; remove broken legacy `Local recording priority` panel from `Book Player Settings`; fix `AUDIO_CANCELLED` green-checkmark state. | **100% compatible**; zero data change. |

### 7.2 Cross-Tab, Refresh, Stale-Draft & Import/Export Safety
- **Web Locks & Cross-Tab Sync:** All new ordinary playback/system preferences MUST use the exact `navigator.locks.request(key, { mode: 'exclusive' })` + `window.addEventListener('storage', ...)` + memory-fallback pattern already proven in `bookQaPackagePlaybackPreferences.js`.
- **Revision Fences on `Update` vs. `Save As`:** `Update` MUST pass `expectedRecipeRevision` to `updateBookAudioPackageMetadata` so concurrent edits in another tab fail closed with `STALE_AUDIO_PACKAGE` (`Refresh and review draft`). `Save As` generates a new UUID and uses `action: 'create'`, never colliding with the original recipe's revision.
- **Active Preset Deletion & Cross-Tab Removal:** Deleting the active preset clears `activeSystem` safely (e.g., to `Local Audio` if recordings exist, or `Browser TTS` with an explicit toast: *"Deleted 'British Cast'. Shared recordings were kept. Switched playback to Browser TTS."*), never mutating shared audio bytes.
- **Import & Export Preservation (`O22`):** Keep Portable Audio ZIP, Package + Audio ZIP, Listening ZIP (merely formatting raw fingerprint strings cleanly in the dropdown!), and Book Data JSON Transfer completely intact, with inactive import and verified lineage unchanged.

---

## 8. Open Decisions (§10) & Recommended Resolutions

| Open # | Owner Contract Question (§10) | Recommended Resolution | Trade-Off / Alternative |
| :-: | --- | --- | --- |
| **1** | **Mixed preset editing:** shared contextual editor shell vs. separate linked live & recording editors? | **Shared Contextual Preset Editor** (modal/drawer launched from Player / TTS / Download; NOT a 5th main menu). Reuses the exact Audio TTS live picker & Recording picker inside one atomic draft & revision fence. | *Alternative (Separate Linked Editors):* Preserves strict menu purity for pure-live vs. pure-recorded, but creates severe UX ping-pong & split-draft revision bugs for Mixed Presets (`O13`). |
| **2** | **Pure Live vs. Local vs. Mixed:** inferred from per-slot preferred source, or explicit mode? | **Inferred automatically from per-slot preferred source** (`All Live` → Live-Only; `All Recorded` → Recorded; `Both` → Mixed; `All Empty` → Empty Draft), with 1-click helper buttons (`Quick Set: All Live` / `All Recorded`) inside the editor. Pure Live presets appear informational/disabled in `Audio Download → Preset` with an optional explicit `"Copy Compatible Voices to Recording Preset…"` action (never automatic). | *Alternative (Explicit Mode Lock):* Prevents accidental mixed slots, but forces users to recreate a preset from scratch just to switch one speaker from Live to Recorded. |
| **3** | **Ordinary Single/Combination persistence, fallback precedence & unconfigured slot policy (`O18`)?** | Persist ordinary `Single` and `Combination` separately in a Web-Locked library-scoped Book QA preference store. Keep **strict `Auto`** strictly for verified counterpart matching (`intended voice` known). Add an explicit **`unassignedPolicy`** default = **`Follow Ordinary TTS Combination`** (for Presets & Local Combination) / **`Follow Ordinary TTS Single`** (for Local Single), with explicit UI banner distinguishing *Unconfigured* from *Missing Intended Voice*. **Precedence for a Preset slot:** (1) Primary assigned source (`Recorded` or `Live`) → (2) Active explicit `Playback Override` → (3) Preset slot/default missing policy (`Auto` / `Custom TTS` / `Alt Local` / `Skip` / chain) → (4) If slot is `Unconfigured`, apply `unassignedPolicy`. | *Alternative:* Make `Unconfigured` default to `Skip`. Safer against unexpected voices, but breaks the owner's stated learning-continuity intent (§8: *"warn, do not pretend full preset, allow automatic/fallback playback so learning can continue"*). |
| **4** | **Save / Update / Save As, incomplete drafts vs. activatable recipes, active-revision & concurrency?** | Allow saving incomplete drafts without downloading (`0` missing-recording requirement). Block activating a **100% empty** draft unless user explicitly confirms *"Activate with fallback TTS"* (show `Draft · Unconfigured` badge). Editing an active preset bumps `revision`; active transport keeps its captured snapshot until next safe step boundary (never mid-sentence) and auto-reconciles active revision after commit. `Save As` creates an independent UUID and stays inactive. | *Alternative:* Disallow activating any draft with >0 unconfigured slots. Too strict for iterative learners who configure Narrator first and Speakers later. |
| **5** | **Direct batch → Save as Preset (`O25`) & Multi-Preset dedup (`O16`)?** | When transitioning from a multi-voice Direct Batch to `Save as Preset`, open the Shared Contextual Preset Editor with a mandatory 1-step disambiguation banner for any role with >1 batch voice: pick **1 Primary** + optionally add others to **Alternative Local** (max 8). In Multi-Preset Download, preview computes exact deduplicated union across all selected preset revisions (`Missing Refs` vs. `Unique New Clips` vs. `Shared Deduped` vs. `Already Ready`). | *Alternative:* Disallow `Save as Preset` when a batch has >1 voice per role. Unnecessarily blocks a natural exploration-to-preset workflow. |
| **6** | **Detail hierarchy, status taxonomy, Mobile browsing, colour accessibility & Local Listening Speed placement?** | Standardize **6 mutually exclusive statuses** (icon + text + color, WCAG AA contrast): `✓ Ready` (Green), `⚡ Composable` (Sky), `⬇ Missing (Intended)` (Amber), `○ Unconfigured` (Slate), `⚠ Unavailable Live Voice` (Amber/Rose), `✕ Corrupt / Repair` (Rose). Keep **Local Listening Speed multiplier** (`0.5×–2.0×`) inside `Player Settings → Local Audio` & `Player Settings → Preset` (and quick-accessible on Global Player bar), explicitly labeled separate from `Audio TTS Live Speed` and `Audio Download Render Rate %`. | Keeps the 3 independent speed layers (Live Speech Speed, Generation Render Rate %, Local Playback Multiplier) unmistakable. |
| **7** | **Import & Export future UX?** | **Preserve all existing Import & Export contracts untouched in F6-C**, applying only safe presentation hygiene (replacing raw `EDGE · en-GB-SoniaNeural · ... · prolingo-edge-v1 · mp3-default-v1` strings in Listening ZIP dropdown with human-readable labels). Defer 1-Step Complete Book Bundle to post-Stable. | Zero transfer regression risk before Stable. |
| **8** | **Naming of `Audio TTS` / `Audio Download` & future Local AI engine extensibility (`O24`)?** | Keep `Audio TTS` (subtitled *Live Voices*) and `Audio Download` (subtitled *Offline Recordings*) for F6-C clarity; design voice identities internally as `{ sourceMode: 'live' | 'recorded', engineId: 'browser-speech' | 'os-system' | 'edge-tts' | string, voiceId, locale, params }` so future Kokoro/Piper engines plug into the `Engine Filter` dropdown (in either Live or Recorded pickers!) without changing top-level menus. Do **not** implement Kokoro/Piper now. | Future-proofs architecture at zero extra pre-Stable runtime cost. |
| **9** | **Minimal engineering slices, migration compatibility, recovery & release blockers?** | Deliver in **4 small atomic stages** (see §10), deferring `Delete Recording` GC, Complete Bundles, Cross-Book Templates, and Background Queues until after Stable unless explicitly prioritized. | Keeps pre-Stable blast radius minimal and testable. |

---

## 9. Targeted Regression & Owner UAT Plan (`O01–O25`)

Execute in an isolated disposable Book QA DB (`prolingo_text_library_d3b_qa_*`) using A2 Mixed Workspace (*A Journey to London*), local fixture audio (zero paid calls), and controlled mock voice inventories (**Chrome-only**, **Edge Online**, and **Safari-like**).

| Gate Group | Scenarios Covered | Key Assertions & Evidence Required |
| --- | --- | --- |
| **G1 · Player Hub & Cross-Browser Truth** | `O01`, `O04`, `O21`, `O24` | Expand all 3 Player boxes without activating or stopping transport; Chrome/Safari/Edge inventories report truthful counts with zero false exact matches; Reader Conversation rows & Global Player display actual voice + actual source (`🟣 Live` / `🟢 Local`), zero stale `Sonia` badges, zero legacy broken priority UI. |
| **G2 · Audio TTS Hierarchy & Independence** | `O02`, `O03` | Single ↔ Combination retains independent saved arrangements across page refresh; clicking top overview row focuses exact lower role card without re-selection; edits never mutate Download targets or Presets; unavailable cross-browser voices preserved intact. |
| **G3 · Local Audio Partial, Missing Tree & Prefill** | `O05`, `O06`, `O07`, `O18` | 1-clip Aria partial profile + 37/37 Sonia complete profile both visible; `other-profile` is **never** labeled `stale/corrupt/repair`; Book→Card→Section/Turn→Sentence missing tree matches verified bytes; Local Single reads TTS Single override & Local Combination reads TTS Combination override without mutating active TTS mode; `Open Audio Download` prefills exact scope/profile without starting generation. |
| **G4 · Direct & Multi-Preset Batch Download** | `O08`, `O09`, `O16`, `O25` | Direct Single batch (`Sonia` + `Ryan`); Direct Combination adds `Libby` ONLY to `James` (Narrator stays 1×); Multi-Preset Download selects `British Cast` + `London Mix` and deduplicates shared `Gadis` clips both in preview counts and actual `/api/tts` calls; pure Live preset marked non-downloadable; `Save Batch as Preset` requires explicit 1 Primary + optional Alternatives; cancel/failure preserves committed bytes and clears progress cleanly (`Retry Missing` only). |
| **G5 · Presets CRUD, Live/Mixed, Edit vs. Override** | `O10`, `O11`, `O12`, `O13`, `O14`, `O15`, `O17` | Empty list → Create Live-Only (no Edge required, plays live, no misleading download); Create Recorded with missing voice (saves without download); Create Mixed (Sonia saved + Chrome James live + Maisie missing → Download excludes live James); Edit draft `Update` vs. `Save As` vs. `Discard`; Override leaves preferred voice & download target unchanged and ends cleanly at next safe step once missing recording downloads; pure Live preset with matchable Edge voice never auto-converts. |
| **G6 · Representation, Concurrency & Transfer Safety** | `O19`, `O20`, `O22` | Title/Headings, Full Paragraph vs. Split, Full Conversation ordered inputs, Full Section/Turn composition & seek, and scoped Card/Sentence exceptions remain intact; cross-tab edit triggers `STALE_AUDIO_PACKAGE`; deleting active preset leaves safe playback state without deleting shared audio; Portable ZIP, Package+Audio ZIP, Listening ZIP, and Book JSON import/export preserve inactive import & lineage. |
| **G7 · Responsive & Mobile Validation** | `O23` | Desktop (`1440×900`) & emulated Mobile (`390×844`) verify zero horizontal overflow, clean accordion/sheet scrolling, readable rate/pitch badges, and keyboard/focus accessibility. **Limitation:** Emulated Mobile in headless Edge does **not** prove physical Android/iOS Web Speech API or audio-focus behavior — physical device UAT remains mandatory in F5-B / R2. |

---

## 10. Proposed Implementation Stages (Smallest Safe Sequence Before Stable)

1. **Stage F6-C1 — Foundation Fixes, Honest Statuses & Ordinary Preferences Store *(Lowest Risk)***
   - Fix baseline defects: stale `Sonia` badges on Reader Conversation sentences, disabled `"unavailable in A1a"` sentence button, broken legacy `Local recording priority` in `Book Player Settings`, false `NEEDS ATTENTION: stale/corrupt` classification for `other-profile`, `AUDIO_CANCELLED` green-checkmark bug, `ORIGIN_LABELS` hardcoded `(Active Package)`, and raw fingerprint strings in Listening ZIP dropdown.
   - Add Web-Locked library-scoped `bookQaOrdinaryAudioPreferences` (persisting `activeSystem`, `ttsMode`, `localMode`, ordinary Single/Combination selections without touching v1 `localStorage`), plus `▶ Sample` stored-clip audition via existing `readRuntime()`.
2. **Stage F6-C2 — Additive Preset Schema Extension & Resolver (`Live-Only`, `Mixed`, `Unconfigured` & `Override`)**
   - Extend `bookQaAudioPackageDomain.js` + `bookPortablePackageDomain.js` additively to support per-slot `preferredSource: 'recorded' | 'live'`, independent live voice/speed/pitch intent, explicit `unassignedPolicy` separate from strict `Auto`, and temporary `Playback Override` lifecycle (`missing-until-ready` auto-clearing at next safe step boundary).
   - Update `bookQaGenerateMissingService.js` to exclude `live`-primary slots from download plans and add preview-time cross-job unique-fingerprint deduplication summary.
   - Add unit & browser integration tests covering `O04`, `O11`, `O13`, `O14`, `O15`, `O16`, `O18`, `O20`.
3. **Stage F6-C3 — Four-Area Book Audio UI & Shared Contextual Preset Editor (Desktop + Mobile)**
   - Implement the 4 top-level areas (`Player Settings` [2 sub-tabs: `Playback System & Presets` + `Playback Behaviour`], `Audio TTS`, `Audio Download` [`Default` / `Preset` / `Inventory`], `Audio Import & Export`) plus the **Shared Contextual Preset Editor** (`Update` / `Save As` / `Discard`), clickable top overview tables, Book→Sentence missing tree, and prefilled navigation links.
   - Apply Mobile Reader chrome reduction (`665 px → ~150 px`) and responsive 390px sheet layouts.
4. **Stage F6-C4 — Targeted Regression Verification & Owner UAT Gate (`O01–O25`)**
   - Execute full automated & manual PC walkthrough of `O01–O25`, cross-tab/refresh/import/export checks, and hand off cleanly to F5-B physical mobile testing & F6-E UI freeze.
   - *Explicitly Deferred Post-Stable (unless separately authorized):* Proof-safe `Delete Recording` GC, 1-Step Complete Book Bundles, Cross-Book Library Cast Templates, Background Download Queue, and Kokoro/Piper Local AI engines.

---

## 11. Triaged Findings (`BLOCKER` / `IMPORTANT` / `POLISH`)

### BLOCKER (Must Resolve in F6-B6 Before Implementation)
- **B1 · Schema & Resolver Gap for Live-Only (`O11`), Mixed Primary (`O13`), and Unconfigured-Slot Policy (`O18`):** Baseline `bookAudioPackagesV1` rejects any slot without an Edge `profile` and cannot express live-primary roles or an unconfigured-slot fallback separate from strict `Auto`. F6-B6 must lock the additive slot schema and Portable Package companion compatibility rules before F6-C coding starts.
- **B2 · Mixed Preset Editing Architecture (`Open Q1`):** Split editors across `Audio TTS` and `Audio Download` risk dual-draft UX confusion and revision races on Mixed Presets. F6-B6 must decide between our recommended **Shared Contextual Preset Editor** vs. separate linked editors (with an explicit single-draft protocol if split).
- **B3 · Ordinary `Single`/`Combination` Persistence in Book QA (`Open Q3`):** Baseline `bookQaGlobalAudioDomain.js` is session-only in memory; without a Web-Locked library-scoped preference store, `O02/O03/O05/O06` will lose ordinary selections on refresh.

### IMPORTANT (High User Impact — Fix in F6-C)
- **I1 · False `NEEDS ATTENTION: stale / corrupt / repair` Alert (`evidence/b5-05`):** Baseline misclassifies `other-profile` stored clips as stale/corrupt/repair, destroying learner trust.
- **I2 · `Delete Recording` (§6.3) Conflicts With Append-Only Staging Proofs:** Must either be explicitly deferred post-Stable or scoped as a dedicated Web-Locked unbind-and-GC engineering task; do not treat it as a minor UI button.
- **I3 · Stale `Sonia` Reader Badges, Disabled `A1a` Sentence Button & Broken Legacy `Local recording priority` (`O21`):** Directly contradict actual playback and break learner confidence.
- **I4 · Single-Preset Download Modal & Missing Cross-Preset Dedup Preview (`O08`, `O16`):** Backend `previewGenerationBatch` already supports multi-job execution dedup; UI must expose multi-preset selection, per-role Combination batching, exact voice/speaker/pitch preview rows, and preview-time unique-clip counts.
- **I5 · `Player Settings` Mobile Density & 665 px Reader Chrome Overload (`O23`):** Requires two internal sub-tabs in `Player Settings` (`Playback System & Presets` vs. `Playback Behaviour`) and Mobile Reader top-bar consolidation.
- **I6 · Active Blank Draft Activation Trap (`evidence/b5-07`):** Baseline permits activating a 100% unassigned recipe (`Unavailable TTS: 74`) with zero warning, yielding silent playback.

### POLISH (High-Value Usability Hygiene)
- **P1 · Cancellation State Bug (`AUDIO_CANCELLED` + Green `✓ Generating…`) & Hardcoded `(Active Package)` Origin Badge:** Replace with clean progress bar, plain status message, and accurate origin labels.
- **P2 · Ungrouped 57-Voice Edge Dropdowns & Raw Fingerprint Strings in Listening Export:** Filter Edge dropdowns by language, collapse unavailable voices, and format Listening ZIP profile names cleanly without `prolingo-edge-v1 · mp3-default-v1`.
- **P3 · Internal Jargon Cleanup:** Remove `"A1a"`, `"A4"`, `"Core2 transient Full Unit eligibility"`, `"durable revision fences"`, `"Single-use service preview handle"`, `"commit atomically in one transaction"`, and `"prolingo-full-v1"` from user-facing labels.
- **P4 · Explicit Fallback Origin Labeling (`W3`):** Always show which ordinary TTS arrangement (`TTS Single` vs. `TTS Combination`) backs a Local Audio override card so independent storage never surprises users.

---

## 12. Final Verdict for Proceeding to F6-B6 Design Contract

### Verdict: **`CONDITIONAL GO`** *(for F6-B6 Final Design Contract — NOT a runtime release verdict)*

The Owner Audio UX Contract (`037fe140`) establishes a **sound, learner-centered conceptual foundation** that meaningfully improves upon both baseline `5326e487` and my original proposal `3bef522` — especially in catalog honesty, Single vs. Combination clarity, manual Local Audio, strict `Auto` integrity, and disciplined pre-Stable scope.

Proceed to **F6-B6 Final Engineering & Design Contract** once the owner resolves **four concise gates**:
1. Approve **Shared Contextual Preset Editor** (recommended) vs. split linked editors for Mixed Presets (**B2 / Open Q1**).
2. Confirm whether **Live-Only (`O11`) + Mixed Primary (`O13`)** ship in F6-C via the additive `bookAudioPackages` slot extension (**B1**), or whether Mixed Primary is staged immediately after Live-Only + Recorded.
3. Confirm the default **`unassignedPolicy`** (`Follow Ordinary TTS Combination` recommended) and the **Web-Locked library-scoped ordinary preferences store** (**B3 / Open Q3**).
4. Confirm deferring proof-safe **`Delete Recording` GC** out of F6-C (while keeping **`▶ Sample` audition** in F6-C) (**I2**).

---

### Artifact & Evidence Manifest

- **This Independent Review:** [`F6_B5_INDEPENDENT_REVIEW_ANTIGRAVITY_NEON.md`](./F6_B5_INDEPENDENT_REVIEW_ANTIGRAVITY_NEON.md)
- **Simulated Interactive Prototype:** [`prototype/prolingo-f6-b5-revised-audio-prototype.html`](./prototype/prolingo-f6-b5-revised-audio-prototype.html)
- **Simulated Desktop & Mobile Mockups (7 PNGs):** [`mockups/`](./mockups/)
- **Observed Baseline Delta Evidence (8 PNGs):** [`evidence/`](./evidence/)
