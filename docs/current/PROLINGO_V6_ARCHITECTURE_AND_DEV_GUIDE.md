# ProLingo V6 — Architecture & Development Guide

**Last Updated:** 2026-12-08
**Current integration:** Use the [R1-C architecture audit](../milestones/book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#storage-and-writer-boundaries) for the normal Book startup, writer lease and recovery boundaries. The routing map below includes historical QA paths.

**Supplements:** [v5.11.6 Modularization Guide](../architecture/START_HERE_PROLINGO_ARCHITECTURE_GUIDE.md) and [Source Module Index](../architecture/PROLINGO_SOURCE_MODULE_INDEX.csv)

---

## 1. Layering & Ownership Boundaries

ProLingo maintains a strict unidirectional separation across both **Table** and **Book (Structured Text)** environments:

| Layer | Directory | Responsibility | Rules |
| :--- | :--- | :--- | :--- |
| **App Orchestrator** | `src/App.jsx`, `src/hooks/` | Top-level wiring, active session/playback authority, modal triggers | Keep thin; never duplicate domain rules or IndexedDB logic in JSX. |
| **Pure Domain** | `src/domain/text/`, `src/domain/audio/`, `src/domain/playback/`, `src/domain/dataset/` | Pure deterministic decisions: recipe validation, RF fingerprinting, coverage planning, slot resolution, transfer manifests, reader cursors | **Zero** `fetch`, IndexedDB, `localStorage`, `Audio`, or `SpeechSynthesis` side effects. |
| **Services** | `src/services/bookQaSessionService.js`, `src/services/bookQaAudioSessionService.js`, `src/services/textDataManagementSession.js`, `src/services/audio/`, `src/services/persistence/` | Side effects & transactions: IndexedDB v2 read/write, Web Locks, Edge synthesis calls, WAV composition, ZIP packaging, preference storage | Enforce revision fences, `AbortSignal`, and verified readback (`staging.read`). |
| **Book UI** | `src/components/text/book/`, `src/components/text/BookPlaybackSettings.jsx`, `src/components/text/TextStructuredPlayer.jsx` | Audio Control Center (3 tabs), Quick Audio, Exact Profile Picker, Generate Modal, Sidebar, Player Settings | Read state via props/hooks; commit package updates via `session.dispatch` or `packages.updatePlayback`. |
| **Reader Presentation** | `src/components/text/presentation/` | Shared Reader with `Full Structured` / `Full Clear`, `Card`, 3D `Focus` (`Swiper 14.4.0`), `Segment` & `SharedSegmentStudyBox` | Preserve `data-book-heading-visibility` (RF06), touch/wheel separation, and Reading Width tokens. |
| **Backend / API** | `server.js`, `server/`, `api/` | Local Express proxy (`:3001`) + Vercel serverless functions (`/api/tts`, `/api/health`, `/api/gemini-*`) | Preserve `server/edgeTtsService.js` `A6-HF3` stream-truncation & abort draining guarantees. |

---

## 2. V6 Book Source Routing Map ("To Change X, Open Y")

| Area / Task | Start Here | Related Files |
| :--- | :--- | :--- |
| **Book Reader Toolbar, `Classic \| Shared`, Player Settings** | `src/components/text/TextStructuredPlayer.jsx` | `src/components/text/BookPlaybackSettings.jsx`, `src/components/text/presentation/SharedBilingualLayoutToolbar.jsx`, `src/components/text/presentation/TextMainReaderControl.jsx` |
| **Full / Card / 3D Focus / Segment Readers & Study Box** | `src/components/text/presentation/UnifiedStructuredReader.jsx` | `SharedFocusCarousel.jsx`, `SharedMixedWorkspaceReader.jsx`, `SharedParagraphCardReader.jsx`, `SharedConversationReader.jsx`, `SharedSegmentStudyBox.jsx` |
| **Audio Control Center Shell & 3 Tabs** | `src/components/text/book/BookQaAudioStudio.jsx` | `BookQaSaveStatus.jsx`, `BookQaQuickAudio.jsx`, `BookQaQuickAudioPopover.jsx`, `BookQaSidebar.jsx` |
| **Cast & Playback (Single Authority & Inline Exceptions)** | `src/components/text/book/BookQaWorkspaceAudioSection.jsx` | `BookQaPackageWorkspacePanel.jsx`, `BookQaCardsAudioSection.jsx`, `BookQaBilingualColumns.jsx` |
| **Packages & Library (CRUD, Role Tabs, Alternatives, Adoption)** | `src/components/text/book/BookQaPackagesPanel.jsx` | `BookQaExactProfilePicker.jsx`, `BookQaAudioLibrarySection.jsx`, `bookQaAudioUiUtils.js` |
| **Auto-Match Installed Browser Voices** | `src/components/text/book/bookQaAudioUiUtils.js` | `src/domain/text/bookQaAudioPackageDomain.js`, `src/services/bookQaAudioSessionService.js` |
| **Generate Audio Modal (Auto-Preview & Batch Variants)** | `src/components/text/book/BookQaGenerateModal.jsx` | `src/services/audio/bookQaGenerateMissingService.js`, `src/services/bookQaAudioSessionService.js` |
| **Export & Backup (Portable ZIP & Package Listening ZIP)** | `src/components/text/book/BookQaTransferSection.jsx` | `src/services/audio/bookNormalAudioService.js`, `src/services/audio/bookPortableAudioService.js`, `src/domain/text/bookPortablePackageDomain.js` |
| **Package Domain, Resolver & Validation** | `src/domain/text/bookQaAudioPackageDomain.js` | `bookQaRecordedProfileDomain.js`, `bookQaBodyAudioDomain.js`, `bookQaHeadingAudioDomain.js` |
| **Cross-Tab Package Playback Preferences (Web Locks)** | `src/services/persistence/bookQaPackagePlaybackPreferences.js` | `src/App.jsx` (owner-bound playback authority), `src/services/bookQaSessionService.js` |
| **Runtime Full Unit Composition & Playback** | `src/services/audio/bookQaUnitPlaybackService.js` | `src/services/audio/bookQaUnitCompositionCache.js`, `src/services/audio/textStructuredFullAudioExportService.js` |
| **Local Backend & Vercel TTS Endpoints** | `server.js`, `server/edgeTtsService.js` | `api/tts.js`, `api/health.js`, `api/gemini-tts.js`, `vite.config.js` |
| **Isolated UAT Build Gate & Release Audit** | `scripts/text-uat-config.mjs` | `vercel.json`, `scripts/audit-text-uat-release.mjs` |
