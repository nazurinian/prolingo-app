# F6-D1 Functional Handoff

**GO for F6-D2 in isolated Book QA.** D08–D12 functional alignment is implemented. The continuation started from `89f16f8ad188ffd574a4d486eb0d38f2afbe8e65` under the owner contract at `1f3d86aac34db2d842a9b55a140a8e738cf948c7`. D2 presentation and final Owner UAT remain separately authorized.

## Completed interfaces

| Contract case | Implementation and evidence |
| --- | --- |
| D08 | `AudioDownloadArea` validates the whole included set, including untouched blank holders, against saved configuration, current targets, role requirements, unsaved changes and duplicate conflicts. The handler submits exactly one compiled entry per included holder. Confirm checks the same holder eligibility and the captured review revision. The canonical planner/executor still validates exact requirements, coverage and Book revisions. The summary exposes incomplete holders and uses the Book’s human role labels. |
| D09 | `getLocalPlaybackProfiles(inventory, workspace, channel, role)` joins canonical profile `readySlots` to verified applicable slots by exact owner UID, representation and channel. Narrator Split checks the owning Paragraph class and speaker applicability checks the owning Conversation class and stable speaker identity. The Local selection handler validates against the displayed scoped pool. Saved exact intent remains visible when unavailable, with explicit replacement or unassignment. Single Voice keeps channel-wide scope. The shared Preset Editor retains its generation-intent choices. |
| D09 samples | Local role buttons pass `readySlots` and `sampleScope` to the existing managed sample host. It intersects those slots with the full verified profile and resolves the matching current recording fingerprint before reading bytes. The C5 transport, pending-launch and stale-callback protections remain in effect. |
| D10 | Player Settings and Quick Audio use `selectBookPlaybackSystem` for ordinary activation and the same `presetPlayback.previewActivation` / `activate` handle for saved presets. The version-pinned review supports historical V1 and V2. Inspecting a system, opening the Preset selector and cancelling a review perform no activation. Empty and unpublished presets are excluded. Legacy libraries keep their original Quick Audio controls. |
| D11 | `BookPlaybackSpeed` is shared by Quick Audio and the current system boxes in Player Settings. EN/ID inspection is independent. Browser defaults use `ordinaryPlayback.dispatch` with `set-browser-speed`. Recorded listening uses the existing Book-scoped `rates` entries. The broken `localRate` write and duplicate speed panel were removed. |
| D12 | `BookLocalCoverage` reads configured readiness from canonical inventory. One action asks for download languages explicitly. `presetAudio.describeNavigation` captures an exact `local-missing` route, and `presetDownloads.previewLocalMissing` submits one holder to the canonical planner. Unassigned targets require an explicit voice. The existing preview, confirmation, cancellation, retry and inventory refresh stay authoritative. |

Title and Headings have separate verification domains. The existing ordinary `heading` entry is shared per channel, and the selector discloses this. Selecting a voice for either writes that shared entry. A profile can consequently be available for Title and remain unavailable for Headings. No separate setting was introduced.

## D11 preference authority and rollback

- The first explicit Browser speed or link edit in an isolated C2 Book QA library opts that Book in to envelope version 3 at the **same** protected HF1 storage key. The write takes the original Book Web Lock, rereads the current durable record, checks the displayed previous speed/link state and commits the new `ordinary.browser.speed` value with the compatible version-2 rollback snapshot in one write. Records that have not used the control remain in their existing format. No IndexedDB schema changed.
- A pinned HF1 writer rejects the version-3 envelope and fences writes at the protected key. An already-connected HF1 tab can retain its last readable state with a warning. Pre-HF1 writes can still touch their legacy key, which the new authority ignores once protected. A failed first write leaves the previous durable record intact. Later writes retain the initial rollback snapshot and preserve unrelated fields. Disjoint recorded-channel updates merge under the same lock, with a same-channel stale edit rejected.
- **Rollback boundary.** Use the current build with the extended library. An older build can use a separate QA library on the pre-opt-in checkpoint. For an authorized rollback in isolation, retain the full current version-3 envelope before using its embedded version-2 snapshot. That snapshot represents preferences before opt-in, so it excludes subsequent preference changes. There is no automatic downgrade or merge from legacy storage. A version-3 record without the lock is read-only.
- **Browser TTS.** A voice or role's explicit rate wins over the saved Book/channel default. Ordinary Browser and allowed Local-to-Browser fallback inherit that default, then the existing App default. V2 ordinary fallback reads the captured Browser bank. Authored live primaries, custom rates and temporary overrides keep their existing values. The Live-only speed box gives a read-only per-channel indication and an edit link in Player Settings.
- **Recorded listening.** Local Audio and recorded Presets share the Book-scoped EN/ID default in the existing `rates` array. Role, speaker, Card and Sentence entries take precedence where applicable. Ordinary playback retains applicable existing structured rate overrides. Split, heading, stored Full and composed Unit runtime paths resolve the same listening authority. Explicit `0.05×` steps retain their precision when applied to native audio. Rendering, fingerprints and bytes use their original settings. A running owner retains its captured settings, and a new Play reads the saved settings.

## D12 navigation contract

- `localTargets` carries `{ ownerUid, channel, representation, role, profile }` for each captured slot. A full `profile` preserves the existing exact identity, including renderer and codec. `profile: null` marks an unresolved target. The connection's planner adapter resolves each UID against the current Book, verifies representation and role, rejects duplicates and keeps known profiles immutable. The unassigned editor supplies profiles only for the requested role, channel and native formats. It groups exact jobs and sends them through the existing bounded holder entry, including its chunking. Preset batches still permit eight saved presets. The older general contextual route retains its separate eight-requirement contract.
- Role details are collapsed by default. The EN/ID inspection buttons leave download languages alone. The primary action excludes already verified bindings and repair candidates, and reports when the selected configured scope is complete. The reader's Single/Combination bank remains unchanged after download or import. A Full Conversation composition is outside this role coverage projection and cannot count as a physically stored Full Paragraph. Use the accepted B7 editor to request additional representations and scope explicitly.

## Focused verification

- **PASS** `check-a41-c2-browser.mjs --f6-c5-batch` covers D08 count 2 with one saved holder, explicit count reduction, four with an empty or dirty holder, stale delayed review, 48 jobs from four complete bilingual casts, exact selected scope, partial cancel, retry and inventory refresh.
- **PASS** `check-a41-c2-browser.mjs --f6-d1-playback` covers Quick and Player activation in both directions, explicit V1/V2 review and cancel, empty preset exclusion, protected write failure displayed in the UI, real second-tab notification and stale-write rejection, refresh, and native recorded Split/Full and mock-speech rates. It checks captured playback, scoped overrides, Live-only and Mixed behavior, and verifies the stored audio remained readable. `--f6-d1-legacy` checks the original legacy controls.
- **PASS** `check-a41-c2-browser.mjs --f6-d1-local` covers verified title, heading, EN/ID Narrator, Full and named-speaker eligibility, a same-voice pitch variant, a retained unavailable assignment, rejected cross-role selection and a managed sample scoped to the intended speaker. D12 covers an ID-only unassigned route, distinct inspection and download channels, more than eight known exact bindings, exact captured scope, zero synthesis before explicit confirmation and refreshed coverage after completion.
- **PASS** `check-a41-c2-browser.mjs --f6-c5-sample` covers affected C5 sample paths using browser media and mock speech. `--f6-c4 --no-screenshots` covers contextual routing, imported ID coverage, audition and the eight-preset guard. `--f6-c2-b` covers package fallback, revision/override safety and the existing Reader behavior.
- **PASS** Eight C1/HF1/D11 preference tests cover old and new writers, lockless handling, stale CAS, failed opt-in, failed subsequent writes and rollback state. Scoped lint and `git diff --check` passed for the changed paths with pre-existing `App.jsx` findings unchanged.
- Verification used disposable Book QA libraries and mocked local synthesis. Owner natural-use retest and physical device/provider R2 qualification remain open. D2 presentation was outside this delivery.

## Continuation manifest

```text
docs/milestones/book/F6/PROLINGO_V6_F6_D1_FUNCTIONAL_HANDOFF.md
scripts/fixtures/book-qa/check-a41-c2-browser.mjs
scripts/fixtures/book-qa/check-f6-c1-mixed-version.test.mjs
scripts/fixtures/book-qa/check-f6-c4.mjs
scripts/fixtures/book-qa/check-f6-d1-local.mjs
scripts/fixtures/book-qa/check-f6-d1-playback.mjs
src/App.jsx
src/components/text/book/BookQaQuickAudio.jsx
src/components/text/book/BookQaQuickAudioPopover.jsx
src/components/text/book/audioControlCenter/AudioDownloadArea.jsx
src/components/text/book/audioControlCenter/AudioTtsArea.jsx
src/components/text/book/audioControlCenter/BookAudioControlCenter.jsx
src/components/text/book/audioControlCenter/BookLocalCoverage.jsx
src/components/text/book/audioControlCenter/BookPlaybackSystemControls.jsx
src/components/text/book/audioControlCenter/LocalMissingDownloadConfiguration.jsx
src/components/text/book/audioControlCenter/PlayerSettingsArea.jsx
src/components/text/book/audioControlCenter/audioControlCenterUtils.js
src/domain/text/bookQaAudioPackageDomain.js
src/domain/text/bookQaBodyAudioDomain.js
src/domain/text/bookQaOrdinaryPlaybackDomain.js
src/domain/text/bookQaPresetPlaybackDomain.js
src/services/audio/bookQaGenerateMissingService.js
src/services/audio/bookQaUnitPlaybackService.js
src/services/bookQaAudioSessionService.js
src/services/bookQaPresetDownloadService.js
src/services/bookQaPresetNavigationService.js
src/services/bookQaPresetPlaybackService.js
src/services/bookQaSessionService.js
src/services/persistence/bookQaPackagePlaybackPreferences.js
```
