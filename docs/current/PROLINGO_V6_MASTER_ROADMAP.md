# ProLingo V6 — Master Roadmap

> **Current execution decision — 13 December 2026 (latest Owner direction):** Stage 1–3 and [Neon Gap & Blind Spot Review](../milestones/book/Neon/PROLINGO_V6_GAP_AND_BLIND_SPOT_REVIEW.md) are complete; no separate Stage 4/5 audit. Use one Consolidated Maturation Patch with atomic checkpoints. Astra 6.3 Medium / Standard is the lead for reconciliation, Final Correction Contract, complex engineering corrections, and P08 shared navigation **before main Owner UAT**; Neon follows with product UI/UX harmonisation. Reuse evidence, investigate only material gaps and perform minimum risk-appropriate engineering verification. No comparative benchmarking or redundant full audits. Full qualification and Owner UAT follow the completed patch. Preserve all accepted safety contracts. P04 demo/starter policy and P02 reload precedence remain Owner decisions; do not make irreversible policy changes without agreement. No push/deploy or Stable release authorization for implementation agents. [Final Maturation Roadmap](./PROLINGO_V6_FINAL_MATURATION_ROADMAP.md) · [Final Maturation Handoff](./PROLINGO_V6_FINAL_MATURATION_HANDOFF.md).

**Updated 2026-12-12 · Official workspace `prolingo-app` · Integration branch `v6-beta`**

Book UI Freeze and R0–R1-C are accepted within their recorded scope. R1-D consolidated the workspace at the accepted R1-C baseline `052d7d59d4f236dbc1f81858978e78f968755202`. The next stage is Owner-reviewed Neon polish, followed by R2. Full Owner UAT remains in R2 after Neon. Production cutover and Stable release remain gated. [Pre-Stable Release Contract](./PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) · [R1-D consolidation](../milestones/book/R1/PROLINGO_V6_R1_D_REPOSITORY_CONSOLIDATION.md)

## 1. Project Purpose & Learning Environments

ProLingo is a bilingual (English ↔ Indonesian) language-learning web application combining vocabulary mastery with structured bilingual reading and multi-voice audio playback.

| Environment | Purpose | Current Status |
| :--- | :--- | :--- |
| **Table (Vocabulary Study)** | CSV-backed vocabulary study, existing deck and progress storage, and staged audio. | Preserved in the integrated Beta shell. The Production channel stays on `main` pending R3. |
| **Book (Structured Text V2)** | Bilingual Paragraph, Conversation and Mixed Workspaces, Shared Reader, named audio presets, transfers and full-library recovery. | R1-A Beta activation accepted. R1-B/B2 Owner UAT passed. R1-B3-HF2 engineering acknowledged. |
| **Legacy** | Placeholder in the integrated shell, with original records retained. | Feature development is deferred until after Stable. |

## 2. Completed Milestones

### Foundation & Modularization (v5.11.6 – v5.14.17)
- **v5.11.6 Phase 3G.2:** Extracted monolithic `App.jsx` into `domain/`, `services/`, `components/`, `hooks/`, `constants/`, `utils/`.
- **v5.14.17:** Final stable v5 release prior to V6 Structured Text work.

### Structured Text & Persistence Track (P9 – P15)
- **P9–P11:** Internal audits, gap remediation, and Audio Provider Gateway (`server/edgeTtsService.js`, Gemini TTS endpoints).
- **P12–P14:** Shared Card UI (`A0–A5`, `R1`), Conversation Playback, Dual Reader (`A6`), Mixed Workspace (`P13`), and Legacy architecture contract (`P14`).
- **P15 (`H1–H3`, `R1–R3`):** IndexedDB v2 transactional persistence (`textDataManagementSession.js`), Data Management UI, Unified Reader integration, and isolated `text-uat` deployment (`v6.0.3-beta.9-uat.2` on `text-uat.prolingo.web.id`).

### Isolated Book QA & Audio Package Track (A1 – A6, F1 – F3)
- **A1–A3 / A3-G:** Isolated Book QA capability ledger, persistent demo (`A Journey to London` Mixed + Paragraph + Conversation + Stress), manual UAT refinements (`A2-HF1`, `A2-HF2`), and native Book Data management.
- **A4 (`Core1–Core3`, `UI-A`, `UI-B`) & A4.1 (`D4`, `A`, `B`, `C1`, `C2`, `HF1`):** Exact recorded profiles, Full Unit 1× composition & runtime cache, unified generation planner, Shared Audio Package recipes (`bookAudioPackagesV1`), and Portable Package ZIP transfer.
- **A5 (`A5-A`, `A5-B`, `A5-C`, `A5-D`) & A6 (`HF1–HF3`):** Reader toolbar & Settings, Swiper 14.4.0 3D Focus Carousel, Full Clear + Segment Study Box, MediaSession/lock-screen/pause/seek hardening, RF06 Light/Dark/System headings, and Edge stream-truncation fault protection (`check-a6-hf3.mjs`).
- **F1 (`F1-A` & `F1-B`) & F2:** Independent UX evaluation (Neon) + independent system audit (Codex, uncovering `F1B-01..03`) + Owner-accepted D1–D5 redesign (`F2`).
- **F3-A (`867492a`, `c86f5dc`):** Web-Locked cross-tab package preferences, TTS-Only lock reconciliation, and owner-bound playback authority.
- **F3-B (`f34d232` .. `339f36e`):** Full D1–D5 implementation across 6 units (Reader/Dark-mode Player Settings, Pick Existing + Alternatives + Auto-Match + Role Tabs, Single Audio Authority + 3 Calm Studio Tabs + Inline Exceptions, Automatic Generation Preview, Package-aware Listening ZIP + 2-Card Transfer, and suite alignment).
- **F3-C/D (`d3f3ec0` .. `80b0448`):** Independent Codex verification & 4 targeted corrections (strict same-locale/unique Auto-Match, scoped inline drafts & preview fences, explicit Listening ZIP authority retention, duplicate native voice rejection). **78 Node tests PASS, 11 Edge suites PASS, both builds PASS.**
- **F3-E (`f443b3f` + F3-E-HF1):** Repository Documentation Organization & reference closure (zero runtime changes).
- **F4-HF1 (`fe42fff` .. `f1dc3fa` + F4-HF1-D):** Live persistence & playback investigation and consolidated remediation of all 10 findings (`caf1799` authoritative write integrity, `41aa032` verified read & journal isolation, `93c1e0b` playback outcome reporting, voice wait/locale rules & speech watchdog). Independently reviewed (**GO for F4 Desktop Functional Acceptance**).
- **F4 Desktop Functional Acceptance** passed the owner's latest F4-A retest (3/3).

---

## 3. Current release gates

| Stage | State | Required evidence |
| --- | --- | --- |
| Book UI Freeze and R0 | Accepted | The Book baseline, production-shaped writer fence, restart-safe recovery and authoritative checkpoint replay remain the basis for release work. [R0 Final Safety Gate](../milestones/book/R0/PROLINGO_V6_R0_FINAL_SAFETY_GATE.md) |
| R1-A through R1-C | Accepted within scope | Beta Owner UAT 4/4 and 11 checks, R1-B and R1-B2 Owner UAT 5/5 each, R1-B3-HF2 engineering acknowledgment, and R1-C migration closure. [Reconciled acceptance](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#accepted-evidence-reconciled) |
| R1-D | Workspace consolidated | Use `prolingo-app` on `v6-beta`. The approved cleanup retained three worktrees and four active branches. Historical branch tips remain available through archive tags. Further cleanup requires separate approval. [Inventory and verification](../milestones/book/R1/PROLINGO_V6_R1_D_REPOSITORY_CONSOLIDATION.md) |
| Neon | Ready for Owner-reviewed design | Align Global Player sizing across Book and Table, polish Book Download, Reader typography and title wrapping, Book Data and templates, and review landing/startup, copy and shell behavior. Preserve accepted playback, storage and transfer behavior. [Consolidated Neon queue](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#consolidated-owner-and-neon-queue) |
| R2 | After Neon | Qualify a recovery build that reads B3 protected preferences and supports sealed Table Staging. Exercise disposable deployment rollback/reopen after a B3 preference write, preserving exact preferences, authored identity and recordings. Include realistic-library quota/restart, physical Android/background MediaSession, live provider checks, responsive startup/PWA and combined Owner UAT, especially Focus and Segment. [R1-C recovery requirements](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#new-evidence-and-remaining-risks) |
| R3 | Gated | Obtain R2 sign-off and explicit Owner release authorization. Recheck the Production source proof and normal deployed build before any cutover. Preserve Table, Legacy and all source archives. |

## 4. Agreed Post-Stable Tracks

The following ProLingo tracks are explicitly deferred until **after** Book V6 completes **R3 (Stable Release)**:

1. **Book Memory Mode:** Spaced recall and memory-oriented study workflows for Structured Book Workspaces.
2. **AI Voice Integration:** Expanded AI voice synthesis options following ProLingo's exact `RF` profile and non-destructive storage contracts.
3. **Kokoro / Piper Local or Offline Voice Research:** Feasibility and architecture research for local/offline neural TTS engines.
4. **Offline Android APK via Capacitor:** Packaged offline-capable Android distribution using Capacitor.
5. **Separate Download, Request, Provider, and Server Reliability Investigation:** Dedicated deep investigation into upstream TTS provider timeouts, request lifecycle, downloads, and server reliability (distinct from the existing `A6-HF3` stream-truncation protection).

*Note: AI Image Studio and FL Cheat Table are independent projects and are not ProLingo roadmap milestones.*
