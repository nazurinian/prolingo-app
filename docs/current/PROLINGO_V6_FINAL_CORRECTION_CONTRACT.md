# V6 Final Correction Contract

Baseline `3231476` on v6-beta. The [roadmap](PROLINGO_V6_FINAL_MATURATION_ROADMAP.md) puts P08 before combined UAT. The [handoff](PROLINGO_V6_FINAL_MATURATION_HANDOFF.md) indexes Stage 1–3 and Neon's review. Apply the [release](PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) and [adaptive reading](PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md) invariants throughout.

| Checkpoint | Acceptance and dependencies |
| --- | --- |
| CP-01 | Reconcile Stage 1–3 and Neon. C1 Reader reset, C2 recurring notice and C3 Mastery overwrite are confirmed. C4 peer route teardown risks drafts. Sidebar stall attribution and long-run heap plateau remain open. |
| CP-02 | Serialize Table read-modify-write, check same-deck conflicts, persist before publishing selections, surface failures, preserve undo and dirty baselines. Keep vocabulary IDs, deck maps, progress envelopes and demo policy. |
| CP-03 | Demand-open Book. Classify fresh, possible legacy, incomplete, maintenance and error. Protect unknown sources and approved migration, journal, rollback and staging fences. Check current authority on new reads, invalidate failed inventory, keep stale drafts recoverable. |
| CP-04 | Reuse stable projections, bound ordinary audio resources, avoid draft-only reconstruction, keep Information counts during refresh. Preserve exact audio proof and frozen Reader. Retain physical generations pending policy. |
| CP-05 | Correct queued Speed, preference scope, language timing, readiness, empty transport, notices and selection. Keep protected envelopes, preset revisions, download approval and all five R1-B3 combinations. Preserve draft and job ownership through navigation. |
| CP-06 | Integrate shared navigation below using the corrected lifetimes. Verify critical paths with focused checks and normal production build. |

## Navigation contract

Use one SPA history owner. Landing is a gateway. Enter the first ENV by replacing the current app entry. Push distinct Table, Book and Legacy visits. Keep persistent sidebar, filters, applied settings, peer tabs, scroll and selection in the working session. Back returns to a valid ENV or closes the top surface through its normal dismissal path. At root allow external traversal. Home explicitly returns to Landing. Same-tab reload uses existing startup precedence.

Mobile drawers, Book Data, ACC, Reading Settings, player panels, Table editors and confirmations are temporary surfaces. Deeper editors and pickers close first. Preserve ordinary close semantics, including pending work veto, discard review, and return focus. Replacement overlays must not independently pop history. Forward can restore a valid view only. Never replay a command, confirmation, media start, file read or transfer. Store only navigation identity in history. Guard destructive exits including paused and waiting sessions. Cancellation restores the current entry. Browser close and external traversal have native guard limitations.

## Delivery

Keep local commits as the checkpoint manifest. Neon follows serially for CP-07–09 including P01, P02 placement, P03 presentation, P05–07, G5 and U1–U5. Owner decides P02 reload precedence, P04 starter policy, source disposition and old database retention. Preserve the G6 startup sync. Combined UAT, device, live provider, accessibility, recovery qualification and Stable remain gated.
