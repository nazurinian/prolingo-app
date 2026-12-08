# A4-Core3 Unified Generation Planner

Engineering report for isolated Book QA, 29 November 2026. The starting worktree was clean on `test/text-v2-uat` at accepted Core2 checkpoint `0320155a50f3b192350e277148cc5e4e8e0fbdee`. The accepted Core1 checkpoint is `76667dab0edf5748f0e1a4aff4cf932629e9e289`.

## Implementation

| Requirement | Result |
| --- | --- |
| C3-01 authoritative preview | `connection.audio.previewGenerateMissing` checks native Workspace/Card/Sentence IDs and UIDs, explicit EN/ID channels, and six existing persistent representations. Its rows and totals separate exact verified bindings, stored alternates, missing or stale targets, damaged bytes, unsupported requirements and blank optional channels. The preview performs read-only verification against the connected disposable library. |
| C3-02 deterministic dependencies | The existing Conversation Full builder now exposes the native request and its exact ordered Split input descriptors. Full-only previews disclose those dependencies. Combined previews share matching logical rows. Edge work reports logical bindings and unique physical estimates. Local compositions run after verified committed prerequisites. |
| C3-03 execution and recovery | `executeGenerateMissing` confirms one immutable connection-local preview, rechecks its approved plan and holds connection ownership across the native sequence phases. Existing Web Locks, batching, P15 publication and byte-proof journals perform every write. Fresh authoritative snapshot and byte checks gate composition. Accepted batches survive stops. Uncertain receipts stay in the original Refresh workflow. |
| C3-04 Audio Library handoff | The handoff maps generation readiness, Core1 exact preferred and permitted alternate recordings, Full Card status, Core2 runtime eligibility and Listening ZIP eligibility to their existing scopes. The existing active-Workspace Split coverage remains automatic. [Audio Library API handoff](A4_Core3_Audio_Library_API_Handoff.md) |

The implementation reuses native Body and Heading request builders, target identities and accepted profile resolution. `bookQaGenerateMissingService.js` builds scoped rows and actionable operations. `bookQaAudioSessionService.js` owns confirmation, progress, revision fences and the dependency barrier. The scoped verifier in `bookQaAudioCoverageService.js` is shared with the existing coverage and catalog queries.

## Source-dependent behavior

- A required off-target Split input can satisfy composition through its verified exact logical binding. A missing binding stays blocked even if bytes at that fingerprint exist elsewhere. Existing compatible bytes at the current Edge target may be bound under the requested owner with zero synthesis.
- An existing untrusted derived artifact, a protected digest without its verified bytes, or a previously recorded Full with unavailable exact input bindings requires inspection or repair. On request, the existing exact-byte repair path restores the same proof. The planner preserves any committed proof when inspecting duplicates or physical reuse.
- A damaged staged asset whose ownership the scoped preview cannot attest is blocked. The existing direct generation path retains its native recovery for a proven uncommitted provisional asset.
- Selected Full Card generation keeps the existing Conversation 1× compatible-input rules. Core2 retains uniform-rate runtime Full Unit composition and its separate Listening ZIP contract. A browser-specific decode failure can still occur after a valid preview and is reported by the native execution path.
- Initial read-only preview can open and initialize the existing empty companion staging schema for a newly connected disposable library. Synthesis, reference commits, audio-byte writes and journal resolution occur only through the execution or recovery authorities.

The patch is limited to the isolated audio core and its audit harness. The protected Table, normal Legacy and canonical v1 checks run through the existing browser audit.

## Verification

| Check | Result |
| --- | --- |
| Focused Node and affected suites | **61/61 passed**, including eight Core3 tests and Core1, Core2, Body, Heading, HF1 session, Portable/Listening, A3 and A3G. Core3 uses Mixed, Paragraph, Conversation and Stress fixtures. |
| Actual Edge with disposable IndexedDB | **76 verification groups passed**, including ten focused Core3 groups. The Core3 run observed 99 requests to the deterministic loopback `/api/tts` fixture, including the controlled failures and cancellation. The browser decoder built the trusted Full WAV and the native writer committed its proof. The audit observed zero runtime exceptions, storage-boundary violations or database deletions. |
| Sequential builds | `npm.cmd run build`, then `VITE_ENABLE_TEXT_UAT=true` with `npm.cmd run build:uat`, both passed. Vite emitted its existing large-chunk advisory. |
| Release and scoped lint | `node scripts/audit-text-uat-release.mjs` passed. Scoped ESLint found zero diagnostics on the nine changed source and harness files. |
| Final audit evidence | Includes the exact commands and flags, browser and fixture counters, ordered phase evidence, native operation IDs, recovered receipts, preserved digests and isolation sentinels. [Core3 evidence](artifacts/a4-core3-book-qa-evidence.json) |

Two additional A1b-G playback assertions failed identically on the final patch and a separately built archive of the accepted Core2 checkpoint. Offline restart reported Card scope where the fixture expects document scope. The Saved Full fallback reported TTS where the fixture expects generated audio. The native generation hardening cases in the separate run passed through the 32/33/67-entry batches, 64 MiB boundary, uncertain-receipt reconciliation and provisional recovery. [Offline restart assertion](scripts/fixtures/a1b-g/check-hardening-playback.mjs#L62) · [Saved Full assertion](scripts/fixtures/a1b-g/check-hardening.mjs#L81)

## Exit status

| Gate | Status |
| --- | --- |
| A4-Core1 and A4-Core2 | Accepted for their independently reviewed isolated scope |
| A4-Core3 engineering | PASS in isolated Book QA |
| A4-Core3 independent review | NOT CONFIRMED |
| A4-UI | Pending separate authorization |
| Physical-device and live Edge acceptance | NOT CONFIRMED |
| Canonical v2 activation and production release | NO-GO |

The worktree is left uncommitted for independent review and owner-controlled commit.
