# ProLingo V6 — F6-D Owner UAT Final Correction Contract

Date: 2026-12-09
Repository: nazurinian/prolingo-app
Branch: test/text-v2-uat
Worktree: prolingo-p12-integration-qa
Accepted implementation baseline: 9a3291839dde56b652ea03dcf5fa983cc52c1191
Status: C5 CONDITIONAL GO for F6-D; initial Owner UAT accepts the overall menu concept and reports the corrections below. This is not final Owner acceptance, UI Freeze, canonical activation, or release approval.

## 1. Authority and scope

Read this document together with:
- [B6 Audio UX and Engineering Contract](PROLINGO_V6_F6_B6_FINAL_AUDIO_UX_AND_ENGINEERING_CONTRACT.md).
- [B7 Owner Audio Download and UI Contract](PROLINGO_V6_F6_B7_OWNER_AUDIO_DOWNLOAD_AND_UI_CONTRACT.md).
- [C2/HF1 technical handoff](PROLINGO_V6_F6_C2_NEON_HANDOFF.md).
- [C5 functional acceptance and 48-case ledger](PROLINGO_V6_F6_C5_FUNCTIONAL_ACCEPTANCE.md).
- C3-B/HF1 and C4 verification reports in their existing evidence folders.

This document supersedes conflicting UI placement decisions only for the specific D01–D12 corrections below. In particular, Playback Speed belongs to the individual playback-system boxes, not an isolated Playback Behaviour speed panel. B6/B7 exact identity, ownership, explicit activation, generation, persistence and transfer requirements continue to apply. Keep historical evidence intact.

Owner objective: Open → Choose → Download → Use → Learn. Keep the four existing Audio Control Center areas. Preserve the accepted Gemini Audio TTS design, B7 Download workflow, and accepted Reader, Global Player and Book Data structures. No new top-level menus, full redesign, new prototype round, feature expansion, or unrelated audit.

Evidence: owner's initial natural-use test and two screenshots (Local Audio Voice Combination, Narrator Split picker showing Maisie, Ryan, Sonia, Thomas and Christopher despite owner reporting only Maisie downloaded for that role), plus Gemini's chronological video extraction (00:00–13:39). ChatGPT checked relevant source at the pinned C5 SHA, not the original video or actual owner database. Color/visual artifacts require visual reproduction. Owner's screenshots and statements take precedence over speculative causes in the extraction. Do not treat screenshot examples as verified coverage counts.

## 2. Delivery sequence and ownership

D1 — Codex: functional alignment for D08, D09, D10, D11 and the verified coverage/navigation model needed by D12. Implement the necessary functional wiring; minimal usable controls are acceptable pending D2 styling. Do not leave a functional defect merely because it appears in a UI file. No final visual redesign. If a substantial core/interface gap needs a new model, report precise evidence and stop for approval rather than invent a competing authority.

D2 — Gemini Neon: after D1 accepted, finish D01–D07, D08 human-readable summary/feedback, D09 picker presentation, D10/D11 compact visual arrangement and D12 coverage box. Use the actual D1 interfaces. Do not independently reinterpret the resolver or persistence. Preserve D1 regression evidence.

Agents work sequentially on the same branch, never concurrently editing the same files. Each unit starts at the actual accepted HEAD and commits atomically after focused tests. Owner/ChatGPT review D1 before D2 authorization. F6-E final Owner retest/UI Freeze is a separate gate; retain F5-B mobile natural-use and R0–R3 release gates. Physical Android, live provider, audio focus, background/lock-screen and MediaSession remain R2 qualification.

## 3. Correction register

| ID | Owner observation | Delivery |
| --- | --- | --- |
| D01 | Kept preset draft hidden from list; close triggers unsaved prompt | D2 |
| D02 | Active/system-switch visual artifact | D2 |
| D03 | Long raw Live/Default voice names | D2 |
| D04 | Missing accent/region groups | D2 |
| D05 | Audio Download background too dark | D2 |
| D06 | Book Data background blends into sidebar | D2 |
| D07 | Book Data backdrop click does not close | D2 |
| D08 | Selected batch count exceeds saved configurations; raw summary text | D1 validation; D2 presentation |
| D09 | Local Combination picker exposes profiles belonging only to other roles | D1 filter and validation; D2 presentation |
| D10 | Quick Audio still uses legacy source controls | D1 authority; D2 presentation |
| D11 | Speed controls disconnected, misplaced or incomplete | D1 authority; D2 presentation |
| D12 | Download Missing appears inconsistently beside role selectors | D1 coverage/route; D2 consolidated box |

### D01 — Visible, resumable preset draft (00:00–00:31)

Keep Draft & Close must close the shared editor without publishing the draft. Display the actual open draft in the Player Settings Preset list: a compact Draft / Not saved item with Continue Editing and Discard. If editing a previously saved preset, mark that same row Unsaved edits and offer continuation/discard; never duplicate it as a new saved preset. A draft-only item is not an activatable or downloadable saved preset, and does not increase the saved count. Empty-state wording must acknowledge the draft. The same canonical draft is reachable from all permitted contextual entry points; do not make a second store.

Reuse connection.presetDrafts.get/open/replace/discard/publish and the one-draft-per-Book guard, including stale revision handling. Discard requires clear intent; existing published recipe remains untouched. Closing the parent modal with an open draft or unsaved Download configuration must provide an understandable guard; no silent publication or loss. Keep-draft lifetime is the actual supported connection/session lifetime; do not imply durable recovery after reload where not implemented. Do not convert an unsaved draft into a saved Empty Draft recipe without explicit First Save.

Source anchor: BookAudioControlCenter.jsx around 157–159, 298–350; PlayerSettingsArea.jsx around 1043–1056.

### D02 — Stable system activation appearance (00:31–00:45)

Reproduce the reported flash/overlay/focus artifact during Browser TTS / Local Audio / Preset switching, including pressing the current Active button. The current active system is a stable non-mutating indicator or idempotent accessible control. Inspect/Hide is independent of activation. Do not issue unnecessary repeated writes or duplicate success banners. Stabilize geometry, borders/rings/focus and status feedback; keep keyboard focus visible, theme contrast and explicit preset activation review. Do not assume CSS is the root cause without reproduction; verify whether status messages or layout shifts contribute. Preserve next-explicit-Play semantics and captured transport.

### D03–D04 — Compact voice labels and region grouping (01:31–03:10)

Reuse common presentation helpers for Live Voice in Audio TTS Default and shared Preset Editor, Recorded Voice and relevant Local/Download pickers, plus contextual override labels where applicable. Show short, readable names (e.g. Sonia (UK), Libby (UK), Christopher (US), Ardi (Indonesia), Maisie (UK - Child)); preserve meaningful distinctions between similarly named voices. Do not truncate arbitrary native names into ambiguous labels. Retain the full original identity internally and make full names available when needed.

Group first by truthful engine/source metadata when available (Online / Cloud Speech, OS / Device Speech, Browser Speech or actual recorded generation engine), then by locale/region (UK, US, AU, CA, etc.). Do not infer cloud provider or engine from a voice name. Within engine groups use locale-based subgroups or accessible headings/separators; native select may use flat combined optgroup labels rather than invalid nested optgroups. Group only actual eligible options. Unknown region/source stays truthful. Keep B7 Download's compact two-column Ready / Batch N semantics, selectable eligible rows and pitch/rate distinctions. Do not change voiceURI, native name, lang, provider ID, RF or saved recipe identity merely to format a label. Unavailable saved exact intent remains visible and is not silently replaced.

Source: AudioTtsArea.jsx around 225–229, SharedPresetEditorModal.jsx around 203–218 and 264–277, audioControlCenterUtils.js presentation helpers.

### D05–D06 — Consistent surfaces

Align Available Local Audio with Player Settings, Audio TTS and Transfer surfaces. Give Book Data modal/main content a clearly distinguishable surface or border from the sidebar/backdrop. Reuse shared theme tokens and established card hierarchy. Verify light/dark, desktop and narrow mobile; retain contrast, scroll behavior, dimensions and existing layouts. The owner reported excessive darkness; no specific palette change is authorized beyond alignment. Confirm visually rather than assuming a class alone proves a defect.

### D07 — Book Data backdrop close (04:10–04:25)

Match Audio Control Center's intentional outside-click behavior when safe. Use an actual backdrop/outside-pointer down+up check or equivalent robust native light-dismiss, not any bubbling click. Preserve pending-command, refresh, confirmation, import and editor-draft protections. An outside gesture must not commit, discard or cancel an operation silently. Route explicit close, Escape and backdrop through a coherent safe close policy; preserve nested confirmation behavior and focus restoration. Windows file picker cancellation emits a separate bubbling cancel event; do not close Book Data on it. Do not regress master-detail editing, hierarchy selection or JSON import/export. Source: BookQaDataManager.jsx around 138–218.

### D08 — All selected batch holders must be saved (07:50–08:38)

The selected count 1–4 is the explicit included set. Every included holder must have a valid saved snapshot and no unsaved changes/conflict before Review or Confirm. An untouched blank holder is not dirty, but is still incomplete. Never filter it out and execute only the saved subset while displaying the larger count. If the owner wants fewer holders, explicitly reduce the count with existing safe discard protection; removing/clearing a configuration either explicitly reduces the included count or leaves it incomplete and blocks review.

Validate current holder revisions, language/profile/role/target/representation intent, duplicate conflicts and canonical preview freshness both at UI enablement and the relevant handler/approval boundary. Preserve C5 delayed-preview invalidation, no synthesis before confirmation, exactly one approved operation, HF1 resource bounds and retry semantics. The core need not know an unsubmitted UI count; enforce the count at the authoritative UI-to-command adapter, not a second planner. Do not force configuration of unrelated roles for Selected targets. All/Selected remains missing-only as agreed.

Summary lists included holders, including a concise Not configured indication when incomplete; human-readable role names (Title, Headings, Narrator, James etc.), actual voice labels, language(s), selected scope/formats and meaningful pitch/rate variant details on expansion. No raw role IDs, role=voice machine strings, repeated full editor, or technical counters in the picker. Give a brief actionable message such as Complete and save Batch 2. Source: AudioDownloadArea.jsx around 140–143, 416–435, summary and review button around 1370–1445.

### D09 — Exact role-based Local Audio selection

In Player Settings Local Audio Combination, show a recording profile only if at least one verified ready binding exists for the selected Book, exact role/owner class, channel and representation. Use the canonical verified inventory and exact normalized profile key, joining profile readySlots to applicable slots by stable owner UID, channel and representation. Main Title, paragraph/scene headings, Narrator Split, Narrator Full and each stable speaker identity are distinct applicability domains. Do not assume absence of a speakerId alone proves a paragraph narrator if canonical slot ownership says otherwise. Do not filter by voice name or by full-versus-non-full derivation alone.

Owner example: Thomas only for Title/Headings, Maisie only for Narrator Split, Ryan only for James, Christopher only for Ticket Officer, Sonia only for Emma. Narrator Split should offer Maisie (and Unassigned), not every EN profile. If Ryan later has verified Narrator Split coverage, it becomes eligible there too. Partial verified coverage (at least one relevant binding) is selectable; complete coverage is not required. Another role having the same RF/voice does not establish a binding for this role. Ready is never inferred from a missing/unverified/reusable-only asset.

Single Voice remains a channel-wide selector with correct representation applicability; do not narrow it to one role. Recorded intent in the shared Preset Editor may deliberately choose a profile with no recordings (B6); do not apply the Local playback-only eligibility restriction to generation-intent editors.

Retain saved unavailable assignments visibly as unavailable, with explicit replacement/unassign and contextual completion. Validate new selection against the same scoped catalog, not just hide choices in the UI. Sample on a role selector must use an eligible exact-role recording where available, not an unrelated same-profile clip, and retain managed sample ownership. If Title/Headings share an underlying ordinary assignment or a role cannot be represented distinctly, verify the existing model and report/resolve the narrow mismatch without silently claiming independent settings or widening scope. Preserve existing legacy recipe behavior.

Source: PlayerSettingsArea.jsx around 898–902 (compatPool only filters derivation), handleSelectLocalComboRole; audioControlCenterUtils.js filterInventorySlotsForRole; canonical verified inventory in bookQaSessionService.js. Do not create another recording catalog or mutate data to fix the projection.

### D10 — Quick Audio represents the three actual playback systems (12:10–12:35; 13:20–13:35)

On the new C2/HF1 Audio Control Center path, Quick Audio uses the exact same current Book/library system and activation commands as Player Settings: Browser TTS, Local Audio, Preset. The old Local First / Custom Local / TTS Only controls and separate Active Package block are not the new workflow. Do not merely rename them while retaining old writers.

- Browser TTS / Local Audio: reflect active system and applicable saved arrangement; Quick Audio is a shortcut, not a second full voice editor.
- Preset: show a compact preset selector within that mode, not a separate Active Package panel. Selection uses the same revision-pinned preview/explicit activation and permission checks as Player Settings. No auto-selecting the first saved preset, no automatic activation on inspect, no empty/unsaved preset activation; preserve previous valid system if cancelled or rejected.
- Quick Audio and Audio Control Center read from the same authoritative state and update through the same validated commands. If not yet enrolled in a new explicit ordinary system, truthfully show the retained legacy state or a prompt to choose, without automatically migrating it. Legacy libraries continue to use their existing UI and behavior.
- Keep next explicit Play/start and captured-owner guarantees, existing navigation/focus/close safeguards. Reset only the explicitly represented control(s), never discard presets or overwrite unrelated banks. Keep a direct Audio Control Center shortcut.

Source: BookQaQuickAudio.jsx around 45–116, 328–358; BookQaQuickAudioPopover.jsx; App.jsx around 9087–9129; PlayerSettingsArea handleSelectSystem and preset activation. Use connection.ordinaryPlayback and presetPlayback, protected HF1 preference authority, CAS and atomic validated updates.

### D11 — Playback Speed belongs to each system box, mirrored in Quick Audio (12:35–13:20)

Owner clarification supersedes earlier suggestion to place speed in Playback Behaviour. In Player Settings → Playback System & Presets, put Playback Speed inside the corresponding expandable Browser TTS, Local Audio and Preset boxes. EN/ID tabs select which channel's speed controls are visible; changing tab is inspection only. Expanding a non-active system does not activate it. Playback Behaviour remains for sequence, repeat, representation, delays and other general behavior; remove redundant/broken speed controls there.

Browser TTS: expose actual default/inherited live speed for EN and ID with existing linked/independent behavior where applicable. Role/voice-specific authored live rate and pitch remain in Audio TTS/recipe controls. A default slider must not falsely claim to override an explicit role rate. Show a short inherited/override indication or appropriate contextual link when needed.

Local Audio: expose independent EN/ID listening speed for stored audio. Preserve render rate/pitch, exact RF, recorded bytes and scoped overrides. Preset: expose only the relevant live and/or recorded playback speed controls for the selected saved preset's actual source type (Mixed may show both); clearly distinguish inherited defaults and explicit recipe/role settings. Do not silently rewrite recipe primaries or live rates. If a live-primary preset uses fixed authored rates and no safe runtime speed override exists, show the truthful inherited/effective state and link to the authoritative edit rather than invent a slider that has no effect. Any new multiplier/override semantics requiring a material core model change must be proposed separately.

Quick Audio reflects the active system and relevant EN/ID speed controls, with the same values and handlers as the corresponding system box; no duplicate store or independent interpretation. Respect actual applicability: do not show inactive controls as if they affected playback. Linked settings, if supported, remain explicit. Speed changes must be observable in actual playback, not merely in UI labels. Verify ordinary Single/Combination, preset V1/V2, Live-only/Recorded/Mixed, fallback and override boundaries, refresh and cross-tab integrity. Preserve existing safe runtime timing and captured context. Do not silently convert stored recordings, change synthesis rate, alter fingerprints, trigger downloads, reset other channels, or mutate unselected banks.

Source discrepancy confirmed by inspection: PlayerSettingsArea.jsx around 114 and 569–581 reads localRate and writes {localRate: nextRate} to packages.updatePlayback, which does not allow localRate in bookQaPackagePlaybackPreferences.js around 286–288 (scoped rates are valid). A separate localAudioPlaybackRate patch is not evidence of effective runtime speed. Quick Audio uses scoped rates and global browser rate preferences. D1 must trace actual resolver/authority, fix the incorrect write and swallowed errors, reuse existing functional updates and exact speed layers. Do not add a competing preference key to make sliders appear synchronized. Report the exact authoritative mapping, including any unsupported override case, and verify native recorded playbackRate / captured live rate with fixtures. No schema migration authorized.

### D12 — One compact Local Audio Coverage & Download Missing box

Remove the inline Download Missing links beside each Single/Combination voice selector; retain compact Sample controls. Place one consolidated box under Local Audio configuration and fallback controls. Default collapsed details; primary Download Missing action remains visible independent of selected role or channel. Suggested order: arrangement/role picker → speed and fallback settings → Local Audio Coverage box. Final layout may use the existing design tokens without inventing a new main area.

Coverage mini-info is read-only and summarizes the current Local playback configuration, not the entire recording library. EN/ID tabs are informational and independent of download language selection. Show relevant rows at role level only: Title, Headings, Narrator Split, Narrator Full, each named Speaker (or the applicable Single Voice summary with role coverage). No Card/Section/Sentence tree, editable fields, per-row download controls or progress dashboard here. Use concise Complete, Partial (5/6), Not downloaded, Not configured, Not applicable, Checking/Needs attention as genuinely appropriate. Only show partial counts from verified applicable scope, not fabricated totals. Distinguish no assigned voice from assigned profile with missing audio; Full vs Split remains exact. A composable Full Conversation is not a physically stored Full recording. Don't count unrelated recordings as coverage.

One Download Missing action opens the existing Audio Download workflow with exact known profile(s), channels, representation and missing scope, using canonical context/navigation and immutable preview/confirm. It never executes directly. If a role/channel is unassigned (including ID-only empty library), route to a suitable incomplete configuration where the owner chooses the missing voice explicitly; no invented default voice, implicit language choice or scope widening. Preserve known assignments and allow explicit additional scope through the normal editor. If everything in the selected configured scope is verified complete, give a truthful no-op/complete state rather than a misleading missing operation. If coverage is unknown/repair required, don't promise missing synthesis; retain existing verification and retry/repair guidance. D1 must demonstrate that known and unknown intent can be routed losslessly; report any real interface gap rather than fabricating exact route data.

Available Local Audio remains the full collection inventory; this mini-info describes only configured playback readiness and is hidden until inspected. Same canonical inventory, no duplicate truth source. This does not reintroduce numeric missing counts inside B7 voice dropdowns.

## 4. Focused acceptance checklist

| Case | Required evidence |
| --- | --- |
| D01 | New and existing preset edits kept/closed/reopened/discarded via actual list; no duplicate saved item, no accidental activation; parent close guard and draft ownership preserved. |
| D02 | Repeated Active and real system switching do not produce redundant mutations or visible glitch/layout flash; keyboard focus and independent expansion preserved. |
| D03 | Compact labels across relevant selectors; exact native/profile identities and unavailable selections retained. |
| D04 | Truthful source grouping and UK/US/etc. region groups with keyboard/touch access, no empty/misleading groups. |
| D05 | Comparable Available Local Audio surfaces in light/dark and desktop/mobile. |
| D06 | Book Data visually separate from backdrop/sidebar with existing editor geometry and scrolling. |
| D07 | Safe backdrop close on clean modal; guard dirty/pending/confirm cases; no close on inside click, drag-out, or file input cancel. |
| D08 | Count 2 with only Batch 1 saved blocks review/confirm; count 4 with one empty or dirty holder blocks; explicit reduction or valid save enables; stale delayed review rejected; four complete holders still one approval, no unintended generation. Human-readable summary. |
| D09 | Fixture with distinct roles, EN/ID, partial and complete coverage, Title/Headings, Full/Split, duplicate labels and exact variants; only verified applicable options; unavailable saved intent retained; role-specific sample exactness and no unintended data change. |
| D10 | Both directions of system change, preset review/cancel/activate, no empty/draft activation, no legacy writer on new route, old-library parity, refresh/cross-tab and captured playback. |
| D11 | EN/ID per-system controls; Quick↔Control Center matching actual persisted and effective runtime values, linked/independent and overridden cases, no mutation of RF/render/recipe or other channel, failed writes visible. Test real recorded element playbackRate and captured live rate; preserve sample/Reader ownership. |
| D12 | Collapsed default, read-only EN/ID role-level details, exact partial/complete/unconfigured statuses, only one download entry; known exact route and unassigned channel path, no auto-generation; catalog refresh updates status after download/import. |

Use focused desktop/mobile runtime screenshots for D2 (including dark and light, 390/360 px when relevant); preserve earlier evidence. Verify actual interactions, not screenshots alone. Use the supplied owner example with distinct role voices or an equivalent disposable fixture. Reuse accepted C5 evidence for unaffected cases; run only changed-path and directly affected B6/B7/C5 regressions. Document fresh evidence, inherited evidence, manual limitations and any blocker. No broad repeat of the 48-case ledger.

## 5. Engineering boundaries and handoff

- Canonical catalog, exact identity, verified bytes, planner/executor, receipt-safe cancel/retry, 1–4 holders and HF1 capacity limits stay intact. Retain the eight-preset entry bound. No parallel playback engine, duplicate audio authority, new persistence store, or fake verification.
- Protect C5 fixes: pending Reader launch cannot overlap sample, terminal callbacks invalidate tokens, old asynchronous preview cannot revive Confirm. Preserve exact owner and active playback semantics.
- Isolated C2 QA namespace only for agent tests, using disposable libraries and mocked local synthesis. Owner manual QA is not agent storage. Do not access or modify historical/owner/canonical databases. No schema migration, new dependencies, paid generation, production deployment, release version change, or unauthorized push.
- D1 handoff must describe effective speed authority and scope mapping, verified role coverage and eligibility, shared system activation interface, missing-download route shape, and precise unresolved issues if any. Include full commit SHA, exact changed-file manifest, focused verification and GO/NO-GO for D2.
- D2 handoff must include full commit SHA, exact changed-file manifest, D01–D12 disposition (fresh/reused/manual), screenshots and remaining issues. Stop after D2, before F6-E.
- Owner retest after D2: exercise all corrections in natural use, including actual Windows file picker and long-library/touch/keyboard behavior where applicable. Do not declare UI Freeze until explicit owner acceptance. R0 migration rehearsal and R1 canonical activation remain separately authorized; R2 real-device/provider qualification and R3 Stable remain pending.

Owner rule: one understandable control for each job, one authoritative state underneath. Keep the application easy to use, not easy to misconfigure.
