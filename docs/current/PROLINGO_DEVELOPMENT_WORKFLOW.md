# ProLingo Development Workflow & Agent Collaboration Policy

**Last Updated:** 2026-12-08
**Applies To:** Owner, future contributors, and AI engineering agents (`Neon` & `Codex`)

---

## 1. Agent Collaboration Model (Neon-Led + Codex-Verified)

ProLingo follows the unified engineering workflow shared with *AI Image Studio* and *FL Cheat Table*:

### Gemini Neon — Primary Implementation Agent
- Default agent for implementation, codebase exploration, feature development, UI/UX, workflow improvements, core logic, and relevant architectural changes.
- Receives clear objectives and acceptance outcomes while retaining professional engineering freedom to determine effective implementation methods (not artificially restricted to presentation-layer changes).

### Codex — Independent Engineering Assurance
- Follows Neon implementation to perform focused independent review, integration verification, regression analysis, and direct correction of confirmed defects.
- Evaluates the actual implementation and evidence rather than mechanically enforcing historical implementation assumptions.
- Preserves successful Neon solutions wherever they satisfy product goals and system invariants.

### Specialist Escalation
- When Neon encounters an unresolved problem requiring particularly complex core logic, architecture, migration, or deep technical investigation, a dedicated Codex implementation session (`Codex Sol` or `Codex Astra` according to complexity and demonstrated need) may be authorized. Neither model is mandatory for every core task.

---

## 2. Engineering Operating Principles

- **Objective-driven scope:** Clear outcomes and invariants over overly prescriptive step-by-step micro-instructions.
- **Evidence-driven changes:** Verify actual file state, runtime behavior, and diffs; avoid redundant repository-wide audits.
- **Atomic, recoverable commits:** Group logical units into clean local commits with passing verification checks.
- **Preserve invariants, not accidental rigidity:** Protect data integrity, schema isolation, backward compatibility, and RF/audio guarantees while removing unnecessary UX friction.
- **Explicit owner approval gates:** Never push, deploy, run destructive database operations, or activate canonical V2 / Stable releases without explicit owner authorization.

---

## 3. Documentation Maintenance Standard

1. **Keep the repository root clean:** Root holds `README.md`, app source directories, configuration, and genuinely required operational files only.
2. **Place new milestone reports in `docs/milestones/`:** File new Book QA reports under `docs/milestones/book/<phase>/` (e.g. `F4/`, `F5/`, `F6/`, `R0/`) and Table/Core reports under their milestone folder.
3. **Update `docs/current/` when baseline changes:** Keep `PROLINGO_V6_MASTER_ROADMAP.md`, `PROLINGO_V6_MASTER_HANDOFF.md`, and `PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md` synchronized so future contributors can resume without reconstructing history.
4. **Preserve historical evidence intact:** Never rewrite historical reports or UAT evidence packs to match later phases; mark superseded contracts clearly in the Precedence Map and `docs/archive/`.
5. **Keep links valid:** Use relative repository links and verify they resolve before committing.
