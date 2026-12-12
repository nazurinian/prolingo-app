# ProLingo V6 — A4-UI Package A Integration Handoff
## Extension Contract for Package B (UI3 + UI4) and Package C (UI5)

| Field | Value |
|---|---|
| **From** | A4-UI Package A (`UI1` Navigation Shell & Quick Audio + `UI2` Audio Control Center Shell & Workspace Audio) |
| **To** | A4-UI Package B (`UI3` Central Card Audio Settings Manager + `UI4` Audio Library & Transfer) and Package C (`UI5` Legacy Cleanup & Heading Show/Read Bridge) |
| **Baseline Checkpoint** | `c1c314439ae4511f9eeba31b58be70a4fd89d88b` + Package A uncommitted working tree |
| **Core Contracts Preserved** | Core1 (`A4_Core1_Core_API_Handoff.md`), Core2 (`A4_Core2_Runtime_API_Handoff.md`), Core3 (`A4_Core3_Audio_Library_API_Handoff.md`), Core Gate Reconciliation (`A4_Core_Gate_Reconciliation_Report.md`) |

---

## 1. Production Tree-Shaking Boundary (MUST PRESERVE)

All Book QA A4-UI components live under `src/components/text/book/` and are injected as optional component props from `src/components/text/management/BookQaHost.jsx` into `src/App.jsx`:

- `BookQaSidebarComponent={BookQaSidebar}`
- `BookQaMobileDrawerComponent={BookQaMobileDrawer}`
- `BookQaQuickAudioPopoverComponent={BookQaQuickAudioPopover}`
- `BookQaAudioStudioComponent={BookQaAudioStudio}`

Because `BookQaHost.jsx` is lazy-loaded only when `__TEXT_UAT_ENABLED__` is true (`src/main.jsx` → `BookUatTabs.jsx`), **zero bytes** of Package A UI enter the normal production `dist/` bundle (verified by `audit-book-qa-a1a-browser.mjs` asserting `data-book-qa-audio-studio` and `data-book-qa-sidebar` are absent from `dist/assets/*.js`).

**Rule for Package B:** Continue importing new UI3/UI4 components strictly inside `src/components/text/book/` (loaded via `BookQaAudioStudio.jsx` / `BookQaHost.jsx`) rather than statically importing them in `src/App.jsx` or shared layout components.

---

## 2. Single Audio Studio Entry Points & Tab Extension Slots

### Single Entry Authority
`src/App.jsx` owns a single overlay state `bookQaAudioStudioSection` (`null | 'workspace' | 'cards' | 'library' | 'transfer'`) and single opener `handleOpenBookQaAudioStudio(section)`:
- Sidebar `Audio Control Center` → `handleOpenBookQaAudioStudio('workspace')`
- Sidebar `Audio Library` → `handleOpenBookQaAudioStudio('library')`
- Collapsed AppBar `Audio Studio` & Quick Audio Popover shortcuts → `handleOpenBookQaAudioStudio('workspace' | 'library')`
- Mobile Overflow Menu → `handleOpenBookQaAudioStudio('workspace' | 'library')`

**Rule for Package B (UI3):** Card/Focus/Segment/Full Reader shortcuts for Central Card Audio Settings should call `handleOpenBookQaAudioStudio('cards')` (optionally extending `bookQaAudioStudioState` to `{ section, cardId? }` so clicking a specific Card opens the exact same single `BookQaAudioStudio` focused on that Card — zero second modal!).

### Studio Tab Bridges Ready for Replacement in Package B
In `src/components/text/book/BookQaAudioStudio.jsx`:
1. **`activeTab === 'cards'`** (`data-book-qa-studio-bridge="cards"`):
   - Currently renders a read-only overview of authored Cards + `Open Reader Body Audio` shortcut.
   - **Package B (UI3) replaces this block** with the Central Card Audio Settings Manager using Core1's atomic `cardAudioProfile` (`block.update`), independent `segmentAudioProfile` (`segment.update`), `isBookCardOwnAudioDirty`, `isBookSegmentAudioDirty`, dirty-draft navigation guard, and `BookQaExactProfilePicker`.
2. **`activeTab === 'library'`** (`data-book-qa-studio-bridge="library"`):
   - Currently renders the active-Workspace Split readiness pill + temporary mounts of `BookQaBodyAudioControls` and `BookQaHeadingAudioControls` (mounted ONLY while this tab is active).
   - **Package B (UI4) replaces this block** with the dedicated Audio Library view wired to Core3's `connection.audio.previewGenerateMissing` and `connection.audio.executeGenerateMissing`, Core2's `connection.audio.verifyFullUnitEligibility` (separate runtime vs Listening ZIP Full Unit eligibility, labeled **Eligible for composition**), contextual Exact-Byte Repair, and collapsed `Advanced · Technical RF & Byte Proofs`.
3. **`activeTab === 'transfer'`** (`data-book-qa-studio-bridge="transfer"`):
   - Currently mounts `BookQaPortableAudioControls` ONLY while this tab is active.
   - **Package B (UI4) replaces this block** with the dedicated two-card Transfer view (Portable Audio ZIP v3 vs Listening Audio ZIP `1×`) backed by the same `connection.audio.exportPortable`, `importPortable`, `exportNormal`, and `verifyCoverage` APIs.

---

## 3. Shared UI1/UI2 Building Blocks Reusable in Package B

| Module | Reusable Exports / Behavior |
|---|---|
| `src/components/text/book/BookQaExactProfilePicker.jsx` | Drop-in verified recorded profile picker supporting `mode="pin" \| "priority"` and arbitrary `catalogScope` (`{ workspaceId, workspaceUid, cardId?, cardUid?, segmentId?, segmentUid?, kind?, speakerId?, channels }`). Already handles `AbortController` cancellation, `revision` + `coverageRevision` fencing, Split vs Full slot counts, collapsed technical tuple, and error/`REFRESH_REQUIRED` recovery. |
| `src/components/text/book/bookQaAudioUiUtils.js` | Shared `formatEdgeVoiceFriendlyName`, `formatRecordedProfileSummary`, `formatRecordedProfileTechnicalTuple`, `formatOriginLabel`, `formatBookQaError`, `summarizeActiveWorkspaceSplitCoverage`, `collectActiveWorkspaceAudioOverrides`, `readWorkspaceProfileState`, `profileKeysMatch`. |
| `src/components/text/presentation/sharedOverlayCoordinator.js` | Already defines `OVERLAY_SOURCES.QUICK_AUDIO` and `OVERLAY_SOURCES.AUDIO_STUDIO` so floating popovers/drawers/modals stay mutually exclusive across desktop and mobile without disturbing active playback. |
| `src/App.jsx` (`handleApplyBookGlobalAudio`) | Ref-serialized wrapper around `applyBookGlobalAudioChange` preventing stale-closure clobbering across sequential multi-field resets while keeping Book QA Global preferences strictly session-only. |

---

## 4. Legacy Reader Panels Deliberately Retained Until Package C (UI5)

The following existing Book QA Reader panels were **intentionally kept mounted and untouched** in `src/App.jsx` / `TextStructuredPlayer.jsx` for Package A compatibility and regression continuity:
- `[data-book-body-audio]` (`BookQaBodyAudioPanel`)
- `[data-book-heading-audio]` (`BookQaHeadingAudioPanel`)
- `[data-book-portable-audio]` (`BookQaPortableAudioPanel`)
- `[data-book-playback-settings]` (`BookPlaybackSettings`)

**Important for UI5:** Before removing `[data-book-body-audio]`, `[data-book-heading-audio]`, and `[data-book-portable-audio]` from the Reader:
1. Package B (`UI3` + `UI4`) must fully replace their capabilities inside `BookQaAudioStudio`.
2. Package C (`UI5`) must wire the minimal `D04` Heading `Show` (→ Reading Settings) and `Read` (→ Global Player / `BookPlaybackSettings`) bridges.
3. Existing browser audits (`check-a3-browser.mjs`, `check-a4-core1-browser.mjs`, `check-hardening.mjs`, `check-portable-audio.mjs`, `check-reader-refinement.mjs`) that click `[data-book-body-audio]`, `[data-book-heading-audio]`, or `[data-book-portable-audio]` must have their locators cleanly migrated to the UI3/UI4 Studio controls without weakening any behavioral assertions.

---

## 5. Transparent Record of Package A Test Locator Adaptations

No behavioral assertions were weakened or removed. Three Book QA browser scripts received narrow locator updates where UI1 intentionally replaced dead-end A1a UI surfaces:
1. `scripts/audit-book-qa-a1a-browser.mjs`:
   - Sidebar presence check accepts `[data-book-qa-sidebar], .w-72` (since Book QA slim sidebar is `264 px`).
   - Transactional v2 sample clicks (`Mixed`, `Paragraph`, `Conversation • 3`) open Sidebar `System` → `QA Sample Workspaces` (`[data-book-qa-sample-actions]`) instead of retired `OPEN DATA WORKSPACE`.
   - Explicit Refresh reconciliation verifies `A1a Stale Receipt Commit` directly in `[data-book-qa-library-tree]`.
2. `scripts/fixtures/p15-integrated/book-qa-hf1-browser.mjs`:
   - Collection/Workspace CRUD and T1 Main Title checks exercise the authoritative A3 **`Book Data`** (`BookQaDataManager`) dialog instead of the retired A1a read-only `DesktopDataWorkspace`.
   - Mobile boundary check verifies Reader-first mobile landing (`[data-book-qa-quick-audio-trigger="mobile"]`), opens `[data-mobile-controls-toggle]` to inspect `[data-book-qa-mobile-drawer]`, retains all isolation and legacy-callback-rejection assertions, and runs the native `Paragraph` v2 sample check from mobile.
3. `scripts/fixtures/a1b-2a/check-portable-audio.mjs`:
   - Mobile ZIP import step (L217–221) closes mobile Controls only if already open, matching UI1's Reader-first mobile default while keeping the exact mobile Portable ZIP import assertion intact.
