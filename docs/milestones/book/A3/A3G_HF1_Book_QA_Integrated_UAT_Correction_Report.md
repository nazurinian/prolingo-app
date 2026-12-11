# A3G-HF1 integrated UAT correction

Baseline `7fc1bb42ae8c558ef8b9b2657d4b94d6e30d8471` was clean on `test/text-v2-uat`. All changes are in `prolingo-p12-integration-qa` for independent review. The owner’s earlier guided UAT was 10/10 PASS for Data Management and 8 PASS, 2 PARTIAL for integrated playback and recovery. Owner-confirmed JSON and Portable recovery, duplicate ZIP prevention, selective compatibility, Sonia/Ana recordings and tab isolation apply to that guided scope.

## Findings and correction

| Item | Engineering | Owner retest | Root cause and result |
|---|---|---|---|
| RF01 | PASS | NOT CONFIRMED | The shared create/edit selects exposed `paragraph`. Native normalization, sentence mutation, Reader rendering and Full text use `space`, `line`, `none`. The Book forms now expose those three values and keep persistent Sections as the paragraph boundary. [Create form](src/components/text/management/DataManagementStructuredEditor.jsx#L974) · [Edit form](src/components/text/management/DataManagementSegmentRow.jsx#L215) · [Native normalization](src/domain/text/textLibraryDomain.js#L195) · [Full text](src/domain/text/textStructuredSplitFullDomain.js#L55) |
| RF02 | PASS | NOT CONFIRMED | The measured Notebook projection dispatched its fragments and accessible buttons through the presentation callback. Its interlinear fallback already used the Book context. Both measured targets now share the inline activation hook with the other styles. Read order, selected channel, measured alignment and paired indicators retain their existing owners. [Measured layout](src/components/text/presentation/SharedNotebookUnitsBody.jsx#L94) · [Shared activation](src/components/text/presentation/BookReaderInteractionContext.js#L5) |
| RF03 | PASS | NOT CONFIRMED | `tapFrom` injected Manual Segment sequence into the starting Sentence and blocked Full for the initial Card. Tap, pending transport and explicit From Here use the common command. One policy controls sequence, repeat and bounds. Scope completeness determines Full eligibility. The runtime still verifies recorded Full trust and reports actual precision on fallback. [App command](src/App.jsx#L4728) · [Queue policy and representation](src/domain/text/bookPlaybackDomain.js#L38) |
| RF04 | PASS | NOT CONFIRMED | Card Split coverage received its audio authority only when Body audio opened. The bound Reader now verifies the selected Workspace automatically. Only exact committed Split bindings with readable digest-matching bytes become Ready. JSON-only references, Missing, Verifying, Stale, Other Profile, Metadata Only and Corrupt have distinct states. [Reader binding](src/App.jsx#L1232) · [Coverage lifecycle](src/hooks/useBookQaBodyCoverage.js#L11) · [Scoped byte authority](src/services/bookQaAudioSessionService.js#L366) |

The coverage check shares validated owner and byte resolution with playback. It indexes one Workspace per immutable snapshot, verifies at most one copy of each exact proof in a pass and reuses settled proofs across compatible edits. Generation and new import bindings arrive in the authoritative snapshot. Refresh and exact-byte repair invalidate the cached reads even when the metadata is identical. Cancelled observations are discarded, and each staged-byte read rechecks its captured snapshot before the result can be used. Ordinary coverage reads neither reserve the write lock nor replace the snapshot. The existing playback recovery path remains responsible for journal reconciliation.

No accepted architecture contract required a persisted `paragraph` separator. The correction is Book-scoped. Canonical Text remains schema v1, Book QA remains isolated v2, and the schema, IDs/UIDs, RF/FULL, exact byte, ZIP v3, source lineage, journals and composition trust contracts are unchanged. The owner’s manual library was outside the test scope.

## Runtime evidence

- **Authoring.** Book create/edit persisted and reloaded all three separators. Native split and merge retained the first Sentence UID. Bilingual Reader and Full render text matched before split, after split and after merge.
- **Notebook and From Here.** The actual Reader executed 24 measured Notebook cases covering three views, both display orders and four interaction combinations. The test exercised visual fragments and accessible action buttons. Browser playback recorded both passes of an ID→EN Unit suffix under conflicting EN-only Manual Segment ×3. Node ran both channel orders with a blank translation, point-of-stop continuation, restart and bounded navigation. The London Focus browser tests exercised passive scroll and the explicit Return action.
- **Full precision.** Direct selection of ID at a complete Paragraph start played the verified EN Full artifact under From Here’s EN policy and reported Card precision. The planner exercised partial starting Cards, Unit bounds and later complete Cards. Imported untrusted Conversation Full retained its WAV digest and played verified Split with Sentence precision. The HF2 Details-open suite rechecked recorded, fallback, and Browser-only transitions.
- **Coverage and transfer.** Actual Workspace JSON and Portable v3 transfer used isolated databases. The JSON-only fixture showed `Unverified 2`, then `2/2 Ready` after ZIP import and again after reload and reconnect. Nine transferred references retained exact digests, including current Sonia, alternate Sonia rate/pitch, alternate Ana and the Conversation Full WAV. Duplicate ZIP import committed zero new references. Initial automatic coverage verified three unique proofs for the selected Workspace. Duplicate import and the single ID text edit added zero automatic reads. The gated switch tests saw `Verifying`, then verified Ana or `Other profile` for Libby, and rejected a superseded read as `STALE_RESULT`. A simulated missing blob became Metadata Only on Refresh, then returned to Ready after exact-byte Portable repair. Body audio remained closed. [Machine evidence](artifacts/a3g-hf1-book-qa-evidence.json)
- **Isolation and native speech.** Browser sentinels confirmed isolated Book writes, no unauthorized deletion, Table playback, gated Legacy and the normal app’s canonical v1 and production Table/Legacy smoke. The separate native Edge run observed installed David EN and Andika ID speech startup and recorded-to-ID fallback. The deterministic interaction suite used local audio fixtures and controlled speech events.

## Commands and results

| Command | Result | Exit |
|---|---|---:|
| `node scripts/audit-book-qa-a3.mjs` | A3 catalog, native editing, JSON and separator reconstruction | 0 |
| `node scripts/audit-book-qa-a3g.mjs` | Playback intent, representation, both From Here sequences, repeat, transport and timing | 0 |
| `node scripts/audit-book-qa-hf1-session.mjs` | Book boundary and refresh fencing | 0 |
| `node scripts/audit-book-qa-portable-audio.mjs` | 18 ZIP, coverage, digest and composition cases | 0 |
| `node scripts/audit-book-qa-body-audio.mjs` / `node scripts/audit-book-qa-heading-audio.mjs` | 6 Body and 7 Heading cases | 0 / 0 |
| `node scripts/audit-text-uat4-4d-now-playing.mjs` / `node scripts/audit-text-uat4-4e2.mjs` / `node scripts/audit-text-uat4-4f2.mjs` | Now Playing, lifecycle, transport, Media Session | 0 / 0 / 0 |
| `node scripts/audit-v603-p15-a2-persistence.mjs` / `node scripts/audit-v603-p15-data-management.mjs` | Native transaction authority and canonical isolation | 0 / 0 |
| `node scripts/audit-v603-p12-shared-card-a2.mjs` / `node scripts/audit-v603-p12d-d4a-conversation-editor.mjs` | Shared presentation and native Conversation mutation regressions | 0 / 0 |
| `node scripts/audit-book-qa-a1a-browser.mjs` with `BOOK_QA_A3_AUDIT=1`, `BOOK_QA_A3G_AUDIT=1`, `BOOK_QA_AUDIT_PORT=5173` | Integrated actual shell, HF1 fixes, JSON+ZIP, three-tab boundaries and production smoke | 0 |
| Same browser entry point with `BOOK_QA_BODY_AUDIO_AUDIT=1` | Body UI generation, scoped recorded playback, repair, cancellation and reconnect | 0 |
| Same browser entry point with `BOOK_QA_HF1_READER_AUDIT=hf2-final`, then `hf2-native` | HF2 playback, Focus, exact archive/coverage and native fallback | 0 / 0 |
| `npm.cmd run build`, then `VITE_ENABLE_TEXT_UAT=true` with `npm.cmd run build:uat` | Sequential production and isolated UAT builds | 0 / 0 |
| ESLint API on changed source files vs `git show HEAD:<path>` / `git diff --check` | 189 baseline and 189 current diagnostics on 16 files, zero new diagnostics. No whitespace errors. | 0 / 0 |

Both builds emitted existing Browserslist data, Swiper CSS nesting and bundle-size warnings.

## Changed-file inventory

- **Shell and authoring** — `src/App.jsx`, `src/components/text/management/DataManagementSegmentRow.jsx`, `src/components/text/management/DataManagementStructuredEditor.jsx`.
- **Reader and transport** — `src/components/text/TextStructuredPlayer.jsx`, `src/components/text/presentation/BookReaderInteractionContext.js`, `src/components/text/presentation/SharedNotebookUnitsBody.jsx`, `src/components/text/presentation/SharedParagraphCardReader.jsx`, `src/components/text/presentation/TextSegmentInteraction.jsx`, `src/components/text/presentation/sharedCardPresentationUtils.js`, `src/domain/text/bookPlaybackDomain.js`.
- **Coverage and read authority** — `src/components/text/BookQaBodyAudioPanel.jsx`, `src/domain/text/bookQaAudioDomain.js`, `src/domain/text/textStructuredAudioCoverageDomain.js`, `src/hooks/useBookQaBodyCoverage.js`, `src/services/bookQaAudioSessionService.js`, `src/services/bookQaSessionService.js`.
- **Regression and evidence** — `scripts/audit-book-qa-a3.mjs`, `scripts/audit-book-qa-a3g.mjs`, `scripts/fixtures/book-qa/a3-browser-probe.js`, `scripts/fixtures/book-qa/check-a3-browser.mjs`, `scripts/fixtures/book-qa/check-a3g-browser.mjs`, `artifacts/a3g-hf1-book-qa-evidence.json`.
- **Checkpoints** — `A1a_Book_QA_Persistence_Capability_Ledger.md`, `A3_A3G_Book_QA_Integrated_Manual_UAT_ID.md`, `ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md`, `A3G_HF1_Book_QA_Integrated_UAT_Correction_Report.md`, `A3G_HF1_Book_QA_Manual_Retest_ID.md`.

## Gate

**GO for independent review and the targeted owner retest.** HF1 owner acceptance remains **NOT CONFIRMED**. Physical devices, live Edge provider, mobile background and live Legacy were outside this gate. Exact profile management and Full Unit remain **DEFERRED** to A4. Player information and Reader refinements remain **DEFERRED** to A5. A4 awaits separate authorization after independent review and owner acceptance. Canonical v2 and production release remain **NO-GO**. [Indonesian retest](A3G_HF1_Book_QA_Manual_Retest_ID.md) · [Living roadmap](ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md)
