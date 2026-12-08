# ProLingo V6 — A4-UI Package B Integration Handoff (for Package C / UI5)

- **From:** Gemini Neon High (A4-UI Package B Executor)
- **To:** Package C (`UI5`) Executor & Zurey (Reviewer)
- **Base Checkpoint:** `93cd15ed3175728f45ca6cf379346a74f0812aae` (Package B changes currently uncommitted for review)
- **Scope Completed:** Mandatory Preflight `PA-RF01`–`PA-RF03`, **UI3 Central Card Audio Manager**, and **UI4 Audio Library & Transfer**.

---

## 1. Current Audio Control Center Architecture (`BookQaAudioStudio.jsx`)

All four approved Studio sections are now real, native API-backed components—zero temporary bridge panels remain inside `BookQaAudioStudio.jsx`:

| Tab (`section`) | Component | Native Authority |
| --- | --- | --- |
| `workspace` | `BookQaWorkspaceAudioSection.jsx` | Session-only Global Defaults (`onApplyGlobalAudio` → `applyBookGlobalAudioChange`), `document.update` (`bodyAudioProfile`, `speakerSync`), `connection.audio.verifyProfileCatalog` |
| `cards` | `BookQaCardsAudioSection.jsx` | Atomic `block.update` (`cardAudioProfile`) with local dirty draft & navigation guards, independent `segment.update` (`segmentAudioProfile`), `connection.audio.verifyProfileCatalog` |
| `library` | `BookQaAudioLibrarySection.jsx` | Active-Workspace `bookBodyCoverage` (`useBookQaBodyCoverage`), `connection.audio.verifyProfileCatalog`, `connection.audio.verifyFullUnitEligibility` (read-only), `connection.audio.previewGenerateMissing` + `executeGenerateMissing`, contextual `connection.audio.repair` |
| `transfer` | `BookQaTransferSection.jsx` | `connection.audio.verifyCoverage` (`BookQaCoverageTable`), `connection.audio.exportPortable`, `connection.audio.importPortable`, `connection.audio.exportNormal` |

---

## 2. Shared Contracts & Safeguards for Package C (`UI5`)

### Dirty-Draft Navigation Guard Contract
- `BookQaCardsAudioSection` uses `React.forwardRef` and exposes:
  - `isDirty(): boolean`
  - `requestTransition(label: string, proceed: () => void): boolean`
- `BookQaAudioStudio` wires `cardsSectionRef` into:
  - Studio tab changes (`requestGuardedSectionChange`)
  - Close button, `Escape` (`onCancel`), backdrop pointer-up, and `subscribeOtherPresentationOverlayOpen` (`requestGuardedClose`)
  - Native `<dialog closedby={effectiveCardsDirty ? 'none' : 'any'}>`
- Any Package C shortcut that jumps directly into `Audio Studio` (e.g., from Reader Cards or Heading controls) must preserve `requestGuardedClose` / `requestGuardedSectionChange` and never unmount `BookQaAudioStudio` without respecting dirty state.

### Shared Exact Recorded Profile Picker (`BookQaExactProfilePicker.jsx`)
- Driven strictly by `buildBookCatalogRequestKey` (`PA-RF02`) and `summarizeBookCatalogPolicy` (`PA-RF01`).
- Any caller passing `currentPriority` or modifying priority lists MUST normalize stored items through `readBookExactRecordedProfile` so `normalizeTextStructuredPlaybackProfile`'s extra `id`/`source` keys never fail `validateBookRecordedPriority`.
- Any caller reading Workspace, Card, or Sentence native overrides MUST use the official domain getters in `bookQaAudioUiUtils.js` (`readWorkspaceProfileState`, `readCardProfileState`, `readSentenceProfileState`).

### Core3 Preview Handle & Pane Authority (`BookQaAudioLibrarySection.jsx`)
- `previewHandleRef.current` holds the exact immutable reference returned by `connection.audio.previewGenerateMissing` (never cloned or serialized).
- `isCurrent` uses `generationPaneKeyRef` (stable across accepted audio-only publications during execution; invalidated on scope/settings/connection/unmount changes).
- `verifyProfileCatalog` in Audio Library pauses while `previewBusy || executeBusy || Boolean(repairBusyRowId)` is true and caches `catalogResolvedKeyRef` so post-preview renders never redundantly scan IDB or race with `Transfer`.

---

## 3. Intermediate Compatibility Left Intact for Package C (`UI5`)

The following legacy Reader panels intentionally remain mounted in `src/App.jsx` (outside `BookQaAudioStudio.jsx`) during Package B so existing A1b-G, A3, and A3-G browser audits stay 100% green without premature test rewrites:

1. `[data-book-body-audio]` (`BookQaBodyAudioPanel.jsx`)
2. `[data-book-heading-audio]` (`BookQaHeadingAudioPanel.jsx` — currently still owns Heading **Show / Read** toggles and direct Heading play in the Reader)
3. `[data-book-portable-audio]` (`BookQaPortableAudioPanel.jsx`)
4. `[data-book-playback-settings]` (Reader legacy Playback Settings accordion)

Note that `src/App.jsx` still passes the legacy bridge props (`BookQaBodyAudioControls`, `BookQaHeadingAudioControls`, `BookQaPortableAudioControls`, `bookHeadingVisibility`, `setBookHeadingVisibility`, `playBookHeading`, `setGlobalLegacy`, `setHeadingVoices`) to `BookQaAudioStudioComponent`, which Package B safely ignores in `BookQaAudioStudio.jsx` (keeping `App.jsx` untouched in Package B).

### Exact Package C (`UI5`) Checklist
1. Provide a clean, discoverable **Heading Show / Read** control in the approved Book QA surface (preserving `bookHeadingVisibility` / `setBookHeadingVisibility` and independent `playBookHeading`) before retiring `[data-book-heading-audio]`.
2. Retire the redundant Reader accordions (`[data-book-body-audio]`, `[data-book-heading-audio]`, `[data-book-portable-audio]`, `[data-book-playback-settings]`) from the isolated Book QA Reader while keeping normal/Table/Legacy routes untouched.
3. Clean up the unused bridge props passed to `BookQaAudioStudioComponent` in `src/App.jsx` once Heading Show/Read is migrated.
4. Audit and transparently migrate any historical browser test selectors in A1b-G / A3 / A3-G that clicked `[data-book-body-audio]`, `[data-book-heading-audio]`, or `[data-book-portable-audio]` to target the unified Audio Control Center (`UI1`–`UI4`) surfaces.
5. Do **not** begin A5, A6, or canonical v2 / production activation (`R0`–`R3`) until Package C is reviewed and accepted.
