# ProLingo V6 — Pre-Stable Release Contract

> **Current execution decision — 13 December 2026 (latest Owner direction):** Stage 1–3 and [Neon Gap & Blind Spot Review](../milestones/book/Neon/PROLINGO_V6_GAP_AND_BLIND_SPOT_REVIEW.md) are complete; no separate Stage 4/5 audit. Use one Consolidated Maturation Patch with atomic checkpoints. Astra 6.3 Medium / Standard is the lead for reconciliation, Final Correction Contract, complex engineering corrections, and P08 shared navigation **before main Owner UAT**; Neon follows with product UI/UX harmonisation. Reuse evidence, investigate only material gaps and perform minimum risk-appropriate engineering verification. No comparative benchmarking or redundant full audits. Full qualification and Owner UAT follow the completed patch. Preserve all accepted safety contracts. P04 demo/starter policy and P02 reload precedence remain Owner decisions; do not make irreversible policy changes without agreement. No push/deploy or Stable release authorization for implementation agents. [Final Maturation Roadmap](./PROLINGO_V6_FINAL_MATURATION_ROADMAP.md) · [Final Maturation Handoff](./PROLINGO_V6_FINAL_MATURATION_HANDOFF.md).

- **Owner decision** 2026-12-10
- **Integration branch** `v6-beta`
- **Isolated Book UAT branch** `test/text-v2-uat`
- **Accepted Book UI baseline** `605264035f16bbdc68136d2fcc86e49709eb0152`
- **Book feature/UI development** Frozen except the explicitly scoped R1-B2/R1-B3 design and pre-Stable polish below.
- **Authorized stage** The Owner accepted R1-C and authorized R1-D. The original `prolingo-app` now owns `v6-beta` at the accepted R1-C baseline. Neon is the next Owner-reviewed stage. Full Owner UAT remains in R2 after Neon. [R1-D consolidation](../milestones/book/R1/PROLINGO_V6_R1_D_REPOSITORY_CONSOLIDATION.md)

This contract supersedes outdated F6 status and pre-release scope in the current master roadmap, handoff and Book data/audio contract. It does not replace their accepted functional and data-safety requirements.

## 1. Accepted Book baseline

- Final Owner Acceptance: PASS 15/15.
- Closing Corrections: Owner UAT PASS 6/6 at `43b294c`.
- Owner accepted the subsequent Quick Audio Representation and playback-status polish (`723b42e`, `d67b1b3`, `f2a6ff9`).
- Global Player target continuity at `6052640`: focused Edge desktop and 360 px verification passed, including initial start, next step, pause/resume, navigation, cross-Book browsing and superseded callbacks. Fixture speech, not physical-device/provider qualification.
- Freeze the accepted Shared Reader design and audio workflows. Reopen only for evidenced release blockers or separately authorized scope. Do not repeat accepted UAT unnecessarily.

## 2. Owner-approved production target

- Book becomes a fully integrated main environment using canonical schema v2; retire the superseded canonical v1 Book/Text path and Classic Reader, including the Classic/Shared switch. Preserve Shared Reader's accepted FULL/CARD/FOCUS/SEGMENT and Full Structured/Full Clear behaviour.
- Map dependencies before removal. Distinguish application-code retirement from deletion of user data. Protect existing data, audio, presets and preferences; rehearse migration, recovery and rollback without touching production data. No destructive data deletion without verified recovery and separate owner authorization.
- Retire QA-only startup, banner, controls and isolation from the production user experience as appropriate; retain useful isolated engineering fixtures and tooling.
- Preserve Table ENV functionality, its data and existing compact layout. Keep Legacy tab enabled with a simple empty/coming-soon placeholder; do not begin Legacy feature development. Preserve any underlying data or shared code still required.
- Codex independently studies the architecture, contracts, dependency graph and existing evidence before choosing the integration plan. Do not prescribe unverified technical mechanisms.

## 3. R0–R3 release gates

| Stage | Owner-approved scope and exit gate |
| --- | --- |
| R0 — Production Integration Readiness Audit & Canonical V2 Migration Rehearsal | Codex performs independent dependency, safety and integration assessment; identify obsolete vs shared paths, realistic migration/recovery rehearsal, compatibility and remaining risks. Deliver evidence, prioritized plan and GO/NO-GO. No canonical activation or destructive changes. |
| R1-A — Production Integration & Controlled Beta Activation | Owner accepted Beta at `99e1962fc55f78318dedca5a0721b2423585e19a`. Integrate Book, retire V1/Classic application paths, remove QA UI from the normal runtime, enable the Legacy placeholder and verify Table compatibility. Production activation stays gated until R3. |
| R1-B — Book Database Management (Full Backup & Restore) | Separate pre-Stable milestone after R0 safety closure and R1 integration acceptance, subject to explicit implementation authorization. Reuse verified recovery primitives for a user-facing, exact Book-only full-library archive and candidate-based restore. See section 3.1. |
| R1-B2 — Database Information, Data Templates & User Documentation | Owner-approved addition after R1-B acceptance. See section 3.2. |
| R1-B3 — Playback Granularity & Adaptive Reading | Owner-approved design after R1-B2; see the [locked contract](PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md). Scope-limited exception to the Reader freeze. |
| R1-C — Migration Closure & Architecture Audit | Separately authorized after R1-B and R1-B2 acceptance and acknowledgment of R1-B3-HF2 engineering results. Reconcile migration and rollback evidence, review active and archived storage and writer ownership across environments, and audit compatibility and remaining architecture risks. The [closure report](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md) reconciles accepted evidence, defines the R2/R3 follow-ups and records technical GO for R1-D. Production cutover and source deletion require separate authorization. |
| R1-D — Project & Repository Consolidation | Consolidated the original `prolingo-app` worktree on `v6-beta`. Cleanup remains separately gated. See section 3.3. |
| Pre-Stable Application Shell Polish — Neon | Separate scoped design/copy milestone after integration and before final R2 sign-off. See section 4. Owner reviews landing-page direction before implementation. |
| R2 — Release Hardening & Integrated Verification | Cross-environment regressions, data/recording/preset/ZIP integrity, a qualified recovery build that reads B3 protected preferences and sealed Table Staging, production build, realistic library performance, physical Android playback and background-media/lock-screen qualification, live provider smoke checks, responsive and startup behaviour, PWA/manifest where applicable. Reuse valid evidence. Documentation accurate and owner sign-off required. |
| R3 — Stable Release | Only with R2 acceptance and explicit owner release authorization. Confirm production promotion, live deployment, correct release metadata/tag and documentation. No automatic release. |


### 3.1 Accepted safety gates and R1-B Book Database Management

**R0 Owner recovery evidence:** [Owner Recovery Verification](../milestones/book/R0/PROLINGO_V6_R0_OWNER_RECOVERY_VERIFICATION.md), commit `cd8ef5dd5cd6927c81cf78bde4108bef9e8b7cf0`. Representative recovery verified 6 V1 and 187 Book V2 recording bindings on a separate origin, including byte-identical recomposition of six Full Conversation recordings and protected preferences. Public import copies the preset under a new ID at revision 1 rather than preserving its original revision 3. Original full-library records and original journal/receipt provenance were not supplied by the portable exports. The Natasha EN Heading preference remains valid but has no matching recording in the supplied archive.

**R0 Final Safety Gate accepted.** The production-shaped writer fence, durable routing and authoritative original Book V2 checkpoint passed the scoped restart and recovery checks at `fc9de62ed973b885fd86280d64abd33c5f699bb4`. [R0 Final Safety Gate](../milestones/book/R0/PROLINGO_V6_R0_FINAL_SAFETY_GATE.md)

**R1-A Beta Owner UAT accepted.** PASS 4/4, all 11 checks passed at `99e1962fc55f78318dedca5a0721b2423585e19a`. Controlled activation was Beta-only in the approved profile. Beta began with an empty Book catalog and retained Table, Legacy and the source archives. Production remains gated until R3 approval. [R1-A Beta Candidate](../milestones/book/R1/PROLINGO_V6_R1_A_BETA_CANDIDATE.md)

**R1-B (implementation authorized):** Provide Book-only Full Database Backup & Restore using the verified recovery primitives. Codex owns storage, integrity, recovery and focused verification; Neon may polish the surface during pre-Stable UI work. Keep existing Workspace JSON, Portable, Package + Audio and Listening ZIP workflows intact. [R1-B implementation and Owner UAT](../milestones/book/R1/PROLINGO_V6_R1_B_DATABASE_MANAGEMENT.md)

- Export a versioned, independently recoverable full Book archive containing exact library records, hierarchy, IDs/UIDs, selection, counters, metadata, preset IDs/revisions, recording proofs, bound audio bytes, ordered composition inputs and necessary journal/receipt evidence. Include explicitly scoped persistent Book preferences with an opt-out and device-specific revalidation. Exclude credentials, unrelated browser storage, Table and Legacy feature data.
- Validate a consistent checkpoint, manifest, integrity digests, available storage, missing/unsupported assets and actual large-library memory/quota behavior. Do not silently publish an incomplete backup.
- Restore into a separate candidate, verify exact content/audio/recipe/preferences and normal-reader readiness, then publish only after explicit user confirmation and a verified safety checkpoint. Preserve the active library on interruption or failure, and retain safe rollback/recovery that cannot silently discard newer writes.
- Acceptance includes independent fresh-profile restore of original identities/revisions/journal, replacement/rollback, concurrent writers, interrupted publish/restart, quota/corrupt audio failures and unavailable voices; reuse R0 evidence where applicable. R2 qualifies the completed flow before R3.
- **Owner-approved placement:** Book Data → Backup & Restore. Keep whole-library operations alongside Book data controls and distinct from Workspace JSON and audio transfers. A central management hub can be reconsidered if more environments gain equivalent operations. Table keeps its existing storage and behavior. Table full-backup expansion, combined backup and Legacy backup remain future scope decisions.


**R1-B closed with Owner UAT PASS 5/5** at application commit `e45f5f71d52333813c0c61875463436027d8cac4`. Backup with and without preferences, authoritative restore across refresh, and Split and Full recorded playback passed. Two-way rollback between Backup Test and the authoritative library recovered A Journey to London and Aku Laa. The Owner confirmed normal integration and persistence, with Aku Laa still selected automatically. The Full Card playback and reading follow-up remains in the separately gated R1-B3 contract. [R1-B acceptance record](../milestones/book/R1/PROLINGO_V6_R1_B_DATABASE_MANAGEMENT.md)

### 3.2 R1-B2 — Database Information, Data Templates & User Documentation

The Owner authorized local R1-B2 implementation after R1-B acceptance. Put **Information** in Book Data and **Data Format & Templates** in the existing Table Data controls on desktop and mobile. Keep visual work within these surfaces. Read-only active library information should distinguish exact counts (Workspaces, Cards, Units, Sentences, recording bindings, presets, scoped preferences), actual byte usage, schema, retained/previous library and browser storage estimates. Report backup/integrity status only where actually tracked or verified. Distinguish browser quota from Book-specific bytes. No new destructive maintenance operations. [V6 user guides](../user/README.md)

Provide valid simple and complete Paragraph/Conversation/Mixed JSON and Table CSV examples derived from actual import validators, with preview/copy/download and ready-to-copy AI prompts, including photographed conversation-book material → AI transcription/structured JSON → actual import. Validate examples and representative output in disposable data. No new AI integration or speculative schema. Legacy coming soon only.

Maintain a coherent user collection of Markdown guides (general, Table data, Book data, Book audio, transfers, full Book backup/restore, AI-assisted content creation, troubleshooting), examples/templates, prompts, illustrative screenshots and approved optional Starter Books. Explain Workspace JSON vs Portable/Package/Listening ZIP vs full database archive, preference opt-out, verified safety backup, restore/rollback, and errors. Keep documentation and in-app examples aligned with actual final behavior; revise for R1-B3 before Stable. Owner's personal backup collection and original checkpoints remain private and separate from distributable examples; do not commit personal archives or private screenshots. R1-B2 does not rewrite existing storage or import engines.

**R1-B2 Owner UAT PASS 5/5.** Mixed import yielded 5 Workspaces, 15 Cards, 35 Units and 98 Sentences while preserving 187 recording bindings, all 8 presets and the existing audio bytes. The Owner accepted Table CSV import, copying AI prompts, template downloads, narrow-width access and the user guides. [R1-B2 acceptance](../milestones/book/R1/PROLINGO_V6_R1_B2_DATA_GUIDES.md)

### 3.3 R1-D — Project & Repository Consolidation

Use the original `prolingo-app` folder on `v6-beta` for development. The `prolingo-p12-integration-qa` checkout remains isolated on `test/text-v2-uat`. The Owner-approved cleanup removed the two obsolete worktrees and archived seven historical branches under annotated tags. The four active branches are `main`, `v6-beta`, `feature/ai-voice` and `test/text-v2-uat`. Keep the verified recovery archives and any remaining Temp evidence. Further cleanup requires separate Owner approval. [R1-D report and cleanup inventory](../milestones/book/R1/PROLINGO_V6_R1_D_REPOSITORY_CONSOLIDATION.md)

## 4. Neon — Application Shell Polish (before Stable)

This is outside frozen Book feature/UI scope. Neon owns the visual design, product information and application-shell polish; Codex owns core integration/data integrity and verifies cross-environment risks.

- **Landing Page:** refine the public welcome page for a clear, responsive, professional introduction to ProLingo and currently available learning environments. Preserve established product identity and theme behaviour. Explore and review design with Owner first. Accurate Table and Book information; Legacy marked as coming soon.
- **Startup Settings:** allow users to choose Landing Page or direct entry to Table. Also consider Book and Last Environment as agreed design options, with sensible first-use and invalid-destination fallback. Persist the preference through the existing appropriate settings mechanism. Landing Page is the proposed first-use default; do not strand users in Legacy or prevent returning Home. Verify desktop/mobile and refresh/reopen behaviour.
- **AI Voice branding:** replace Gemini-specific promotional wording on the landing page with accurate, provider-neutral AI Voice wording. Do not change API/provider behaviour, enable disabled engines, or advertise unavailable capabilities.
- **Table scrollbar:** move the content scroll ownership to the right edge of the main content area, consistent with the accepted Book behaviour. Preserve current centered compact content width, cards, typography, sidebar, controls and layout. Avoid nested/duplicate scrolling and verify desktop/mobile; do not redesign Table.
- **Documentation:** update root README and relevant current project docs/release notes before Stable, reflecting actual final environments, supported audio systems, startup options, canonical storage, limitations and the deferred Legacy roadmap. Do not describe QA-only controls, obsolete Classic/v1 paths or disabled capabilities as production features. Align public metadata and basic SEO with the actual released product; no unsupported marketing claims.


**Optional Starter Books:** During pre-Stable polish, consider a separate, opt-in selection of validated QA demo learning content with Owner approval for distribution, including approval for bundled audio. Validate the content and any companion audio through existing Book transfer paths in disposable data. Exclude private Owner data and technical QA fixtures. Starter Books remain outside R1-B.

### 4.1 Environment information and AI-assisted data creation

- **Discoverable ENV guides:** provide a clearly accessible Information / Data Format guide for each environment from its relevant settings or data-management surface, with a consistent entry point on desktop and mobile. Neon proposes the placement and presentation for Owner review; avoid adding clutter to the frozen Book Reader.
- **Table:** explain supported CSV formats, exact headers, required/optional fields, identifiers (including `VOCAB_ID` where applicable), source-layer relationships, encoding/escaping, and import workflow. Include copyable and downloadable valid samples and an AI-ready prompt/template for creating new vocabulary datasets.
- **Book:** explain the actual production v2 content import/export contract (not raw IndexedDB internals), supported Paragraph, Conversation and Mixed structures, bilingual text, hierarchy, speaker identities and required/optional fields. Include copyable and downloadable valid samples for each supported workspace type and AI-ready prompts/templates for generating compatible learning materials.
- **Legacy:** provide only accurate purpose/status information and a coming-soon notice; data format examples and creation prompts are deferred until Legacy implementation defines its supported import contract.
- **Accuracy and acceptance:** derive all schemas, constraints, templates and examples from the final integrated implementation and authoritative validators, not assumptions or obsolete v1 formats. Distinguish content imports from audio/preset transfer formats. Explain how to save and import AI-generated output and interpret validation errors; do not require new AI integrations or redesign import engines. Verify every published example and representative generated output through the actual Table/Book import paths in disposable data, confirming expected content and no unintended overwrites. Neon owns guide UI, wording and examples; Codex reviews technical accuracy and import compatibility as part of R2. Keep the README and any public format references consistent with the in-app guides.


#### R1-B2 presentation backlog

- Give the Book Data modal header a theme-aware, opaque surface while it remains visible during scrolling.
- Use theme-consistent scrollbar colors in Table and Book data surfaces.
- Improve the database statistics hierarchy and use human-readable storage units. Keep exact byte values accessible and preserve the distinction between Book bytes and browser-wide estimates.
- Align the template preview, Copy and Download controls in Table and Book across themes and widths.

### 4.2 Scoped Book Audio Download visual polish (Owner feedback, 2026-12-11)

Owner screenshots of A Journey to London / Aku Laa show three remaining presentation issues in Book Audio Control Center → Audio Download → Configure Download / Ready to Download:

- The Ready to Download summary displays literal question marks between language, voice, action and count (e.g. `EN ? Maisie (UK - Child) ? generate ? 5`). Trace the actual rendering cause and use correct, readable separators; do not alter voice names, counts, job grouping or download behavior.
- Language selectors, All Missing / Selected controls, format checkboxes and adjacent buttons feel crowded. Polish gaps, grouping, alignment and responsive wrapping consistently with accepted Book controls.
- Bright white button outlines / borders and separator treatments are inconsistent with the existing dark theme. Use the established theme-aware border and interaction tokens, retaining clear focus, selection, hover and accessible contrast in supported themes.

Neon owns this explicitly authorized, presentation-only follow-up during Pre-Stable Application Shell Polish. Preserve the frozen Reader and accepted Download workflow, selection, preset composition/coverage, review/confirmation, draft lifecycle and audio generation semantics. Verify only the affected visual states on desktop/mobile and supported themes, then obtain Owner acceptance. No R0/R1 runtime changes for these cosmetic observations.


### 4.3 Scoped Book header responsive polish (Owner feedback, 2026-12-11)

Owner screenshot of A Journey to London in Shared Reader / Full Structured at a narrow desktop content width (DevTools docked, sidebar still visible) shows the main Book title squeezed into a very narrow column by the card/unit/segment statistics and Card Audio Settings button. Words break mid-word (e.g. "Journ / ey to / Londo / n"), and the Indonesian subtitle is also cramped.

- Prioritize readable title and subtitle; allow secondary statistics and settings controls to wrap or move to a separate row when available content width is insufficient.
- Prevent awkward mid-word breaks for ordinary title words; accommodate genuinely long titles without clipping or horizontal overflow. Preserve the existing wide-screen layout, visual hierarchy, typography, and Card Audio Settings functionality.
- Verify the reported intermediate/narrow desktop width with sidebar open, as well as ordinary wide desktop and mobile layouts. Check representative long titles and bilingual subtitles.
- Neon owns this explicitly scoped visual-only correction before Stable. Preserve the accepted FULL VIEW toolbar, Full Structured/Full Clear reader content layouts, audio/player behavior, and all storage/integration logic. Do not reopen general Book design or change R0/R1 scope.

### 4.4 Scoped R1-B polish observations (Owner feedback, 2026-12-11)

- N-B01: Playback Speed sliders in the Sidebar and Audio Control Center visibly blink when changed. Inspect actual cause; keep slider/value/panel stable and preserve preference persistence/audio behavior. Escalate a nonvisual runtime defect to Codex rather than conceal it.
- N-B02: Restore confirmation popup appears at top rather than centered in viewport. Center consistently with accepted modal behavior; preserve focus, accessibility and explicit confirmation.
- N-B03: successful `Book backup restored` notice requires manual Dismiss. Prefer auto-dismiss after approximately 4–5 seconds, retaining manual close; errors and consequential warnings remain persistent until acknowledged. Preserve operation outcome and accessibility.
- N-B04: Refine Contextual paragraph indentation and the remaining R1-B3 presentation details using existing Reader styles. Full Owner UAT, particularly Focus and Segment, is scheduled for R2 after Neon. [R1-B3 behavior contract](./PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md)

### 4.5 Global Player sizing across Book and Table

- Align the shared compact player's geometry and spacing across Book and Table. Preserve the Book context line through Ready, Waiting and playback, and keep source information readable. Compare both environments in Ready, Waiting, Playing and Paused, plus expanded details, at desktop, intermediate width and 360 px. Use the measured baseline in the [R1-C closure](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#consolidated-owner-and-neon-queue).

## 5. Workflow and protections

- Keep R0–R3 separately gated. Commit completed scoped milestones locally and report exact SHAs; push, canonical activation, production promotion and release require explicit owner authorization.
- Preserve accepted Book UI and functional behaviour; no broad speculative redesign or repeated comprehensive audit. Report confirmed blockers, evidence and limitations.
- Legacy ENV development begins only after R3 Stable Release. New AI Voice engines, offline voice R&D and other future features remain outside this contract unless separately authorized.
