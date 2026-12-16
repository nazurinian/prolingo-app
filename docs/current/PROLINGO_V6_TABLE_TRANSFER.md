# Table data, shared recordings and recovery

Local Beta on v6-beta, 16 December 2026. Baseline bbce897. The Table Data Manager keeps Library, Import & Export, Audio, Demo and Information. The new Backup & Migration tab groups the portable formats and collection review. CSV remains the simple exchange format for lessons.

[Previous manager](evidence/deck-first/after-manager.png) · [Desktop preview](evidence/table-transfer/desktop.png) · [Mobile, dark](evidence/table-transfer/mobile.png)

## Before and after

| Area | Before | Current behavior |
| --- | --- | --- |
| Deck Data | CSV carries saved lesson data. Reimport can create a new identity. | Deck Data preserves UUID, name, saved baseline, draft, source layers and allocation counters. Replacing a CSV warns about reused IDs with changed words. Word-only MEANING maps to the word translation. |
| Audio Data | Folder and ZIP connections are session sources. Generated recordings use immutable staging addresses. | Those paths still work. An optional IndexedDB library keeps the original filename, relative path and bytes. Each SHA-256 has one library payload. Audio Data also carries Table staging, batches and delivery history. |
| Study Data | Progress V2 is already per deck. | The same UUID owns mastery, activity and queue after transfer. A duplicate gets a new UUID and fresh progress. Rename preserves it. Unassigned legacy progress and orphaned deck records remain recoverable. |
| Data Registry | Approval of an attachment belongs to the session. | Each approved library recording maps to a speech content key, with original vocabulary, part and matching method. Another card can use it despite different source, deck, vocabulary ID, NO or EXP position. |
| Recovery | Separate CSV, study and audio paths require manual reconnection. | A single Complete Backup or four independent packages support preview, checksum verification and additive recovery. |

## Working with the collection

1. Import the desired lesson CSV into a deck. Open Table Data Manager → Backup & Migration. Select Analyze files for one or more ZIPs or recordings, or Analyze folder. Keep the original collection. Only selected files are read.
2. Review proposed, adjusted, known, unmatched and skipped counts. Search by filename or vocabulary ID. Compare spoken samples with the displayed text, especially after editing sentences. Mark questionable clips **Leave unlinked**, then approve the others. **Store without linking** also works before loading any deck. Skipped files remain at the source.
3. Use **Match with deck** to review unmatched library audio later. To correct a mistake use **Review links** with a matching deck open. Confirm **Unlink selected** to withdraw the selected approvals across all decks. The bytes stay available. Explicit Folder and ZIP connections remain independent.
4. Missing generation skips approved library clips. Generate exact settings requests the selected generation profile where exact evidence is absent. The latter may use a paid provider. Library approval alone never claims an exact generated recording.
5. Export Complete Backup to a trusted location outside browser storage. Run Preview backup on the downloaded file. For a device transfer, use a fresh profile and check the active deck, drafts, queue and representative audio after Restore and reload. Undo is session-only. Backups are unencrypted and checksums detect damage, not who created the package. Use trusted files.

## Identity and compatibility

- Existing deck storage, the V2 study schema, Book stores, staging keys and CSV identity columns stay in place. Study identity uses deck UUID plus normalized VOCAB_ID. Only an unambiguous old owner receives automatic V1 progress. An ordinary CSV import into a new deck cannot inherit the original deck's progress. A new per-card UUID is unnecessary for this version.
- V1 generation receipts continue to resolve at the original address. A second SHA-256 covers exact spoken text, English or Indonesian, and word or sentence role. An edit invalidates that part's match. New Edge receipts additionally fingerprint the voice, rate, pitch, format and generation profile. Previous receipts can be projected when a saved or draft row reproduces both original speech and render keys. Unknown Gemini model identity grants no cross-card exact credit. New Table publications carry a binary checksum. Older ones get hashed for backup without rewriting them.
- The legacy resolver accepts vocabulary prefixes, normalized aliases, unique numeric NO, standard bilingual parts and EXP1–5. The Master convention checks the authored word. Volume 2 can use +533 for local numbers. Printed numbering can test +37 from 890. Ambiguity stays unresolved. A filename cannot establish the exact sentence, provider settings or spoken quality. For unrelated IDs, first approve with the source deck, then reuse by compatible content.
- The shared library uses prolingo_table_library v1 with binary and state stores. Path plus payload digest identifies a recording. Two paths can share bytes. Changing bytes creates a distinct identity. Registry links can wait for audio and vice versa. Reimporting the same approved collection skips new proposals. A deck deletion leaves shared audio intact. Per-card and batch releases guard shared staged content. Explicit retained-recording removal still requires global review. Unlinking keeps library bytes. No automatic purge of user recordings is performed.

## Recovery and migration boundary

The .pltable format has a PLTABLE1 header, length and SHA-256 for a UTF-8 manifest, followed by unique binary payloads in first-reference order. The package schema is independent of the IndexedDB version. Complete captures all four systems, Table playback preferences, active deck and CSV metadata. It also re-reads currently connected approved Table sources and includes their audio for offline use. Finish any pending source review first. Detached external files, browser permissions, API keys, Book data, runtime caches and Undo are outside the package.

Preview checks type, version, structure, lengths, hashes and available references. Confirmation repeats file verification and compares the reviewed snapshot and library revision. Restore preserves UUIDs, disambiguates duplicate names, merges progress and queues by UUID, and refuses divergent versions of the same deck, publication or approved link. A clean profile receives the backed-up preferences. An existing collection keeps its preferences. Restore Study before Deck to retain progress until that UUID returns. Restore Registry before Audio to keep links pending. For raw files without a registry use Match with deck.

Web Locks serialize Table changes. The library publishes its revision after binary verification. An IndexedDB journal protects previous localStorage values until catalog publication. Startup recovers an interrupted write before enabling the deck writer. This is compensating recovery across separate stores. A late failure can leave insert-only staging entries that a retry recognizes, or unreferenced temporary bytes reclaimed on the next ingest. No live source database is replaced. Future format adapters should copy inputs, identify the version, produce a preview, validate the converted copy, and publish through this same boundary. Unknown versions are rejected.

Collection analysis and projection run in workers. Acceptance re-reads sources and checks identities. ZIP uses stored or deflate entries, bounded reads and CRC checks. Audio checks include MP3 framing, WAV chunks and Ogg/WebM signatures. An MP3 named WAV keeps its filename and bytes with corrected playback MIME. Pause and resume operate in the current scan session. After a reload, analyze again. Limits include 150,000 clips per scan, 64 MiB per clip, a 96 MiB package manifest and browser storage, memory and download limits. Large backups require free space for the package and temporary copies. CSV/deck and study storage remain subject to localStorage quota. RAR, encrypted ZIP, ZIP64 and split backup volumes are outside this version.

## Local verification

The original v5.13 CSV and archives were read only. Disposable Edge contexts on localhost held all test writes. No real recordings, downloads, user backups or private source files are committed. The screenshots use synthetic data.

| Check | Observed result |
| --- | --- |
| Master 1–1070 APP_READY and 28 ZIPs | Legacy ZIP index and library preview each matched 29,960 recordings. The projected deck covered 14,980 parts. Word Only covered 2,140. |
| Full collection restore | A 710,163,869-byte in-memory Complete package included synthetic study, staging and batch fixtures. After clearing only the disposable stores, every recording and relationship matched the original catalog. Package verification hashed all payloads. Edge decoded one restored sample for each of 14 part types. |
| Separate Master 1–5 demo ZIP, local Beta build | 70 proposals, 70 linked, zero skipped. Filename search loaded an EXP4 English sample with duration 3.888 seconds. |
| Synthetic browser regression | All 24 package orders, each replayed twice, preserved drafts, source metadata, queue, activity, mastery and staging. Corrupt bytes, stale preview and divergent decks were refused. Simulated quota failure and startup journal recovery restored previous state. The test also covers connected files, aliases, changed text, rate mismatch, old receipts, deduplication and shared ownership. |
| Local build UI | Edge 1440 × 900 light and 360 × 800 dark. Analyze, preview, approve, unlink, rematch, download, preview package, restore and reload succeeded. Mobile panel width and scroll width both measured 326 px. |
| Existing checks | check-deck-first, check-engineering-closure, check-f06 and all seven check-book-adaptive-reading tests passed. npm run build passed with the existing chunk size and browser-data warnings. |

Run **node scripts/check-table-transfer.mjs** with playwright-core installed or PLAYWRIGHT_CORE pointing to its index.mjs. Optional positional arguments are the APP_READY CSV, the directory containing the 28 ZIPs, and the WORD_ONLY CSV. The script creates its own browser context and blocks provider requests. The real-data test checks integrity and representative decoding. It does not certify the speech in every file, real provider generation, physical mobile behavior or Owner acceptance.
