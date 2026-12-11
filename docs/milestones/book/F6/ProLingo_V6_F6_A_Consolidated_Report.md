# ProLingo V6 F6-A consolidated report

**2026-12-08 · `test/text-v2-uat` · Ready for owner review**

The owner accepted F4 Desktop Functional Acceptance after the 3/3 F4-A retest. F6-A addresses the authorized desktop video findings and the F4-HF1-D Reader coverage label. The implementation starts from `63ae6a5`. F5-B mobile evaluation, final Book QA acceptance, and UI Freeze remain pending.

## Finding disposition

| Finding | Result |
| --- | --- |
| **F5A-01 Reading Width** | Verified Fit Container as the existing default. The normalizer retains a valid saved Comfortable Width. |
| **F5A-02 Translation Size** | With no saved translation size, primary S/M/L/XL defaults to translation XS/XS/S/M. The two-step rule clamps at XS. Manual controls remain independent and valid stored sizes take precedence. |
| **F5A-03 Reading Style** | EN Only and ID Only dim and disable bilingual style choices. Restoring EN+ID restores the saved style when the Reader mode supports it. |
| **F5A-04 Notebook wrapping** | Deferred for the Notebook design discussion. |
| **F5A-05 Aligned speakers** | The speaker column adapts to the available row width, spans 104–152 px in a two-column row, and stacks in narrow containers. Long speaker labels can wrap. |
| **F5A-06 Horizontal Focus blur** | Corrected fractional slide positioning and residual 3D styling on the settled slide. The measurements below establish the rendering defect. The owner’s exact even-item pattern on their display remains to be verified. |
| **F5A-07 Reader interaction controls** | The Reader toolbar and Book Player Settings share Tap to Play, Continue From Here, and Follow Playback labels and state. Settings include help for each independent toggle. |
| **F5A-08 Segment Tap to Play** | The reading context selects and plays through the existing Book dispatcher when Tap to Play is on. Tap off selects the tapped EN or ID Sentence. Continue From Here uses its configured profile, and a protected Full owner retains playback. Study Box navigation remains selection-only. |
| **F5A-09 Nested Focus scrolling** | Vertical scrolling stays with a scrollable horizontal Focus slide until its edge, then passes to the Reader. The Reader detects vertical wheel input before the carousel can intercept it. Regression checks cover horizontal drag, scoped keyboard and wheel navigation, vertical Focus, and playback Follow. |
| **F5A-10 Global Player height** | The compact Book Player reserves one status line on desktop and two on mobile. Long warnings wrap beyond that reserve as needed. Idle, Playing, and Paused measured 82 px at 1440 px and 126 px at 390 and 320 px. A real two-line zero-start warning fit at 390 px with the same height. |
| **F5A-11 Now Playing status** | The Global Player carries playback status and retains typed zero-start, partial, skipped, failed, and stale-authority diagnostics. Reader highlighting, local channel and position indicators, and playback controls retain their context. |
| **F5A-12 Full Clear transport** | Workspace EN, ID, Play/Stop, and Pause/Resume fit one row at all three widths. Pause/Resume uses the Global Player’s transport and checks that the active Workspace owns playback. |
| **F5A-13 QA samples** | Every sample creation request reaches a Cancel-first confirmation before the original create-only command runs. Confirming in a disposable Library added one Workspace and preserved the pre-existing Workspace IDs. |
| **F5A-14 Library and Transfer spacing** | Book Data includes more space around Search and Explorer and a spaced file input with a clear file-picker target. |
| **F5A-15 Destructive actions** | Workspace, Card, and Unit actions share the centered, Cancel-first Book dialog. An intervening write caused `STALE_RESULT` and preserved the sample. A fresh confirmation removed only that sample. |
| **F5A-16 Scrollbars** | Custom scrollbar thumbs use theme-specific colors. Book Data, confirmations, the QA log, and Focus content use the themed treatment. |
| **F5A-17 Hierarchy navigation** | Cards expand to Units and Units expand to Sentences. The first branch and the focused path have sensible defaults, and explicit expand/collapse choices apply within the current Workspace. A sticky parent path shows Workspace, Card, Turn or Section, and Sentence. Toggling a branch uses the existing dialog scroll position. |
| **F5A-18 Audio Control Center v2** | Deferred for the separate audio architecture and UX discussion. |
| **E · Reader coverage** | `reconciliation-required` has its own summary count and Sentence badge. The focused check counted one repair case and one genuinely Missing slot independently, with both retaining their existing generation eligibility. Verified playback remains fail-closed. |

## Horizontal Focus evidence

At 1440 × 900 and device pixel ratio 1, the baseline rendered three settled centers at x ≈ 570.922 px with 552.156 px slides. Swiper translated the track by approximately 129.922, −434.234, and −998.390 px. The first two centers retained an identity transform and 3D layer styling. The third retained a small nonzero 3D rotation because calculated progress drifted from zero. This demonstrates fractional positioning and residual compositing on the resting slide. Capture and geometry evidence are specific to the tested browser, fixture, and display scale.

The correction makes actual horizontal slide widths agree with Swiper’s rounded measurements. The active center sheds its transform and forced 3D styling when it settles. All three sampled slides then measured x = 571 px, width = 552 px, with zero center offset and `transform: none`. Adjacent slides retain the depth treatment. The comparison also captures the narrower, adaptive speaker column.

| Baseline at `63ae6a5` | F6-A |
| --- | --- |
| ![Horizontal Focus, second item, baseline](visuals/before-focus-desktop.png) | ![Horizontal Focus, same item after F6-A](visuals/after-focus-desktop.png) |

[390 px Player paused](visuals/after-player-mobile.png) · [390 px Player zero-start warning](visuals/after-player-mobile-warning.png) · [Desktop Card deletion confirmation](visuals/after-confirmation-desktop.png)

## Verification

| Gate | Evidence |
| --- | --- |
| **F6-A focused Edge fixture** | Passed the Reader defaults, mono style retention, aligned geometry, native wheel handoff, Segment actions, Full Clear controls, mobile warning fit, and Book Data interaction checks. It exercised Cancel on Workspace/Card/Unit changes, confirmed creation, an intervening revision rejection, and a fresh destructive confirmation in a disposable Library. |
| **A5 interaction and layout** | A5-A, A5-B, A5-B HF1, and A5-D passed. The HF1 collapse test now places the active Sentence offscreen first and checks that Follow brings it into view. The earlier fixed-distance assertion also failed at the baseline when the Sentence was already visible. |
| **F4 and F3 consolidated Edge gate** | Passed 26 F4 observations, plus F3-A1, F3-A2, F3-C draft/preview, A6 and C2. Evidence includes durable reopen and recording proofs, journal isolation, native recording and speech playback, retained zero-start and partial outcomes, intentional Skip, stale reads, the speech watchdog, ownership, Studio layout, and Portable and Listening ZIP behavior. The historical-writer matrix remains in the accepted F4 report. |
| **Focused Node, builds, and boundary** | 12/12 focused Node checks passed with module mocks enabled, including HF3 incomplete-stream protection. Normal and text-uat builds and the release boundary audit passed. Changed JavaScript introduced zero lint diagnostics against `63ae6a5`. The builds reported the existing browser-data and chunk-size notices. |
| **Older audit limitations** | The A3-HF1 browser audit passed the Library actions and saved separator checks, then hit a retired Heading control lookup on both `63ae6a5` and F6-A. The historical P12 Main Reader source audit also stops on both at an expected-key list that predates `fullPresentation`. These runs were excluded from the passing gate. |

The browser runs used disposable Microsoft Edge 158 profiles and fixture Libraries. Mobile checks used 390 × 844 and 320 × 720 viewport emulation. Native desktop media and speech were exercised by the F4 gate. Physical Android, live provider generation, and the owner’s display-scale playback experience remain outside this verification.

With the isolated text-uat dev server running on `127.0.0.1:5173`, run the focused fixture. Run the F4 gate with that port free so the F4 script can start its own isolated server.

```powershell
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-a
node scripts/fixtures/book-qa/check-a5-b-browser.mjs --hf1
node docs/milestones/book/F4/run-persistence-investigation.mjs --browser-regressions
```

## Implementation commits

| Commit | Scope |
| --- | --- |
| `951d9ee5467c34e79d0487588ce09d3f129ead47` | Reader presentation, Focus, Segment interaction, Global Player, and Reader coverage feedback |
| `9164e36934d9ee4e29729f88d383ef23d966a4a2` | Book Data hierarchy, spacing, themed scrollbars, and confirmations |

## Remaining decisions

The owner can review F6-A while F5-B remains open. F5A-04 needs a Notebook wrapping decision. F5A-18 needs its own design for Standard and Package authority, Browser and Recorded sources, download targets and jobs, voice and locale policy, coverage and priority, presets and defaults, copying voices, deletion, and audio-specific menus and dialogs. Final Book QA acceptance and explicit UI Freeze are separate gates. The delivery is committed locally on `test/text-v2-uat`.
