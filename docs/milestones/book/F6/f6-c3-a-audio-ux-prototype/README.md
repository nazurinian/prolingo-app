# ProLingo V6 — F6-C3-A Final Interactive Audio UX Prototype

> **Status:** **F6-C3-A Prototype Deliverable Only** — awaiting owner and ChatGPT visual acceptance.  
> **Gate:** **C3-B runtime implementation remains gated.** Zero runtime source files, persistence schemas, dependencies, or production configurations were modified.  
> **Epistemic Boundary:** All prototype states, voice lists, coverage counts, downloads, and C2 trace entries in the HTML prototype are **SIMULATED** for visual and interaction review — not runtime proof.

| Field | Value |
| --- | --- |
| **Authoring Agent** | Antigravity (Gemini 4 Neon) |
| **Date** | 2026-12-09 |
| **Repository / Branch** | `nazurinian/prolingo-app` · `test/text-v2-uat` |
| **Starting HEAD** | `d41fa785679ded67c35d80891705c73c831caadc` |
| **Authoritative Specs** | [F6-B6 Final Contract](../PROLINGO_V6_F6_B6_FINAL_AUDIO_UX_AND_ENGINEERING_CONTRACT.md) · [F6-C1 Handoff](../PROLINGO_V6_F6_C1_FOUNDATION_AND_C2_HANDOFF.md) · [F6-C2 Handoff](../PROLINGO_V6_F6_C2_NEON_HANDOFF.md) |
| **Interactive Prototype** | [`prototype/prolingo-f6-c3-a-audio-ux-prototype.html`](./prototype/prolingo-f6-c3-a-audio-ux-prototype.html) |
| **Alignment & Matrices** | [`F6_C3_A_UX_AND_INTERFACE_ALIGNMENT.md`](./F6_C3_A_UX_AND_INTERFACE_ALIGNMENT.md) |

---

## 1. How to Open & Evaluate Locally

The interactive prototype is **100% self-contained** (single HTML file, zero external CDN dependencies, zero network calls, zero database access).

### Option A — Open directly in your browser (fastest)
1. Open Windows File Explorer to:
   `docs/milestones/book/F6/f6-c3-a-audio-ux-prototype/prototype/prolingo-f6-c3-a-audio-ux-prototype.html`
2. Double-click the file to open it in Edge, Chrome, or Firefox.

### Option B — Open via local static server (optional)
```powershell
npx --yes serve "docs/milestones/book/F6/f6-c3-a-audio-ux-prototype/prototype" -l 4180
```
Then open `http://127.0.0.1:4180/prolingo-f6-c3-a-audio-ux-prototype.html`.

### Using the Built-In Evaluation Controls (Top Simulator Bar)
- **Scenario Switcher:** Instantly test all 5 required product states:
  1. **Populated Mixed Library (Default)** — 4 verified profiles (including 1-clip partial Aria), 3 presets (`Live-only`, `Recorded`, `Mixed`), active playback running in Global Player.
  2. **Empty Recording Library & Empty Presets** — verifies **O26** (*"No local audio available"*, immediately visible `Download Audio` & `Import Audio ↗` actions, and empty Preset list with `+ Create Preset` only).
  3. **Partial 1-Clip + Browser Mismatch** — verifies **O04/O05** (Safari device catalog showing preserved unavailable Chrome voice identities + 1-clip partial Aria profile with exact missing tree and 0 false corrupt counts).
  4. **Checking / Verification & Repair Needed** — verifies distinct checking & repair-needed banners rather than a false empty state.
  5. **Stale Revision Conflict Demo** — click `Edit Config` on `London Commute Mix` → `Update` (or `Confirm & Generate`) to verify fail-closed `STALE_AUDIO_PACKAGE` handling and Refresh & Review recovery.
- **Simulated Device Switcher (`Chrome 131` / `Safari 18` / `Edge 131`):** Switch devices mid-session to confirm saved live voice identities stay preserved with honest `⚠ Unavailable` badges rather than silently mutating.
- **Viewport Switcher (`Desktop` / `Mobile 390px` / `Narrow 360px`):** Test responsive layouts immediately on desktop, or resize your browser window to any narrow width.
- **Theme Toggle (`Dark` / `Light`):** Matches ProLingo V6's accepted F6-A dark and light palettes.
- **C2 Trace Drawer (`C2 Trace (N)`):** Click to inspect every simulated C1/C2 interface call triggered by your clicks, including tagged `[C2 GAP]` notes for Codex.

---

## 2. Owner 5-Minute Walkthrough Checklist (`O32`)

Try these tasks without needing any internal architecture knowledge:

1. **Inspect without switching (`O01`):** In **1. Player Settings**, expand `Browser TTS` and `Local Audio` while `Preset` remains active and Global Player keeps playing `Sonia (UK)`. Verify Global Player stays untouched until you click **`↻ Fresh Play`**.
2. **Jump directly from overview to editor (`O02`, `O03`):** Inside `Browser TTS`, click the row **`3a. Speaker: James`** → confirm you land directly in **2. Audio TTS** with James focused and a **`← Back to Player Settings`** return banner. Switch between `Single Voice` and `Voice Combination` and verify both banks stay independent.
3. **Verify the Audio Download owner correction (`O26`, `O27`):** Switch Scenario to **Empty Recording Library** and open **3. Audio Download**. Confirm:
   - **`Available Local Audio`** is a compact landing overview (NOT a third workflow tab).
   - Empty state clearly says **"No local audio available"** with **`Download Audio`** and **`Import Audio ↗`** visible immediately without scrolling.
   - **`Download Audio`** exposes **only** `Default` and `Preset`.
   - Clicking **`Import Audio ↗`** navigates directly to **4. Audio Import & Export** with contextual arrival banner and **`← Back to Audio Download`** (no files imported automatically).
4. **Role-specific batch, multi-preset dedup & Save Batch as Preset (`O08`, `O16`, `O25`):** Switch back to **Populated Mixed Library** → **3. Audio Download**:
   - In **Default → Voice Combination**, verify `James` has 2 variants (`Ryan` + `Libby`) while `Narrator` stays `1× Sonia`. Click **`Save Batch as Preset…`** to test explicit Primary + Alternative disambiguation.
   - In **Preset**, select both `London Commute Mix` and `British Studio Cast` (note `Chrome Instant Live Study` is informational/disabled), then click **`Review Multi-Preset Preview`** to see deduplicated unique renders, reusable verified bytes, and live omissions.
5. **Single Shared Contextual Preset Editor (`O11`, `O13`, `O14`, `O29`):** Open `Edit Config →` on `London Commute Mix` from Player Settings, edit the name, click **`Keep Draft & Close ✕`**, switch to **Audio Download**, and try opening `British Studio Cast` → confirm the **one-draft-per-Book guard** protects your unsaved draft! Also test switching slots between `🟣 Live`, `🟢 Recorded`, and `None` to watch the inferred preset type update automatically, and compare **`Update`** vs **`Save As New`** vs **`Discard`**, versus **Temporary Playback Override** in Player Settings.

---

## 3. Verified Desktop & Mobile Visual Gallery (Simulated Prototype)

All 16 screenshots below were captured in headless Edge (`1440×920`, `390×844`, and `360×780`) with automated verification confirming **zero console errors**, **zero horizontal overflow** (`scrollWidth <= innerWidth` across all 16 views), and passing interactive assertions.

### Desktop (`1440 × 920`)

| Player Settings Hub (3 Independently Expandable Systems) | Player Settings — Local Audio Partial Coverage & Missing Tree |
| :---: | :---: |
| ![Desktop Player Hub](./screenshots/01-desktop-player-system-hub.png) | ![Desktop Local Coverage](./screenshots/02-desktop-player-local-audio-coverage.png) |

| Player Settings — Presets List, CRUD & Temporary Override | Player Settings — Playback Behaviour Subview |
| :---: | :---: |
| ![Desktop Presets & Override](./screenshots/03-desktop-player-presets-and-override.png) | ![Desktop Playback Behaviour](./screenshots/04-desktop-player-behaviour.png) |

| Audio TTS — Clickable Overview & Unavailable Intent (Safari) | Audio Download — Empty Library Landing (`O26` Owner Correction) |
| :---: | :---: |
| ![Desktop Audio TTS](./screenshots/05-desktop-audio-tts-overview-and-editor.png) | ![Desktop Download Empty](./screenshots/06-desktop-audio-download-empty-state.png) |

| Audio Download — Available Local Audio + Role-Specific Batch | Audio Download — Multi-Preset Cross-Dedup Preview (`O16`) |
| :---: | :---: |
| ![Desktop Download Populated](./screenshots/07-desktop-audio-download-populated-overview.png) | ![Desktop Download Preset Dedup](./screenshots/08-desktop-audio-download-preset-dedup.png) |

| Audio Import & Export — Contextual Arrival from Import Shortcut | Shared Contextual Preset Editor — Mixed Preset & Inferred Type |
| :---: | :---: |
| ![Desktop Import Arrival](./screenshots/09-desktop-audio-import-export-arrival.png) | ![Desktop Shared Preset Editor](./screenshots/10-desktop-shared-preset-editor-mixed.png) |

| Light Theme Parity (Player Settings Hub) |
| :---: |
| ![Desktop Light Theme](./screenshots/11-desktop-light-theme-overview.png) |

### Mobile (`390 × 844`) & Narrow Mobile (`360 × 780`)

| Mobile 390px — Player Settings Hub | Mobile 390px — Audio Download Empty (`O26`) |
| :---: | :---: |
| ![Mobile 390 Player Hub](./screenshots/12-mobile-390-player-hub.png) | ![Mobile 390 Download Empty](./screenshots/13-mobile-390-download-empty.png) |

| Mobile 390px — Audio Download Populated & Dedup | Mobile 390px — Shared Contextual Preset Editor |
| :---: | :---: |
| ![Mobile 390 Download Populated](./screenshots/14-mobile-390-download-populated.png) | ![Mobile 390 Shared Preset Editor](./screenshots/15-mobile-390-shared-preset-editor.png) |

| Narrow Mobile 360px — Audio TTS (Zero Overflow / Zero Clipping) |
| :---: |
| ![Mobile 360 Narrow TTS](./screenshots/16-mobile-360-narrow-tts.png) |

---

## 4. Next Gate

Stop after **F6-C3-A**. Await owner and ChatGPT visual acceptance of this prototype and resolution of the documented C2 alignment items in [`F6_C3_A_UX_AND_INTERFACE_ALIGNMENT.md`](./F6_C3_A_UX_AND_INTERFACE_ALIGNMENT.md) before authorizing **F6-C3-B** runtime UI implementation.
