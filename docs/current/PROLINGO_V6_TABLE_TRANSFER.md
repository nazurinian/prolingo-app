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
4. Generate Missing uses the selected generator voices for English and Indonesian independently. It skips exact output and approved library clips for the requested Edge voice. Other voices and unknown labels remain playable. Generate exact settings also requires matching rate and pitch. Selecting an individual missing cell explicitly requests its exact settings. New generation may use a paid provider.
5. Export Complete Backup to a trusted location outside browser storage. Run Preview backup on the downloaded file. For a device transfer, use a fresh profile and check the active deck, drafts, queue and representative audio after Restore and reload. Undo is session-only. Backups are unencrypted and checksums detect damage, not who created the package. Use trusted files.

## Direct conversion of a legacy collection

Use **Backup & Migration → Convert legacy CSV** for a portable copy of one lesson CSV. Choose the UTF-8 vocabulary CSV first. Select all of its recordings or ZIPs together, or choose their folder. The next selection replaces the previous one. Use the numbering selector, search and listen to samples before approving links. **Package without links** preserves audio for later review. With only a CSV, the package contains a fresh deck and no audio.

The worker builds a new Complete .pltable package from these sources in isolation. It normalizes the CSV into a deck, checks the CSV digest again, rereads audio in preview order and verifies the resulting package before offering **Download Complete Backup**. Each distinct audio binary appears once. A rejected recording blocks conversion. The source files, installed decks, staging, progress and registry remain untouched. This path neither reads the current deck as a matching source nor publishes the new deck. Use **Preview backup** and **Restore and reload** to install it. Reusing the same file preserves its UUID. Starting another conversion creates a new UUID and empty study state.

Use the ordinary **Export backup** for existing decks, saved study history and multi-source data. Direct conversion accepts one lesson CSV up to 48 MiB. Separate source layers still use Import & Export. A large CSV can exceed the destination browser's smaller localStorage quota even when package verification succeeds. Keep the originals until restoration has been checked.

## Generation and migration follow-up

Baseline 003ea50. [Card Audio](evidence/table-transfer/card-voice.png) · [Batch](evidence/table-transfer/batch-voice.png) · [Desktop conversion](evidence/table-transfer/convert.png) · [Mobile conversion](evidence/table-transfer/convert-mobile.png)

| Earlier behavior | Correction and evidence |
| --- | --- |
| Any approved clip suppressed Missing. Ryan hid a missing Sonia word. | The card and batch now use the same voice, speech and scope check. With Sonia and Gadis selected and only a Ryan clip, the card requests both word channels. The batch restricted to English requests one. Selecting a matching voice skips that target without awarding exact coverage. |
| Different card addresses generated repeated provider calls. | Per-job request grouping keeps an outcome for each target. Eight test targets required three calls across word, sentence/EXP and Indonesian. Two equivalent targets shared one publication and produced two correctly addressed ZIP entries. A failed group waits for retry. |
| Packaging a collection required installing it first. | Conversion from the original 1,070-card CSV and 28 ZIPs yielded a 710,303,464-byte package. Restoring into disposable empty storage reproduced all 29,960 recording identities and links and projected 14,980 parts. No current progress or unrelated decks entered the package. Coverage with Ryan and Tuti reused all 14,980 parts with zero generation requests. Aria and Gadis left all 14,980 targets eligible for generation. Neither calculation contacted a provider. |
| Some CSV layouts could silently drop translations or EXP fields. | Separate MEANING and TRANSLATION, compact headerless vocabulary rows and full headerless EXP columns retain their roles. The converter rejects ambiguous layouts, malformed quotes, empty words and duplicate slots. |

The generator count describes distinct calls. The button count describes target parts. New Edge publications can satisfy matching targets across decks. For Gemini, only identical requests in a single job are grouped. The publication records the requested speech hashes so unrelated cards cannot gain exact credit from an unknown model. ZIP copies for shared generated content use target names. Original library files retain their own names.

Focused checks use scripts/check-table-transfer.mjs and the two fixtures under scripts/fixtures/table-transfer. Mock provider responses exercise execution, retry, availability, auto ZIP and deduplication. The production build ran on localhost in disposable Edge contexts at 1440 × 900, 1100 × 900 and 360 × 800. The mobile conversion panel measured 326 px without horizontal overflow. These are local browser checks. No live provider, physical device, production migration or release was involved.

## Identity and compatibility

- Existing deck storage, the V2 study schema, Book stores, staging keys and CSV identity columns stay in place. Study identity uses deck UUID plus normalized VOCAB_ID. Only an unambiguous old owner receives automatic V1 progress. An ordinary CSV import into a new deck cannot inherit the original deck's progress. A new per-card UUID is unnecessary for this version.
- V1 generation receipts continue to resolve at the original address. A second SHA-256 covers exact spoken text, English or Indonesian, and word or sentence role. An edit invalidates that part's match. New Edge receipts additionally fingerprint the voice, rate, pitch, format and generation profile. Previous receipts can be projected when a saved or draft row reproduces both original speech and render keys. Unknown Gemini model identity grants no exact credit outside the original request targets. New Table publications carry a binary checksum. Older ones get hashed for backup without rewriting them.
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
