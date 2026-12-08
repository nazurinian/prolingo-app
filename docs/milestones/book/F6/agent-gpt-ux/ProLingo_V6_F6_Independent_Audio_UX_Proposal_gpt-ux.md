# ProLingo V6 F6 — Independent Audio Experience Proposal

**Agent:** `gpt-ux` (independent; no other designer's proposal was read) · **Branch:** `test/text-v2-uat` · **Reviewed baseline:** `5326e487c93a136e21c10fc1db15f81a38828467`
**Method:** real UI run on an isolated disposable Book QA library (`prolingo_text_library_d3b_qa_f6ux`, "A2 demo": *A Journey to London* mixed workspace — 4 Cards, 37 sentences, Narrator + James / Ticket Officer / Emma), driven in headless Edge at Desktop 1440×900 and Mobile 390×844 (scripts in `tools/`). Source code was read only afterwards (§7).

> **Honesty note on evidence.** I opened and inspected every audio surface (Quick Audio, Audio Control Center, Generate Audio, Recordings, Packages, Export & Backup, Card overrides, Book Player Settings, mobile equivalents). I did **not** run an actual Edge generation, playback with real recordings, ZIP export/import, or an interrupted download: the library had 0/74 recordings and I avoided network/paid synthesis. Answers marked ◐ below are derived from visible UI text + code reading, not from observed execution. Mobile coverage is thinner than desktop (Control Center was verified via the card-audio entry; Generate/Recordings on mobile were not separately captured).

Evidence: [`evidence/`](evidence/) · wireframes: [`wireframes.html`](wireframes.html) / [`evidence/wireframes.png`](evidence/wireframes.png)

---

## 1. Findings from hands-on exploration

![first screen](evidence/01-desktop-first-screen.png)

**First impression.** The reader is clean, but audio is scattered across **seven** surfaces: sidebar *Quick Audio · Global* (source, speed), *Audio Control Center* (3 tabs), per-Card *Card* and *Audio* buttons, *Book Player Settings*, *Title and Heading visibility*, *Reading Settings*, and the top-bar *Book Data*. Status is also dual: the Card header says `Ready 0/16 · Missing 16`, the workspace says `READY 0/74 · Missing 74`, the sidebar `0/74 Split ready` — three numbers, no sentence telling a newcomer *"nothing is downloaded yet; tap here to fix"*.

**Two parallel voice systems.** Control Center → Cast & Playback shows, for each language, a *"Browser Live Voice"* (listening) **and** a separate green *"Recording · Edge Generation Defaults"* voice (what gets downloaded). Every speaker row has both (`TTS: Browser default · Recording: Follows target`). A user has to understand "live" vs "recorded" before they can choose "the voice that reads my paragraph".

![Control Center](evidence/d1-acc.png)
![Narrator and speakers](evidence/d2-acc-scroll2.png)

**Generate Audio is the strongest screen** — it already answers "what will happen": Target scope, Channels, six Representations, Variant jobs, and a *Verified Preview* with `Synth 74 · Reuse 0 · Ready 0` and a per-line list.

![Generate](evidence/d3-generate.png)

**Library/coverage is jargon-heavy.** Recordings tab: `Verified Recordings Inventory`, `ACTIVE AUTHORITY: No Package (A4) — Blank optional excluded`, `Preferred exact playback: Mixed (3 profiles across 37 slots)`, and *"Full Section / Turn Eligibility (Transient Core2 Composition)"*.

![Recordings](evidence/d6-recordings.png)

**Packages vs Standard Mode** is explained as *"Named Workspace recipes referencing verified audio profiles (zero copied bytes)"*; an empty state offers `From Current Settings / Create from Existing / + Empty Recipe`. A banner in Cast & Playback says *"Standard Mode is active … Want reusable named casts and Auto-Matched TTS?"*

![Packages](evidence/d4-lib.png)

**Export & Backup** mixes three different goals on one scroll: (1) Portable ZIP for ProLingo, (2) additive import, (3) *Listening ZIP for phone/car*, each with its own Voice Source/Channels/Profile selector.

![Export](evidence/d5-export.png)

**Per-Card overrides** are thorough (Card Generic / James / Ticket Officer / Emma, Listening vs Recording, `Exact Recorded Profile Pin`, `Recorded Playback Priority`, *Apply Card Changes* commit) but live ~4 scroll-screens deep in the Control Center, and the Card's own *Audio* button opens that same big dialog.

![Card overrides](evidence/d9-conv-card-audio.png)

**Playback settings** (`Global sequence EN only / Global order / Global repeat`, `Tap to Play`, `Continue From Here`, `Follow Playback`, `Per-Action Profiles (Sentence, Card, Section/Turn, From Here)`) are powerful but unrelated, in wording, to "which voice".

![Player settings](evidence/d8-player-settings.png)

**Mobile.** Sidebar becomes an *Open Controls* sheet (library + Quick Audio); the Control Center tabs shorten to *Cast / Packages / Export* and render as one long scroll. Usable, but the 5-section Cast page is long on 390px.

![Mobile controls](evidence/m4-controls.png) ![Mobile cast](evidence/m6b-card-audio-controls-scrolled.png)

## 2. Answers using the current application

Legend: ✅ clear & done in few steps · 🟡 possible but needs knowledge · ❌ not discoverable / no direct answer · ◐ inferred from UI/code, not executed.

| # | Question | Current answer (path) | |
|---|---|---|---|
| 1 | Choose EN/ID voices for paragraphs | Control Center › Cast: *Workspace Narrator › Edit Narrator* (EN/ID rows). Separate *Listening (browser)* vs *Recording (Edge)* voice. | 🟡 |
| 2 | Different voices per character | Cast › *Workspace Speakers* › Edit per speaker (EN+ID each). | ✅ |
| 3 | Paragraph voice vs sentence voice | Representation is chosen at play time (*Split Sentences* vs *Full Card*) in Book Player Settings; voice itself is per Narrator, not per representation. A separate paragraph-vs-sentence voice isn't offered. ◐ | ❌ |
| 4 | Voice for main title/headings | Text on screen: *"Main Title and Card Headings also follow Global voices"*; per-heading target in *Book Player Settings › Title and Heading playback*. No dedicated heading-voice control found. | 🟡 |
| 5 | One sentence / Card different voice | Control Center › *Card & Sentence Overrides* (~4 scrolls deep) or Card › *Audio*. | 🟡 |
| 6 | Speed/pitch without affecting others | Speed: per-voice slider (listening). Pitch/rate for recording: *Render Rate & Pitch* (global), per Speaker via Edit. Scope labels "Inherited / Custom" help. | 🟡 |
| 7 | Download the voice I'm hearing | No "download this" on the player. Path: Control Center › Packages & Library › Recordings › *Generate Audio…* then set scope/voices. | ❌ |
| 8 | Download another voice without changing the listening voice | Yes in principle: recording voices are separate from browser/listening voice, and *Generate* supports **variant jobs** with independent voice/rate/pitch. ◐ | 🟡 |
| 9 | Several voices for the same character/paragraph | Generate › *Add Variant* (up to 8 jobs). ◐ | 🟡 |
| 10 | Whole book, each character different voice | Generate › Target scope *Whole Workspace* + "Current Workspace Recording Settings" (uses each speaker's recording voice). Preview lists lines. | ✅ |
| 11 | Know voices/languages/parts before download | Generate › Verified Preview (`Synth/Reuse/Ready`, per-line "Generate via Edge" list). Best-in-app. | ✅ |
| 12 | Sentences, paragraphs, conversations, titles, headings | Generate › six *Representations* checkboxes. | ✅ |
| 13 | Only what's missing | Preview shows Reuse vs Synth, so only Synth lines run ◐; no explicit "Download missing" button label. | 🟡 |
| 14 | Failure / cancel / interruption | Not exercised. Code has revision fences + recovery (§7); no user-facing "Continue (N left)" seen. | ◐ ❌ |
| 15 | Where are all my downloaded voices | Packages & Library › Recordings › *Verified Stored Profiles* — scoped (Active Workspace) and 0 shown here. | 🟡 |
| 16 | Whole book or part? | Tiles `Split ready n of 74`, per-language "stored profiles". Per *voice* coverage not shown. | 🟡 |
| 17 | Same voice, different speed/pitch | Distinguished only by exact-profile tuples (rate, pitch, renderer…); labels are technical. ◐ | ❌ |
| 18 | Can I play a whole paragraph/section/turn from existing recordings | *Check Unit Eligibility* (Card + Section selectors) under "Transient Core2 Composition". | ❌ (jargon) |
| 19 | Sample before choosing | A sample domain exists in code; I found no sample control on the screens I visited. ◐ | ❌ |
| 20 | Browser voice vs downloaded | Quick Audio / Cast: *Local First · Custom Local · TTS Only / Browser TTS Only*. | 🟡 |
| 21 | Which downloaded voice reads each character | *Advanced · Exact Recorded Pin & Playback Priority* (global) and per-Card pins. | ❌ (buried, jargon) |
| 22 | Decide which voice is used first | *Recorded Playback Priority › Add to Playback Priority*. | 🟡 |
| 23 | Missing recording for a sentence | `Local First` implies browser fallback; `Custom Local` presumably not. Not stated at the point of choice. ◐ | 🟡 |
| 24 | Which voice is actually reading & source | Now-playing bar shows title + state; per-line voice/source not visible while idle (not exercised during real playback). | ◐ |
| 25 | Paragraph / conversation / sentence independently | Book Player Settings: representation, boundary, *Per-Action Profiles (Sentence, Card, Section/Turn, From Here)*. | ✅ (powerful) |
| 26 | Open another book while playing | Not exercised. | ◐ |
| 27 | Keep a combination for later | *Packages › From Current Settings*. | 🟡 |
| 28 | Standard Mode vs Packages | Banner + Packages tab explain "reusable named casts". Terms "Standard Mode (No Package)" read as *absence* of a feature. | ❌ |
| 29 | Reuse favourite config | Activate package from header dropdown. | ✅ once understood |
| 30 | Move config + audio to another device | Export & Backup › *Portable ZIP* (Audio Packages + Audio / Audio Files Only) and Additive Audio Import. | 🟡 |
| 31 | Export audio for outside use | Export & Backup › *Export for Phone, Car & Music Players (Listening ZIP)*, folders by Card/Section/Turn, WAV. | ✅ (but far down) |

Tally of my 31: ~7 ✅, ~12 🟡, ~7 ❌, ~5 ◐. The *capabilities exist for nearly all*; the problem is mental model and placement.

## 3. Strengths worth preserving

1. **Verified, deterministic recording identity** (engine, voice, language, rate, pitch, renderer, codec, schema, derivation) — enables dedupe, safe reuse, honest "Reuse vs Synth".
2. **Generate preview** with counts and per-line list — the model for "know before you tap".
3. **Per-language speaker casting** and layered inheritance (Global → Workspace → Card → Sentence) with *Inherited/Custom* chips and Reset buttons.
4. **Package = zero-copy recipe**; **additive, SHA-verified import**; **Listening ZIP** with human-readable folders.
5. Atomic *Apply Card Changes / Discard*; revision fences; isolation of Book QA storage.
6. Reader controls (Follow Playback, Return to Playing, From selected) are genuinely good.

## 4. Confirmed usability difficulties and their causes

| ID | Difficulty | Cause (observed) |
|---|---|---|
| D1 | "Which voice reads this?" has two answers (browser vs Edge) | Listening and Recording are modelled as separate assignments everywhere (UI mirrors storage) |
| D2 | No path from "I like this voice" → "download it" | Download lives only in Control Center › Library › Recordings; Reader/player never offers it |
| D3 | Can't tell what I own | Coverage scoped to Active Workspace; no per-voice coverage; engineering terms (Authority, Exact pin, Core2) |
| D4 | Same voice at 0.8× vs 1.0× indistinguishable | Identity tuple is exposed raw, no human label |
| D5 | Standard Mode vs Packages feels like a hidden "pro" feature | Naming by absence; separate empty state; header dropdown |
| D6 | Three coverage numbers disagree in unit (16 / 74 / sentences) | Split EN+ID slots counted differently per surface |
| D7 | Fallback behaviour and playback source invisible | Source labels only inside Advanced; no per-line badge in the player while idle |
| D8 | Export/Backup/Listening export mixed together | One scroll, three goals, three voice selectors |
| D9 | Overrides 4 screens deep, Card button opens whole Control Center | One monolithic modal |
| D10 | Mobile = long scroll in one sheet | Desktop modal compressed, not redesigned |

## 5. Recommended audio experience

Core idea: stop exposing *storage kinds* (Listening / Recording / Package / Authority) and expose three everyday verbs on a single **Voices** area:

1. **Cast** — *who speaks with which voice* (Narrator, Titles & headings, each Speaker; EN+ID). A **Voice** is voice + speed + pitch and is the unit users pick, download, sample and see coverage for. "Ryan · slow 0.8×" is a first-class, labelled thing.
2. **Get audio** — *download what's missing* for a chosen scope, for the voices already in the Cast (plus optional "also download another voice").
3. **Play with** — one 3-way choice: **Best available** (downloaded first, browser fills gaps and says so) · **Downloaded only** · **Browser voice only**.

Supporting ideas:
- **One voice picker, three groups**: *On this device for this book* (with coverage) · *Can be downloaded* (▶ preview) · *Browser (instant)*. Picking a not-yet-downloaded voice shows inline "47 lines missing — Download / Use browser until then". This removes the Listening-vs-Recording split from the user's view.
- **"Standard Mode / Packages" → "Cast" / "Saved casts".** There is always a *current cast*; **Save as…** makes it reusable, shown in a header dropdown. No "no package" state.
- **My downloads**: per-voice cards with coverage bar, sample ▶, "Complete it", and a plain-language "Can I play this whole paragraph/turn from downloads?" check.
- **Player always says** "*Libby · Downloaded*" or "*Browser (not downloaded)*" for current and next line.
- **Share & export**: *Move to another device* (backup file) vs *Listen elsewhere* (audio files), separated.
- **Failure model**: Pause/Cancel keep finished items; "Interrupted — 54 left — Continue".
- **Advanced stays**: exact pins, priority lists, per-action profiles move behind *Exceptions › Manage…* and *Advanced*.

Wireframes (desktop + mobile):

![wireframes](evidence/wireframes.png)

### Alternatives considered
| Option | Pros | Cons |
|---|---|---|
| **A. Recommended: Voices area, "voice = voice+speed+pitch", derived from existing data** | Big clarity gain, mostly UI + derived selectors | Needs label/coverage selectors, voice picker is new component |
| B. Keep Control Center, rename + add guided "Download this voice" shortcuts | Cheapest, lowest risk | Leaves D1/D5 mental-model split |
| C. Wizard-first ("Set up audio for this book") | Best for first run | Poor for power users; still needs A underneath |

**Recommendation: A, shipped incrementally, with B's shortcuts first (Phase 1) and C as an optional first-run overlay on top of A.**

## 6. Example workflows (proposed)

| Goal | Steps |
|---|---|
| Cast Ticket Officer with Libby | Voices › Ticket Officer › EN picker › Libby ▶ preview › *Use this voice* (prompt: "Download 24 lines?") |
| Narrator one voice for paragraphs, another for sentences | Not a user concept; "Narrator" voice covers both, per-Card/sentence exceptions via *Exceptions* |
| Download the whole book, every character a different voice | Get audio › Whole book › (voices pre-filled from Cast) › preview `Have 38 / Download 124 / ≈9 MB` › *Download missing* |
| Download a second voice for a character | Get audio › *Also download another voice…* › pick "James · EN · Ryan slow 0.8×" |
| Resume after interruption | Reopen › banner *Continue (54)* |
| See what I own & sample | My downloads › voice card ▶ Sample |
| Save favourites / transfer | Cast: *Save as…* · Share & export › *Create backup file* / *Restore…* · *Export audio files* for car/phone |
| Mid-listen: "I like this voice" | Player chip “Libby · Downloaded” → *Get this voice for…* (shortcut into Get audio) |

## 7. Engineering feasibility (read after UX exploration)

**Code facts** (`src/domain/text`, `src/services`, `src/components/**/BookQa*`):
- Recording identity: `bookQaRecordedProfileDomain.js` → key `[engine, voiceId, language, rate, pitch, rendererVersion, codecProfile, schemaVersion, derivationVersion]` (`getBookRecordedProfileKey`). **This is a ready-made basis for a user-facing "Voice" = (voiceId, rate, pitch)** — no schema change; a label function and a grouping selector suffice.
- Packages: `bookQaAudioPackageDomain.js` (`BOOK_AUDIO_PACKAGES`, `resolveBookPackageSlot/Tts`, 16/workspace max) already store named recipes referencing profiles; "current cast" = Standard Mode effective settings. Mapping UI "Save as…" ⇒ existing *From Current Settings*.
- Coverage: `bookQaAudioCoverageService.js`, `useBookQaBodyCoverage.js`, `bookQaBodyAudioDomain.js` (`getBookBodyGenerationRequests`, `planBookConversationFullGeneration`) already compute Synth/Reuse/Ready — suitable for "Get audio" preview and per-voice coverage.
- Transfer: `bookPortableAudioDomain/Service`, `bookQaTransferDomain`, `bookPortablePackageDomain` (package companion + `remapBookPackageCompanion`) — the backup / move flow is present; Listening ZIP exists.
- UI size / risk: `BookQaPackagesPanel.jsx` ≈143 KB, `BookQaWorkspaceAudioSection.jsx` ≈93 KB, `BookQaCardsAudioSection.jsx` ≈80 KB, `BookQaGenerateModal.jsx` ≈73 KB, `BookQaTransferSection.jsx` ≈65 KB, `App.jsx` ≈500 KB — heavy, so reorganise by wrapping/reusing sections, not rewriting.

**Classification**

| Layer | Items | Effort/risk |
|---|---|---|
| **Presentation (copy/IA)** | Rename Standard Mode→"Current cast", Packages→"Saved casts"; split Export & Backup into "Move to device" vs "Listen elsewhere"; one coverage sentence; hide Core2/Authority/Exact-pin behind Advanced with plain labels | Low |
| **Interaction** | "Play with" 3-way control (maps to Local First / Custom Local / TTS Only); player source badge ("Downloaded"/"Browser"); "Download missing" CTA + Continue banner; inline "N missing" on voice pick; ▶ sample (reuse `bookQaSampleDomain`) | Low–Med (needs verification of resume state & fallback signalling) |
| **Deeper** | Unified voice picker merging listening + recording assignments (needs rule: if user picks Edge voice X, set both browser fallback and recording target; define precedence vs existing pins); per-voice cross-workspace coverage selector; human labels for identity tuples; "Get audio from player" with captured-revision safety | Med–High; touches assignment resolution and Package compatibility (`hasCompatibleBookAudioPackages`) |

**Risks / trade-offs**
- Merging Listening+Recording must not break *explicit exact pins* and package `resolveBookPackageSlot` precedence; keep storage as-is, build the unified view as a **projection with write-through** to existing fields, behind a flag.
- Coverage counts must use one unit (recordings = lines × languages) — define once in a selector.
- Interrupted-download resume depends on durable job state (revision fences exist; confirm persisted job list exists — **not verified**).
- Sample playback for not-yet-downloaded Edge voices needs a free/cheap preview (short fixed phrase, cached) — decide on cost policy.
- No schema migration or V2 activation required for Phases 1–2.

**Roadmap**
1. **Phase 1 – vocabulary & shortcuts (presentation)**: rename, one coverage sentence, Share split, "Download missing" label, player source badge, mobile Cast tab reorder.
2. **Phase 2 – Voices area (interaction)**: Cast cards with coverage chips, voice picker (projection), Get audio sheet wrapping `BookQaGenerateModal` logic, My downloads per-voice view, samples.
3. **Phase 3 – deeper**: unified assignment write-through, cross-book voice library, resume/continue durability, optional first-run setup.
Each phase should have its own UAT and keep the existing Control Center reachable as "Advanced" until parity is proven.

## 8. Reproduction & artefacts
- Server: `VITE_ENABLE_TEXT_UAT=true npx vite --mode text-uat --port 5173` (approved loopback origin is 5173/4173 only).
- Driver: [`tools/cdp.mjs`](tools/cdp.mjs), [`tools/session.mjs`](tools/session.mjs), [`tools/step.mjs`](tools/step.mjs); evidence logs `evidence/*.log.txt`.
- No production code, existing libraries, or schemas were modified; the DB was disposable and lives only in a temp browser profile.
