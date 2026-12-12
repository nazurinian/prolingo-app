# ProLingo V6 R1-D — Repository & Worktree Consolidation

**12 December 2026 (Jakarta) · Ready for Owner-reviewed Neon.** The original `prolingo-app` folder is the active `v6-beta` checkout. R1-D began at accepted R1-C `052d7d59d4f236dbc1f81858978e78f968755202`, which includes R1-B3-HF2 `6c14463c1facea98017751357819762d954a9ee3`. The application source and release configuration are identical to that baseline. [R1-C closure](PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md) · [Current release contract](../../../current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md)

## Git and worktree inventory

All five worktrees had clean tracked and untracked Git status before the switch. Git detached the temporary candidate at the exact accepted commit and then switched the original folder from `feature/p12-shared-card-ui` to `v6-beta`. Both switches protected ignored files from overwrite. Git retains the original feature branch and every recorded history. No folders moved. No stash entries were present.

| Worktree | Retained checkout and role |
| --- | --- |
| Original `prolingo-app` | Active development on `v6-beta`. Its local environment file, ignored backups, historical notes and generated files remain in place. |
| Temporary `ProLingo-R1A-Beta-20261211/candidate` | Detached at `052d7d59d4f236dbc1f81858978e78f968755202`. Retains the accepted code, dependencies and generated artifacts. |
| `prolingo-p12-integration-qa` | `test/text-v2-uat` at `e47cd2547150da808e8ed1ac673bc5c386f4e0ff`. Preserves its `npm run build:uat` and `dist-uat` configuration. |
| `prolingo-ai` | `feature/ai-voice` at `fc8e0350c2d911381b47d14e973132e2b42d7f93`. Independent history and worktree. |
| Temporary `ProLingo-R0-V1-20261211/historical-v1` | Detached at `7a56884a913fa659faf76833542403bacabb4110`. Historical V1 export environment. Its surrounding profiles and files remain present. |

The pre-switch branch comparison used the local tracking refs. `feature/ai-voice` has 25 commits outside `v6-beta`, all present in its local tracking ref. Each other local branch tip is reachable from the accepted Beta baseline. The 11 local branches were:

| Branch | Tip before consolidation | Commits outside the Beta baseline |
| --- | --- | ---: |
| `v6-beta` | `052d7d5` | 0 |
| `main` | `2f6dc65` | 0 |
| `test/text-v2-uat` | `e47cd25` | 0 |
| `feature/ai-voice` | `fc8e035` | 25 |
| `feature/p12-a6-main-text-dual-view` | `7f3769f` | 0 |
| `feature/p12-conversation-only` | `4a7ecff` | 0 |
| `feature/p12-shared-card-ui` | `dc3722c` | 0 |
| `feature/p13-mixed-workspace` | `6d481cd` | 0 |
| `feature/p15-structured-data-management` | `8166ac6` | 0 |
| `fix/text-data-system-boundaries` | `c29d9c7` | 0 |
| `backup/p12-conversation-before-shared-a5` | `a85bb63` | 0 |

Local `main` remains one commit behind the local `origin/main` ref, `d0e5f01`. Neither ref changed. The verified, self-contained pre-switch bundle preserves all 27 concrete refs (11 branches, 6 tags and 10 remote-tracking refs), plus the original checkout's `HEAD`. Its companion inventory records complete commit IDs, worktree paths and the symbolic default tracking ref.

## Durable recovery evidence

The private recovery destination is `Documents/ProLingo Recovery/R1-D-2026-12-12`, outside the repository and Temp. The original files remain in place.

| Item | Verification |
| --- | --- |
| `Book-V2-authoritative-R0-R1B.zip` | **39,531,167 bytes**, SHA-256 `14cdae47e55ce9414dd4f42bad3eea5253260b5b35241a526592e30c3d81b2cc`. Exact source/copy match. The production archive decoder and offline checkpoint verifier confirmed original Book QA identity, 4 Workspaces, 12 Cards, 92 Sentences, 187 recording bindings, 8 presets, 16 committed receipts, one protected preference record, and Aku Laa at revision 3. |
| `R0-Owner-Exports/` and `Evidence/` | All 10 approved recovery exports, four distinct synthetic R0 safety archives and six focused disposable probe sources were copied and verified. Together with the authoritative Book ZIP, `recovery-file-manifest.json` records 21 files and their byte sizes and SHA-256 values. |
| R1-A source archives | The existing Beta and Production files under `Documents/ProLingo Recovery/R1-A-2026-12-11` again matched the published SHA-256 values. [R1-A source proofs](PROLINGO_V6_R1_A_BETA_CANDIDATE.md#retained-checkpoints) |
| `prolingo-pre-consolidation.bundle` | **37,960,162 bytes**, SHA-256 `32cd87b798ef01d46f739a325f4ab636821f09ca59758837f94d23c9a4161b52`. `git bundle verify` reports complete history. `git-reference-inventory.json` and `git-bundle.sha256` accompany it. |

The verification read archive files and used in-memory validation. No application database or browser profile was opened for this recovery check.

## Official workspace verification

- The official checkout retained the accepted R1-C and HF2 ancestry. The 29 tracked user-guide files and 143 tracked QA fixture files matched the accepted baseline. The UAT checkout and configuration remained unchanged.
- The existing dependency tree lacked `swiper@14.4.0`. A lockfile-preserving offline install added it. All 20 direct dependencies matched the lockfile, and the official normal loopback Vite root, manifest, Book host and Focus module returned HTTP 200.
- The [Master Handoff](../../../current/PROLINGO_V6_MASTER_HANDOFF.md), [Master Roadmap](../../../current/PROLINGO_V6_MASTER_ROADMAP.md), and [workspace instructions](../../../../AGENTS.md) now route active work here. Open this existing folder directly in Antigravity or another editor. The [Neon queue](PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#consolidated-owner-and-neon-queue) and [R2 recovery-build requirements](PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#new-evidence-and-remaining-risks) carry forward. The full Owner UAT remains scheduled for R2 after Neon.

## Cleanup inventory for Owner approval

| Candidate | Proposed treatment after separate approval |
| --- | --- |
| Temporary R1-A candidate worktree and its 5195/5196 previews | Candidate for removal after confirming its previews are idle and the official worktree is the editor target. Accepted history and tracked artifacts are reachable from the official checkout and in the bundle. |
| Historical V1 checkout and disposable CSS/preflight profiles under `ProLingo-R0-V1-20261211` | Review the worktree, profiles and export folder as separate items. The original V1 checkpoint and approved exports have retained archives. Preserve any still-needed profile or local evidence until the Owner explicitly approves its removal. |
| Temporary authoritative checkpoint directory, R0 safety profiles and R1 owner-UAT/probe directories | The authoritative ZIP and selected evidence have verified durable copies. Confirm the exact paths and whether any disposable profile state is still useful before deleting originals. Retain the authoritative durable copy, both R1-A source archives and the verification manifests. |
| Original workspace ignored artifacts and historical feature/backup refs | Preserve local environment configuration, backups, historical notes and any private assets. Remove generated output or archive old refs only by a separately approved inventory. |
| `prolingo-p12-integration-qa`, `prolingo-ai`, `main`, `v6-beta` | Keep. The UAT configuration, unique AI Voice history and release branch roles still have explicit purposes. |

This consolidation changed project documentation and workspace ownership. Neon implementation, R2 qualification and R3 activation remain separate stages.
