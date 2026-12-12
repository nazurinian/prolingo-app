# ProLingo V6 R1-D — Repository & Worktree Consolidation

**12 December 2026 (Jakarta) · Ready for Owner-reviewed Neon.** The original `prolingo-app` folder is the active `v6-beta` checkout. R1-D began at accepted R1-C `052d7d59d4f236dbc1f81858978e78f968755202`, which includes R1-B3-HF2 `6c14463c1facea98017751357819762d954a9ee3`. The application source and release configuration are identical to that baseline. [R1-C closure](PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md) · [Current release contract](../../../current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md)

## Git and worktree inventory

All five worktrees had clean tracked and untracked Git status before the switch. Git detached the temporary candidate at the exact accepted commit and then switched the original folder from `feature/p12-shared-card-ui` to `v6-beta`. Both switches protected ignored files from overwrite. At consolidation, Git retained the original feature branch and every recorded history. No folders moved. No stash entries were present.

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

The private recovery destination is `Documents/ProLingo Recovery/R1-D-2026-12-12`, outside the repository and Temp. At consolidation, the original files remained in place. The [cleanup record](#post-consolidation-cleanup-and-branch-archival) records the later removals.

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

## Original cleanup inventory for Owner approval

| Candidate | Proposed treatment after separate approval |
| --- | --- |
| Temporary R1-A candidate worktree and its 5195/5196 previews | Candidate for removal after confirming its previews are idle and the official worktree is the editor target. Accepted history and tracked artifacts are reachable from the official checkout and in the bundle. |
| Historical V1 checkout and disposable CSS/preflight profiles under `ProLingo-R0-V1-20261211` | Review the worktree, profiles and export folder as separate items. The original V1 checkpoint and approved exports have retained archives. Preserve any still-needed profile or local evidence until the Owner explicitly approves its removal. |
| Temporary authoritative checkpoint directory, R0 safety profiles and R1 owner-UAT/probe directories | The authoritative ZIP and selected evidence have verified durable copies. Confirm the exact paths and whether any disposable profile state is still useful before deleting originals. Retain the authoritative durable copy, both R1-A source archives and the verification manifests. |
| Original workspace ignored artifacts and historical feature/backup refs | Preserve local environment configuration, backups, historical notes and any private assets. Remove generated output or archive old refs only by a separately approved inventory. |
| `prolingo-p12-integration-qa`, `prolingo-ai`, `main`, `v6-beta` | Keep. The UAT configuration, unique AI Voice history and release branch roles still have explicit purposes. |

This consolidation changed project documentation and workspace ownership. Neon implementation, R2 qualification and R3 activation remain separate stages.

## Post-consolidation cleanup and branch archival

**12 December 2026 (Jakarta).** The Owner approved removal of the two temporary worktrees, verified disposable assets and fully merged historical branches. The original `prolingo-app`, `prolingo-ai` and `prolingo-p12-integration-qa` worktrees remain. The only branch refs now present locally and on `origin` are `main`, `v6-beta`, `feature/ai-voice` and `test/text-v2-uat`. Their tips were unchanged by archival. The local documentation commit records this operation.

### Archived branch tips

Every archived tip matched its original ref in the verified R1-D bundle and was an ancestor of accepted `v6-beta` at `052d7d59d4f236dbc1f81858978e78f968755202`. The six existing remote historical refs matched their local tips. The backup branch existed locally only. Every annotation and peeled commit was verified on GitHub before deleting the matching remote refs under exact-tip leases. Local refs were removed using Git's merged-branch check. The GitHub deployment feed showed no archive-tag deployment.

| Historical branch | Exact commit | Annotated archive tag | Removed from |
| --- | --- | --- | --- |
| `backup/p12-conversation-before-shared-a5` | `a85bb63be2dcb2fad69f31e6ea7654ef9fcf35bd` | `archive/r1d/backup/p12-conversation-before-shared-a5` | Local |
| `feature/p12-a6-main-text-dual-view` | `7f3769f0d042bac93a9dd3ddd2f1630ac25b7c02` | `archive/r1d/feature/p12-a6-main-text-dual-view` | Local and origin |
| `feature/p12-conversation-only` | `4a7ecffacc54bc972129e5dcd54737f08e7ddd9a` | `archive/r1d/feature/p12-conversation-only` | Local and origin |
| `feature/p12-shared-card-ui` | `dc3722c173793aed124ae4bee98092377d62b795` | `archive/r1d/feature/p12-shared-card-ui` | Local and origin |
| `feature/p13-mixed-workspace` | `6d481cd3fcf8cad580661552a10c0203ffd30419` | `archive/r1d/feature/p13-mixed-workspace` | Local and origin |
| `feature/p15-structured-data-management` | `8166ac68daa2adea693a99fdf551cf8e1e64149f` | `archive/r1d/feature/p15-structured-data-management` | Local and origin |
| `fix/text-data-system-boundaries` | `c29d9c7b8510a186924ede7616c5080a98d45251` | `archive/r1d/fix/text-data-system-boundaries` | Local and origin |

### Restore a historical branch

Fetch the exact tag if your checkout does not have it. Compare the peeled commit with the table before creating the local branch. This example recreates the original shared-card branch name locally.

```powershell
git fetch origin refs/tags/archive/r1d/feature/p12-shared-card-ui:refs/tags/archive/r1d/feature/p12-shared-card-ui
git rev-parse 'refs/tags/archive/r1d/feature/p12-shared-card-ui^{commit}'
git branch feature/p12-shared-card-ui 'refs/tags/archive/r1d/feature/p12-shared-card-ui^{commit}'
```

If the tag is unavailable, use `git bundle verify` and `git bundle list-heads` with the private `prolingo-pre-consolidation.bundle`. Fetch the original full branch ref from the bundle into the same absent local branch name after confirming its commit. Publishing a restored branch requires separate approval.

### Temporary storage after cleanup

- Removed both detached worktrees through Git after verifying clean status, ancestry, generated-only ignored files, and absence of matching processes or preview sockets. Removed the duplicate authoritative ZIP, the ten copied exports, reviewed R0 safety and R1 probe profiles, V1 CSS/preflight profiles, and verified duplicate V1 preparation files. Rechecked the original 21-file manifest, both R1-A source archives and bundle. An additional 73 evidence files were copied and SHA-256 verified in `Documents/ProLingo Recovery/R1-D-2026-12-12/Post-Cleanup-Evidence`.
- Retained `%TEMP%\ProLingo-R0-V1-20261211\owner-edge` and `%TEMP%\prolingo-r1b-owner-uat-b927eb367b8e48f79054788f735476a5` for the original Owner browser state. Earlier closing/final audit materials, 114 A4.1 profiles and seven HF3 build/lint paths remain outside the verified cleanup set. The durable `Post-Cleanup-Evidence/retained-temp-paths.json` lists the exact paths, including four older audit image/lint files.
- **General Temp cleanup is unsafe for ProLingo.** The two retained Owner profiles and earlier audit evidence still live under Temp. Durable recovery archives remain outside Temp and Git.
