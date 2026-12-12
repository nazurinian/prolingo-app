# ProLingo V6 — Book Data & Audio Contract (Authoritative Index)

**Current scope:** The normal `v6-beta` integration uses canonical Book V2. Isolated Book QA remains on `test/text-v2-uat`. The rules below preserve accepted design history. Apply the current release, recovery and reading requirements first. [Pre-Stable Release Contract](./PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) · [Master Handoff](./PROLINGO_V6_MASTER_HANDOFF.md)

## 1. Document Precedence Map

When historical Book contracts conflict, apply the following **strict precedence order** (newest governing decisions win):

0. **Current R1 contracts and evidence** govern production startup, writer authority, full backup/restore and playback granularity. [R1-C migration closure](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md) · [R1-B3 reading contract](./PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md)

1. **This Document + F3-C/D Corrections (`docs/milestones/book/F3/ProLingo_V6_F3_CD_Independent_Integration_Report.md`) & F3-B (`D1–D5`)** — Authoritative for Single Audio Authority, 3-tab Studio, inline drafts/exceptions, strict Auto-Match, Automatic Generation Preview, Package-aware Listening ZIP, and F3-A concurrency/ownership.
2. **A4.1 Shared Audio Package Design Contract v1.0 (`docs/milestones/book/A4/ProLingo_V6_A4_1_Shared_Audio_Package_Design_Contract_v1.0.md`)** — Authoritative for core Audio Package recipe schema (`bookAudioPackagesV1`), Full Card `1×` prerequisite normalization, sequential batch revision fences, Portable Package ZIP companion (`prolingo-book-audio-packages.json`), and strict byte/RF verification, **except where §02/§04/Transfer UI were superseded by F3-B D1–D5**.
3. **Post-A2 UAT Contract & Patch Roadmap v1.0 (`docs/milestones/book/ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md`)** — Authoritative for RF audio identity tuples, A5 Reader & Focus specs, A6 MediaSession/latency rules, and A2 baseline defaults (`en-GB-SoniaNeural` / `id-ID-GadisNeural`).
4. **P13–P15 Contracts (`docs/milestones/P13/`, `docs/milestones/P15/`)** — Authoritative for Mixed Workspace authoring, `textDataManagementSession` transactions, and IndexedDB v2 isolation.

---

## 2. Governing System Rules

### A. Workspace & Content Hierarchy
- **Three Structured Types:** `paragraph`, `conversation`, and `mixed` (`P1 -> C1 -> P2 -> C2` authored order).
- **Native Identity:** `Collection -> Workspace (id, uid) -> Card/Block (id, uid) -> Unit (section | turn, id, uid) -> Segment (id, uid)` plus Workspace-scoped `Speaker` registry (`speakerId`).
- **Persistence Separation:** Table keeps its existing origin-scoped stores. The normal Book V2 route and isolated QA each use their own library authority. Standard Book Data JSON transfers content and speakers. Full backup and recovery use the verified Book archive contract.

### B. Audio Packages & Exact Profiles (`RF`)
- **Render Identity (`RF`):** Derived from normalized content + channel + schema version + language + engine + exact `voiceId` + render `rate` + `pitch` + `rendererVersion` + `codecProfile` (+ ordered `inputs` for derived Full Conversation). Live listening speed (`0.5×–2.0×`) never alters `RF`.
- **Package Recipes (`bookAudioPackagesV1`):** Bounded, versioned recipes (`<= 16` packages/Workspace, `<= 128` chars/name, `<= 8` ordered alternatives/slot, `<= 256` sparse exceptions) referencing profiles without duplicating audio bytes. Deleting a recipe never deletes recordings.
- **Role Precedence:** `Sentence/Card Exception (matching cardUid + unitUid + segmentUid + channel + rep)` > `Assigned Role (Narrator Split/Full, Speaker Split, or Title & Headings)`.
- **Independent Narrator Full Profiles:** `Same as Split` copies the complete ordered assignment (`profile`, `alternatives`, `browser`, `policy`) when enabled; when disabled, `Full` profiles, pairings, and alternatives remain independent (`d3f3ec0`).

### C. Single Audio Authority & Playback Modes (D1, D2, F3-A, F3-C/D)
- **Single Authority:** When an Audio Package is active, Standard Mode Global/Workspace/Card bands are hidden; `Cast & Playback` shows only active package controls. Switching header/sidebar selector to `Standard Mode (No Package)` restores Standard controls.
- **Two-Part Controls:** `Play Recordings` (paired with `When recording is missing`: `Auto-Matched Browser TTS`, `Custom Browser TTS`, `Alternative Local Recording`, `Skip Missing`, or preset chains; preserved saved chains outside presets remain intact) vs. `Browser TTS Only` (locks package selection & local speed while keeping the selected package retained and inactive).
- **Concurrency & Ownership:** Device-local preferences (`prolingo-book-package-playback-v1`) use Web Locks + cross-tab storage sync + functional scoped updaters (`F3-A1`). Playback authority stays bound to the *playing* Workspace (`F3-A2`).
- **Strict Browser Voice Matching:** Auto-Match suggestions require a unique same-locale provider identity or corresponding Microsoft `Online (Natural)` voice. Package Auto playback requires the exact confirmed device tuple. Duplicate tuples are ambiguous. Custom Browser TTS and Browser TTS Only honor an explicit Custom tuple. An inherited named voice may cross regions within the same language when scripts are compatible and the name resolves uniquely. If no Custom or inherited voice is named, those modes may use the browser default for the Workspace channel language. Auto never uses that default.

### D. Generation, Inline Drafts & Transfer (D2, D3, D5, F3-C/D)
- **Automatic Preview:** `BookQaGenerateModal` debounces preview (150 ms), aborts superseded requests, defaults Workspace completion to `Split Sentences`, fences stale Text/coverage/recipe revisions (`AUDIO_PLAN_STALE`), and always requires explicit `Confirm & Generate`.
- **Inline Drafts:** `Follow Browser TTS` capture and `Card & Sentence Exceptions` stage into an inline Package Save/Discard bar inside `Cast & Playback` (no cross-tab teleports) with dirty-draft guards on close, switch, collapse, or Generate.
- **Portable Backup vs. Listening ZIP:**
  - **Portable ZIP (`Back Up & Share for ProLingo`):** Exports either `Audio Packages + Audio` (or Packages-Only) with `prolingo-book-audio-packages.json` companion + Manifest v3, or `Audio Files Only`. Imports remap owners by lineage without auto-activating.
  - **Listening ZIP (`Export for Phone, Car & Music Players`):** Accepts optional validated `packageContext` (`exportNormal`), failing closed on `STALE_AUDIO_PACKAGE`. Defaults to the Active Audio Package for individual clips and `1×` Full Section/Turn WAVs, while retaining an explicit `Standard Mode` option. Explicit user `Voice Source` choices stay pinned across unrelated snapshot updates (`ab09002`).

### E. Canonical Migration & Release Safety
- UI Freeze, physical Android playback & background-media qualification, canonical V2 activation, and Stable release remain **pending**.
- Canonical V2 migration proceeds only through distinct gates: **F4** (Desktop Functional Acceptance; existing and newly initialized QA Libraries may be mixed as appropriate) → **F5-A** (Desktop UI/UX Evaluation via natural usage & video feedback) → **F5-B** (Mobile UI/UX Evaluation via natural usage & video feedback) → **F6** (Consolidated Final Corrections, Regression Verification, Final Owner Acceptance & **UI Freeze**) → **R0** (Canonical V2 Migration Rehearsal) → **R1** (Canonical V2 Activation, requiring successful R0 rehearsal and separate explicit owner authorization) → **R2** (Release Hardening, including mandatory physical Android playback & background-media qualification — not replaced by F5 UI/UX evaluation) → **R3** (Stable Release).
