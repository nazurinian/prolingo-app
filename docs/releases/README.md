# ProLingo Releases & Gate Status

**Last Updated:** 2026-12-08
**Accepted Engineering Checkpoint (Book QA):** `f1dc3fae69f0fdd7756395fbd338673be009085b` (F4-HF1 Consolidated Corrections, reviewed GO in F4-HF1-D; builds on F3-C/D `80b0448`)
**Documentation Checkpoint:** `f443b3f9bd7a6e2c1407217f68fc2ca33d860ef2` (F3-E, updated through F3-E-HF1 & F4-HF1-D)

---

## Channels & Version Evidence

| Channel / Track | Branch | Version Evidence | Status | Reference |
| :--- | :--- | :--- | :--- | :--- |
| **Production Stable** (`prolingo.web.id`) | `main` | `main`'s `package.json` reports `0.0.0`; historical pre-V6 Git tag is `v5.14.17`. Live production deployment was not independently re-audited in F3-E. | **Configured Production** (canonical v1) | Git tag `v5.14.17` |
| **Beta Staging** (`beta.prolingo.web.id`) | `v6-beta` | Active V6 integration staging branch; live deployment not independently re-audited in F3-E. | **Configured Beta** | — |
| **Isolated Book QA UAT** (`text-uat.prolingo.web.id`) | `test/text-v2-uat` | `6.0.3-beta.9-uat.2` (isolated schema v2 opt-in; canonical v1 untouched) | **Verified Preview Config** · F4-HF1 Engineering PASS (`f1dc3fa`, GO for F4) | [Text UAT Release Report](../deployment/ProLingo_Text_UAT_Release_Report.md) · [Online Deployment Guide](../deployment/ProLingo_Text_UAT_Online_Deployment_Guide.md) |

---

## Remaining Release Gates (F4–F6 & R0–R3)

| Gate | Scope | Status |
| :--- | :--- | :--- |
| **F4 · Desktop Functional Acceptance** | Owner desktop functional acceptance of the corrected QA build (`f1dc3fa`); existing and newly initialized QA Libraries may be mixed as appropriate | **NEXT (GO from F4-HF1-D)** |
| **F5-A · Desktop UI/UX Evaluation** | Desktop natural usage and recorded video feedback focused on comfort and intuitiveness | Pending F4 |
| **F5-B · Mobile UI/UX Evaluation** | Mobile natural usage and recorded video feedback focused on comfort and intuitiveness *(not a substitute for physical Android functional playback/background-media qualification)* | Pending F4 / F5-A |
| **F6 · Final Corrections, Acceptance & UI Freeze** | Consolidated corrections from accepted F5-A/F5-B feedback, regression verification, final owner acceptance, and **UI Freeze** | Pending F5-A & F5-B |
| **R0 · Canonical V2 Migration Rehearsal** | Non-destructive schema v1 → v2 migration rehearsal and rollback verification | **LOCKED (NO-GO)** |
| **R1 · Canonical V2 Activation** | Activate canonical V2 wiring (requires successful R0 rehearsal + separate explicit owner authorization) | **LOCKED (NO-GO)** |
| **R2 · Release Hardening & Physical Android Qualification** | Final cross-environment, **mandatory physical Android playback & background-media qualification**, PWA/manifest, and live provider verification | **LOCKED (NO-GO)** |
| **R3 · Stable Release** | Promote to `main`, verify live production, and tag Stable release | **LOCKED (NO-GO)** |

See [Master Roadmap](../current/PROLINGO_V6_MASTER_ROADMAP.md) for full entry and exit criteria.
