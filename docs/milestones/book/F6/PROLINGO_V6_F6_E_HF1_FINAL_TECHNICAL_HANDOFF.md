# ProLingo V6 F6-E-HF1 technical handoff

10 December 2026 · `nazurinian/prolingo-app` · `test/text-v2-uat` · `prolingo-p12-integration-qa`

**GO for final F6-E Owner retest in isolated Book QA.** Desktop natural-use acceptance, including cancellation of the real Windows file picker, remains with the owner. UI Freeze, migration, canonical activation and Stable remain gated. Automated verification used disposable C2 and legacy fixture libraries, mock speech catalogs and local MP3 responses. Physical Android and live-provider qualification remain R2 work.

## Delivery and changed files

The clean branch fast-forwarded to the required contract commit `d5680536f6146e063e8fda8c2726f490c0eac27b`. All delivery commits are local.

| Group | Full commit SHA | Changed-file manifest |
| --- | --- | --- |
| HF1-A · E01, E07, E08 | `142170b0a8cb11723056fd42216e40d2c26b808c` | `src/App.jsx`, `src/components/text/book/audioControlCenter/{AudioTtsArea,PlayerSettingsArea,SharedPresetEditorModal}.jsx`, `src/components/text/presentation/BookPlaybackInfo.jsx`, `src/domain/text/{bookPlaybackDomain,bookQaOrdinaryPlaybackDomain,bookQaPresetPlaybackDomain}.js`, `src/services/audio/bookQaBodyAudioService.js`, `src/services/bookQaPresetPlaybackService.js`, `src/services/playback/textStructuredPlaybackSessionService.js`, `scripts/fixtures/book-qa/{check-a41-c2-browser,check-f6-e-hf1-a}.mjs`. |
| HF1-B · E02–E06 | `a79c6dec5a5690cb84e43a6296c303c36f7ded9d` | `src/components/text/book/audioControlCenter/{AudioDownloadArea,BookAudioControlCenter,DownloadTargetTree}.jsx`, `src/services/audio/{bookQaAudioCoverageService,bookQaGenerateMissingService}.js`, `src/services/{bookQaAudioSessionService,bookQaPresetDownloadService,bookQaSessionService}.js`, `scripts/fixtures/book-qa/{check-a41-c2-browser,check-f6-e-hf1-b}.mjs`. |
| HF1-C · E09 and integration | `a6101df2646ae44904e6bb88fd371ef095124800` | `src/App.jsx`, `src/components/text/TextStructuredPlayer.jsx`, `src/components/text/book/{BookQaQuickAudio,BookQaSidebar}.jsx`, `src/components/text/book/audioControlCenter/{BookPlaybackSystemControls,PlayerSettingsArea}.jsx`, `src/components/text/presentation/BookPlaybackInfo.jsx`, `src/domain/playback/globalPlayerPresentationDomain.js`, `src/domain/text/{bookPlaybackDomain,bookQaOrdinaryPlaybackDomain}.js`, `src/services/bookQaSessionService.js`, `src/services/playback/textStructuredPlaybackSessionService.js`, `scripts/fixtures/book-qa/{check-a41-c2-browser,check-f6-c5-batch,check-f6-d1-playback,check-f6-e-hf1-a,check-f6-e-hf1-b,check-f6-e-hf1-c}.mjs`, the twelve PNGs listed below. |

This handoff is the only file in the documentation commit following HF1-C.

## Call chains and root causes

- **Playback.** Reader or Global controls → `resolveBookPlaybackIntent` captures scoped entries and channel order → `executeBookPlan` resolves and attempts each native item → `playPackageSlot` applies the exact preset order → the existing media or speech start callback accepts the audible cursor → Reader and Global Player present the same outcome and actual source. Previously the session counted misses only at termination. It now coalesces consecutive unavailable attempts, reports a skip transition once the next audio actually starts, and settles an unavailable tail or empty scope once. Single-item misses have their own outcome. Operational failures and the saved Skip policy retain distinct outcomes. The Global Player terminal badge uses that outcome while preserving resume positioning.
- **Overrides and Browser defaults.** Player Settings draft → `presetPlayback.previewExplicitOverride` validates Book, active V2 preset and revision, exact voice identities and role/channel scope → atomic publication in the existing connection-local override bank → capture at explicit Play → the shared resolver orders an applicable explicit voice first, then the original recipe if it cannot play. A running owner keeps its capture through Pause/Resume. Full Conversation and Full Unit use the existing ordered Split path where an explicit role choice applies. Exact-slot legacy overrides retain their earlier priority and expiry. V1 has no Full/Part editor. Ordinary Browser Single inheritance, explicit Live initialization in the shared editor, and override suggestions use the shared browser default decision. The override draft starts with No Override for unconfigured slots.
- **Downloads.** Audio Download → the existing verified inventory indexed once per projection → canonical native requirement description resolves exact primary and composition input identities → one eligible target tree and per-preset scope → immutable preview → `executeGeneration` and the established `perform` staging, journal, receipt and verified readback → compact progress and terminal outcome. Previously the component rendered receipt-stage counts, which could stay at zero while clips finished inside the staging batch. The executor now publishes scalar work counters from preparation and accepted receipts. Inventory refresh uses the existing audio busy authority to wait for the operation boundary. An error in the refresh step leaves the known receipt totals visible.
- **Navigation.** Sidebar Quick Audio and Player Settings still use the shared D1 activation review and revision compare-and-swap. On C2 the existing prominent launcher sits inside Quick Audio. Book Data and System follow the divider, and collapsed or mobile layouts retain the Quick Audio popover. The Reader badge displays the selected system. The existing information surfaces identify the captured audio source and voice.

## E01–E09 acceptance ledger

| Case | Evidence | Result |
| --- | --- | --- |
| E01 | Fresh A. Single unavailable EN, an EN-only scope with only ID recordings, fully Recorded empty activation inspection, Mixed live playback after consecutive misses, terminal tail, and neutral Stop. Both information locations showed the amber transition alongside the verified next voice. Terminal badge showed Unavailable or Ended. | Pass in disposable Edge fixture |
| E02 | Fresh B and C. Progress before the first receipt, stable denominator, partial cancellation and fresh retry, real WAV composition from mocked MP3 inputs, and zero-work replay. C2-C freshly verified physical deduplication and logical bindings. | Pass |
| E03 | Fresh B. Targeted mock provider rejection identified Narrator, Card, Section/Sentence, EN and Sonia. The red outcome reported 32 saved and 39 remaining. A separate refresh rejection after the last successful save retained committed totals. | Pass |
| E04 | Fresh B and C. Direct All Missing, one Selected sentence, EN/ID asymmetry, linked Selected narrowing, explicit Book-scope expansion, out-of-scope rejection and two presets with independently verified targets and render pitch. The Full Conversation fixture confirmed its ordered Split prerequisites. | Pass |
| E05 | Fresh B. Live Only and Not configured stayed visible and locked. Recorded, Mixed, Ready and exact repair states were distinct. An EN live leaf was locked with EN alone and selectable for the missing ID recording when both languages were enabled. Repair classification used an injected catalog state. | Pass |
| E06 | Fresh B. Ready was locked before Review, a name-only edit kept it locked, pitch and Live-to-Recorded edits unlocked missing work, completion re-evaluated and removed obsolete selections. C2-C freshly rejected stale confirmation. D1 speed-isolation and C4 import verification cover the shared authorities. HF1 exercised the post-download refresh path directly. | Pass for targeted projection and refresh |
| E07 | Fresh A and C. Full EN and both languages, multiple Part choices, exact Title/Heading/Narrator/Speaker playback, Full Paragraph, ready Full Conversation and Full Unit, unassigned and ready-recorded replacement, unavailable exact voice with original recorded fallback, Cancel, individual removal, Clear All, competing review rejection and captured Pause/Resume. Recipe, synthesis count and verified composition stayed stable. | Pass for V2. V1 retains compatibility behavior |
| E08 | Fresh A and C. Edge Sonia/Gadis and Chrome Google UK English Female/Google Bahasa Indonesia mock catalogs, compatible fallback with preferred voice absent, explicit unavailable assignment retained, and a suggested voice in a fresh blank override draft. D1 speed and exact authored rates passed their regression fixture. | Pass with mock catalogs |
| E09 | Fresh C and D1 legacy. One launcher in the new sidebar, Book Data and System beneath it, compact Confirm, selected Browser TTS/Local Audio/Preset labels, captured temporary Browser source, mobile popover and no horizontal overflow at the checked widths. Legacy source labels and package controls remained available. | Pass at desktop and 390/360 px emulation |

## Resource-bound evidence

- The latest 71-binding run emitted 15 compact events through the provider stop. Its first nonzero update recorded 3 processed and 0 saved. At the stop, 36 had been processed and 32 had accepted receipts, leaving 39 pending. The instrumented verified-inventory call count stayed constant throughout execution. The next review approved 39 bindings, cancellation preserved its first 32, and the final retry saved the remaining 7. These are unique logical binding operations, so two bindings may share one physical render. A derived binding counts once and includes any required Split bindings as separate work. Remaining uses the same denominator, and the bar reaches 100% after durable verification.
- Intermediate notifications use a 120 ms minimum interval, with final saving and terminal events delivered immediately. The UI retains one progress snapshot and releases its abort handle. The executor retains its existing 32-entry, 64 MiB commit boundaries, sequential synthesis and receipt recovery. The test establishes bounded behavior at this workload.
- The Full review fixture covered 324 native EN slots in a disposable in-memory Book snapshot and published one immutable mode record. Review metadata retained role/channel counts. The eight-preset limit, exact owner checks, batch row bounds and D08 all-holders validation remain in the existing executor path.

## Commands and results

The repository's Edge CDP fixture runner used `http://127.0.0.1:4173` with the isolated QA gate. Each flag below passed. Focused source lint comparison against the required base found zero added ESLint errors, and `git diff --check` passed. Standard and gated production builds passed with the existing browser-data and large-chunk notices.

```powershell
$env:VITE_ENABLE_TEXT_UAT='true'
node node_modules/vite/bin/vite.js --mode text-uat --host 127.0.0.1 --port 4173 --strictPort

$env:PROLINGO_QA_ORIGIN='http://127.0.0.1:4173'
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-e-hf1-a
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-e-hf1-b
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-e-hf1-c
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c2-b
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c2-c
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c5-sample
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-c5-batch
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-d1-local
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-d1-playback
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-d1-legacy

Remove-Item Env:VITE_ENABLE_TEXT_UAT
node node_modules/vite/bin/vite.js build --outDir (Join-Path $env:TEMP ('prolingo-hf1-standard-'+[guid]::NewGuid()))
$env:VITE_ENABLE_TEXT_UAT='true'
node node_modules/vite/bin/vite.js build --mode text-uat --outDir (Join-Path $env:TEMP ('prolingo-hf1-uat-'+[guid]::NewGuid()))
git diff --check
```

## Screenshots

- Playback · [Empty scope](f6-e-hf1-evidence/playback-empty-scope-dark.png) · [Skip transition and actual voice](f6-e-hf1-evidence/playback-skipping-dark.png) · [Full Paragraph with temporary Libby](f6-e-hf1-evidence/reader-actual-override-light.png)
- Override · [Part review, desktop dark](f6-e-hf1-evidence/override-part-desktop-dark.png) · [Edit Part at 390 px](f6-e-hf1-evidence/override-part-mobile390-light.png)
- Download · [Preset status before Review](f6-e-hf1-evidence/download-presets-light.png) · [Selected sentence at 390 px](f6-e-hf1-evidence/download-selected-mobile390.png) · [Progress before first receipt](f6-e-hf1-evidence/download-progress-light.png) · [Targeted failure and retry](f6-e-hf1-evidence/download-failure-light.png)
- Navigation · [Sidebar and Reader](f6-e-hf1-evidence/sidebar-reader-light.png) · [One-line Confirm](f6-e-hf1-evidence/sidebar-confirm-light.png) · [Quick Audio at 360 px](f6-e-hf1-evidence/quick-audio-mobile360-dark.png)
