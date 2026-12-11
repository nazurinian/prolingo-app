# ProLingo V6 — F6-C4 Verification Report: Audio Control Center Integration & Managed Sample Audition

- **Milestone**: F6-C4 (Audio Control Center Integration & Managed Sample Audition)
- **Baseline HEAD**: `7a73f390bf7b40d0f06b00485c83d8acc76975da` (`test/text-v2-uat`, C3-B-HF1)
- **Verification Environment**: Isolated disposable C2 Book QA IndexedDB libraries (`prolingo_book_d3b_qa_c2_fixture_*`) on loopback `http://127.0.0.1:4173` (`--mode text-uat`, `VITE_ENABLE_TEXT_UAT=true`), mocked `/api/tts` returning `tone-440.mp3` (zero paid calls, zero owner DB access)

---

## 1. Managed Media-Ownership Preflight & Decision

Preflight inspection of `src/App.jsx`, `src/services/playback/playbackRuntimeControlService.js`, `src/services/playback/playbackInteractionService.js`, `src/services/bookQaAudioSessionService.js`, and `src/domain/text/bookPortableAudioDomain.js` confirmed **zero core interface gaps**:

1. **Exact Verified Sample Resolution (No Substitute / No Generation)**:
   - `resolveVerifiedBookProfileSample()` in `src/services/playback/bookSampleAuditionService.js` resolves an exact verified stored recording entry for `(workspace, channel, profileKey)` directly from `connection.audio.getPlaybackReadStamp()` using existing domain helpers (`listBookPortableTargets`, `collectBookPortableReferences`, `getBookRecordedProfileFromDescriptor`, `getBookRecordedProfileKey`) matched against `inventory.byChannel[channel].profiles[i].readySlots`.
   - Prioritizes short `split` sentence clips, then headings, then `full-*` — strictly requiring exact `profileKey` equality. Never substitutes another voice or Browser TTS, and never triggers audio generation.
   - Reads bytes exclusively via `connection.audio.readRuntime(entry, { withUrl: true })`, reusing `connection.audio`'s session-managed Blob URL cache (revoked cleanly on `audio.dispose()`).
2. **Single Managed Ownership & Safe Transport Coexistence**:
   - `createManagedBookSampleAuditionHost()` is owned once at the `App.jsx` root (`bookSampleAuditionHostRef`) and wired directly into Reader transport transitions:
     - **Sample start while Reader is actively playing**: Safely pauses Reader via `pausePlayback({ source: 'sample-audition' })` so Reader transport, exact position, captured playback context, Global Player (`phase: 'paused'`), and MediaSession stay intact and truthful.
     - **No unsafe automatic restoration**: Does not auto-resume Reader inside `<audio>.onended` (which risks mobile autoplay rejection or unexpected audio interruption while auditioning multiple voices). Instead displays a non-competing status strip with an explicit user-gesture **Resume Reader** action.
     - **Reader transport action (`resumePlayback`, `safePlayTransition`, `continueBookPlayback`, `forceStopAll`)**: Synchronously calls `notifyReaderTransportAction()` to stop and detach any active/loading sample before Reader audio starts or resumes.
     - **Cleanup**: Repeated sample selection, Stop, switching areas, switching Books, closing the Control Center, and component unmount synchronously stop the single `<audio>` element, clear event handlers, remove `src`, and call `load()`.
   - **Truthful Global Player / MediaSession**: Sample audition never writes to `playbackContextRef`, `nowPlayingRefs`, or `mediaSessionBindingRef`.

---

## 2. Integration Fixes Discovered & Applied During C4

- **Contextual Navigation & Safe Return (`BookAudioControlCenter.jsx`, `PlayerSettingsArea.jsx`, `AudioDownloadArea.jsx`, `AudioTtsArea.jsx`, `BookQaTransferSection.jsx`)**:
  - Preserved per-area scroll position (`scrollPosByAreaRef`), expanded Player Settings state (`playerUiState`), independent Audio Download batch holder settings (`downloadSnapshot`), and keyboard focus restoration (`pendingFocusRestoreRef`) on contextual return.
  - `Audio Download → Import Audio` now switches `BookQaTransferSection` directly to `Audio Files Only` (`Additive Audio Import`), highlights and scrolls/focuses `[data-book-qa-import-destination="true"]`, and notifies `BookAudioControlCenter` to refresh verified inventory immediately after `importPortable` or `confirmPortableImport`.
  - Added contextual `Download Missing →` to `Player Settings → Local Audio → Voice Combination` roles (in addition to Single Voice) and full representation lists for Preset download routes; prefilled without auto-executing generation.
- **Draft Protection & Runtime Bug Fixes Caught by E2E Verification**:
  - **One-Draft-Per-Book silent-overwrite guard**: `AudioTtsArea` (`Save Copy as Live Preset`) and `AudioDownloadArea` (`Save as Preset`) now check `connection.presetDrafts.get(workspace.uid)` before opening/replacing a null-ID draft, surfacing the unified `Preset Draft Already Open` guard rather than overwriting an open unsaved draft.
  - **`select-system` CAS payload fix (`PlayerSettingsArea.jsx`)**: `handleSelectSystem` now passes `{ system, packageId, source }` as `expected` matching `bookQaPackagePlaybackPreferences.js` so switching to Browser TTS / Local Audio succeeds without `STALE_BOOK_ORDINARY_AUDIO`.
  - **Retained 8-Job Preset Limit (`AudioDownloadArea.jsx`)**: Preset download enforces the core 8-job maximum upfront with a live selection counter (`Selected: X / 8 max presets per batch`), disables checking a 9th preset with clear guidance, and keeps core capacity unchanged.
  - **Discarded contextual draft restoration**: Confirming `Discard & Continue` when leaving a dirty Download draft without saved holders now cleanly returns `Audio Download` to the `Available Local Audio` landing on next visit.

---

## 3. Focused Verification Results

All automated live-browser suites executed against Vite `--mode text-uat` (`VITE_ENABLE_TEXT_UAT=true`) on `http://127.0.0.1:4173`:

| Suite | Command | Result | Coverage |
| --- | --- | --- | --- |
| **F6-C4** | `scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c4` | **PASS** | All 11 Section E criteria (contextual nav & return focus/scroll, unsaved draft & one-draft guards, EN/ID inventory consistency, download + portable import discovery, exact verified sample playback, switching/Stop/cleanup, zero overlap with Reader, truthful Global Player & safe pause/Resume Reader, missing/unavailable disabled sample states, retained 8-job Preset limit, Desktop 1440×900 & Mobile 390×844 zero overflow) |
| **F6-C3-B Regression** | `scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c3-b` | **PASS** | B7-01 through B7-16 + desktop & mobile layout checks |
| **F6-C3-B-HF1 Regression** | `scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c3-b-hf1` | **PASS** | 4 Single holders, 55 bilingual cast jobs, receipt-safe cancel/retry, exact scoped Full & Preset downloads |
| **F6-C2-HF1 Regression** | `scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c2-hf1` | **PASS** | Independent languages, exact contextual composition, hierarchical drafts & atomic override review |
| **ESLint (C4 files)** | `npx eslint src/services/playback/bookSampleAuditionService.js src/components/text/book/audioControlCenter/*.jsx` | **PASS** | 0 errors, 0 warnings |
| **Vite Normal & UAT Builds** | `vite build --outDir $TEMP/...` & `VITE_ENABLE_TEXT_UAT=true vite build --mode text-uat --outDir $TEMP/...` | **PASS** | Clean builds (`2075 modules`), zero `dist/` pollution |

---

## 4. Visual Evidence (Desktop 1440×900 & Mobile 390×844)

1. **Available Local Audio — Verified Sample Playing + Safe Reader Paused Banner (Desktop)**
   ![Available Local Audio Sample Playing](screenshots/01-desktop-available-local-sample-playing.png)
2. **Player Settings — Local Audio Single Voice Selectors with Sample & Download Missing (Desktop)**
   ![Player Settings Local Audio Sample Selectors](screenshots/02-desktop-player-local-sample-selectors.png)
3. **Shared Contextual Preset Editor — Verified Sample Enabled (EN) vs Undownloaded Sample Disabled (ID) (Desktop)**
   ![Shared Preset Editor Sample States](screenshots/03-desktop-preset-editor-sample-states.png)
4. **Audio Download → Import Audio — Contextual Arrival Directly at Additive Audio Import (Desktop)**
   ![Import Contextual Arrival](screenshots/04-desktop-import-contextual-arrival.png)
5. **Audio Download → Preset — Retained 8-Job Limit Guidance (Desktop)**
   ![Preset 8-Job Limit](screenshots/05-desktop-preset-8-job-limit.png)
6. **Mobile 390×844 — Available Local Audio & Sample Control (Zero Overflow)**
   ![Mobile Available Local Audio](screenshots/06-mobile-390-available-local-sample.png)
7. **Mobile 390×844 — Player Settings (Zero Overflow)**
   ![Mobile Player Settings](screenshots/07-mobile-390-player-local-sample.png)

---

## 5. Remaining Limitations & Scope Boundaries

- **Local Fixture Qualification Only**: All verification used headless Chromium/Edge on desktop Windows with mocked `/api/tts` MP3 bytes and emulated `390×844` mobile viewports. Real-device Android/iOS browser audio-focus behavior, live paid Edge TTS endpoints, and physical device MediaSession notification controls remain for live device QA / F6-D.
- **Core Preset Batch Limit Retained**: Preset download remains capped at 8 presets per batch per C2/C3-B-HF1 core bounds; UI guides users cleanly to run additional presets in a second batch.
- **Visual Polish Deferred**: Broader visual refinement remains scoped to F6-D per milestone boundary.
