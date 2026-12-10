# F6-E-HF4 technical handoff and Owner UAT guide

**GO for Combined HF4 Owner UAT.** The local implementation and focused verification are complete. Device acceptance is pending.

## Recovery and commits

Worktree `prolingo-p12-integration-qa`, branch `test/text-v2-uat`. The original baseline was `c39ebe959de7d5a756cfd6bd294fa60b1ed8d5ab`. At recovery, HEAD was HF4-B and the index and working tree were clean. The gated local server was running, with no HF4 verification left in flight. The existing commits and valid evidence were carried forward.

| Unit | Recovery state | Local implementation commit |
| --- | --- | --- |
| HF4-A | Complete and committed | `297d3aeed9c8482fdc397005bb37dfd49c67dab1` |
| HF4-B1–B3 | Complete and committed | `9557eb8966fad598da6abb29e47ef227f6f83ae0` |
| HF4-B4 | Implemented with verification pending | HF4-B, with the verified Full paragraph fallback correction in `5dabd128c787869eddfd4d7fe1a2b2d37c8cc79c` |
| HF4-C | Pending | `5dabd128c787869eddfd4d7fe1a2b2d37c8cc79c` |
| Final handoff | Pending | Documentation commit containing this file |

The HF3 Owner result was PASS for HF3-01–05 and HF3-07, with an ISSUE on HF3-06. HF4 preserves those six accepted behaviors and addresses the reported transition instability. The existing layout, theme and left-side activation buttons are retained. Recording keys, fingerprints, stored recipe and database schemas, release version and captured playback authority are unchanged. Fresh preferences still use Split. The existing preference loader and writer preserved a saved Full value in a focused check. The isolated Book QA representation setting retains its existing session scope.

## Acceptance and root causes

| Unit | Verified result |
| --- | --- |
| A | Generic browser discovery grouped voices more broadly than Book preference validation, and a URI-only picker could conflate distinct voices. The Book picker, ordinary playback, preset validation and copy path now share Book language compatibility and exact URI, name and locale identity. Unavailable and ambiguous identities remain unavailable. Both arrangements, independent EN/ID, stale concurrent write rejection, reopen, live copy, activation and actual selected speech passed in the fixture. |
| B1 | Earlier activation controls lacked configuration summaries. Quick Audio and Player Settings now show the existing resolved Browser configuration, selected Local assignments and remembered Preset status. Pending or unavailable data follows the existing proof state. Reader and Global Player retain the captured source and voice. |
| B2 | Saved Presets and Download Preset now share search, arrangement, source type, coverage and sorting. Coverage derives from verified applicable recording targets and uses integer rounding. A filtered-out checked preset and its existing review survived filtering and reset. Live-only entries retained the existing no-download behavior. |
| B3 | The flat list is grouped after exact profile filtering and sorting. Each voice contains render variants and distinct Full/Split rows. The 12-voice fixture paged 10 then 2. Filtering to Sonia reset pagination, retained three matching exact rows before a representation filter, and showed `1/2 · 50%` for the selected Full profile. EN/ID library state is scoped independently for the session. Sample, Details and Download Missing keep exact targets. |
| B4 | Quick Audio and Playback Behaviour share the existing preference in both directions. A versioned Preset Full paragraph could end on a missing or unassigned Full slot before consulting Split. On that outcome the run now continues through its existing Split plan and each captured preset assignment. Full still has priority, and source and fallback policy remain in force. Focused cases covered actual Full recording, Browser Full speech, compatible and partial Split, allowed and prohibited Browser fallback, Live and recorded Presets, an ordered mixed-preset conversation and Full Unit composition. Start From Here preserved its scoped planner entry and played an eligible Split recording through the Reader callback. Requested/actual evidence and active playback survived a representation change. |
| C | Changing systems remounted the Quick Audio speed control, disabled and dimmed all ready tabs during settlement, and repeated remembered-preset assessment. Inline review moved controls below the picker. The speed shell stays mounted, the write guard blocks competing activation, unchanged configuration references retain the current readiness evidence, and preset review is a dialog that restores picker focus. All 18 idle, playing and paused system switches passed. A→B Cancel/Confirm, direct remembered activation, repeated clicks, focus, scroll and mobile geometry passed. |

### Browser voice fixture matrix

All 13 inputs were exercised against Indonesian in Single and Combination. Picker eligibility excludes ambiguous duplicates. English Sonia also saved independently for EN. In the separate Javanese and Sundanese authored-language cases each matching regional voice was eligible. An explicit Latin/Cyrillic script conflict was rejected.

| Fixture voice or identity | Locale | Indonesian write / picker |
| --- | --- | --- |
| Microsoft Gadis, Andika and Ardi | `id-ID` | Saved / shown for each |
| Google Bahasa Indonesia | `in-ID` | Saved / shown |
| Damayanti | `id_ID` | Saved / shown |
| Another Indonesian voice with the same URI as Google | `id-ID` | Saved / shown separately and played by exact identity |
| Microsoft Dimas | `jv-ID` | Rejected / excluded for Indonesian |
| Microsoft Jajang | `su-ID` | Rejected / excluded for Indonesian |
| Indonesian name only | `en-US` | Rejected / excluded |
| Malformed locale | `id--ID` | Rejected / excluded |
| Microsoft Sonia | `en-GB` | Rejected / excluded for Indonesian |
| Identical duplicate pair | `id-ID` | Well-formed stored tuple / both excluded from exact selection |

## Transition evidence

| Measurement | HF4-B baseline | HF4-C |
| --- | --- | --- |
| Speed shell replaced | 6/6 idle switches | 0/18 total switches |
| All ready tabs disabled | 2–8 samples per idle switch | 0 samples across 18 switches |
| Inventory reads and remembered-preset assessments during switches | +0 reads and +6 assessments | +0 reads and +0 assessments |
| System tab vertical displacement | 0 px | 0 px |
| Full/Split shortcut displacement when review opened | 135 px | 0 px |
| Initial review focus | Preset select | Cancel button in dialog |
| Idle switch median in this trace | 80.2 ms | 72.8 ms |

The samples combine browser animation frames and mutation observations. Some individual directions took longer after the patch. The evidence supports layout and focus stability on the test machine. Timing and the exact subjective blink still need the Owner’s physical setup. [Baseline trace](f6-e-hf4-evidence/transitions-before.json) · [Final trace](f6-e-hf4-evidence/transitions-after.json)

[Desktop light library](f6-e-hf4-evidence/library-desktop-light.png) · [Mobile 360 px dark library](f6-e-hf4-evidence/library-mobile360-dark.png) · [Desktop dark review before](f6-e-hf4-evidence/quick-review-before-desktop.png) · [Desktop dark review after](f6-e-hf4-evidence/quick-review-after-desktop.png) · [Mobile 390 px light review](f6-e-hf4-evidence/quick-review-mobile390-light.png)

## Focused verification

- Edge Book QA fixtures passed for HF4-A, HF4-B including the representation carry extension, and HF4-C. Directly affected regression evidence passed for HF3 readiness, Live copy and exact library, HF2-C download scope and receipts, C5 sample, C2-HF1 contextual playback, HF1-A playback and D1 legacy Quick Audio.
- Protected preference suites `check-f6-c1-preferences.test.mjs` and `check-f6-c1-mixed-version.test.mjs` passed 8/8. A browser refresh and reconnect preserved the exact same-URI voice in both the ordinary preference and the copied preset. Playback fixtures used synthetic device voices and local tone recordings. The Book QA fixture intercepted synthesis and HF4 verified zero synthesis attempts.
- Standard and gated `text-uat` Vite builds passed, with the existing large-chunk advisory. Scoped ESLint on 25 changed JavaScript files reported 168 diagnostics on both the baseline and the patch, with zero added. Freshly touched transition controls and fixtures linted clean. `git diff --check` passed.
- Hardware voice catalogs, native playback quality, real touch and physical transitions remain Owner checks. The emulated mobile evidence covers layout and focus. The scoped tests did not exercise a physical Start From Here interaction end to end.

## Combined Owner UAT

1. In isolated Book QA, open Audio/TTS. In Single and Combination, select each compatible ID voice present on the device, including Gadis, Andika and Ardi where installed. Preserve an independent EN selection. Play EN and ID, refresh and reconnect, then reopen settings and verify both selections. Copy to a Live preset, activate it, and replay. Check regional voices only in workspaces with the matching authored language.
2. Compare Quick Audio and Player Settings. Check Browser defaults and explicit or Mixed assignments, Local configured voice and fallback status, and Preset name, source, arrangement and remembered/active status. Switch tabs during playback and compare the upcoming configuration with the Reader and Global Player evidence for the current run.
3. In Saved Presets and Download Preset, try name, arrangement, source, coverage and sort filters. Select a recorded preset and a subset of targets, open review, then hide the preset with a filter. The selection, target scope and existing review should survive. Reset filters and clear selection separately. Verify integer percentages, Live-only and zero-applicable states.
4. In Available Local Audio, expand a voice with default and custom renders and Full/Split profiles. Check collapsed information, each exact coverage row and visibility of a one-recording profile. Stack filters before grouping, try the existing sort options, page a list with more than 10 voices, then change EN/ID and return. Confirm each tab restores its own filter, page and expansion. Use Details, Sample and the Download Missing preview to verify the exact variant and representation.
5. Toggle Full/Split from Quick Audio and Playback Behaviour. Play books with compatible Full, complete or partial Split, and missing or incompatible recordings. Try authorized and prohibited fallback, Live and Mixed presets, a multi-speaker Conversation, a Unit and Start From Here. Check requested and actual representation, source and voice. Change the preference during playback and verify the active capture remains stable.
6. In idle, playing and paused states, try all directions among Browser, Local and Preset. Repeat a click and resume a paused run. Select a second preset, Cancel, then Confirm; verify focus, scroll and reviewed selection. Try direct remembered activation. Repeat the Owner’s original Local→Browser and Preset→Browser transitions on desktop and phone, in light and dark.

## Changed-file manifests

<details>
<summary>HF4-A ? 8 paths</summary>

- `scripts/fixtures/book-qa/check-a41-c2-browser.mjs`
- `scripts/fixtures/book-qa/check-f6-e-hf4-a.mjs`
- `src/components/text/book/audioControlCenter/AudioTtsArea.jsx`
- `src/components/text/book/audioControlCenter/BookAudioControlCenter.jsx`
- `src/components/text/book/audioControlCenter/PlayerSettingsArea.jsx`
- `src/components/text/book/audioControlCenter/SharedPresetEditorModal.jsx`
- `src/domain/text/bookQaAudioPackageDomain.js`
- `src/domain/text/bookQaOrdinaryPlaybackDomain.js`

</details>

<details>
<summary>HF4-B ? 18 paths</summary>

- `docs/milestones/book/F6/f6-e-hf4-evidence/library-desktop-light.png`
- `docs/milestones/book/F6/f6-e-hf4-evidence/library-mobile360-dark.png`
- `scripts/fixtures/book-qa/check-a41-c2-browser.mjs`
- `scripts/fixtures/book-qa/check-f6-c5-sample.mjs`
- `scripts/fixtures/book-qa/check-f6-e-hf3-library.mjs`
- `scripts/fixtures/book-qa/check-f6-e-hf4-b.mjs`
- `src/App.jsx`
- `src/components/text/book/BookQaQuickAudio.jsx`
- `src/components/text/book/BookQaQuickAudioPopover.jsx`
- `src/components/text/book/BookQaSidebar.jsx`
- `src/components/text/book/audioControlCenter/AudioDownloadArea.jsx`
- `src/components/text/book/audioControlCenter/BookAudioControlCenter.jsx`
- `src/components/text/book/audioControlCenter/BookPlaybackSystemControls.jsx`
- `src/components/text/book/audioControlCenter/PlayerSettingsArea.jsx`
- `src/components/text/book/audioControlCenter/PresetListFilters.jsx`
- `src/components/text/book/audioControlCenter/audioControlCenterUtils.js`
- `src/domain/playback/globalPlayerPresentationDomain.js`
- `src/hooks/useBookQaPlaybackReadiness.js`

</details>

<details>
<summary>HF4-C ? 14 paths</summary>

- `docs/milestones/book/F6/f6-e-hf4-evidence/quick-review-after-desktop.png`
- `docs/milestones/book/F6/f6-e-hf4-evidence/quick-review-before-desktop.png`
- `docs/milestones/book/F6/f6-e-hf4-evidence/quick-review-mobile390-light.png`
- `docs/milestones/book/F6/f6-e-hf4-evidence/transitions-after.json`
- `docs/milestones/book/F6/f6-e-hf4-evidence/transitions-before.json`
- `scripts/fixtures/book-qa/check-a41-c2-browser.mjs`
- `scripts/fixtures/book-qa/check-f6-c2-hf1.mjs`
- `scripts/fixtures/book-qa/check-f6-e-hf4-b.mjs`
- `scripts/fixtures/book-qa/check-f6-e-hf4-c.mjs`
- `src/App.jsx`
- `src/components/text/book/BookQaQuickAudio.jsx`
- `src/components/text/book/audioControlCenter/BookPlaybackSystemControls.jsx`
- `src/services/audio/bookQaBodyAudioService.js`
- `src/services/persistence/bookQaPackagePlaybackPreferences.js`

</details>

HF4 ends at the local Owner UAT gate. Canonical storage activation, Audit A–C, UI Freeze and R0–R3 remain gated.
