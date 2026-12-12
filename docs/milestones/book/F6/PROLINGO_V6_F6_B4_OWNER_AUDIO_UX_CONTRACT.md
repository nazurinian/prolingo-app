# ProLingo V6 — F6-B4 Owner Audio UX Contract
**Date:** 2026-12-09  
**Status:** Owner design direction for independent review (F6-B4/B5); NOT implementation approval, NOT F6-B6 final engineering contract.  
**Scope:** Book ENV audio UX — final major system redesign intended before Stable.  
**Runtime baseline:** 5326e487c93a136e21c10fc1db15f81a38828467 (F6-A accepted).  
**Purpose:** Record the owner's complete revised concept after the three independent F6 proposals, including the corrections made during the discussion. This is the common input for each agent's next independent evaluation, not a mandate to defend any previous proposal.

## 0. Reading rules and precedence

- MUST = explicit owner direction / agreed product intent, subject to engineering feasibility review. PROPOSED = assistant synthesis or a possible implementation; not yet owner-approved as a technical contract. OPEN = requires decision or evidence.
- Later corrections in this document supersede earlier conversational mockups. All previous mockups were illustrative, not working features, actual catalog results or accepted coverage counts.
- This document governs the desired UX direction, not storage schemas, resolver policy, migrations or releases. Existing accepted F3/F4/F6-A safety and persistence contracts remain authoritative until explicitly revised through F6-B6.
- Review independently against the assigned agent's own immutable earlier proposal and the runtime baseline. Do not read another agent's proposal, screenshots, prototype or review. Do not treat this document as a summary of their proposals.
- Do not implement, refactor, migrate, deploy, run paid generation, change owner DB or alter production in B4/B5. Review and prototype/evidence documents only.
- Import & Export design is intentionally not finalized; preserve current working capabilities.
- This is intended to be the last major audio-system patch before Stable, not permission to rush or skip blockers. Keep the scope controlled; any extension needs clear necessity and owner approval.

## 1. Why the owner is changing the design

The current audio UX exposes implementation concepts (Global/Workspace, inherited settings, Standard/Package authority, target generation, local profiles, etc.) too early. The owner finds it technical, fragmented and insufficiently informative. A user often selects a voice in one place, must find another place to download, and cannot confidently tell what will actually play. The existing features are valuable; the goal is to make them discoverable and usable without learning internal architecture.

The key insight is that browser/device live voices, generation-provider voices and verified saved recordings are different catalogs and capabilities. A browser switch can change available live voices without changing what is downloadable or already stored. Do not assume everyone uses Edge. A single visual picker component may be reused, but not one shared catalog, identity or assignment that silently rewrites every purpose.

Owner examples:
- Experiment with browser voices freely; copy a compatible voice to a download request only when wanted.
- On Chrome, use a browser-native voice for one role, while using stored Edge-generated Sonia or Ryan for another, when configured.
- Download several voices now without changing what is currently being played.
- If a recording is partial (even one verified item), it is available as a partial profile, not a complete voice and not absent.
- Reuse previously downloaded exact recordings across roles and presets when identities match; do not generate again merely because a new preset is created.
- After finding favorite setups, switch presets directly in Player without revisiting Audio TTS or Local Audio every time.

## 2. Four top-level areas — explicit ownership

| Area | Owns | Does NOT own |
|---|---|---|
| Player Settings | Playback system selection; general playback behaviour; expandable readiness information; manual Local Audio selection; preset list/activation/metadata CRUD/override | Editing ordinary live voices; editing the full saved preset voice configuration inline; generation jobs or download settings |
| Audio TTS | Ordinary live voice configuration, plus live-preset editing surface (latest split direction) | General recording downloads; automatically changing playback source or recording assignments |
| Audio Download | Direct generation, scopes, batch, preview, progress, recording inventory; download saved preset requirements; recording-preset configuration editor (explicit edit context only) | Activating a preset for playback; ordinary Audio TTS settings; silently altering a saved preset during a download |
| Audio Import & Export | Existing transfer/backup/restore/listening export capabilities | Final new UX is OPEN |

MUST: exactly these four main areas for the present concept; there is no fifth top-level Preset Manager. Preset management starts in Player, editing is routed to its appropriate editor. Audio TTS and Audio Download may offer contextual Preset subviews, not independent preset libraries or playback selectors.

One action has one authoritative editing location. Read-only information may appear in multiple places. Navigation is permitted, duplication of editors/actions across menus is not.

**Clarification of a corrected earlier rule:** no actual download action, target selection, preview, progress, retry or generation inside Player. A contextual link such as “Open Audio Download” / “View missing audio” is permitted and desired, provided it actually navigates to Audio Download with the exact selected scope/voice/variant/preset revision prefilled. The user must not have to reselect the same things. It does NOT start a download. This supersedes both the earlier “Complete Missing” button doing work in Player and the later overly strict interpretation that even navigation was prohibited.

## 3. Shared user-facing vocabulary and interaction pattern

MUST: replace Global/Workspace/Custom as primary mental models with:
- **Single Voice**: one voice per language for all applicable content; EN and ID are independent, not necessarily the same voice.
- **Voice Combination**: explicit voices by content/role. No user-facing inheritance maze. The same label and layout pattern wherever it makes sense, with distinct underlying purposes.
- **Preset**: named, reusable playback setup, not an audio file bundle or merely a generation job.
- **Live TTS / Browser TTS**: direct speech at playback time (Browser TTS is the current label; future engine-neutral terminology may evolve).
- **Local Audio**: verified saved audio played from storage.
- **Download Audio**: generation and storage of recordings.
- **Override**: a playback substitution, never a saved preferred-voice edit.

The existing internal names/metadata can remain behind an adapter if feasible. Do not remove accepted functionality because terminology changes. Exact label choices and copy need UX review, including mobile lengths.

Shared hierarchical editor pattern:
1. At the top, comprehensive, readable overview of the currently configured voices, channels, render/live settings where relevant, source and status.
2. A click on a row opens/selects the exact corresponding lower editor (and scrolls/focuses appropriately); the user does not repeat role selection. Opening a row does not change configuration.
3. Below, ordered collapsible sections that can be configured sequentially from start to finish, or individually using the overview.
4. Logical sections: Title & Headings; Narrator/Sections (including independently configurable Full Paragraph vs Split); Speakers/Turns in stable order; existing scoped Card/Section/Turn/Sentence exceptions where applicable. Full Conversation semantics remain role-aware. Do not imply a separately synthesized single narrator for a multi-speaker full conversation.
5. EN/ID channels, supported representation, voice identity, appropriate speed/pitch and actual availability must be clear. Avoid long duplicate summaries and unnecessary nested menus.

PROPOSED: maintain distinct saved Single Voice and Voice Combination settings where both are meaningful, so changing view or mode does not erase the other. Review legacy migration/projection, not automatically approved. In Player only Local Audio has these two tabs directly; ordinary TTS arrangement is edited in Audio TTS, preset arrangement in its editor.

## 4. Player Settings — one information and playback hub

Three mutually exclusive playback systems: Browser TTS, Local Audio, Preset.

MUST: expand/collapse all three information boxes independently of activation. A user can inspect an inactive system without switching playback. Only explicit selection changes the active system. Preserve existing general playback behaviours (sequence, repeat, delays, title/heading read/show, Full/Split, scopes etc.) in appropriate player controls without adding voice/render editors. Do not conflate ordinary listening-rate controls with live voice speed or generation rate; placement of any existing local listening-rate control must be reviewed, not silently deleted.

### 4.1 Browser TTS
- Read-only overview: current browser, platform, detected voice sources (browser, system voices; future AI when configured), available/unavailable voice identities, active arrangement, complete voice summary.
- Can inspect the actual available voice list by source/engine/language; do not pretend detection can distinguish providers that the browser API does not expose reliably.
- Link to Audio TTS with relevant context to edit. No Single Voice/Combination selection or live voice editor in this Player box.
- Playback uses the ordinary Audio TTS configuration (not an unrelated preset or download target).

### 4.2 Local Audio
- Two tabs: Single Voice and Voice Combination. This is the one playback system whose actual manual selection is here, since it has no separate Local Audio settings page.
- Single: clear large selection box for existing recording profiles, independently EN and ID, with render variant and availability. Show partial profiles even if only one verified item exists; no fake “ready”.
- Combination: select existing recording profiles for relevant content/roles/channels. Can freely combine Sonia, Ryan, Libby etc. without having to create a named preset. Not an editor for generating new voices.
- Both show detailed coverage, not only progress bars. Expand from book to card/section/turn/sentence, role, language, title/headings and representations; distinguish missing vs ready vs composable vs invalid/unverified. Display exact missing scope and what already exists, including partial profiles.
- Contextual navigation to Audio Download prefilled with selected profile(s), missing scope and correct representation; all actual download actions there.
- Under recording selection: override controls and information about which live voice(s) will substitute when preferred audio unavailable. Single follows the ordinary TTS Single Voice configuration; Combination follows the ordinary TTS Voice Combination configuration. Show the real target and whether available. Do not force the currently selected ordinary arrangement to change.

### 4.3 Preset
- More detailed than the two other boxes because a preset is a complete reusable listening setup.
- Default view is Read: list saved presets, names, source type, engine(s), arrangement, coverage, missing/unavailable details, overrides, and active indicator. Can expand details without activation.
- Empty state: no fictional preset, clear empty information and Create Preset action. No voice editor in this empty list.
- Create, Read, Update metadata (e.g. Rename), Duplicate, Delete, activate and route Edit configuration; actual voice editor is a separate context in the appropriate Audio TTS / Audio Download area. CRUD must not implicitly start generation. Delete a preset recipe must not delete shared recordings. Active deletion must leave a clear safe playback state.
- Source/engine info is essential: purple for Live TTS; green for saved Local Audio, consistently with Reader/Global Player; mixed can show both. Do not use colour as the only distinction. Display provider/engine separately.
- A saved preset should be quick to activate without opening TTS or Local Audio again. Can be Single Voice or Voice Combination. A preset with the same voice on every role is legitimate; do not automatically collapse/delete it.
- A preset may be live-only (no download), recording-based, or conceptually mixed (explicit owner use case: browser-native voice plus Edge recordings). The latest owner direction is to split live and recording editing rather than put a general TTS editor under Download. How mixed preset editing is exposed is OPEN (see §10).
- Missing or empty slots: warn and allow a safe explicit fallback rather than pretending it is fully configured. A completely empty configuration is not “ready”; decide whether it is a draft or activatable only under an explicit fallback. Preserve four existing policy families (see §8). No mandatory 100% recording requirement to save a preset.
- Contextual Edit routes to correct editor with preset ID/revision; contextual Download routes to Audio Download → Preset with the preset preselected, when generation is relevant. No actual generation here.

## 5. Audio TTS — live configuration only

Latest direction: two first-level contexts, **Default** and **Preset**. “Default” means ordinary independently configured TTS, not a new inheritance system.

Default:
- Single Voice / Voice Combination second level.
- Full overview at top and hierarchical editor below as §3. Live voice choice, live speed/pitch, full/split etc. in proper role scopes.
- Voice picker reflects current browser/device/installed supported live engines. Group/filter by language and engine, show availability.
- Switching Single/Combination or changing ordinary live settings must not write download selections or saved presets. Explicit copy may initialize another configuration.
- No download execution here.

Preset:
- Live voice editor for named presets, using same arrangement and hierarchy. A fully live preset is legitimate and can be saved/used without ever entering Download. No download-only controls for pure live setup.
- Explicit copy from ordinary Single Voice or Voice Combination can initialize the preset; subsequent edits do not silently mutate ordinary settings or other presets.
- Same shared preset catalog as Player, not a second store. A selection made here is an edit target, not activation.
- For a recording-based/mixed preset, consider editing the live component in this same pattern, rather than duplicate browser settings in general Download. Exact mixed navigation and fallback relationship still OPEN.
- Browser catalog differences: saved voice intent retained if unavailable on the current device. Explicit alternative/override or exact pairing only; do not silently replace the saved preference.

## 6. Audio Download — hierarchical, independent and always accessible

Download is independent of whichever system is currently active in Player. User can download while experimenting with TTS or listening to an existing preset, without changing source, active preset or ordinary voice preferences. Respect existing execution/ownership constraints; “always accessible” does not guarantee concurrent playback/generation hardware capacity or provider availability.

### 6.1 Level 1: Default vs Preset

**Default (ordinary download job)**
- Level 2: Single Voice / Voice Combination.
- Level 3: select generation engine, language/channel, actual generation voice(s), exact render settings. Explicit copy/pair compatible ordinary TTS voices allowed here. Do not embed editable ordinary live voice settings here.
- Single Voice batch = multiple independent voices, each applied to chosen scope; not playback mixing or cycling.
- Voice Combination batch = multiple generation variants within an individual role/scope (e.g. James Ryan AND Libby, while narrator Sonia remains one). Do not duplicate every other role or the whole configuration for each James variant. Render variants may be included where existing capability permits.
- Level 4: scope (book/role/card/section/turn/sentence/title/headings), language, supported representations, preview, verified reuse, missing targets, failures, execute/cancel/retry. Keep existing Full Card/Full Unit semantics (composition vs durable synthesis) explicit.
- A direct configuration is a download request, not a selected playback preset. May optionally save as a preset via explicit transition to the preset editor, prefilled. Do not create a second preset editor inline. If a batch contains several voices for one role, require explicit preferred/alternative choices or separate presets; never automatically treat a batch as several simultaneous preferred voices.
- Download results enter shared recording library only.

**Preset (saved configuration download)**
- Latest correction: default landing view is preset selection and review, NOT voice selection. Preset requirements already determined in its editor.
- Select one or multiple saved presets for download. Batch means multiple presets, not multiple voices for the same slot in a saved preset.
- Display name, source type, engine, arrangement, required recording coverage, missing details, live-only portions and eligibility. Pure live presets are informational/not downloadable as-is (even if some voices are potentially pairable); do not show misleading 0/0 “missing”. Mixed presets require only recording portions. Already complete presets are no-op, not failures.
- Read-only voice details and scopes; download from pinned preset ID/revision. If user wants different voices, explicit Edit configuration opens the appropriate editor; ordinary selection for download never edits.
- Cross-preset dedup of identical exact recording requests; count missing references separately from unique generation jobs. Show reused recordings and compositions.
- Preview and confirm, progress, cancellation, retry missing only, typed outcomes. No automatic activation, no writing preset assignments.

### 6.2 Explicit recording-preset editor (separate context, not download selection)
- Open from Player Create/Edit, or explicit Save as Preset/ Edit action in Audio Download. Single Voice/Voice Combination and the hierarchical overview/editor.
- Select preferred recording/generation voices and their exact variants, existing recordings or intended downloadable voices not yet generated. Save without generating.
- Live-only or live part is handled through the live-preset editor in Audio TTS (latest split); avoid redundant live controls in ordinary Download. Shared component/editor shell is a PROPOSED solution for mixed editing, not a fifth main menu.
- First save: name/new ID. Existing: Update/Replace explicitly confirmed (preserve ID, revision changes), Save As creates independent named preset, Discard preserves original. Avoid implicitly applying drafts. No destructive changes to shared recordings.
- Incomplete/blank fields are visibly Not configured, missing recordings separately. A draft can be created without first downloading. Decide explicit activation and fallback rules.
- Save and Download separate actions; save must not cause generation. Download must not change the stored setup or active playback. If an unsaved draft is to be downloaded as a preset, require clear save/review or distinguish a direct job; do not silently publish.

### 6.3 Recording inventory
- Central recording library belongs to Audio Download; no separate main menu. Can be section/subview rather than a third competing workflow at level 1.
- Show actual engine, voice, language, exact render variant, verified status, coverage and exact missing scope; sample audition of exact stored clip, delete with confirmation/impact, navigate to missing-only download. Existing sample/audition availability must be verified; if new, design/test separately.
- A recording is reusable across presets and manual Local Audio. Preset creation/update/rename/deletion must not duplicate/delete audio bytes.
- Coverage must derive from verified inventory and applicable scope, not voice name, role label or optimistic progress. See §9.

## 7. Preset model and future engine capability

Owner goal: save favorite configurations once, then switch without configuring voices again. This is a playback intent, not a generation task.

**MUST:** One logical preset catalog, stable named identities, support live-only and recording-based setups; preserve the mixed use case for evaluation. Latest agreement is separation of live and recorded editing, not a forced unified download-page TTS editor. No automatic conversion on browser change. Do not decide a new persistent schema solely from this UX document.

Three distinct concepts:
- Source at playback: live synthesis vs playback of saved recording.
- Engine/provider: browser speech/system voice/Edge generation/future Kokoro or Piper.
- Voice + identity/settings: stable engine-specific ID, locale/script, version where relevant, render vs live parameters.

Engine is filter/group (including All Engines) within the relevant picker, not an additional top-level playback mode. Show only eligible choices or explicitly explain why unavailable. “Local AI” is not synonymous with saved audio: on-device AI may synthesize live or produce a stored file if implemented. No claim that Kokoro/Piper are currently installed, downloadable, live-capable in this app or implemented. Do not add providers as part of this final patch; reserve the conceptual extension point.

Browser TTS vs generation catalogs: not a superset relationship. Some browser voices have exact supported generation counterparts, others do not. Browser support does not prove downloadable; downloadable does not prove available for live playback. Pairing is explicit and verified, not similar display-name matching. A pure live preset does not turn into a local preset merely because it has matchable voices; explicit conversion/copy with review may be offered (PROPOSED).

Mixed preset target example: narrator plays stored Sonia, James uses browser-native live voice as preferred source, Emma intends Edge Maisie recording (not yet downloaded). Download only narrator/Emma requirements as applicable, not James live-only. On a different browser James may become unavailable; retain preferred voice and offer explicit permitted fallback. This is a design scenario, not evidence that baseline supports it.

Colour: purple Live TTS; green saved Local Audio; mixed both. Engine names explicit. Actual player info must reflect actual source, not engine colour guessed from preferred configuration.

## 8. Edit, Override and fallback — do not conflate

| Action | Changes preferred assignment? | Changes generation target? | Persists as a new/updated preset? |
|---|---|---|---|
| Edit draft then Update/Save As | Yes, after explicit commit | Yes if recording intent changed | Yes |
| Override playback | No | No | No mutation of preferred voice |
| Download existing target | No | No | No |
| Copy TTS into editor | Draft only | Only explicit copied compatible targets | Only explicit save |
| Activate preset | Select existing recipe only | No | No content edit |

Four existing policy families must remain distinguishable:
1. Auto Match: exact/verified compatible live counterpart for intended recording voice (strict existing rule).
2. Custom TTS / configured live override: explicitly chosen or follows appropriate TTS Single/Combination configuration, not exact matching.
3. Alternative Local: ordered compatible verified recording alternatives.
4. Skip: no unauthorized replacement.

Owner latest intent: if no choice configured, warn, do not pretend full preset, allow automatic/fallback playback so learning can continue where permitted. **OPEN:** existing strict Auto cannot resolve an absent preferred identity; an explicit unassigned-slot policy following configured Combination TTS or another approved source is needed. Do not quietly redefine Auto to arbitrary same-language browser voice. Distinguish missing recording with known intended voice, unconfigured slot, browser voice unavailable, missing alternate, corrupt/reconciliation-required, and provider error. Agent must propose precise defaults and semantics.

Local Single override reads ordinary Single; Local Combination reads ordinary Combination; preset override is combination-oriented (even if every preferred voice happens to be identical). Earlier owner wording follows ordinary Combination; later discussion permits preset-specific live configuration. **OPEN:** precedence between preset-specific live assignments, preset-specific explicit fallback and ordinary Combination fallback; preserve explicit intent and existing policy semantics. Do not use ordinary settings to silently rewrite preset content. Explicit source choice for mixed primary playback is different from fallback to a substitute.

Override may remain until intended audio becomes available (owner example). Define scope, persistence, end/revalidation, user-visible actual source and when transition occurs; never switch an already-playing step midstream. Prefer next safe playback boundary under existing captured-owner rules, subject to review. Editing and overriding must have distinct labels and states.

## 9. Non-regression and engineering boundary

Preserve current accepted runtime semantics until a reviewed design contract explicitly supersedes them:
- RF exact normalized recording identity and content/channel/language/representation/engine/voice/render rate/pitch/renderer version/codec, ordered split inputs where required, verified committed bytes and lineage. Reuse only exact eligible matches; same display name alone insufficient.
- Live speech speed, generation rate/pitch and runtime listening multiplier are independent. Retain supported scoped preferences and explicit alternatives. Single Voice means one intended voice per channel, not one fixed render variant for every representation unless explicitly chosen.
- Full/Split, titles/headings, sections/turns, per-card/per-sentence exceptions, scoped actions, full conversation multi-speaker order, Full Unit composition/precision and seekability must survive UX simplification. Do not collapse different representation requirements into one misleading count.
- Playback owner captured on start; navigation to another book does not silently stop/retarget playback. Active preset revisions and preference writes must be safe under cross-tab, refresh, delete, import, stale draft and concurrent edits. Preserve Web Locks/functional updates, exact validation and established boundaries.
- No stale preview confirmation, no generation before explicit confirm, no silent fallback to a different authority. Typed partial/cancel/failure outcomes, durable completed results and retry missing-only; preserve stale plan rejection.
- Actual voice/source/role/channel/representation/position and normal transition continuity in exactly the accepted Reader and Global Player information surfaces; distinguish prospective configuration vs actual currently playing. Keep MediaSession, seek, Pause/Resume and mobile behavior intact.
- Portable ZIP, Book Data JSON, Listening ZIP current distinctions, verified lineage and inactive imports remain. No auto activation/overwrite on import; no loss of working transfer capabilities. A new complete bundle, cross-book templates, background queue, AI engines and canonical v2 activation are not automatically in scope.
- Current Standard/Package authority and metadata may have a compatibility projection/adapter. PROPOSED: prefer incremental presentation adapter if semantics allow; do not claim a simple rename guarantees parity. Explicitly identify where new persistent intent or resolver capability is required, especially pure live/mixed presets and unassigned slots.
- Do not touch production library, owner IndexedDB, canonical activation, schema, dependencies, release version, protected branches, deploy or publish as part of review.
- Keep F6-A accepted Reader/Book Data/Global Player fixes. No unrelated UX rewrite. No broad repeat of already accepted audits; targeted evidence.

## 10. Decision ledger for F6-B5/B6

Agreed owner UX direction:
A. Four main areas; no top-level Preset Manager.
B. Player three playback systems; all info expandable without activation. Only Local Audio has direct Single/Combination selection; TTS and preset configure elsewhere.
C. TTS and generation catalogs/assignments independent; shared UX pattern, engine-aware.
D. Full top overview with click-to-editor hierarchy, clear role order, no Global/Workspace user-facing inheritance maze.
E. All download work in Audio Download; context links prefill, no duplicate selection or automatic generation.
F. Default Download Single/Combination with scoped batch; Preset Download selects existing preset(s), not voices.
G. Presets save reusable setups; Player lists/CRUD/activation/override; live and recording editors separated by purpose; live-only preset saves without download.
H. Edit vs Override vs Download vs Activation separate; reuse exact existing audio, explicit save/update/save-as.
I. Partial/unconfigured/unavailable states and precise coverage; source colours purple/green; engine metadata.
J. Import/Export not yet designed; preserve existing transfer.

OPEN / mandatory evaluation, not permission to implement:
1. Mixed preset editing: shared contextual editor shell vs separate linked live and recording editors. How to avoid back-and-forth and keep one authoritative state? Owner earlier explicitly wants browser-native + recording combinations; do not silently drop it, but report if beyond safe Stable scope.
2. Pure live vs local vs mixed: type inferred from per-slot preferred source, or explicit mode? What is the simplest UI? Live-only preset downloads disabled/not shown unless explicit conversion. Do not assume live catalog superset.
3. Ordinary Single/Combination persistence, legacy mapping, scope of preferences and preset-specific fallback vs ordinary Combination. Precise unconfigured slot policy; strict Auto remains strict.
4. Save/Update/Save As and active-revision behavior; incomplete drafts vs activatable recipes; delete/rename/duplicate/transfer and concurrent edits. How to make changes atomic without accidental activation or shared-byte deletion.
5. Mapping direct batch to saved preset: choose preferred/alternatives explicitly. Multi-preset dedup and scope/representation eligibility. Actual preview counts.
6. Exact detail hierarchy, status labels, source identification, role editors (Full vs Split, speaker count, heading role, exceptions), browsing on mobile; colour accessibility. Existing local listening speed placement.
7. Import & Export future UX: not owner-specified, preserve current contracts and propose separately. Do not force new bundle or migration to satisfy redesign.
8. Naming of “Audio TTS” / “Audio Download” editor context and future local AI engine support; no engine implementation now.
9. Minimal engineering slices, migration compatibility, failure recovery, tests and release blockers. Distinguish design target vs what baseline can already do. Avoid claims of 100% backwards compatibility without evidence.

## 11. Review scenarios / acceptance questions (not results)

Use disposable QA database only; controlled local fixtures, no paid calls, no owner data. Clearly mark observed baseline vs simulated prototype vs proposed future behavior. A prototype cannot prove runtime behavior.

| ID | Scenario / expected product behavior |
|---|---|
| O01 | Expand all Player boxes, inspect inactive systems; no activation/transport change. |
| O02 | TTS Single EN/ID and Combination title/narrator/speakers; overview row selects exact lower editor, without redundant role selection. |
| O03 | Switch TTS arrangement; independent ordinary state retained or explicit draft handling; no download or preset mutation. |
| O04 | Edge vs Chrome and other browser/device catalog mismatch; no false exact match or silent replacement. Actual detected sources labeled truthfully. |
| O05 | Local single voice with one recording and complete voice; both listed, exact missing scope expandable, no false ready. |
| O06 | Local combination across roles and channels; override reads ordinary Combination, single reads ordinary Single, without changing ordinary active arrangement. |
| O07 | Open missing scope from Local/Player Preset; correct Download context prefilled; no generation or selection repeated. |
| O08 | Direct Single batch Sonia/Ryan for chosen scope; direct Combination add Libby only to James; other roles unaffected. |
| O09 | Exact render variant/scope preview; existing Sonia reused only when exact; shared recording does not duplicate on preset creation. |
| O10 | Empty preset list; Create opens right editor; save first without download, returns to list inactive unless explicitly activated. |
| O11 | Live-only preset including non-downloadable browser voice; save and play without requiring Edge/recordings, no download controls misleadingly enabled. |
| O12 | Recording-based preset with missing voice; warn; download in separate area; no requirement to finish before save. |
| O13 | Mixed primary live+recorded preferred voices; missing-only download ignores live-only assignments. If current runtime lacks this, show gap and proposal. |
| O14 | Edit Ryan to Sonia → draft Save As or Update; original preserved on discard; override Google male instead leaves preferred Ryan and generation target intact. |
| O15 | Missing audio becomes available after download; override ends at defined safe boundary; actual metadata truthful. |
| O16 | Download selects multiple presets with shared exact Sonia requirements, deduplicates unique jobs; changing voice requires Edit not download selection. |
| O17 | Pure live preset with some exact generation counterparts: no automatic conversion; explicit copy/review only. |
| O18 | Blank slot vs missing exact recording vs unavailable browser voice vs corrupt audio; precise status and policy, strict Auto not arbitrary fallback. |
| O19 | Title/headings, Paragraph Full/Split, Conversation Full ordered inputs, scoped exceptions, full-unit composition; no representation regression. |
| O20 | Active preset navigation, revision changes, delete, refresh/cross-tab and failed imports; no stale authority or preference loss. |
| O21 | Global Player/Reader actual voice and source; no new duplicate surfaces or stale badges. |
| O22 | Import/export preserves existing supported data and audio, inactive import; no new migration assumed. |
| O23 | Mobile narrow layout, expanding details, keyboard/touch, no overflow or scroll lock; avoid real hardware claims from emulation. |
| O24 | Future engine conceptual check: browser/system/Edge/future AI, same voice name different engine, live vs stored source independent. No implementation required. |
| O25 | Save-as from direct batch requires explicit preferred assignment and optional ordered alternatives; no multi-primary surprise. |

## 12. Delivery and release gates

F6-B4: this owner document (documentation commit). F6-B5: each agent independently compares its own prior proposal against this contract and tests relevant existing workflows on PC, with design alternatives/mockups where useful. No cross-reading; do not merge evaluations into this contract yet.
F6-B6: owner + ChatGPT compare all independent reviews, resolve open decisions, choose minimal design and engineering contract. Explicit GO required before runtime implementation.

Then F6-C audio implementation in scoped atomic units, independent review and owner testing; F5-B mobile natural-use evaluation/F6-D polish; F6-E owner acceptance and UI freeze; R0 migration rehearsal, R1 explicit canonical activation, R2 release hardening including physical Android, R3 Stable, subject to roadmap reconciliation and owner authorization. These are existing planning labels, not a claim that phases are complete or automatically approved.

This contract is the design target for final major audio UX patch, not a reason to postpone integrity, persistence or migration blockers until after Stable. Do not expand into unrelated work.

## 13. Review deliverable requirements

For each agent independently:
- Read only its own pinned previous proposal and assets, this owner contract, accepted baseline/runtime code and relevant current contracts. Do not read any other agent's proposal/review or cross-agent comparison. If already exposed to one, disclose; do not claim blindness.
- Compare owner design against your own previous proposal: what is better, worse, retained, superseded; what you would change in your original proposal and why. Challenge the owner constructively; do not merely agree.
- Test relevant actual baseline workflows on the owner's PC with disposable QA, then explain how the new design would handle them. If owner design not implemented, use explicitly labeled static/interactive mockup and scenario walkthrough, not fake UAT. Record browser/viewport, exact fixture/scope, evidence and limitations. No paid calls.
- Provide concrete menu tree, hierarchical overview/interaction, pure live/local/mixed setup journeys, batch/preset save/download/override/empty state, and import/export constraints. Resolve or offer tradeoffs on §10.
- Map each relevant requirement to existing code/contract or required change. Explain minimal safe patch sequencing, migration/adapter, resolver and identity/persistence risks, regression tests. No unsupported “100% compatible”.
- Mark findings BLOCKER / IMPORTANT / POLISH; recommend GO / CONDITIONAL GO / NO-GO for design contract (not runtime release). Separate observation from inference.
- Commit your own report and any evidence/mockups only in your own review directory; include full SHA, changed-file manifest and clean status. No runtime edits or broad audit, no deployment, no pushing unless owner authorizes.
- Do not read other reviews before publishing your own. Final synthesis is performed after all independent reports are available.

End of owner direction. Decisions marked OPEN require owner resolution before implementation.
