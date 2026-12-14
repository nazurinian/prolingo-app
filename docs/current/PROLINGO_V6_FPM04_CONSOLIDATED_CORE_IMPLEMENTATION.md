# ProLingo V6 · FPM-04 consolidated core implementation

14 December 2026 · v6-beta · local candidate for Neon engineering review and FPM-05 integration

**Recommendation** — Proceed with independent verification and presentation work. Provider behaviour, persistence under interruption and mobile playback still need qualification. No Owner acceptance or release decision is implied.

## Revisions

Runtime baseline `35022e97ae7249009d107fa473a20813d883dce8`. [FPM-01](PROLINGO_V6_FPM01_PRODUCT_DISCOVERY_REPORT.md) `3ed4832839401fdad0ff91e5fe3851adfffa3985` and [FPM-02](PROLINGO_V6_FPM02_CORE_FUNCTIONAL_RESEARCH.md) starting HEAD `daaef5216a45186def52001b88b1531f60259c95` supply product direction and defect evidence. Review the integrated tip. E includes the Batch telemetry JSX correction caught during integration.

| Checkpoint | Local commit |
| --- | --- |
| A · recording and working-copy safety | `0305b95acb2602af20dfa46823f557c65d028cd4` |
| B · Table job lifecycle | `f1e15768bb1baa4af8608e8c4cfe21916ecaa785` |
| C · Book activation and measurement | `fc9f0315aa99775299609bfad3cbbf02547fb045` |
| D · viewport and player | `d9424643a557d6a59db4485d6798eb2ac42734a0` |
| E · shell and Table data | `61069840eab2b467905ebc5b8ec810a8a7aea166` |
| **Final runtime HEAD** · integrated release, retry and export safeguards | `60b65c593dfbb0f4332b6b676aead317842e5e74` |

## Corrections and boundaries

**A · E03/E04.** A slot or filename previously matched different CSV speech, a warm URL could serve the previous binary and an old session could delete a replacement. `domain/audio/tableRecording.js` hashes vocabulary and stable identity, exact spoken part, language and text. A versioned render key adds engine, voice and Edge rate/pitch. Playback still applies the local voice policy. Each new Table write appends a UUID to the existing string key and adds metadata and blob together. New bytes get a distinct cache address. Old URLs age out of the bounded cache. Table playback holds a shared media lock against release. Explicit release checks the publication, originating job and other sessions' references in the storage transaction. Global clear cannot bypass that check. Idle URL cleanup is separate.

- No schema upgrade, bulk rewrite or implicit deletion on import, pressure, export or content removal. V5/V6 decks and old binaries remain. Unverified staging can be exported individually or attached to matching rows after explicit confirmation. Folder/ZIP and legacy attachment grant session playback for matching speech only. They cannot prove paid work can be skipped. Prior export flags stay with their publication. Avoid mixed-version tabs or rollback writes because older code cannot enforce these rules.
- Clear View detaches selection and restoration pointer. Dataset replacement clears Study Queue. Dirty layer replacement is refused, secondary updates preserve allocation high-water marks and fresh MAIN starts a new source pack. Mastery remains separate.
- Book deletion was traced through `textLibraryCommandDomain.deleteDocument` and `bookQaAudioStagingService`. Removing structure and bindings leaves recordings intact. No Book deletion change or destructive rehearsal. Retention alone does not guarantee automatic rebinding.

**B · E04.** Card and Batch now use `audioBatchDownloadService` and `tableOperation`. Inclusive display range over the playlist, nonblank supported parts and exact voice settings drive planning. Missing-only checks metadata then binary key presence. Regeneration creates new publications. Synchronous local ownership and Web Locks exclude competing jobs, export, release and recovery. Without Web Locks these operations fail closed. The Table shell owns status, reopen and Stop independently of panel lifetime. Dataset conflicts and ENV departure are guarded. Book jobs retain their separate owner.

- Sequential generation, local outcome counters, metadata receipts and checkpoints every 50 targets plus phase boundaries avoid per-tick inventories. Processed = generated + skipped ready + failed. Cancelled, in-flight and unstarted remain distinct. Storage pressure pauses work. ZIPs split at the configured 64 MiB target or colliding entry names. A single larger file cannot be subdivided. Browser dispatch is the strongest export evidence.
- Recovery reconciles a job's own committed publications under exclusion. No automated provider restart. Uncheckpointed non-publication outcomes may return as remaining. Retry Failed and Continue Remaining validate current speech and settings and retain the original generation policy. Regeneration prompts again. Library ZIP can repackage compatible available recordings without synthesis. Stop cannot recall dispatched files or reverse provider charges. Foreground refresh is not continuous cross-tab mirroring.

**C · E01/E02.** Local activation searches for a playable witness before the preference writer and checks its authority and bytes again inside. Invalidated evidence falls back to verification. Negative paths retain diagnostics. Preset review deduplicates equivalent reads within each assessment, keeps separate review rows and the second authoritative pass, and verifies freshness before protected publication. Per-workspace selection supersession and narrower readiness dependencies reduce obsolete work. Prior readiness remains distinguishable while refreshing. Book Information shares concurrent route reads. `storageInspection` serializes this tab's inspections while external writer contention can still report blocked.

**D · E05.** The Global Player reserves track and Details geometry across source and waiting changes. Browser TTS activity is steady and untimed. Recording seek delegates to the current owner. Table exposes speaking part and language separately from row activity. Desktop Repeat uses all five existing modes. `useTableViewport` observes content width, player and viewport, maintains the fixed-stride virtual list and adjusts its anchor across bands. Filtered return uses visible order. Toolbar movement preserves flow and keyboard focus reveals it. Mobile uses window scrolling and player clearance. Desktop Table width persists independently under `prolingo_table_desktop_layout`.

**E · E06 and Table startup.** [Navigation V2 amendment](engineering-closure/navigation-v2.md) carries current desktop Sidebar and Details visibility on direct Table ↔ Book visits only. Reconnect combines related departure questions while retaining scope checks and independent destructive consent. Fresh Table no longer injects a demo. Existing valid named decks still restore. Standard and Full + EXP templates create editable copies under the existing writer with collision-safe suffixes. Rename refuses replacement. `App.tableData` and `TableDataCommands` share the existing commands and expose fresh, inactive, selected-empty, filtered-empty, queue-empty, unavailable, retained and populated states.

## Focused evidence

| Executed | Result and limit |
| --- | --- |
| Disposable Edge IndexedDB, same slot and two sentinel binaries | Distinct IDs. Warm old and new URLs returned their own bytes. Exact match accepted, changed text and Edge rate excluded. Old owner released zero newer binaries. |
| Real staging service with stub generation | Running job stayed running during competing recovery. One valid target, blank sentence omitted, second job skipped one. Cancellation recorded separately. One failure produced one retry target. No paid requests. |
| Preset service fixture and empty Book inspection | 132/132 fallback reads with stale activation rejected. Fixture lacks the optimized review API, so no speed claim. Two concurrent Information calls plus retained inspection used two lock requests with unavailable Information and fulfilled retained inspection. |
| Integrated A–E tree through `6106984` | One successful production build, 2,144 modules, browser-data and chunk-size warnings. Disposable desktop Edge showed zero fresh rows, no active pointer, five Standard rows, cold Book round trip with both surfaces open, Back from depth two to one and Forward to two. Inspected fresh and demo captures. |
| Final integration delta | Parsed changed modules with esbuild. Node assertions passed for ZIP collision and byte splits, unsplit naming, protected mode clear, stop before browser dispatch and distinct old-history, current-export and ready states. No repeat production build or browser pass after this delta. |

## Neon handoff

1. Prioritize two-tab generation/release versus active media, legacy attachments, cross-CSV collisions, interrupted receipts, regeneration cost consent, pressure, refused ZIP downloads and re-export. Verify actual providers and recovery separately. No suspension or process-kill guarantee.
2. Exercise real Local and remembered Preset success, supersession, override changes and Information contention. Check recorded seek, pause, Combination, TTS waiting and independent EN/ID in the integrated player. No broad regression or performance comparison was run.
3. Check mobile toolbar and last-row clearance, narrow desktop Sidebar, filtered follow, Back/Forward and explicit closure, unavailable storage, rename, Full + EXP, delete/recreate and dirty imports. Keep the Data Manager on the shared commands. Preserve job access outside panels, EN blue and ID purple cues, keyboard access, untimed TTS and desktop-only width controls.
4. FPM-05 owns final visual composition including static bilingual Landing, Title Bar grouping, circular Quick Audio, compact Full View and Repeat, row framing and Data Manager layout. Physical devices, long sessions, R2 termination and recovery, Owner UAT and Stable remain separate gates.
