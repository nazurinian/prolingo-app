# ProLingo Documentation Index

This directory is the central knowledge base for **ProLingo** (`nazurinian/prolingo-app`).

---

Start with the [V6 user guides](user/README.md) for help using Table, Book and the available data formats. See the [Pre-Stable Release Contract](current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) for current milestone gates.

## Current Authoritative Documents (`docs/current/`)

Start here to understand the current product state, architecture, and next authorized milestone:

| Document | Purpose |
| :--- | :--- |
| **[Master Roadmap](current/PROLINGO_V6_MASTER_ROADMAP.md)** | Learning environments, completed milestones, distinct F4–F6 & R0–R3 release gates, and Post-Stable tracks. |
| **[Master Handoff](current/PROLINGO_V6_MASTER_HANDOFF.md)** | Active engineering checkpoint (`f1dc3fa`, F4-HF1 / F4-HF1-D GO for F4), D1–D5 & F4-HF1 outcomes, protected invariants, and F4 / F5-A / F5-B / F6 checks. |
| **[Book Data & Audio Contract](current/PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md)** | Governing rules and explicit **Precedence Map** for Workspaces, Audio Packages, Single Audio Authority, and Transfer. |
| **[Architecture & Dev Guide](current/PROLINGO_V6_ARCHITECTURE_AND_DEV_GUIDE.md)** | V6 Book + Table layer boundaries and source routing map. |
| **[Development Workflow](current/PROLINGO_DEVELOPMENT_WORKFLOW.md)** | Neutral engineering standards, independent review discipline, release gates, and documentation maintenance rules. |

---

## Documentation Folder Map

- [`docs/current/`](current/) — Single source of truth for active roadmap, handoff, governing contract, architecture, and workflow.
- [`docs/architecture/`](architecture/) — Historical v5.11.6 modularization architecture (`START_HERE_PROLINGO_ARCHITECTURE_GUIDE.md`, `PROLINGO_SOURCE_MODULE_INDEX.csv`, `M1_FUNCTION_WIRING_AUDIT.md`, `PHASE3G2_FINAL_MODULARIZATION_FREEZE_REPORT.md`), Structured Text UX audit (`.md`/`.html`/`.pdf`), and Track A baseline decision.
- [`docs/milestones/`](milestones/) — Milestone-by-milestone reports, contracts, handoffs, and evidence:
  - [`P9/`](milestones/P9/), [`P10/`](milestones/P10/), [`P11/`](milestones/P11/), [`P12/`](milestones/P12/), [`P13/`](milestones/P13/), [`P14/`](milestones/P14/), [`P15/`](milestones/P15/) — Core modularization, Audio Gateway, Shared Card UI, Mixed Workspace, Legacy Contract, and Persistence V2 foundation.
  - [`book/`](milestones/book/) — Isolated Book QA & V6 Audio Package track (`A1/`–`A4/`, `F1/`–`F4/`, [Owner RF01–RF18 Findings Ledger](milestones/book/PROLINGO_V6_OWNER_RF01_RF18_LEDGER.md), and `ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md`).
- [`docs/uat4/`](uat4/) & [`docs/qa/`](qa/) — Preserved UAT4 manual test packs, reference HTML/fixtures, `ProLingo_A6_Owner_UAT_Handoff.md`, and `p12-a6/` visual baselines.
- [`docs/deployment/`](deployment/) — Isolated `text-uat` Vercel deployment guide, Preview configuration, and UAT-2 release report.
- [`docs/releases/`](releases/) — Release history and gated V6 Stable / Canonical V2 readiness status.
- [`docs/archive/`](archive/) — Superseded internal audits, legacy triage notes, and historical remediation reports preserved for auditability.
