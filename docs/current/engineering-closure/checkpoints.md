# EC-C local checkpoints

Owner approved D1 through D4 at baseline 15cc8e8. Rows record the preceding local commit. Check git log and status on resume. Run node scripts/check-engineering-closure.mjs. Preserve the policy and release holds in [handoff](handoff.md).

| SHA | Completed scope and focused evidence | Next and limits |
| --- | --- | --- |
| 349f95c | C1a A05/E04. Queue, both maps, malformed storage, quota and failed rollback passed. | C1b. Crash-atomic recovery deferred. |
| ae78d75 | C1b E03. Concurrent deliveries, scoped clear and invalid storage passed. | C2. Older clients do not share locks. |
| a44c702 | C2 A04/E02. Final observation and deferred start cancellation passed. | C3. Exercise concurrent recovery in R2. |
| 9eb7913 | C3 A06. Deferred materialization and live sample plus paused-equivalent lease verified through disposal. | C4. Real background playback pending. |
| e59cd75 | C4 A02/E01/E06. Tested veto, stale consent and single commit. Includes hidden download and preset guards. | C5. Browser journeys follow C7. |
| 8ea7deb | C5 A01/E05. Path, veto, skipped, stale, late and missing traversal cases passed. | C6. Integrate surface ownership and focus. |
| 691322e | C6 A02/A03/E06/E07. Bound preset naming, contextual return and manual edits. C1-C5 cases passed. | C7. Rendered verification pending. |
| 937727b | C7 A01 E05. Vite build and isolated Edge journey passed desktop 288px, Home, Data preview Back cancellation, sidebar return, live resize and mobile tools. Physical devices pending. | C8a scoped measurements, then trim. |
| e419605 | C8a E08 E09 A06. Denial, partial, orphan, credential exclusion, stale and estimate checks passed. Device storage and quota behaviour pending. | C8b allowlisted trims with execution checks. |
| f8dfe17 | C8b A06. Protected IDs, post-plan lease playback, stale disconnect and reuse checks passed. Unit and Table handles remain protected. | C9 measure Table churn and inspect navigation timeout. |
| 7d444e0 | C9 A06. 2200 rows x12 warm projections removed 52800 property reads and 12 equivalent configs. Twelve selections kept one Workspace and all revisions. Heap and hidden-job lifetime remain unqualified. | C10 adapter fault closure, integrated journeys, final build and handoff. |
| 9b38eeb | C10 A01 E05. Silent traversal cannot commit. Dirty editor Cancel, Quick replacement, naming Tab wrap and focus, 100 tabs, JSON, active detail, Home, resize, native cancel, peer fallback and stale export passed in Edge. | C10 cross-owner final checks and release holds. |
| 182582e | C10 A02 A04 E01 E02 E06. Edge held paused audio and selected files on either veto. Cross-Workspace preflight preserved both drafts. Pending route after bytes rejected. | C10 storage integration and final artifacts. R2 physical restore remains separate. |
| d48d416 | C10 E08 E09 A06. Unit counters, no-open mocks, Edge zero provision, active detail, idle trim and reread passed. Normal production build and seven Reader checks passed. | Record final runtime and constraints. Independent engineering review next. |

The documentation-only closeout is the commit introducing [implementation.md](implementation.md). Resolve its SHA with `git log -1 --diff-filter=A -- docs/current/engineering-closure/implementation.md`. Compare runtime files with d48d416 before resuming. Independent review is the next gate. Do not begin Neon or release work.
