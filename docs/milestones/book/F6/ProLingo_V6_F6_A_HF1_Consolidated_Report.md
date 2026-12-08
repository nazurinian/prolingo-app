# ProLingo V6 F6-A-HF1 consolidated report

**2026-12-08 · `test/text-v2-uat` · Ready for owner retest**

The correction starts at `bf1f02e` and uses `63ae6a5` as the visual reference. The resumed work retains the original HF1-A and HF1-B commits.

| Finding | Disposition |
| --- | --- |
| **A1 · Theme** | Reader Interaction keeps all three toggles and their Settings help text. The toolbar’s checked and unchecked borders matched the reference in both themes. Keyboard focus remains visible. |
| **A2 · Appearance** | Restored the original S translation default and retained valid explicit sizes. Fit Container and Comfortable remain separate choices. Mono reading still disables bilingual style choices. |
| **A3 · Playback controls** | Compact, labeled circular Unit, Card, Sentence and From Here actions reuse the existing commands. The mobile test showed a long-press hint, stayed Idle on release, and started a Sentence on a short tap. |
| **B1–B2 · Status placement** | One permanent detail line sits beneath Reader Interaction and one beneath the Global Player layout. The Player’s context sits under the title and status badge. Its existing transport, Details and eligible seek controls remain available. |
| **B3–B5 · Identity and stability** | The verified EN Sonia recording stayed visible on both surfaces through the configured gap and Pause. The identity changed to ID Gadis when Browser TTS started. The 390 px fixture kept both regions at their reserved heights through Ready, start, completion and a typed zero-start warning. The recorded fixture is labeled Generated Audio, reflecting its source metadata. |
| **C1 · Focus** | Tested four settled items in each orientation. The reference retained fractional track offsets and forced 3D styling, with residual rotation on later items. The corrected track offsets were integral at the tested scale, and all eight active items had no transform or forced 3D layer. Neighbors retained depth. |
| **C2 · Sentence List** | At the reference, the Conversation toggle reported open with zero rows. The display condition admitted Paragraph lists only in the shared path. The corrected fixture opened and closed 8 Paragraph and 12 Conversation rows in a Mixed Workspace, and 4 rows in a standalone Conversation. |
| **C3 · Desktop layout** | The main scrollbar belongs to the Workspace-wide Reader viewport. Standard remains the default and measured 896 px of content within a 1166 px viewport. Expanded used all 1166 px, including padding, while retaining the selected Comfortable text measure. This layout choice follows the Book Reader’s session preferences. Mobile keeps its existing Reader layout. |
| **D1–D2 · Library and JSON** | Search uses a horizontal label and input at desktop width. A trusted file-input cancel closed Book Data at the reference and kept the corrected dialog on JSON Transfer. Invalid JSON stayed outside the import preview. Escape on the dialog itself still closed it. |
| **D3–D4 · Editor and order** | Desktop uses Card and Unit lists beside the selected detail. Mobile uses full-width selectors and stacks headings above actions. One Sentence form renders at a time. Selection changes preserve drafts until explicit save or clear. The fixture verified scoped reorders with stable IDs, Card/Unit/Sentence saves and deletes, cancellation, and stale revision rejection. |

## Verification

The focused checks ran in isolated Microsoft Edge profiles at 1440 × 900 and 390 × 844. The HF1 fixture covered Master–Detail, the trusted browser file-picker cancellation path, compact touch actions, Focus geometry and the distinction between Missing and Reconciliation Required. The A5 Player check exercised a real fixture MP3 with simulated Browser speech, including the recorded-to-spoken transition, Pause/Resume, Stop, completion, a typed warning, Full Card and responsive status placement. The A5 Focus check passed scoped keys, wheel, drag and Follow with the shared scroll viewport. Both normal and text-uat builds passed at the final code checkpoint.

```powershell
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --f6-a-hf1
node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --a5-a
node scripts/fixtures/book-qa/check-a5-b-browser.mjs --hf1
```

## Screenshots

| View | Reference `63ae6a5` | HF1 |
| --- | --- | --- |
| Reader controls in light theme | [Reference](visuals/hf1/reference-reader-light.png) | [Corrected](visuals/hf1/corrected-reader-light.png) |
| Reader controls in dark theme | [Reference](visuals/hf1/reference-reader-dark.png) | [Corrected](visuals/hf1/corrected-reader-dark.png) |
| Horizontal Focus, second Turn | [Reference](visuals/hf1/reference-focus-horizontal.png) | [Corrected](visuals/hf1/corrected-focus-horizontal.png) |
| Vertical Focus, second Turn | [Reference](visuals/hf1/reference-focus-vertical.png) | [Corrected](visuals/hf1/corrected-focus-vertical.png) |

[Expanded Desktop Reader](visuals/hf1/corrected-reader-expanded.png) · [Desktop Book Data](visuals/hf1/corrected-book-data-desktop.png) · [Mobile Book Data](visuals/hf1/corrected-book-data-mobile.png)

## Commits and remaining review

| Unit | Local commit |
| --- | --- |
| HF1-A · Theme and compact controls | `fe872d9663b885bb9e17b84184cf0f851d72fea1` |
| HF1-B · Stable playback information | `26abcd1d265942085e66a64a3f2478a6b27ba308` |
| HF1-C · Focus, Sentence List and desktop layout | `20a9148e5aac36055901415a50af998209cbcdc1` |
| HF1-D · Book Data and mobile heading layout | `8cce22724096ff75bc5c8ac1a8776a41f9258c4b`, `9c4f4e2ed225fd290285eb91aeda7533954f11a4` |

Owner retest remains open for perceived Focus sharpness at the owner’s display scaling, physical-device touch behavior, and interaction with the Windows file-picker window. The fixture used Chromium’s cancellation path and observed its trusted input event. F5-B, owner acceptance and UI Freeze remain pending.

The changes are scoped to Reader and Global Player presentation and the Book Data UI. Authoring uses the existing commands, revision checks and confirmation guards. Verification used disposable Libraries. Audio Control Center, download and generation architecture, voice selection policy, Standard/Package authority, profiles, RF identity, storage schema, Table, Legacy and Notebook wrapping are outside this change. Delivery consists of local commits.
