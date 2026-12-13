# ProLingo

Bilingual (**English ↔ Indonesian**) language-learning web application combining high-density **Vocabulary & Table Study** with a **Structured Book Environment** for paragraph, conversation, and mixed bilingual reading and multi-voice audio playback.

---

## Learning Environments

| Environment | Scope | Status |
| :--- | :--- | :--- |
| **Table (Vocabulary Study)** | Interactive vocabulary tables backed by CSV multi-source layers (`MAIN`, `SENTENCE`, `EXP`), `VOCAB_ID` identity, Memory Mode, spaced playback sequences, and batch AI Voice audio generation. | **Production Stable (`main`)** (historical pre-V6 tag `v5.14.17`) |
| **Book (Structured Text V2)** | English–Indonesian Paragraph, Conversation and Mixed Workspaces with the Shared Reader, Browser TTS, Local Audio, named Presets, transfers and full Book database backup. | Integrated on `v6-beta`. R1-A through R1-C and Neon pre-Stable polish completed locally. |
| **Legacy** | Placeholder for the earlier line-based pronunciation workflow. Existing Legacy archives remain preserved. | Coming soon on `v6-beta`. |

---

## Landing, Navigation & Startup Preferences

- **Landing Experience:** Presents **Table** and **Book** as primary learning environments alongside a **Legacy (Coming soon)** status card, official ProLingo brand artwork, and provider-neutral AI Voice & Browser TTS positioning. Starter Books remain optional and subject to Owner approval.
- **Consistent Shell Navigation:** Accessible **Home** navigation (AppBar brand control on desktop, overflow menu on mobile) and unified **Theme** controls (`Light`, `Auto`, `Dark`) are available across Table, Book, and Legacy.
- **Startup Preferences:** Configurable on Landing and inside Table/Book System settings (`prolingo:startup-preferences:v1`):
  - **Landing Page** *(default)*
  - **Smart Resume** — opens Landing on first visit or after 7 days of inactivity; otherwise resumes the last supported environment
  - **Always open Table**
  - **Always open Book**
  - **Last Environment** — resumes the last supported environment (Table or Book)
- **Brand & Search Indexing Safeguards:** Normal builds use the official ProLingo SVG/PNG artwork across Landing, AppBar, favicon, PWA manifest, and MediaSession while preserving isolated UAT artwork strictly on `--mode text-uat`. Non-production (Beta/Preview/UAT) builds automatically emit `noindex, nofollow, noarchive` and `Disallow: /` in `robots.txt` so search indexing stays restricted to Production `main`.

---

## Branching & Environments

| Environment / Domain | Branch | Verification Status | Purpose & Version Evidence |
| :--- | :--- | :--- | :--- |
| **Production** ([prolingo.web.id](https://prolingo.web.id)) | `main` | Configured (live deployment not independently re-audited in F3-E) | Production Stable channel serving canonical v1 data; unaffected by isolated Book QA work. `main`'s `package.json` reports `0.0.0`; historical pre-V6 Git tag is `v5.14.17` (do not infer live version from `0.0.0` alone). |
| **Beta Staging** ([beta.prolingo.web.id](https://beta.prolingo.web.id)) | `v6-beta` | Configured (live deployment not independently re-audited in F3-E) | Active V6 integration staging branch prior to production promotion. |
| **Isolated Book QA UAT** ([text-uat.prolingo.web.id](https://text-uat.prolingo.web.id)) | `test/text-v2-uat` | Preview config verified in UAT-2 records | Isolated Book QA UAT (`6.0.3-beta.9-uat.2`). Vercel Preview build (`npm run build:uat` → `dist-uat/`) guarded by `scripts/text-uat-config.mjs` and `vercel.json`. Canonical schema stays v1; Book QA uses opt-in isolated schema v2. |
| **Historical snapshot** | `archive/full-history-main-20261114` | Preserved Git tag | Historical reference. |

---

## Current Authoritative Documentation

[ProLingo V6 user guides](docs/user/README.md) cover the current Beta candidate, including data formats, templates, AI prompts and Book recovery. The [Pre-Stable Release Contract](docs/current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) records current gates and supersedes older milestone status.

Start here for active project state, architecture, and the next authorized phase:

1. **[Master Roadmap](docs/current/PROLINGO_V6_MASTER_ROADMAP.md)** — Accepted milestones, the Neon queue, R2 recovery-build qualification and Stable gates.
2. **[Master Handoff](docs/current/PROLINGO_V6_MASTER_HANDOFF.md)** — Official workspace, accepted implementation, protected boundaries and the path through Neon to R2.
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
- **Client Storage:** Browser-local Table storage and canonical Book V2 IndexedDB on Beta, with route-fenced Book writes and scoped playback preferences

---

## Local Setup & Commands

Open the original `prolingo-app` worktree on `v6-beta` for active development. The separate `prolingo-p12-integration-qa` worktree keeps isolated UAT configuration. [Workspace instructions](AGENTS.md)

### 1. Install & Start Local AI Voice Proxy
```powershell
npm install
npm run server
```
*Local Express AI Voice / TTS proxy listens on **`http://127.0.0.1:3001`** (proxied from Vite `/api`).*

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
