# ProLingo V6 — FPM-01 Product Discovery & UX Research Report

- **Phase:** FPM-01 — Final Product Maturation (Product Discovery & UX Research)
- **Author / Agent:** Neon
- **Repository:** `prolingo-app`
- **Branch:** `v6-beta`
- **Reviewed Application Runtime HEAD:** `35022e97ae7249009d107fa473a20813d883dce8`
- **CP10 Engineering Closure HEAD:** `3c841ee13278cabd2d9f0a60b4eea7c9d26ef472`
- **Research Scope:** M01–M09 (Product Experience, UI/UX, Cross-Environment Shell, Perceived Performance, and Engineering Dependencies)
- **Status:** Discovery Only — Zero runtime, storage, schema, or release-metadata modifications performed.

---

## Evidence & Epistemic Classification Legend

Every claim in this report is explicitly tagged to separate observed facts from design proposals and open engineering investigations:

- **`[Directly Observed]`** — Reproduced directly in the live rendered application (`npm run dev` on `35022e9`, disposable browser profile across `1440×900`, `1024×800`, `900×800`, `768×800`, and `360×800`, Dark & Light themes, Sidebar open & closed) and verified by inspecting 25 captured screenshots.
- **`[Source-Level]`** — Verified directly by reading the current runtime source files and Git history (`v5.14.17`, `ea31ffd`, `e80ac23`, `1ff3672`, `27be592`, `0cb5a28`, `a2b2de5`, `35022e9`).
- **`[Design Judgment]`** — Senior product design and UX evaluation, conceptual proposals, and tradeoff recommendations.
- **`[Needs Codex Verification]`** — Suspected deeper functional, lifecycle, data-safety, or performance behavior requiring Codex core engineering investigation before implementation.

---

## Executive Summary

CP01–10 delivered a genuinely trustworthy engineering foundation: isolated Book V2 storage, transactional preferences, Navigation V2, Storage Monitor instrumentation, adaptive Book reading, and an accurate compact recording timeline (`a2b2de5`). Yet evaluating ProLingo as an **everyday language-learning instrument** reveals a sharp maturity gap between *engineering correctness* and *daily product comfort*:

1. **Shell & Identity Fragmentation (M01, M02, M03):** The current V6 Landing (`1ff3672`) trades Stable V5's calm, iconic personal-instrument focus for four competing vertical zones and a distracting auto-rotating 6.5 s summary box. Inside the app, Book places `Quick Audio` + `Audio Studio` to the *left* of the `ProLingo` brand mark when the Sidebar is closed — physically jumping the logo horizontally when switching Table ↔ Book — and at intermediate widths (`900px–1024px`) the Book selector collapses to an icon while the right-side `ThemeToggle` clips off-screen (`[Directly Observed]`). Meanwhile, switching Table ↔ Book forcefully collapses both the desktop Sidebar (`App.jsx:9517`) and Global Player Details (`App.jsx:7294`) because both are wired to environment-scoped dismissal hooks (`[Source-Level]`).
2. **Table's Unfinished Product Maturation (M04, M05, M06):** Table still looks and feels like a V5 utility panel wearing partial V6 chrome. Its Sidebar retains legacy `slate-700`/`slate-800` surfaces, ALL-CAPS labels, rainbow border soup, and cramped bottom padding near the Global Player; its sticky `data-master-toolbar-shell="true"` wraps a rounded toolbar in a mismatched `dark:bg-slate-900` square tray on a `dark:bg-slate-950` canvas; at `1024px` with the 288 px Sidebar open (`736px` effective width), virtualized row heights clip multi-line Indonesian sentences; active rows stay solid blue even when Indonesian is speaking (violating EN = blue / ID = purple consistency); Edit Vocabulary leaks internal build strings and Indonesian copy; Batch Download shows Book-domain copy (`Book staged 0`) and five Indonesian confirmation dialogs inside Table, and renders 9 px text counters despite `audioBatchTelemetryService.js` already tracking exact `processed/total/failed/skippedReady` telemetry (`[Directly Observed]`, `[Source-Level]`).
3. **Smoking-Gun Engineering Root Causes Behind Book Flicker & Slow Switching (M08):** Source tracing uncovered exact structural causes behind every Owner performance/flicker report — not cosmetic glitches:
   - **Preset activation is slow** because `bookQaPresetPlaybackService.js:227–249` runs **two consecutive full-Book un-cached sequential IndexedDB scans** (`for ... await audio.readRuntime(...)` across every slot/channel/representation without passing the `verified` inventory cache, once in `previewActivation` and again inside `activate`).
   - **Local activation is slow** because `bookQaPackagePlaybackPreferences.js:307–308` runs `verifyLocalPlayback` (`audio.verifyProfileCatalog` over the entire workspace) *inside* the exclusive preference write lock.
   - **Readiness flickers and disappears** because `useBookQaPlaybackReadiness.js:183–198` keys `presetStamp` on object identity (`browserConfig`), dropping `readiness.preset` to `'checking'` on preference updates, while `verify()` (`line 73`) clears `inventory` to `null` while re-verifying — causing buttons to flash disabled and summaries to vanish.
   - **`Book Data → Information` fails with red `"Storage inspection blocked. Refresh to retry."`** (`[Directly Observed]` in `m08-book-data-information-dark.png`) because `BookDataInformation.jsx:42` and its sibling `<StorageMonitorSection scope="book" />` (`line 101`) contend on `navigator.locks.request(BOOK_WRITER_LOCK, { mode: 'exclusive', ifAvailable: true })` (`storageInspection.js:51`), which rejects immediately without waiting whenever any write or sibling inspection holds the lock for even a few milliseconds.
4. **Book Reader & Global Player Last-Mile Cohesion (M07, M09):** Book's `Full` reading surface is already clean and inviting, and `0cb5a28` meaningfully improved mobile vertical space. Remaining friction centers on Card/Focus/Segment classic `slate-800` header weight, mismatched Light/Dark `transition-colors` durations, the 38 px `FULL VIEW` sub-bar, severe mobile `text-justify` word rivers on `360px` Full prose, Global Player inter-step timeline/accent flicker, a 24 px height jump inside Details `PlayerTimeline` between seekable recordings (`min-h-8`) and waiting/TTS (`h-2`), missing Browser TTS activity line, missing Repeat icons (`once`, `repeat_2x`), and missing compact Table Repeat shortcut (`[Directly Observed]`, `[Source-Level]`).

### Prioritized Impact × Complexity Matrix

| Priority | Subsystem | Primary Product Outcome | Importance | UI/UX Complexity | Codex Core Complexity |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **P0** | **M08** Audio Switching, Readiness & Information | Eliminate double-scan Preset/Local lag, readiness flash, and `Book Data → Information` lock race | **Critical** | Medium | **High** |
| **P0** | **M02** Shared Title Bar & App Shell | Fixed brand anchor, zero intermediate clipping, neutral Book selector, floating Quick Audio | **Critical** | Medium | Low |
| **P0** | **M04** Table Learning Experience | EN/ID playback semantics, container-width layout + Layout Expand, toolbar shell & directional auto-hide, clean Editor | **Critical** | High | Medium |
| **P1** | **M01** Application Home & Landing | Reclaim Stable V5 calm iconic focus without rotating carousel clutter | **High** | Low–Medium | Low |
| **P1** | **M03** Shared Sidebar & Workspace Controls | Persistent session Sidebar state across env switch; finish Table Sidebar harmonisation; move Data Format guide to dialog | **High** | Medium | Low–Medium |
| **P1** | **M05** Table Data, Empty States & Management | Empty fresh Table + explicit Standard/Full Demos; distinct empty states; evaluate Table Data Manager | **High** | Medium | **High** |
| **P1** | **M09** Shared Global Player | Zero inter-step jump/flicker, Browser TTS activity line, recognizable Repeat icons + Table shortcut, env-switch Details continuity | **High** | Medium | Low–Medium |
| **P2** | **M07** Book Reader Consistency | Harmonise Card/Focus/Segment surfaces, compact Full View selector, fix mobile justify rivers, consistent theme transitions | **Medium–High** | Medium | Low |
| **P2** | **M06** Table Batch & Card Audio Download | Real 0–100% progress bar + outcome summary, clean English Table copy, retry/cancel clarity, Book parity | **Medium–High** | Medium | Medium–High |

---

## M01 — Application Home and Landing

### 1. Existing Strengths Worth Preserving
- **Honest SPA architecture & startup contract** (`[Source-Level]`): All five Startup Preference modes (Landing Page, Smart Resume, Always Table, Always Book, Last Environment) work cleanly without page reloads or broken routes.
- **Official ProLingo SVG identity** (`[Directly Observed]`): Crisp vector emblem scales cleanly across dark/light themes and mobile (`360×800`).
- **Clear environment taxonomy** (`[Directly Observed]`): Table and Book are unambiguously primary environments while Legacy is correctly demoted as Coming Soon.
- **Readable theme contrast & zero overflow on mobile** (`[Directly Observed]` in `m01-landing-360-dark.png`): Mobile stacks cleanly without horizontal overflow.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Why the Owner still feels more comfortable with Stable V5 (`v5.14.17`) than current V6 (`1ff3672` / `35022e9`)** (`[Directly Observed]` in `m01-landing-1440-dark.png`, `m01-landing-1440-light.png`; `[Source-Level]` diff `v5.14.17:src/components/LandingPage.jsx` vs `35022e9`):
  1. **Loss of V5's calm, iconic studio centerpiece:** Stable V5 (`v5.14.17`) presented a single centered focal column — large `w-24 h-24` logo with tactile elevation/subtle tilt, bold centered `ProLingo v5.x` wordmark, one-sentence value prop, four crisp compact feature pills, one inviting centered launch action, and the signature bottom sliding-pill Theme switcher (`Light` / `Dark`). It felt like opening a dedicated personal study instrument.
  2. **Four competing visual blocks & vertical crowding in current V6:** Current `35022e9` splits attention across (a) a lopsided top header bar (`English ↔ Indonesian` stranded top-left, theme icon top-right), (b) a compact left-aligned icon + wordmark hero, (c) two boxy environment cards with empty top-right corners and identical heavy full-width indigo CTA buttons, (d) a floating `Legacy · Coming soon | View status` line, (e) a **large bordered "Environment Overview 1/3" rotating carousel card with 6 interactive chrome controls** (`Pause`, `1/3`, `←`, `→`, 3 dots), and (f) a 2-column instructional footer. At `1440×900`, the page feels like a marketing dashboard rather than a focused study studio.
  3. **Carousel duplicates copy and injects peripheral motion distraction:** The carousel (`auto-advance 6.5 s`) repeats the exact value propositions already printed 40 px above it in the Table/Book cards, while its 6.5 s timer creates unwanted peripheral flicker while the user is simply deciding where to study.
  4. **Theme toggle disconnect:** Moving the theme control to a small top-right icon loses V5's reassuring, tactile bottom/inline mode switch with clear active-state affordance.
  5. **Empty environment handoff gap:** When a first-time user clicks `Open Book` (or `Open Table` once fresh Table starts empty in M05), Landing offers zero lightweight expectation setting (e.g., whether a workspace is already ready or empty) (`[Design Judgment]`).

### 3. Additional Related Problems Discovered
- **Identical CTA weight erases visual hierarchy between Table and Book** (`[Directly Observed]` in `m01-landing-1440-dark.png`): Both `Open Table` and `Open Book` use identical solid `bg-indigo-600` full-width buttons, giving no visual cue of distinct environment character (Table's sky/vocabulary precision vs Book's indigo/reading immersion) or which environment was last active (`Resume` cue).
- **Light mode card contrast & surface flatness** (`[Directly Observed]` in `m01-landing-1440-light.png`): White cards on `bg-slate-50` with thin borders + the white carousel card below merge into a stack of indistinguishable rectangles.
- **Version visibility inconsistency** (`[Source-Level]`): V5 prominently gave the user quiet confidence via its clean badge (`ProLingo v5.x`); V6's badge placement is easy to miss or awkwardly paired with `English ↔ Indonesian` in the top bar.

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]` **Retire the rotating carousel completely** and reclaim Stable V5's calm, centered instrument composition adapted cleanly for V6's dual primary environments:

**Recommended Concept A — "Centered Studio Launchpad" (V5 Soul, V6 Dual-Environment Clarity):**
- **No top navbar.** Center the entire experience vertically within the viewport with generous breathing room (`max-w-3xl mx-auto`).
- **Hero Centerpiece:** Centered official `w-20 h-20` (or `w-24 h-24`) ProLingo emblem with subtle refined depth, bold `ProLingo` wordmark with a quiet version pill (`v6.0` / `Beta`) and `English ↔ Indonesian` subtitle directly beneath — one unified focal point, not split into header + hero.
- **Two Refined Environment Cards (side-by-side on desktop, stacked on mobile):**
  - Clean, border-refined surfaces with subtle domain tinting (Table: sky accent icon + 1-line summary + 2–3 concise micro-capabilities like `Vocabulary • Study Queue • Audio`; Book: indigo accent icon + 1-line summary + `Paragraphs • Conversations • Adaptive Reading`).
  - Subtle **continuity pill** if the user has existing local data (e.g., `Last opened` or `Continue · 1 Book` — purely truthful local metadata, zero fake metrics).
  - Entire card is clearly inviting with a refined inline action (`Open Table →` / `Open Book →`) rather than heavy duplicate full-width indigo blocks.
- **Calm Utility Footer Strip (single compact row):**
  - Left/Center: Discreet `Legacy (Coming soon)` link that opens the existing informational status sheet/dialog + subtle `Startup: Landing Page` shortcut pill (if Owner approves exposing startup preference from Landing or keeping it in Settings).
  - Center/Bottom: Restore V5's beloved tactile segmented **Light / Dark** theme pill right below the cards (or consistent compact Theme toggle), giving instant tactile feedback.

**Alternative Concept B — "Minimal Hero + Static Bilingual Glimpse":**
- Same V5-inspired centered hero + two compact launch cards, plus a single *static* (non-rotating) 2-line bilingual strip showing what ProLingo feels like (`"His ability to solve complex problems..." ↔ "Kemampuannya memecahkan masalah..."`) — zero timers, zero carousel buttons, pure product character.

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Optional truthful workspace status badge on Landing (`[Needs Codex Verification]`):** Confirm whether reading lightweight "has saved Table deck / has Book workspace / last active environment" metadata for a subtle `Last opened` or `Continue` cue can be done purely from existing lightweight synchronous/cached state without triggering full Book IndexedDB bootstrap (`requestBook()` in `BookProductionHost.jsx:19`) before the user actually opens Book.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Carousel retirement:** Confirm permanently removing the 3-slide rotating Environment Overview carousel in favor of the calm V5-inspired centered studio layout (Concept A or B).
2. **Theme toggle style on Landing:** Restore V5's centered tactile `Light / Dark` segmented pill beneath the environment cards, or standardize strictly on the top-right shell icon across Landing + App?
3. **Startup Preference access from Landing:** Keep Startup Preference solely inside the in-app Settings/Sidebar, or also allow a subtle one-click Startup Preference popover on Landing?

### 7. Relative Importance & Implementation Complexity
- **Importance:** High (sets emotional tone and first-impression trust every time ProLingo opens).
- **Complexity:** Low–Medium (self-contained in `LandingPage.jsx`; zero data/storage risk).

---

## M02 — Shared Title Bar and Application Shell

### 1. Existing Strengths Worth Preserving
- **Unified SPA shell** (`[Source-Level]`): Table and Book share a single shell (`MainAppShellView.jsx` / `App.jsx`) with instant switching and preserved audio playback ownership across navigation.
- **Accessible Home navigation & Book Refresh indicator** (`[Directly Observed]`): Home link and explicit Book refresh state are easy to understand when space permits.
- **Neutral Table Deck selector** (`[Directly Observed]` in `m04-table-1440-dark.png`): Table's dark neutral `slate-800/80` selector sits calmly in the header without competing visually with primary workspace actions.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Logo & Brand horizontal jump across Table ↔ Book** (`[Directly Observed]` in `m02-table-900-closed-dark.png` vs `m02-book-900-closed-dark.png`):
  - When the Book Sidebar is closed, Book injects `Quick Audio 1x` and `Audio Studio` to the **left** of the `ProLingo` logo (`[Sidebar] [Quick Audio 1x] [Audio Studio] [ProLingo]`), shifting the brand mark ~160 px to the right compared to Table (`[Sidebar] [ProLingo]`). Switching between Table and Book makes the app's primary identity jump sideways.
- **Severe right-edge clipping at `900px` in Book (Sidebar closed)** (`[Directly Observed]` in `m02-book-900-closed-dark.png`):
  - The Book Workspace selector (`A Journey to London`) collapses to ~14 px (showing only its book icon, zero text!), AND the rightmost `ThemeToggle` button is **physically clipped off the right viewport edge** (`overflow` cut-off).
- **Severe crowding & cryptic controls at `900px–1024px` in Table** (`[Directly Observed]` in `m02-table-900-closed-dark.png`, `m04-table-1024-sidebar-open-dark.png`):
  - Deck selector truncates to `"Demo · |"` / `"Demo · MAS"`.
  - The `No CSV changes` pill hides via `hidden lg:inline-flex`, leaving a lone disabled download icon with no context beside `ThemeToggle`.
- **Anomalous indigo highlight on Book Workspace selector** (`[Directly Observed]` in `m07-book-1024-sidebar-open-dark.png`, `m07-book-card-1440-dark.png`):
  - Book's workspace selector uses `bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900`, making a passive context dropdown look like an active primary action button and breaking parity with Table's neutral selector.
- **Control duplication across Title Bar, Sidebar, and Mobile bars** (`[Directly Observed]`, `[Source-Level]`):
  - **Theme** lives in Header + Sidebar System + Mobile Overflow.
  - **Book Data** lives in Header + Sidebar + Mobile Reader toolbar.
  - **Quick Audio** lives in Header (when Sidebar is closed) + Sidebar (when Sidebar is open) + Audio Studio.
  - **CSV Export / Changes** lives in Header + Sidebar Data.

### 3. Additional Related Problems Discovered
- **Environment switcher lacks a calm unified visual container** (`[Directly Observed]`): Table/Book tabs, Home icon, Sidebar toggle, and Workspace selector all sit as loose sibling pills with differing heights, borders, and padding, increasing visual noise.
- **No responsive priority degradation between `768px` and `1180px`** (`[Directly Observed]`): Desktop header assumes `≥1280px` width whenever viewport `≥768px`, ignoring whether the 288 px Sidebar is open or closed.
- **Book `Audio Studio` header button duplicates Quick Audio's own `Audio Control Center` CTA** (`[Source-Level]` in `BookQaQuickAudio.jsx:44–53`): Having *both* `Quick Audio` and `Audio Studio` in the Title Bar eats ~180 px of scarce horizontal header space.

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]` Redesign the Title Bar as **one calm, invariant 3-zone application shell** (height `52px–56px` desktop) where **nothing jumps horizontally** when switching environments or toggling the Sidebar:

```text
Desktop Title Bar (invariant geometry across Table & Book):
┌─────────────────────────────────────────────────────────────────────────────────┐
│ [☰] [Logo ProLingo] [ Table | Book ]   │   [▾ Context Selector (Deck / Book)]   │   [Data] [⚙] │
└─────────────────────────────────────────────────────────────────────────────────┘
        LEFT ANCHOR (never moves)            CENTER CONTEXT (flexible min-w-0)      RIGHT UTILITY
```

1. **Left Anchor (100% invariant across Table & Book):**
   - `[Sidebar Toggle]` → `[Official ProLingo Logo + Title (clickable Home or discreet Home icon)]` → `[Table | Book]` compact segmented switcher (Legacy remains on Landing or inside the compact Settings/Home menu).
   - At `768px–960px`, hide the `ProLingo` wordmark text cleanly (keeping the crisp logo mark) so the selector never collapses to 14 px.
2. **Center Context Zone (neutral & consistent):**
   - **Table:** Neutral Deck selector (`Demo · MASTER 1–5`) + subtle dirty dot/badge (`• 2 unsaved`) only when dirty (remove idle `No CSV changes` text clutter from the Title Bar).
   - **Book:** Identical neutral selector styling (remove the `indigo-950` tinted highlight!) showing the active Book title (`A Journey to London`), with graceful `max-w` truncation (`min-w-[140px]`).
3. **Right Utility Zone (strictly 2 compact items):**
   - **Environment Data Action (`Book Data` / `Table Data`):** Opens Book Data (or Table Data Manager if approved in M05; otherwise scrolls/jumps cleanly to Data), with a subtle badge only when refresh/dirty attention is needed.
   - **Compact Settings / Shell Popover (`⚙` or Theme+Settings trigger):** Consolidates **Theme (Light/Dark)**, **Startup Preference**, **Home / Landing**, and **Book Refresh** (when relevant) into one crisp popover — eliminating 3–4 permanent Title Bar buttons and ending Theme/Startup duplication!
4. **Move Book Quick Audio OUT of the Title Bar → Floating / Docked Reader Pill (`[Design Judgment]`):**
   - When the Book Sidebar is **closed**, render a compact, non-intrusive floating **Quick Audio** pill anchored at the top-right (or bottom-right above the Global Player) of the Book Reader canvas (e.g., `🎧 Local · 1.0×` or `🔊 Browser · 1.0×` with a clean popover that includes the `Audio Control Center` button).
   - When the Sidebar is **open**, Quick Audio already lives in the Sidebar, so the floating pill hides cleanly (zero duplication!).
   - *Alternative:* Place the compact `Quick Audio` pill inside the Book Reader's own top toolbar row on the right when Sidebar is closed — zero overlay collision risk over reading text while keeping the Title Bar completely uncluttered.

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Overlay & Navigation V2 registration (`[Needs Codex Verification]`):** Confirm that a new compact Shell Settings popover and relocated Quick Audio popover properly register with `sharedOverlayCoordinator.js` and Navigation V2 (`useNavigationLayer`) so Escape, Back button, and sibling overlay dismissal work without interfering with playback or Book Refresh.
- **Home vs Brand Logo click semantics (`[Needs Codex Verification]`):** Verify whether clicking the `ProLingo` brand mark to navigate Home conflicts with any existing UAT selector (`data-app-home`, etc.) or departure guards (`prepareDeparture`).

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Quick Audio placement when Book Sidebar is closed:** Prefer a **floating Reader pill** (top-right or bottom-right above Global Player) or an **inline Reader toolbar pill** (right side of the View Mode toolbar)?
2. **Theme toggle visibility:** Keep a dedicated 1-click Theme icon permanently in the Title Bar alongside the Settings popover, or fold Theme cleanly inside the compact Settings popover?
3. **Home navigation affordance:** Make `[ProLingo logo]` itself return to Landing (with tooltip `Home`), or keep an explicit separate `Home` icon button?

### 7. Relative Importance & Implementation Complexity
- **Importance:** Critical (fixes horizontal logo jump, live right-edge clipping at `900px`, and shell identity across every screen).
- **Complexity:** Medium (layout refactor in `MainAppShellView.jsx` / header subcomponents; low data risk).

---

## M03 — Shared Sidebar and Workspace Controls

### 1. Existing Strengths Worth Preserving
- **Unified 288 px desktop Sidebar width (`N2`)** (`[Directly Observed]`): Table and Book share identical width and drawer geometry.
- **Per-mode Sidebar scroll memory already exists** (`[Source-Level]` in `App.jsx:9518–9526`): `sidebarScroll.current[mode]` already remembers scroll offset per environment when switching modes.
- **Book Sidebar visual calm** (`[Directly Observed]` in `m07-book-1024-sidebar-open-dark.png`): Book's Quick Audio, Playback Speed, and grouped Representation + Playback Level card look clean, modern, and well-proportioned.
- **Fresh-launch Sidebar closed default** (`[Source-Level]`): Cleanly prioritizes workspace content on initial entry.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Desktop Sidebar forcefully closes on ordinary Table ↔ Book switching** (`[Source-Level]` in `App.jsx:9517, 9542`):
  - Root cause: `useNavigationLayer(productionBook && appVisible && isSidebarOpen, closeSidebar, 'sidebar')` paired with `scope(kind) { if (kind === 'sidebar') return mode; }`. Because Navigation V2 scopes `'sidebar'` to `mode`, switching environments treats the desktop persistent Sidebar as a transient modal overlay and closes it every time!
- **Table Sidebar — Player tab retains unfinished V5 styling** (`[Directly Observed]` in `m03-table-sidebar-player-dark.png`; `[Source-Level]` in `PlayerAudioSourceControls.jsx:19–25`, `PlayerBrowserTtsControls.jsx:37, 44–91`):
  - Heavy legacy `dark:bg-slate-700`/`slate-800` surfaces, `border-slate-600`, ALL-CAPS headers (`AUDIO SOURCE (TABLE)`, `BROWSER TTS (PLAYBACK)`, `INDONESIAN VOICE (MEANING)`), and chunky `h-1` legacy sliders — visibly clashing with Book's calm `slate-900/80` cards and `BookPlaybackSpeed`.
- **Table Sidebar — Learn tab (`PlaybackSequenceBuilderView.jsx`) has rainbow borders, line wrapping, and bottom clipping** (`[Directly Observed]` in `m03-table-sidebar-learn-dark.png`):
  - Competing tinted card borders (`emerald-900` Play Order, `indigo-900` Presets, `violet-800` Sequence rows, `sky-900` Delay Control).
  - Inside 288 px, each Sequence row packs 7 items horizontally (drag handle, checkbox, label, loop count, delay, up/down), forcing `Word\nEN`, `Word\nIDN`, `Sentence\nEN`, `Sentence\nIDN` onto **2 cramped wrapped lines**.
  - Bottom `EXP` rows sit flush against the Global Player with cramped bottom padding (`pb-0` / insufficient scroll breathing room).
- **Table Sidebar — Data tab inline `Data Format & Templates` breaks layout** (`[Directly Observed]` in `m03-table-sidebar-data-dark.png`; `[Source-Level]` in `DesktopDataWorkspace.jsx:90–116`):
  - Expanding `Data Format & Templates` inline inside a 288 px column forces CSV column headers and examples to wrap mid-word (`je\nndela`, `pa\nsar`) and pushes Source Manager, Change Review, and Undo completely off-screen.
  - `DesktopDataWorkspace.jsx:90` still uses `bg-white dark:bg-slate-800` and tiny `text-[7px]`/`text-[8px]`/`text-[9px]` micro-text throughout Source Manager.
- **Table Sidebar — System tab ordering & bottom cramping** (`[Directly Observed]` in `m03-table-sidebar-system-dark.png`):
  - `Startup` is currently placed **above** `Generator Engine`, whereas the Owner explicitly wants **Generator Engine prominent at the top of System** and **Startup Preference lower down**.
  - `System Utilities` retains a legacy `dark:bg-slate-800` container, sits tightly against the Global Player at the bottom, and exposes both `Theme` and `Startup` redundantly if moved to the Shell popover.
- **Book Sidebar flicker during Browser ↔ Local ↔ Preset switching** (`[Source-Level]` in `BookQaQuickAudio.jsx:159–220`, `useBookQaPlaybackReadiness.js:183–198`):
  - Switching audio systems triggers `readiness.preset` / `readiness.local` to drop transiently to `'checking'`, pulsing button opacity and flashing `"Checking…"` summaries inside the Sidebar (detailed fully in **M08**).

### 3. Additional Related Problems Discovered
- **Batch Menu entry in Table Sidebar Data tab is visually buried and couples modal presentation to Table Sidebar state** (`[Source-Level]` in `MainAppShellView.jsx:383–404`): `isBatchOpen` opens a portal modal from Sidebar Data, yet lacks a clean entry point from the Table Master Data workspace itself and does not guard against switching environments while a batch download is preparing/running (`[Needs Codex Verification]`).
- **Inconsistent tab strip height & section spacing between Table (`Player | Learn | Data | System`) and Book (`Quick Audio | System`)** (`[Directly Observed]`): Table uses 4 dense tabs with tighter vertical padding while Book uses calmer section spacing.

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]`
1. **Persistent Desktop Sidebar Session Continuity:**
   - Keep the accepted fresh-launch **closed** default. Once opened during an active desktop session, **keep the Sidebar open (or closed) across Table ↔ Book switches**, preserving per-environment Sidebar scroll position (already wired in `App.jsx:9518–9526`) and active Table sub-tab without resetting.
   - Keep mobile drawer Back-button dismissal intact (since mobile Sidebar is a true fullscreen/sheet overlay).
2. **Complete Table Sidebar Visual Harmonisation:**
   - Adopt Book's shared neutral card grammar (`rounded-xl border border-slate-200/85 dark:border-slate-800 bg-white/90 dark:bg-slate-900/60`), sentence-case typography (`text-xs font-semibold`), minimum `11px` readable helper copy (eliminate `7px–9px` micro-text), and generous bottom scroll padding (`pb-6`) so the lowest card never collides with the Global Player.
   - **Player tab:** Unify Audio Source card and Browser TTS controls with `BookPlaybackSpeed` styling (clean EN/ID voice selectors, crisp `CommitOnReleaseRange` slider with tabular `1.0×` readout).
   - **Learn tab (`PlaybackSequenceBuilderView.jsx`):** Replace 4 rainbow borders with neutral structural cards and subtle semantic accents only on active EN (blue) / ID (purple) step badges. Redesign each Sequence row into a clean **2-tier compact card** (Row 1: toggle + crisp single-line label `Word (EN)` + `↑ ↓`; Row 2: compact `Repeat 1×` + `Delay 0.5s` steppers) — completely eliminating wrapped labels inside 288 px!
   - **Data tab:** Move **Data Format & Templates** out of the 288 px Sidebar into a **dedicated clean Dialog** (or tab inside Table Data Manager if approved in M05), leaving a single compact `"CSV Format & Templates →"` button in Data.
   - **System tab:** Order strictly as: **(1) Generator Engine** (top, prominent), **(2) Storage Monitor**, **(3) System Utilities**, **(4) Startup Preference** (lower down, or linked cleanly if also surfaced in the Shell Settings popover).

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Decouple desktop Sidebar from `mode`-scoped Navigation V2 dismissal (`[Needs Codex Verification]`):** Confirm in `App.jsx:9517–9542` and `appNavigation.js` how to keep desktop Sidebar state session-persistent across Table ↔ Book switches while preserving mobile drawer Escape/Back dismissal and preventing focus traps or stale refs on environment switch.
- **Batch Menu functional dependencies (`[Needs Codex Verification]`):** Audit `isBatchOpen`, `isBatchDownloading`, and `audioBatchDownloadService` interactions with Navigation V2, `useWorkOwner`, and environment switching (can a user switch to Book while a Table Batch download is active, or should departure be guarded / cleanly owned?).
- **Book Sidebar readiness stability:** Covered in **M08** Codex dependencies.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Sidebar tab persistence vs active focus:** When switching Table → Book → Table, preserving both Sidebar open/closed state and the last-selected Table Sidebar tab (`Player`/`Learn`/`Data`/`System`) is recommended; confirm if acceptable.
2. **Duplicate Theme / Startup controls:** Once Theme and Startup are reachable from the compact Shell Settings popover (M02), should Startup remain in Sidebar System as well (at the bottom) or live in one canonical place?

### 7. Relative Importance & Implementation Complexity
- **Importance:** High (Sidebar is used constantly for voice, speed, sequence, and data adjustments).
- **Complexity:** Medium (mostly Table Sidebar component refactoring + one targeted Navigation V2 scope refinement for desktop Sidebar persistence).

---

## M04 — Table Learning Experience

### 1. Existing Strengths Worth Preserving
- **Compact density & virtualization performance** (`[Source-Level]`): Handles 2,000+ vocabulary rows smoothly without DOM bloat (`PlaylistViewport.jsx`).
- **Neutral row surfaces & Study Queue workflow** (`[Directly Observed]` in `m04-table-1440-dark.png`, `m04-table-1440-light.png`): Neutral `slate-900` cards on `slate-950` canvas (Dark) and crisp white cards on `slate-50` (Light) read cleanly; Mastery status (`M` / progress), `ADV` expression disclosure, and Master Data vs Study Queue separation are genuinely useful learning tools.
- **Active row visibility improvement (`27be592`)** (`[Source-Level]`): Restored clear active-row presence after earlier muted styling made the playing card too faint.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Layered sticky toolbar visual defect (`data-master-toolbar-shell="true"`)** (`[Directly Observed]` in `m04-table-1440-dark.png`, `m02-table-900-closed-dark.png`; `[Source-Level]` in `PlaylistViewport.jsx:202–206`):
  - `MainAppShellView` renders on `dark:bg-slate-950`, whereas `data-master-toolbar-shell="true"` uses `dark:bg-slate-900` with square corners (`pb-2 px-1`), creating a visible darker-grey rectangular backing tray behind the rounded `MasterDataToolbar` card.
  - The toolbar stays permanently pinned at ~96–112 px tall during scrolling, eating ~15% of the viewport on desktop and even more on mobile.
- **Severe text clipping at intermediate desktop widths (`1024px` + Sidebar open)** (`[Directly Observed]` in `m04-table-1024-sidebar-open-dark.png`):
  - At `1024×800` with the 288 px Sidebar open, effective Table content width drops to `~736px` while Tailwind `md:` desktop rules remain active (`1024px ≥ 768px`).
  - Result: `#3 Ability`'s 2-line Indonesian sentence (`"Kemampuan-nya untuk memecahkan masalah matematika yang rumit membuat guru kagum."`) is **vertically clipped at the bottom** by the fixed virtualized row height!
  - Meanwhile, on wide desktop (`1440px`, Sidebar closed — `m04-table-1440-dark.png`), Table is artificially locked to `max-w-4xl` (`896px`), wasting ~270 px of empty margin on each side where sentences could breathe effortlessly on a single line.
- **Playback highlight semantics contradict Book's EN = blue / ID = purple language** (`[Source-Level]` in `27be592` & `PlaylistViewport.jsx`):
  - Solid `bg-blue-600` paints the *entire* active Table Card bright blue regardless of whether `speakingPart` is `word` (EN), `word_idn` (ID), `sentence` (EN), `meaning` (ID), or `exp*_en`/`exp*_idn`.
  - Users cannot visually distinguish at a glance whether English or Indonesian — or Word vs Sentence vs Expression — is currently speaking, and full-card solid blue creates eye fatigue during long study sessions.
- **Edit Vocabulary / Add Manual modal (`ManualEditorModal.jsx`) polish & copy defects** (`[Directly Observed]` in `m04-table-edit-vocab-dark.png`; `[Source-Level]` in `ManualEditorModal.jsx`):
  - Header leaks internal build/milestone metadata: `v6.0.3-beta.10-rc.1 • SENTENCE-AUTHORING • Imported baseline: 5 • Max audio NO: #5 • Next: #6`.
  - Contains untranslated Indonesian strings (`Auto • nomor yang pernah dipakai tidak digunakan ulang`, placeholder `Arti kata`).
  - Uses blocking `window.confirm()` on dirty close instead of the app's accessible `SafetyConfirmDialog`.
  - Retains legacy `slate-800`/`slate-700` input and surface styling.

### 3. Additional Related Problems Discovered
- **Toolbar remains rendered & interactive-looking when Master Data or Study Queue is empty** (`[Directly Observed]` in `m05-table-study-queue-empty-dark.png`): Search box, Mastery filters, and Queue Range controls stay visually active above an empty list, adding cognitive clutter when there are 0 items to filter.
- **Vocabulary ID (`MASTER_0001`), row number (`#1`), Part of Speech (`verb`), Mastery toggle, and `ADV` button compete along the same compact strip** (`[Directly Observed]` in `m04-table-1024-sidebar-open-dark.png`): At `736px` effective width, metadata badges crowd right next to the primary Word and Meaning, squeezing the actual learning text.
- **Card-level Audio Download panel (`AudioDownloadPanel.jsx`)** inside expanded cards uses 4 competing colored boxes and internal jargon (detailed in **M06**).
- **Mobile dynamic viewport (`dvh`) & sticky/scroll ownership** (`[Source-Level]` in `scrollViewportService.js:85–94`): Mobile Table scrolls on `window` (`window.scrollY`) while Desktop Table scrolls inside `listContainerRef`; `resolveTargetScroll` reads `[data-master-toolbar-shell="true"].getBoundingClientRect().height` live for mobile playback follow, whereas desktop computes `idx * rowH` directly (`line 86`) **without** accounting for a dynamic sticky/auto-hiding toolbar height!

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]`
1. **Elevated Bilingual Playback Semantics (EN = Blue, ID = Purple, Calm Active Card Frame):**
   - Instead of flooding the entire card solid blue, give the active playing card a **clear, unmistakable active frame** (subtle left accent rail + elevated neutral-indigo/channel-tinted border & soft surface tint so the active row stands out immediately while scanning).
   - Highlight the **exact speaking part** (`Word EN`, `Meaning ID`, `Sentence EN`, `Sentence ID`, `EXP1–5 EN/ID`) with high-contrast semantic emphasis:
     - **English speaking:** Soft blue pill/underline highlight (`bg-blue-500/15 dark:bg-blue-500/20 text-blue-950 dark:text-blue-50 ring-1 ring-blue-500/40 font-semibold`).
     - **Indonesian speaking:** Soft purple/violet highlight (`bg-violet-500/15 dark:bg-violet-500/20 text-violet-950 dark:text-violet-50 ring-1 ring-violet-500/40 font-semibold`).
     - **Paused:** Warm amber border/badge accent (matching Book & Global Player).
   - Keep **Selection** (subtle slate/indigo outline), **Mastery** (calm emerald badge), and **Audio Readiness** (small discreet dot/icon) visually distinct from playback.
2. **Vocabulary Card Typography & Hierarchy:**
   - Primary visual hierarchy: **(1) Word + Meaning** (clear typographic weight & separation), **(2) Example Sentence EN + ID** (generous line-height, never clipped), **(3) Quiet metadata row** (`#1 · verb · MASTER_0001` muted at `11px` without fighting the word), **(4) Compact trailing actions** (Play, Mastery, Audio, Edit, `ADV`).
3. **Desktop-Only Table Layout Expand + Effective Content Width Responsiveness:**
   - Add a **desktop-only Layout Expand toggle** (matching Book's `Normal / Expanded` max-width toggle, e.g., `max-w-4xl` ↔ `max-w-7xl` or full available canvas) right in the Master Data toolbar!
   - Use **CSS Container Queries (`@container`)** or effective container width (`listContainerWidth` via ResizeObserver) rather than outer viewport breakpoints (`md:`) to adjust column splits and dynamic/safe virtualized row height estimation — eliminating the `1024px + Sidebar open` clipping completely!
4. **Master Data Toolbar Cleanup + Directional Auto-Hide/Show:**
   - Match `data-master-toolbar-shell="true"` background seamlessly to the canvas (`bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-sm`) with zero mismatched square tray!
   - Implement smooth **directional auto-hide on downward scroll / reveal on upward scroll** (and always reveal at scroll top, on search focus, or when filters are active), using GPU-composited `transform: translateY(...)` with a fixed scroll-margin clearance contract so **auto-follow playback scrolling NEVER places the active card behind the revealed toolbar**.
   - Collapse/disable non-applicable filter & queue-range controls cleanly when the active dataset is empty.
5. **Clean Edit Vocabulary & Add Manual Modal:**
   - Remove internal milestone/version strings from the title/subtitle; unify all copy to clear English; replace `window.confirm()` with `SafetyConfirmDialog`; harmonize surfaces to V6 `slate-900`/`slate-950` neutral cards.

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Virtualized row height & effective-width measurement (`[Needs Codex Verification]`):** Audit `PlaylistViewport.jsx` row height calculation (`rowH` / `estimatedRowHeight` / dynamic measurement) so intermediate effective widths (`680px–820px`) never clip wrapped 2–3 line EN/ID sentences while preserving smooth 2,000-row scroll performance.
- **Scroll auto-follow vs directional toolbar coordination (`[Needs Codex Verification]`):** Audit `scrollViewportService.js:85–160` (`resolveTargetScroll`, `isAutoScrolling`, desktop `listContainerRef` vs mobile `window.scrollY`) so synthetic playback auto-scroll ignores directional hide triggers (just like `executeMobileHeaderScroll` already checks `isAutoScrolling.current`) and always lands the active Card cleanly below the visible toolbar height (and above the Global Player bottom reservation, including dynamic mobile browser address-bar changes).
- **Speaking-part granular state (`[Needs Codex Verification]`):** Verify that `speakingPart` (`word`, `word_idn`, `sentence`, `meaning`, `exp1_en`..`exp5_idn`) is reliably exposed and updated without lag during both Local audio and Browser TTS playback so part-level EN/ID highlighting stays strictly synchronized.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Active Table row emphasis level:** Confirm moving from full-card solid blue (`27be592`) to a **framed active card + precise EN (blue) / ID (purple) speaking-part highlight** (higher legibility & Book parity), or keep a stronger tinted card background?
2. **Table Layout Expand persistence:** Should Table's desktop-only Layout Expand preference persist independently from Book's width setting or share a single reader/workspace width preference?
3. **Vocab ID (`MASTER_0001`) prominence:** Show Vocab ID as quiet subtle metadata on the card (recommended) or only inside Edit/ADV?

### 7. Relative Importance & Implementation Complexity
- **Importance:** Critical (Table is one of the two primary daily learning environments and currently lags furthest behind Book's polish).
- **Complexity:** High (virtualized height safety + directional scroll coordination + bilingual playback semantics + editor cleanup).

---

## M05 — Table Data, Empty States and Management

### 1. Existing Strengths Worth Preserving
- **Protected user decks & recovery boundaries** (`[Source-Level]` in `deckCacheLifecycleService.js:85–108`): Saved user decks in `localStorage`, mastery progress, study tracking, and shared audio staging (`prolingo_audio_staging_v1`) are carefully preserved and never silently wiped on startup.
- **Multi-source CSV pack diagnostics & change review** (`[Source-Level]` in `DesktopDataWorkspace.jsx:92–115`): Merging `MAIN` + `SENTENCE` + `EXP1–5`, tracking `+added / ~modified / -deleted`, and undo support are powerful, battle-tested capabilities for power learners.
- **Study Queue empty state CTA** (`[Directly Observed]` in `m05-table-study-queue-empty-dark.png`): Clearly explains why the Study Queue is empty and offers a direct `Go to Master Data` button.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Fresh install still auto-loads built-in Demo data** (`[Directly Observed]` on fresh disposable profile; `[Source-Level]` in `deckCacheLifecycleService.js:8–25, 91–108`):
  - `executeStartupRestoreEffect` unconditionally injects `Demo • MASTER 1–5` (a 5-row Full CSV with EXP1–5) into `savedDecks` and loads it whenever no saved user deck is active — directly contradicting the Owner's new direction that **fresh Table should start empty** and offer explicit opt-in **Standard Demo (without EXP)** and **Full Demo (with EXP)**.
  - Lines `129` and `225` call native browser `window.alert(...)` in **Indonesian** (`"Demo MASTER 1–5 adalah deck bawaan..."`) when users attempt to save over or delete the demo.
- **Bare, actionless Master Data empty state** (`[Source-Level]` in `PlaylistViewport.jsx:80–101`):
  - When Master Data has 0 rows (e.g., after Clear View or on a future fresh empty Table), the user sees only two plain lines of text (`Import a CSV file or use Add Manual in Data`) with **zero direct action buttons** — forcing the user to discover and open the Sidebar → Data tab just to get started!
- **No distinction between six genuinely different empty/absent states** (`[Source-Level]`):
  1. **Fresh installation** (zero saved decks, zero active rows)
  2. **Empty active Deck** (named deck exists with 0 rows)
  3. **No search / filter matches** (deck has rows, filter hides all of them — currently lacks a one-click `Clear search & filters` reset inside the empty state)
  4. **Empty Study Queue** (Master Data has rows, none queued)
  5. **No active CSV / compatible data** (e.g., after Clear View while other saved decks exist)
  6. **Retained audio or archives exist without a matching active dataset** (e.g., Table staged audio or local audio folder linked, or backup exists, while active CSV is empty — currently invisible to the user!)
- **Confusing data-action terminology (`Clear View` vs `Clear Data` vs `Delete Deck` vs `Staging`)** (`[Directly Observed]` in `m03-table-sidebar-data-dark.png`, `m06-table-batch-modal-dark.png`):
  - Users cannot easily tell from labels alone whether `Clear` clears only the active view, deletes the saved deck from cache, erases Mastery progress, or wipes staged/folder audio.

### 3. Additional Related Problems Discovered
- **Data management is split awkwardly across 4 places** (`[Directly Observed]`, `[Source-Level]`): Header Deck selector + CSV export button, Sidebar Data tab (`DesktopDataActions` + `DesktopDataWorkspace` + inline `DataFormatGuide`), Batch Modal (`Staging` management), and Sidebar System tab (`Storage Monitor` + Backup/Restore).
- **Book Data already proves how clear a dedicated Data modal can be** (`[Directly Observed]` in `m08-book-data-information-dark.png`): Book's tabbed `Book Data` workspace (Library / Import & Export / Backup & Restore / Information) gives learners one predictable home for every data lifecycle action — whereas Table scatters equivalent tools across a narrow 288 px sidebar column.

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]`
1. **Six Distinct, Truthful Table Empty States (Mirroring Book's First-Use Polish):**
   - **Fresh Install (0 saved decks, 0 rows):** Calm centered onboarding card: `"Your Table workspace is empty"` with clear primary actions:
     - `Import CSV` (primary)
     - `Add Word Manually`
     - **Try a Demo (explicit opt-in):** Two crisp secondary cards/buttons: **`Load Standard Demo`** *(Words + Meanings + Sentences, no EXP)* and **`Load Full Demo`** *(Includes EXP1–EXP5 examples)* — clearly labeled as editable/removable sample decks or read-only previews per Owner policy.
     - Link to `CSV Format & Templates`.
   - **No Active Deck / Cleared View (saved decks exist):** `"No deck currently open"` + quick list/picker to reopen an existing saved deck, import CSV, or load a demo.
   - **Empty Active Deck:** `"<Deck Name> has no words yet"` + `Add Word Manually` / `Import CSV into Deck`.
   - **No Search / Filter Results:** `"No words match your current filter"` + prominent `Reset Search & Filters` button (while keeping the toolbar visible!).
   - **Empty Study Queue:** Preserve the existing helpful state (`Go to Master Data`), plus a quick `Select Range` hint if Master Data has rows; if Master Data itself is empty, guide directly to importing/adding words instead of dead-ending in Master Data.
   - **Retained Audio / Archives Detected Without Active CSV:** Surface a calm, non-alarmist info banner (`"Retained Table audio / backup data exists on this device. Import a matching CSV or restore your deck to reconnect."`) — **never** implying data was lost and **never** silently deleting anything.
2. **Conceptual Proposal — Dedicated `Table Data` Manager (Open Product Decision):**
   - Just like `Book Data`, introduce a clean tabbed **`Table Data`** dialog reachable from the Title Bar right utility slot (and Sidebar Data summary card):
     - **Tab 1 — Decks & Demo:** Saved decks list, rename/duplicate/delete (with clear safety scope), and explicit Standard / Full Demo loader.
     - **Tab 2 — Import, Multi-Source & Export:** Flat CSV import, `Source Manager` (MAIN / SENTENCE / EXP1–5), Change Review (`+ / ~ / -`), Undo, and Export CSV.
     - **Tab 3 — Audio & Staging Link:** Overview of linked Audio Folder + Staged Audio + Batch Download shortcut (clearly distinguishing non-destructive folder links vs browser staging).
     - **Tab 4 — Format, Templates & Storage:** Clean wide layout for `Data Format & Templates` (solving M03's mid-word wrapping!) + Table `StorageMonitorSection` + Backup/Restore.
   - *Why this wins:* Frees the 288 px Table Sidebar from cramped 7 px Source Manager boxes, matches Book's mental model 1:1, and makes destructive vs non-destructive boundaries explicit before any confirmation dialog.

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Exact semantics of `Clear View`, `Clear Data`, `Delete Deck`, and `Staging` (`[Needs Codex Verification]`):** Codex must audit and document exact side effects of every Table clear/delete action across `localStorage` decks, `prolingo_active_deck`, Mastery/Study progress, `prolingo_audio_staging_v1`, and linked folder handles so UI labels and `SafetyConfirmDialog` copy are 100% truthful (never inferred from button labels).
- **Demo deck persistence & upgrade migration (`[Needs Codex Verification]`):** Verify how removing automatic `PROLINGO_DEMO_MASTER_CSV` injection in `deckCacheLifecycleService.js:91–108` affects existing users who currently have `prolingo_active_deck === 'Demo • MASTER 1–5'` vs users with saved custom decks (existing user data MUST remain untouched; zero silent loss).
- **Retained audio/archive detection without active CSV (`[Needs Codex Verification]`):** Confirm lightweight read-only signals (`storageMonitor` Table staging count, localStorage saved decks/mastery/backup markers) available to detect retained Table audio/progress safely without blocking startup.
- **Replace Indonesian `window.alert` (`[Source-Level]`):** `deckCacheLifecycleService.js:129, 225` must be replaced with accessible English UI feedback / `SafetyConfirmDialog`.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Dedicated `Table Data` Manager:** Approve consolidating Table Decks, Source Manager, Change Review, Templates, and Storage into a tabbed `Table Data` modal (mirroring `Book Data`), or keep them inside the Sidebar Data tab?
2. **Standard Demo vs Full Demo editability:** When a user explicitly loads Standard Demo or Full Demo, should it load as a **normal editable/deletable deck** (recommended for natural UX) or remain read-only?
3. **Existing users currently on the old auto-loaded Demo:** On upgrade, should existing sessions with zero user decks transition cleanly to the empty Table welcome (with one-click Demo buttons), or keep the previously loaded demo active until cleared?

### 7. Relative Importance & Implementation Complexity
- **Importance:** High (Owner-directed first-use product change + eliminates major Table data confusion).
- **Complexity:** Medium (UI) / High (Codex data-lifecycle, migration, and destructive-boundary verification).

---

## M06 — Table Batch and Audio Download

### 1. Existing Strengths Worth Preserving
- **Real telemetry engine already exists** (`[Source-Level]` in `audioBatchTelemetryService.js`): Already computes exact `total`, `processed`, `generated`, `skippedReady`, `failed`, `remaining`, `currentDisplayId`, `currentLabel`, `status`, and `reconciled` — meaning truthful 0–100% progress requires **zero fabrication**.
- **Card-level per-part audio visibility** (`[Directly Observed]` in `m06-table-card-audio-panel-dark.png`): Being able to inspect and download/stage individual parts (`Word EN`, `Meaning ID`, `Sentence EN/ID`, `EXP1–5`) on a single card is genuinely helpful for targeted vocabulary study.
- **Safety confirmations on destructive staging clear** (`[Source-Level]` in `BatchPopup.jsx:395–435`): Uses `SafetyConfirmDialog` rather than raw `window.confirm`.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Wrong domain copy inside Table Batch modal!** (`[Directly Observed]` in `m06-table-batch-modal-dark.png`; `[Source-Level]` in `BatchPopup.jsx`):
  - Renders lowercase header `Batch Download (table)`.
  - Displays **`Book staged 0 • 0.0 KB`** and **`All books: 0 • 0.0 KB`** inside Table's Batch Download popup!
- **Untranslated Indonesian copy across helper text & 5 confirmation dialogs** (`[Directly Observed]` in `m06-table-batch-modal-dark.png`; `[Source-Level]` in `BatchPopup.jsx:263, 320, 399, 407, 415, 423, 431`):
  - Helper text and all five `SafetyConfirmDialog` messages (clear staging, cancel, overwrite, etc.) are written in Indonesian while the rest of ProLingo V6 is in English.
- **No real 0–100% progress bar or clear running/completion summary** (`[Directly Observed]` in `m06-table-batch-modal-dark.png`; `[Source-Level]` in `BatchPopup.jsx:271–275`):
  - Despite `audioBatchTelemetryService.js` tracking exact counts, `BatchPopup.jsx` only displays tiny `9px` text counters (`Counter UI only`) with **no progress bar**, no prominent `processed / total (XX%)` indicator, no current-item label (`#3 ability · Sentence EN`), and no structured completion/failure summary with one-click **Retry Failed** action.
- **Card-level `AudioDownloadPanel.jsx` UX & jargon defects** (`[Directly Observed]` in `m06-table-card-audio-panel-dark.png`; `[Source-Level]` in `AudioDownloadPanel.jsx`):
  - Exposes raw implementation jargon to learners: `"first click stages • loaded click opens actions"`, `"R2 source parity."`.
  - Uses `"Indonesia"` instead of `"Indonesian"`.
  - Stacks 4 competing colored boxes (`cyan` / `violet` / `indigo` / `emerald`) inside an already tight card drawer.
  - `Download All → Staging` tracks `bulkProgress` (`{ current, total, part }`) in state yet lacks a clean visual progress bar.

### 3. Additional Related Problems Discovered
- **Visual & workflow divergence from Book's `Audio Download` area** (`[Directly Observed]`): Book Audio Control Center uses clean step framing (Scope → Eligibility / Coverage → Live Progress → Outcome & Retry), whereas Table Batch looks like an unharmonized V5 developer utility popup with rainbow borders (`cyan`/`violet`/`indigo`/`emerald`/`rose`).
- **No pre-flight eligibility breakdown before starting** (`[Directly Observed]` in `m06-table-batch-modal-dark.png`): Users cannot clearly preview `Eligible to download` vs `Already ready (will skip)` vs `Unavailable/empty` before pressing Start.
- **Navigation / modal dismissal while running** (`[Source-Level]` in `MainAppShellView.jsx:387–393`): Clicking the backdrop blindly calls `setIsBatchOpen(false)` with no visible running indicator on the Table shell (or persistent status pill) if the user closes the modal while a batch is still active!

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]` Re-architect Table Batch Download into a **calm, structured 4-stage workflow** harmonized with Book's Audio Download mental model:

1. **Stage 1 — Scope & Target Configuration:**
   - Clean English title: `Table Audio Batch Download`.
   - Clear scope selector (`All Words`, `Study Queue`, `Custom Range #1–#50`) + part checkboxes (`Word EN`, `Word ID`, `Sentence EN`, `Sentence ID`, `EXP1–5`) + Voice/Engine summary pulled from System settings.
2. **Stage 2 — Truthful Pre-Flight Summary:**
   - Compact pill strip before starting: **`X to download` · `Y already ready (skip)` · `Z empty/ineligible`** (only showing numbers backed by real eligibility calculation).
3. **Stage 3 — Live Progress & Controls (Truthful 0–100%):**
   - Determinate progress bar (`aria-valuenow={pct}`, `tabular-nums`, e.g., `42% · 21 / 50`) driven strictly by `processed / total` (never fabricated during preparation — show a clean `"Preparing targets…"` indeterminate bar until `total > 0` is known).
   - Live activity line: `Downloading #12 achieve · Sentence (EN)`.
   - Four clean compact telemetry counters: **Downloaded (`generated`)**, **Skipped (`skippedReady`)**, **Failed (`failed`)**, **Remaining (`remaining`)**.
   - Clear **Cancel** button (with truthful `"Stopping after current item…"` state rather than pretending instant abort).
4. **Stage 4 — Outcome, Failure Recovery & Staging:**
   - Clear completion banner (`Completed with 2 failures` / `All 50 targets ready` / `Cancelled at 21/50`).
   - Expandable failed-items list (showing `#ID · Word · Part · Reason`) with a **one-click `Retry Failed (2)`** action!
   - Replace `Book staged / All books` with truthful Table terminology (`Table staged audio: X files · Y KB`), neutral cards, and clear English `SafetyConfirmDialog` copy.
   - If the user closes the Batch dialog while a batch is running, show a calm compact **`Batch running · 42%`** status chip in the Table workspace header so the user can reopen progress with one click.
5. **Card-Level `AudioDownloadPanel` Polish:**
   - Strip internal jargon (`R2 source parity`, `first click stages`), fix `Indonesia` → `Indonesian`, adopt neutral V6 cards with semantic EN (blue) / ID (purple) badges, and add a slim determinate progress bar during `Download All → Staging` using the existing `bulkProgress` (`current / total`).

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Batch runner retry, cancellation & failure capture (`[Needs Codex Verification]`):** Audit `App.jsx` batch download runner and `audioBatchTelemetryService.js` to verify:
  1. Whether individual failed targets (`id`, `part`, `error`) are retained in structured state to power a genuine **Retry Failed** pass without re-scanning everything.
  2. Whether `Cancel` safely aborts in-flight requests and reconciles partial staging receipts (`batchSessions`) cleanly.
  3. Whether pre-flight eligibility counts (`eligible`, `alreadyReady`, `empty`) can be computed fast and accurately before starting.
  4. Whether running a Table Batch download registers with `useWorkOwner` / departure guards if the user navigates to Book or reloads the tab.
- **Table vs Book staging scope separation (`[Needs Codex Verification]`):** Verify why `BatchPopup.jsx` currently reads `Book staged / All books` and ensure Table Batch displays and clears strictly Table-owned staged entries without risking Book or shared records.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Background continuation vs modal-locked batch:** Should Table Batch allow minimizing/closing the modal while continuing in the background (with a live `Batch 42%` chip in Table), or stay modal-focused with a leave guard?
2. **Card-level staging action clarity:** Keep single-click `Stage / Play` behavior with clearer hover/sub-labels (`Not staged — click to download` vs `Staged — click to manage`), or separate `Download` and `Manage` buttons explicitly?

### 7. Relative Importance & Implementation Complexity
- **Importance:** Medium–High (essential for users building offline Table audio libraries; currently undermines trust via wrong Book copy and Indonesian dialogs).
- **Complexity:** Medium (UI) / Medium–High (Codex retry queue, pre-flight eligibility, and staging-scope verification).

---

## M07 — Book Reader and Presentation Consistency

### 1. Existing Strengths Worth Preserving
- **Clean `Full` Book Page typography & reading comfort** (`[Directly Observed]` in `m07-book-1024-sidebar-open-dark.png`): Generous margins, calm `slate-900` page surface, clear EN/ID visual rhythm, and clean chapter separators.
- **CP09 + `0cb5a28` adaptive reading & mobile toolbar improvements** (`[Directly Observed]` in `m07-book-full-360-dark.png`, `m07-book-focus-1440-dark.png`, `m07-book-segment-1440-dark.png`): Collapsing mobile `Reader & player settings` (`Follow on +`) meaningfully increased above-the-fold reading lines; Focus `Previous` peek and idle Card 1 auto-expansion solve real study friction.
- **Semantic EN (blue) / ID (purple) / Paused (amber) system** (`[Directly Observed]`): Clear, consistent, and immediately legible across Full, Card, Focus, and Segment.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Remaining classic-theme heavy surfaces & inconsistent gradients in CARD, FOCUS, and SEGMENT** (`[Directly Observed]` in `m07-book-card-1440-dark.png`, `m07-book-focus-1440-dark.png`, `m07-book-segment-1440-dark.png`; `[Source-Level]` in `SharedParagraphCardReader.jsx:1000–1028`):
  - Title and Conversation cards still apply top accent strips + vertical gradients (`from-slate-50/95 via-white ... dark:from-slate-800/45 dark:via-slate-900/95`) and heavier `slate-800` header contrast than `Full` mode's serene `slate-900` book page, making switching `Full → Card → Focus → Segment` feel like shifting between two slightly different design eras.
- **Mismatched Light/Dark theme transition timing** (`[Directly Observed]` in `m07-book-card-1440-light.png`):
  - Switching Dark ↔ Light reveals visibly staggered color transitions because the Header, Toolbar, Reader Article (`duration-150`), Card headers (`transition-colors` default `150ms`), and Global Player transition at different speeds/properties (or lack `transition-colors` entirely), producing a brief two-tone flash during theme toggle.
- **`FULL VIEW` sub-toolbar wastes 38 px of vertical reading space on desktop & mobile** (`[Directly Observed]` in `m07-book-1024-sidebar-open-dark.png`, `m07-book-full-360-dark.png`):
  - Rendering `FULL VIEW | Full Structured | Full Clear` as a separate secondary horizontal bar below the primary View Mode bar (`Full | Card | Focus | Segment`) consumes an extra full row across all viewports.
- **Severe `text-justify` word rivers on narrow mobile viewports (`360×800`)** (`[Directly Observed]` in `m07-book-full-360-dark.png`):
  - In `Full` mode at `360px`, justified prose produces awkward wide gaps (`because   he   was   travelling   to   London`) because `max-sm:!text-left` was only applied to Study Box and Focus views, leaving Full and Card prose justified on narrow phone screens.
- **Intermediate desktop (`1024px` + 288 px Sidebar open = `736px` effective width) toolbar wrap** (`[Directly Observed]` in `m07-book-1024-sidebar-open-dark.png`):
  - The Reader interaction toolbar wraps onto 2 rows + the `FULL VIEW` sub-row + the Workspace header, pushing the first readable sentence down to **`y ≈ 430px`** (nearly half the 800 px viewport!).
- **View Mode button sizing & alignment micro-inconsistencies** (`[Source-Level]` in `SharedBilingualLayoutToolbar.jsx:198` vs mode buttons):
  - Mixing `min-h-9 sm:min-h-7`, `min-h-8`, and `py-1` across adjacent toolbar segmented groups produces subtle 2–4 px height steps between View Mode (`Full | Card | Focus | Segment`), Reading Style, and `Reader & player settings` pills.

### 3. Additional Related Problems Discovered
- **Duplicate Book title / metadata header in `Full` mode** (`[Directly Observed]` in `m07-book-1024-sidebar-open-dark.png`): The Book title (`A Journey to London`) appears in the Title Bar selector, again in the Book Page `<header>`, and again as Card 1 (`Title` card), costing extra vertical space before paragraph 1 begins.
- **Quick Audio discoverability when Sidebar is closed** (`[Directly Observed]`): Covered in M02 — moving Quick Audio from the crowded Title Bar into a calm Reader-owned floating/toolbar pill makes audio speed & system directly discoverable right where the learner reads.
- **Long bilingual scrolling & active playback visibility** (`[Design Judgment]`): When `Follow` is enabled in `Full` or `Card` mode on long passages, auto-scroll must respect both the top sticky toolbar and the bottom Global Player (especially if Details is expanded — see **M09**).

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]`
1. **Unify `FULL`, `CARD`, `FOCUS`, and `SEGMENT` into One Design Family:**
   - Replace the legacy `from-slate-800/45` card gradients with clean flat-elevated `bg-white dark:bg-slate-900/90` surfaces matching `Full`'s book page, distinguishing Title / Paragraph / Conversation via crisp subtle badge typography and a delicate hairline border rather than heavy `border-t-2` color stripes + gradients.
   - Standardize theme switching to instant (zero laggy `transition-colors` on large container backgrounds, or uniform `120ms` strictly on interactive hover states) so Light ↔ Dark flips cleanly in one crisp frame.
2. **Collapse `FULL VIEW` Sub-Row into a Compact Inline Selector:**
   - Merge `Full Structured` / `Full Clear` directly into the `Full` View Mode control — e.g., when `Full` is active, show a compact inline dropdown chevron (`Full · Structured ▾` / `Full · Clear ▾`) or a sleek 2-icon toggle right beside the 4 View Mode pills — immediately reclaiming **38–44 px** of vertical reading space on every viewport!
3. **Standardize View Mode & Toolbar Control Heights:**
   - Lock every segmented control and toolbar button in the Reader bar to an exact shared height token (`h-8` on desktop `≥768px`, `h-9` on mobile `<768px`) with unified `p-0.5 rounded-lg` tracks so every pill aligns on one optical baseline.
4. **Fix Mobile Word Rivers Across All Prose Surfaces:**
   - Apply `max-sm:!text-left` (or disable `text-justify` below `480px` container width) consistently across **Full, Card, Focus, and Segment** prose so narrow phones always display even, comfortable word spacing.
5. **Effective-Width Awareness for Intermediate Desktop (`1024px` + Sidebar open):**
   - Use container width (`<780px`) to fold secondary toolbar labels into compact icon+tooltip pills or into the existing `Appearance` popover so the Reader toolbar stays **single-row** even when the 288 px Sidebar is open at `1024px`.

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Scroll-margin & Follow-playback visibility with expanded Global Player (`[Needs Codex Verification]`):** Verify that Book's active-sentence auto-follow scroll logic accounts cleanly for dynamic Reader toolbar height and expanded Global Player height on desktop and mobile.
- **UAT/test selector preservation (`[Needs Codex Verification]`):** Merging `Full Structured / Full Clear` into a compact dropdown or inline control must preserve accessibility roles and check whether existing tests query `[data-shared-full-presentation]` directly in the DOM.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **`Full` sub-mode control:** Prefer a compact dropdown directly on the active `Full` tab (`Full · Clear ▾`) or a tiny inline 2-way toggle beside the 4 View Mode tabs?
2. **Card top accent borders (`border-t-2 teal/indigo`):** Retire the colored top borders on Card/Focus/Segment cards for a calmer book-like aesthetic (recommended), or retain them as a quick Paragraph vs Conversation visual cue?

### 7. Relative Importance & Implementation Complexity
- **Importance:** Medium–High (Book is V6's flagship product; these refinements bring Card/Focus/Segment up to `Full`'s quality bar).
- **Complexity:** Medium (pure presentation refinements in `SharedParagraphCardReader.jsx`, `SharedBilingualLayoutToolbar.jsx`, and `sharedDesignTokens.js`; zero persistence risk).

---

## M08 — Audio Switching, Information and Perceived Performance

### 1. Existing Strengths Worth Preserving
- **Strict durability & truthfulness guarantees (`CP01–06`, `EC-C`)** (`[Source-Level]`): ProLingo never lies about recording availability, never uses unverified stale recordings without checking, and protects IndexedDB integrity with exclusive Web Locks (`BOOK_WRITER_LOCK`).
- **In-memory `readyInventoryByApi` WeakMap cache** (`[Source-Level]` in `useBookQaPlaybackReadiness.js:17–27`): Already caches verified inventories (up to 8 entries) keyed by `workspaceUid|revision|coverageRevision`.
- **Storage Monitor live instrumentation (`CP10`)** (`[Directly Observed]` in `m08-book-data-information-dark.png`): Clearly reports live Book caches (`Audio recording cache`, `Active Book writers: Idle`, `Cached inventories`, `Ready-audio proofs`) and origin usage estimates.

### 2. Actual Observed Deficiencies & Reproducible Conditions (With Smoking-Gun Root Causes!)

#### Defect A — `Book Data → Information` shows red `"Storage inspection blocked. Refresh to retry."` AND flickers (`[Directly Observed]` + `[Source-Level]`)
- **Reproduced live (`m08-book-data-information-dark.png`):** Opening `Book Data → Information` right after Book JSON import displays **`Storage inspection blocked. Refresh to retry.`** in red inside `Active Book library`, while `Live Book Storage & Cache Monitor` right below it simultaneously shows **`Ready`** (`Active Book writers: Idle`).
- **Exact Source Root Cause:**
  1. `BookDataInformation.jsx:40–49` calls `management.readInformation()` on mount, which invokes `inspectBookStorage(route, ...)` → `navigator.locks.request(BOOK_WRITER_LOCK, { mode: 'exclusive', ifAvailable: true })` (`storageInspection.js:51`).
  2. Because `ifAvailable: true` is non-waiting, **any** concurrent lock holder — including a just-finishing Book import/preference write OR the sibling `<StorageMonitorSection scope="book" />` mounted on `BookDataInformation.jsx:101` when inspecting `active-checkpoint` / `retained-inventory` — causes `if (!lock) fail('blocked')` (`storageInspection.js:52`) immediately!
  3. **Flicker cause:** `BookQaDataManager.jsx:376` conditionally mounts `{tab === 'information' && <BookDataInformation ... />}`. Switching away and back unmounts `BookDataInformation`, resetting `result` to `null` (collapsing the entire card to `"Reading library information."` and then expanding it back), while `StorageMonitorSection.jsx:182–190` fires `storageMonitor.refresh('book')` + `storageMonitor.refresh('origin')` on every mount, triggering multiple `refreshing: true → false` UI pulses!

#### Defect B — Particularly Slow **Preset** Activation (`[Source-Level]`)
- **Exact Source Root Cause (`bookQaPresetPlaybackService.js:50–117, 133–151, 227–249`):**
  1. Clicking `Preset` in Quick Audio calls `connection.presetPlayback.activateRemembered(...)` (`BookQaQuickAudio.jsx:124`).
  2. **Pass 1 (`line 230`):** `activateRemembered` calls `playback.previewActivation(request)` → `inspect(input, true)` → calls `assess({ request, snapshot, value, temporary })` **WITHOUT passing the already-cached `verified` inventory** (`line 143`)!
  3. Inside `assess` (`lines 59–114`), because `verified` is `undefined`, it executes a **serial `for ... await` loop** calling `await audio.readRuntime(clip, { withUrl: false })` on EVERY target × EVERY channel × EVERY representation (`main-title`, `paragraph-heading`, `scene-heading`, `split`, `full-paragraph`, `full-conversation`) across the ENTIRE Book — without short-circuiting — followed by `await getDurableSnapshot()` (`line 144`).
  4. **Pass 2 (`line 233`):** Immediately after `previewActivation` finishes, `activateRemembered` calls `await playback.activate(preview)` → inside `preferences.activatePreset` (`lines 241–248`), it runs `assess({ ...approval, value })` **A SECOND FULL SEQUENTIAL UN-CACHED TIME** over the entire Book + ANOTHER `await getDurableSnapshot()` + `canonicalJsonStringify(current.rows) !== canonicalJsonStringify(preview.rows)`!
  - **Net impact:** Switching to Preset performs **2× complete sequential IndexedDB scans of every recording slot in the Book** on every click! On a medium-to-large Book, this easily causes multi-second hangs.

#### Defect C — Slow **Local Audio** Activation (`[Source-Level]`)
- **Exact Source Root Cause (`bookQaPackagePlaybackPreferences.js:294–310`, `bookQaSessionService.js:138–150`):**
  1. Clicking `Local Audio` calls `selectBookPlaybackSystem` → `updateOrdinary(uid, { type: 'select-system', value: 'local' })`.
  2. Inside the exclusive preference write lock (`runUpdate`), it first runs `await getDurableWorkspaceTree(uid)` (`await adapter.loadState()`, reading the full library state from IDB), and then calls `await verifyLocalPlayback(tree, ordinary)` (`line 308`).
  3. `verifyLocalPlayback` (`bookQaSessionService.js:142`) calls `await audio.verifyProfileCatalog(...)` across the **entire workspace** (`includeHeadings: true`) — performing a full un-cached IndexedDB scan *inside the exclusive write lock* before persisting the simple system switch!

#### Defect D — Flickering & Readiness Information Disappearing Temporarily During Audio System Switches (`[Source-Level]`)
- **Exact Source Root Cause (`useBookQaPlaybackReadiness.js:52–74, 183–198`, `BookQaQuickAudio.jsx:98–220`):**
  1. On `useBookQaPlaybackReadiness.js:183`, `presetStamp` includes `browserConfig` (`value?.ordinary?.browser`). When switching systems (Browser ↔ Local ↔ Preset), `ordinaryPlayback` persists and produces a new cloned `value.ordinary` object reference → `browserConfig` changes identity → `presetStamp` becomes a brand-new object reference!
  2. On the very next render (`line 197`), `presetProof?.stamp !== presetStamp` evaluates to `true`, **immediately dropping `readiness.preset` from `'ready'` to `'checking'`** while `isRememberedPlayable` re-runs asynchronously!
  3. This visibly causes:
     - The `Preset` button (`BookQaQuickAudio.jsx:184`: `disabled={disabled || states[value] !== 'ready'}`) to **flash disabled (`opacity-45`)** and pop back.
     - `BookSystemSummary` (`BookPlaybackSystemControls.jsx:38`) to **flash `"Checking…"`**, temporarily erasing `"Active"` / `"Remembered"` readiness info.
     - `BookPlaybackSpeed` (`BookQaQuickAudio.jsx:217`) to **flash disabled** and remount `<CommitOnReleaseRange key={system} />` (`line 286`).
  4. Worse still: whenever `verify()` runs (`useBookQaPlaybackReadiness.js:73`), `setResult({ api, stamp: key, status: 'checking' })` **overwrites the previous ready entry with an object that has NO `inventory` property (`inventory = null`)**! That drops `verified` to `null`, wiping BOTH `localProof` and `preset` to `'checking'` and erasing all coverage/readiness counts across Quick Audio and Audio Control Center until the full scan finishes!

### 3. Additional Related Problems Discovered
- **No truthful visual switching indicator on the clicked system button (`BookQaQuickAudio.jsx:176–196`):** Clicking `Local Audio` or `Preset` sets `busy = true` (`aria-disabled={busy}`), yet gives **zero visual progress/spinner feedback** on the target button itself! Because the switch takes 1–3+ seconds (Defects B & C), the UI appears frozen or unresponsive, tempting users to click again.
- **Duplicate Book storage metrics on `Book Data → Information` (`[Directly Observed]` in `m08-book-data-information-dark.png`):** `BookDataInformation` shows `Active Book library` (which includes Browser usage/quota) AND right below it `StorageMonitorSection` shows `Browser origin total` + `Active DB` (which calls the exact same `readInformation()`!), duplicating data and competing for the same lock.

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]` **Never fake instant switches or display stale readiness as current — fix the underlying double-scans and lock contention, and present calm, truthful transitions:**
1. **Truthful, Non-Collapsing Transition UI in Quick Audio & Audio Control Center:**
   - Keep the previous layout geometry and system buttons mounted during verification/switching (never collapse into a single `"Checking audio availability…"` line once a system has been checked).
   - While switching to `Local Audio` or `Preset`, show a subtle inline spinner (`Activating…`) directly on the **requested** button while keeping the current active state clearly marked until activation commits — zero button disabling flash on unrelated systems!
   - When re-verifying readiness in the background after an edit/download, display a quiet `"Updating availability…"` badge next to the existing summary (explicitly marked as refreshing, never blanking the numbers to nothing and never falsely asserting stale values are freshly verified).
2. **Unified, Flicker-Free `Book Data → Information`:**
   - Keep `BookDataInformation` state cached across tab switches within the open `Book Data` modal (do not wipe to `"Reading library information."` on every tab bounce).
   - Coordinate `Active Book library` and `Live Book Storage & Cache Monitor` through **one shared read/cache layer** (or serialize/wait cleanly for short writer locks) so opening `Information` never self-blocks with red `"Storage inspection blocked"` when the Book is actually idle!

### 5. Functional or Engineering Dependencies Requiring Codex Research (HIGHEST PRIORITY!)
1. **Eliminate Preset activation's 2× full-Book un-cached serial IDB scan (`[Needs Codex Verification]`):**
   - Investigate `bookQaPresetPlaybackService.js:50–117, 133–151, 227–249`: Can `assess()` reuse verified inventory / batch IndexedDB reads (`Promise.all` / single readonly IDB transaction) instead of hundreds of serial `await audio.readRuntime(...)` calls? And in `activateRemembered`, can the single verification pass validate against the durable snapshot fingerprint without repeating the entire slot-by-slot IDB scan twice?
2. **Eliminate Local activation's heavy full-catalog scan inside the exclusive write lock (`[Needs Codex Verification]`):**
   - Investigate `bookQaPackagePlaybackPreferences.js:307–308` & `bookQaSessionService.js:138–150`: Can `verifyLocalPlayback` short-circuit as soon as 1 verified ready slot matching the active arrangement is found (or read in a single batched IDB transaction / reuse verified proof invalidated on `coverageRevision`), rather than scanning the entire workspace catalog while holding the write lock?
3. **Stabilize `useBookQaPlaybackReadiness` memoization & non-destructive refresh (`[Needs Codex Verification]`):**
   - Compare `browserConfig` structurally (canonical value key, not object reference!) in `useBookQaPlaybackReadiness.js:183` so switching between `browser` / `local` / `preset` does NOT invalidate `presetStamp` and drop `readiness.preset` to `'checking'`.
   - When `verify()` re-runs for an updated revision, track `refreshing: true` separately from `previousInventory` (clearly flagged as refreshing/stale) instead of clearing `inventory` to `null` mid-flight.
4. **Fix `BOOK_WRITER_LOCK` self-contention in `Book Data → Information` (`[Needs Codex Verification]`):**
   - Investigate `storageInspection.js:51`, `BookDataInformation.jsx:42`, and `storageMonitor.js:106`: Why does `inspectBookStorage` use `{ mode: 'exclusive', ifAvailable: true }` instead of a short bounded retry / shared readonly inspection lock (or deduplicating concurrent `readInformation` calls between `BookDataInformation` and `StorageMonitorSection`)?
   - **Reproducible scenario for Codex:** Open Book → Import a JSON Book → immediately open `Book Data` → click `Information` tab → observe red `"Storage inspection blocked. Refresh to retry."` inside `Active Book library` while `Live Book Storage & Cache Monitor` reports `Ready / Idle` (`m08-book-data-information-dark.png`).

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Consolidating `Book Data → Information` cards:** Should `Active Book library` and `Live Book Storage & Cache Monitor` share a single synchronized Refresh trigger (and remove the duplicated `Browser usage/quota estimate` card from one of them)?

### 7. Relative Importance & Implementation Complexity
- **Importance:** Critical (directly impacts perceived speed, visual stability, and user trust in Book's core audio architecture).
- **Complexity:** Medium (UI) / **High** (Codex core IDB batching, verification short-circuiting, lock contention, and readiness memoization).

---

## M09 — Shared Global Player

### 1. Existing Strengths Worth Preserving
- **Unified two-row compact geometry (`N2`)** (`[Directly Observed]` in `m09-table-player-details-dark.png`, `m09-book-player-details-dark.png`): Stable 2-row identity + status pill + compact notice indicator + clean transport buttons across desktop and mobile.
- **Owned recording timeline & compact elapsed/total time (`a2b2de5`, CP10)** (`[Source-Level]` in `BottomPlayerBar.jsx:238–246, 457–459`): Already accurately displays `0:04 / 0:12` and top progress bar for owned recordings in both Table and Book without fabricating timing for Browser TTS — an excellent foundation to extend, NOT replace.
- **Truthful target preservation during Table Waiting & Book transitions** (`[Source-Level]` in `App.jsx:2245–2262`, `globalPlayerPresentationDomain.js:118–145`): Preserves active item identity cleanly between steps.
- **Structured Details hierarchy** (`[Directly Observed]` in `m09-book-player-details-dark.png`): Clean section order (`Now Playing → Media Timeline → Playback Information → Settings → Technical Details`), with technical diagnostics safely tucked behind a disclosure.

### 2. Actual Observed Deficiencies & Reproducible Conditions
- **Visual flicker & double-stripe clash on compact top bar between consecutive audio steps** (`[Source-Level]` in `BottomPlayerBar.jsx:101–150, 238–246, 457–459`):
  - `recording` evaluates to `null` whenever `player.betweenSteps` is true OR `snapshot.transport?.itemTarget` is set (`line 238`).
  - Between every consecutive sentence or word part, the `h-0.5` top progress bar AND the `0:04 / 0:12` clock **unmount and remount**, causing row-2 context width to shift horizontally and the top edge to blink.
  - Furthermore, the `h-0.5` progress bar (`absolute inset-x-0 top-0`) renders **directly on top of** the container's own `border-t-2` (`resolvePlayerAccentClasses`), creating a competing double-line/overlap artifact during step transitions and source changes.
- **24 px vertical height jump inside expanded Details `PlayerTimeline` between steps!** (`[Source-Level]` in `BottomPlayerBar.jsx:176–204`):
  - When playing a seekable Book recording, `PlayerTimeline` renders `<input type="range" className="min-h-8">` (**32 px tall**).
  - Between steps or during Browser TTS (`reserveSlot && !hasElapsed`, `line 203`), it renders `<div className="h-2">` (**8 px tall**).
  - Result: Inside the expanded Details drawer, everything below `Media timeline` (`Playback information`, `Settings`, `Technical details`) **jumps up and down by 24 px on every single sentence boundary!**
- **No full activity line for Browser TTS** (`[Source-Level]` in `BottomPlayerBar.jsx:238–240, 457`):
  - Because `snapshot.nowPlaying?.source !== 'tts'` excludes TTS from the top bar, Browser TTS playback shows no full-width activity bar on the compact Global Player (only the tiny dot inside the status pill), giving weaker visual continuity than Local recordings.
- **Missing Repeat icons & missing compact Table Repeat shortcut** (`[Directly Observed]` in `m09-table-player-details-dark.png`; `[Source-Level]` in `BottomPlayerBar.jsx:42–43, 917–941`):
  - `repeatIcons = { sequence: List, loop_one: Repeat1, random: Shuffle }` **completely omits icons for `once` and `repeat_2x`!**
  - On desktop Table, Repeat is a plain `<select>` buried inside expanded Details (`line 931`) with **zero compact Repeat shortcut button** on the compact bar — forcing users to open Details just to toggle `Sequence / Loop one / Repeat 2× / Random`.
- **Environment switch forcibly collapses Details drawer** (`[Source-Level]` in `App.jsx:7294`, `BottomPlayerBar.jsx:330`):
  - Switching Table ↔ Book fires `announcePresentationOverlayOpen('environment')`, which triggers `BottomPlayerBar`'s overlay subscriber to force `setExpanded(false)` — breaking Details state continuity during ordinary environment switching!
- **Expanded Player height obscures active Table Card / Book Sentence** (`[Directly Observed]` in `m09-table-player-details-dark.png`, `m09-book-player-details-dark.png`; `[Source-Level]` in `BottomPlayerBar.jsx:453, 707`):
  - On desktop (`relative` flex child), expanding Details (`max-h-[54dvh]`) shrinks the workspace viewport above it without nudging the active playing card/sentence back into view.
  - On mobile (`fixed inset-x-0 bottom-0`), expanding Details (`max-h-[52dvh]`) covers the bottom half of the viewport directly on top of the active reading area.

### 3. Additional Related Problems Discovered
- **Table local recordings cannot be seeked in Details** (`[Source-Level]` in `BottomPlayerBar.jsx:837` vs `App.jsx:2291`): `App.jsx` already supplies a generic `seek: seconds => seekOwnedNowPlayingMedia(nowPlayingRefs, media, seconds)`, yet `BottomPlayerBar.jsx:837` artificially restricts `seek` to `bookQaMode && snapshot.seek`.
- **Desktop compact clock right-alignment shift when transitioning Local ↔ TTS** (`[Source-Level]` in `BottomPlayerBar.jsx:623–632`): When `clock` mounts/unmounts next to `player.context`, long truncated titles jump in width. Reserving a subtle min-width or right-side status slot (e.g., quiet `TTS` / `Waiting` micro-indicator or stable gap) prevents horizontal text jitter.

### 4. Recommended Design Direction, Conceptual Alternatives & Rationale
`[Design Judgment]` Build cleanly on `a2b2de5`'s accepted recording timeline foundation:
1. **Unified Top Edge Track (Zero Double-Stripe, Zero Step Flicker, Truthful TTS Activity):**
   - Replace the conflicting `border-t-2` + overlapping `absolute top-0 h-0.5` with **one dedicated `h-[3px]` full-width top edge track** permanently reserved at the top of the Global Player:
     - **Idle:** Quiet neutral `1px` top border (track transparent).
     - **Owned Recording (Playing/Paused):** Crisp determinate progress fill (`0–100%`, blue EN / purple ID / amber Paused), smoothly holding last step position or subtle resting fill across brief `betweenSteps` gaps (<400 ms) so the bar never flashes off and on between sentences!
     - **Browser TTS (Playing):** Calm, **full-width channel-colored activity line** (solid EN blue / ID purple with a gentle, low-amplitude subtle sheen animation respecting `prefers-reduced-motion`; steady amber when paused) — **zero fabricated duration, zero fake percentage**, unmistakably communicating live speech!
2. **Eliminate the 24 px Details `PlayerTimeline` Jump:**
   - Give the `PlayerTimeline` track slot a **strictly invariant height (`h-8 flex items-center`)** across seekable recordings, non-seekable recordings, `betweenSteps` waiting, and Browser TTS (centering the `h-2` progress bar or calm full-width TTS activity bar vertically inside the exact same `h-8` box as `<input type="range">`).
3. **Restore Recognizable Repeat Icons + Add Compact Table Repeat Shortcut:**
   - Define distinct, immediately recognizable icons for all 5 modes:
     - `once` → `Play` / `ArrowRightToLine` (or `CircleDot` / `1×` icon badge)
     - `sequence` → `ListOrdered` / `List`
     - `repeat_2x` → `Repeat` with crisp `2` micro-badge (`Repeat 2×`)
     - `loop_one` → `Repeat1`
     - `random` → `Shuffle`
   - On **Table** (desktop compact bar, left of the divider before `Details`), add a single clean icon button (`h-9 w-9` or compact pill with icon + tooltip, e.g., `Repeat: Sequence`) that cycles or opens a crisp inline popover — restoring instant 1-click Repeat control without bloating the bar! Keep the full labeled control inside Details with matching icons.
4. **Preserve Global Player Details Continuity Across Ordinary Environment Switches:**
   - Stop firing `setExpanded(false)` on `'environment'` switches (`App.jsx:7294`) — keep Details open if the user intentionally opened it while moving between Table and Book (while still dismissing on modal overlays like Audio Control Center, Book Data, or Mobile Tools Drawer!).
5. **Active Card / Reader Visibility When Details Expands:**
   - Keep compact Details height lean (`max-h-[44dvh]` desktop) and, when Details opens during active playback, gently ensure the active Table Card or Book Sentence remains scrolled into the visible region above the expanded bar (only if obscured, never fighting manual scroll).

### 5. Functional or Engineering Dependencies Requiring Codex Research
- **Environment-switch overlay dismissal policy (`[Needs Codex Verification]`):** Confirm that excluding `'environment'` (or introducing a scoped overlay event) from collapsing `BottomPlayerBar` `expanded` state in `App.jsx:7294` does not break Navigation V2 Back-button layer ordering (`useNavigationLayer` / `useViewDestination('details')`).
- **Inter-step visual continuity without faking playback (`[Needs Codex Verification]`):** Verify the exact `betweenSteps` window duration in Table and Book playback runners so the UI can preserve calm top-track geometry during inter-step gaps while remaining 100% truthful about `Waiting` vs `Playing` state and `recording` clock validity.
- **Table recording seek parity (`[Needs Codex Verification]`):** Confirm whether `seekOwnedNowPlayingMedia` (`App.jsx:2291`) is safe to enable for Table local/staged recordings in `BottomPlayerBar.jsx:837`, or if Table audio element lifecycle requires `bookQaMode`-only gating.

### 6. Significant Product Decisions Requiring Owner Discussion
1. **Table compact Repeat shortcut interaction:** Should clicking the compact Repeat icon on Table's Global Player **cycle modes on click** (fast 1-tap, matching mobile) or **open a compact 5-option popover** with icons + labels?
2. **Global Player Details on environment switch:** Confirm preserving `expanded` state across Table ↔ Book switches (while still closing on full modals like Book Data / Audio Studio).
3. **Browser TTS activity line style:** Prefer a **calm steady full-width channel-colored line** (minimal motion) or a **very subtle slow-shimmering pulse** (automatically static under `prefers-reduced-motion`)?

### 7. Relative Importance & Implementation Complexity
- **Importance:** High (the Global Player is permanently visible across both primary environments).
- **Complexity:** Medium (mostly contained in `BottomPlayerBar.jsx` + `globalPlayerPresentationDomain.js` + one small `App.jsx` overlay-event refinement).

---

## Cross-Cutting Quality Synthesis

1. **Intermediate Viewport Blind Spot (`768px–1180px`, especially with 288 px Sidebar Open):** Across M02, M04, and M07, the single largest systemic UX weakness is treating outer viewport width (`md: 768px`) as equivalent to available workspace width. At `1024px` with the 288 px Sidebar open, effective content width is only **`736px`** — narrower than a tablet portrait! Adopting **container-width responsiveness (`@container` / ResizeObserver)** for Title Bar degradation, Table row layout/virtualization, and Book toolbar density solves clipping across all three subsystems cleanly.
2. **Theme Parity & Transition Polish (Light & Dark):** Light mode suffers slightly more than Dark mode from flat card stacking (M01 Landing, M04 Table toolbar) and staggered `transition-colors` timing (M07 Book). Standardizing surface contrast tokens (`slate-50` canvas + crisp `white` elevated cards + `slate-200/85` hairlines in Light; `slate-950` canvas + `slate-900` elevated cards + `slate-800` hairlines in Dark) and removing mismatched container background transition durations will make Light ↔ Dark feel instant and authoritative.
3. **Language & Terminology Hygiene:** Multiple legacy Indonesian strings (`ManualEditorModal.jsx`, `deckCacheLifecycleService.js`, `BatchPopup.jsx`), wrong-domain labels (`Book staged` inside Table Batch), internal version/milestone banners (`v6.0.3-beta.10-rc.1 • SENTENCE-AUTHORING`), and developer jargon (`R2 source parity`, `first click stages`) still surface in Table workflows. A dedicated copy sweep during FPM implementation will dramatically elevate perceived product maturity.
4. **Honest Motion & Zero Fabricated Progress:** Every recommended improvement — retiring the 6.5 s Landing carousel, fixing double-scan Preset/Local lag instead of hiding it, truthful Browser TTS activity line without fake `%`, and determinate Batch progress backed by real `audioBatchTelemetryService` counters — honors ProLingo's core principle of **calm truthfulness over cosmetic theater**.

---

## Owner Observation Reconciliation Table

| # | Subsystem | Owner Observation | Disposition | Verified Evidence & Summary |
| :--- | :--- | :--- | :--- | :--- |
| 1 | M01 | Still feels more comfortable with Stable V5 Landing than latest V6 (`1ff3672`) | **Verified & Root-Caused** | `[Directly Observed]` + `[Source-Level]` (`v5.14.17` vs `35022e9`): V6 splits focus across 4 zones + adds a 6.5 s auto-rotating carousel duplicating card copy; V5 was a calm, centered personal instrument. |
| 2 | M02 | Title Bar crowded & inconsistent at intermediate widths; Book selector odd highlight | **Verified (Severe)** | `[Directly Observed]` (`m02-book-900-closed-dark.png`, `m02-table-900-closed-dark.png`): Book jumps logo ~160 px right when Sidebar is closed, collapses Book selector to icon-only, clips `ThemeToggle` off-screen at `900px`, and tints Book selector `indigo-950`. |
| 3 | M03 | Table Sidebar unfinished harmonisation, cramped Sequence & bottom, Data Format inline, System ordering (Generator top, Startup lower) | **Verified** | `[Directly Observed]` (`m03-table-sidebar-*.png`): Legacy `slate-700/800` Player/System surfaces, rainbow Learn borders + wrapped 2-line sequence rows, inline Data Format mid-word wrapping, `Startup` hoisted above `Generator Engine`, cramped bottom near Global Player. |
| 4 | M03 | Sidebar open/closed state should stay coherent across ordinary env switching | **Verified & Root-Caused** | `[Source-Level]` (`App.jsx:9517, 9542`): `useNavigationLayer(..., 'sidebar')` is `mode`-scoped, closing desktop Sidebar on Table ↔ Book switch. Scroll memory (`App.jsx:9518`) already exists. |
| 5 | M04 | `data-master-toolbar-shell="true"` layered backgrounds/corners, sticky auto-hide, clipping at intermediate widths, EN=blue/ID=purple semantics, Layout Expand, Edit/Add Manual | **Verified (Partial prior fix noted)** | `[Directly Observed]` + `[Source-Level]`: `27be592` restored solid blue active row, but lacks EN/ID distinction; `dark:bg-slate-900` tray mismatches `slate-950` canvas; `1024px+Sidebar` clips `#3 Ability`; `ManualEditorModal` leaks build metadata & Indonesian copy. |
| 6 | M05 | Fresh Table should start empty + explicit Standard (no EXP) & Full (with EXP) Demos; distinct empty states; evaluate Table Data Manager | **Verified** | `[Directly Observed]` + `[Source-Level]` (`deckCacheLifecycleService.js:94–108`, `PlaylistViewport.jsx:80–101`): Auto-loads `Demo • MASTER 1–5`, uses Indonesian `window.alert`, bare Master Data empty state with zero action buttons. |
| 7 | M06 | Batch & Card Audio Download UX, real 0–100% progress bar, outcome summary | **Verified** | `[Directly Observed]` + `[Source-Level]` (`BatchPopup.jsx`, `AudioDownloadPanel.jsx`, `audioBatchTelemetryService.js`): Telemetry already exists, but UI shows 9 px counters, wrong `Book staged` copy, 5 Indonesian dialogs, and internal `R2 source parity` jargon. |
| 8 | M07 | Remaining classic-theme surfaces in CARD/FOCUS/SEGMENT, View Mode alignment, compact Full View controls, intermediate layout & mobile comfort | **Verified (Mobile toolbar already improved in `0cb5a28`)** | `[Directly Observed]` (`m07-book-*.png`): `0cb5a28` cleanly improved mobile toolbar height; remaining issues verified: Card/Focus/Segment gradients & heavier headers, staggered Light/Dark transitions, 38 px `FULL VIEW` sub-bar, `360px` Full `text-justify` word rivers, `1024px+Sidebar` toolbar wrap. |
| 9 | M08 | Flickering during Browser/Local/Preset switch, slow Local, particularly slow Preset, disappearing readiness, `Book Data → Information` flicker | **Verified & Root-Caused (4 Smoking Guns)** | `[Directly Observed]` (`m08-book-data-information-dark.png`) + `[Source-Level]`: (1) Preset runs 2× un-cached serial full-Book IDB scans; (2) Local runs full `verifyProfileCatalog` inside write lock; (3) `presetStamp` object identity + `inventory = null` wipe drops readiness to `checking`; (4) `BookDataInformation` races sibling `StorageMonitorSection` on non-waiting `BOOK_WRITER_LOCK` → red `"Storage inspection blocked"`. |
| 10 | M09 | Global Player compact/expanded geometry, inter-step flicker, env-switch Details continuity, recording progress (`a2b2de5`), Browser TTS activity line, Repeat icons & Table compact Repeat shortcut | **Verified (Compact recording timeline already in `a2b2de5`)** | `[Directly Observed]` + `[Source-Level]` (`BottomPlayerBar.jsx`, `App.jsx:7294`): `a2b2de5` recording timeline works cleanly; remaining defects verified: overlapping `border-t-2` + `h-0.5` bar & unmount blink between steps, **24 px height jump** inside Details `PlayerTimeline`, missing TTS activity line, missing `once`/`repeat_2x` icons & desktop Table Repeat shortcut, `'environment'` overlay event collapses Details on env switch. |

---

## Consolidated Codex Engineering Research Handoff

Before FPM implementation begins, Codex should investigate and confirm the following core runtime & data-safety items (ordered by risk):

1. **[M08 — Critical] Preset & Local activation performance:** Optimize `bookQaPresetPlaybackService.js:50–117, 227–249` (eliminate 2× un-cached sequential full-Book `readRuntime` scans) and `bookQaSessionService.js:138–150` / `bookQaPackagePlaybackPreferences.js:307–308` (eliminate full-workspace catalog scan inside exclusive write lock) while preserving exact CP01–06 durability & staleness guarantees.
2. **[M08 — Critical] Readiness cache & memoization stability:** Stabilize `presetStamp` structurally in `useBookQaPlaybackReadiness.js:183` and avoid wiping `inventory` to `null` during background re-verification (`line 73`).
3. **[M08 — Critical] `Book Data → Information` lock contention:** Resolve `storageInspection.js:51` (`ifAvailable: true` exclusive `BOOK_WRITER_LOCK`) contention between `BookDataInformation` and `StorageMonitorSection` / recent Book writes so `Information` never self-blocks when idle.
4. **[M05 — High] Table fresh-empty migration & destructive action boundaries:** Audit exact side effects of `Clear View`, `Clear Data`, `Delete Deck`, and `Staging` across `localStorage` and `prolingo_audio_staging_v1`; define safe migration away from auto-injected `Demo • MASTER 1–5` without touching existing user decks; confirm lightweight detection of retained Table audio/archives when CSV is empty.
5. **[M04 — High] Table virtualized row sizing & directional auto-hide scroll contract:** Audit `PlaylistViewport.jsx` dynamic/safe row height at intermediate effective widths (`680px–820px`) and `scrollViewportService.js:85–160` auto-follow clearance so directional toolbar movement never hides the active card on desktop or mobile.
6. **[M06 — Medium–High] Table Batch retry, pre-flight eligibility, cancellation & staging ownership:** Audit `App.jsx` batch runner + `audioBatchTelemetryService.js` for failed-item retry state, truthful pre-flight counts, `useWorkOwner` departure safety, and strict Table-vs-Book staging isolation.
7. **[M03 & M09 — Medium] Session continuity for desktop Sidebar & Global Player Details:** Verify decoupling desktop Sidebar (`App.jsx:9517`) and Global Player `expanded` state (`App.jsx:7294`) from `'environment'` / `mode`-scoped dismissal without breaking Navigation V2 Back-button semantics on mobile overlays; verify whether Table local recordings can safely enable `seek` (`BottomPlayerBar.jsx:837`).

---

## Consolidated Owner Product Decisions Register

1. **M01 Landing:** Confirm retiring the 3-slide auto-rotating carousel in favor of a calm Stable-V5-inspired centered studio launchpad (Concept A vs Concept B) and confirm Theme toggle style on Landing.
2. **M02 Title Bar & Quick Audio:** Choose floating Reader pill vs inline Reader toolbar pill for Book Quick Audio when Sidebar is closed; confirm folding Theme + Startup into one compact Shell Settings popover vs keeping a permanent Theme icon in the Title Bar.
3. **M04 Table Playback & Width:** Confirm framed active Table Card + precise EN (blue) / ID (purple) speaking-part highlighting (vs stronger solid tint), and whether Table's desktop-only Layout Expand shares or separates width state from Book.
4. **M05 Table Data Manager & Demos:** Decide whether to adopt a dedicated tabbed **`Table Data`** modal (mirroring `Book Data`), and confirm whether opt-in Standard/Full Demos should be editable/deletable decks.
5. **M06 Table Batch:** Confirm background continuation (with live `Batch XX%` status chip in Table) vs modal-locked Batch workflow.
6. **M07 Book Reader:** Choose compact `Full · Clear ▾` dropdown vs small inline 2-way toggle to eliminate the 38 px `FULL VIEW` row; confirm retiring heavy `border-t-2` colored card top stripes/gradients.
7. **M09 Global Player:** Choose 1-click cycle vs compact 5-option popover for Table's compact Repeat shortcut, and confirm calm steady vs gentle shimmer style for the Browser TTS full activity line.

---

## Evidence Index

### A. Captured & Directly Inspected Rendered Screenshots (25 PNGs)
All screenshots were captured against live `npm run dev` on `v6-beta` (`35022e97ae7249009d107fa473a20813d883dce8`) using a disposable Chromium/Edge profile via `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\discover-fpm01.mjs` and directly inspected visually.

Directory: `C:\Users\HikamSeif\.gemini\antigravity\brain\84c69955-cdc4-4ff6-939c-f0b867b9819b\scratch\fpm01-evidence\`

| Subsystem | Filename | Viewport / Theme / State | Key Direct Observation |
| :--- | :--- | :--- | :--- |
| **M01** | `m01-landing-1440-dark.png` | `1440×900` Dark | 4 competing blocks, lopsided top bar, heavy rotating `Environment Overview 1/3` carousel box |
| **M01** | `m01-landing-1440-light.png` | `1440×900` Light | Flat white card stack on `slate-50`; duplicate indigo CTAs |
| **M01** | `m01-landing-360-dark.png` | `360×800` Dark | Clean zero-overflow stacking, but verbose vertical length due to carousel + footer |
| **M02** | `m02-table-900-closed-dark.png` | `900×800` Dark, Sidebar closed | Deck selector truncates to `"Demo · \|"`, `No CSV changes` hidden leaving cryptic disabled download icon; `slate-900` toolbar tray mismatch |
| **M02** | `m02-book-900-closed-dark.png` | `900×800` Dark, Sidebar closed | `Quick Audio 1x` + `Audio Studio` push `ProLingo` logo ~160 px right; Book selector collapses to icon-only (~14 px); `ThemeToggle` clipped off right edge |
| **M03** | `m03-table-sidebar-player-dark.png` | `1440×900` Dark, Sidebar Player | Legacy `slate-700`/`slate-800` surfaces, ALL-CAPS headers, clunky slider |
| **M03** | `m03-table-sidebar-learn-dark.png` | `1440×900` Dark, Sidebar Learn | Rainbow borders (`emerald`/`indigo`/`violet`/`sky`); 2-line wrapped sequence rows (`Word\nEN`); bottom EXP rows cramped against Global Player |
| **M03** | `m03-table-sidebar-data-dark.png` | `1440×900` Dark, Sidebar Data | Inline `Data Format & Templates` wraps CSV examples mid-word (`je\nndela`, `pa\nsar`) and pushes Source Manager off-screen |
| **M03** | `m03-table-sidebar-system-dark.png` | `1440×900` Dark, Sidebar System | `Startup` hoisted above `Generator Engine`; legacy `slate-800` System Utilities cramped against Global Player |
| **M04** | `m04-table-1440-dark.png` | `1440×900` Dark, Sidebar closed | Mismatched `slate-900` square toolbar tray on `slate-950` canvas; `max-w-4xl` wastes ~270 px side margins |
| **M04** | `m04-table-1440-light.png` | `1440×900` Light, Sidebar closed | Clean neutral row readability worth preserving; toolbar shell tray still visually layered |
| **M04** | `m04-table-1024-sidebar-open-dark.png` | `1024×800` Dark, Sidebar open (`736px` content) | **Live clipping:** `#3 Ability`'s 2-line Indonesian sentence (`guru kagum.`) clipped vertically by fixed row height |
| **M04** | `m04-table-edit-vocab-dark.png` | `1440×900` Dark, Edit modal | Leaks `v6.0.3-beta.10-rc.1 • SENTENCE-AUTHORING • Imported baseline: 5`; Indonesian copy (`Auto • nomor yang pernah dipakai...`, `Arti kata`) |
| **M05** | `m05-table-study-queue-empty-dark.png` | `1440×900` Dark, Study Queue empty | Helpful `Go to Master Data` CTA, but inactive filter/range toolbar stays rendered above empty list |
| **M06** | `m06-table-batch-modal-dark.png` | `1440×900` Dark, Batch modal | Lowercase `(table)`, wrong `Book staged 0` / `All books` copy, Indonesian helper text, 9 px counters with no progress bar, rainbow borders |
| **M06** | `m06-table-card-audio-panel-dark.png` | `1440×900` Dark, Card Audio panel | Exposes `first click stages • loaded click opens actions` & `R2 source parity.`, says `Indonesia`, 4 competing colored boxes |
| **M07** | `m07-book-1024-sidebar-open-dark.png` | `1024×800` Dark, Sidebar open | Book selector indigo highlight anomaly; 2-row toolbar wrap + 38 px `FULL VIEW` sub-bar pushes sentence 1 down to `y ≈ 430px` |
| **M07** | `m07-book-card-1440-dark.png` | `1440×900` Dark, Card view | Classic `slate-800` gradient/top-stripe card headers feel heavier than `Full` mode |
| **M07** | `m07-book-card-1440-light.png` | `1440×900` Light, Card view | Caught staggered Light/Dark `transition-colors` mismatch between Header, Toolbar, Card, and Global Player |
| **M07** | `m07-book-focus-1440-dark.png` | `1440×900` Dark, Focus view | CP09 Focus `Previous` peek works well; card surface still uses heavier classic header weight |
| **M07** | `m07-book-segment-1440-dark.png` | `1440×900` Dark, Segment view | Study Box clean; card container retains classic gradient/header styling |
| **M07** | `m07-book-full-360-dark.png` | `360×800` Dark, Full mobile | `0cb5a28` collapsed mobile settings well; severe `text-justify` word rivers (`because   he   was   travelling   to`) + 38 px `FULL VIEW` sub-row |
| **M08** | `m08-book-data-information-dark.png` | `1440×900` Dark, Book Data → Info | **Live reproduction:** Red `"Storage inspection blocked. Refresh to retry."` in Active Book library while sibling Monitor shows `Ready / Idle` |
| **M09** | `m09-table-player-details-dark.png` | `1440×900` Dark, Table Player Details | Plain `<select>` for `Repeat setting` buried in Details; no Repeat icons or compact Table shortcut |
| **M09** | `m09-book-player-details-dark.png` | `1440×900` Dark, Book Player Details | Clean section order; Details expansion consumes lower viewport without keeping active target visible |

### B. Primary Source & Git History Citations
- **Landing Evolution (M01):** `v5.14.17:src/components/LandingPage.jsx`, `ea31ffd` (N6), `e80ac23` (CP07), `1ff3672` (Astra refinement), `35022e9` (current).
- **Shell, Navigation V2 & Sidebar (M02–M03):** `src/App.jsx:7294, 9495–9575`, `src/components/layout/MainAppShellView.jsx:260–455`, `src/components/controls/PlayerAudioSourceControls.jsx:1–40`, `src/components/controls/PlayerBrowserTtsControls.jsx:1–100`, `src/components/controls/DesktopDataWorkspace.jsx:1–119`, `src/components/controls/PlaybackSequenceBuilderView.jsx`.
- **Table Workspace, Data & Batch (M04–M06):** `src/components/playlist/PlaylistViewport.jsx:80–210`, `src/components/modals/ManualEditorModal.jsx`, `src/services/navigation/scrollViewportService.js:85–160`, `src/services/persistence/deckCacheLifecycleService.js:8–243`, `src/components/modals/BatchPopup.jsx`, `src/components/audio/AudioDownloadPanel.jsx`, `src/services/audio/audioBatchTelemetryService.js`.
- **Book Reader (M07):** `src/components/text/presentation/SharedParagraphCardReader.jsx:220–1200`, `src/components/text/presentation/SharedBilingualLayoutToolbar.jsx:1–250`, commits `0cb5a28`, `27be592`.
- **Audio Switching, Readiness & Storage Inspection (M08):** `src/services/persistence/storageInspection.js:1–73`, `src/services/persistence/bookDatabaseManagement.js:35–41`, `src/services/persistence/storageMonitor.js:78–147`, `src/components/text/management/BookDataInformation.jsx:37–104`, `src/components/common/StorageMonitorSection.jsx:160–258`, `src/hooks/useBookQaPlaybackReadiness.js:36–201`, `src/services/bookQaPresetPlaybackService.js:50–250`, `src/services/persistence/bookQaPackagePlaybackPreferences.js:288–316`, `src/services/bookQaSessionService.js:138–155`, `src/components/text/book/BookQaQuickAudio.jsx:76–294`, `src/components/text/book/audioControlCenter/BookPlaybackSystemControls.jsx:12–350`.
- **Global Player (M09):** Commit `a2b2de5`, `src/components/layout/BottomPlayerBar.jsx:40–340, 450–967`, `src/domain/playback/globalPlayerPresentationDomain.js:118–260`, `src/App.jsx:2228–2292, 7294`.
