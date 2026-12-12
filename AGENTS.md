# ProLingo workspace instructions

- Use the original `prolingo-app` folder on `v6-beta` for active development. Confirm the worktree path, branch and clean state with Git before editing.
- Keep `prolingo-p12-integration-qa` on `test/text-v2-uat` for isolated UAT. Keep its `build:uat` and `dist-uat` configuration there. Normal Beta uses `npm run build` and `dist`. Open this repository folder directly in Antigravity or your editor.
- Follow the [Pre-Stable Release Contract](docs/current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md), [Master Roadmap](docs/current/PROLINGO_V6_MASTER_ROADMAP.md), and [Master Handoff](docs/current/PROLINGO_V6_MASTER_HANDOFF.md). Read the current scope before relying on historical milestone instructions.
- Preserve the frozen Book Reader, Table storage, Legacy archives and exact playback and recovery contracts. Use disposable origins and profiles for tests or recovery rehearsals. Keep Owner archives and recovery evidence in the verified external recovery folder.
- Use focused verification and local commits. Worktree or branch cleanup, push, deployment, production activation and release require separate Owner approval.
