# ProLingo V6 — F6-C3-A UX Architecture, B6 Coverage & C2 Interface Alignment

> **Scope:** Authoritative UX specification and engineering alignment accompanying the F6-C3-A interactive HTML prototype ([`prototype/prolingo-f6-c3-a-audio-ux-prototype.html`](./prototype/prolingo-f6-c3-a-audio-ux-prototype.html)).  
> **Governing Contracts:** [F6-B6](../PROLINGO_V6_F6_B6_FINAL_AUDIO_UX_AND_ENGINEERING_CONTRACT.md) · [F6-C1 & C1-HF1](../PROLINGO_V6_F6_C1_FOUNDATION_AND_C2_HANDOFF.md) · [F6-C2 Handoff](../PROLINGO_V6_F6_C2_NEON_HANDOFF.md).  
> **Important:** Zero runtime code was edited in C3-A. Every command mapping below was verified directly against the actual C1/C2 source files at HEAD `d41fa785679ded67c35d80891705c73c831caadc`.

---

## 1. Final Menu Hierarchy (B6 §2 + Owner Audio Download Correction)

Exactly **four top-level areas** inside the Book Audio Control Center — **no 5th top-level Preset Manager** and **no 3rd "Recording Inventory" workflow tab**:

```text
Book Audio Control Center (Configuration & Intended/Next-Play Surfaces Only)
│  [Preserved F6-A Actual-Playing Surfaces: Book Reader + Global Bottom Player]
│
├── 1. Player Settings
│   ├── Subview A: Playback System & Presets (Landing)
│   │   ├── [System 1] Browser TTS  [Independently expandable, read-only overview]
│   │   │   ├── Device/platform + truthful detected live inventory
│   │   │   ├── Ordinary arrangement readout + clickable role summary rows -> Audio TTS
│   │   │   └── Action: Edit in Audio TTS -> (navigation only)
│   │   ├── [System 2] Local Audio  [Independently expandable, manual playback selection]
│   │   │   ├── Local Listening Speed Multiplier (recorded clips only)
│   │   │   ├── Arrangement: Single Voice | Voice Combination (independent durable banks)
│   │   │   ├── Verified saved profile pickers (lists 1-clip partials honestly)
│   │   │   ├── Expandable Exact Coverage & Missing Tree (Book -> Card -> Unit/Turn -> Sentence)
│   │   │   ├── Contextual Link: Download Missing -> Audio Download / Default (prefilled)
│   │   │   └── Explicit Fallback Toggles: Missing Recording & Unassigned Slots (reads matching ordinary TTS bank)
│   │   └── [System 3] Preset       [Independently expandable Read/List view]
│   │       ├── Empty State: "No presets saved for this Book yet" + Create Preset only
│   │       ├── Preset Cards: Inferred type, revision, coverage/playability, Activate (preview-gated)
│   │       ├── Metadata CRUD: Rename · Duplicate (inactive) · Delete Recipe (never deletes bytes)
│   │       ├── Temporary Playback Override Strip (active V2 preset only; preferred voice untouched)
│   │       └── Links: Edit Config -> Shared Preset Editor | View Missing -> Audio Download / Preset
│   └── Subview B: Playback Behaviour
│       ├── Sequence (EN / ID / EN-ID / ID-EN) · Repeat · Representation (Split / Full)
│       ├── Title & Heading Read toggles · Reader Interactions (Tap / Continue / Follow)
│       ├── Local Listening Speed Multiplier mirror
│       └── Collapsible Advanced: Per-Action Profiles & 7 Step Delays (legacy priority duplicate removed)
│
├── 2. Audio TTS  (Ordinary Live Configuration Only)
│   ├── Landing: Compact Live Voice Overview (browser/platform, engine filter, EN/ID counts)
│   ├── Default (Sole mutation authority for ordinary Browser TTS banks)
│   │   ├── Arrangement: Single Voice | Voice Combination (independent durable banks)
│   │   ├── Clickable Top Role Overview -> Focused Lower Role/Channel Editor
│   │   ├── Live Speed & Pitch (independent of render params & listening multiplier)
│   │   ├── Preserved unavailable saved voice identities (no silent replacement)
│   │   └── Explicit Copy Actions: Save Copy as Live Preset… | Copy Compatible to Download…
│   └── Preset (Contextual access to Shared Contextual Preset Editor in live context; no 2nd store)
│
├── 3. Audio Download  (Owner-Corrected Structure — Independent of Active Playback)
│   ├── Landing Information: Available Local Audio (NOT a workflow tab!)
│   │   ├── Primary Actions ALWAYS visible without scrolling: [Download Audio] & [Import Audio ↗]
│   │   ├── Honest States: Empty ("No local audio available") | Checking | Repair Needed | Partial/Populated
│   │   ├── Compact verified profile cards (same catalog as Player) -> Expandable coverage tree
│   │   ├── Planned Sample Audition affordance [▶ Sample (C4 Gate — Managed Media)]
│   │   └── Detail Link: Download Missing -> prefilled Default workflow (skips method picker)
│   ├── Workflow: Download Audio  (EXACTLY TWO equivalent workflows)
│   │   ├── Default -> Single Voice Batch | Voice Combination (Role-Specific Batch)
│   │   │   ├── Engine, language/channel, render rate/pitch, scope, representations
│   │   │   ├── Verified Preview (missing refs, unique renders, reuse, ready, compositions, blocked)
│   │   │   ├── Confirm & Generate · Neutral Cancel · Retry Missing Only (fresh preview)
│   │   │   └── Save Batch as Preset… (explicit 1 Primary + optional Alternatives disambiguation)
│   │   └── Preset  -> Multi-Select Saved Presets (read-only requirements; Live-only informational/disabled)
│   │       ├── Cross-preset RF-deduplicated preview (pinned to preset revisions)
│   │       └── Explicit Edit Config -> Shared Contextual Preset Editor
│   └── Shortcut: Import Audio ↗ -> Contextual navigation to Audio Import & Export / Import
│
├── 4. Audio Import & Export  (Preserved Transfer Capabilities)
│   ├── Contextual Arrival Banner (when arriving from Audio Download -> Import Audio ↗) + Return button
│   ├── Import: Portable Package ZIP (v1/v2 companion, v3/v4 manifest, inactive) & Audio-Only ZIP
│   ├── Export Portable Backup: Presets + Verified Audio | Metadata-Only Live Preset ZIP | Audio-Only
│   ├── Export Listening Audio (1× MP3/WAV, revision-pinned, honest Live/Missing omission report)
│   └── Explicit Book Data JSON Separation Notice
│
└── [Contextual Shell — NOT a 5th Top-Level Area] Shared Contextual Preset Editor
    ├── Single Book-scoped draft handle reachable from Player, Audio TTS, and Audio Download
    ├── Origin Breadcrumb + Pinned Revision + Automatically Inferred Source Type Badge
    ├── Arrangement (Single | Combination) + Quick Initializers (Set All Live / Set All Recorded)
    ├── Clickable Top Overview -> Focused Role/Channel Editor (Live | Recorded | Not configured)
    ├── Explicit Unassigned-Slot Fallback Permission (Follow Ordinary Combination vs Skip)
    └── Single Commit Bar: First Save | Update (CAS revision) | Save As New (inactive) | Discard
```

---

## 2. Contextual Navigation & Focus-Restoration Map

Every contextual link **navigates only** — it never auto-activates, never auto-downloads, never auto-imports, and never mutates saved presets. Returning restores `focusOrigin` and expanded state; navigating away from an active preset draft preserves the single Book draft or prompts via the dirty-draft guard.

| Origin Surface | User Action | Destination | Prefilled Context | Focus / Return Behavior |
| --- | --- | --- | --- | --- |
| `Player Settings → Browser TTS` | Click role row (e.g. `3a. James`) or `Edit in Audio TTS →` | `Audio TTS → Default` | Active ordinary TTS arrangement, focused role & channel | Banner: `← Back to Player Settings` restores Browser TTS box focus |
| `Player Settings → Local Audio` | Click `Download Missing →` (profile or card row) | `Audio Download → Default` | Exact verified profile, channel, representation, remaining missing scope (bypasses method picker) | Banner: `← Back to Player Settings` restores Local Audio tree state |
| `Player Settings → Preset` | Click `+ Create Preset` or `Edit Config →` | `Shared Contextual Preset Editor` | New draft (`packageId: null`) or pinned `{ workspaceUid, packageId, revision }` | Closing keeps draft or discards; returns to exact preset card |
| `Player Settings → Preset` | Click `View Missing in Audio Download →` | `Audio Download → Preset` | Pinned `{ packageId, revision }` preselected (review required before generate) | Banner: `← Back to Player Settings` restores preset card focus |
| `Audio TTS → Default` | Click `Save Copy as Live Preset…` | `Shared Contextual Preset Editor` | Draft initialized with current ordinary live voices (ordinary TTS untouched) | Returns to `Audio TTS` on Save/Discard |
| `Audio TTS → Default` | Click `Copy Compatible to Download…` | `Audio Download → Default` | Only verified exact Edge counterparts copied into direct draft (no name guessing) | Banner: `← Back to Audio TTS` |
| `Audio TTS → Preset` | Click `+ New Live-Only Preset` or `Edit in Shared Editor →` | `Shared Contextual Preset Editor` | Same single Book draft store as Player & Download | Returns to `Audio TTS → Preset` |
| `Audio Download → Available Local Audio` | Click `Download N Missing →` on profile/card row | `Audio Download → Default` | Exact profile, variant, and remaining missing scope prefilled in-place | Expands/scrolls to prefilled Default workflow; overview preserved above |
| `Audio Download → Available Local Audio` | Click `Import Audio ↗` | `Audio Import & Export → Import` | Current Book `{ workspaceId, workspaceUid }` | Arrival banner + `← Back to Audio Download` restoring button focus |
| `Audio Download → Default` | Click `Save Batch as Preset…` | Disambiguation Modal → `Shared Contextual Preset Editor` | User chooses 1 Primary + optional ordered Alternatives per multi-variant slot | Returns to `Audio Download → Default` |
| `Audio Download → Preset` | Click `Edit Config →` on a saved preset | `Shared Contextual Preset Editor` | Pinned `{ packageId, revision }` (never edits inline during download) | Returns to `Audio Download → Preset` |

---

## 3. F6-B6 Contract-to-Prototype Coverage Matrix (`O01–O32`)

> **Legend:** `Simulated` = interactive HTML prototype demonstrates UX & state transitions cleanly (not runtime proof). `C1/C2 Verified` = underlying engine behavior verified by Codex fixtures per C1/C2 handoffs. `Later Gate` = explicitly deferred beyond C3-A.

| ID | B6 / B4 Requirement | Prototype Demonstration | Backing C1/C2 Authority / Status |
| --- | --- | --- | --- |
| **O01** | Expand all 3 Player boxes independently without changing active system or transport | Independent `Inspect ▾` vs `Use <System>` buttons; automated check `expandDidNotActivate === true`; Global Player stays on captured `Sonia` | `presetAudio.read` · `ordinaryPlayback.dispatch('select-system')` (Simulated) |
| **O02** | Audio TTS Single EN/ID & Combination clickable overview → exact lower editor | Clickable overview table (desktop) & card list (mobile) directly focuses lower role editor with zero repeated role selection | `ordinaryPlayback.dispatch('set-entry')` (Simulated) |
| **O03** | Independent durable ordinary Single & Combination banks | Switching Single ↔ Combination preserves both EN/ID banks independently; no download/preset mutation | `ordinaryPlayback` V2 protected envelope (`C1-HF1`) |
| **O04** | Cross-browser catalog mismatch (Chrome / Safari / Edge) without silent replacement | Device switcher switches Chrome → Safari; saved Chrome voices stay preserved with `⚠ Unavailable on Safari` badges; truthful detected engine counts | `readBookPackageBrowserVoice` · `isBookBrowserIdentity` (Simulated) |
| **O05** | Local Single with 1-clip partial (`Aria +15%/+6Hz`) & complete (`Sonia`), exact missing tree | Both listed truthfully (`1/37 Split · Partial` vs `37/37 Split · Ready`), expandable Book→Card tree, `0` false corrupt count | `presetAudio.verifyCatalog` (`audio.verifyProfileCatalog`) (Simulated) |
| **O06** | Local Combination across roles/channels; fallback reads matching ordinary TTS bank | Manual role table in Player → Local Audio; explicit fallback readout shows `Ordinary TTS Single` vs `Ordinary TTS Combination` regardless of open TTS tab | `ordinaryPlayback.dispatch('set-fallback' / 'set-unassigned')` (Simulated) |
| **O07** | Contextual missing-scope link from Local/Preset prefills Download without executing | `Download Missing →` routes to prefilled Default/Preset download; user must click Review Preview & Confirm | `presetAudio.describeNavigation` (see **Gap #1** below) |
| **O08** | Direct Single batch & role-specific Combination batch (add Libby ONLY to James) | `Default → Single Voice Batch` (+Add Voice Variant) and `Voice Combination` (+Add Variant per role without cloning Narrator) | `presetDownloads.previewDirect` (Simulated) |
| **O09** | Exact render variant/scope preview; verified reuse; zero duplication on preset creation | Preview breaks down `Verified Reuse / Ready` vs `Unique New Renders`; Duplicate/Create preset touches 0 audio bytes | `presetDownloads.previewDirect` / `previewPresets` (Simulated) |
| **O10** | Empty preset list → Create opens editor → First Save returns inactive | Scenario #2 (`Empty Recording Library`) shows empty preset list with `+ Create Preset` only; `First Save (Inactive)` adds inactive preset | `presetDrafts.open(uid, null)` → `publish(h, 'first-save')` (Simulated) |
| **O11** | Live-only preset saves & plays without Edge/downloads; not downloadable | `Chrome Instant Live Study` saves from Audio TTS or Shared Editor with zero download fields; disabled/informational in `Audio Download → Preset` | `recipeVersion: 2`, `source: 'live'` (Simulated) |
| **O12** | Incomplete recorded preset saves without downloading; honest missing counts | Recorded slots can pick un-downloaded Edge voices (`Maisie`) and save immediately; Player shows exact missing counts | `presetDrafts.publish` (Simulated) |
| **O13** | Mixed primary preset (recorded + live); download excludes live-primary slots | `London Commute Mix` (Narrator recorded Sonia, James live Chrome, Emma recorded Maisie); Download preview reports `12 Live` excluded | `getBookPresetSourceType` === `'mixed'` (Simulated) |
| **O14** | Edit (`Update` / `Save As` / `Discard`) vs Temporary `Override` | Shared Editor separates `Update`, `Save As New`, `Discard`; Player Preset card has separate `⚡ Temporary Playback Override` leaving preferred voice & download target unchanged | `presetDrafts.publish` vs `presetPlayback.setOverride` (Simulated) |
| **O15** | Newly downloaded audio & override boundary at next explicit Play | Config/override/download changes show `Next explicit Play will apply updated config` in Global Player; Pause/Resume keeps captured owner until `↻ Fresh Play` | `presetPlayback.assertStart` & override expiry (`C2-B`) |
| **O16** | Multi-preset download with cross-preset RF dedup; read-only voices | Selecting `London Commute Mix` + `British Studio Cast` previews `54 missing refs → 42 unique renders (12 deduped)`; `Edit Config →` opens Shared Editor | `presetDownloads.previewPresets` → `confirm` (Simulated) |
| **O17** | Live-only preset with matchable voice names never auto-converts | `Chrome Instant Live Study` stays non-downloadable; `Copy Compatible to Download` uses verified counterparts only (0 on Chrome/Safari) | `presetDownloads.previewPresets` / `isBookPresetLiveIntent` (Simulated) |
| **O18** | Distinct Blank vs Missing vs Unavailable Live vs Corrupt; strict Auto vs Unassigned | Unassigned-Slot Fallback Permission radio (`Follow Ordinary TTS Combination` vs `Skip`) kept strictly separate from `Auto Match`; healthy other-profile ≠ corrupt | `unassignedPolicy`, `verifyCatalog` (Simulated) |
| **O19** | Title/Headings, Paragraph Full vs Split, Conversation ordered inputs, exceptions | Ordered editor sections `1. Main Title & Headings`, `2a. Narrator (Split)`, `2b. Narrator (Full)`, `3. Speakers`, plus `Stored Full` vs `Composable Full` badges | `BOOK_PORTABLE_KINDS` & native representations (Simulated) |
| **O20** | Stale draft/preview rejection, active deletion safe fallback, cross-tab integrity | Scenario #5 demonstrates `STALE_AUDIO_PACKAGE` modal with `Refresh & Review`; deleting active preset preserves bytes and clears safely without picking another preset | `presetDrafts.publish`, `presetAudio.mutate('delete')` (Simulated) |
| **O21** | Reader & Global Player remain sole actual-playing surfaces | Explicit header reminder + preserved Global Player bar + toggleable F6-A Reader Preview; config panels strictly label `Intended` | Preserved F6-A Reader & Global Player (Simulated) |
| **O22** | Transfer preserves Portable ZIP, Listening ZIP, Book Data JSON separation, inactive import | Area 4 preserves all 4 tracks with explicit omission disclosure & Book Data JSON notice | `packages.exportPortable`, `previewPortableImport`, `audio.exportNormal` |
| **O23** | Mobile narrow layouts (`390px` & `360px`), zero overflow, keyboard/touch usable | Verified via headless Edge: `scrollWidth === innerWidth` at `390px` and `360px` across all areas + modal; table transforms into stacked touch cards | Emulated headless Edge verification (Physical Android = **R2 Gate**) |
| **O24** | Future engine conceptual extension point (Local AI live/recorded) | Reserved `Local AI` read-only slot in Browser TTS inventory & Download engine badge; no unimplemented engine claimed | Conceptual placeholder only (Post-Stable) |
| **O25** | Save-as from Direct Batch requires explicit 1 Primary + optional Alternatives | Clicking `Save Batch as Preset…` on James (`Ryan` + `Libby`) opens disambiguation modal before Shared Editor | `presetDownloads.draftFromDirect` (see **Gap #2** below) |
| **O26** | Empty recording library says `"No local audio available"`, Download & Import visible, Checking/Repair distinct | Scenario #2 (Empty) & Scenario #4 (Checking + 1 Repair Needed) cleanly distinguish all states; `Import Audio ↗` routes directly to Import | `presetAudio.verifyCatalog` · `describeNavigation('import')` (Simulated) |
| **O27** | `Available Local Audio` on Download landing (NOT a 3rd workflow tab); Download reveals ONLY `Default` \| `Preset` | Implemented strictly per owner correction; verified in screenshots `06`, `07`, `08`, `13`, `14` | Shared `verifyCatalog` projection (Simulated) |
| **O28** | Populated library & many roles on narrow mobile/desktop: primary actions visible, compact overview, no scroll traps | Primary actions (`Download Audio`, `Import Audio ↗`) sit in the top landing bar above profile cards; collapsible coverage trees prevent scroll walls | Verified at `1440px`, `390px`, `360px` (Simulated) |
| **O29** | Single shared draft across all preset entries, inferred type, empty cannot activate, explicit unassigned permission | Automated assertion verified `sameDraft === true`, `guardTriggered === true`, `staleRejected === true`; `Activate` disabled on empty draft | `presetDrafts` single-handle enforcement (Simulated) |
| **O30** | Other-profile ≠ corrupt; managed sample audition gate; no new physical delete; recipe delete keeps bytes | Integrity card explicitly shows `0 repair needed · Other profiles ≠ corrupt`; `▶ Sample (C4)` clearly tagged as C4 managed-media gate; Delete modal confirms bytes preserved | C1 status fix + **C4 Audition Gate** |
| **O31** | Lossless v2 portable live/mixed round trip, unavailable identities kept, Listening ZIP omissions | Area 4 documents & simulates v2 companion / v4 manifest, metadata-only live export, and Listening ZIP omission summary | Verified in C2-D fixtures (Simulated in prototype) |
| **O32** | Ordinary first-time user comprehension walkthrough without internal jargon | Plain vocabulary (`Single Voice`, `Voice Combination`, `Browser TTS`, `Local Audio`, `Preset`, `Available Local Audio`); zero `A4`/`RF`/`Global-Workspace` jargon | Ready for owner walkthrough |

---

## 4. C1 / C2 Engineering Interface Mapping

Direct mapping from prototype UI interactions to the actual accepted C1/C2 interfaces in `src/services/`:

| Prototype Surface / Action | Exact C1 / C2 Interface | Source File | Contract Notes |
| --- | --- | --- | --- |
| Read active system, ordinary banks, recipe status, preset list | `connection.presetAudio.read(workspaceUid)` | `bookQaSessionService.js:153` | Returns frozen `{ workspaceUid, system, warning, banks, recipeStatus, presets }`. Show `warning` if memory-only; fail closed if `recipeStatus === 'unsupported'`. |
| Subscribe to recipe / preference / coverage updates | `session.subscribe`, `ordinaryPlayback.subscribe`, `audio.subscribeCoverage` | `bookQaSessionService.js:176,211,215` | Keep all 4 areas driven by single authoritative snapshots. |
| Switch active playback system (`browser` \| `local` \| `null`) | `ordinaryPlayback.dispatch(uid, { type: 'select-system', value, expected })` | `bookQaPackagePlaybackPreferences.js` | Capture `expected: { system, packageId, source }`. Handle `STALE_BOOK_ORDINARY_AUDIO` by refreshing and reviewing. |
| Switch ordinary Single ↔ Combination (TTS or Local) | `ordinaryPlayback.dispatch(uid, { type: 'select-arrangement', system, arrangement, expected })` | `bookQaPackagePlaybackPreferences.js` | Does **not** activate the system — safe for inspection & editing. |
| Edit ordinary live voice/rate/pitch or Local Combination slot | `ordinaryPlayback.dispatch(uid, { type: 'set-entry', system, arrangement, target, expected, value })` | `bookQaPackagePlaybackPreferences.js` | Target carries `{ scope, channel, representation, owner }`. |
| Switch Local Single Voice atomically across representations | `ordinaryPlayback.dispatch(uid, { type: 'replace-single-channel', ... })` | `bookQaPackagePlaybackPreferences.js` | Preserves other channel and Combination bank. |
| Toggle Local missing-recording or unassigned fallback | `ordinaryPlayback.dispatch(uid, { type: 'set-fallback' \| 'set-unassigned', ... })` | `bookQaPackagePlaybackPreferences.js` | Two distinct opt-in booleans, both default `false`. |
| Available Local Audio & Player Local verified catalog | `presetAudio.verifyCatalog({ scope, optionsByChannel, expectedRevision, isCurrent, signal })` | `bookQaSessionService.js:172` | Single shared verified read model for both Player Local Audio and Audio Download landing. |
| Preset coverage verification | `packages.verifyCoverage({ packageId, recipeRevision, scope, optionsByChannel, ... })` | `bookQaSessionService.js:189` | Revision-pinned coverage readout. |
| Open / read / edit / discard / publish shared preset draft | `presetDrafts.open(uid, pkgId?)`, `.get(uid)`, `.replace(h, recipe)`, `.discard(h)`, `.publish(h, 'first-save' \| 'update' \| 'save-as')` | `bookQaPresetDraftService.js:31-89` | Enforces 1 draft per Book (`PRESET_DRAFT_OPEN`), CAS `expectedRecipeRevision` (`STALE_AUDIO_PACKAGE`), and inactive `first-save`/`save-as`. |
| Rename / Duplicate / Delete preset metadata | `presetAudio.mutate({ workspaceUid, action, packageId, expectedRecipeRevision, expectedRevision, recipe?, confirmed? })` | `bookQaSessionService.js:163` | Delete takes no `recipe` and `confirmed: true`; surface returned `warning` if preference cleanup fails. |
| Inspect next-start playability & activate preset | `presetPlayback.inspect(...)`, `previewActivation(...)`, `activate(preview)` | `bookQaPresetPlaybackService.js:119-134` | `previewActivation` excludes transient overrides; `activate` consumes review handle once and blocks `empty` drafts (`PRESET_NOT_PLAYABLE`). |
| Set / Clear temporary playback override | `presetPlayback.setOverride({ target, channel, representation, packageContext, live })`, `clearOverride(ctx, slotKey?)` | `bookQaPresetPlaybackService.js:140-171` | Connection-local, active V2 preset only, exact single target, non-unassigned slot only. |
| Direct download preview & confirm | `presetDownloads.previewDirect({ arrangement, variants, ...stamp })`, `confirm(plan, { signal, onProgress })` | `bookQaPresetDownloadService.js:21-47` | Combination variants must carry an explicit `selected`, `role`, `heading`, or `cardId` scope. |
| Save direct batch as preset draft | `presetDownloads.draftFromDirect(plan, { name, selections })` | `bookQaPresetDownloadService.js:48-88` | Requires explicit 1 `primary` + optional distinct `alternatives[]` per slot. *(See Gap #2.)* |
| Multi-preset download preview & confirm | `presetDownloads.previewPresets({ presets, scope, channels, representations, optionsByChannel, ...stamp })`, `confirm(handle, ...)` | `bookQaPresetDownloadService.js:13-20,45` | Pins distinct `{ packageId, revision }` tuples; cross-preset RF deduplication. |
| Contextual navigation descriptor | `presetAudio.describeNavigation({ action, scope, channels?, representations?, packageContext?, profile?, focusOrigin? })` | `bookQaPresetNavigationService.js:7-29` | Pure descriptor returning frozen destination (`audio-download/default`, `audio-download/preset`, `audio-import-export/import`, `preset-editor/edit`). *(See Gaps #1 & #3.)* |
| Portable & Listening Transfer | `packages.exportPortable`, `previewPortableImport`, `confirmPortableImport`, `audio.exportNormal` | `bookQaSessionService.js:187,208` | Preserves v1/v2 companion & v3/v4 manifest; `exportNormal` pinned to `packageContext` with omission report. |

---

## 5. Unresolved Interface Gaps & Visual Decisions (For Codex & Owner Before C3-B)

Auditing the actual C2 services alongside the B6 UX requirements identified **five concrete engineering/gate items** and **three owner visual sign-off decisions**. Per B6 §10, UI components in C3-B will **not** invent shadow persistence, shadow resolvers, or unauthorized bypasses for these gaps.

### A. Concrete C2 Interface Gaps Documented for Codex

| # | Gap & Exact Code Location | UX Impact | Recommended Resolution Before / Alongside C3-B |
| --- | --- | --- | --- |
| **G1** | **Single-Profile / Single-Channel Limit in `describeBookPresetNavigation`** (`src/services/bookQaPresetNavigationService.js:19-24`) | `describeBookPresetNavigation` rejects `profile !== undefined` whenever `target.channels.length !== 1` or `representations.includes('full-conversation')`, and accepts only one `profile`. Therefore, a book-level *"Download Missing Audio"* action from **Local Audio → Single Voice (both EN & ID missing)** or **Local Audio → Voice Combination (multiple role profiles)** cannot be described in a single call. | **Option A (Preferred for Codex):** Extend `describeNavigation` to accept an optional validated `profilesByTarget` / `profilesByChannel` map (or array of scoped profile targets) for multi-channel / Local Combination missing links. **Option B (No C2 edit):** Keep all `Download Missing →` links scoped per-channel / per-profile row (as demonstrated in this prototype's per-channel EN/ID buttons and per-role rows). |
| **G2** | **`draftFromDirect()` Writes All Non-Title Slots to `exceptions[]`** (`src/services/bookQaPresetDownloadService.js:63-88`) | When saving a Direct Download batch as a Preset (`Save Batch as Preset…`), `draftFromDirect` writes `mainTitle` and pushes every card/segment slot into `recipe.exceptions[]`, leaving `narrator`, `heading`, and `speakers` empty. Opening that draft in a Single/Combination Shared Preset Editor would show blank top-level role rows and a long list of card/segment exceptions instead of clean role assignments (and Single Voice mode expects `narrator` to hold the base voice). | **Option A (Preferred for Codex):** Enhance `draftFromDirect` so uniform role/book-scoped direct batch choices populate `narrator` / `heading` / `speakers` (and only truly card/sentence-scoped overrides land in `exceptions[]`). **Option B (UI-only fallback):** Render an explicit read-only grouped summary of `exceptions[]` inside the Shared Editor with an explicit user button *"Apply to Role Slots"* (never silent mutation). |
| **G3** | **Missing `action: 'tts'` and `action: 'create'` in `describeBookPresetNavigation`** (`src/services/bookQaPresetNavigationService.js:8`) | `describeBookPresetNavigation` only accepts `action` in `['download', 'import', 'edit']` and throws `INVALID_PRESET_ROUTE` if `action === 'edit'` without `packageContext`. Thus (a) clicking a role row inside **Player Settings → Browser TTS** to open that exact role/channel in **Audio TTS → Default**, and (b) routing **Create Preset** with a captured `focusOrigin`, currently lack a canonical `describeNavigation` descriptor. | Either add lightweight validated `'tts'` (carrying `{ scope, role?, channel?, focusOrigin }`) and `'create'` (or optional `packageContext` on `'edit'`) actions to `describeBookPresetNavigation`, or confirm that in-shell UI focus routing for Audio TTS / New Draft may live in the C3-B shell router without touching C2. |
| **G4** | **Temporary Override Granularity & Legacy V1 Presets** (`src/services/bookQaPresetPlaybackService.js:35, 140-165`) | `setOverride` requires `recipeVersion === 2`, an **active** preset, a **single exact native target** (`targets.length === 1`), `!full-conversation`, and a **configured primary** (not `unassigned`). Meanwhile, existing V1 recorded recipes cannot use `presetPlayback.inspect`, `previewActivation`, or `setOverride`. | Confirm for C3-B: (1) Override UI selects an exact target (e.g., Card/Unit/Segment or specific slot) or should Codex expose a role-scoped batch helper? (2) Legacy V1 presets show a clean *"Legacy Recorded Preset (v1)"* badge using existing legacy playback/activation, with an explicit *"Edit & Upgrade to v2"* path in the Shared Editor. |
| **G5** | **Managed Sample Audition (`C4 Gate`)** (`PROLINGO_V6_F6_C2_NEON_HANDOFF.md:45`) | C2 intentionally deferred sample audition so no unmanaged `<audio>` element overlaps with the active transport. | Prototype renders `▶ Sample (C4)` purely as a labeled placeholder. C3-B will **not** ship an unmanaged audio host; managed audition waits for the accepted C4 media-ownership contract. |

### B. Owner Visual Decisions Awaiting Sign-Off Before C3-B

1. **Mobile 4-Area Tab Bar at `360px–390px`:** Confirmed clean zero-clipping two-line wrapping (`Player Settings` · `Audio TTS` · `Audio Download` · `Audio Import & Export` — see `screenshots/12-mobile-390-player-hub.png` and `16-mobile-360-narrow-tts.png`). Please confirm whether you prefer these full two-line labels or shorter mobile labels (`Player` · `TTS` · `Download` · `Transfer`).
2. **Player Settings Subview Split (`Playback System & Presets` vs `Playback Behaviour`):** Keeps all 3 expandable playback systems scannable above the fold on desktop and mobile while preserving every accepted F6-A playback behaviour control in Subview B. Please confirm this split.
3. **Populated `Available Local Audio` Folding Threshold (4+ Profiles):** Currently shows all 4 compact profile rows (collapsed coverage trees) with `Download Audio` and `Import Audio ↗` pinned right in the top card header. For books with 6+ recorded profiles, should C3-B default to showing the top 3 profiles + a `"Show all N profiles ▾"` toggle so the `Download Audio (Default | Preset)` panel stays even closer to the fold?

---

## 6. Verification Record (F6-C3-A)

- **Tool:** Headless Microsoft Edge (`msedge.exe --headless=new` via CDP) serving `prototype/prolingo-f6-c3-a-audio-ux-prototype.html` locally on `127.0.0.1`.
- **Viewports Verified:** Desktop `1440×920` (Dark & Light themes), Mobile `390×844` (2× DPR), Narrow Mobile `360×780` (2× DPR).
- **Automated Checks Passed:**
  - `16 / 16` views passed `document.documentElement.scrollWidth <= window.innerWidth` (zero horizontal overflow).
  - `0` runtime JavaScript / console errors.
  - `5 / 5` interactive state invariants passed (`expandDidNotActivate`, `sameDraft`, `guardTriggered`, `arrivedImport`, `staleRejected`).
  - Visual inspection completed on captured PNGs (`01`–`16`) confirming typography, contrast, purple/green semantic differentiation, mobile wrapping, and empty/populated states.
- **Limitations (Honest Disclosure):** Simulated HTML prototype in emulated headless desktop/mobile viewports only. Not runtime proof, not physical Android hardware validation, not live TTS synthesis, and not a substitute for C3-B / C5 / R2 verification.
