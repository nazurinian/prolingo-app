# ProLingo V6 F6-E-HF2 technical handoff

**GO for the final Owner spot-check of HF2-01–09.** Implemented on `test/text-v2-uat` in `prolingo-p12-integration-qa` from contract checkpoint `e877e3e452c8bd8113c69eaeaa945d9e857fd1de`. HF2-A was already committed and verified when work resumed. HF2-B had interrupted edits, which were completed before C and D. The implementation tip is `fe57195462266b0c27432425fda1707bb72a2049`. All commits are local. UI Freeze and R0–R3 remain separately gated.

## Acceptance ledger

PASS denotes engineering verification in disposable Book QA. Owner acceptance of these nine corrections is pending.

| Case | Result | Root cause, correction and evidence |
| --- | --- | --- |
| HF2-01 | PASS, retained A checkpoint | The editor and parent treated an open draft and hidden Default download flags as current changes. The existing draft service now compares editable recipe content against the captured base and rejects no-op publication. Download guards follow the actual work that owns changes. The separate Save As dialog keeps the editor and its draft until an inactive copy is published. Edge covered open/close, edit/revert, disabled Update, collision/cancel, original retention, Download → Edit → Discard → switch, and a genuine Default draft with discard/remount. |
| HF2-02 | PASS, retained A checkpoint | Saved mutations allowed equivalent names and Duplicate reused the saved name. The existing metadata command now checks trimmed, Unicode-normalized, case-insensitive names within the Book and assigns the next free suffix for Duplicate from the exact source name. Existing duplicates remain addressable by ID. Portable preflight reports a new conflicting name before audio bytes are committed. Edge covered unchanged rename/update, equivalent names, sequential and nested copies, stale publication from a second connection and portable round trips. |
| HF2-03 | PASS | The absent preference record fell through to legacy, and selecting Local skipped verification of the chosen bank. The existing preference reader now exposes the effective C2 Browser default without a write. A Local selection checks for at least one exact verified applicable binding in the selected bank under the existing command lock. Edge covered fresh/reopened panels, empty and unrelated Local inventory, partial verified readiness, empty Preset and legacy parity. |
| HF2-04 | PASS | Quick Audio showed or rehydrated candidates alongside the actual system and could publish a late review after dismissal. Candidate state now stays local to the review and is invalidated on exit. Both surfaces use the shared preference command for confirmed Back to Browser TTS. Edge covered cancellation, outside dismissal, delayed review, remembered candidate, and confirming while paused followed by resume of the captured session. |
| HF2-05 | PASS | The active preset was presented inside the ordinary collapsible list. Player Settings now places its existing actions and Temporary Override immediately below Playback Speed. Inactive rows retain compact details. Edge covered the expanded card, active deletion, subsequent deactivation and 390 px layout. |
| HF2-06 | PASS | One set of controls supplied every included preset. The download area now holds per-preset selections with captured revisions and routes. The existing planner receives one approval with exact per-preset channel, representation and owner intersections. Edge verified an EN Split sentence and an ID saved-scope Full paragraph in one review, rejected out-of-scope and stale requests, and confirmed an explicitly reduced set. |
| HF2-07 | PASS | The shared tree had no scoped bulk action. The existing eligibility projection drives Select All and Clear All for the current preset. Edge checked live and ready exclusions, review blocking for an empty included selection, and selection retention across tabs. |
| HF2-08 | PASS | Only the bar exposed a determinate value. The label and bar now share one integer derived from the existing executor snapshot. Edge checked below 100 during work and 100 at verified receipt while the inventory refresh was held. Default four-holder cancel, retry and refresh also passed. |
| HF2-09 | PASS | `recordMiss` kept pending skips and `acceptStarted` used them to publish a warning over the next actual audio. The Book playback session now arms a 400 ms presentation-only timer after an unavailable attempt. Actual audio start clears it immediately. Owner/token checks and pause/abort cleanup fence late callbacks. Terminal outcomes still use the accumulated misses. Edge covered fast and delayed starts, pause, Stop, stale callbacks, single unavailable, and a genuine unavailable tail. |

## Implementation commits and changed-file manifests

Paths are repository-relative. The final documentation commit contains this handoff only.

### HF2-A · `63c7c8844d51c0a4546e8cf0a0e1c4777f33cb20`

```text
docs/milestones/book/F6/f6-e-hf2-evidence/save-as-validation.png
scripts/fixtures/book-qa/check-a41-c2-browser.mjs
scripts/fixtures/book-qa/check-f6-e-hf2-a.mjs
src/components/text/book/audioControlCenter/AudioDownloadArea.jsx
src/components/text/book/audioControlCenter/BookAudioControlCenter.jsx
src/components/text/book/audioControlCenter/PlayerSettingsArea.jsx
src/components/text/book/audioControlCenter/SharedPresetEditorModal.jsx
src/domain/text/bookQaAudioPackageDomain.js
src/domain/text/bookQaPresetPlaybackDomain.js
src/services/bookQaPresetDraftService.js
src/services/bookQaPresetPlaybackService.js
```

### HF2-B · `b65b350544d646b4ffa9d7ed1d0b4b67c8e2b215`

```text
docs/milestones/book/F6/f6-e-hf2-evidence/active-preset-mobile390.png
scripts/fixtures/book-qa/check-a41-c2-browser.mjs
scripts/fixtures/book-qa/check-f6-d1-playback.mjs
scripts/fixtures/book-qa/check-f6-e-hf2-b.mjs
src/App.jsx
src/components/text/TextStructuredPlayer.jsx
src/components/text/book/BookQaQuickAudio.jsx
src/components/text/book/BookQaQuickAudioPopover.jsx
src/components/text/book/BookQaSidebar.jsx
src/components/text/book/audioControlCenter/AudioDownloadArea.jsx
src/components/text/book/audioControlCenter/BookAudioControlCenter.jsx
src/components/text/book/audioControlCenter/BookPlaybackSystemControls.jsx
src/components/text/book/audioControlCenter/PlayerSettingsArea.jsx
src/components/text/book/audioControlCenter/SharedPresetEditorModal.jsx
src/components/text/book/audioControlCenter/audioControlCenterUtils.js
src/domain/text/bookQaOrdinaryPlaybackDomain.js
src/services/bookQaSessionService.js
src/services/persistence/bookQaPackagePlaybackPreferences.js
```

### HF2-C · `0ce91bf6f8a5131b10fad286f2b29b8aaecf61e2`

```text
docs/milestones/book/F6/f6-e-hf2-evidence/download-percentage-verified.png
docs/milestones/book/F6/f6-e-hf2-evidence/preset-download-independent.png
scripts/fixtures/book-qa/check-a41-c2-browser.mjs
scripts/fixtures/book-qa/check-f6-e-hf2-c.mjs
src/components/text/book/audioControlCenter/AudioDownloadArea.jsx
src/components/text/book/audioControlCenter/DownloadTargetTree.jsx
src/services/audio/bookQaGenerateMissingService.js
src/services/bookQaPresetDownloadService.js
```

### HF2-D · `fe57195462266b0c27432425fda1707bb72a2049`

```text
docs/milestones/book/F6/f6-e-hf2-evidence/skip-cleared-390.png
docs/milestones/book/F6/f6-e-hf2-evidence/skip-waiting-1440.png
docs/milestones/book/F6/f6-e-hf2-evidence/skip-waiting-360.png
docs/milestones/book/F6/f6-e-hf2-evidence/skip-waiting-390.png
scripts/fixtures/book-qa/check-a41-c2-browser.mjs
scripts/fixtures/book-qa/check-f6-c5-batch.mjs
scripts/fixtures/book-qa/check-f6-c5-sample.mjs
scripts/fixtures/book-qa/check-f6-e-hf1-a.mjs
scripts/fixtures/book-qa/check-f6-e-hf2-c.mjs
scripts/fixtures/book-qa/check-f6-e-hf2-d.mjs
src/App.jsx
src/components/text/presentation/BookPlaybackInfo.jsx
src/domain/text/bookPlaybackDomain.js
src/domain/text/bookQaAudioPackageDomain.js
src/services/playback/textStructuredPlaybackSessionService.js
```

The D integration commit includes the C baseline reproduction and directly affected fixture updates. Its recipe-domain edit is a lint cleanup in A’s editable-field projection. UI Duplicate omits the name so the mutation authority allocates the suffix. Explicit names supplied by existing API callers retain uniqueness validation.

## Verification

Browser commands use `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs <flag>` against the local gated server. Disposable Edge profiles used simulated speech/provider responses and local tone recordings.

| Flags | Evidence |
| --- | --- |
| `--f6-e-hf2-a`, `--f6-c2-a`, `--f6-c2-d` | Retained from the verified A checkpoint. Draft/guard/name acceptance, stale source publication, and V1/V2 portable transfer with proof. |
| `--f6-e-hf2-b`, `--f6-d1-playback`, `--f6-d1-legacy` | Fresh PASS. Shared selection, exact readiness, actual/candidate separation, captured playback and legacy behavior. |
| `--f6-e-hf2-c`, `--f6-c2-c` | Fresh PASS. Exact per-preset approval, scoped bulk actions, physical deduplication, stale confirmation, cancel/retry, percentage and receipt. The reduced approval finished with one synthesis and one verified commit. |
| `--f6-c5-batch` | Fresh PASS on rerun. The first retry check timed out without outcome diagnostics. With the fixture reporting the terminal result, the rerun verified four casts and 48 jobs, completed retry, refreshed inventory and preset management. |
| `--f6-e-hf2-d`, `--f6-c5-sample`, `--f6-e-hf1-a --no-screenshots` | Fresh PASS. Skip lifecycle and geometry, Browser/Local Split/stored Full sample ownership, and HF1 scoped outcomes and Full/Part override continuity. |

Baseline fixture runs with `--baseline` reproduced A’s clean Update and false guard, B’s legacy fresh state and empty Local activation, C’s shared channel and absent bulk actions, and D’s warning persisting after accepted speech start. HF2-08’s prior bar-only state was confirmed in source. Existing job and target limits and the receipt-safe executor continue to apply. Prior HF1 71-binding coverage is retained evidence.

Standard and gated Text UAT Vite builds passed. The toolchain reported old browser compatibility data and large bundle warnings. Scoped ESLint across 33 changed JavaScript files showed the same 191 diagnostics as the pinned baseline, with zero additions. `git diff --check` passed.

### Responsive playback and screenshots

| Viewport | Global Player before / during / after | Global and Reader information slots |
| --- | --- | --- |
| 1440 px with sidebar | 98 / 98 / 98 px | 32 px each |
| 390 px | 147.75 / 147.75 / 147.75 px | 48 px each |
| 360 px | 147.75 / 147.75 / 147.75 px | 48 px each |

The fixture checked single-line text and horizontal fit at each width. Both surfaces restored the James voice label on the accepted start event. Terminal details remain in the status text and tooltip when the visible line truncates. Override fallback keeps the actual source visible and the reason available to assistive technology and in the tooltip.

- [Save As collision in the nested dialog](f6-e-hf2-evidence/save-as-validation.png)
- [Active Preset below Playback Speed at 390 px](f6-e-hf2-evidence/active-preset-mobile390.png)
- [Independent EN Split and ID Full download configurations](f6-e-hf2-evidence/preset-download-independent.png) and [verified 100%](f6-e-hf2-evidence/download-percentage-verified.png)
- Waiting at [1440 px, light](f6-e-hf2-evidence/skip-waiting-1440.png), [390 px, dark](f6-e-hf2-evidence/skip-waiting-390.png), and [360 px, light](f6-e-hf2-evidence/skip-waiting-360.png), plus [actual James playback at 390 px](f6-e-hf2-evidence/skip-cleared-390.png)

The stale-source test used a second connection to the disposable library. Simultaneous same-name creation in separate tabs and a fixture preloaded with historical duplicate names were outside fresh browser coverage. The same metadata transaction serializes writes, and the uniqueness condition allows an unchanged historical name on unrelated updates. Browser evidence is from Edge and responsive emulation. Physical Android, live provider and native catalogue behavior remain outside this gate. No owner database or paid synthesis was used.
