# ProLingo Releases & Gate Status

**Last Updated:** 2026-12-08
**Accepted Engineering Checkpoint (Book QA):** `80b0448e0e731e5c91c9d348565359977ea58065` (F3-C/D)
**Documentation Checkpoint:** `f443b3f9bd7a6e2c1407217f68fc2ca33d860ef2` (F3-E, followed by F3-E-HF1)

---

## Channels & Version Evidence

| Channel / Track | Branch | Version Evidence | Status | Reference |
| :--- | :--- | :--- | :--- | :--- |
| **Production Stable** (`prolingo.web.id`) | `main` | `main`'s `package.json` reports `0.0.0`; historical pre-V6 Git tag is `v5.14.17`. Live production deployment was not independently re-audited in F3-E. | **Configured Production** (canonical v1) | Git tag `v5.14.17` |
| **Beta Staging** (`beta.prolingo.web.id`) | `v6-beta` | Active V6 integration staging branch; live deployment not independently re-audited in F3-E. | **Configured Beta** | — |
| **Isolated Book QA UAT** (`text-uat.prolingo.web.id`) | `test/text-v2-uat` | `6.0.3-beta.9-uat.2` (isolated schema v2 opt-in; canonical v1 untouched) | **Verified Preview Config** · F3-C/D Engineering PASS (`80b0448`) | [Text UAT Release Report](../deployment/ProLingo_Text_UAT_Release_Report.md) · [Online Deployment Guide](../deployment/ProLingo_Text_UAT_Online_Deployment_Guide.md) |

---

## Remaining Release Gates (F4–F6 & R0–R3)

| Gate | Scope | Status |
| :--- | :--- | :--- |
| **F4 · Owner Experience Acceptance & UI Freeze** | Owner walkthrough of F3-C/D QA build (`80b0448`) and UI Freeze approval | **NEXT** |
| **F5 · Natural Usage & Video Feedback** | Natural daily usage and video feedback on desktop and physical Android | Pending F4 |
| **F6 · Final Corrections & Acceptance** | Resolve confirmed F5 findings and complete Book QA acceptance | Pending F5 |
| **R0 · Canonical V2 Migration Rehearsal** | Non-destructive schema v1 → v2 migration rehearsal and rollback verification | **LOCKED (NO-GO)** |
| **R1 · Canonical V2 Activation** | Activate canonical V2 wiring (requires successful R0 rehearsal + separate explicit owner authorization) | **LOCKED (NO-GO)** |
| **R2 · Release Hardening** | Final cross-environment, PWA/manifest, and live provider verification | **LOCKED (NO-GO)** |
| **R3 · Stable Release** | Promote to `main`, verify live production, and tag Stable release | **LOCKED (NO-GO)** |

See [Master Roadmap](../current/PROLINGO_V6_MASTER_ROADMAP.md) for full entry and exit criteria.
