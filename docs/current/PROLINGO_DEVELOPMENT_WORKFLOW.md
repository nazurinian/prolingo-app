# ProLingo Development Workflow & Engineering Standards

**Last Updated:** 2026-12-12
**Applies To:** Owner, contributors, and AI engineering agents

---

## Workspace routing

Open the original `prolingo-app` folder on `v6-beta` in Antigravity or your editor. Use the normal development and build commands there. Reserve `prolingo-p12-integration-qa` on `test/text-v2-uat` for isolated UAT, with its own configuration and browser origins. Use [AGENTS.md](../../AGENTS.md) and the [Pre-Stable Release Contract](./PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) for current gates.

## 1. Milestone Assignment & Independent Review

Agent assignment, role allocation, and model selection are determined by the **owner and project coordinator** per milestone according to task scope, risk, and verification needs.

Across every milestone, ProLingo follows a consistent two-stage quality model:

1. **Objective-Driven Implementation:** Implementers receive clear product objectives, acceptance outcomes, and protected invariants while exercising professional engineering judgment on architecture, implementation details, and UX ergonomics rather than being constrained to mechanical micro-instructions.
2. **Independent Review & Focused Verification:** Significant engineering milestones are reviewed independently against actual code, runtime behavior, and product invariants—preserving effective solutions while fixing confirmed defects directly and honestly recording what was verified versus what remains open.

---

## 2. Engineering Operating Standards

- **Evidence-driven verification:** Verify actual file state, runtime behavior, tests, and diffs; distinguish automated/simulated checks from physical-device or live-provider confirmation.
- **Focused, targeted checks:** Run relevant automated tests, builds, and browser checks proportional to the change; avoid redundant repository-wide churn when scope is narrow.
- **Atomic, recoverable commits:** Group logical units into clean local commits with clear messages and passing verification checks.
- **Preserve invariants, not accidental rigidity:** Protect data integrity, schema isolation, backward compatibility, and `RF`/audio guarantees while eliminating unnecessary UX complexity.
- **Explicit owner authorization for release actions:** Never push, deploy, run destructive database migrations, or activate canonical V2 / Stable releases without explicit owner authorization.

---

## 3. Documentation Maintenance Standard

1. **Keep the repository root clean:** Root holds `README.md`, application source directories, configuration, and genuinely required operational files only.
2. **Place new milestone reports in `docs/milestones/`:** File new Book QA reports under `docs/milestones/book/<phase>/` (e.g., `F4/`, `F5/`, `F6/`, `R0/`) and Table/Core reports under their milestone folder.
3. **Synchronize `docs/current/` when baseline changes:** Keep `PROLINGO_V6_MASTER_ROADMAP.md`, `PROLINGO_V6_MASTER_HANDOFF.md`, and `PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md` aligned with the current engineering and documentation checkpoints.
4. **Preserve historical evidence intact:** Never rewrite historical test conclusions or UAT evidence packs to match later phases; mark superseded contracts in the Precedence Map and `docs/archive/`.
5. **Keep links valid and portable:** Use relative repository links (or immutable commit permalinks for historical source snapshots) rather than local machine paths, and verify links before committing.
