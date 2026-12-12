# ProLingo workspace instructions

- Use the original `prolingo-app` folder on `v6-beta` for active development. Confirm the worktree path, branch and clean state with Git before editing.
- Keep `prolingo-p12-integration-qa` on `test/text-v2-uat` for isolated UAT. Keep its `build:uat` and `dist-uat` configuration there. Normal Beta uses `npm run build` and `dist`. Open this repository folder directly in Antigravity or your editor.
- Follow the [Pre-Stable Release Contract](docs/current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md), [Master Roadmap](docs/current/PROLINGO_V6_MASTER_ROADMAP.md), and [Master Handoff](docs/current/PROLINGO_V6_MASTER_HANDOFF.md). Read the current scope before relying on historical milestone instructions.
- Preserve the frozen Book Reader, Table storage, Legacy archives and exact playback and recovery contracts. Use disposable origins and profiles for tests or recovery rehearsals. Keep Owner archives and recovery evidence in the verified external recovery folder.
- Use focused verification and local commits. Worktree or branch cleanup, push, deployment, production activation and release require separate Owner approval.

## Engineering judgement

- Understand product intent and relevant source boundaries. Find root causes and choose a coherent, maintainable solution independently; do not wait for implementation-level instructions when the approved scope is clear.
- Reuse shared components, services, tokens and accepted evidence. Avoid speculative features, redundant abstractions, exhaustive repeat audits and unrelated edits. Run targeted verification proportionate to risk.
- Read task-relevant contracts rather than every historical document. Distinguish verified facts, assumptions, remaining limitations and decisions requiring Owner approval. Audit-only means no runtime changes.

## Design quality

- Preserve ProLingo's identity: a readable, compact language-learning interface with stable dimensions, consistent semantics, intentional hierarchy and responsive interaction. Avoid generic dashboard styling, unnecessary cards, borders, shadows and gradients.
- For UI design, critique, polish or redesign, use the repo skill `prolingo-ui-design`. For rendered UI checks, use `prolingo-visual-verification`. Use available trusted design and browser tools when they add value; do not require tools unrelated to the task.
- For authorized visual changes, inspect the rendered baseline and final result, refine only meaningful weaknesses, and preserve accepted functionality. Never claim screenshot-based verification without inspecting rendered evidence.
- Existing contracts and Owner approval gates override all design suggestions. No skill authorizes changes to frozen behavior or protected data.
