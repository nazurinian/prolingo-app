# ProLingo V6 — F6-C3-B Runtime UI Implementation & Verification Report

| Field | Value |
| --- | --- |
| **Authoring Agent** | Antigravity (Gemini 4 Neon) |
| **Date** | 2026-12-09 |
| **Repository / Branch** | `nazurinian/prolingo-app` · `test/text-v2-uat` |
| **Starting HEAD** | `c504581df304e95ba1260b384d057ef72dbf1720` |
| **Governing Contracts** | [F6-B7 Owner Audio Download & UI Contract](../PROLINGO_V6_F6_B7_OWNER_AUDIO_DOWNLOAD_AND_UI_CONTRACT.md) · [F6-B6 + HF1 Amendment](../PROLINGO_V6_F6_B6_FINAL_AUDIO_UX_AND_ENGINEERING_CONTRACT.md) · [F6-C2 + HF1 Handoff](../PROLINGO_V6_F6_C2_NEON_HANDOFF.md) |
| **Gate Status** | **F6-C3-B Complete** — ready for C4 / C5 review. No push, no canonical migration, no paid calls, no deployment. |

---

## 1. B7 Section 8 Focused Interface Preflight Summary

Preflight inspected the actual C2-HF1 (`cded56e`) service implementations prior to wiring:

1. **1–4 Independent Holder Configurations → One Direct Preview/Confirm (`bookQaPresetDownloadService.js`, `bookQaAudioSessionService.js:488`):**
   - **Single Voice (1–4 batches):** Supported losslessly in one `presetDownloads.previewDirect` call (max 4 jobs ≤ 8).
   - **Voice Combination:** Independent casts map cleanly without Cartesian cross-product (`B7-06` 2-cast verified). Roles sharing the exact same `(channel, profile)` inside one holder are consolidated into one `scope.selected` job.
   - **Documented Core Ceiling (For Codex if expanded later):** `bookQaAudioSessionService.js:488` enforces `requests.length <= 8` (`INVALID_AUDIO_PLAN: Approve between one and eight generation jobs`). If a user configures 3–4 Voice Combination batches with >8 distinct `(role, profile)` pairs in a single run, the UI surfaces an honest actionable message advising splitting into two runs or consolidating shared role voices rather than inventing a parallel executor.
2. **Verified Catalog Exact-Profile Eligibility (`bookQaSessionService.js:173`, `bookQaAudioCoverageService.js`):**
   - `presetAudio.verifyInventory` + `resolveBookRecordedProfile` / `getBookRecordedProfileKey` provide exact canonical profile matching across Split, Full Paragraph, Title, Headings, and distinct render rate/pitch variants.
3. **Canonical Duplicate Detection (`bookQaRecordedProfileDomain.js`):**
   - Exact normalized profile key cleanly enforces B7 §5.1 duplicate rules across batches (same language/profile for Single; same language/role/profile for Combination; distinct pitch/rate and other roles permitted).
4. **Contextual Routes & Draft-to-Preset (`bookQaPresetNavigationService.js`, `bookQaDirectPresetRecipeService.js`):**
   - C2-HF1 `describeNavigation` (single & multi-profile requirements), `previewContext`, `draftFromDirect` (preserving uniform bases vs exact scoped exceptions), and `previewRoleOverride`/`applyRoleOverride` are all present and wired.

---

## 2. Architecture & Runtime Files Delivered

Mounted inside `BookQaAudioStudio.jsx` when connected to an isolated C2/HF1 Book QA library (`connection.presetAudio && connection.presetDrafts && connection.presetPlayback && connection.presetDownloads`), preserving the untouched legacy Studio for historical `prolingo_text_library_d3b_qa_*` libraries and preserving accepted F6-A Reader, Global Player, and Book Data layouts.

- `src/components/text/book/audioControlCenter/BookAudioControlCenter.jsx` — 4 top-level areas ONLY (`Player Settings`, `Audio TTS`, `Audio Download`, `Audio Import & Export`), single coalesced `verifyInventory` loader, contextual return banners, unsaved leave & one-draft-per-Book guards, and Shared Contextual Preset Editor host.
- `src/components/text/book/audioControlCenter/PlayerSettingsArea.jsx` — Simplified 2-subview hub (`Playback System & Presets` + `Playback Behaviour`), 3 independently expandable system cards (`Browser TTS`, `Local Audio` manual Single/Combination + explicit fallback toggles, `Preset` list/CRUD/activation/V2 role override/V1 legacy compatibility).
- `src/components/text/book/audioControlCenter/AudioTtsArea.jsx` — Retained accepted C3-A Audio TTS overview, truthful engine grouping, independent durable Single/Combination banks, clickable role overview → lower editor, live speed/pitch, preserved unavailable voice identities, and contextual Preset access.
- `src/components/text/book/audioControlCenter/AudioDownloadArea.jsx` — Strict B7 workflow: `Available Local Audio` landing (EN/ID read-only tabs, `Download Audio` & `Import Audio` actions, hidden download form until explicit trigger) → `Default` (1–4 `+/-` stepper, `Batch 1`–`Batch 4` tabs, ONE shared editor, blank initial state, dynamic EN/ID checkboxes, Single Voice & Voice Combination, `Save Configuration`, unified bottom `Download Summary`, verified Preview/Confirm/Cancel/Retry, explicit `Save as Preset`) and `Preset` (multi-select saved presets, independent EN/ID, live-only informational exclusion).
- `src/components/text/book/audioControlCenter/CompactVoiceDropdown.jsx` — B7 §5 accessible two-column custom listbox (voice name left, green `Ready` or `Batch N` right only when disabled; zero numeric clutter or progress bars; keyboard & outside-click support).
- `src/components/text/book/audioControlCenter/DownloadTargetTree.jsx` — B7 §4.3 hierarchical Book target selector (`Main Title`, `Headings`, `Narrator`, `Speakers` → `Card` → `Section/Turn` → `Sentence`), stable IDs/UIDs, indeterminate parent state, green non-selectable `Ready` leaves, expand without selection side effects.
- `src/components/text/book/audioControlCenter/SharedPresetEditorModal.jsx` — Single Shared Contextual Preset Editor wired to `connection.presetDrafts` (`First Save`, `Update`, `Save As New`, `Discard`, inferred source type, `unassignedPolicy`).
- `src/components/text/book/audioControlCenter/audioControlCenterUtils.js` — Canonical profile key projection, B7 duplicate detector, exact-profile readiness evaluation, target hierarchy builder, holder validation, and `previewDirect` compiler.
- `src/components/text/book/BookQaAudioStudio.jsx` & `src/App.jsx` — Minimal integration wiring (`onUpdatePlaybackBehaviour` prop passed to Studio).

---

## 3. Focused Verification Results (Isolated Book QA + Local Fixtures)

Environment: Isolated disposable Book QA database (`prolingo_book_d3b_qa_c2_fixture_*`) on loopback `http://127.0.0.1:4173` (`VITE_ENABLE_TEXT_UAT=true`), headless Microsoft Edge (`1440×900` Desktop & `390×844` Mobile), mocked `/api/tts` returning local `tone-440.mp3` (**0 paid API calls, 0 owner DB access**).

| Check / Suite | Result | Coverage |
| --- | --- | --- |
| `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c3-b` | **PASS** | `B7-01`..`B7-16`: empty landing + EN/ID read-only + Import shortcut, 1–4 stepper + blank init, independent EN/ID channels, 3-batch Single Voice combined download & commit, two-column dropdown (`Ready` & `Batch 1`/`Batch 2` reverse check), `Full Paragraph` & `+5 Hz` unlock, 2-cast Voice Combination (zero cross-product, same-role dup blocked, other-role allowed, partial role selection without filling Narrator), mid-flight Cancel recovery, Save Holder as Preset → Shared Preset Editor (human speaker names, zero `SPK_*` IDs), Player Settings independent expansion, Audio TTS, Mobile `390×844` zero overflow |
| `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c2-hf1` | **PASS** | C2-HF1 regression check (independent languages, contextual routes, hierarchical drafts, atomic role overrides) |
| `npx eslint "src/components/text/book/audioControlCenter" "src/components/text/book/BookQaAudioStudio.jsx"` | **PASS** | 0 errors, 0 warnings |
| Disposable normal build (`vite build --outDir $TEMP/...`) | **PASS** | Clean bundle |
| Disposable gated UAT build (`VITE_ENABLE_TEXT_UAT=true vite build --mode text-uat --outDir $TEMP/...`) | **PASS** | Clean UAT bundle |

---

## 4. Runtime Screenshots (Isolated Book QA — Desktop `1440×900` & Mobile `390×844`)

| Desktop: Player Settings Hub | Desktop: B7 Two-Column Dropdown (`Batch 1` Disabled) |
| :---: | :---: |
| ![Player Settings](./screenshots/01-desktop-player-settings.png) | ![Dropdown Duplicate](./screenshots/03-desktop-b7-dropdown-duplicate.png) |

| Desktop: 3-Batch Single Voice & Target Tree | Desktop: Populated Available Local Audio (`EN 2 / ID 1`) |
| :---: | :---: |
| ![3-Batch Single Voice](./screenshots/04-desktop-b7-single-3batches-summary.png) | ![Populated Landing](./screenshots/05-desktop-download-landing-populated.png) |

| Desktop: Shared Contextual Preset Editor | Desktop: Audio TTS Area |
| :---: | :---: |
| ![Shared Preset Editor](./screenshots/06-desktop-shared-preset-editor.png) | ![Audio TTS](./screenshots/07-desktop-audio-tts.png) |

| Mobile `390×844`: Player Settings | Mobile `390×844`: Audio Download Landing |
| :---: | :---: |
| ![Mobile Player](./screenshots/08-mobile-390-player-settings.png) | ![Mobile Download](./screenshots/09-mobile-390-audio-download.png) |

---

## 5. Remaining Gates & Known Scope Boundaries

- **Core 8-job ceiling (`bookQaAudioSessionService.js:488`):** Single Voice (1–4 batches) and typical 2-cast Voice Combination batches fit well within 8 jobs; if the owner requires 3–4 full 5-role Combination batches (>8 distinct `(role, profile)` pairs) in one combined run, Codex can raise/chunk `previewGeneration` in a focused core follow-up.
- **Managed Sample Audition (`C4 Gate`):** Intentionally excluded from C3-B per B6/B7 until C4's managed-media ownership contract.
- **Physical Android, live Edge provider, and MediaSession qualification (`R2 Gate`):** Outside local loopback fixture evidence.

## 6. F6-C3-B-HF1 batch capacity and scope verification

The B7 Default holder workflow now supports one to four complete configurations in a single preview and confirmation. The private holder entry allows up to 2,048 expanded planner jobs. It separately caps captured targets and inputs, and planned rows, at 16,384 each. Planned rows include composition prerequisites and repeated rows across jobs. Large exact selections are divided into groups of up to 256 owners. The existing executor retains one approval, exact fingerprint reuse, receipt-based revalidation and cancellation across those groups. Each commit retains the existing 32-item and 64 MiB transaction ceilings. Legacy and Preset batch entry points retain their existing eight-job bound.

- Direct Full Conversation is selectable separately from Split. Single Voice uses its chosen channel profile for each authored input. Combination uses each speaker’s chosen channel profile in authored order. The executor verifies prerequisites before committing a Full asset. A Split Sentence selection remains exact.
- Preset download supports All Missing or explicit selection in the existing tree. A linked preview retains the Book, saved revision, channel and exact scope until the user explicitly chooses All. A B7-generated preset retains the chosen holder’s representations and Selected target identities by language. Full Conversation Split prerequisites stay attached to their composition request. The optional V2 scope is preserved and remapped in Portable Package recipes, and requires an HF1-aware reader. The existing recipe size and exception limits still apply to saving a preset.
- The local Edge capacity fixture exercised four Single holders and four bilingual Combination holders expanding to 55 jobs. It checked exact casts and one-Sentence selection, verified reuse and cross-holder fingerprint deduplication, cancellation after committed work, missing-only retry, inventory refresh, one-Full-Card scope, portable remapping, stale approval and bounded requests. The C3-B and C2-HF1 fixtures reuse mocked synthesis with disposable libraries.
