# A4-Core2 recovery checkpoint

29 November 2026 · `prolingo-p12-integration-qa` · `test/text-v2-uat`

The prior run stopped at the service usage limit during verification and documentation. The accepted HEAD remained `76667dab0edf5748f0e1a4aff4cf932629e9e289`. Recovery found 17 tracked modifications, seven untracked files and an empty index. The implementation, focused probes and draft report and handoff were present. The Core2 evidence JSON, recovery checkpoint and living-document updates were outstanding. Git diff inspection and file checks found no half-written patch. Process and listener inspection found no surviving Core2 audit, Vite build, or listener on the audit ports. No uncertain audio operation was replayed. Both historical browser logs and existing working files were preserved. New browser runs use fresh disposable profiles.

## Recovered status at resumption

| Work package | Classification | Source and completed evidence |
| --- | --- | --- |
| Core1 Heading source-mode reconciliation | COMPLETE AND VERIFIED | The atomic playback planner requires a Global exact pin in Custom Local. The completed focused Node case checks Local First priority, Custom Local with and without a pin, and TTS Only. |
| C2-01 Full Unit planning | COMPLETE AND VERIFIED | The Book plan and completed Node matrix cover complete and partial Cards and Units, all channel orders, blank channels, and one-shot Split. The interrupted browser run had already passed Split suffix to Full Section and bounded transport. |
| C2-02 Verified runtime composition | IMPLEMENTED BUT NOT VERIFIED | The prior browser passed actual mono PCM16 Section and Turn playback. Its corrupt-input check then failed because an earlier `other-profile` result masked a later bound-byte `corrupt` result. A diagnostic correction was present in the worktree and needed an actual browser rerun. |
| C2-03 Runtime Listening Speed | COMPLETE AND VERIFIED | The prior browser played 0.9× and 1.2× and observed no second decode for a speed-only edit. Node also checked 1×, injected unequal rates, stable RFs and the ZIP 1× rule. |
| C2-04 Bounded runtime cache and URL leases | COMPLETE AND VERIFIED | Completed Node tests exercised byte/count limits, in-flight reservation, eviction, cancellation and lease survival. The browser passed paused Refresh and released its URL after Stop. |
| C2-05 Session authority and cancellation | IMPLEMENTED BUT NOT VERIFIED | Token and scope fences and a deterministic Node cancellation test were present. The prior browser stopped before the delayed real decoder checks for Stop, supersession, changed settings, Workspace switch and Refresh. |
| C2-06 Unit precision and Now Playing | COMPLETE AND VERIFIED | The prior browser passed true Unit precision, zero Segment cursor, composite source profiles, actual media duration and registered Turn Speaker. |
| C2-07 Transport, timing and repeat | COMPLETE AND VERIFIED | The prior browser passed EN–ID Continue and Restart, and bounded Previous/Next across Split and Full Unit. The completed Node runs verified repeat, transport bounds and the accumulated timing of runtime expansion. |
| C2-08 Runtime eligibility and Core3 handoff | IMPLEMENTED BUT NOT VERIFIED | The Unit eligibility API and handoff were present. The earlier browser passed 0.9× runtime eligibility alongside ZIP ineligibility and observed zero decodes during verification. Final diagnostics and reconnect checks remained. |
| Node and browser verification | PARTIALLY IMPLEMENTED | A 55/55 Node run, sequential build and release logs, and a zero-new-diagnostic lint comparison were available. The prior Core2 browser stopped at the corrupt-input assertion. The combined regression reached the last Core1 assertions but its storage sentinel counted earlier Table tab activity. The scoped counter correction was present but unverified. |
| Reports, evidence and living roadmap | PARTIALLY IMPLEMENTED | Draft implementation report and API handoff existed. The evidence JSON and both living-document updates remained. |

## Completed continuation

Recovery reused the existing application implementation, probes, report and handoff. No application source required replacement after resumption. The corrupt-byte diagnostic and scoped Book browser counter fixes had already been saved when the previous run stopped. The fresh runs verified both fixes. Earlier passing group observations were retained for the checkpoint. Earlier failures were excluded from the final PASS counts.

The final run rebuilt normal and UAT sequentially, passed the 55-entry Node matrix, 16-group Core2 browser audit and 59-group browser regression audit, and passed release, diff and scoped lint checks. The actual decoder gating cases and reconnect/disposal checks completed. Final verification changed C2-02, C2-05, C2-08 and the test package to **COMPLETE AND VERIFIED**. The reports, evidence JSON and living documents are complete. The [implementation report](A4_Core2_Full_Unit_Runtime_Playback_Report.md#changed-file-manifest) records the exact final changed-file manifest. The [evidence](artifacts/a4-core2-book-qa-evidence.json) records commands, exit codes, captured proof and media results.

Core2 engineering is **PASS**. Independent Zurey review is **NOT CONFIRMED**. The conditional Core3 recommendation covers the shared missing-audio generation plan. Core3 and A4-UI require separate gates. No commit, push or deployment was made. Owner manual libraries were outside the test scope. Live Edge and physical-device acceptance remain **NOT CONFIRMED**. Canonical v2 and production remain **NO-GO**.
