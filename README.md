# ProLingo

Bilingual (**English ↔ Indonesian**) language-learning web application combining high-density **Vocabulary & Table Study** with a **Structured Book Environment** for paragraph, conversation, and mixed bilingual reading and multi-voice audio playback.

---

## Learning Environments

| Environment | Scope | Status |
| :--- | :--- | :--- |
| **Table (Vocabulary Study)** | Interactive vocabulary tables backed by CSV multi-source layers (`MAIN`, `SENTENCE`, `EXP`), `VOCAB_ID` identity, Memory Mode, spaced playback sequences, and batch Edge/Gemini audio generation. | **Production Stable (`main`)** (historical pre-V6 tag `v5.14.17`) |
| **Book (Structured Text V2)** | Collection → Workspace → Card → Section/Turn → Sentence hierarchy across **Paragraph**, **Conversation**, and **Mixed** Workspaces; `Classic` & `Shared` bilingual readers (`Full Structured`, `Full Clear`, `Card`, 3D `Focus`, `Segment`); named **Audio Packages**; Browser TTS + Edge TTS rendering; Portable & Listening ZIP export. | **Isolated Book QA UAT (`test/text-v2-uat`)** — Engineering **PASS (F3-C/D `80b0448` + F4-HF1 `f1dc3fa`, GO in F4-HF1-D)**; ready for **F4 Desktop Functional Acceptance**, followed by **F5-A Desktop UI/UX**, **F5-B Mobile UI/UX**, and **F6 Final Corrections, Acceptance & UI Freeze**. Physical Android functional qualification and canonical V2 rehearsal/activation (**R0–R3**) remain **NO-GO**. |
| **Legacy Text** | Original freeform text view retained for non-destructive backward compatibility during V2 transition. | **Preserved** |

---

## Branching & Environments

| Environment / Domain | Branch | Verification Status | Purpose & Version Evidence |
| :--- | :--- | :--- | :--- |
| **Production** ([prolingo.web.id](https://prolingo.web.id)) | `main` | Configured (live deployment not independently re-audited in F3-E) | Production Stable channel serving canonical v1 data; unaffected by isolated Book QA work. `main`'s `package.json` reports `0.0.0`; historical pre-V6 Git tag is `v5.14.17` (do not infer live version from `0.0.0` alone). |
| **Beta Staging** ([beta.prolingo.web.id](https://beta.prolingo.web.id)) | `v6-beta` | Configured (live deployment not independently re-audited in F3-E) | Active V6 integration staging branch prior to production promotion. |
| **Isolated Book QA UAT** ([text-uat.prolingo.web.id](https://text-uat.prolingo.web.id)) | `test/text-v2-uat` | Preview config verified in UAT-2 records | Isolated Book QA UAT (`6.0.3-beta.9-uat.2`). Vercel Preview build (`npm run build:uat` → `dist-uat/`) guarded by `scripts/text-uat-config.mjs` and `vercel.json`. Canonical schema stays v1; Book QA uses opt-in isolated schema v2. |
| **Legacy Snapshot** | `archive/full-history-main` | Local/remote Git branch | Immutable historical 84-commit baseline. |

---

## Current Authoritative Documentation

Start here for active project state, architecture, and the next authorized phase:

1. **[Master Roadmap](docs/current/PROLINGO_V6_MASTER_ROADMAP.md)** — Completed milestones, distinct F4–F6 & R0–R3 release gates, canonical activation requirements, and Post-Stable tracks.
2. **[Master Handoff](docs/current/PROLINGO_V6_MASTER_HANDOFF.md)** — Practical onboarding entry point, active engineering checkpoint (`f1dc3fa`, F4-HF1 / F4-HF1-D GO for F4), D1–D5 & F4-HF1 outcomes, Owner RF01–RF18 ledger link, protected invariants, and F4 / F5-A / F5-B / F6 checks.
3. **[Book Data & Audio Contract](docs/current/PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md)** — Governing rules and **Precedence Map** for Book hierarchy, Audio Packages, Single Audio Authority, and Transfer.
4. **[Architecture & Dev Guide](docs/current/PROLINGO_V6_ARCHITECTURE_AND_DEV_GUIDE.md)** — V6 Book + Table layering and source routing map.
5. **[Development Workflow](docs/current/PROLINGO_DEVELOPMENT_WORKFLOW.md)** — Engineering standards, milestone review discipline, explicit release gates, and documentation maintenance rules.

---

## Documentation Folder Map

- [`docs/README.md`](docs/README.md) — Full documentation index and precedence guide.
- [`docs/current/`](docs/current/) — Authoritative roadmap, handoff, Book contract, architecture guide, and workflow.
- [`docs/architecture/`](docs/architecture/) — Preserved v5.11.6 modularization guide, source index CSV, function wiring audit, and Structured Text UX audit.
- [`docs/milestones/`](docs/milestones/) — Milestone records (`P9/`–`P15/` and `book/A1/`–`book/A4/`, `book/F1/`–`book/F4/`).
- [`docs/uat4/`](docs/uat4/) & [`docs/qa/`](docs/qa/) — Preserved UAT4 manual test packs, reference fixtures, owner handoff, and visual baselines.
- [`docs/deployment/`](docs/deployment/) — Isolated `text-uat` Vercel deployment guide and UAT-2 release verification.
- [`docs/releases/`](docs/releases/) — Release status and gated V6 Stable tracker.
- [`docs/archive/`](docs/archive/) — Superseded internal audits and historical triage notes.

---

## Book Environment Capabilities

- **Bilingual Reading & Playback:** EN-Only, ID-Only, `EN–ID`, `ID–EN` interlinear/parallel modes, Comfortable vs. Fit Container width, Notebook guide lines, Segment Study Box, and desktop/mobile 3D Focus carousel (`Swiper 14.4.0`).
- **Single Audio Authority & Audio Packages:** Reusable named Workspace voice casts (`bookAudioPackagesV1`) with `Pick Existing`, ordered `Alternative Local Recordings`, strict `Auto-Match Installed Browser Voices`, inline `Follow Browser TTS` capture, and inline `Card & Sentence Exceptions`.
- **Automatic Preview Generation:** Debounced preview with revision/coverage fences, `Split Sentences` default, multi-variant batch jobs (1..8), and explicit confirmation.
- **Portable & Listening Export:** Two-intent **Export & Backup** (`Back Up & Share for ProLingo` Portable ZIP with `prolingo-book-audio-packages.json` + `Export for Phone, Car & Music Players` Package-aware Listening ZIP with `1×` Full Section/Turn WAV composition).

---

## Technology Stack

- **Frontend:** React 19, Vite 7, Tailwind CSS 3, Lucide React, Swiper 14.4.0
- **Backend / TTS Proxy:** Node.js (24.x; tested `24.11.1`), Express 5, `msedge-tts`, `cors`, plus Vercel serverless API functions (`api/tts.js`, `api/health.js`, `api/gemini-*.js`)
- **Client Storage:** Browser IndexedDB (canonical v1; isolated Book QA v2) + Web-Locked scoped device preferences

---

## Local Setup & Commands

### 1. Install & Start Local TTS Proxy
```powershell
npm install
npm run server
```
*Local Express TTS/Gemini proxy listens on **`http://127.0.0.1:3001`** (proxied from Vite `/api`).*

### 2. Start Frontend
```powershell
# Normal dev (stable-test mode, HMR disabled for mobile/background stability)
npm run dev

# Active editing with Hot Module Replacement
npm run dev:hmr

# Isolated Book QA UAT mode (on test/text-v2-uat only)
$env:VITE_ENABLE_TEXT_UAT = 'true'
npx vite --mode text-uat --host 127.0.0.1 --port 5173 --strictPort
```

### 3. Build & Lint
```powershell
npm run build        # Standard production build -> dist/ (Book QA excluded)
npm run build:uat    # Isolated UAT build -> dist-uat/ (requires VITE_ENABLE_TEXT_UAT=true on test/text-v2-uat)
npm run preview      # Preview production build
npm run lint         # ESLint checks
```

---

## Protected System & Release Rules

- **Do not activate canonical V2 or deploy/push without explicit owner approval.**
- **Preserve schema isolation:** Canonical Text/Table stays v1; Book QA stays opt-in v2.
- **Never edit/delete stored audio bytes or bypass `RF` / `1×` Unit WAV / `server/edgeTtsService.js` stream-safety invariants.**

---

## License

Private repository and application. All rights reserved.
