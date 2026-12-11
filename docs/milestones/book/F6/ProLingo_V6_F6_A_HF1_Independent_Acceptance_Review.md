# ProLingo V6 — F6-A-HF1 Independent Acceptance Review

**Date:** 2026-12-08  
**Branch:** `test/text-v2-uat`  
**Candidate:** `92a170b563ca74af3d464558aed357248d9b39ea`  
**Pre-HF1 Baseline:** `bf1f02e`  
**Original Visual Reference:** `63ae6a5`  
**Reviewed Report:** [ProLingo_V6_F6_A_HF1_Consolidated_Report.md](ProLingo_V6_F6_A_HF1_Consolidated_Report.md)

---

## Overall Verdict: **NO-GO** (Return for Targeted Micro-Fix)

F6-A-HF1 makes strong, well-scoped progress on Reader theme restoration, Focus sharpness (horizontal and vertical, odd and even items at 1× and 1.25× DPR), Conversation Sentence List restoration, Standard/Expanded Desktop layout with Workspace-edge scrolling, JSON Transfer file-picker cancellation, and Book Data Master–Detail usability (dramatically reducing scroll depth while preserving drafts, stable identities, and transaction guards). Protected Table, Legacy, storage schema, RF identity, and audio architecture boundaries remain intact.

However, independent hands-on inspection in a disposable Book QA Library (`1440×900` Desktop and `390×844` Mobile) confirmed **2 blocking defects** and **2 minor defects** directly affecting explicit F6-A-HF1 acceptance criteria in **A (Controls & Action Meanings)** and **B (Playback Information & Terminology)**:

1. **[Blocking]** Verified Split, Package, and Heading stored recordings display **`Generated Audio`** (and **`Generated`** in Global Player Details) instead of the agreed **`Local Audio`** terminology, contradicting **`Local Audio`** shown for Full Card artifacts from the same Package.
2. **[Blocking]** In **Full Clear** mode with a selected Sentence, **`Play from selected Sentence`** and **`Play from this Card`** render as two **100% visually identical** icon-only circular `SkipForward` (`▷|`) buttons side by side; furthermore, `BookPlaybackButton` reuses the exact same `SkipForward` (`▷|`) glyph for Reader `From Here / Continue` actions that the Global Player uses directly below for `Next`.
3. **[Minor]** During session replacement (`transport.phase === 'pending'`), the Reader playback info line briefly flashes **`Ready to play`** while the Global Player shows **`Starting playback…`**.
4. **[Minor]** Conversation Card Headings and single unassigned-speaker Conversation turns display **`Multi-speaker`** as the speaker/role label.

---

## Requirement-Level Results

| Area | Requirement | Status | Summary of Independent Evidence |
| :--- | :--- | :--- | :--- |
| **A1** | Light/dark Reader styling vs `63ae6a5`; no excessive outlines or poor contrast | **PASS** | Reader Interaction checkboxes match `63ae6a5` palette in both themes (`boxShadow: none`, soft indigo/slate borders), focus rings visible, Settings help text intact. |
| **A2** | Appearance defaults & mono style gating | **PASS** | Restored `secondaryFontSize: 'sm'` default while preserving explicit saved sizes; `Fit Container` / `Comfortable` remain independent; mono reading disables bilingual style choices. |
| **A3** | Compact playback controls, consistent action meanings, alignment & discoverable hints | **FAIL** *(Blocking)* | Touch long-press hint & no-play-on-release pass, **but** Full Clear renders two visually identical icon-only `▷|` buttons side by side (`Play from selected Sentence` vs `Play from this Card`); `▷|` collides with Global Player `Next`; desktop `size-11` (`44×44 px`) circles are taller than adjacent `28–32 px` controls and wrap Reader Interaction onto 2 rows at `1440 px`. |
| **B1–B2** | Exactly two permanent playback-info surfaces; Global Player context & transport intact | **PASS** | Verified exactly `1` Reader (`[data-reader-book-status]`) and `1` Global Player (`[data-player-book-status]`) surface; no duplicate legacy surfaces; `[data-player-context]` remains above `[data-player-book-status]` beneath title & badge; all transport, Details, and seek controls intact; zero layout shift (`32 px` desktop / `48 px` mobile status height; `98 px` desktop / `148 px` mobile player height). |
| **B3–B5** | Actual voice, role, channel, representation, source; `Local Audio` terminology; concise voices; stability across delays, switches, Pause/Stop/Completion/Warnings | **FAIL** *(Blocking)* | Concise voice labels (`Sonia (UK)`, `Gadis (ID)`), 1600 ms normal-delay retention (no blink/remount, badge holds `Playing`), Pause/Resume, EN→ID transition, Stop, Completion, typed zero-start warnings, and cross-Workspace isolation all pass. **Failed on:** (1) Split/Package recordings labeled **`Generated Audio`** instead of **`Local Audio`** (blocking); (2) Reader flashes **`Ready to play`** during session replacement `pending` (minor); (3) **`Multi-speaker`** shown for Conversation Card Headings and unassigned-speaker turns (minor). |
| **C1** | Horizontal & Vertical Focus sharpness (odd & even items) | **PASS** *(Owner display retest open)* | Items `0..3` (1st–4th, odd & even) in both Horizontal and Vertical Focus at `1×` and `1.25×` DPR settled with `transform: none`, `transformStyle: flat`, `willChange: auto`, `backfaceVisibility: visible`, integral wrapper translates, integral center X/width, and preserved neighbor 3D depth. |
| **C2** | Conversation & Paragraph Sentence Lists | **PASS** | Opens and closes cleanly in Mixed (`8` Paragraph, `12` Conversation rows) and standalone Conversation (`4` rows) Workspaces. |
| **C3** | Standard & Expanded Desktop layouts; Workspace-edge scrollbar; Follow Playback | **PASS** | Standard (`896 px` in `1166 px` viewport) and Expanded (`1166 px`) work cleanly, remain independent of `Comfortable` Reading Width, persist in Book Reader preferences, hide on Mobile (`390×844`), keep scrollbar at Workspace right edge (`1440 px`), and pass Follow Playback / Return to Playing checks. |
| **D1** | Book Data Library search spacing | **PASS** | Horizontal `Search Workspace names` label and input centered on one row (`16 px` gap) on Desktop, cleanly stacked on Mobile. |
| **D2** | JSON Transfer & cancellation behavior | **PASS** *(Windows native picker retest open)* | Trusted Chromium file-input `cancel` keeps Book Data open on `JSON Transfer`; invalid JSON is rejected outside import preview; `Escape` on dialog closes Book Data. |
| **D3–D4** | Book Data Master–Detail usability, direct selection, CRUD/reorder, draft retention, transaction guards, reduced scrolling | **PASS** | 3-column Desktop Master–Detail and full-width Mobile selectors (`308 px` Cards/Sections, `264 px` Sentences) with stacked mobile headings and zero horizontal overflow; no `Select`/`Focus Context` buttons; single Sentence form reduces Desktop dialog scroll ratio to `1.22×` (`1007 / 828 px`) on a 4-Card / 37-Sentence workspace; drafts retained across selection switches and New Card toggle; Workspace switch resets open form cleanly; CRUD, scoped reorders with stable IDs, Cancel-first confirmations, and `STALE_RESULT` stale-revision guard all pass. |
| **Eng** | Ownership, preference isolation, CRUD/drafts, protected Table/Legacy/audio boundaries | **PASS** *(except B status bugs above)* | Zero runtime edits outside Book Reader/Global Player presentation and Book Data UI; `bookDesktopLayout` isolated to `bookQaMode && !isMobile`; Table, Legacy, storage schema, Audio Control Center, RF identity, and audio policy boundaries untouched. |

---

## Confirmed Defects

### Defect 1 — Recorded Split/Package Audio Labeled `Generated Audio` Instead of `Local Audio`
- **Severity:** **Blocking**
- **Affected Source Locations:**
  - `src/domain/playback/globalPlayerPresentationDomain.js:73` (`source === 'generated' ? 'Generated Audio' : 'Local Audio'`)
  - `src/domain/playback/globalPlayerPresentationDomain.js:12, 56–59` (`sources.generated = 'Generated'` in `describeBookMedia` / Expanded Details drawer)
  - Upstream runtime emitters for context: `src/App.jsx:4446`, `4524`, `4725`, `4820` emit `source: 'generated'` for Book QA Package, Heading, and Split stored recordings (whereas Full Card at `src/App.jsx:4605` emits `'full-artifact'` and Full Unit at `src/App.jsx:4293` emits `'unit-composition'`).
- **Reproduction Steps:**
  1. Open an isolated Book QA Library (`A Journey to London`), activate an Audio Package with verified EN Split and EN Full Card MP3 recordings (`en-GB-SoniaNeural`), and select `Play Recordings`.
  2. Play Sentence 1 (Split) and observe `[data-reader-book-status]`, `[data-player-book-status]`, and Global Player `Details -> Source`.
  3. Switch Requested audio representation to `Full`, play Card 1 (Full Card), and compare the source label.
- **Observed:** Split Package recording displays `Narrator · EN · Split · Generated Audio · Sonia (UK) · P1 · SC1/2 · SG1/4` on both permanent surfaces and `Last source: Generated` in Details, while Full Card from the same Package displays `Narrator · EN · Full · Local Audio · Sonia (UK) · P1`. (`scripts/fixtures/book-qa/check-a5-a.mjs:280` hid this by matching `/(?:Local|Generated) Audio/u`.)
- **Expected:** All stored/verified Book recordings (Split, Heading, Full Unit, Full Card) consistently use the agreed **`Local Audio`** user-facing terminology (RF08) on both permanent surfaces and in Book Player Details.
- **Evidence:** [finding-playback-generated-audio-label.png](visuals/hf1-review/finding-playback-generated-audio-label.png)

### Defect 2 — Visually Identical Adjacent Buttons for Different Actions in Full Clear Mode & `SkipForward` Action-Meaning Collision
- **Severity:** **Blocking** (Full Clear identical-button ambiguity and `From Here` vs Global Player `Next` icon collision); **Minor** (desktop `44×44 px` height mismatch & 2-row toolbar wrap)
- **Affected Source Locations:**
  - `src/components/text/presentation/SharedParagraphCardReader.jsx:398–421` (`data-shared-clear-from-here` and `data-shared-clear-card-from-here` both render `<BookPlaybackButton action="continue" ...>` with identical size, color, border, and `SkipForward` icon)
  - `src/components/text/presentation/BookPlaybackButton.jsx:19, 34, 69–70` (`SkipForward` icon reused for all `continue` actions; hardcoded `size-11` (`44×44 px`) on Desktop; `text-[8px]` micro `EN`/`ID` label)
  - `src/components/text/TextStructuredPlayer.jsx:411, 615, 1250–1286` (44 px circle adjacent to `28–32 px` controls in Reader Interaction toolbar and Sentence List rows)
- **Reproduction Steps:**
  1. Switch to `Full` → `Full Clear` mode with `Tap to Play` unchecked.
  2. Click any Sentence in Card 1 to select it.
  3. Inspect the two circular buttons rendered side by side in the Card 1 header (`[data-shared-clear-from-here]` and `[data-shared-clear-card-from-here]`) and compare them with Global Player's `Next` button directly below.
- **Observed:** Two `44×44 px` circular indigo buttons with identical SVG markup (`SkipForward`, `▷|`) and zero visible text appear side by side — one runs `Play from selected Sentence` and the other runs `Play from this Card`. Directly underneath in the Global Player, the identical `▷|` glyph means `Next sentence`. In Reader Interaction (`1440×900`), the same `44×44 px` unlabeled `▷|` circle sits between `28 px` `Return to Playing` and `28 px` `Book Player Settings`, while adding `Desktop layout` inline forces the bar onto 2 rows (`90 px` tall vs 1 row in `63ae6a5`).
- **Expected:** Distinct actions rendered side by side must be visually distinguishable without hover/long-press; `From Here / Continue` actions must not collide visually with Global Player `Next`; desktop compact buttons should align cleanly with adjacent `28–32 px` controls.
- **Evidence:** [finding-full-clear-identical-buttons.png](visuals/hf1-review/finding-full-clear-identical-buttons.png), [desktop-reader-light.png](visuals/hf1-review/desktop-reader-light.png), [desktop-conversation-sentence-list.png](visuals/hf1-review/desktop-conversation-sentence-list.png)

### Defect 3 — Reader Playback Info Flashes `Ready to play` During Session Replacement
- **Severity:** **Minor**
- **Affected Source Locations:**
  - `src/components/text/presentation/BookPlaybackInfo.jsx:7` (`const visible = !reader || (workspaceUid && nowPlaying?.workspace?.uid === workspaceUid);`)
  - `src/domain/playback/nowPlayingDomain.js:190` (returns `IDLE` with `workspace: null` while `!runtime && !isPlaying` during session startup)
- **Reproduction Steps:**
  1. Start playback on Paragraph Card 1, Sentence 1.
  2. While playing, select Conversation Card 2, Sentence 1 and trigger `Play from selected Sentence` to replace the session.
  3. Inspect `[data-reader-book-status]` and `[data-player-book-status]` while `transport.phase === 'pending'`.
- **Observed:** Global Player displays `Starting playback…` (repeated in status badge, context line, and detail line), while the Reader playback info line momentarily drops `visible` to `false` and flashes **`Ready to play`** before jumping to the new Conversation audio.
- **Expected:** Both permanent surfaces should stay synchronized for the owning Workspace during session replacement (e.g., keying `visible` off `nowPlaying?.workspace?.uid ?? transport?.workspace?.uid` when `transport?.phase !== 'idle'`).

### Defect 4 — Misleading `Multi-speaker` Role Label for Conversation Card Headings and Unassigned-Speaker Turns
- **Severity:** **Minor**
- **Affected Source Location:**
  - `src/domain/playback/globalPlayerPresentationDomain.js:70` (`const who = speaker || (nowPlaying.card?.kind === 'conversation' ? 'Multi-speaker' : 'Narrator');`)
- **Reproduction Steps:**
  1. Call `presentBookPlaybackInformation` (or play in a Conversation card) for (a) a Conversation Scene Heading (`heading: { slot: 'cardTitle', key: 'scene' }`, `speaker: null`) or (b) a Split Sentence inside an unassigned-speaker Conversation Turn (`actualRepresentation: 'split'`, `speaker: null`).
- **Observed:** Both format with leading role **`Multi-speaker`** (e.g., `Multi-speaker · EN · Split · Browser TTS · Sonia (UK) · C1 · T1/5 · SG1/1`).
- **Expected:** Reserve `Multi-speaker` for multi-speaker Full Conversation Card playback; use `Narrator` for headings and `Unassigned speaker` (or `Narrator`) for unassigned single-speaker turns/sentences.

---

## Subjective / Optional Improvements (Non-Blocking)

The following items are **not defects** and do not block acceptance, but would noticeably improve polish:

1. **Idle Global Player triple `Ready` text (`optional improvement`):** At idle with no pending selection (`desktop-reader-light.png`), Global Player stacks `• Ready` (pill), `Ready` (context line, via `globalPlayerPresentationDomain.js:177` fallback), and `Ready to play` (detail line). Omitting the redundant `Ready` fallback in `context` (or showing the active Workspace summary) would reduce visual repetition.
2. **Micro `EN`/`ID` badge legibility inside `BookPlaybackButton` (`optional improvement`):** The `text-[8px]` (`8 px`) `EN` / `ID` sub-label positioned at `bottom-0.5` inside the circular icon button is small on standard-DPI desktop screens; slightly larger typography or pill-compact desktop buttons (preserving `44×44 px` touch target on mobile) would improve scanability.
3. **Reader Interaction single-row desktop layout (`optional improvement`):** Moving `Desktop layout` (`Standard` / `Expanded`) into `Reading Settings` or a compact right-aligned slot would restore the crisp 1-row `Reader Interaction` bar seen in `63ae6a5` at `1440 px`.

---

## Evidence Screenshots

| Finding / Verification Area | Independent Review Capture |
| :--- | :--- |
| Blocking #1: `Generated Audio` shown for Package Split recording | [finding-playback-generated-audio-label.png](visuals/hf1-review/finding-playback-generated-audio-label.png) |
| Blocking #2: Two visually identical `▷|` buttons in Full Clear + Global Player `Next` collision | [finding-full-clear-identical-buttons.png](visuals/hf1-review/finding-full-clear-identical-buttons.png) |
| Reader Light theme, Workspace-edge scrollbar, 2-row toolbar & button sizing (`1440×900`) | [desktop-reader-light.png](visuals/hf1-review/desktop-reader-light.png) |
| Reader Dark theme restoration (`1440×900`) | [desktop-reader-dark.png](visuals/hf1-review/desktop-reader-dark.png) |
| Conversation Sentence List open (12 rows) & row button sizing | [desktop-conversation-sentence-list.png](visuals/hf1-review/desktop-conversation-sentence-list.png) |
| Browser TTS concise voice label & stable Global Player layout | [desktop-playback-browser-tts.png](visuals/hf1-review/desktop-playback-browser-tts.png) |
| Book Data Library horizontal Search spacing (`16 px` gap) | [desktop-book-data-library.png](visuals/hf1-review/desktop-book-data-library.png) |
| Book Data Master–Detail Light theme (`1.22×` scroll ratio, no Focus buttons) | [desktop-book-data-master-detail-light.png](visuals/hf1-review/desktop-book-data-master-detail-light.png) |
| Mobile (`390×844`) Reader, hidden `Desktop layout`, dual warning surfaces | [mobile-reader-light.png](visuals/hf1-review/mobile-reader-light.png) |

---

## Focused Automated Verification Cross-Check

All three existing HF1 verification suites were independently re-executed on `92a170b` against a live isolated `text-uat` server (`127.0.0.1:5173`) in disposable libraries and passed (confirming Codex's automated fixtures reproduce cleanly, though `check-a5-a.mjs:280` accepted `Generated Audio` and no fixture checked visual distinction between the two Full Clear `From Here` buttons or Reader `pending` status sync):

- `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-a-hf1` — **PASS**
- `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a5-a` — **PASS**
- `node scripts/fixtures/book-qa/check-a5-b-browser.mjs --hf1` — **PASS**

---

## Owner Retest Requirements

### Required After Micro-Fix Pass (Before Acceptance)
1. **Local Audio terminology:** Verify Split, Heading, Full Unit, and Full Card recorded playback all display **`Local Audio`** on both permanent surfaces (and `Local` / `Local Audio` in Global Player Details), never `Generated Audio`, and tighten `check-a5-a.mjs:280` to require `Local Audio`.
2. **Action button distinction & clarity:** Verify in **Full Clear** (with a Sentence selected) that `Play from selected Sentence` and `Play from this Card` are visually unmistakable at a glance, that Reader `From Here / Continue` controls do not visually collide with Global Player `Next`, and that Desktop control heights/alignment sit cleanly beside adjacent buttons.
3. **Session replacement & role edge cases:** Verify Reader and Global Player stay synchronized during session replacement (`pending`) without flashing `Ready to play`, and verify Conversation Card Headings / unassigned-speaker turns do not show `Multi-speaker`.

### Physical Device & OS Retest Still Open (Carried Over)
4. **Perceived Focus sharpness at the owner's physical Windows display scaling** (odd and even items, Horizontal and Vertical Focus).
5. **Physical mobile touch long-press hint** (hold shows hint, release stays Idle, short tap starts playback).
6. **Native Windows OS file-picker Cancel** inside `Book Data -> JSON Transfer` (confirming `Book Data` stays open on `JSON Transfer`).
