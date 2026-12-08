# ProLingo V6 — Master Roadmap

**Last Updated:** 2026-12-08
**Repository:** `nazurinian/prolingo-app`
**Active Branch / Worktree:** `test/text-v2-uat` (`prolingo-p12-integration-qa`)
**Latest Accepted Code/Verification Checkpoint:** `80b0448e0e731e5c91c9d348565359977ea58065` (**F3-C/D Independent Integration Review**)
**Production Canonical Activation:** **NO-GO** (Canonical Text remains schema v1; Book QA runs isolated in schema v2)

---

## 1. Project Purpose & Learning Environments

ProLingo is a bilingual (English ↔ Indonesian) language-learning web application combining vocabulary mastery with structured bilingual reading and multi-voice audio playback.

| Environment | Purpose | Current Status |
| :--- | :--- | :--- |
| **Table (Vocabulary Study)** | High-density CSV-backed vocabulary tables, `VOCAB_ID` multi-source layers (`MAIN`, `SENTENCE`, `EXP`), Memory Mode, spaced playback sequences, and batch Edge/Gemini audio export. | **Stable (v5.14.17+)** — preserved untouched on `main` and `v6-beta`. |
| **Book (Structured Text V2)** | Collection → Workspace → Card → Section/Turn → Sentence hierarchy across **Paragraph**, **Conversation**, and **Mixed** Workspaces; `Classic` & `Shared` readers (`Full Structured`, `Full Clear`, `Card`, 3D `Focus`, `Segment`); named **Audio Packages**; Browser TTS + Edge TTS generation; Portable & Listening ZIP transfer. | **Isolated UAT (`test/text-v2-uat`)** — F3-C/D engineering PASS; awaiting **F4 Owner Experience Acceptance** & **UI Freeze**. |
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
- **F3-E (Current):** Repository documentation consolidation & README overhaul.

---

## 3. Remaining Gates to Book Stable

| Gate | Scope | Status | Entry / Exit Criteria |
| :--- | :--- | :--- | :--- |
| **F4 · Owner Experience Acceptance** | 10–15 min natural daily usage walkthrough on corrected QA build (`text-uat` + physical Android + Desktop Edge/Chrome) | **NEXT** | Owner verifies real device voices, Android notification/lock-screen playback, Package Listening ZIP, and UX comfort. |
| **F5 · UI Freeze** | Freeze Book Reader & Audio Control Center layout/controls upon F4 pass | Pending F4 | No further layout/control churn before canonical migration. |
| **F6 · Release Readiness & Residual Closure** | Physical-device latency/audio checks, real Edge TTS smoke test, final `build` & `build:uat` sign-off | Pending F5 | Written evidence of physical desktop/Android + live Edge TTS pass. |
| **R0–R3 · Canonical V2 Migration & Activation** | Schema v1 → v2 migration, canonical startup wiring, `v6-beta` / `main` promotion, Vercel production & PWA manifest promotion | **LOCKED (NO-GO)** | Requires explicit owner authorization after F4–F6 pass; zero silent DB overwrites. |

---

## 4. Agreed Post-Stable Tracks

The following items are explicitly deferred until **after** Book V6 reaches Stable:
1. **AI Voice Local Engines (Kokoro / Piper):** Multi-engine voice identity integration following existing `RF` profile principles.
2. **Comprehensive Provider Reliability Investigation:** Deep upstream Edge TTS timeout/latency diagnostics beyond existing `A6-HF3` stream-truncation protection.
3. **Additional ProLingo Workspace Tracks:** Planned tracks outside Book Stable scope (e.g., FL Cheat Table / AI Face remain independent sibling repositories).
