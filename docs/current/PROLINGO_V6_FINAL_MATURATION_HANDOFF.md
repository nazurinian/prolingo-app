# ProLingo V6 — Final System Maturation Handoff

**Updated:** 2026-12-14 (Asia/Jakarta)
**Repo:** `nazurinian/prolingo-app` · **Official checkout:** `prolingo-app` · **Branch:** `v6-beta`  
**Runtime reviewed:** `ea31ffd536dc32948a166882147c9918c2f5844d` (N6)  
**Remote audit HEAD verified before addendum:** `e62f1bbc13cf112b7497830952b6cbbf6d50bb3f` (Neon independent review, docs-only)  
**Current local implementation** `29f59be` on `v6-beta`. CP-01 through CP-06 are implemented with targeted engineering checks. Read the [Final Correction Contract and ledger](PROLINGO_V6_FINAL_CORRECTION_CONTRACT.md) for commit identifiers, navigation ownership, evidence and limits.

**Current gate · 14 December 2026.** [EC-A research and EC-B architecture recommendation](engineering-closure/README.md) reviewed the CP candidate at `598102e`. **HOLD** engineering acceptance, EC-C implementation, Neon CP-07 through CP-09, combined Owner UAT and Stable. Await explicit Owner approval of the proposed architecture and Navigation Contract V2 before EC-C. See the [decision register and resumable handoff](engineering-closure/handoff.md). This supersedes earlier instructions to start Neon. P02 and P04 remain open. The N6 references below describe the audit baseline.

## 1. Read first / authority

1. [Final Maturation Roadmap & Owner Addendum](PROLINGO_V6_FINAL_MATURATION_ROADMAP.md) — latest sequencing and new product requirements; IDs P01–P08 are separate from audit findings.
2. [Pre-Stable Release Contract](PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) and [R1-B3 Contract](PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md) — accepted invariants and release gates.
3. [Master Handoff](PROLINGO_V6_MASTER_HANDOFF.md), [Master Roadmap](PROLINGO_V6_MASTER_ROADMAP.md), [AGENTS.md](../../AGENTS.md) — historical architecture and agent workflow; older stage sequencing is superseded by the new addendum.
4. [Stage 1 engineering report](../milestones/book/Neon/PROLINGO_V6_NEON_R2_ENGINEERING_VERIFICATION.md) (`d7edfbfc02a29b352aa25899272ecffe959f9a4a`); [Stage 2 health review](../milestones/book/Neon/PROLINGO_V6_STAGE_2_APPLICATION_HEALTH_REVIEW.md) (`2ce0c0961e6f1b09cf7b97c892e64c30945c677a`); Neon R1-B3 independent review supplied by Owner (F1–F5, U1–U5; report was provided in chat, no separate repository commit verified).

The addendum updates the product/sequence decisions, not the underlying accepted data and playback contracts. Re-check actual HEAD and working-tree status on resume; do not assume the runtime advanced because a docs commit exists. No implementation authorized by this handoff alone.

## 2. Project position and blockers

- N1–N6 implemented; N6 normal official logo (including MediaSession), landing, startup, navigation Home and theme, SEO and docs. Owner now requests a simpler Landing design and fresh Book fix. N6 was not final Owner acceptance.
- Stage 1 cross-verification: Codex HOLD due to rapid Speed write loss and failed audio recheck resurrecting old Ready; additional performance, state sync and startup findings. Neon conditional GO with R1-B3 functional/UX gaps, notably Focus/Segment. Core five playback combinations tested on deterministic fixtures. Do not equate fixture PASS with physical device/live provider qualification.
- Stage 2: Table multi-tab CSV import can erase unrelated deck; study event overwrite; immediate Home drops recently edited row; quota-failed import presents volatile rows as loaded. Book rejects stale writes but allows stale export/recorded reads. These are release blockers. Further work includes heap growth, unnecessary parsing/coverage, unbounded ordinary recording URL residency, expensive Book draft/transfer/audio reads, storage generation retention and startup/network overhead. Read exact report for evidence/limits; do not blindly implement speculative solutions.
- Stage 3 completed, docs-only commit `bb8d93ee8e93ca2fcd76308e09bbcd4d13345625`. [Stage 3 Vertical Subsystem Audit](../milestones/book/Neon/PROLINGO_V6_STAGE_3_VERTICAL_SUBSYSTEM_AUDIT.md). Stage 3 confirmed that clean current-build direct Book and Table-first launches provision correctly; an older `d0e5f01` Table-only visit creates canonical Text V1 and reproduces the migration gate. Blank identity/schema-only markers also block; the Owner's exact origin is unverified. It also reproduced silent loss of Audio Download draft/active request on Book → Table, import preview loss on Book Data tab switch, Quick Audio → ACC return focus loss, and inconsistent Table Study Queue badge/Clear scope. Sidebar stall attribution, notice recurrence and per-Workspace download retention remain open risks, not proven general defects. Serif resets on Home; durability is a product decision.
- Full Owner UAT on Focus and Segment after R1-B3/HF2 still pending. Physical Android, background/lockscreen MediaSession, live providers, standalone/PWA, realistic storage pressure, and release proof still open. Earlier accepted R0/R1 evidence remains valid within its scope; avoid broad repetition.

## 3. Owner additions that must not be lost

| ID | Requirement | Timing |
|---|---|---|
| P01 | Simplify Landing as Application Home, compact app info and auto/manual horizontal ENV information carousel; move detailed feature cards into relevant empty ENV. | Consolidated HF before UAT |
| P02 | Startup Preference only in Table/Book System Settings, one shared setting; retain five modes and 7-day Smart Resume; reconcile refresh precedence. | Before UAT |
| P03 | Fix fresh Book initialization and distinguish empty vs migration vs error; sidebar + centered body with Create/Import/Book Data and optional starter selection. Preserve safety guards. | Before UAT; high priority |
| P04 | Decide Table demo/empty/opt-in Starter Pack policy with Owner; no auto-seed or unapproved data distribution change. | Decision before associated implementation |
| P05 | Table UI Theme Harmonisation with Book while retaining compact Table, virtualization and accepted behavior. | Before UAT |
| P06 | Reader Ready to play / status surface polish; preserve truthful status and two-row Global Player. | Before UAT |
| P07 | Combine Representation + Playback Level in one sidebar box; keep 288 px width and existing semantics. | Before UAT |
| P08 | State-preserving shared navigation, Back = Close/Return, no Undo, nested overlay stack and guards; Landing outside internal stack. | With Astra core corrections before main UAT |

Legacy Coming Soon accepted; no Legacy feature work. Do not reopen accepted FULL VIEW or unrelated presentation. Preserve official branding, provider-neutral wording without enabling engines, guide accuracy, accessibility, audio/data identity, transfer formats and recovery boundaries. See addendum for detailed acceptance and open decisions.

## 4. Original post-audit sequence (see current checkpoint above)

1. Read Stage 1–3 and [Neon Gap & Blind Spot Review](../milestones/book/Neon/PROLINGO_V6_GAP_AND_BLIND_SPOT_REVIEW.md), the maturation roadmap, AGENTS.md, and protected contracts. Runtime remains N6 until implementation. No automatic Stage 4/5.
2. Astra: reconcile evidence and Owner P01–P08 into a Final Correction Contract, deduplicate findings, classify defects vs risks, choose root-cause solutions and dependency order. Investigate additional material defects when warranted, not another comprehensive audit.
3. Astra: implement complex engineering scope continuously in atomic local checkpoints (CP-01–06), including shared P08 navigation before main UAT. Fix Table durability/selection, Book freshness and safe startup, preference persistence, playback/notice, download/import draft lifetimes, resource management and functional R1-B3 defects. Preserve accepted data, recovery, playback and design contracts. Resolve navigation using one authority and existing close/guard semantics; do not trap browser history or replay side effects.
4. Neon: follow with CP-07–09 visual/product maturation, Landing, Startup placement, Empty States, Table theme, Focus/Segment, Reader status, sidebar grouping, accessible dialog design. No concurrent overlapping edits. P02 refresh precedence and P04 demo/starter policy remain explicit Owner decisions; proceed on nonblocked items. Do not distribute unapproved content.
5. Verification during implementation: minimum sufficient targeted checks for changed behaviour and critical integrity/safety, build, honest untested list. Avoid benchmarking models, repeated full regression, or redundant audit loops. Atomic local commit each coherent batch; concise checkpoint to resume after quota interruption.
6. After all planned work, independent integrated verification (Sol as needed), then combined Main Owner UAT (application UI/UX, adaptive Reader, runtime/playback, including P08 navigation and real Android). Targeted residual fixes only. Complete all R2 gates and fresh matched source proof before R3. Stable remains separately authorized.

## 5. Workspace, recovery and delivery discipline

- Official `prolingo-app` / `v6-beta` for Track A. Isolated `prolingo-p12-integration-qa` / `test/text-v2-uat` retained. `prolingo-ai` / `feature/ai-voice` is Track B research, not a Stable dependency. No new AI engine, Conversation or Legacy feature scope in this closure.
- Astra 6.3 Medium / Standard is the trial lead for architecture, integrity, correctness and complex implementation; Sol supports independent verification if needed; Neon leads UI/UX and visual harmonisation. Use senior judgment, root-cause fixes and concise agent instructions. Do not impose speculative mechanism choices before investigation.
- Normal production-shaped build: `npm run build` → `dist`; isolated UAT build retains separate identity/guard. Preserve writer leases, protected preference envelopes, exact recording proof, sealed Table Staging, Legacy archives and authoritative recovery checkpoints. Any necessary storage contract change requires explicit design/safety review; no destructive cleanup or migration bypass.
- Retained recovery references: `Documents/ProLingo Recovery/R1-D-2026-12-12/` (authoritative Book backup, git bundle and temp retention); `Documents/ProLingo Recovery/Neon-R2-Engineering-2026-12-13/` (compatible `prolingo-recovery-8cd3698.zip`); `Documents/ProLingo Recovery/Stage-2-Application-Health-2026-12-13/README.md` (evidence index). These paths are Owner-local, not accessible or reverified here; keep private and do not clear them or commit private data.
- Local atomic commits after scoped checks, provide SHA, changed-file manifest and outcome. No push/deploy, release tag/version, production activation, archive deletion or data reset unless explicitly authorized. Owner may push manually. Confirm GitHub HEAD when reviewing a reported commit. No claim of local runtime execution unless evidence actually available.

## 6. Open decisions and immediate next action

- Table first-use starter/demo policy and distributable content/audio approval.
- Landing carousel final layout/timing by Neon, subject to Owner review; no Startup Preference control on Landing.
- Startup mode vs same-tab refresh/long inactivity and unavailable environment fallback semantics.
- Fresh Book cross-build causality reproduced; classify the Owner's exact origin read-only if needed and agree on a recovery-safe solution. Never bypass migration gates or delete uncertain sources.
- Old Book database retention/diagnostics policy and safe cleanup authorization (no automatic deletion).
- Detailed Navigation Contract belongs to Astra's consolidated correction phase before main UAT; no broad unrelated routing refactor.

**Original implementation brief:** Astra reconciles and implements the approved engineering scope in one consolidated patch, with atomic checkpoints and minimum risk-appropriate verification. [Neon Gap & Blind Spot Review](../milestones/book/Neon/PROLINGO_V6_GAP_AND_BLIND_SPOT_REVIEW.md) supplies confirmed C1–C3, expanded C4, G1–G5 and visual harmonisation evidence. No Stage 4/5 audit. Neon visual work follows. Formal combined Owner UAT is deferred until the planned patch including P08 is complete.

Stage 3 evidence is retained in the Owner-local `Documents/ProLingo Recovery/Stage-3-Subsystem-Audit-2026-12-13/`; raw probes and checksums were reported, not independently executed or reverified here. Keep this folder private.


> **Current execution decision — 13 December 2026 (latest Owner direction):** Stage 1–3 and [Neon Gap & Blind Spot Review](../milestones/book/Neon/PROLINGO_V6_GAP_AND_BLIND_SPOT_REVIEW.md) are complete; no separate Stage 4/5 audit. Use one Consolidated Maturation Patch with atomic checkpoints. Astra 6.3 Medium / Standard is the lead for reconciliation, Final Correction Contract, complex engineering corrections, and P08 shared navigation **before main Owner UAT**; Neon follows with product UI/UX harmonisation. Reuse evidence, investigate only material gaps and perform minimum risk-appropriate engineering verification. No comparative benchmarking or redundant full audits. Full qualification and Owner UAT follow the completed patch. Preserve all accepted safety contracts. P04 demo/starter policy and P02 reload precedence remain Owner decisions; do not make irreversible policy changes without agreement. No push/deploy or Stable release authorization for implementation agents.
