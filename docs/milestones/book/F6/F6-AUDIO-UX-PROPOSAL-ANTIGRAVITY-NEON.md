# ProLingo V6 — Independent Audio Experience Exploration & Product Design Proposal

| Field | Value |
| --- | --- |
| **Authoring Agent** | Antigravity (Gemini 4 Neon) |
| **Role** | Independent Senior Product Designer, UI/UX Specialist & Software Architect |
| **Repository** | `nazurinian/prolingo-app` |
| **Target Branch** | `test/text-v2-uat` (explored in isolated worktree branch `exploration/f6-neon`) |
| **Reviewed Baseline** | `5326e487c93a136e21c10fc1db15f81a38828467` |
| **Exploration Environment** | Isolated disposable Book QA Library (`prolingo_text_library_d3b_qa_f6_neon_ux`), A2 Mixed Workspace (*A Journey to London*: 2 Paragraphs, 2 Conversations, 3 Speakers — James, Ticket Officer, Emma — 37 bilingual EN/ID Sentences, Sections & Turns), local fixture TTS server (zero paid API calls) |
| **Viewports Evaluated** | Desktop (`1440 × 900`) and Mobile (`390 × 844`, 2× DPR) |
| **Interactive Prototype** | [`antigravity-neon-assets/prolingo-f6-neon-audio-prototype.html`](./antigravity-neon-assets/prolingo-f6-neon-audio-prototype.html) |

---

## 1. Executive Summary & Findings From Real User Exploration

ProLingo V6 already possesses an unusually capable audio engine beneath the hood: SHA-256 content-addressed offline recordings, multi-speaker conversation casts, per-voice render speed/pitch variants, automatic deduplication when downloading missing audio, transient runtime composition of Sections and Turns, uninterrupted background playback across books, and organized external audio ZIP exports.

However, **approaching the live application fresh as a first-time user reveals a severe gap between engine power and human comprehensibility**. An ordinary learner opening *A Journey to London* does not experience an intuitive audio reader; instead, they encounter **two competing audio universes** (`Standard Mode (A4)` vs `Audio Packages`), **seven overlapping settings entry points**, **four separate voice fields per role and language**, **raw internal engineering jargon** exposed directly in primary labels, and **665 pixels of stacked chrome on Mobile** that push 100% of the book's text below the first screen.

### Top 5 High-Impact Exploration Findings

1. **The Dual-Universe Schism (`Standard Mode` vs `Audio Packages`) Breaks Mental Models**
   Switching between *Standard Mode (No Package)* and an *Audio Package* completely morphs both the Sidebar and the Audio Control Center, hides Standard defaults, changes terminology (`Audio Source` → `Playback Source`, `Local First / Custom Local / TTS Only` → `Play Recordings / Browser TTS Only` + 6-item `When recording is missing`), and splits core capabilities arbitrarily. Ordinary users have no intuitive reason to understand why assigning a separate voice to Complete Paragraphs (Q3), setting a dedicated Title & Headings voice (Q4), tuning per-voice pitch (Q6), or transferring voice settings across devices (Q30) are locked behind creating an "Audio Package".
2. **Listening vs. Recording Split-Brain & Four-Control Voice Wall**
   For every role and language in Standard Mode, users face `Browser Live Voice`, `Exact Recorded Profile Pin`, `Recorded Playback Priority`, AND `Edge Generation Voice` (plus `Listening Speed` vs `Render Rate & Pitch`). Choosing a voice you like while listening does not tell the app to download that voice (Q7); downloading a voice does not automatically tell the app to play it if a pin exists; and `Custom Local` silently falls back to Browser TTS with no explanation when a pinned voice lacks coverage (Q23).
3. **Critical Visibility & Trust Gaps Across Reader, Download Preview, and Recordings**
   - **Reader shows wrong character voices**: In Conversation Card #2 (*Buying a Train Ticket*), even after downloading Ryan for James and Libby for Ticket Officer and activating an Audio Package, every sentence still displays **`Sonia`** beside `JAMES` and `TICKET OFFICER`, alongside a permanently disabled **`Audio`** button whose tooltip leaks `"Audio authoring is unavailable in A1a"`.
   - **Download preview hides which voices will download (Q11)**: For `Current Workspace Recording Settings`, `Verified Preview` lists items like `EN A Journey to London (Main Title) · Generate via Edge` without showing which voice, speaker, or pitch is about to be synthesized.
   - **Recordings inventory lacks sample playback (Q19), skews character progress (Q16), and leaks codec IDs (Q17)**: There is zero way to hear a sample clip of a stored recording anywhere before assigning it; Ryan's 100%-complete lines for James display as `12/37 Sentences ready` (making a complete speaker look 32% done); Full Paragraphs appear as a separate cryptic profile tagged `prolingo-full-v1`; and Full Conversations, Titles, and Headings are invisible in `Recordings` (only revealed behind a manual `Check Coverage & Profiles` button on the `Export & Backup` tab!).
4. **Silent Failure Trap on Non-Edge Browsers & Speed-Lock Surprise**
   New Audio Packages default to `Auto (Matched Browser TTS, otherwise Skip)`, where `Auto-Match` only matches `localService === false` `Microsoft <Name> Online (Natural)` browser voices — producing `0/12 matched` on Chrome, Safari, iOS, Android, and local system voices, causing missing audio to **silently skip** instead of speaking. Worse, switching an active package to `Browser TTS Only` locks both the `Active Package` dropdown and the `Local Speed` sliders with padlocks.
5. **Mobile First-Screen Chrome Overload & Truncated Identity Chips**
   At `390 × 844`, **665 px of top bars, pill rows, duplicated toggle buttons, and status cards plus a 155 px bottom player bar** leave **zero cards and zero sentences visible above the fold**. The Mobile `⚙` drawer has no close button, duplicates the `🔊 1.0×` Quick Audio sheet, and is clipped behind the bottom player bar. In Mobile Audio Control Center, `Aria (en-US) · +15% / +6 Hz` truncates to `Aria (en-US) · +1...`, making speed/pitch variants indistinguishable.

| Current Desktop First Impression | Current Mobile First Impression (Zero Text Above Fold) |
| :---: | :---: |
| ![Current Desktop Reader](./antigravity-neon-assets/evidence/01-desktop-initial-reader.png) | ![Current Mobile Reader](./antigravity-neon-assets/evidence/15-mobile-reader-chrome-overload.png) |

---

## 2. Answers to the 31 Ordinary-User Questions (Current Application)

Every question below was answered through direct hands-on testing in the isolated Book QA library (*A Journey to London* Mixed Workspace) on Desktop and Mobile before reading source code.

> **Status Key:** ✅ Works clearly · ⚠️ Works with high friction / hidden / confusing · ❌ Not supported or broken in live UI

### A. Choosing Voices

| # | Ordinary User Question | Current App Behaviour (Hands-On Verified) | Status |
| - | --- | --- | :-: |
| **1** | How do I choose the English and Indonesian voices that will read my paragraphs? | Open Sidebar (scroll past bottom fold on Desktop) → `Audio Control Center` → `Cast & Playback` → `1. Global Defaults` or `2. Workspace Narrator` → `Edit Narrator`. You must separately pick `Browser Live Voice` (for live TTS) and `Edge Generation Voice` (for downloaded audio). **Friction:** Both EN and ID Edge dropdowns list all 57 voices across EN/ID/Javanese/Sundanese including 11 `Unavailable` voices at the top (`Alfie (UK) · Unavailable`). | ⚠️ |
| **2** | How do I give different voices to the different characters in a conversation? | `Audio Control Center` → `Cast & Playback` → scroll to `3. Workspace Speakers` → click `Edit` on `James`, `Ticket Officer`, or `Emma` (or switch speaker tabs in Package Mode). **Friction:** Card #2 in the Reader still displays stale `Sonia` badges beside James & Ticket Officer even after Ryan & Libby are configured and downloaded (`evidence/11`). | ⚠️ |
| **3** | Can I use one voice for reading a complete paragraph and another for reading individual sentences? | **Not in Standard Mode** (Narrator has only one voice per language). **Only possible in Audio Package Mode**: `Packages & Library` → `Packages` → `Edit Package` → uncheck `Full Paragraph Card uses same voice as Split` (or use `Create from Existing`, which splits `Narrator · Full Paragraph` and `Narrator · Split Sentences`). | ⚠️ |
| **4** | How do I choose the voice that reads the main title and headings? | **In Standard Mode:** Cannot be set independently — a small subtitle under `1. Global Defaults` notes *"Main Title and Card Headings also follow Global voices and recording targets"*. **In Package Mode:** Configurable via the `Title & Headings` tab. | ⚠️ |
| **5** | What if I want one particular sentence or Card to use a different voice? | **Card:** Click `Audio` on the Card → opens ACC scrolled to `Card & Sentence Overrides` → edit → must click `Apply Card Changes` (*"to commit atomically in one transaction"*). Note: Card #2 shows `Emma` as a speaker tab even though Emma never speaks in Card #2. **Sentence:** On the Reader, every sentence's `Audio` button is **disabled** with tooltip `"Audio authoring is unavailable in A1a"`. You must scroll inside ACC → `Card & Sentence Overrides` → `Sentences in This Card` → expand a row (saves immediately without `Apply`, opposite of Card above; supports voice only, no speed/pin/priority). | ⚠️ |
| **6** | How do I change the speaking speed and pitch without affecting the other voices? | **Listening Speed (playback rate):** Adjustable per role/card (`0.5×–2.0×`) in ACC (though locked in Sidebar when Package Mode is on `Browser TTS Only`). **Pitch & Recorded Render Rate:** In Standard Mode, `Render Rate & Pitch` exists **only at `1. Global Defaults`** (affects all voices!). Per-voice pitch requires either `Generate Audio` → `+ Add Variant` → `Custom / Alternative Edge Profile` OR creating an Audio Package (`Edit Package` → `Render Fine-Tuning`). | ⚠️ |

### B. Downloading Audio

| # | Ordinary User Question | Current App Behaviour (Hands-On Verified) | Status |
| - | --- | --- | :-: |
| **7** | I like the voice currently reading this text. How do I download its audio so I can use it again? | **No direct path.** There is no Download button on the Player bar or Reader. Worse, if listening via Browser Live Voice, `Edge Generation Voice` is decoupled; you must open ACC, identify the playing voice, manually select the corresponding Edge voice, and click `Generate Audio…`. (A `Follow Browser TTS` button exists only inside Active Package Mode, and stays locked until you click `Unlock Custom TTS`.) | ❌ |
| **8** | Can I download another voice without changing the voice I am currently listening to? | Yes, via `Generate Audio…` → `+ Add Variant` (or switching Job 1 to `Custom / Alternative Edge Profile`), or by setting an `Exact Recorded Pin` first before changing `Edge Generation Voice`. Capable under the hood, but deeply buried and hard to predict. | ⚠️ |
| **9** | Can I download several different voices for the same character or paragraph? | Yes! Inside `Generate Audio…`, set `Target Scope` to `Role · Specific Speaker` / `Role · Narrator` / `Single Card`, then click `+ Add Variant` (up to 8 jobs in one batch) with independent voices, render rates, and pitches. | ✅ |
| **10** | How do I download audio for my entire book when each character uses a different voice? | Open `Audio Control Center` → `Generate Audio…` → `Target Scope: Whole Workspace`, `Job 1: Current Workspace Recording Settings` → `Confirm & Generate`. Verified empirically: synthesized Ryan/Ardi for James (12+12), Libby/Gadis for Ticket Officer (6+6), and Sonia/Gadis for Narrator/Emma/Titles/Headings accurately in one pass! | ✅ |
| **11** | Before starting a download, how do I know which voices, languages and parts of the book will be downloaded? | `Verified Preview` displays languages (`EN`/`ID`), parts (`Main Title`, `Full Paragraph`, `Split`), and counts (`Synth / Reuse / Ready / Compose Full`) — **but critically omits the voice name, speaker name, and pitch** for `Current Workspace Recording Settings` (`evidence/05`). Even in `Custom` mode, the job header omits pitch (`EN: Aria (en-US) +15%`). | ❌ |
| **12** | How do I download audio for individual sentences, complete paragraphs, conversations, titles and headings? | Inside `Generate Audio…`, `Target Scope` offers 7 granularities (`Whole Workspace`, `Role · Narrator`, `Role · Specific Speaker`, `Single Card`, `Single Section / Turn (Split)`, `Single Sentence`, `Main Title Only`) and `Representations` offers 6 checkboxes + `Split only` / `All (6)`. Note: Full Section/Turn audio is never downloaded (it is composed dynamically from Split). | ✅ |
| **13** | If some audio has already been downloaded, how do I download only what is still missing? | **Works automatically.** Re-running `Generate Audio…` marks existing verified items `Already verified` and synthesizes only missing items (e.g., 44 already verified reused, 44 missing synthesized). Active Packages also expose a `Complete Missing…` shortcut. | ✅ |
| **14** | What happens if a download fails, is cancelled or is interrupted? How do I continue? | Transient 503 errors auto-retry; clicking `Cancel Remaining` preserves already-committed recordings, and re-running skips saved clips. **UX defects:** No visual progress bar (only `Committed / Composed / Remaining` counters); `"No background queue"` traps the user in the modal; cancellation displays raw code **`AUDIO_CANCELLED`** while the bar directly beneath it **still shows a green checkmark `✓ Generating Edge recordings…`** (`evidence/06`); no one-click `Retry Missing` button. | ⚠️ |

### C. Understanding Downloaded Audio

| # | Ordinary User Question | Current App Behaviour (Hands-On Verified) | Status |
| - | --- | --- | :-: |
| **15** | Where can I see all the voices and recordings I have already downloaded? | `Audio Control Center` → `Packages & Library` → `Recordings` sub-tab. **Gaps:** Shows Split and Full Paragraph (`prolingo-full-v1`) profiles, but **hides Full Conversation cards, Main Title, and Headings** — you only see the complete coverage breakdown by going to `Export & Backup` → clicking `Check Coverage & Profiles` (`evidence/14`). | ⚠️ |
| **16** | How do I know whether a particular voice has recordings for the whole book or only part of it? | `Recordings` shows `Split: X/37 Sentences ready · Full Cards: Y/4 ready` (and `Single Card` scope). **Misleading denominator:** Ryan (12/12 of James's lines = 100% complete) shows `Split: 12/37 Sentences ready`, and Libby (6/6 of Ticket Officer = 100%) shows `6/37`, making complete character voices look broken/partial (`evidence/07`). | ⚠️ |
| **17** | If I downloaded the same voice with different speeds or pitches, how do I distinguish those recordings? | On Desktop `Recordings` & Profile Picker: distinguishes `Aria (en-US) · +15% / +6 Hz` vs `Aria (en-US) · Default render`. **Failures:** (1) On Mobile `Exact Recorded Pin`, it truncates to **`Aria (en-US) · +1...`** (`evidence/16`); (2) Full Paragraph duplicates Sonia as `Sonia (en-GB) · Default render · prolingo-full-v1`; (3) Export dropdown dumps raw internal tuples (`EDGE · en-US-AriaNeural · en · render 15% / 6 Hz · prolingo-edge-v1 · mp3-default-v1`). | ⚠️ |
| **18** | How do I know whether I can listen to a complete paragraph, Section or Conversation Turn using existing recordings? | No inline readiness cue exists on Reader paragraphs, Sections, or Turns. Users must open `Packages & Library` → `Recordings` → scroll to **`Full Section / Turn Eligibility (Transient Core2 Composition)`**, select one Card and one Section/Turn from dropdowns, and click `Check Unit Eligibility` one unit at a time (or use Export's hidden `Check Coverage & Profiles` table). | ⚠️ |
| **19** | Can I listen to a sample of an existing recording before deciding to use it? | **No.** There is zero sample/preview Play button in `Recordings`, `Choose Recorded Profile`, `Add to Playback Priority`, `Create from Existing`, or `Edit Package` (`evidence/07`, `evidence/09`). | ❌ |

### D. Listening and Playback

| # | Ordinary User Question | Current App Behaviour (Hands-On Verified) | Status |
| - | --- | --- | :-: |
| **20** | How do I choose whether to listen using the browser's voice or audio I have downloaded? | Sidebar `Quick Audio`: in Standard Mode, `Local First | Custom Local | TTS Only`; in Package Mode, `Play Recordings | Browser TTS Only` + 6-item `When recording is missing`. **Friction:** `Custom Local` is completely opaque to ordinary users, and switching Package Mode to `Browser TTS Only` locks both Package switcher and Speed sliders (`evidence/13`). | ⚠️ |
| **21** | How do I choose which downloaded voice reads each character? | Standard Mode: ACC → `3. Workspace Speakers` → `Edit` → `Choose Recorded Profile` (Pin) or change `Edge Generation Voice`. Package Mode: ACC → `Cast & Playback` or `Edit Package` → Speaker tab → `Pick Existing`. Works, but requires navigating deep layers with zero sample auditioning. | ⚠️ |
| **22** | If I have several downloaded voices, can I decide which voice should be used first? | Standard Mode: ACC → `Advanced · Exact Recorded Pin & Playback Priority` → `+ Add to Playback Priority`. Package Mode: `Edit Package` → `Alternative Local Recordings (0/8)`. **Broken duplicate:** `Book Player Settings` has a legacy `Local recording priority` panel that permanently shows **`No other Ready voice`** even with 9 stored profiles ready! | ⚠️ |
| **23** | What happens if the voice I selected does not have a recording for a particular sentence? | Highly unpredictable across 9 combinations: `Local First` plays another matching/narrator local recording or Browser TTS; `Custom Local` silently fell back to Browser TTS even when Sonia's local recording existed on Card #3; Package Mode's default `Auto (Matched Browser TTS, otherwise Skip)` **silently skips** on Chrome/Safari/iOS/Android when Auto-Match finds 0/12 voices, with no user warning during playback. | ❌ |
| **24** | While listening, how do I know which voice is actually reading the text and where that audio comes from? | **Genuine Strength!** The Bottom Player clearly displays `Narrator · EN · Split · Local Audio · Sonia (UK)` or `Browser TTS · Sonia (UK)`, plus expandable `PLAYBACK INFORMATION` (`SOURCE`, `VOICE`, `RATE`, `SCOPE`, `PROFILE`) and scrubber timeline (`evidence/12`). **Caveat:** Card #2 sentence badges in the Reader still contradict playback by showing `Sonia` instead of `Ryan`/`Libby`. | ✅ |
| **25** | Can I independently choose how complete paragraphs, conversations and individual sentences are played? | Partially: `Book Player Settings` lets you set `Requested audio representation` (`Split Sentences` vs `Full Card`) globally, and `Advanced · Per-Action Profiles` lets you customize Channel Sequence & Repeat independently for `Manual Sentence`, `Manual Card`, `Manual Section / Turn`, and `From Here`. However, you **cannot** set Paragraphs to play as `Full Card` while keeping Conversations on `Split Sentences` (it's a single global toggle). | ⚠️ |
| **26** | If I open another book while listening, what happens to the current playback? | **Genuine Strength!** Audio from the playing book continues seamlessly in the background while you browse another book; the Bottom Player remains anchored to the playing book (`A Journey to London · Playing`), and `Return to Playing` jumps back. **Subtlety:** The left sidebar immediately switches its Quick Audio controls to the viewed book rather than the playing book, which can confuse a user trying to adjust speed for what they hear. | ✅ |

### E. Managing and Reusing Audio

| # | Ordinary User Question | Current App Behaviour (Hands-On Verified) | Status |
| - | --- | --- | :-: |
| **27** | I have finally found a combination of voices I like. How can I keep it for future use? | `Audio Control Center` → `Packages & Library` → `Packages` → `+ From Current Settings` → name it → `Confirm` → then remember to click **`Set Active for Playback`** (newly created packages start inactive, with toast `inactive until activated`). | ⚠️ |
| **28** | What are Standard Mode and Audio Packages? Why would I choose one over the other? | **Unexplained conceptual split.** Copy refers to *"Standard A4 Book audio settings"*, *"No Package (A4)"*, *"Named Workspace recipes referencing verified audio profiles (zero copied bytes)"*, and *"Auto-Matched TTS"*. Ordinary users cannot tell why two modes exist, why creating a package hides Standard Mode, or why Standard Mode lacks Features Q3/Q4/Q6/Q30. | ❌ |
| **29** | How do I reuse my favourite voice configuration without setting everything up again? | **Within the same book:** Switch the `Active Package` dropdown. **Across other books:** **Not possible.** Audio Packages are strictly bound to one Workspace UID; Global Defaults is session-only in Book QA and stores only a single EN/ID fallback, not a reusable multi-speaker cast template. | ❌ |
| **30** | How do I transfer my voice configuration and downloaded audio to another device? | `Export & Backup` → `1. Back Up & Share for ProLingo (Portable ZIP)` → must manually switch from default **`Audio Files Only`** to **`Audio Packages + Audio`** → `Export Package + Audio ZIP`. **Major gaps:** Standard Mode voice settings are NOT exported unless converted into a Package first; and if the target device doesn't have the book text yet, you must perform a **second separate export/import** via `Book Data` → `JSON Transfer`. | ⚠️ |
| **31** | How do I export audio so I can listen to it outside ProLingo? | `Export & Backup` → `2. Export for Phone, Car & Music Players (Listening ZIP)`. **Strength:** Thoughtful organized folders by Card, Section, and Turn with `1× WAV` unit composition and channel/representation checkboxes. **Friction:** `Standard Profile Selection` dropdown exposes raw fingerprint strings (`EDGE · en-GB-SoniaNeural · en · render 0% / 0 Hz · prolingo-edge-v1 · mp3-default-v1 · prolingo-full-v1`) and badge says `1× WAV Contract`. | ⚠️ |

---

## 3. Existing Strengths Worth Preserving

Before redesigning anything, we should protect the genuinely strong foundations already built in ProLingo V6:

1. **Live Playback Provenance in the Bottom Player Bar (`evidence/12`)** — Showing `Narrator · EN · Split · Local Audio · Sonia (UK)` vs `Browser TTS · Sonia (UK)`, the scrubbable `MEDIA TIMELINE` for local recordings, and the expandable `PLAYBACK INFORMATION` panel directly builds learner trust.
2. **Uninterrupted Cross-Book Background Playback** — Switching books while audio continues playing (paired with `Return to Playing`) mirrors modern audiobook/podcast apps and should stay.
3. **Content-Addressed Deduplication & Zero-Byte Audio Packages** — Storing verified recordings once by SHA-256 fingerprint and letting multiple packages/variants reference them without duplicating bytes is architecturally sound and ensures automatic skipping of already-downloaded audio during downloads and retries.
4. **Multi-Variant Batch Generation & Prerequisite Planning** — Being able to queue multiple voice/rate/pitch variants without altering active playback, and automatically planning Split prerequisites for Full Conversations, is a genuinely powerful workflow once surfaced clearly.
5. **Organized External Listening ZIP Export & Additive Portable Backup** — Exporting human-readable folders (`Card / Section / Turn`) for phones, cars, and MP3 players — and additive merge-safe backups — are standout features for real language learners.
6. **Clean Shared Reader Typography (`evidence/13`)** — The Shared Reader's structured `SECTION 1` / `SECTION 2` presentation and `Speakers: • James • Ticket Officer` tags are far cleaner to read than the crowded Classic card stack.

| Strength: Clear Live Provenance in Now Playing | Strength: Complete Coverage Matrix (Currently Buried in Export) |
| :---: | :---: |
| ![Now Playing Provenance](./antigravity-neon-assets/evidence/12-desktop-now-playing-strength.png) | ![Export Coverage Table](./antigravity-neon-assets/evidence/14-desktop-export-coverage-table.png) |

---

## 4. Confirmed Usability Difficulties & Their Root Causes

| # | Confirmed Usability Difficulty | Visual / Live Evidence | Root Cause (Confirmed in Post-Exploration Code Audit) |
| - | --- | --- | --- |
| **D1** | **Dual-mode schism (`Standard Mode` vs `Audio Packages`)** splits features, morphs the entire UI, and leaves users unsure which mode to use. | `evidence/03`, `08`, `10` | `bookAudioPackagesV1` (`bookQaAudioPackageDomain.js`) was added alongside legacy/A4 7-key override metadata (`bookQaAudioOverrideDomain.js` + session-only `bookQaGlobalAudioDomain.js`) instead of becoming the single canonical book cast model. |
| **D2** | **7+ fragmented audio entry points & exact UI duplicates** (`Title and Heading visibility` == `Reading Settings`; `Follow Playback` twice; `Ready to play` twice; `Book Data` twice; `Audio Library` vs `Packages & Library`). | `evidence/01`, `02`, `17` | Incremental layering of Classic Reader toolbar, Shared Reader controls, Sidebar Quick Audio, Book Player Settings modal, and Audio Control Center without a unified information architecture. |
| **D3** | **Listening vs. Recording 4-control voice wall** (`Browser Live Voice`, `Exact Pin`, `Playback Priority`, `Edge Generation Voice`) + 57-voice ungrouped EN/ID dropdowns with 11 `Unavailable` voices at the top. | `evidence/03`, `04`, `09` | UI exposes storage/resolution internals 1:1 instead of centering on a single human choice ("Voice for this role") with progressive disclosure for fallback/tone. |
| **D4** | **Stale `Sonia` badges on Conversation sentences & broken disabled sentence `Audio` button (`"Audio authoring is unavailable in A1a"`).** | `evidence/11` | `TextStructuredPlayer.jsx:575-618` resolves `speakerVoiceName` from Browser TTS override only (ignoring A4 Edge targets & Active Packages), and leaves `bookQaAudioDisabled` permanently disabling sentence `Audio` with a stale milestone A1a tooltip. |
| **D5** | **Broken duplicate `Local recording priority` in `Book Player Settings`** permanently says `"No other Ready voice"` even with 9 stored profiles ready. | Live test (`26a`) | `TextStructuredPlaybackControls.jsx:56-86` reads legacy v1 staging `availableLocalVoices` (always empty in isolated Book QA) instead of Book QA's verified profile inventory. |
| **D6** | **Download Preview omits voices/speakers/pitch**, origin badge falsely says `Workspace Audio (Active Package)` in Standard Mode, and cancellation displays `AUDIO_CANCELLED` above a green `✓ Generating Edge recordings…` bar. | `evidence/05`, `06` | `BookQaGenerateModal.jsx:46` hardcodes `ORIGIN_LABELS.workspace`; preview row renderer ignores `row.request.descriptor` (which already contains `voiceId`, `rate`, `pitch`!); progress banner stays mounted after `AUDIO_CANCELLED` error. |
| **D7** | **Recordings Library lacks sample playback, hides Full Conversations / Titles / Headings, skews speaker denominators (`12/37`), and leaks `prolingo-full-v1`.** | `evidence/07`, `09` | `BookQaAudioLibrarySection` displays flat `profileKey` entries (where `derivationVersion: 'prolingo-full-v1'` creates a duplicate profile), divides every profile by total Workspace sentences, omits `verifyBookAudioCoverage()` summary buckets, and has no audio audition trigger. |
| **D8** | **Auto-Match TTS fails (`0/12`) on non-Edge browsers, causing silent skips + `Browser TTS Only` locks Speed & Package dropdown.** | `evidence/08`, `10`, `13` | `bookQaAudioUiUtils.js:861` requires `voice.localService !== true` + exact `Microsoft <Name> Online (Natural)` regex; `bookQaAudioPackageDomain.js:182` sets `localSpeed: false` and `packageSelection: false` whenever `source === 'tts-only'`. |
| **D9** | **Severe internal jargon & engineering leakage** (`A1a`, `A4`, `Core2 transient Full Unit eligibility`, `durable revision fences`, `commit atomically in one transaction`, `Single-use service preview handle`, `prolingo-edge-v1 · mp3-default-v1`, `1× WAV Contract`). | `evidence/04`, `05`, `07`, `14` | Engineering acceptance criteria terminology was written directly into end-user UI copy. |
| **D10** | **Mobile usability breakdown:** 665 px chrome hides 100% of book content above the fold; `⚙` drawer lacks close button and is obscured behind the bottom player bar; speed/pitch pins truncate (`Aria (en-US) · +1...`). | `evidence/15`, `16`, `17` | Desktop control stacks were wrapped vertically onto 390 px viewports without collapsing secondary controls or separating single-line badges onto responsive rows. |

| Confirmed Defect: Stale `Sonia` Badges & Disabled `A1a` Button | Confirmed Defect: `AUDIO_CANCELLED` + Green Checkmark Bug |
| :---: | :---: |
| ![Stale Sonia & A1a Button](./antigravity-neon-assets/evidence/11-desktop-card2-stale-sonia-a1a.png) | ![Cancelled Green Checkmark Bug](./antigravity-neon-assets/evidence/06-desktop-generate-cancelled-bug.png) |

| Confirmed Defect: Dual-Mode Schism & Locked Auto-TTS | Confirmed Defect: Mobile Truncated Pin & Obscured Drawer |
| :---: | :---: |
| ![Package Active Schism](./antigravity-neon-assets/evidence/10-desktop-package-active-cast-schism.png) | ![Mobile Truncated Pin](./antigravity-neon-assets/evidence/16-mobile-acc-truncated-pin.png) |

---

## 5. Recommended Audio Experience & Visual Designs

### 5.1 Core Conceptual Model: **"One Voice Cast, One Audio Studio, Progressive Depth"**

Ordinary users do not think in terms of *A4 overrides vs. v1 packages vs. exact recorded pins vs. render fingerprints*. They think in four plain concepts:

```mermaid
flowchart LR
    A["1. Book Voice Cast<br/>(Narrator, Characters, Titles)<br/>+ Optional Saved Presets & Library Templates"] --> B["2. Download Audio<br/>(Current Cast or Extra Voices)<br/>with Exact Voice Preview & Retry"]
    B --> C["3. My Recordings<br/>(Voice-Grouped Library)<br/>with Sample Play & Full Readiness"]
    A --> D["4. Listen & Playback<br/>(Downloaded First / Offline Only / Device Voice)<br/>+ Independent Para vs Conv Play Style"]
    C --> D
    A & C --> E["5. Transfer & Export<br/>(1-Step Complete Device Bundle<br/>or Phone/Car Listening ZIP)"]
```

1. **Eliminate the Dual Mode (`Standard Mode` vs `Audio Packages`) → Every Book Always Has an Active "Voice Cast"**
   - Out of the box, every book starts with a ready-to-edit **Default Cast** (backed internally by the clean `bookAudioPackagesV1` model).
   - Every capability (separate Complete Paragraph voice, dedicated Title & Headings voice, per-voice speed & pitch, backup voice order, Card/Sentence exceptions) works identically from minute one — **zero mode-switching, zero hidden controls**.
   - Saving a favorite setup creates a named **Cast Preset** (`British Study Cast`, `Fast American Review`) for this book, OR a **Library Cast Template** reusable across *any* new book in 1 click.
2. **Voice-First Picker With Built-In Audition & Plain-English Fallbacks**
   - Each role (`Narrator`, `James`, `Ticket Officer`, `Emma`, `Titles & Headings`) presents ONE clean language-filtered voice selector grouped into **Downloaded (Ready Offline)**, **Downloadable Neural Voices**, and **Device Voices**, with a **`▶ Sample`** button directly beside it.
   - Replace the 9 opaque playback/fallback combinations with **3 clear Audio Sources** (`Downloaded First`, `Downloaded Only`, `Device Voice Only`) and a single plain-English missing-audio dropdown (`Read with device voice automatically` — works reliably on **every** browser including Chrome/Safari/iOS/Android! — or `Try backup downloaded voice first`, or `Skip`).
   - Playback speed sliders stay **always unlocked** (working seamlessly for both downloaded audio and live device voices).
   - Auto-save changes consistently across Cast, Card, and Sentence (with explicit `Reset` / `Undo`), eliminating the contradictory *"Apply Card Changes atomically"* vs immediate sentence-save split.
3. **Consolidate 7 Scattered Surfaces Into 2 Clean Touchpoints: A Calm Reader + One 5-Tab Audio Studio**
   - **Reader**: Reading first! Single compact toolbar (`Classic | Focus`, `EN → ID | EN | ID`, `Reading & Playback`, `Play All`), accurate character voice badges (`James · Ryan (UK)`), inline Section/Turn offline readiness cues, working Card & Sentence `Voice` popovers, and the upgraded Bottom Player (preserving strong provenance + adding live `1.0×` speed, one-tap `Download Voice`, and clear `Return to Playing` when reading another book).
   - **Audio Studio** (5 concise single-word tabs that fit identically on Desktop & 390px Mobile):
     1. **`Voices`** — Cast presets, Source/Fallback, Narrator (+ separate Complete Paragraph toggle), Characters, Titles & Headings, Card/Sentence exceptions.
     2. **`Download`** — 3-step planner (`What` → `Which Voices / + Extra Voice` → `Pre-Download Voice Breakdown`), visual progress bar, background minimization, and clear **`Retry Missing`** recovery.
     3. **`Recordings`** — Full Book Offline Readiness Matrix (Sentences, Complete Paragraphs, Complete Conversations, Sections & Turns, Titles & Headings) + Voice-Grouped Library (no `prolingo-full-v1` splits!) with **role-aware progress** (`12/12 of James's lines (100%)`), non-truncated tone chips (`Fast +15% · Higher +6 Hz`), and **`▶ Sample`** playback.
     4. **`Playback`** — Consolidates all of `Book Player Settings` (removing the broken priority duplicate), adding **independent Paragraph vs Conversation play style** (e.g., Complete Paragraphs + Sentence-by-Sentence Conversations) plus Title reading and Timing pauses.
     5. **`Export`** — Two clear cards: **1-Step Transfer to Another ProLingo Device** (Book Text + Voice Casts + Downloaded Audio checked by default) and **Listen Outside ProLingo (Phone / Car / MP3)** with clean voice names and folder preview.

### 5.2 Terminology Simplification Table

| Current Internal / Jargon Copy | Proposed Ordinary-User Copy |
| --- | --- |
| `Standard Mode (No Package)` / `No Package (A4)` / `Audio Package` | **Default Cast** / **Saved Cast Presets** (and **Library Cast Templates**) |
| `Local First` / `Custom Local` / `TTS Only` | **Downloaded First** / **Downloaded Only** / **Device Voice Only** |
| `Exact Recorded Profile Pin` + `Edge Generation Voice` | **Voice** (unified picker grouped into *Downloaded* vs *Downloadable* vs *Device*) |
| `Recorded Playback Priority` / `Alternative Local Recordings` | **Backup Voice Order** |
| `Render Rate & Pitch` / `prolingo-full-v1` | **Voice Tone (Recorded Speed & Pitch)** *(internal codec IDs hidden)* |
| `Transient Core2 Full Unit Composition Eligibility` | **Sections & Turns Ready** (shown automatically in Reader & Recordings) |
| `Jobs execute sequentially under durable revision fences` | **Downloads run in order; already-saved clips are skipped automatically** |
| `AUDIO_CANCELLED` + `Committed / Composed / Remaining` | **Download paused — 49 of 54 saved safely** + progress bar + **`Retry 5 Missing`** |
| `Commit atomically in one transaction` / `0 sparse exceptions` | *(Auto-saved with Undo/Reset)* / **1 Card or Sentence Override** |

### 5.3 Visual Designs & Interactive Prototype

> Reviewers can open and click through the full interactive HTML prototype locally at [`antigravity-neon-assets/prolingo-f6-neon-audio-prototype.html`](./antigravity-neon-assets/prolingo-f6-neon-audio-prototype.html) (includes live `▶ Sample` chimes and all Desktop + Mobile views).

#### Desktop Reader — Uncluttered Reading, Accurate Speaker Voices & Working Sentence Override
![Proposed Desktop Reader](./antigravity-neon-assets/mockups/mockup-01-desktop-reader.png)

#### Audio Studio · Tab 1 (`Voices`) — Unified Cast Without Dual-Mode Schism
![Proposed Audio Studio Voices](./antigravity-neon-assets/mockups/mockup-02-desktop-studio-voices.png)

#### Audio Studio · Tab 2 (`Download`) — Exact Voice Breakdown, Extra Voices & Partial Retry Recovery
![Proposed Audio Studio Download](./antigravity-neon-assets/mockups/mockup-03-desktop-studio-download.png)

#### Audio Studio · Tab 3 (`Recordings`) — Full Readiness Matrix, Role-Aware Coverage & Sample Play
![Proposed Audio Studio Recordings](./antigravity-neon-assets/mockups/mockup-04-desktop-studio-recordings.png)

#### Audio Studio · Tabs 4 & 5 (`Playback` & `Export & Transfer`)
| Tab 4 · Independent Paragraph vs Conversation Playback | Tab 5 · 1-Step Device Bundle & Clean Listening Export |
| :---: | :---: |
| ![Proposed Playback Tab](./antigravity-neon-assets/mockups/mockup-05-desktop-studio-playback.png) | ![Proposed Export Tab](./antigravity-neon-assets/mockups/mockup-06-desktop-studio-export.png) |

#### Mobile Experience (`390 × 844`) — Book Content Above the Fold, Non-Truncated Chips & Unified 5-Tab Sheet
- Chrome above Book Title drops from **665 px → 148 px**, revealing Title, Card #1 bilingual sentences, and Card #2 immediately on first paint.
- The redundant `⚙` slide-over drawer is eliminated: `☰` opens the Book Library cleanly with a close button, and `🎛 Audio` opens the single responsive Audio Studio sheet.

![Proposed Mobile Showcase](./antigravity-neon-assets/mockups/mockup-07-mobile-showcase.png)

### 5.4 Design Alternatives Considered & Clear Recommendation

| Dimension | Option A: Incremental Polish (Preserve Standard + Package Modes) | Option B: Unified Voice Cast + 5-Tab Audio Studio *(Recommended)* |
| --- | --- | --- |
| **User Mental Model** | Still requires explaining Standard Mode vs Audio Packages and why features Q3/Q4/Q6/Q30 require creating a Package. | **One mental model ("Voice Cast")** from day one; presets & library templates feel natural and optional. |
| **Engineering Scope** | Low (~1–2 sprints): bug fixes, copy cleanup, preview voice labels, sample playback, mobile header trim. | Moderate (~3 phased milestones): starts with Option A's quick wins, then consolidates UI and bridges A4 into Default Cast. |
| **Data Compatibility** | 100% unchanged. | 100% backward-compatible: reads legacy A4 metadata seamlessly as an implicit Default Cast and persists updates cleanly into `bookAudioPackagesV1`. |
| **Public Release Readiness** | Fixes glaring defects, but first-time users still hit conceptual walls. | **Genuinely intuitive for ordinary users** with zero documentation required. |

**Recommendation:** Adopt **Option B**, delivered cleanly in **three incremental phases** (Section 7) so users immediately benefit from Tier 1 bug/UX fixes while migrating cleanly to the unified Voice Cast studio with zero breaking data changes.

---

## 6. Example User Workflows in the Proposed Design

How ordinary users accomplish all 31 goals in 1–3 intuitive steps:

1. **Choosing & Fine-Tuning Voices for Paragraphs, Characters, Titles, and Single Sentences (Q1–Q6):**
   - Open `Audio Studio → Voices`. Pick English & Indonesian voices for `Paragraph Narrator`, `James`, `Ticket Officer`, `Emma`, and `Titles & Headings` — each filtered by language with **`▶ Sample`** right next to it.
   - Want a separate voice for Complete Paragraphs (Q3)? Check **`Use a separate voice for Complete Paragraphs`** on Narrator.
   - Want slower/deeper Ticket Officer without affecting James (Q6)? Click **`Tune…`** on Ticket Officer to adjust Speed & Pitch for that character only.
   - Want one sentence in Card #2 to use Aria (Q5)? Tap **`Voice`** right on that sentence in the Reader → pick Aria in the inline popover (auto-saved, with `▶ Sample` and `⬇ Download Sentence`).
2. **Downloading What's Playing, Extra Voices, Whole Multi-Speaker Books, or Missing Clips (Q7–Q14):**
   - Like the voice currently reading (Q7)? Tap **`⬇ Download Voice`** right on the Now Playing bar → opens `Download` pre-filled with that voice.
   - Download the entire multi-speaker book (Q10, Q12)? Go to `Download` → `Entire Book`, check desired formats (`Individual Sentences`, `Complete Paragraphs`, `Complete Conversations`, `Titles & Headings`), review **Step 3 Pre-Download Summary** showing exact voice names per speaker (`Ryan UK · 12 lines`, `Libby UK · 6 lines`, etc.) and `already saved (skipped)` counts (Q11, Q13), and click `Download`.
   - Download an extra voice/speed/pitch without changing what's playing (Q8, Q9)? Click **`+ Download Extra Voice`**, choose `Aria (US) · +15% · +6 Hz`, and download in the background while keeping your current playback untouched.
   - Network drops mid-download (Q14)? Progress bar pauses cleanly at `49 saved safely`, showing **`↻ Retry 5 Missing Clips`**.
3. **Understanding & Sampling Downloaded Audio (Q15–Q19):**
   - Open `Audio Studio → Recordings`. The top **Book Offline Readiness** grid instantly answers whether Sentences (`74/74`), Complete Paragraphs (`4/4`), Complete Conversations (`4/4`), Sections & Turns (`11/11`), and Titles (`10/10`) are ready offline (Q15, Q18).
   - Each voice card shows **role-aware progress** (`✓ 12/12 of James's lines (100%) · 12/37 of full book`) (Q16), full non-truncated tone chips (`Fast +15% · Higher +6 Hz` vs `Normal`) (Q17), and a one-tap **`▶ Sample`** button to hear an actual stored recording before assigning it (Q19).
4. **Listening, Priority, Fallbacks & Cross-Book Playback (Q20–Q26):**
   - Choose **`Downloaded First`**, **`Downloaded Only`**, or **`Device Voice Only`** in the Sidebar or Studio (Q20), with speed sliders always unlocked.
   - Set backup voice order in **`Backup Voice Order…`** (Q22) and choose plain-English missing behavior (`Read with device voice automatically` works on every browser — never silently skips!) (Q23).
   - Set **Complete Paragraphs** to play as Complete Paragraph while **Conversations** play Sentence-by-Sentence in `Audio Studio → Playback` (Q25).
   - Watch live provenance (`James · EN · Ryan (UK) · Downloaded`) on the Bottom Player (Q24), and freely browse another book while audio continues with a one-tap `Return to Playing` button (Q26).
5. **Saving, Reusing Across Books, Transferring & External Export (Q27–Q31):**
   - Click **`💾 Save Preset`** for this book or **`⭐ Save as Library Cast Template`** to apply the same Narrator + Speaker cast to any brand-new book (Q27–Q29).
   - Open `Export & Transfer`: export a **1-Step Complete Bundle (.zip)** (Book Text + Voice Casts + Downloaded Audio) to move seamlessly to a phone/second laptop (Q30), or click **`Export Listening ZIP`** with human-readable voice labels and folder preview for car stereos and music players (Q31).

---

## 7. Engineering Feasibility, Trade-Offs & Implementation Roadmap

Post-exploration inspection of ProLingo's architecture (`src/domain/text/`, `src/services/audio/`, `src/components/text/book/`) confirms that **the existing core audio storage, SHA-256 identity, generation, coverage, and transfer engines are remarkably well-engineered and already support nearly everything proposed** — without altering IndexedDB binary schemas or breaking v1/v2 data compatibility.

### 7.1 Architectural Compatibility Assessment

| Capability | Existing Foundation Inspected | Compatibility & Effort |
| --- | --- | --- |
| **Voice Names in Download Preview (Q11)** | `bookQaGenerateMissingService.js:217` already attaches `row.request.descriptor` (`voiceId`, `rate`, `pitch`) and speaker/card IDs to every planned row. | **Presentation-only** (zero backend/service change). |
| **Sample Playback of Stored Clips (Q19)** | `bookQaAudioSessionService` / IndexedDB `read(fingerprint)` already retrieves verified MP3/WAV blobs cleanly; creating a short-lived `URL.createObjectURL(blob)` in an isolated audition `<audio>` element works offline with zero server calls. | **Small service + UI helper** (zero schema change). |
| **Voice-Grouped Library + Full Coverage Matrix (Q15–Q18)** | `verifyBookAudioCoverage()` (`bookQaAudioCoverageService.js:53`) already computes all 8 buckets (`split`, `full-paragraph`, `full-conversation`, `main-title`, `paragraph-heading`, `conversation-heading`, `section-composition`, `turn-composition`). `verifyBookRecordedProfileCatalog()` already maps `readySlots` by `ownerUid`, `speakerId`, and `representation`. Grouping by `(voiceId, rate, pitch)` visually merges `derivationVersion: null` and `prolingo-full-v1` while preserving exact internal keys underneath! | **Presentation + selector aggregation** (zero schema change). |
| **Fixing Reader Badges, A1a Button, Duplicate Priority, Cancel Banner, & Auto-TTS Lock** | Isolated to `TextStructuredPlayer.jsx:575-618`, `TextStructuredPlaybackControls.jsx:56-86`, `BookQaGenerateModal.jsx:46`, `bookQaAudioUiUtils.js:861`, and `bookQaAudioPackageDomain.js:182`. | **Low-risk targeted fixes** (preserve exact package schema). |
| **Unified "Default Cast" Bridging Standard (A4) & Packages (`bookAudioPackagesV1`)** | `bookAudioPackagesV1` already supports `narrator (split + full)`, `heading`, `speakers[]`, `exceptions[]`, `alternatives[8]`, `policy`, and per-role `rate/pitch` inside `document.metadata`. An implicit "Default Cast" adapter can synthesize a live recipe view from existing A4 metadata on read and materialize it into `bookAudioPackagesV1` on first edit (preserving full compatibility with existing libraries and portable exports!). | **Moderate domain/state refactor** (100% backward-compatible with schema v2; no IndexedDB migration). |
| **Cross-Book Library Cast Templates (Q29)** | Currently `bookAudioPackagesV1` requires `workspaceUid === document.uid`. Adding an optional library-level `castTemplatesV1` collection (storing role slots: `narrator`, `heading`, `speakerSlots[]`, `policy`, without UID exceptions) applies cleanly to any new Workspace by positional/label speaker mapping. | **Additive optional metadata** (zero breaking change). |
| **1-Step Complete Book Bundle Transfer (Q30)** | Both `Book JSON` (`textExternalJsonDomain.js`) and `Portable Package + Audio ZIP` (`bookPortablePackageDomain.js` + `bookPortableAudioService.js`) already have validated serializers and lineage-based remapping. Wrapping them into one archive manifest (`prolingo-book-bundle-v1.json`) imports Text first and Package+Audio second atomically. | **Additive archive format** (keeps legacy ZIP & JSON imports 100% supported). |
| **Independent Paragraph vs Conversation Play Style (Q25) & Background Download Queue (Q14)** | Playback preferences can split `requestedRepresentation` into `paragraphRepresentation` (`split | full`) and `conversationRepresentation` (`split | full`) with backward fallback to legacy single key. Lifting generation state out of `BookQaGenerateModal` into a session-level `bookQaDownloadManager` service enables non-blocking "Minimize to Background" downloads with a compact top/bottom progress pill. | **Moderate service refactor** (cleanly isolated, no schema change). |

### 7.2 Practical Phased Implementation Roadmap

#### Phase 1 — Presentation Polish & Confirmed Defect Fixes *(Low Risk, Immediate Impact)*
- Fix `TextStructuredPlayer.jsx` to display resolved Edge/Package character voices (`Ryan`, `Libby`) instead of stale `Sonia`, and re-wire the disabled `"unavailable in A1a"` sentence `Audio` button to an inline Sentence Voice/Download popover.
- Remove the broken legacy `Local recording priority` duplicate from `Book Player Settings` (`TextStructuredPlaybackControls.jsx`), the duplicate `Title and Heading visibility` accordion, and the hardcoded `Workspace Audio (Active Package)` label in `BookQaGenerateModal.jsx`.
- Fix the `AUDIO_CANCELLED` green-checkmark state bug, add a real progress bar + `Retry Missing` CTA, and surface exact voice/speaker/pitch labels inside `Verified Preview` from `row.request.descriptor`.
- Filter EN/ID Edge voice pickers by language (hiding unavailable voices into a collapsed group), eliminate internal jargon (`A4`, `Core2`, `prolingo-full-v1`, `durable revision fences`, `1× WAV Contract`, raw fingerprint strings in Export), and unlock playback speed sliders in `Browser TTS Only` mode.
- Make Browser TTS fallback gracefully use any matching language voice (not just `Microsoft <Name> Online (Natural)`) so Chrome, Safari, iOS, and Android users never experience silent skips.
- Slim the Mobile Reader header chrome (`665 px → ~150 px`), fix the Mobile `⚙` drawer overlap/close issue, and prevent Mobile tone chip truncation (`+15% · +6 Hz`).

#### Phase 2 — Unified 5-Tab Audio Studio & Interaction Consolidation *(Medium Risk, High UX Payoff)*
- Consolidate Sidebar Quick Audio, Audio Control Center, Packages & Library, and Book Player Settings into the single **5-tab Audio Studio** (`Voices`, `Download`, `Recordings`, `Playback`, `Export`).
- Add **`▶ Sample`** offline auditioning to every stored recording card and voice dropdown.
- Replace flat `profileKey` rows in `Recordings` with **Voice + Tone grouped cards**, **role-aware completion counts** (`12/12 of James's lines`), and the promoted **Book Offline Readiness Matrix** (plus inline Section/Turn readiness dots on Reader cards).
- Add one-tap **`⬇ Download Voice`** on the Now Playing bar, consistent auto-save with Undo/Reset across Cast/Card/Sentence, and filter Card Overrides to show only characters speaking in that Card.
- Split playback representation preference into independent **Paragraph** vs **Conversation** play style toggles.

#### Phase 3 — Unified Default Cast, Library Templates, Background Downloads & 1-Step Transfer *(Architectural Investment)*
- Unify Standard Mode (A4) and Audio Packages under a single **Active Voice Cast** model backed by `bookAudioPackagesV1`, transparently reading/upgrading legacy A4 Workspace metadata with zero data loss.
- Add **Library Cast Templates** (`castTemplatesV1`) so learners can save a favorite multi-speaker voice setup once and apply it to any new book.
- Move download execution into a non-blocking session-level **Background Download Queue** (allowing users to minimize progress and keep reading/listening).
- Ship **1-Step Complete Book + Cast + Audio Bundle (.zip)** transfer alongside existing Portable ZIP, Listening ZIP, and Book JSON formats.

---

### Supporting Evidence Index

- **Interactive Prototype:** [`antigravity-neon-assets/prolingo-f6-neon-audio-prototype.html`](./antigravity-neon-assets/prolingo-f6-neon-audio-prototype.html)
- **Proposed UI Mockups (7 PNGs):** [`antigravity-neon-assets/mockups/`](./antigravity-neon-assets/mockups/)
- **Current-State Exploration Evidence (17 Desktop & Mobile Screenshots):** [`antigravity-neon-assets/evidence/`](./antigravity-neon-assets/evidence/)
