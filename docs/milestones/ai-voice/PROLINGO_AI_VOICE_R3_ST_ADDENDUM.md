# ProLingo AI Voice — R3-ST Permanent Local Storage

Date: 2026-12-13
Workspace: prolingo-ai
Branch: feature/ai-voice
Baseline: 51b1d9574c4b17e752aeb03f966c17ddf1bf3dcd
Authority: Universal Research Contract v2.1 and R3-UX addendum. Owner has approved a scoped persistent-storage refinement before continuing Owner UAT. R3-UX remains pending Owner acceptance.

## 1. Outcome and scope

Make the standalone Universal Voice Studio a permanent, reusable PC research tool, independent of temporary directories, Codex-owned data locations and browser cache retention. Keep the existing HTML entry, UI hierarchy, research functionality and authoritative ledger. This is a storage migration and persistence task, not a new research campaign or a redesign. Implement directly after focused source and local-state inspection.

## 2. Canonical local workspace data

Default to an absolute path resolved from the actual prolingo-ai repository root, not the current shell directory: `voice-data/`. Use one shared root-resolution contract for the server, installers, launchers, report tooling, browser asset provisioning and migration. Preserve `PROLINGO_VOICE_RESEARCH_DATA` as an explicit absolute-path override for isolated tests or a deliberately chosen external drive. Document precedence and the resolved active root. Keep the existing on-disk database name/layout where feasible to minimise migration changes. Suggested children: models/, runtimes/, exports/, backups/, and clearly disposable cache directories; existing database and evidence files may retain their current relative paths.

Ignore the entire local data directory in Git (including models, runtimes, private audio, SQLite/WAL/SHM, export archives, backups and caches). Verify ignore status before committing; never stage data bytes or private absolute paths. Do not copy model weights into tracked source, production dist or public static assets. Keep the local server loopback-only, and prevent direct static access to the private data directory or arbitrary filesystem paths. Only existing authorised research routes and narrowly scoped allowlisted model-asset delivery may expose required bytes. Preserve existing origin and host checks.

## 3. Migrate real data safely

Inspect the active server's actual data root, environment overrides, disk capacity, current database, saved audio/compositions, installed assets, runtime paths, exports, backups and caches. The old default is %LOCALAPPDATA%/Codex/ProLingo/UniversalVoiceResearch, not necessarily the actual current root. Record a pre-migration inventory and baseline counts/digests from the actual current ledger (historical snapshot: 1,043 playable assets, 1,058 attempts, 62 runs; these are reference counts, not a reason to discard newer Owner data).

Stop active jobs cleanly and close the writer before migration. Use SQLite's safe backup/checkpoint mechanism or a clean shutdown copy that preserves committed data and any required journal state. Run integrity checks. Copy and verify before switching roots; verify asset hashes, exact audio identities, all attempt/installation/judgment/disposition histories, compositions and current rights/availability metadata. Preserve private exports and checkpoints. Never merge two independent nonempty ledgers silently, overwrite a destination, or create an empty database masquerading as migrated data. If a collision, inadequate space or integrity failure occurs, stop the cutover and report the blocker. Keep the original root intact as rollback; no automatic deletion or cleanup of original research data. Provide an idempotent migration/resume procedure and explicit rollback instructions. Do not maintain two writable authoritative databases.

Native model files should be reused by verified copy where compatible. A Windows Python venv or native runtime may embed absolute paths: inspect and rebuild/repair isolated environments at the new location using the existing pinned recipes and reusable package caches where needed. Do not claim a copied venv is usable without a focused real check. Reconcile install status to actual verified availability rather than stale paths. Preserve evidence even when a runtime requires repair. Avoid unnecessary downloads; keep the existing safe free-space reserve (20 GiB in managed acquisition) and check peak migration requirements. Do not change global Python, drivers or system settings.

## 4. Durable model assets, including Kokoro

Native models and runtime prerequisites belong under the persistent root. Explicit Install/Download checks verified local assets first; only acquire missing/corrupt required files from the existing pinned sources using current confirmation, integrity and resource rules. Preserve existing offline/local generation semantics and zero paid inference budget.

For the existing Kokoro browser profiles, make verified model files and required model/voice assets persist on disk under the research root. Browser cache is an optional derived acceleration layer, never the only authoritative model copy. Reuse existing verified browser assets if practical; otherwise acquire missing assets once under existing explicit consent. Preserve pinned revisions, sizes/hashes and exact configuration identities. Serve/resolve only the known local model assets required by the existing isolated browser worker. Ensure cache eviction or a fresh browser profile can recover the model from the local disk without downloading the model from the internet again. Account for required tokenizer, voice, phonemizer, WASM and other runtime assets needed for the tested profiles; disclose any unresolved network dependency instead of claiming offline readiness. Do not change model precision, engine output semantics or historical benchmark identity. Do not activate mobile networking or production integration.

Distinguish installed on disk, browser cache present, runtime ready, loaded, missing and corrupt. Keep a compact storage location/status and open-folder guidance in the existing UI if useful; do not build a second storage-management application. Cleanup of disposable caches must not delete authoritative models, runtimes, ledger, audio or exports. No removal of legacy source data without separate Owner approval.

## 5. Focused acceptance and handoff

Verify the real migration before declaring success: resolved workspace root (and override in an isolated test), database integrity and unchanged evidence identities/counts including any newer judgments, representative saved EN/ID playback and existing export/import entry points, native runtime readiness and small representative already-installed generation smoke as needed, and Kokoro recovery from a fresh isolated browser/cache with network disconnected where feasible. Do not clear the Owner's real browser data. Verify actual local model reuse and no unintended upstream download; report what is not yet demonstrated. Any new generation proof must be narrowly scoped and clearly identified, not a repeat London campaign. Verify the legacy root remains recoverable and Git ignores private data. Keep normal application and Track A unchanged.

No new models, broad audit, full benchmark rerun, production deployment, paid API, major dependency churn or unrelated UI changes. Use existing runtime/server APIs and minimal necessary code changes. One scoped local implementation commit after focused verification; include exact SHA, active root, migrated inventory and verification results, known remaining runtime/browser dependencies, launch and rollback instructions, and any blockers. Do not push. Stop for Owner UAT. No final listening acceptance, R4 or production activation.
