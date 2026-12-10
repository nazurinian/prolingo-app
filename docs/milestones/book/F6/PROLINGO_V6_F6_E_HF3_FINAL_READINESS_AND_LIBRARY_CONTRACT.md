# ProLingo V6 — F6-E-HF3 Final Readiness and Library Contract

Date: 2026-12-10
Branch: test/text-v2-uat
Worktree: prolingo-p12-integration-qa
Accepted HF2 baseline: 78d4f769188879b072dba1674d729ea77bc1e2cb
Owner result: HF2-01–09 **9/9 PASS**, with the additional refinements below. GO for focused HF3 only. Audit A–C, UI Freeze and R0–R3 remain separately gated.

## 1. Scope and method

This is a small interaction patch, not a new architecture milestone. The only substantial new UI is the Available Local Audio filter/sort toolbar. Preserve accepted HF1/HF2, D2, B6/B7 layouts and functional behavior except where explicitly superseded here. Reuse existing resolvers, verified inventory, preference authority, CAS, review/activation, shared editor, and playback runtime. Trace actual call paths before editing; verify existing compliant behavior instead of rewriting it. No broad refactor, new audio engine, speculative optimization, additional prototype, or whole-system audit during HF3.

Reference the [HF2 contract](PROLINGO_V6_F6_E_HF2_FINAL_INTERACTION_CLOSURE_CONTRACT.md) and [HF2 handoff](PROLINGO_V6_F6_E_HF2_FINAL_TECHNICAL_HANDOFF.md) as needed. Source anchors below are baseline observations, not instructions to duplicate existing logic.

## 2. HF3-01 — Preset save validation and disabled presentation

SharedPresetEditorModal.jsx: First Save is disabled for an empty name even though handlePublish already has validation; therefore the user receives no feedback. Make name visibly required; attempting First Save with blank/whitespace name shows a concise inline red error ("Please enter a preset name.") and focuses the name input. No publication or revision. Clear the error when corrected. Preserve unique name validation, separate Save As popup, draft preservation, and clean Update guard from HF2.

The owner primarily reported **Save/Update Preset looking enabled while disabled**. Apply truthful dimmed disabled styling to these controls and directly touched controls (including readiness and speed), in both themes. Keep the same position, size, padding, icon and label; no layout shift, hover-active appearance or interaction when disabled. First Save must remain actionable for missing-name validation unless another genuine disabling condition applies. Do not audit/rework every button in this patch; broader visual consistency belongs to Audit B.

## 3. HF3-02 — Copy effective Browser TTS as Live Preset

AudioTtsArea.jsx handleCopyToLivePreset currently copies explicit saved narrator entries only; implicit Browser Default is omitted, and Combination needs its configured role intent represented. Reuse the authoritative effective browser resolver and existing rate/pitch precedence. Copy the actual resolved compatible default voice(s) when Single uses Browser Default; copy custom selections, effective live rate and pitch, and configured Combination roles (including supported Title/Headings, Narrator Split/Full, speakers and existing representable exceptions). Preserve exact available voice identity and explicitly authored unavailable identity without substituting a random voice. Do not invent assignments for unresolved implicit defaults or unconfigured roles; report missing voices truthfully. If no effective voice is available, show useful guidance instead of pretending the copy is playable. Partial bilingual availability remains valid where the existing recipe supports it.

Open the existing shared editor as a new inactive draft, with editable distinct name and normal first-save validation. No auto activation, synthesis, mutation to Browser configuration, or new copy store. Preserve existing dirty draft protection. Verify default and custom Single, a representative Combination, and unavailable/partial catalog case. No format upgrade merely for copy; if existing format cannot express a setting losslessly, disclose and preserve supported intent without silent corruption.

## 4. HF3-03 — Readiness lock, sidebar and empty states

Sidebar is Quick Control, not initial configuration UI. Separate selected system from ready-to-use system. Use one shared readiness projection of existing actual Browser voice availability, exact selected Local bank verified applicable coverage, and remembered explicitly activated preset identity/revision plus permitted playable path. Do not create a second authority, per-render inventory scan or independent sidebar resolver. Pending/unknown/stale proof is not ready; invalidate on actual catalog, book, preference, recipe or coverage changes, reuse current verified evidence. No arbitrary new voice or preset selection.

- Browser: default selected for fresh Book, but not necessarily ready. When no compatible usable voices exist, distinguish checking/unavailable; do not display controls as if ready. Partial EN/ID remains usable only for available permitted language paths.
- Local: ready only with an actually selected, currently valid applicable recorded assignment in the chosen arrangement (partial allowed); downloaded but unselected inventory is not enough. Fallback-only bank does not qualify as configured Local. Reset removes readiness.
- Preset: ready for quick reactivation only when an explicitly chosen/activated remembered preset still exists and is playable under current verified/allowed paths. Saved recipes alone do not enable initial Quick activation. First choice remains in Player Settings.

When none is ready (including fresh Edge Android with no voices), replace Quick system/speed controls with one compact informative placeholder above the existing Audio Control Center button: "No audio available" or truthful checking status and guidance. Keep that button usable and Book Data/System placement unchanged. If any system ready, retain three stable-size system tabs, with unavailable tabs genuinely disabled and visibly dimmed. Selected-but-unavailable must not falsely show Ready. No silent auto-switch due solely to a transient missing catalog. Show speed only for applicable ready configuration, otherwise lock/hide the controls as agreed without unnecessary geometry changes. Preset selector appears only in appropriate ready Preset context; switching another preset uses existing review. Remove sidebar Back to Browser TTS action.

Player Settings remains the place to inspect/configure all systems, including unavailable ones. Preserve existing empty state, Download Audio, Select Voices, Create Preset and unavailable guidance; unavailable Use/Inspect may open configuration but cannot activate. Browser unavailable state must be informative rather than rendering apparently usable speed/voice controls. Keep legitimate recovery/navigation available. Do not remove existing activation validation, stale fences, single/zero-playable notices, fallback, skip lifecycle or runtime protections just because Quick buttons are locked. Edge Android voice discovery after Read Aloud remains R2 physical qualification, no speculative workaround. Preserve legacy choices and isolated QA boundary.

## 5. HF3-04 — Reset to Default (replaces Back to Browser TTS)

Remove the redundant Back to Browser TTS/deactivate controls added in HF2 from Quick Audio and Player Settings. Put compact Reset to Default actions in the relevant main system settings, with a simple separate Cancel/Reset confirmation naming the affected configuration. Use the existing preference transaction/CAS; do not invent history stacks, partial write sequences, or a new durable schema.

- Local reset: restore Local configuration to its existing factory defaults, including Single/Combination selections/assignments and local fallback options; all voice assignment fields return to Not Selected. Reset associated listening speed to its actual defaults. Current Local/Recorded Preset listening speed is shared per Book; retain that model and disclose that shared effect in confirmation, preserving unrelated preferences. Lock Local speed and Quick activation until valid assignment. Keep all stored recordings, recipes and Book content.
- Preset reset: clear remembered/selected preset playback choice and associated temporary override, not saved recipe contents, authored live rate/pitch, or downloaded audio. Preset Quick stays disabled until explicit choice is made again. Reset preset listening-speed settings only where they are actually part of resettable playback preferences; shared Local/Recorded listening defaults must be treated consistently, not rewritten into per-preset data.
- Browser reset if exposed: return only Browser-specific assignment/arrangement/speed configuration to existing defaults; do not wipe another system. No need for new reset UI elsewhere.

If resetting the actual selected Local/Preset system, select Browser TTS as default (even if voice catalog is unavailable; show truthful state). If resetting an inactive system, keep actual selected system unchanged. Cancel makes no changes. Reset applies to next explicit Play; captured session and Pause/Resume remain as accepted. Clear only relevant intent, retain other banks, protected preference envelope/rollback and existing scope. No destructive data deletion. Preserve safe handling of stale reviews and cross-tab conflicts. Do not over-engineer; use one narrowly scoped command where atomic reset requires it.

## 6. HF3-05 — Quick reactivation of last valid preset

HF2's mandatory popup for returning to the same remembered preset is superseded. Player Settings Use Preset and ready Quick Preset directly reactivate the last explicitly activated still-valid preset through existing revision-pinned verification and activation authority, without user confirmation popup. Do not bypass preview/checking internally. First explicit activation, choosing a different preset and Reset still require existing confirmation. Missing/stale/unplayable remembered preset: do not activate or substitute another; preserve actual system, explain and allow configuration in Player Settings. No automatic first preset selection/activation. Quick dropdown permits changing to another valid preset with existing confirmation only when Preset quick access is eligible. Cancel/outside retains previous actual selection. Maintain actual/selected metadata and captured transport.

## 7. HF3-06 — Sidebar blink/latency, conditional only

Owner reports switching in main Player Settings feels light; Quick Audio alone sometimes feels heavy/blinks. Implement readiness lock first, then compare the same valid system switches on both surfaces. If resolved, record and stop; no optimization task. If persistent, inspect direct state/render/verification path and fix only demonstrated cause (stable controls/keying, pending selection, unnecessary repeated work). Keep actual previous system until successful switch; prevent repeated activation while pending. A compact, geometry-stable loading indicator only for perceptible pending operations, not a mandatory artificial delay. No executor change, full inventory scan optimization project or weakening authoritative checks. Report measured or observed evidence and residual limitation.

## 8. HF3-07 — Available Local Audio: Filter & Sort

Add a single compact toolbar above the existing verified profile list in AudioDownloadArea.jsx landing. Keep EN/ID tabs, existing cards, Sample, Details, Download Missing, Import/Download actions and true unfiltered inventory summaries. Desktop compact; mobile may use one collapsible Filter & Sort section. No new area or card redesign.

Filters (All by default):
- Voice search (name/identity and displayed region/language).
- Region/Accent for English (full labels such as United Kingdom, United States, Australia, Canada); Voice language/locale for ID channel (Indonesian, Javanese, Sundanese, etc. only where actually present/supported). Derive options from verified inventory and existing voice/catalog locale metadata, reuse existing grouping helpers. Do not invent unsupported languages/voices, conflate language and accent, or classify unknown metadata incorrectly; safe Other/Unknown where needed. No hardcoded abbreviated UK/US/AU filter labels.
- Audio format: All, Split/Headings, Full Card, using actual existing profile representation.
- Status: All, Ready, Partial, based on existing exact applicable coverage definitions.
- Render variant: All, Default render, Custom render.
- Sort: existing order (default), Voice A–Z/Z–A, highest coverage, most missing. Stable tie-break/order; use same coverage denominator as card.

Remember last filter/sort choices independently per EN/ID using existing lightweight presentation preference/state mechanism; initial defaults All and existing order. Retain across normal area navigation/reopen, prefer existing supported persistence for reload without new DB/envelope schema. If no suitable durable UI preference exists, keep session-scoped and disclose, not add unrelated persistence framework. Reset Filters restores default for the current channel. Show filtered count and useful no-match message distinct from no recordings; keep recovery actions reachable. Filters only project the already verified inventory; memoize shared row metadata as useful, no per-filter Blob/IDB reads, no mutations to playback assignment, download targets, recipes or actual readiness. No filter-induced silent download-scope change. Keep exact profile sample and Download Missing links for visible rows.

## 9. Delivery and gates

Implement in one or a few focused atomic commits (validation/copy, readiness/reset/activation, filters). No intermediate approval required within scope. Reuse relevant fixture and handoff evidence; verify only changed paths: first-save feedback/clean update dimming, copy effective voices, all unavailable/Browser-only/Local configured and reset/Preset first and remembered choice, both surfaces and cancellation/stale protection, no recording/recipe loss, sidebar blink after lock, independent EN/ID filters/sort/reset and unchanged target authority. Verify normal/UAT builds, scoped lint/diff, relevant desktop and responsive light/dark screenshots. Disposable C2 and legacy parity only; no paid synthesis, owner DB, migration, production, version bump, dependencies or unauthorized push.

Return one concise handoff with exact commit SHAs, root causes, HF3-01–07 results, commands, limitations and screenshots where meaningful. Stop after HF3 for Owner spot-check; no full repeat of prior owner UAT.

Owner explicitly requests the following **separate post-HF3 gates**, in order, not concurrent extra work during this patch:
1. Audit A — cumulative HF1/HF2/HF3 corrections and directly related regressions; verify they remain compatible.
2. Audit B — Product Design plugin on actual captured UI flows, desktop/mobile responsive and both themes; polish concrete composition/size/spacing/position/contrast/interaction findings only, no redesign. Verify any edits. Physical Android remains R2.
3. Audit C — comprehensive integrated V6 pre-migration audit from accepted earlier milestones to final candidate: Book/Table/Legacy compatibility, data/identity/persistence/transfer, playback and ownership, audio catalog/download/override, preference authority, runtime resource bounds and release readiness. Use existing evidence plus fresh tests for gaps/integration; explicitly distinguish reused and fresh evidence and unresolved risks. No canonical activation.
4. Explicit Owner acceptance and UI Freeze, then separately authorized R0 rehearsal, R1 activation/beta promotion, R2 desktop and physical Android, R3 Stable. Preserve current worktrees and AI Voice history until release closure.

Do not start Audit A–C or migration under this HF3 instruction. Finish the small requested patch, keep what already works, and stop.
