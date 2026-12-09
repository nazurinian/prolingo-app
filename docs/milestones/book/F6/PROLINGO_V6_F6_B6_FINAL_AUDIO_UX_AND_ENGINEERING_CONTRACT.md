# ProLingo V6 — F6-B6 Final Audio UX & Engineering Contract

Date: 2026-12-09
Status: Final design synthesis for the owner-authorized F6-C implementation sequence; **GO for C1 only, subsequent slices gated by acceptance. NOT UI Freeze, NOT canonical activation, NOT release approval.**
Scope: Book ENV. Last major audio-access UX patch before V6 Stable. Preserve working audio engines, verified recordings and accepted Reader/Book Data/Global Player. No wholesale rewrite.

## 0. Authority, source history and precedence

- Runtime baseline: `5326e487c93a136e21c10fc1db15f81a38828467` (F6-A accepted).
- Original owner contract (immutable historical source): [F6-B4](./PROLINGO_V6_F6_B4_OWNER_AUDIO_UX_CONTRACT.md) at `037fe140205f0266c274308a41473cb28123fd9f`.
- Independent [Codex B5 review](./codex-b5-independent-review/REVIEW.md) at `ad849ecf8084d8f60de6f95c5058dbb092cc045e`.
- Independent [Neon B5 review](./f6-b5-review-antigravity-neon/F6_B5_INDEPENDENT_REVIEW_ANTIGRAVITY_NEON.md) at `aac28c2ae18e76b4adce8f8f00d4ce65796b13c2`.
- Consolidated starting HEAD: `7442819531b1c0d0dd6c87a12d5ecc91be6c9ee1`.
- Owner's subsequent corrections: Recording Inventory is an informational landing overview of Audio Download, never a peer of Default/Preset. Empty state offers Download Audio or Import Audio (NOT Export Audio); Import is a contextual shortcut to Audio Import & Export. Comprehensive but compact linked hierarchical information is mandatory throughout, with no long forced scrolling or repeated selections.
- Both B5 reviews accepted as design evidence only. Sonnet no longer participates; retain historical proposal artifacts. Codex and Neon work sequentially on `test/text-v2-uat`, worktree `prolingo-p12-integration-qa`; no simultaneous edits or new exploration worktrees.
- This B6 document resolves B4 §10 open design decisions and supersedes conflicting B4/B5 directions, including old separate preset editors, Inventory tab, and fallback/revision alternatives. B4 §§1–9 and O01–O25 remain binding where consistent. Earlier mockups are non-authoritative; update design to match this contract. Existing accepted F3/F4/F6-A safety, persistence and transfer requirements remain binding. If a conflict or infeasibility cannot be resolved within this scope, stop and report rather than silently weakening an invariant. Historical B4/B5 files must not be edited.
- Owner approved finalizing the contract and starting agent work. The product directions below reflect the latest explicit corrections and the agreed synthesis; implementation mechanisms are prescribed only where safety requires them, not an instruction to create a particular schema/store blindly. Codex must demonstrate feasibility and surface unresolved implementation decisions at slice gates. UI examples/counts are illustrative, not runtime evidence.

## 1. Product invariants and shared interaction

Four top-level areas ONLY: Player Settings, Audio TTS, Audio Download, Audio Import & Export. No fifth preset manager or inventory destination. Each area opens to a compact, truthful, useful overview of what exists and what the user can do. A user who has never used ProLingo must understand how to listen, choose a voice, obtain audio, or restore a backup without learning internal architecture.

Three independent catalogs: live Browser/Device voices, generation-provider voices, verified saved recording profiles. Reuse visual picker/summary components and read models, not editing authorities. Live source, engine/provider, exact voice identity, language, live parameters, render parameters, runtime listening multiplier and actual availability are distinct. No implicit pairing by display name, provider guessing, catalog conversion, default copy or playback changes when generating. Local AI may later be live or recorded; no new engine now.

Single Voice = one intended voice per enabled language for all applicable content; Voice Combination = explicit role/content choices. Representation-specific supported parameters and exceptions remain available. No user-facing Global/Workspace/Standard/A4 inheritance maze. Separate ordinary Single/Combination banks per system and book; switching or inspecting must not erase either bank. Default means ordinary configuration/job, not an inheritance layer. Persist intended values even when unavailable in current device.

One authoritative command/editor per action. Read-only information may repeat, always from the same authoritative data. No separate inventory copies or preset stores. Each overview row is actionable: open/focus exact existing lower editor or detail, with stable IDs, scope, channel, representation and revision. Back restores originating focus/scroll/open state; dirty drafts get explicit Save/Discard/continue guard. Contextual links navigate only, never activate, download, import, edit or confirm automatically. Revalidate stale intents before execution.

Progressive disclosure REQUIRED: compact summary first, next-level choices only as needed, then detailed role/voice/settings/coverage, then advanced scoped exceptions. This is a conceptual hierarchy, not a mandatory number of clicks or nested scroll containers. Keep primary actions visible and discoverable without scrolling through full inventory/role trees. Use bounded drill-down, collapsible sections or mobile sheet as appropriate; no long all-open pages, nested scroll traps, hidden close/back, horizontal overflow, clipped labels or hover-only detail. Desktop and mobile share purpose, hierarchy and copy. A direct overview link bypasses irrelevant intermediate choices. Do not equate inspecting with selecting. Keyboard, touch, focus restoration, safe area and stable layout are mandatory.

Common ordered editor sections: Title & Headings; Narrator/Sections (Full Paragraph vs Split independently where supported); Speakers/Turns in stable order; existing scoped Card/Section/Turn/Sentence exceptions. EN/ID distinct. Full Conversation retains ordered speaker inputs. Every summary row points to exact editor. Show human-readable names, render variants, actual availability and engine if known; no technical RF strings or misleading counts. Purple = Live TTS; green = saved Local Audio, never color alone, no engine-as-source inference. Existing two actual-playing surfaces (Reader and Global Player) stay authoritative; configuration panels describe intended/predicted, never claim currently playing without runtime evidence.

## 2. Final navigation and ownership

```text
Book Audio Control Center
  1 Player Settings
    Playback System & Presets (landing)
      Browser TTS [independent expandable read-only overview]
      Local Audio [independent expandable, manual playback selection]
        Single Voice | Voice Combination
        Selected profiles / exact coverage / fallback / Download link
      Preset [independent expandable list, activate, metadata CRUD, override]
        Create / Edit -> Shared Contextual Preset Editor
        View requirements -> Audio Download / Preset
    Playback Behaviour
      Sequence / Repeat / Order / Full-Split / Title-Heading / scope
      Reader interactions / per-action profiles / step delays
  2 Audio TTS
    Live voice overview (landing, direct links)
    Default -> Single Voice | Voice Combination -> role editors
    Preset -> contextual access to shared preset editor (live context)
  3 Audio Download
    Available Local Audio (landing information, NOT a workflow tab)
      compact summary -> verified profile/variant -> detailed coverage
      Download Missing -> exact contextual download
    Download Audio -> Default | Preset
      Default -> Single Voice | Voice Combination -> generation settings
      Preset -> select saved preset(s), read-only requirements
      Scope / representations / review / confirm / progress / retry
    Import Audio -> Audio Import & Export / Import (navigation only)
  4 Audio Import & Export
    Existing restore/import / portable backup / listening export
    Book Data JSON guidance
  Shared Contextual Preset Editor (not a top-level area)
    One draft, one overview, role-specific source choice and purpose-specific fields
    First Save / Update / Save As / Discard
```

| Area | Sole mutation authority | Information only / navigation |
|---|---|---|
| Player Settings | Active playback system, general playback behaviour, manual Local assignments, preset activation/metadata CRUD, temporary override | Ordinary live overview and edit link; preset voice overview and edit link; recording coverage and download link |
| Audio TTS / Default | Ordinary live voice intent, arrangement, supported live settings | Catalog overview and explicit copy/route to preset or download |
| Audio Download | Direct generation request, saved preset download selection, scope/representation, confirmed generation and retry | Verified recording library, read-only preset requirements, sample, contextual Edit/Import links |
| Shared Preset Editor | One saved preset configuration draft/publication | No generation, no activation, no ordinary setting mutation |
| Audio Import & Export | Existing transfer/backup/restore/listening export commands | Other areas may navigate here; no duplicate import/export execution |

Metadata rename/duplicate/delete remains Player-owned; Save As is the explicit draft-based creation command. Edit link from another area opens same contextual editor; no inline duplicate voice editor. Playback Behaviour placement preserves all accepted controls, separates source choice from behavior. Local listening multiplier remains a playback control for recorded steps, including presets, with existing Global Player quick control where applicable. Live speed/pitch and generation render rate/pitch remain independent.

## 3. Player Settings

Three mutually exclusive playback systems, individually expandable even when inactive. Expansion is inspection, not activation. Use explicit activation control distinct from expansion. Keep active indicator and general behavior separate. Browser TTS has no direct ordinary voice edit or arrangement toggle in Player: show current browser/platform, detected live inventory by language/source (only what metadata proves), chosen arrangement, effective voice settings and unavailable warnings. Every relevant summary link opens exact ordinary TTS editor.

Local Audio is the ONLY system whose ordinary Single/Combination selection lives in Player. Pick verified saved profiles, including one-clip partials, with exact engine/language/render variant. No preset required. Single EN/ID; Combination roles and supported scopes. Show selected profile coverage and missing targets at book/card/section/turn/sentence, title/headings, language and representation. Distinguish saved Full Card vs composable transient Full Unit vs split. Explicit override displays the actual ordinary TTS fallback origin and availability, Single uses ordinary Single, Combination uses ordinary Combination irrespective of currently selected TTS tab. Do not silently modify ordinary TTS, preset or generation intent.

Preset defaults to Read/list. Show source type, engine(s), arrangement, coverage, missing/unavailable/unconfigured states, active indicator and fallback. Empty list says no presets, offers Create only. Activate independently of inspection; creation, edit, duplicate and import inactive by default (Update retains identity/selection as below). Delete recipe never deletes audio. No generation/preview/progress/retry inside Player. Missing links carry exact scope/profile/variant or preset revision; route to correct download context with review, not execute.

## 4. Audio TTS

Landing: compact live voice inventory/selection overview and direct links. Show current device/browser exposure truthfully. Do not infer exact engine/provider from Web Speech where unknown. Group by language, available source/engine metadata, with All Engines and explicit unavailable labels. Default -> Single/Combination; overview and role editors as §1. Retain distinct saved ordinary arrangements across refresh and cross-tab. Preset is contextual access to the shared editor, not a second store or independent activation selector. Pure live preset may be created/edited from Audio TTS without visiting Download. No download-only fields for live-primary slots. Explicit copy of ordinary TTS to preset or compatible generation target is a draft initialization, with review and no source mutation. No automatic matching/conversion on browser change.

## 5. Audio Download — corrected landing and hierarchy (mandatory owner correction)

**Available Local Audio** is the landing information section, not a third tab, not a peer of Default and Preset, not a separate main menu. Use a single shared verified recording catalog/read model with Player Local Audio. Player selects what to listen to; Download inspects the full current-book collection and obtains missing/new recordings. Clearly label scope (current book vs any other supported view); do not suggest global completeness from a subset.

At first glance show a compact summary of verified saved profiles/voices, engines, languages, recording coverage and variants, with a direct route to obtain audio. Keep Download Audio and Import Audio actions visible even with many recordings. If none are available, say “No local audio available” and explain “Download new audio or import existing recordings.” If verification is pending, failed, or repair needed, use that distinct state rather than a false empty state. A partial profile is visible from its first verified eligible clip. Expand or drill into voice/variant, role, Card, Section/Turn, Sentence, titles/headings and representations; distinguish stored Full, composable and missing. Show exact scope denominators; voice coverage must not be confused with preset coverage or total physical clip count. Sample exact verified clip where implemented (§8); it is inspection, not persistent playback configuration. No destructive recording management in this patch.

**Download Audio** opens exactly two equivalent workflows, **Default** and **Preset**. Do not render Available Local Audio/Recording Inventory as another tab alongside them. A detail row “Download Missing Audio” routes directly to the correct Default context (or pinned Preset context if originating from a preset requirement), prefilled exact target and remaining scope, requiring preview/confirm. Do not force users through method selection again for an already-known target. Preserve pending drafts when navigating or ask explicitly before discarding.

**Import Audio** is a contextual shortcut directly to Audio Import & Export → Import, with appropriate current-book context, no execution or file mutation. Available even with empty library. It is not Export Audio, not a third download method. No duplicated import flow. Existing Export remains in Audio Import & Export.

Default:
- Single Voice batch: multiple independently chosen generation voices/variants over selected eligible scope, not playback mixing or cycling. EN/ID independent.
- Voice Combination batch: add variant only to its role/scope (James Ryan + Libby, narrator Sonia once), including supported render variants. No whole-cast cloning by default.
- Generation engine/voice/language/render settings, scope book/role/card/section/turn/sentence/title/headings, supported representations, preview, confirm, progress, cancel, retry missing only. No ordinary live editor here. Explicit verified compatible copy from TTS allowed.
- Save Batch as Preset opens shared editor with draft prefilled; where multiple targets per slot choose exactly one primary and optional ordered alternatives, or explicitly create separate presets. No silent multi-primary, no auto activation/generation.

Preset:
- Default landing of this workflow is selection of one or more SAVED presets; do not ask for voice selection. Pure live presets are informational and not downloadable as-is, even when generation counterpart exists. Mixed includes recorded primary requirements only (plus separately explicitly requested eligible alternative downloads if supported; never implicitly generate fallback). Fully ready is a no-op with honest message.
- Read-only requirements, pinned book/ID/revision/scope/representation. Explicit Edit opens shared editor; never alter preset during download selection. No automatic conversion, no automatic activation.
- Preview distinguishes missing logical references, unique physical exact render requests, existing verified bytes eligible for binding, already-ready bindings, ordered compositions, blocked/invalid targets. Deduplicate by exact RF and distinct logical owner binding; never merge different render variants/owners merely by name. Count each job and reference accurately across presets. Revalidate pinned revisions, coverage, owner, scope and confirmed receipts under existing locks; stale preview rejects/reviews again. Preserve existing job/budget bounds initially; no automatic unbounded expansion. Partial/cancel/failure preserves committed bytes and only retries remaining missing work.

## 6. Shared Contextual Preset Editor — resolved

One contextual shell reachable from Player Create/Edit, Audio TTS live context, and Download Save As/Edit. No fifth area; no two independent live/recorded draft transactions; no full voice editor embedded in download selector. One overview, one draft keyed by book/library/preset ID/base revision, one authoritative save. Reuse separate live and recording picker/edit components, not shared catalog. A row selects exact role/channel/representation. Within role choose preferred Live, Recorded or Not configured. Live fields use live inventory and live settings; recorded fields choose exact intended generation/render profile (may have zero recordings) or verified saved profile. A recorded primary is not the same thing as its optional live fallback. Quick Set All Live / All Recorded only explicit draft initializer with clear effect; do not silently discard configured intent. Single and Combination are meaningful arrangements; no multi-primary surprise. Preserve scope exceptions and show impact on mode/source changes.

Starter choice can prefill context, but published type is derived from configured PRIMARY sources: all live = Live-only, all recorded = Recorded, both = Mixed, no configured primary = Empty Draft. Fallback never changes type. Incomplete type shows gaps. Live-only and Mixed must ship in F6-C before acceptance (may be implemented in small gated units). Do not require Edge or recordings for live-only. Saving incomplete recorded intent without generating is valid.

First Save -> new ID, inactive. Update -> explicit same-ID compare-and-swap revision, no unintended activation; Save As -> new ID inactive, original preserved. Discard -> original preserved, no transport mutation. Rename metadata only; duplicate inactive. Navigation/reopen respects same draft, no split publication. A completely blank draft can be saved but cannot activate as a named playable preset; give edit or ordinary Browser TTS path. Existing partial recipe activation requires at least one valid configured primary and a playable permitted path for chosen scope (show gaps; if none, explain and do not silently switch). Missing audio does not prevent saving. Do not falsely label partial or unavailable ready.

## 7. Source resolution, fallback, override and revision policy

Resolve authored scope/exception precedence, enabled language and representation as established. Primary source first: live resolves exact saved live intent against current catalog; recorded verifies exact intended binding. A deliberate live primary is not missing recording. Only after failure of configured primary, apply allowed scoped temporary override, then the saved ordered policy chain. Preserve strict Auto Match (verified exact compatible live counterpart of KNOWN intended recording, no name or arbitrary locale guess), Custom TTS (explicit configured live target or explicitly authorized ordinary TTS arrangement), ordered Alternative Local (verified exact allowed alternatives), Skip. Preserve legacy chains and compatibility projection. Bad bytes are repair/reconciliation; not ready, not a silent fallback classification. Provider download errors belong to generation outcome.

Unconfigured slot has no identity to Auto Match. Separate explicit unassigned-slot policy: recommend Follow Ordinary TTS Combination for presets/Local Combination, ordinary TTS Single for Local Single, with Skip alternative. Present at save/activation or applicable Local configuration, clearly preview origin, actual available voice and remaining gaps. Persist explicit choice; recommendation may be preselected in UI, but cannot silently grant new permission to existing recipes or imply user chose a voice. Until permission explicitly established preserve existing semantics (unassigned Skip, no invented voice). Named preset fallback follows ordinary Combination only when authorized; preset-specific explicit Custom takes precedence over explicitly configured ordinary fallback as its saved chain specifies. Do not replace saved live-primary intent if unavailable. No arbitrary same-language auto substitution. Unavailable authorized fallback warns/skips safely; do not falsely promise all text audible.

Override means playback substitution only, scoped to library/book, preset ID/revision, role/passage, channel/representation. Does not change preferred assignment, recording target or ordinary setting. Transient current-session or until intended exact binding verified, whichever first, re-evaluated at NEXT EXPLICIT PLAY/start (including scoped start). Clear manual clear, session expiry, revision invalidation or deletion. Pause/Resume retains captured session; do not force in-session automatic switching. If recording becomes available while playing, keep current captured step/plan safely, indicate preferred ready for next start. No new mid-session boundary handoff in F6-C. Update saved preset applies to next explicit Play/start; current captured owner can continue only when its authority/snapshot safely remains verifiable, otherwise retain existing safe stale-stop behavior with explanation. No mid-step switches, no automatic retarget across book navigation. Active deletion clears selection safely and reports resulting established fallback; never silently choose another named preset. Cross-tab conflict rejects stale draft/preview; refresh and explicit review. Retain existing captured-owner, pause, seek, background and MediaSession contracts.

## 8. Inventory/status, audition and transfer safety

Use one verified coverage source for all overview and detail projections. Distinguish ready, composable, missing intended recording, other healthy profile exists (not corruption), unconfigured, unavailable live voice, checking/unverified, no content/not applicable, stale/corrupt/repair/reconciliation as appropriate. These are context-sensitive dimensions, not necessarily one mutually exclusive flat status list. A voice can be ready for one scope and missing for another. Do not count unverified bytes as ready. Separate actual full stored audio from composition and listening-export eligibility. Actual playing metadata remains in accepted two surfaces.

Sample audition in F6-C is planned only with verified exact stored clip, managed media/URL ownership, no overlapping transport, explicit safe pause/restore or user-visible stop behavior. No synthetic/sample claim without bytes. If proof-safe audition cannot fit, report gate blocker or request explicit scope decision; do not implement an independent unmanaged audio host.

Defer NEW physical Delete Recording / unbind/GC to post-Stable; preserve already supported transfer/deletion behaviors and preset recipe deletion. No new destructive storage cleanup. The append-only proof/receipt/lineage model must not be bypassed.

Transfer UI stays largely as-is (labels/contextual routes permitted). Preserve Book Data JSON separation, Portable audio-only and recipe+audio ZIP, Listening ZIP including eligible derived 1x tracks, additive verified lineage and inactive restore. **New live-only/mixed intent must have lossless version-aware portable recipe support BEFORE feature acceptance**, including metadata-only live recipe path without fake audio requirement; retain exact live identities/settings, recorded targets/alternatives/policies, unassigned permission, scope/representation, and safe remapping. Existing formats readable; unsupported new metadata fails closed visibly (not silently dropped/downgraded). Ordinary preferences not silently imported/overwritten. Listening export includes eligible recorded parts only, clearly disclose live/missing omissions. Import never autoactivates. No combined bundle, forced canonical migration, cross-book templates or transfer redesign. Codex must demonstrate round trip, legacy parity and failure behavior before enabling new preset types.

## 9. Engineering constraints and mandatory findings

Reuse existing verified RF, committed byte/staging/receipt/lineage, generation executor, full/split and composition, owner-bound transport and existing persistence primitives. Preserve exact identity including renderer/codec/version and ordered composition inputs. New user-facing model is a projection plus targeted capabilities, not rewrite. Separate all speed layers. Ordinary saved banks require durable library/book-scoped ownership, Web Locks/functional writes, cross-tab refresh and safe memory-only fallback disclosure. First map existing preference/metadata authorities and choose smallest compatible extension. Do not blindly create a duplicate store or mutate canonical legacy v1 keys. New recipe intent requires a validated version-aware live/recorded/unassigned representation; exact on-disk encoding/version is Codex's scoped engineering decision with tests and report. Recipe metadata versioning is not authorization for IndexedDB schema migration or canonical activation. Existing recorded recipes and untouched ordinary settings must retain effective behavior (including sparse exceptions, local-first, exact pins, explicit fallbacks); no destructive conversion, flattening or silent reinterpretation. Any unavoidable incompatibility is a gate blocker.

B5 reported findings to reproduce narrowly before fixing: healthy other-profile counted as corrupt; blank recipe activation/no warning; session-only ordinary settings; stale prospective Sonia badge; disabled A1a voice control; legacy duplicate local priority; cancel success/progress and wrong origin labels; scope loss on contextual generation; raw fingerprint labels. Distinguish genuine defect vs accepted legacy behavior (strict Auto unmatched is not itself a defect; no claim of real cross-browser catalog difference from mock catalogs). No broad re-audit or unrelated Reader rewrite. Mobile chrome simplification must preserve accepted F6-A controls and transport, measured usability not rigid 150px target. No unsupported “100% compatible”. B5 reports used disposable fixtures and emulation, not real provider or physical Android qualification.

## 10. Implementation sequence and agent gates

C1 — Codex, foundation only (authorized now):
- Read this B6, B4 retained invariants, both B5 reviews and relevant current contracts/source. Verify main worktree, clean status, pinned runtime parity; no further independent exploration.
- Establish focused old behavior parity fixtures for ordinary settings, Standard/Package, exact profile/coverage, captured owner and cross-tab preference integrity. Map current authority and document minimal representation/adapter/command boundaries for C2/C3.
- Implement durable ordinary playback Single/Combination banks, selected arrangement/system intent as far as representable with existing resolver semantics; compatibility projection preserving untouched effective behavior, validated functional writes, no second authority. New unsupported preset semantics remain gated. Expose read models/commands for later UI. Fix narrowly reproduced coverage/status misclassification and truthful generation outcome/origin defects only where safe; no broad UI restructuring. Preserve all old controls until replacement integration.
- Verify refresh, independent bank preservation, cross-tab disjoint updates and conflicts, no unrelated download/preset/legacy mutation, exact old behavior, targeted status tests, affected builds and runtime parity where unchanged. Report C2 design including slot encoding/version, transfer plan, revision/override fences, command contracts, exact planner counts and any blockers. No C2 implementation yet.
- Atomic local commits with exact SHA and manifest, clean status, scoped evidence. No push until authorized; no deployment or owner DB. Stop for ChatGPT/owner acceptance.

C2 — Codex, after C1 GO: additive preset intent/resolver, atomic shared draft commands, fallback/override/revision, safe activation/deletion, scoped batch planning/dedup/preview and lossless transfer compatibility. Reuse existing transport/storage/receipt services. Targeted adversarial and integration fixtures; no temporary complex UI. May subdivide into atomic gated units to reduce risk. Deliver typed interfaces, read models, semantics and test evidence for Neon.

C3 — Neon, after functional interfaces accepted: first provide revised desktop/mobile prototype aligned to THIS B6 (not old Inventory tab). Validate overview, empty states, exact direct links, shared editor, all four destinations, Default/Preset workflows, hierarchy and accessibility; owner visual approval before wiring full UI. Then implement four-area navigation and shared components/editor using Codex commands. No independent authority or resolver changes to make visuals appear correct. No new storage or generation logic in components.

C4 — Neon: coverage/detail and contextual navigation integration, sample only with accepted media ownership contract, responsive integration and truthful readouts; targeted checks. Keep Reader/Global Player/Book Data accepted baseline; only relevant corrections. C3/C4 can be further split with owner acceptance; no concurrent edits.

C5 — Codex: focused functional integration review against changed code and contract, O01–O25 plus additions below; fix actual scoped regressions, no repeated broad audits. F6-D Neon final visual/mobile polish, F5-B mobile natural-use evaluation, F6-E owner acceptance and UI Freeze. R0 migration rehearsal, R1 separately authorized canonical V2 activation, R2 release hardening including physical Android and live provider/MediaSession qualification, R3 explicit Stable promotion. No gate may be skipped. No production changes, dependencies, release version, canonical DB schema activation, paid synthesis, owner library use or deploy within F6-C absent separate explicit authorization. AI engines, Memory Mode, offline APK, cross-book templates, background queue, complete bundles and new physical deletion are post-Stable, not scope expansion.

## 11. Acceptance ledger

Retain every B4 O01–O25 as implementation acceptance, with B6 precise policies above superseding open questions. O03 must prove durable independent ordinary arrangements. O10/O12 distinguish empty draft vs incomplete valid saved intent. O13 true mixed primary, not recording with live fallback. O15 next explicit Play/start; no promise of automatic within-session change. O18 explicit unassigned permission distinct from strict Auto. O20 safe captured snapshot or existing stale-stop; no stale overwrite. O22 version-aware lossless live/mixed and legacy transfer. O23 emulated desktop/mobile not physical device proof. Add:

| ID | Required behavior |
|---|---|
| O26 | Fresh empty recording library landing explicitly says no local audio; Download and Import both discoverable without scrolling or fake data. Import routes directly to existing Import context, no execution. Checking/repair states distinct from empty. |
| O27 | Partial and complete profile/variant overview visible on Audio Download landing; no Inventory peer tab. Download Audio reveals only Default/Preset; detail link prefills exact missing scope without asking again or auto executing. Same verified data as Player, no second catalog. |
| O28 | Populated long library and many roles on narrow mobile/desktop: visible primary actions, compact initial overview, drill-down/back exact context and focus, no duplicate role selection, no scroll traps; all relevant settings reachable. |
| O29 | From each allowed preset entry use same draft/editor, switch live/recorded per role, inferred type, one save, stale draft conflict, no activation/download side effects; 100% empty cannot activate; explicit fallback permission required for unassigned. |
| O30 | Healthy other-profile recordings not falsely corrupt; verified sample ownership (if enabled) with existing active player; no new physical delete command; metadata recipe deletion keeps bytes. |
| O31 | Pure-live metadata-only and mixed portable round trips, unavailable live identities retained on another device, unsupported metadata fails closed, old archives still read; listening export honestly excludes live-only/missing. |
| O32 | Owner comprehension walkthrough: without explanation, find what exists, how to download, how to import, how to play, how to change one voice; no need to know internal system names. Verify no fifth top-level area and no Inventory peer workflow. |

Use disposable isolated QA databases, controlled local fixtures, no paid calls. Record actual observed vs proposed/simulated, exact scope and browser/viewport, test outcomes and gaps. Physical Android remains mandatory before R3. No claim of runtime PASS from mockups. Final design decisions in this file are binding for implementation; later deviations require explicit owner approval and documented contract amendment.

## 12. Owner amendment for F6-C2-HF1 and C3-B — independent language selection

This amendment records the owner’s final interface alignment after accepting the C3-A visual direction. It applies alongside §§1–8. The accepted C3-A prototype remains historical evidence. A further full prototype iteration is unnecessary.

- EN and ID information tabs or filters are read-only views. Changing the information view leaves playback, ordinary banks, preset assignments and the current Download channel selection untouched. Player and Available Local Audio use the same verified catalog for both languages, including exact profiles and variants, scope coverage, missing requirements, stored Full audio and composition eligibility. Available Local Audio remains the landing overview of Audio Download. Download configuration opens on request.
- Download selects EN, ID or EN + ID independently of the information view and the active playback system. This applies to Direct Single Voice, Direct Voice Combination, and single- and multi-preset downloads. Excluding a language preserves its saved configuration. Saved preset downloads honor the selected channels and exclude live primaries. Contextual Download prefills validated channel, scope, representation and profile requirements, including multiple role profiles and ordered Conversation inputs. Preview and explicit confirmation remain required.
- Saving a Direct batch to a draft places uniform, authorized book- or role-wide choices in their base slots. Card and Sentence choices retain their proven scope. Preserve exact primary and ordered alternatives per channel. Role overrides are temporary and require review of the exact affected slots, with atomic application and the existing playback ownership and expiry rules. Historical V1 presets retain their existing controls and playback.
- C3-B owns the information tabs, download checkboxes, progressive disclosure, and centralized Audio TTS and Create Preset routing. Managed sample audition remains a C4 gate.

End of F6-B6.
