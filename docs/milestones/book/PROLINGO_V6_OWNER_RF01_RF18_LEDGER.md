# ProLingo V6 — Owner RF01–RF18 Findings Ledger

**Last Updated:** 2026-12-08
**Scope:** Canonical owner-level Book QA & Audio Package refinement findings (`RF01–RF18`)
**Engineering Baseline:** `80b0448e0e731e5c91c9d348565359977ea58065` (F3-C/D Independent Integration Review)
**Next Owner Gate:** **F4 — Owner Experience Acceptance & UI Freeze**, followed by **F5 — Natural Usage & Video Feedback** (desktop and physical Android)

---

## Numbering Disambiguation

Earlier milestone reports contain separate, locally numbered `RF` series (such as `A2-HF1 RF01–RF11`, `A4-UAT-RF01`, `A4.1-D4 RF04–RF09`, `A4.1-C2-HF1 RF01–RF04`, and `A6-HF1 RF01–RF02`). Those series remain preserved in their historical reports and are **distinct** from the 18 owner-level findings tracked below.

Status labels below strictly separate:
- **Accepted Design** — Owner-confirmed design pattern to preserve.
- **Automated PASS · Owner Pending** — Covered by automated Node/headless-Edge verification at `80b0448`; awaits owner verification in F4/F5 (including real device voices and physical Android).
- **Partially Addressed / Open** or **Open (Unverified)** — Not yet closed or not covered by a dedicated automated check; remains open for F4/F5 evaluation.
- **Deferred (Post-Stable)** — Explicitly scheduled after Book V6 Stable release.

---

## Owner RF01–RF18 Status Ledger

| ID | Owner Finding | Status | Implementation & Verification Evidence |
| :--- | :--- | :--- | :--- |
| **RF01** | Full Structured responsive title width | **Automated PASS · Owner Pending (F4/F5)** | Addressed across A5-C Reader layout and F3-B1 (`f34d232`) toolbar/header refinements; physical desktop and Android viewport confirmation remains open in F4/F5. |
| **RF02** | Playback metadata and heading/Turn header overflow | **Automated PASS · Owner Pending (F4/F5)** | Addressed in A5-C (`SharedSegmentStudyBox`, Card/Focus headers) and F3-B1 (`f34d232`); real-device responsive inspection remains open in F4/F5. |
| **RF03** | Card expand/collapse through header interaction | **Open (Unverified)** | Not covered by a dedicated F3-C/D automated assertion; verify directly during F4/F5 natural usage. |
| **RF04** | Book Player Settings theme consistency | **Automated PASS · Owner Pending (F4)** | P0 dark-mode contrast defect fixed in F3-B1 (`f34d232`, `BookPlaybackSettings.jsx`) reusing the accepted RF06 `<fieldset><legend>` pattern and progressive disclosure; automated `--a5-a` PASS. |
| **RF05** | Focus behaviour during playback | **Automated PASS · Owner Pending (F4/F5)** | A5-B / A5-B-HF1 3D Focus carousel, A6-HF2 scroll/focus stability, and F3-A2 (`c86f5dc`) owner-bound playback authority; automated `--a5-b` and `--a6-hf2` PASS. Physical touch/Focus confirmation pending F4/F5. |
| **RF06** | Title & Heading Visibility fieldset presentation | **Accepted Design** | Verified at `830c4f3`, preserved intact through F3-B1 (`f34d232`), and verified across Light/Dark/System in automated `--a6-hf2`. Not an open defect. |
| **RF07** | Residual Narrator/Speaker save flicker | **Automated PASS · Owner Pending (F4)** | A6-HF2 scroll/focus preservation + F3-B6 (`339f36e`) zero-shift floating `BookQaSaveStatus` pill; automated `--a6-hf2` measured `0 px` layout shift. Owner visual confirmation pending F4. |
| **RF08** | User-facing Generated label versus Local Audio | **Automated PASS · Owner Pending (F4)** | F3-B3 (`ba8ae54`) standardized primary Audio Control Center controls around `Play Recordings`, `Audio Control Center`, and `Audio Package`; owner terminology acceptance pending F4. |
| **RF09** | Collapsed Speaker summary clarity | **Open (Unverified)** | Not independently redesigned or asserted in F3-B/F3-C/D; verify clarity during F4/F5. |
| **RF10** | Inherit from Global recording target label accuracy | **Partially Addressed / Open** | In Package Mode, Standard A4 Global/Edge target bands are hidden under Single Audio Authority (`ba8ae54`). Standard Mode (no active package) label accuracy remains open for F4 verification. |
| **RF11** | Edge provider reliability | **Stream Integrity Automated PASS · Provider Investigation Deferred (Post-Stable)** | Stream truncation and abort integrity fixed in A6-HF3 (`check-a6-hf3.mjs` 6/6 automated PASS). Live provider smoke check remains open in F4/F5; comprehensive download, request, provider, and server reliability investigation is explicitly **Deferred to Post-Stable**. |
| **RF12** | Transfer and Package Import/Export discoverability | **Automated PASS · Owner Pending (F4)** | F3-B5 (`c116781`) two-intent **Export & Backup** (`Back Up & Share for ProLingo` Portable ZIP + `Export for Phone, Car & Music Players` Listening ZIP) and F3-C/D (`ab09002`) explicit authority retention; automated `check-a41-c2-browser.mjs` & `audit-book-qa-portable-audio.mjs` PASS. |
| **RF13** | Create from Existing coverage and completeness | **Automated PASS · Owner Pending (F4)** | F3-B2 (`39a5f43`) role-grouped Adoption with auto-pair preview + strict `Auto-Match` + F3-C/D (`d3f3ec0`, `19fa7ad`); automated `check-f3-voice-profiles.mjs` and `check-a41-c2-browser.mjs` PASS. |
| **RF14** | Active Package selector dark-mode contrast | **Automated PASS · Owner Pending (F4)** | Styled with explicit light/dark surface and contrast tokens in F3-B1/B3 (`f34d232`, `ba8ae54`); owner visual confirmation pending F4. |
| **RF15** | Excess Workspace Audio spacing | **Automated PASS · Owner Pending (F4)** | F3-B3 (`ba8ae54`) Single Audio Authority + F3-B6 (`339f36e`) floating `BookQaSaveStatus` pill removed the empty status void and reduced Package Mode Workspace scroll height (~2,816 px → ~968 px); owner visual acceptance pending F4. |
| **RF16** | Collapsible Global Defaults and concise summary | **Partially Addressed / Open** | Hidden completely when an Audio Package is active via Single Audio Authority (`ba8ae54`). In Standard Mode (no active package), Global Defaults remains rendered expanded; owner confirmation pending F4. |
| **RF17** | Single Audio Authority and mode-aware controls | **Automated PASS · Owner Pending (F4)** | Implemented in F3-B3 (`ba8ae54`) and hardened in F3-C/D (`c9343dc`): 3-tab Studio (`Cast & Playback`, `Packages & Library`, `Export & Backup`), 2-part controls (`Play Recordings \| Browser TTS Only` + `When recording is missing`), and inline `Card & Sentence Exceptions`. |
| **RF18** | Recorded Profile Picker and alternative profile management | **Automated PASS · Owner Pending (F4)** | Implemented in F3-B2 (`39a5f43`) and hardened in F3-C/D (`d3f3ec0`, `19fa7ad`): `Pick Existing` picker, ordered `Alternative Local Recordings (0..8)`, strict same-locale `Auto-Match`, and preserved independent Full profiles. |

---

## Primary References

- [Master Handoff](../../current/PROLINGO_V6_MASTER_HANDOFF.md)
- [F3-B Handoff Report](F3/ProLingo_V6_F3_B_Handoff_Report.md)
- [F3-C/D Independent Integration Report](F3/ProLingo_V6_F3_CD_Independent_Integration_Report.md)
- [Consolidated Owner UAT Handoff](../../uat4/ProLingo_A6_Owner_UAT_Handoff.md)
