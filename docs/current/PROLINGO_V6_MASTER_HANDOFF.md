# ProLingo V6 — Master Developer & Agent Handoff

> **Current sequencing — 2026-12-13:** See the [Final System Maturation Roadmap](./PROLINGO_V6_FINAL_MATURATION_ROADMAP.md) and [Final Maturation Handoff](./PROLINGO_V6_FINAL_MATURATION_HANDOFF.md). N1–N6 and Codex Stage 1–3 are implemented/reviewed within their recorded scopes; release blockers remain open. The addendum supersedes older scheduling and explicitly adds Owner P01–P08 (P08 navigation after main UAT). Accepted functional/data-safety contracts remain binding. No production activation or Stable authorization. Next recommended step: Neon independent gap review; no automatic Stage 4/5.

**Updated 2026-12-12 · Official workspace `prolingo-app` · Integration branch `v6-beta`**

The original `prolingo-app` checkout owns active development. R1-D preserved the R1-C baseline `052d7d59d4f236dbc1f81858978e78f968755202`, which contains R1-B3-HF2 `6c14463c1facea98017751357819762d954a9ee3`. Open the official repository folder directly in Antigravity or another editor. Keep `prolingo-p12-integration-qa` on `test/text-v2-uat` for isolated UAT. [Workspace instructions](../../AGENTS.md) · [R1-D consolidation](../milestones/book/R1/PROLINGO_V6_R1_D_REPOSITORY_CONSOLIDATION.md)

## Ready for Neon

The next stage is the Owner-reviewed Neon shell and presentation pass. Book feature/UI Freeze remains the baseline, with the scoped exceptions in the release contract. Use the consolidated queue for Global Player sizing, Book Download, Reader typography and title wrapping, data surfaces, controls, and shell work. The Landing Page direction needs Owner review before implementation. The Table content remains compact, and Legacy stays a placeholder. [Neon queue](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#consolidated-owner-and-neon-queue) · [Pre-Stable Release Contract](./PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md#4-neon--application-shell-polish-before-stable)

## Application and recovery boundaries

- The normal entry shares one application shell and Global Player across Table, Book and Legacy. Table retains its storage and compatibility bridge. Production Book uses the Shared Reader and an origin-scoped, generation-checked V2 route. Preserve actual playback precision and the captured playing Workspace through UI changes. [R1-C storage and writer boundaries](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#storage-and-writer-boundaries)
- Reuse the Book writer lease, receipt verification, protected preferences and verified candidate publication. Book full-library archives preserve identities, preset revisions and receipts. Workspace JSON and Portable, Package + Audio and Listening ZIP retain their separate transfer scopes. Exact audio render identity and ordered Full composition inputs remain authoritative. [Book Database Management](../milestones/book/R1/PROLINGO_V6_R1_B_DATABASE_MANAGEMENT.md) · [User guides](../user/README.md)
- Keep normal Beta on `npm run build` and `dist`. The isolated UAT worktree retains `npm run build:uat`, `dist-uat` and its deployment guard. Local verification uses a disposable browser profile and loopback origin. [Development workflow](./PROLINGO_DEVELOPMENT_WORKFLOW.md)

## R2 and Stable gates

- Qualify a recovery build that can read R1-B3 protected preferences and use the post-fence Table Staging bridge. In a disposable origin, write a B3 envelope, exercise deploy/reopen and recovery with the compatible build, and prove exact preference and recording recovery. Older R1-A/R1-B builds refuse the newer preference envelope while preserving its bytes. A pre-fence binary cannot undo storage fences. [R1-C compatibility findings](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#new-evidence-and-remaining-risks)
- After Neon, run the combined Owner UAT, including Focus and Segment, and complete physical Android playback, background and lock-screen MediaSession, live provider smoke checks, realistic storage pressure, and responsive startup/PWA verification. Reuse accepted R0/R1 evidence. [Master Roadmap](./PROLINGO_V6_MASTER_ROADMAP.md)
- The Owner-approved R1-D cleanup removed the two temporary worktrees and archived the seven historical branches. Keep the three active worktrees, four active branches, verified recovery archives and remaining Temp evidence. Production source proof, deployment, canonical activation and Stable release remain separately gated. [R1-D cleanup inventory](../milestones/book/R1/PROLINGO_V6_R1_D_REPOSITORY_CONSOLIDATION.md#temporary-storage-after-cleanup)

## Historical references

The earlier F-track handoff and acceptance remain in Git and in the milestone records. [Owner findings ledger](../milestones/book/PROLINGO_V6_OWNER_RF01_RF18_LEDGER.md) · [Book closing corrections](../milestones/book/F6/PROLINGO_V6_BOOK_ENV_CLOSING_CORRECTIONS_HANDOFF.md) · [R1-C acceptance and evidence](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#accepted-evidence-reconciled)
