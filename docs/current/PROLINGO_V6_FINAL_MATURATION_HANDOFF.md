# ProLingo V6 — Final System Maturation Handoff

**Updated:** 2026-12-13 (Asia/Jakarta)  
**Repo:** `nazurinian/prolingo-app` · **Official checkout:** `prolingo-app` · **Branch:** `v6-beta`  
**Runtime reviewed:** `ea31ffd536dc32948a166882147c9918c2f5844d` (N6)  
**Remote audit HEAD verified before addendum:** `bb8d93ee8e93ca2fcd76308e09bbcd4d13345625` (Stage 3 docs-only)  
**Next recommended task:** Neon independent Gap & Blind Spot Review; Codex Stage 1–3 complete with open findings.  
**Decision:** HOLD formal combined Owner UAT and Stable. Investigation only at present.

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
| P08 | State-preserving shared navigation, Back = Close/Return, no Undo, nested overlay stack and guards; Landing outside internal stack. | Separate after main UAT; final regression/UAT before Stable |

Legacy Coming Soon accepted; no Legacy feature work. Do not reopen accepted FULL VIEW or unrelated presentation. Preserve official branding, provider-neutral wording without enabling engines, guide accuracy, accessibility, audio/data identity, transfer formats and recovery boundaries. See addendum for detailed acceptance and open decisions.

## 4. How to continue after Stage 3

1. Verify actual remote commit and report contents (do not rely on summary alone); distinguish report-only vs runtime changes. Ask for missing evidence only if necessary.
2. Reconcile Stage 1–3 coverage. Codex is lead investigator; Stage 4/5 is optional and justified by remaining root-cause/coverage gaps, not fixed milestones. Focus on meaningful risk, not test volume.
3. Once Codex coverage is sufficient, Neon performs independent Gap & Blind Spot Review: challenge conclusions, check missed surfaces and realistic workflows, visual/interaction consistency and Table/Book harmonisation opportunities. Neon quota is tighter; no duplicate comprehensive audit. Targeted reproduction when valuable.
4. Create one Final Consolidated Correction Contract with IDs, evidence, confirmed vs suspected, severity, root cause, recommended approach, dependencies, affected data, rollback, protected behavior, owner decisions and focused acceptance. Merge duplicates across reports and P01–P07; keep P08 scheduled later. Owner approves before edits.
5. Implement in scoped atomic batches: data durability/freshness and safety first; then measured core/cache/lifecycle improvements; functional corrections; then visual product polish. Codex leads engineering; Neon leads design polish and complements verification. Do not have both edit overlapping files concurrently without coordination.
6. Engineering qualification: exact regression cases plus representative before/after performance, cache invalidation, recovery and release safety. Use real user workflows and disposable fixtures; reuse accepted proof. Both agents report readiness. Do not disguise failure with cosmetic placeholders or indiscriminate cache reuse.
7. Main Owner UAT in three groups: (a) Application UI/UX across environments including fresh launch, (b) Adaptive Reader five combinations / all supported views and branches, especially Focus and Segment, (c) Runtime & Playback including desktop/mobile/Android, data integrity and recovery gates. Owner prefers one case at a time: previous problem, change, test steps, expected result, PASS/FAIL. Consolidate only remaining findings; fix/retest targeted areas.
8. After main UAT, design/implement P08 with separate authorization. Establish accepted baseline before integration; verify Back/Forward, nested surfaces, draft and playback guards, Android and other affected flows. Final R2 acceptance only after all applicable gates pass. R3 Stable requires explicit Owner approval, no automatic production promotion.

## 5. Workspace, recovery and delivery discipline

- Official `prolingo-app` / `v6-beta` for Track A. Isolated `prolingo-p12-integration-qa` / `test/text-v2-uat` retained. `prolingo-ai` / `feature/ai-voice` is Track B research, not a Stable dependency. No new AI engine, Conversation or Legacy feature scope in this closure.
- Codex (Owner uses Extra High for final audits) is lead for architecture, integrity, correctness and performance; Neon for independent perspective, UI/UX, critique and gap finding. Use senior judgment, root-cause fixes and concise agent instructions. Do not impose speculative mechanism choices before investigation.
- Normal production-shaped build: `npm run build` → `dist`; isolated UAT build retains separate identity/guard. Preserve writer leases, protected preference envelopes, exact recording proof, sealed Table Staging, Legacy archives and authoritative recovery checkpoints. Any necessary storage contract change requires explicit design/safety review; no destructive cleanup or migration bypass.
- Retained recovery references: `Documents/ProLingo Recovery/R1-D-2026-12-12/` (authoritative Book backup, git bundle and temp retention); `Documents/ProLingo Recovery/Neon-R2-Engineering-2026-12-13/` (compatible `prolingo-recovery-8cd3698.zip`); `Documents/ProLingo Recovery/Stage-2-Application-Health-2026-12-13/README.md` (evidence index). These paths are Owner-local, not accessible or reverified here; keep private and do not clear them or commit private data.
- Local atomic commits after scoped checks, provide SHA, changed-file manifest and outcome. No push/deploy, release tag/version, production activation, archive deletion or data reset unless explicitly authorized. Owner may push manually. Confirm GitHub HEAD when reviewing a reported commit. No claim of local runtime execution unless evidence actually available.

## 6. Open decisions and immediate next action

- Table first-use starter/demo policy and distributable content/audio approval.
- Landing carousel final layout/timing by Neon, subject to Owner review; no Startup Preference control on Landing.
- Startup mode vs same-tab refresh/long inactivity and unavailable environment fallback semantics.
- Fresh Book cross-build causality reproduced; classify the Owner's exact origin read-only if needed and agree on a recovery-safe solution. Never bypass migration gates or delete uncertain sources.
- Old Book database retention/diagnostics policy and safe cleanup authorization (no automatic deletion).
- Detailed Navigation Contract and engineering approach deferred until after main UAT; no routing refactor now.

**Immediate next action:** Stage 1–3 complete with open blockers. Recommended next: Neon independent Gap & Blind Spot Review using all three reports, plus targeted checks where warranted. No automatic Stage 4/5; Codex follow-up only for a material new gap or unresolved root cause. Formal UAT and Stable remain HOLD until correction and qualification. Implementation remains separately gated. Do not start correction or navigation integration on the current HOLD baseline.

Stage 3 evidence is retained in the Owner-local `Documents/ProLingo Recovery/Stage-3-Subsystem-Audit-2026-12-13/`; raw probes and checksums were reported, not independently executed or reverified here. Keep this folder private.
