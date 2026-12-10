# ProLingo V6 — Master Roadmap

> **2026-12-10 — Current owner decision:** F6 / Book UI Freeze is approved at `6052640`; R0 is the next authorized stage. See the [Pre-Stable Release Contract](./PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) for the authoritative current status, R0–R3 scope and Neon pre-release tasks. Historical status below is retained for context; canonical activation and Stable release remain separately gated.

**Last Updated:** 2026-12-08
**Repository:** `nazurinian/prolingo-app`
**Active Branch / Worktree:** `test/text-v2-uat` (`prolingo-p12-integration-qa`)
**Latest Accepted Engineering Checkpoint:** `63ae6a5` (**F4-HF1-D** independent review of the F4-HF1 correction build `f1dc3fa`)
**Current Correction Candidate:** **F6-A Desktop Polish**, built on `63ae6a5`. [F6-A report](../milestones/book/F6/ProLingo_V6_F6_A_Consolidated_Report.md)
**Documentation Organization Checkpoint:** `f443b3f9bd7a6e2c1407217f68fc2ca33d860ef2` (**F3-E**, followed by **F3-E-HF1** and **F4-HF1-D** roadmap alignment)
**Production Canonical Activation:** **NO-GO** (Canonical Text remains schema v1; Book QA runs isolated in schema v2)

---

## 1. Project Purpose & Learning Environments

ProLingo is a bilingual (English ↔ Indonesian) language-learning web application combining vocabulary mastery with structured bilingual reading and multi-voice audio playback.

| Environment | Purpose | Current Status |
| :--- | :--- | :--- |
| **Table (Vocabulary Study)** | High-density CSV-backed vocabulary tables, `VOCAB_ID` multi-source layers (`MAIN`, `SENTENCE`, `EXP`), Memory Mode, spaced playback sequences, and batch Edge/Gemini audio export. | **Production Stable (`main`)** — preserved untouched on `main` and `v6-beta` (historical pre-V6 tag `v5.14.17`). |
| **Book (Structured Text V2)** | Collection → Workspace → Card → Section/Turn → Sentence hierarchy across **Paragraph**, **Conversation**, and **Mixed** Workspaces; `Classic` & `Shared` readers (`Full Structured`, `Full Clear`, `Card`, 3D `Focus`, `Segment`); named **Audio Packages**; Browser TTS + Edge TTS generation; Portable & Listening ZIP transfer. | **Isolated UAT (`test/text-v2-uat`)**. F4 Desktop Functional Acceptance passed the owner retest (3/3). F6-A Desktop Polish awaits review. F5-B and UI Freeze are pending. |
| **Legacy Text** | Original freeform/legacy text reader preserved for backward compatibility during V2 transition. | **Preserved** — non-destructive co-existence until canonical V2 migration. |

---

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

## 3. Remaining Gates to Book Stable

UI Freeze, physical Android functional qualification, canonical V2 activation, and Stable release are **not yet achieved**. **F4** focuses on whether the system **functions correctly**; **F5** focuses on whether the application is **comfortable and intuitive to use**; **UI Freeze** is gated on **F6**. Physical Android playback and background-media qualification remain mandatory functional checks before Stable and are **not** replaced by F5 UI/UX evaluation. Each gate below requires explicit completion before proceeding to the next:

| Gate | Scope | Status | Entry / Exit Criteria |
| :--- | :--- | :--- | :--- |
| **F4 · Desktop Functional Acceptance** | Owner desktop functional verification of the corrected QA build (`f1dc3fa`). | **Accepted (3/3)** | Owner confirmed core desktop Book workflows in the F4-A retest. |
| **F5-A · Desktop UI/UX Evaluation** | Recorded desktop usage across Reader, Global Player, and Audio Studio. | Desktop video feedback received | Localized findings moved to F6-A. Notebook wrapping and Audio Control Center v2 await separate design decisions. |
| **F5-B · Mobile UI/UX Evaluation** | Natural mobile usage and recorded feedback on comfort, layout, and interaction. | **Pending** | Recorded mobile usage and prioritized feedback. Physical Android audio and background media have a separate functional gate. |
| **F6-A · Desktop Polish & Interaction Fixes** | Localized Reader, Global Player, and Book Data fixes plus the F4-HF1-D Reader coverage label. | **Implemented, pending review** | Review the consolidated report and confirm the desktop experience. [F6-A report](../milestones/book/F6/ProLingo_V6_F6_A_Consolidated_Report.md) |
| **F6 · Final Corrections, Acceptance & UI Freeze** | Final corrections from approved feedback, regression verification, and owner sign-off. | **Pending** | F5-B feedback, accepted final fixes, final Book QA acceptance, and explicit UI Freeze authorization. |
| **R0 · Canonical V2 Migration Rehearsal** | Non-destructive rehearsal of IndexedDB schema v1 → v2 migration, rollback/recovery checks, and Table/Legacy Text regression checks. | **LOCKED (NO-GO)** | **Entry:** F6 acceptance & UI Freeze. **Exit:** Repeatable rehearsal evidence with zero silent data loss or overwrites. |
| **R1 · Canonical V2 Activation** | Enable canonical V2 startup wiring and schema activation on target integration branch. | **LOCKED (NO-GO)** | **Entry:** Successful **R0** rehearsal **and separate explicit owner authorization**. **Exit:** Canonical V2 active and verified without breaking Table or Legacy Text. |
| **R2 · Release Hardening & Physical Android Qualification** | Final cross-environment verification, **mandatory physical Android playback & background-media qualification** (real device voices, touch/scroll, screen-off pause/resume, lock-screen/notification MediaSession, live Edge TTS, Listening ZIP), PWA/manifest checks, and release notes. | **LOCKED (NO-GO)** | **Entry:** R1 activation pass. **Exit:** Clean production build, passing physical Android playback & background-media qualification, live provider smoke checks, and release readiness sign-off. |
| **R3 · Stable Release** | Production promotion to `main` and Stable release publication. | **LOCKED (NO-GO)** | **Entry:** R2 sign-off (including physical Android functional qualification) and explicit owner release authorization. **Exit:** Production deployment verified live and release tagged. |

---

F5A-04 Notebook wrapping remains a Reader design question. F5A-18 Audio Control Center v2 remains a separate architecture and UX discussion covering Standard/Package authority, voice and download policy, storage management, and the audio-specific controls. F6-A is limited to the approved local polish and interaction work.

---

## 4. Agreed Post-Stable Tracks

The following ProLingo tracks are explicitly deferred until **after** Book V6 completes **R3 (Stable Release)**:

1. **Book Memory Mode:** Spaced recall and memory-oriented study workflows for Structured Book Workspaces.
2. **AI Voice Integration:** Expanded AI voice synthesis options following ProLingo's exact `RF` profile and non-destructive storage contracts.
3. **Kokoro / Piper Local or Offline Voice Research:** Feasibility and architecture research for local/offline neural TTS engines.
4. **Offline Android APK via Capacitor:** Packaged offline-capable Android distribution using Capacitor.
5. **Separate Download, Request, Provider, and Server Reliability Investigation:** Dedicated deep investigation into upstream TTS provider timeouts, request lifecycle, downloads, and server reliability (distinct from the existing `A6-HF3` stream-truncation protection).

*Note: AI Image Studio and FL Cheat Table are independent projects and are not ProLingo roadmap milestones.*
