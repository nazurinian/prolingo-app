# ProLingo V6 — F6-B7: Final Owner Audio Download & UI Contract

**Date:** 2026-12-09  
**Status:** Consolidated owner design decisions for C3-B implementation; not runtime acceptance.  
**Scope:** Book Audio Control Center, with binding corrections to Audio Download.  
**Repository:** `nazurinian/prolingo-app`  
**Worktree:** `prolingo-p12-integration-qa`  
**Branch:** `test/text-v2-uat`  
**Reported local baseline:** `cded56e672dab7f0c7e31034ba21cf40b56ebab3` (F6-C2-HF1).

## 0. Authority, baseline and delivery boundary

This document is the consolidated owner UX amendment to B6 and its C2-HF1 amendment. It supersedes conflicting C3-A prototype choices and earlier illustrative chat mockups, especially for Audio Download. All compatible B6 engineering and safety requirements remain binding. Do not rewrite historical B4/B5 or prototype evidence. Preserve F6-A accepted Reader and Global Player layouts.

Read these repository documents before implementation:

- `docs/milestones/book/F6/PROLINGO_V6_F6_B6_FINAL_AUDIO_UX_AND_ENGINEERING_CONTRACT.md`, including the HF1 amendment.
- `docs/milestones/book/F6/PROLINGO_V6_F6_C2_NEON_HANDOFF.md` at the local HF1 commit.
- `docs/milestones/book/F6/f6-c3-a-audio-ux-prototype/F6_C3_A_UX_AND_INTERFACE_ALIGNMENT.md` and the C3-A prototype.

C2-HF1's agent report states that EN/ID projections, multi-profile routes, authorized uniform-role preset mapping, exact and atomic role overrides, and targeted fixtures passed. It reports 14 changed files, a clean local branch one commit ahead of origin and zero paid generation calls. These are reported results, not independently verified remote source or owner UAT. The local-only SHA must be checked on the actual owner worktree. No claim is made here that the latest four-set UI model is already fully supported by the core. HF1's extended Single Voice heading encoding requires HF1-aware readers for affected isolated libraries; do not silently downgrade, rewrite or migrate them.

This document records design decisions, not authorization to push, deploy, migrate a database, call paid providers or start a separate milestone. C3-B starts only with owner authorization. Use a focused interface preflight; report real incompatibilities to Codex instead of creating parallel business logic in Neon UI.

## 1. Owner objective and design priority

**Open → choose → download → use.** The owner wants a simple daily-use workflow, not an audio database administration console. Rich internal verification is mandatory; rich technical presentation is not. Progressive disclosure means show only what is needed for the action at hand. Avoid repeated coverage panels, raw identifiers, fingerprints, stale/revision terminology, verbose badges, mandatory technical explanations, unnecessary modal chains and nested page scroll traps.

Use C3-A Neon/Gemini as the visual reference where accepted, not as the overriding contract:

| Area | Binding direction |
| --- | --- |
| Player Settings | Gemini design is an acceptable base; simplify dense controls and status repetition. Preserve Playback System & Presets and Playback Behaviour. |
| Audio TTS / Browser TTS | Preserve Gemini's accepted Audio TTS overview, role hierarchy, editor and voice-selection interaction. Do not redesign a good area merely for uniformity. |
| Audio Download | Owner-directed design in this document is the primary reference. Rework the prototype workflow where it conflicts. |
| Audio Import & Export | Preserve existing transfer capability and improve direct navigation as needed. |

Keep four top-level areas and the existing shared contextual preset editor, not a fifth primary workflow. Respect actual-vs-prospective playback labels, exact source, and the two accepted actual playback information surfaces. Language viewing or editing, opening panels, saving a download configuration, downloading recordings and saving a new preset must not implicitly switch playback system, activate a preset or overwrite ordinary voice banks.

## 2. Audio Download landing: one inventory, two actions

- Default landing is **Available Local Audio**, a compact current-book recording overview, not a separate Inventory workflow tab.
- Two informational tabs: **EN** and **ID**. Viewing either is read-only and does not change any download language choice or playback configuration.
- Compact voice/profile rows, optional render variants and expandable role/content coverage; show detail only when requested. Preserve accurate Full/Split/Title/Heading distinctions and explicit checking/repair state where necessary. Counts belong in this detailed information area, not repeated through the download editor.
- Primary actions: **Download Audio** and **Import Audio**. Keep both easy to find even with long collections. Import opens the existing Import view directly; neither navigation executes work.
- Contextual missing-audio actions prefill the exact requested profile, channel, target and representation using the validated HF1 route. They are explicit navigation requests, not auto-download. Do not create a parallel generation command.
- Do not display the full download form by default. Reveal it only after an explicit Download Audio or contextual missing-audio action. Provide a clear return path and protect unsaved work.
- Full inventory, picker annotations, target eligibility and final preview must derive from the same authoritative verified catalog. Generation catalog still supplies compatible downloadable voices; live browser voices and verified recordings are not interchangeable catalogs.

## 3. Download workflow and single editor

### 3.1 Top-level method

Download Audio has two methods: **Default** and **Preset**. Default has two arrangements: **Single Voice** and **Voice Combination**. Keep the labels and hierarchy clear; do not invent a separate Multiple Voices arrangement.

### 3.2 Default: one to four configurations

The owner sets the number of configurations first, using a compact +/- stepper (1–4). Do not use a count dropdown. Tabs are labelled **Batch 1**, **Batch 2**, **Batch 3**, **Batch 4** as applicable, not preselected voice names. A saved indicator may be unobtrusive.

There is **one shared editor surface**. Each batch tab has its own read/write holder, not a stacked editor or expandable configuration card. A tab change displays that holder without changing any other holder. Mobile tabs must fit or scroll horizontally without moving the whole page sideways. Provide a clear active state. No silent loss of dirty changes on tab switches, count changes, method changes, navigation or book changes.

Initial state is blank except the count of one. No voices, download languages, All mode or target checkboxes are implicitly selected. Existing explicit contextual routes are the exception: prefill only the user's validated requested intent. Do not copy ordinary playback automatically; any reuse of an existing configuration is explicit.

### 3.3 Exact order within a batch

1. Choose batch tab.
2. Choose download languages: independently select **EN** and **ID**, one or both. Unselected language controls do not occupy space. Disabling a channel excludes it from this operation without deleting its draft settings.
3. Choose voice configuration using the familiar Audio TTS picker interaction, with the compact availability-aware mode in section 5. Show only requested languages. Use one Single Voice box per selected language; use the complete role editor for Voice Combination. The engine, render pitch and rate remain editable even when a voice option is disabled.
4. Choose **All** or **Selected**, and the applicable audio representation(s). All/Selected describes coverage, not Full/Split. Show target hierarchy only when Selected or explicitly inspecting All. Full/Split eligibility must be known before locking a voice as Ready; see section 5.
5. **Save Configuration** for this batch. The bottom summary updates only after explicit save. This is a staged download configuration, not a permanent preset, a recording write or a playback preference write.
6. Return to the top and select the next batch tab. Do not force a new page or require re-entry of saved values.
7. A single bottom **Download Summary** represents all saved holders. Review the saved selection and use the existing immutable preview/confirm executor for one combined download run. No automatic download after Save.

Batch language selection is independent: e.g. Batch 1 EN, Batch 2 ID, Batch 3 EN+ID. When both languages are chosen, show two clear voice sections and one shared content target hierarchy for the set. A parent represents all eligible descendants in the selected channels; a target already available in EN but missing in ID remains eligible for ID only. Do not require the user to operate two duplicate trees. Different per-language scopes can be expressed using different batches. Preserve exact prefilled channel-specific scopes where provided; do not widen them.

### 3.4 Holder lifecycle (implementation guidance)

Maintain stable holder IDs, selected languages, exact profiles/role assignments, render settings, representation selection, scoped target intent, saved snapshot and dirty state. This is UI draft state until explicit operations. It must not be a competing catalog, resolver, download executor or persistent playback store.

Changing a holder's inputs invalidates its saved validity and any earlier preview, while preserving user selections where still valid. Keep dirty changes or use a clear discard confirmation; never silently download an older saved snapshot when a newer dirty edit exists. Removing a configured holder requires clear confirmation. Blank, incomplete or duplicate requested work cannot be silently included or dropped. A user can intentionally remove unused holders. A completely satisfied/no-op holder should be explained briefly rather than forcing useless synthesis. The final action must be disabled until the included holders have valid saved configurations and the authoritative preview is current.

The 1–4 cap applies to Default configuration sets, not to the total voice roles, stored recordings, target count or lifetime downloads. Preserve existing core limits and transfer/preset capabilities; do not arbitrarily lower global limits or change the database schema. Existing multi-preset selection remains available under its existing limits unless the owner explicitly decides otherwise.

## 4. Arrangement semantics and target hierarchy

### 4.1 Single Voice

Each holder supplies one exact generation profile per selected language, applied globally to its chosen eligible targets. Example: Batch 1 EN Ryan for all, Batch 2 EN Sonia for some James sentences, Batch 3 EN Libby for one sentence. No dropdown on each sentence and no default voice selection.

### 4.2 Voice Combination

Each holder represents one complete independent cast/configuration, using the accepted Audio TTS hierarchy: Main Title, Heading, Narrator Split/Full, Speakers and applicable scoped entries. Voice selection belongs to the role, not to every sentence. The same holder has one target selection covering its configured roles. Example:

| Role | Batch 1 | Batch 2 |
| --- | --- | --- |
| James | Libby | Sonia |
| Ticket Officer | Thomas | Ryan |

There is no automatic Cartesian product of these casts. Batch 1 is Libby + Thomas; Batch 2 is Sonia + Ryan. Do not replace this with a variant collection nested independently inside each role. Internal planner flattening is fine if set ownership and pairing survive through preview, execution, summary and preset conversion. Full Conversation retains its ordered native Split inputs and composition semantics, not an invented speaker-specific Full Conversation recording. Narrator Full and Split retain their supported independent assignment semantics.

For Selected, configure only the roles needed by the requested targets; no requirement to fill unused roles. The editor must allow access to Selected while some unused roles remain unconfigured. All requires valid coverage/intent for its requested eligible missing work; don't guess missing role voices. Show an actionable short prompt for an unconfigured required role. Do not silently drop requested work.

### 4.3 Hierarchical target control

Support Main Title, Headings, Narrator and Speakers with real book structure underneath (Card → Section/Turn → Sentence; applicable heading/title and Full representations separately). Use stable target identities, not labels or list indices. A Speaker such as James may occur in multiple Cards/Turns; display sufficient context to distinguish them. Every parent checkbox represents eligible descendants. Expansion is navigation only and does not change selection. Selected starts empty unless explicitly prefilled. Parent partial state must reflect the selected eligible descendants; ready descendants remain visible and are not counted as pending selection.

- **All:** select all eligible missing requirements in the selected configuration and representation(s), excluding verified ready work. A user must explicitly choose All.
- **Selected:** check one or many groups or individual native Split sentences, down to a single sentence. One tree per holder, not one voice picker per sentence. Already verified ready requirements are green **Ready** and nonselectable. A parent with both ready and missing children remains selectable for the missing children.
- Full/Split is a different dimension: a single sentence selection does not silently generate an entire Full Card or Full Conversation. If a Full representation requires a wider scope or ordered inputs, expose the real requirement and obtain explicit selection or use existing validated composition semantics. Never treat a composed result as a stored Full asset if it isn't one.
- Catalog checking, unknown availability and repairs must not be presented as green Ready, or as ordinary safely downloadable missing work unless the existing core authorizes it. Short user-facing status on the affected control is sufficient. Keep the technical cause in optional details or diagnostic output.

## 5. Custom voice dropdown: minimal visible state, accurate eligibility

Reuse or adapt the accepted Audio TTS voice-picker component. A compact custom dropdown/listbox supports two aligned columns: voice name (left), short status (right). Keep its engine and render controls in the familiar voice editor. The owner explicitly does **not** want a second inventory, coverage cards, progress bars, numeric counts such as 74/74 or 4 missing, filters or raw stale/fingerprint/revision messages in this dropdown. Eligible voices display normally with no mandatory suffix.

Illustrative EN James options at default pitch/rate:

```text
Ryan                     Ready    [disabled]
Sonia                             [selectable]
Libby                             [selectable]
Thomas                   Batch 1  [disabled]
Aria                              [selectable]
```

The annotations are not an independent data authority. In a normal closed dropdown, show the selected name and any necessary concise status only. Keep disabled options visible so the user knows they exist. Keyboard/touch navigation, accessible labels for disabled reasons, focus restoration, outside-click/Escape, theme contrast, and mobile viewport behavior must remain correct. No decorative full-width extra inventory. Existing search may be retained for long voice catalogs, not required as a new inventory/filter workflow.

### 5.1 Distinct duplicate and readiness tests

**Within the current Default operation:**

- Single Voice: prevent the same exact generation profile in another batch for the same language. Consolidate its chosen targets within one holder.
- Combination: prevent the same exact generation profile in the same canonical role and language of another batch. Other roles may still use that profile. Preserve valid independent slot/representation semantics inside a holder; do not forbid using one voice as both Narrator and another role.
- Exact profile identity uses existing core canonical engine, voice identity, language and render settings (including render rate and pitch); preserve existing renderer/codec identity where applicable. Do not compare display names only, playback multiplier or unnormalized slider strings. Different supported pitch, render rate or engine produces a distinct profile.
- Example: James Ryan +0 Hz is in Batch 1. Batch 2 James Ryan +0 Hz is disabled and labelled Batch 1; Ryan +5 Hz is allowed if otherwise eligible. Batch 2 Emma Ryan +0 Hz is not blocked merely by James. The same rule works when an earlier batch is edited after a later batch. Detect conflicts across all included holders, including active draft conflicts where applicable, and require explicit resolution before Save/Confirm. Do not silently replace selections.
- Preset downloads may legitimately reference the same physical asset in several saved recipes. Do not apply the Default-holder duplicate restriction to distinct existing presets; preserve logical ownership and exact physical deduplication.

**Across completed downloads:**

- Green **Ready**, disabled for download, only if verified exact profile coverage is complete for the relevant book/role/channel and eligible requested representations. Partial or absent coverage is selectable and needs no numeric annotation in the dropdown.
- Never mark Ryan Ready because a different voice/profile is complete. Never disable a profile globally when only Split is complete but a supported Full/Title/Heading target remains missing. If representation or scope has not yet been narrowed, use a conservative relevant coverage domain or expose the existing representation control early enough to evaluate it. Do not use an assumed Split-only denominator to hide valid Full work. Re-evaluate when selection changes. The owner order remains language → voice → targets.
- Change pitch/rate/engine and re-evaluate all option states using the exact current verified variant; render controls remain available even if all default options are disabled. Keep compatible current selections where valid; if a change creates a conflict, block save/confirm with a short corrective message, rather than silently choose another voice. Do not clear unrelated draft settings.
- If a role is complete, it can remain unconfigured/skipped for missing-only generation; the user must not be trapped by a disabled picker. For another render variant the role may become eligible. Do not infer a permanent preset assignment merely from ready status.
- If checking cannot establish readiness, do not claim Ready. Show short Checking/Retry/Needs attention only where essential. No technical error vocabulary in the normal workflow.

### 5.2 Target behavior

Once the profile is selected, the hierarchy uses the same verified data. Ready leaves are green and disabled/unchecked for download. All and parent selection include only eligible missing work. A partial profile can be reused in a later operation to complete only its missing targets. Different pitch/rate is not falsely marked ready because the default variant exists.

Core may also discover exact reusable assets or composable requirements. Do not request new synthesis for these merely because no target binding exists; retain the existing safe rebind/composition planning, and keep the preview truthful about work that will occur. Do not label an unverified asset Ready. Never silently perform repair, overwrite existing audio or consume paid generation outside explicit confirmation.

## 6. Summary, execution and use

One summary at the bottom of the download form, not a second catalog. Show each saved batch with language(s), voice or compact cast summary, All/Selected and concise scope/representation. Detailed role/target information is optional and expandable. Provide a route to edit a batch that returns focus to the shared editor. Avoid duplicating the complete editor below.

Primary final action should be easily found, e.g. **Download Audio**. Use the existing verified preview and explicit confirmation boundary (can be an integrated compact review or a confirmation surface, not a second long configuration wizard). Distinguish the requested logical work from unique synthesis, reuse, composition and blocked work internally and in review where needed for informed confirmation or applicable cost/budget limits. Do not burden routine users with technical counters. A simple human-readable total of work to be done is useful when needed; exact technical details may be expanded. No-op completion says **Already available** or equivalent, without executing synthesis.

After success or partial success, refresh the shared verified catalog and applicable statuses; the next download requests only missing work. Preserve committed successful audio on failure/cancel. Offer retry of remaining eligible work through the existing executor, with fresh validation. Never show failed or incomplete work as successful. Existing recordings must become discoverable in Player Local Audio and applicable presets after verification. Do not silently activate a voice/preset or change playback settings. Provide a simple route to Player Settings if useful, preserving user choice of playback source.

## 7. Presets and permanent recipe intent

Preset method: choose one or multiple saved presets, requested EN/ID/both, applicable target scope and representations; preview and confirm once. Use existing recipe revisions and exact ownership. Complete missing recorded-primary requirements only; preserve pure-live preset intent and show it as non-downloadable where relevant. Explicit supported alternative downloads remain distinct. Do not turn live-primary slots into recorded ones automatically, synthesize all fallback variants by default or alter a saved preset on download.

Save Configuration is not Save as Preset. Explicit Save as Preset may use one selected Single Voice or one selected Combination holder, preserving exact voices, languages, authorized scope and real exceptions. Keep the accepted shared contextual preset draft workflow. Separate saved presets for distinct casts are natural; use existing explicit primary/alternative choices if the user requests merging, never merge/cross-pair batches automatically. Do not add a bulk preset editor or mandatory merge wizard just for this milestone. First save, Save As, duplicate and import remain inactive; update existing recipe only through its explicit revision-fenced editor.

A partial download may contribute to a preset; scope-specific selections must not be promoted into broader base assignments without the explicit authorized intent required by HF1. Existing V1 behavior remains compatible; no silent V1-to-V2 conversion or downgrade.

## 8. Engineering boundary and focused interface preflight

Neon owns UI rendering, holder orchestration, focus/scroll, navigation and progressive disclosure. Codex owns canonical eligibility, audio identity, verified catalog, immutable planner/executor, versioned recipe/ownership and persistence. ChatGPT/owner review scope and acceptance. No second resolver, availability truth source, recording cache/store, recipe authority or execution path in UI.

Before wiring, read the actual HF1 handoff/source at the reported local SHA and check only the relevant interfaces:

1. Can 1–4 independent holder configurations with distinct language, role/profile, representation and target sets be mapped losslessly to one direct preview/confirm operation? Can combination grouping survive without automatic cross-product or implicit widening?
2. Can the existing verified catalog provide exact-profile eligibility for the compact dropdown and the nested target tree, including reusable/composable, partial/ready, unknown and repair states? Can it evaluate requested representation correctly before Ready lockout?
3. Can the existing canonical profile identity support the scoped Default duplicate rule, with equivalent normalized settings recognized and distinct pitch/rate accepted? Preserve executor dedup even for different logical owners/presets.
4. Can contextual routes retain exact profile/channel/target/representation and set intent without executing or broadening them? Can draft-to-preset use the selected holder and preserve authorized scope?

If a capability is missing, report precise command/shape, minimal reproduction and required change. Codex makes the focused core change; Neon must not approximate correctness with guessed UI counts or fake a working planner. Use existing capabilities where sufficient. A missing interface is a real implementation gate, not permission to redesign the core or rerun unrelated audits. UI-only work not dependent on the missing interface may be separated if safe and authorized.

Respect B6 playback overrides, old-library isolation, exact revision validation, protected preferences, no unauthorized cross-tab changes and transfer compatibility. Do not access the owner's existing QA DB. Use isolated `prolingo_book_d3b_qa_c2_*` libraries/local fixtures. No IDB schema changes, canonical migration, new dependencies, paid generation, production deployment, release version change, or push without separate authorization.

## 9. C3-B acceptance matrix (supplement to existing O01–O32)

| ID | Focused acceptance case |
| --- | --- |
| B7-01 | Landing opens compact Available Local Audio, EN/ID read-only, Download/Import discoverable; no download editor until explicit action. |
| B7-02 | Count 1–4, stable Batch 1–4 tabs, one editor, initially no chosen language/voice/target. No dropdown for count or stacked batch editors. |
| B7-03 | Each batch can independently choose EN, ID or both. Only corresponding voice sections appear; deselection retains stored draft intent. |
| B7-04 | Save Batch 1, edit Batch 2, return to 1; exact settings and targets retained. Dirty edit, reduction or navigation cannot silently lose/execute work. |
| B7-05 | Single Voice Ryan all, Sonia selected James, Libby one sentence: one combined preview, exact independent target sets. |
| B7-06 | Combination 1 James Libby/Ticket Officer Thomas; Combination 2 James Sonia/Ticket Officer Ryan. No cross pairing; independent targets. |
| B7-07 | All/Selected explicit; role/Card/Section/Turn/Sentence selection, parent cascade and partial state, expand has no selection side effect. Single sentence only requests exact Split unless wider representation explicitly authorized. |
| B7-08 | Two-column dropdown: ready and in-batch disabled with short statuses; eligible rows normal; no numeric coverage clutter, progress bars or second inventory. |
| B7-09 | Default duplicate checks across all included tabs: same language/profile Single; same language/role/profile Combination; distinct pitch/rate allowed, other role allowed. Render change and reverse edit revalidate. |
| B7-10 | A completed profile cannot be downloaded again for complete relevant coverage; partial profile remains selectable; All selects missing only, ready leaves green/disabled. |
| B7-11 | Split complete but Full missing, or default pitch complete but +5 Hz partial: do not incorrectly lock all valid work. Both-language mixed readiness handled correctly. |
| B7-12 | Selected with only James configured works without filling unrelated roles. Unconfigured required selected role produces actionable guidance, not silent omission. |
| B7-13 | Bottom summary reflects saved holders; dirty/stale/conflicting inputs prevent confirmation. Preview uses actual authority, dedup and explicit confirmation. No accidental playback or preset changes. |
| B7-14 | Existing preset and multi-preset missing-only downloads, live-only/mixed intent, explicit Save as Preset of selected holder and scope/alternative correctness. |
| B7-15 | Cancel/partial failure preserves committed bytes; refresh/retry shows remaining work; successful recordings are discoverable in Local Audio without activation. |
| B7-16 | Desktop/mobile natural-use: familiar Audio TTS and Player layout, no unnecessary duplicated data, accessible picker and stable scroll/focus. Owner can open, choose, download and use without understanding internal status vocabulary. |

Use targeted tests and screenshots only for changed behavior; avoid a new full prototype and repeated broad audits. Include populated, empty, partial, fully ready, distinct render variant, both-channel and checking/repair fixtures. Existing C2/HF1 regressions should be run only as needed for changed interfaces. Physical Android/provider/MediaSession acceptance remains at the designated release gate; fixture success is not owner UAT.

## 10. Delivery and sequence

Recommended repository path for this new amendment:

`docs/milestones/book/F6/PROLINGO_V6_F6_B7_OWNER_AUDIO_DOWNLOAD_AND_UI_CONTRACT.md`

Record the design contract without rewriting B6 historical evidence. When owner authorizes C3-B, begin from the actual local HF1 baseline plus the contract commit. Neon implements the accepted C3-A areas and the owner-directed Download workflow. Preserve independent runtime verification and atomic scoped commit(s). Return SHA, exact changed-file manifest, concise test results, desktop/mobile evidence, remaining blockers and any design deviation. Do not push without authorization.

Remaining sequence is unchanged: C3-B runtime UI → C4 integration/managed sample audition → C5 focused Codex functional verification → final mobile polish and owner UI Freeze → R0–R3 Stable release gates. Do not reopen unrelated Reader/Global Player/Book Data work or add post-Stable features.

**Owner design rule:** the UI remains simple even as the audio library grows. Full information lives in one inventory; the picker offers only the short decision-making status, the tree only asks what to download, and the summary only describes what will run. All exactness and safety stay in the underlying engine.
