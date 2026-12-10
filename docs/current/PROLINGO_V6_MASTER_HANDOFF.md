# ProLingo V6 — Master Developer & Agent Handoff

> **2026-12-10 — Current owner decision:** F6 / Book UI Freeze is approved at `6052640`; R0 is the next authorized stage. See the [Pre-Stable Release Contract](./PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) for the authoritative current status, R0–R3 scope and Neon pre-release tasks. Historical status below is retained for context; canonical activation and Stable release remain separately gated.

**Last Updated:** 2026-12-08
**Repository:** `nazurinian/prolingo-app`
**Branch:** `test/text-v2-uat`
**Worktree:** `prolingo-p12-integration-qa`
**Accepted Engineering Checkpoint:** `f1dc3fae69f0fdd7756395fbd338673be009085b` (F4-HF1 Consolidated Corrections `caf1799`..`93c1e0b`, reviewed GO in F4-HF1-D; builds on F3-C/D `80b0448`)
**Documentation Checkpoint:** `f443b3f9bd7a6e2c1407217f68fc2ca33d860ef2` (F3-E, updated through F3-E-HF1 & F4-HF1-D)
**Next Authorized Milestone:** **F4 — Desktop Functional Acceptance** (verifying functional correctness; mixing existing and newly initialized QA Libraries as appropriate), followed by **F5-A (Desktop UI/UX Evaluation)**, **F5-B (Mobile UI/UX Evaluation)**, and **F6 (Consolidated Final Corrections, Acceptance & UI Freeze)**. Physical Android playback & background-media qualification remain mandatory before Stable. Canonical V2 rehearsal/activation (**R0–R3**) remains **LOCKED (NO-GO)**.

---

## 1. What Is Currently Implemented (Book Environment)

- **Structured Book Hierarchy:** Collections → Workspaces (`paragraph`, `conversation`, `mixed`) → Cards → Units (`section` / `turn`) → Segments (`en` / `id`), persisted in isolated IndexedDB schema v2 (`bookQaSessionService.js`, `textDataManagementSession.js`).
- **Dual Reader System (`TextStructuredPlayer.jsx` + `presentation/`):**
  - `Classic | Shared` toggle (`TextMainReaderControl.jsx`), 1-row desktop toolbar (`SharedBilingualLayoutToolbar.jsx`), `Full Structured`, `Full Clear`, `Card`, 3D `Focus` (`Swiper 14.4.0`), and `Segment` + `SharedSegmentStudyBox.jsx`.
  - Dark-mode legible `BookPlaybackSettings.jsx` with progressive `<details>` disclosures for `Per-Action Profiles` and `Playback Delays (7)`.
  - Truthful active audio authority badge (`Package: <Name> · <Mode>`, `TTS Only · <Name> (locked)`, `Local First`, `Custom Local`).
- **Single Audio Authority & Three Calm Studio Tabs (`BookQaAudioStudio.jsx`):**
  1. **Cast & Playback (`workspace`):** When an Audio Package is active, Standard A4 Bands 1–3 are completely hidden (D1). Features 2-part controls (`Play Recordings | Browser TTS Only` + `When recording is missing`), `Pick Existing`, inline `Follow Browser TTS` capture, and collapsible inline `Card & Sentence Exceptions` with dirty-draft guards. In Standard Mode (no package), shows Global Defaults, Narrator, Speakers, and inline collapsible `Card & Sentence Overrides`.
  2. **Packages & Library (`library`):** Package CRUD (`From Current Settings`, `Create from Existing` grouped by role with auto-pair preview, `+ Empty Recipe`), compact Role Tabs (`Narrator | Speakers | Title & Headings | Card Exceptions`) with `Full Paragraph Card uses same voice as Split`, ordered `Alternative Local Recordings (0..8)`, strict `Auto-Match Installed Voices`, and separated Exact Coverage vs. Playability summary + Recordings inspector.
  3. **Export & Backup (`transfer`):** Two user-intent cards: **1. Back Up & Share for ProLingo (Portable ZIP)** (Audio Packages + Audio or Audio Files Only) and **2. Export for Phone, Car & Music Players (Listening ZIP)** (defaults to Active Audio Package when present, supports 1× Full Section/Turn WAVs, package alternatives, or explicit Standard Mode).
- **Automatic Generation Preview (`BookQaGenerateModal.jsx`):** Debounced 150 ms auto-preview with `AbortController` cancellation, `AUDIO_PLAN_STALE` fence, Split-first default (`Split only | All` presets), batch variants (1..8), and explicit `Confirm & Generate` guard.

---

## 2. Recent Engineering History (F1 → F3-D Summary)

| Phase | Key Outcomes & Commits |
| :--- | :--- |
| **F1-A (Gemini)** | Identified P0 Player Settings dark-mode contrast defect, 4-tab Studio/duplicate Standard A4 clutter, 23-dropdown Edit wall, `Usable TTS: 0` on Adoption, tab teleports, and Package-unaware Listening ZIP. |
| **F1-B (Codex)** | Confirmed 3 functional blockers (`F1B-01` passive browsing stopping package playback, `F1B-02` cross-tab preference overwrite, `F1B-03` deleting active package in TTS Only leaving a hidden lock). |
| **F2 (Owner Acceptance)** | Owner approved D1–D5 redesign decisions and authorized staged F3-A → F3-B → F3-C/D delivery. |
| **F3-A (`867492a`, `c86f5dc`)** | Fixed `F1B-01..03` via Web-Locked `updatePlayback(uid, current => patch)`, `resumeLocalAndActivate`, and owner-bound playback authority in `App.jsx`. |
| **F3-B (`f34d232`..`339f36e`)** | Implemented D1–D5 across 6 atomic commits (`B1–B6`). |
| **F3-C/D (`d3f3ec0`..`80b0448`)** | Fixed 4 integration issues: strict same-locale/unique + duplicate-tuple rejection in Auto-Match (`19fa7ad`), preservation of independent Full profiles (`d3f3ec0`), scoped inline draft retention & preview revision/cancel fences (`c9343dc`), and persistent explicit Listening ZIP authority (`ab09002`). **78/78 Node tests PASS, 11/11 Edge browser runs PASS.** |
| **F4-HF1 (`fe42fff`..`f1dc3fa` + F4-HF1-D)** | Investigated owner's live persistent Library (`prolingo_text_library_d3b_qa_book_a2_manual`) and resolved all 10 findings across `caf1799` (7-digit `audioVariants` primary-key sort, atomic create-only init, `INCOMPATIBLE_PACKAGE_LANGUAGE` guard), `41aa032` (readonly verified playback/export isolated from Web Locks & unrelated unresolved journals), and `93c1e0b` (retained Global Player playback outcomes, bounded 750 ms voice inventory wait, Custom/TTS-Only locale & default rules, pause-aware speech watchdog). Independently reviewed **GO for F4 Desktop Functional Acceptance**. |

---

## 3. Protected System Invariants (Do Not Break)

1. **Schema Isolation:** Canonical Text/Table remains schema v1; Book QA remains isolated in schema v2 behind explicit opt-in and `text-uat` origin/build guards (`scripts/text-uat-config.mjs`).
2. **Owner-Bound Playback & Web Locks:** Always `await connection.packages.updatePlayback(uid, current => ...)` with functional updaters; use `resumeLocalAndActivate` for unlock+activate; keep `App.jsx` playback authority bound to the *playing* Workspace.
3. **Exact Audio Identity (`RF`):** Never collapse render rate/pitch/voice into voice-name-only matching; never overwrite or delete physical audio bytes on recipe edits/deletions; keep `server.js` `A6-HF3` stream-truncation protection intact.
4. **Full Card & 1× Unit WAV Rules:** Full Conversation Card identities normalize *prerequisite* rate to `1×` independently of live speed; Listening ZIP Unit WAVs strictly enforce the `1×` composition contract.
5. **No Silent Voice Substitution:** `Auto-Match` and `Follow Browser TTS` require unique same-locale matches or explicit user confirmation — never silently fall back to an arbitrary OS default.

---

## 4. Known Limitations, Owner RF01–RF18 Ledger & Next Checks (F4 → F6 & Physical Android)

All automated F3-C/D (`80b0448`) and F4-HF1 (`f1dc3fa`) browser checks ran on Windows headless Edge with fixture MP3s and simulated voice/MediaSession/fault hooks where noted. **UI Freeze (F6), physical Android playback & background-media qualification, canonical V2 activation (R1), and Stable release (R3) remain pending.**

- **Owner Findings Ledger:** Track all 18 owner-level findings (distinguished from earlier internal report RF series) in [Owner RF01–RF18 Findings Ledger](../milestones/book/PROLINGO_V6_OWNER_RF01_RF18_LEDGER.md).
- **Primary Evaluation Guides:** [F4-HF1-D Independent Integration Review](../milestones/book/F4/ProLingo_V6_F4_HF1_D_Independent_Integration_Review.md) · [F4-HF1 Consolidated Correction Report](../milestones/book/F4/ProLingo_V6_F4_HF1_Consolidated_Correction_Report.md) · [Consolidated Owner UAT Handoff](../uat4/ProLingo_A6_Owner_UAT_Handoff.md)

**Distinct Evaluation & Qualification Tracks:**
1. **F4 (Desktop Functional Acceptance — functional correctness):** Verify core workflows on Desktop Edge/Chrome (existing and newly initialized QA Libraries may be mixed as appropriate): persistent Library EN zero-start outcome vs. Gadis ID exact recording playback, Standard Workspace playback, real recorded EN → native ID speech transition, Workspace browsing + pause/resume/seek via Global Player, Card Audio inline edit / Follow TTS, manual voice pairing, one small confirmed live Edge generation, and Listening/Portable ZIP transfer.
2. **F5-A (Desktop UI/UX Evaluation) & F5-B (Mobile UI/UX Evaluation):** Natural usage and recorded video feedback focused on whether the application is **comfortable and intuitive to use** on Desktop (`F5-A`) and Mobile (`F5-B`).
3. **F6 (Consolidated Final Corrections, Acceptance & UI Freeze):** Consolidate accepted F5-A/F5-B UX feedback (plus any approved minor polish), verify regressions, obtain final owner acceptance, and apply **UI Freeze**.
4. **Mandatory Physical Android Functional Qualification (Required Before Stable — NOT Replaced by F5-B UI/UX Evaluation):** Real physical Android playback, device voice inventory, touch scrolling, Focus carousel, app switching, screen-off pause/resume, real lock-screen/notification MediaSession metadata/controls, live Edge TTS over HTTPS/PWA, and external Listening ZIP playback.
