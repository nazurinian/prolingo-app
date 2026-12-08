# ProLingo V6 — F4-HF1 Independent Live Database Investigation

> **Evidence correction.** The original console probe read `speakerIdentityV1` as an object. Production stores and reads the speaker ID directly as a string. Any earlier Conversation registration or assignment result from that probe is withdrawn. The corrected standalone probe mirrors the production accessor. Its journal results are read-only estimates for the inspected state. Sampled audio and recipe checks do not establish playback for every target or the intent of previous sessions.

**Date:** 8 December 2026  
**Repository / Branch:** `nazurinian/prolingo-app` · `test/text-v2-uat`  
**Base Checkpoint:** `fe42fff` (application runtime unchanged since `19fa7ad` / `92fccc1`)  
**Affected Library:** `prolingo_text_library_d3b_qa_book_a2_manual`  
**Affected Browser & Origin (confirmed by owner):** Microsoft Edge · `http://localhost:4173` / `http://127.0.0.1:4173`  
**Status:** **NO-GO for closing F4-HF1, UI Freeze, or runtime fixes prior to confirming the exact runtime-eligibility boundary on the owner's Library.**

---

## Executive Summary

An independent code audit, isolated runtime reproduction against current production modules, and analysis of the owner's read-only diagnostic on `prolingo_text_library_d3b_qa_book_a2_manual` establish two decisive conclusions:

1. **Physical storage integrity on the sampled target is intact, ruling out simple storage loss or empty-shell corruption.** The owner's live Library is a valid schema v2 database (`dbVersion: 2`, `schemaVersion: 2`, `initialized: true`, 4 Workspaces, 92 Segments), Web Locks are available, the staging database is present, and all 6 sampled references on `DOC_000001` ("A Journey to London") / `SEGMENT_000001` (4 EN Split + 2 ID Split) have intact SHA-256-matching Blobs with 0 missing, 0 mismatched, 0 unverified, and 0 unresolved jobs on those 6 bindings.
2. **Matching physical bytes do NOT establish runtime playback eligibility.** The owner's Library differs from a newly created Library in two confirmed ways directly observed in the live read-only output:
   - **Active Audio Package authority persisted in `localStorage`:** `DOC_000001` has a saved `version-1` preference selecting an existing Package recipe at **`revision: 2`** with `savedSource: 'local'` and `savedPolicy: 'auto'`. A newly created Library has no saved `localStorage` entry and runs in Standard Mode (`Local First` with unrestricted native Browser TTS fallback).
   - **Confirmed asynchronous Browser voice initialization race on the owner's Edge browser:** the identical `speechSynthesis.getVoices()` call returned **`0`** on the first probe and **`338`** on the second probe.

Direct Chrome DevTools attachment was unavailable because the affected Library resides in **Microsoft Edge** (and Chrome remote debugging was not enabled). Rather than guessing among the remaining runtime boundaries, this investigation:
- Independently audited the full playback, authority, voice-matching, reference-validation, and cold-read journal-reconciliation paths;
- Verified all 6 of Codex's findings and uncovered **4 additional confirmed defects** (Findings #7–#10) reproduced directly against production modules in isolated Node harnesses;
- Produced a **zero-argument, auto-discovering, strictly read-only runtime eligibility probe** ([`inspect-book-qa-runtime-readonly.js`](inspect-book-qa-runtime-readonly.js)) that isolates the exact failing boundary across all 4 Workspaces and the entire `batchSessions` journal in one paste without mutating the owner's Library.

---

## 1. Confirmed Live Evidence vs. Remaining Failure Boundaries

### 1.1 Confirmed Facts on `prolingo_text_library_d3b_qa_book_a2_manual`

| Signal | Live Owner Observation | Engineering Implication |
| --- | --- | --- |
| Browser & origin | Microsoft Edge · `http://localhost:4173` / `127.0.0.1:4173` | Approved Book QA origin (`isBookQaOrigin` allows `:4173` on loopback). |
| Text DB state | `dbVersion: 2`, `schemaVersion: 2`, `initialized: true`, 4 Workspaces, 92 Segments | **Rules out Codex Finding #2** (empty/uninitialized shell). |
| Web Locks API | `webLocks: available` (`true`) | **Rules out missing Web Locks** as the trigger of Codex Finding #4. |
| Saved `localStorage` preference (`DOC_000001`) | `version-1`, Package selected, recipe present (`revision: 2`), `savedSource: 'local'`, `savedPolicy: 'auto'` | **Key differential vs. new Library.** Single Audio Authority routes playback through `playPackageSlot` rather than Standard Mode. |
| Sampled Split audio bytes (`DOC_000001` / `SEGMENT_000001`) | EN: 4 with byte proof, 4 matching Blobs, 0 missing/mismatched/unresolved.<br>ID: 2 with byte proof, 2 matching Blobs, 0 missing/mismatched/unresolved. | Physical bytes exist and match their committed SHA-256 proofs. **Does NOT prove** any of the 6 RFs matches the active Package rev 2's primary profile, nor that runtime readback/decode succeeds. |
| Browser voice inventory | Probe 1 (EN): **`0`** voices · Probe 2 (ID): **`338`** voices | **Confirms live async `getVoices()` empty-start race** and large Edge voice inventory (338 entries, where Online Natural voices and potential duplicates live). |

### 1.2 Why Verified Local Recordings Can Still Fail Across ALL Playback Controls

Even with 6 intact Blobs on `SEGMENT_000001`, **five concrete runtime boundaries** (all untested by the initial `inspect-book-qa-readonly.js`) can block local playback and collapse every playback control (Play Workspace, Play Card, Play Unit, Play Sentence, Play Heading, and Tap-to-Play) into silent failure:

#### Boundary A — Exact Package Primary Profile vs. the 6 Stored Recordings (`RF` Mismatch / Policy Exclusion) *(Hypothesis — High Likelihood)*
- `inspect-book-qa-readonly.js` (lines 58–66) enumerated **all** `bookAudioRenderReferencesV1` entries across **all** `audioVariants` of `SEGMENT_000001`. It never computed the active Package's expected `RF` (`rf-sha256-*`).
- At runtime ([`App.jsx#L4375-L4413`](../../../../src/App.jsx#L4375-L4413), [`bookQaAudioPackageDomain.js#L220-L255`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L220-L255)):
  - Under `savedPolicy: 'auto'`, `fallbackSteps('auto')` expands to `['auto', 'skip']` ([`bookQaAudioPackageDomain.js#L168`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L168)).
  - Because `'alternative-local'` is **not** in `['auto', 'skip']`, `slot.local` is sliced to length `1` — **only the single primary profile (`slot.local[0]`) is eligible**. Even if one of the 4 EN / 2 ID intact Blobs matches a saved `alternative`, it is ignored.
  - If revision 2 of the Package changed `voiceId`, `rate`, or `pitch` (or if segment text changed, making stored `contentFingerprint` stale), `readBookAudioBinding` returns `'other-profile'` or `'stale'`, skipping all 6 Blobs.
  - Additionally, `inspect-book-qa-readonly.js` never read `preference.policies` (scoped overrides) or `assignment.policy` inside the recipe; a scoped `'skip'` overrides top-level `'auto'` ([`bookQaAudioPackageDomain.js#L171`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L171)).
- Once `playLocal(exact)` returns `false`, execution enters `'auto'` TTS — where **any** of Boundary D's voice conditions causes `playPackageSlot` to skip every step and `forceStopAll()` to erase the `'No permitted audio available'` status in the same microtask (New Finding #8).

#### Boundary B — Library-Wide Cold-Read Journal Poisoning (`needsRefresh = true`) *(Hypothesis — High Likelihood; **New Defect #7 Confirmed in Code & Reproduction**)*
- `inspect-book-qa-readonly.js` (lines 87–92) inspected **only** the `batchSessionId`s referenced by `SEGMENT_000001`'s 6 Blobs. It **never scanned the full `batchSessions` object store**.
- At runtime, the very first `readRuntime()` call after connecting (`recovered === false`) runs `recover()` ([`bookQaAudioSessionService.js#L95-L118`](../../../../src/services/bookQaAudioSessionService.js#L95-L118), [`#L1008-L1020`](../../../../src/services/bookQaAudioSessionService.js#L1008-L1020)), which iterates **every job across the entire Library** (all 4 Workspaces / 92 Segments).
- If **even one** historical unrelated job anywhere in `batchSessions` is not `'committed'`/`'precommit-failed'` and fails `recover()` (for example: `committed-unaccepted` without a commit marker in `meta`, a `committing`/`uncertain` job with a commit marker whose one target recording has missing/corrupt bytes or a deleted variant, or an unexpected job record shape):
  1. `recover()` throws;
  2. `coldRead` catches it, sets `recovered = false`, and calls **`blockWrites()` -> `needsRefresh = true`** ([`bookQaAudioSessionService.js#L1014-L1018`](../../../../src/services/bookQaAudioSessionService.js#L1014-L1018));
  3. `findBookBodyRuntime` swallows the error and returns `null` ([`bookQaBodyAudioService.js#L30-L33`](../../../../src/services/audio/bookQaBodyAudioService.js#L30-L33));
  4. **Every subsequent `getPlaybackReadStamp()`, `readRuntime()`, `readCoverage()`, and `prepareFullUnit()` across all 4 Workspaces fails with `REFRESH_REQUIRED`** — even for `SEGMENT_000001`'s 100% intact, exact-RF-matching Blobs;
  5. `prepareFullUnit` maps `REFRESH_REQUIRED` to `{ status: 'discarded' }` ([`bookQaAudioSessionService.js#L896`](../../../../src/services/bookQaAudioSessionService.js#L896)), causing `executeBookPlan` to call `args.forceStopAll()` without even attempting Split or Browser TTS fallback ([`textStructuredPlaybackSessionService.js#L234-L237`](../../../../src/services/playback/textStructuredPlaybackSessionService.js#L234-L237));
  6. Even clicking **Refresh** fails to recover, because `connection.refresh()` sees `audio.touched === true`, invokes `audio.recover()` again, throws again, and re-latches `needsRefresh = true` ([`bookQaSessionService.js#L203-L212`](../../../../src/services/bookQaSessionService.js#L203-L212)).

#### Boundary C — Strict Reference / Staging Validation or Media Decode Rejection on SHA-256-Matching Blobs *(Hypothesis — Moderate Likelihood; **New Defect #8 Confirmed in Code & Reproduction**)*
- `inspect-book-qa-readonly.js` checked only `blob.size === ref.binary.bytes`, `metaRow.binary?.digest === ref.binary.digest`, and `sha256(blob) === ref.binary.digest`.
- Runtime enforces stricter gates that were not checked:
  1. `validateReferences(variant.metadata.bookAudioRenderReferencesV1)` ([`bookQaAudioDomain.js#L42-L51`](../../../../src/domain/text/bookQaAudioDomain.js#L42-L51)) validates **all** keys in a variant's RF map. If a single sibling RF entry on the same `audioVariant` fails schema/hash validation, `readBookAudioBinding` throws `INVALID_AUDIO_REFERENCES`, which `findBookBodyRuntime` catches and collapses to `null`.
  2. `readBookAudioBinding` checks full canonical descriptor equality (`same(exact.descriptor, entry.descriptor)`), and `staging.read()` ([`bookQaAudioStagingService.js#L125-L127`](../../../../src/services/persistence/bookQaAudioStagingService.js#L125-L127)) checks full canonical `meta.binary` equality (including `format`, `sampleRate`, and exact keys).
  3. **Media decodeability:** An MP3 Blob captured before `a5a11da` (incomplete Edge TTS HTTP stream) or truncated before staging still passes SHA-256 readback (`digest(blob) === stored digest`) yet triggers `audio.onerror` / `audio.play()` rejection in `playStructuredRecording` ([`textStructuredAudioRuntimeService.js#L64-L73`](../../../../src/services/playback/textStructuredAudioRuntimeService.js#L64-L73)), returning `{ status: 'error' }`. In Package Mode, `playLocal` returns `false` and falls into `'auto'` TTS.

#### Boundary D — Asynchronous Voice Inventory (`0 -> 338`) & Strict Edge Voice Matching *(Confirmed Race on Owner's Browser; **New Defects #9 & #10 Confirmed in Code & Reproduction**)*
- Confirmed live on owner's Edge: `speechSynthesis.getVoices()` returned `0` first, then `338`.
- Whenever local playback does not play (via Boundary A, B, or C) and Package `'auto'` TTS runs ([`App.jsx#L4416-L4430`](../../../../src/App.jsx#L4416-L4430)):
  1. **Unawaited empty voice list (New Defect #9):** `playPackageSlot` calls `synth.getVoices()` synchronously. When `inventory.length === 0`, `readBookPackageBrowserVoice` returns `{ status: 'checking', voice: null }`, and `App.jsx#L4422` immediately executes `if (!voice) continue;` — skipping to `'skip'` without waiting for `voiceschanged` or distinguishing `'checking'` from `'unavailable'`.
  2. **Unpaired or unmatched/duplicate voice in Edge's 338-voice list:** `readBookPackageBrowserVoice` requires `matches.length === 1` on `{ voiceURI, name, lang }` ([`bookQaAudioPackageDomain.js#L152-L159`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L152-L159)). If the Package recipe has no confirmed `browser` pairing (`slot.browser === null`), or if Edge exposes `0` matches or `>1` duplicate voice tuples, `'auto'` silently skips.
  3. **Edge Online (Natural) speech error/stall:** If `slot.browser` points to a Microsoft `Online (Natural)` voice (`localService === false`) that fires `onerror` (e.g. offline/throttled), `failed = true` skips to `'skip'`; if it omits terminal callbacks (`onend`/`onerror`), playback hangs pending indefinitely (Codex Finding #6).

#### Boundary E — Effective Package Validation, Authority, Content Stamps, and Intent Rejection *(Audited; Low Likelihood Unless Paired with Standard-Mode Failure)*
- `inspect-book-qa-readonly.js` did not run `valid(preference)` ([`bookQaPackagePlaybackPreferences.js#L26-L29`](../../../../src/services/persistence/bookQaPackagePlaybackPreferences.js#L26-L29)) or `validateRecipe(recipe, doc)` ([`bookQaAudioPackageDomain.js#L79-L90`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L79-L90)).
- If either failed, `bookQaPackagePlaybackPreferences.js#L118` would fall back to `withoutPackage(value)` (Standard Mode). In Standard Mode, missing/rejected local audio still falls back to `speakStructuredTextBrowserTts`, which speaks using the native browser default even when `getVoices()` is empty (`usingNativeDefault = !targetVoice`, [`App.jsx#L4319`](../../../../src/App.jsx#L4319)). Therefore, invalid-recipe fallback to Standard Mode alone would **not** silence all playback unless combined with either a native Browser TTS failure/stall (Finding #6), an intent rejection (`resolveBookPlaybackIntent` returning `null`), or an authority/content-stamp mismatch (`hasCurrentAuthority()` returning `false`).
- Independent source audit of `startStructuredTextPlayback` ([`App.jsx#L4792-L4844`](../../../../src/App.jsx#L4792-L4844)) and `executeBookPlan` ([`textStructuredPlaybackSessionService.js#L85-L145`](../../../../src/services/playback/textStructuredPlaybackSessionService.js#L85-L145)) found no unconditional bug in `bookContentStamp`, `packageAuthorityKey` vs. `readPackageAuthority`, or `standardBookAuthority` on normal connect; however, the new diagnostic probe still verifies every structural precondition (`doc.uid`, `editorModel`, `documentType`, `blocks`/`units`/`segments`, `prefValid`, `recipeValid`) so nothing is assumed.

---

## 2. Why the Existing Library Fails While a Newly Created Library Works

| Dimension | Existing Library (`prolingo_text_library_d3b_qa_book_a2_manual`) | Newly Created Library (Same Build & Edge Profile) |
| --- | --- | --- |
| `localStorage` key `prolingo-book-package-playback-v1:[library, uid]` | **Present** (`version-1`, Package rev 2, `source: 'local'`, `policy: 'auto'`). | **Absent** -> defaults to Standard Mode (`packageId: null`, `Local First`). |
| Effective audio authority | **Package Mode (`playPackageSlot`)** (assuming recipe validates). Strict single-profile primary RF lookup (`alternatives` excluded under `'auto'`); strict single-match Browser TTS fallback; silent skip on any miss. | **Standard Mode (`playStructuredTextChannel`)**. Falls back to `speakStructuredTextBrowserTts` with native browser default even if recordings are missing or `getVoices()` is `0`. |
| Staging DB `batchSessions` journal | **Populated** from historical generations/edits across 4 Workspaces / 92 Segments. Any single unrecoverable job wedges all reads (`needsRefresh = true`) via cold-read `recover()`. | **Empty** (`jobs = []`) — cold-read `recover()` cannot trip on historical jobs. |
| Stored `audioVariants` / RF maps | Multiple variants per segment (4 EN + 2 ID on `SEGMENT_000001`), potential profile drift across Package rev 2, sibling invalid RF, or pre-`a5a11da` truncated MP3s. | Clean empty variants or freshly generated current-build recordings matching current defaults. |
| User-visible feedback on zero-start Package plan | `playPackageSlot` sets `'No permitted audio available'`, then `executeBookPlan` calls `forceStopAll()`, which **immediately wipes `playbackSourceStatus` to `null`** (`App.jsx#L2388`) and logs `'Structured Text playback finished.'` -> every button looks completely dead. | Plays immediately via Standard Mode recordings or native Browser TTS. |

---

## 3. Independent Assessment of Codex's Six Findings

All six findings from [`ProLingo_V6_F4_HF1_Persistence_Investigation.md`](ProLingo_V6_F4_HF1_Persistence_Investigation.md) were independently verified against source at `fe42fff` and isolated Node tests:

| # | Codex Finding | Independent Verdict | Relevance to Owner's Live Failure |
| --- | --- | --- | --- |
| 1 | Audio writes commit then fail receipt validation at 6→7 digit `audioVariant` boundary (`TXTAUDIO_999999` vs `TXTAUDIO_1000000`) | **Agree (Independently Reproduced).** Confirmed in [`textLibraryCommandDomain.js#L1137`](../../../../src/domain/text/textLibraryCommandDomain.js#L1137), [`textLibraryDomain.js#L588`](../../../../src/domain/text/textLibraryDomain.js#L588), and [`bookQaAudioSessionService.js#L326`](../../../../src/services/bookQaAudioSessionService.js#L326). | **Low** for a 92-segment QA Library unless `idCounters.audioVariant` is near 1,000,000 (checked automatically by the new probe). Still a genuine persistence bug to fix. |
| 2 | Aborting initial create-only data transaction leaves unusable empty DB shell (`METADATA_REQUIRED` / `EXISTING_DB_PROTECTED`) | **Agree (Source Confirmed).** Confirmed in [`textDataManagementPersistenceService.js#L157-L171`](../../../../src/services/persistence/textDataManagementPersistenceService.js#L157-L171), [`#L505-L543`](../../../../src/services/persistence/textDataManagementPersistenceService.js#L505-L543). | **Ruled out** for the owner's Library (`initialized: true`, 4 Workspaces, 92 Segments). Genuine bug to fix. |
| 3 | Workspace language edit strands dependent Audio Package metadata (`INVALID_AUDIO_PACKAGE` blocks delete/update) | **Agree (Independently Reproduced).** Confirmed in [`textLibraryCommandDomain.js#L356-L382`](../../../../src/domain/text/textLibraryCommandDomain.js#L356-L382) and [`bookQaAudioPackageDomain.js#L79-L150`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L79-L150). | **Unlikely as sole cause** (stranding falls back to Standard Mode, which still speaks Browser TTS), unless combined with Standard-Mode failure; checked by the new probe. |
| 4 | Cold runtime read couples verified readback to write-capable journal reconciliation and fails when Web Locks are unavailable | **Agree — and Severely Understated (Expanded in New Finding #7).** Missing Web Locks is **ruled out** on the owner's browser (`webLocks: available`), **but** the same cold-read coupling fails **even WITH Web Locks available** whenever *any* unrelated historical job in `batchSessions` fails `recover()`. | **High Likelihood (Expanded Scope).** Directly explains how 6 intact Blobs on `SEGMENT_000001` can all fail at runtime while Web Locks are available. |
| 5 | Accepted Package action completes silently when no eligible source exists | **Agree — and Expanded (New Findings #8, #9, #10).** Confirmed in [`App.jsx#L4375-L4439`](../../../../src/App.jsx#L4375-L4439) and [`textStructuredPlaybackSessionService.js#L274-L295`](../../../../src/services/playback/textStructuredPlaybackSessionService.js#L274-L295). | **Primary Confirmed Mechanism for the Silent Symptom.** Confirmed live that `DOC_000001` has an active Package (rev 2, `local`, `auto`) and `getVoices()` initially returned `0`. |
| 6 | Native speech remains pending when terminal `onend`/`onerror` callbacks are omitted | **Agree (Source Confirmed).** Confirmed in [`audioPlaybackSideEffectService.js#L71-L110`](../../../../src/services/audio/audioPlaybackSideEffectService.js#L71-L110) — no terminal watchdog exists. | **Secondary / Conditional Hypothesis** (e.g., if Edge `Online (Natural)` voice hangs on a workspace/package voice override). Would keep transport stuck active/playing rather than returning immediately to idle. |

---

## 4. Additional Confirmed Defects Discovered Independently

All four defects below were confirmed by source audit and reproduced directly against production modules at `fe42fff`:

### 7. Library-Wide Cold-Read Journal Poisoning & Unrecoverable Refresh Loop *(High Severity — Confirmed & Reproduced)*
- **Source:** [`bookQaAudioSessionService.js#L95-L118`](../../../../src/services/bookQaAudioSessionService.js#L95-L118), [`#L896`](../../../../src/services/bookQaAudioSessionService.js#L896), [`#L1008-L1020`](../../../../src/services/bookQaAudioSessionService.js#L1008-L1020); [`bookQaBodyAudioService.js#L25-L36`](../../../../src/services/audio/bookQaBodyAudioService.js#L25-L36); [`bookQaSessionService.js#L196-L217`](../../../../src/services/bookQaSessionService.js#L196-L217); [`textStructuredPlaybackSessionService.js#L234-L237`](../../../../src/services/playback/textStructuredPlaybackSessionService.js#L234-L237).
- **Reproduction result (with `navigator.locks` available):**
  - Passive coverage on an intact, exact-RF-matching `SEGMENT_000001` recording returned **`'ready'`**.
  - Adding a single unrelated unresolved job in `batchSessions` (`status: 'committed-unaccepted'`, missing commit marker) caused the first `findBookBodyRuntime` call on `SEGMENT_000001` to silently return **`null`** (`recover()` threw `AUDIO_RECONCILIATION_REQUIRED` -> `coldRead` called `blockWrites()` setting `needsRefresh = true` -> `findBookBodyRuntime` caught and swallowed the error).
  - Thereafter, `getPlaybackReadStamp()` and `readCoverage()` both threw **`REFRESH_REQUIRED`**, `prepareFullUnit()` returned **`'discarded'`** (which forces `executeBookPlan` to call `forceStopAll()` without Split/TTS fallback), and even `connection.refresh()` failed with **`AUDIO_RECONCILIATION_REQUIRED`** because `audio.touched === true` forced `audio.recover()` again.
- **Impact:** One broken or unrecoverable historical job anywhere in the Library permanently wedges all verified audio reads across all Workspaces in that Library, with no user-visible error on playback and no way for Refresh to clear it.

### 8. Silent Error Suppression + Immediate Erasure of `'No permitted audio available'` Status *(High Severity — Confirmed & Reproduced)*
- **Source:** [`bookQaBodyAudioService.js#L25-L36`](../../../../src/services/audio/bookQaBodyAudioService.js#L25-L36), [`App.jsx#L4432-L4438`](../../../../src/App.jsx#L4432-L4438), [`textStructuredPlaybackSessionService.js#L280-L295`](../../../../src/services/playback/textStructuredPlaybackSessionService.js#L280-L295), [`App.jsx#L2373-L2390`](../../../../src/App.jsx#L2373-L2390).
- **Defect chain:**
  1. `findBookBodyRuntime` catches **all** exceptions (`REFRESH_REQUIRED`, `INVALID_AUDIO_REFERENCES`, `AUDIO_RECONCILIATION_REQUIRED`, `AUDIO_READBACK_FAILED`, `AUDIO_LOCK_UNAVAILABLE`) and returns `null`, making corrupt metadata, poisoned journals, and ordinary missing recordings indistinguishable. (Reproduced: a single corrupt sibling RF entry on a variant throws `INVALID_AUDIO_REFERENCES` from `readBookAudioBinding`, which `findBookBodyRuntime` silently collapses to `null`.)
  2. When `playPackageSlot` exhausts its policy without starting audio, `App.jsx#L4433` publishes `structuredTextPlaybackSourceStatus` with `'No permitted audio available'`, **and then in the immediately following microtask** `executeBookPlan` exits the loop (`if (!played) break;`), sets `book.completed = true`, logs `'Structured Text playback finished.'`, and calls `args.forceStopAll()`, which executes `setStructuredTextPlaybackSourceStatus(null)` (`App.jsx#L2388`) — wiping the diagnostic status before it can remain visible.

### 9. Synchronous `getVoices()` Race in `playPackageSlot` Treats `'checking'` as Permanent Skip *(High Severity — Confirmed & Reproduced)*
- **Source:** [`App.jsx#L4416-L4422`](../../../../src/App.jsx#L4416-L4422), [`bookQaAudioPackageDomain.js#L152-L159`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L152-L159).
- **Defect:** `playPackageSlot` reads `synth?.getVoices?.() ?? []` synchronously and passes `loaded: inventory.length > 0` to `resolveBookPackageTts`. When the browser has not yet populated `getVoices()` — **confirmed live on the owner's Edge (`0` -> `338`)** — `readBookPackageBrowserVoice` returns `{ status: 'checking', voice: null }`. `App.jsx#L4422` immediately executes `if (!voice) continue;` without awaiting `voiceschanged` (with a bounded timeout) or surfacing `'checking'` to the user.

### 10. Package `custom-tts` / `Browser TTS Only` Silently Fails on Cross-Region Language Tags or Missing Installed Channel Default *(Medium Severity — Confirmed & Reproduced)*
- **Source:** [`bookQaAudioPackageDomain.js#L37-L40`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L37-L40), [`#L152-L159`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L152-L159), [`#L176-L187`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L176-L187); [`App.jsx#L1292-L1299`](../../../../src/App.jsx#L1292-L1299).
- **Defect:** When a Package slot enters `'custom-tts'` (including when the user selects **`Browser TTS Only`**, which forces `['custom-tts', 'skip']` at [`bookQaAudioPackageDomain.js#L170`](../../../../src/domain/text/bookQaAudioPackageDomain.js#L170)) and no explicit `playback.tts` voice is saved (`slot.customTts.voice === null`), runtime falls back to the Standard default voice name (`audition.name`) filtered by `matchingLanguage(voice.lang, language)`.
  - `matchingLanguage('en-US', 'en-GB')` returns **`false`** whenever both tags contain a region subtag (reproduced: returns `{ status: 'unavailable', voice: null }`), even though both are English.
  - When a device has no installed voice for a channel (e.g., `id` -> `audition.name === null`), `readBookPackageBrowserVoice` returns `{ status: 'unavailable', voice: null }` and skips silently — whereas Standard Mode still speaks via native browser default.
  - Note: even if a user tries switching an active Package from `Play Recordings` to `Browser TTS Only` as a workaround, this defect can keep playback silent.

---

## 5. Data-Integrity Implications

1. **The owner's sampled physical audio data is intact.** All 6 sampled references on `SEGMENT_000001` (4 EN + 2 ID) have verified byte proofs and exact SHA-256-matching Blobs in staging. **No mass data loss or schema corruption is indicated.**
2. **Do NOT reset, delete, initialize, regenerate, or run write-capable reconciliation on `prolingo_text_library_d3b_qa_book_a2_manual` before running the read-only runtime probe.** In particular:
   - Calling `readRuntime()` or `connection.refresh()` on a connected session can mutate `batchSessions` job statuses if any unresolved jobs exist;
   - Modifying `localStorage` or switching Packages on the live Library before capturing the read-only probe output would destroy evidence of the exact pre-existing `localStorage` + recipe + journal state.
3. **No schema v2 migration or audio re-generation is warranted** based on any confirmed defect (Codex #1–#6 or New Findings #7–#10).

---

## 6. Recommended Consolidated Correction Scope (For Approval — Not Yet Implemented)

1. **Decouple Verified Reads from Library-Wide Journal Reconciliation (Codex #4 + New Finding #7):**
   - Allow `readRuntime()` and `prepareFullUnit()` to serve exact verified recordings whose own commit proof (`bookAudioRenderReferencesV1` / `fullAudioArtifactsV1` / `bookHeadingAudioV1` + staging `audioMeta` + SHA-256 `audioBlob` + committed marker) passes read-only verification without requiring a Library-wide write lock or mutating unrelated `batchSessions` rows.
   - Isolate unrecoverable historical journal entries so one broken job cannot poison `needsRefresh` across the entire Library or trap `connection.refresh()` in an unrecoverable error loop; expose typed journal diagnostics instead of collapsing everything to `null`.
2. **Preserve Truthful Playback Outcomes & Typed Failure Surface (Codex #5 + New Finding #8):**
   - Stop collapsing `readRuntime` / `readBookAudioBinding` errors (`REFRESH_REQUIRED`, `INVALID_AUDIO_REFERENCES`, `AUDIO_RECONCILIATION_REQUIRED`, `corrupt`, `other-profile`, `stale`) into a bare `null` in `findBookBodyRuntime`.
   - When an accepted playback plan completes with zero started audio (`!played`), **do not** report `'Structured Text playback finished.'` and **do not** erase the terminal playback-source diagnostic in `forceStopAll()`. Retain a clear, non-intrusive status reason (e.g., exact primary recording missing / alternative excluded by policy / voice inventory still loading / no paired Browser voice / audio decode error / journal attention required) while preserving the accepted F3-B UI/UX.
3. **Handle Async `getVoices()` Initialization & Package `custom-tts` Fallback Cleanly (New Findings #9 & #10 + Codex #6):**
   - Wait boundedly for `voiceschanged` (e.g., short bounded await if `getVoices().length === 0` and `speechSynthesis` is supported) before declaring a Package Browser voice unavailable, and distinguish `'checking'` from `'unavailable'`.
   - Preserve strict exact `Auto-Match` voice pairing for `'auto'`, while fixing `'custom-tts'` / `Browser TTS Only` default-voice language compatibility and clear user feedback when a device voice is duplicate or absent.
   - Add an owned, pause-aware terminal speech watchdog (Codex #6) fenced to utterance generation and active session.
4. **Fix Write-Path & Metadata Integrity Defects (Codex #1, #2, #3):**
   - Sort `audioVariants` deterministically (by `id`) during snapshot normalization and receipt comparison without changing allocated IDs (Codex #1).
   - Ensure create-only DB initialization cannot leave an uninitializable empty shell on aborted seed transaction while preserving `EXISTING_DB_PROTECTED` for populated DBs (Codex #2).
   - Guard Workspace language changes against silently stranding dependent Audio Package recipes, or provide an explicit safe inspection/cleanup/migration path (Codex #3).
5. **Qualification Gate:**
   - First confirm the exact owner-specific boundary using [`inspect-book-qa-runtime-readonly.js`](inspect-book-qa-runtime-readonly.js).
   - Reproduce that exact confirmed owner state on an isolated disposable copy, verify the fix across cold reopen, Standard and Package modes, exact recordings, native Edge speech (including async `0 -> N` voice init), and Pause/Resume/Stop/replacement before any UI Freeze or R0 gate.

---

## 7. Remaining Uncertainties & Minimal Owner Action

Because direct DevTools attachment to the owner's Microsoft Edge profile is unavailable, the **single remaining unknown** is which of Boundaries A–E actually fires on `prolingo_text_library_d3b_qa_book_a2_manual` (e.g., whether `SEGMENT_000001`'s 4 EN / 2 ID Blobs match the Package rev 2 primary `RF`, whether `batchSessions` contains an unrelated unrecoverable job, whether `slot.browser` is unpaired or duplicated in Edge's 338 voices, or whether the stored MP3 headers/references fail strict validation).

### Minimal Owner Action (One Paste, Zero Arguments, Strictly Read-Only)

1. In **Microsoft Edge**, open the Book QA origin (`http://localhost:4173` or `http://127.0.0.1:4173`) — **stay on the disconnected Book QA gate** (do not click Connect, Refresh, Initialize, or Play).
2. Open DevTools Console (`F12` -> Console), paste the entire contents of [`docs/milestones/book/F4/inspect-book-qa-runtime-readonly.js`](inspect-book-qa-runtime-readonly.js), and press **Enter** (no parameters needed).
3. Copy and share the printed JSON output. It contains **no authored text, no IDs, and no Blobs** — only:
   - `environment` (`syncVoiceCount`, `asyncVoiceCount`, `duplicateVoiceTuples`),
   - `journalAudit` (complete read-only scan of all `batchSessions` and whether `recover()` would throw),
   - `workspaces` (effective preference/recipe validation, scoped policies, exact primary-vs-alternative `RF` match against the stored Blobs, strict `validateReferences` / `meta.binary` parity, MP3 header class, and Browser voice pairing match counts across all 4 Workspaces).
4. *(Optional, from existing memory only — do not trigger new playback yet)*: Note whether clicking Play on the existing Library returned immediately to idle (button flashed/stayed Play) or stayed stuck in Playing/Pause state with silence.
