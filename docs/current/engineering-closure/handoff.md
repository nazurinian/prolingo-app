# EC-C review handoff

14 December 2026. D1 through D4 and EC-C approved at 15cc8e8. Implementation and focused engineering checks complete at **d48d416**. See [implementation record](implementation.md) and [commit sequence](checkpoints.md). Next gate is independent engineering review. No authorization for engineering acceptance, Neon CP-07 through CP-09, combined Owner UAT, release, push or deployment.

## Owner decision record

| ID | Approved scope or outstanding decision | Boundary |
| --- | --- | --- |
| D1 | Refactor the single History API adapter around explicit paths, guarded visits and bounded fallback. | No competing router. |
| D2 | Navigation V2, hidden sidebar, 288 px desktop, responsive continuity, contextual return and safe Forward. | Preserve the gateway and existing startup precedence. |
| D3 | Unapplied form review, coordinated transition decisions, all-Workspace protection and live Book jobs. | No new durable drafts or automatic recovery actions. |
| D4 | Scoped storage measurements and explicit idle memory trim. | Releasable recording URLs only. No durable deletion. |
| P02 | Decide same-tab reload vs changed preference, inactivity of an already open tab and unavailable target fallback. Current session choice remains operative pending decision. Keep all five startup choices, Smart Resume seven days, cross-tab sync and explicit Home. | Preserve existing precedence and qualify it honestly. Do not infer policy from stale history. |
| P04 | Decide current auto-demo, truly empty or opt-in starter, plus separately authorized content and audio. | Preserve current demo, save-as, deck and progress identity. No seeding or distribution change. |
| D5 retention and recovery | No automatic cleanup. Owner must decide disposition of unknown Text residue, previous and older database pairs, retained Legacy and private recovery material. A crash-atomic Table restore journal or changed storage format would need separate design and authorization. | Keep everything intact, report limits and require recovery review for uncertain state. |

## Approved verification targets

The table records the original requested evidence. Use the [actual results and gaps](implementation.md) for executed coverage.

| Order and prerequisites | Change boundary and ledger IDs | Minimum exit evidence |
| --- | --- | --- |
| C1a · D1–D3 | Table checkpoint export and partial restore handling, A05/E04. Preserve deck writer, envelope schema and selected review. | Old props and queued mutation, concurrent peer, malformed/unavailable storage, quota and rollback error. Round-trip both maps including off-deck IDs. Do not stage user data. |
| C1b · C1a | Table delivery ledger, E03. Eliminate passive saves and serialize scoped actions. | Two mirrors, concurrent deliveries, reset then peer change and ENV return. Verify no resurrection or change to physical clips. |
| C2 · D1–D3 | Final Book authority across ordinary, trusted derived, Unit, queued preview/eligibility and refresh, A04/E02. Preserve receipt, approval and lock boundaries. | Gate byte read and composition, change content or route mid-flight without signals, include pending restore and cached Unit. Reject stale result, allow fresh read, verify accepted playing step and no nested lock wait. |
| C3 · C2 | Ordinary URL acquisition, retirement, release and counters, A06. Keep Unit policy. | Under and over both soft limits, oversized singleton, preload displaced, paused main and sample, release twice, dispose with live lease. No premature revoke, eventual retirement. |
| C4 · C1a–C3 | Expose live operation decisions independent of components. Guard ACC replacement, delayed command, local reconnect, publication and workspace loss, A02/E01/E06. | Kept drafts in two Workspaces, pending transfer, accepted download, veto then Cancel, peer publication, restore safety review. No stop or release before unanimous acceptance. |
| C5 · C4 | Pure path model and browser adapter as one authority, A01/E05. First land inert tests if needed, then switch the existing facade atomically. No second listener. | Missing, null, late, throwing, repeated, skipped and out-of-order events. Check reload without travel, veto compensation, foreign history, same-kind siblings and StrictMode disposal. |
| C6 · C5 | Bind guarded surfaces to explicit parent and focus descriptors, A02/A03/E06/E07. Remove bypasses and priority-based ownership as each registration moves. | Nested naming Tab and Shift+Tab, native cancel and X parity, cancelled transfer with no queued Resume, Book Data preview, dirty/clean manual edit, player continuity. |
| C7 · C6 | Shell, gateway, NavSidebar, responsive representation, ENV/root and safe Forward. Complete E05. | V2 journeys at desktop and mobile widths. Focus and scroll preserved, 288 px visible, no automatic reopen or duplicate entry after resize, no replay. |
| C8a · D4, C1b/C3/C4 | Read-only provider snapshots for both environments, E08/E09 and A06. | Denied and partial enumeration, estimates unavailable, active versus all, stale refresh and orphan inventory. Table inspection creates no Book DB. Counters remain disjoint. |
| C8b · C8a | Allowlisted idle trim, if approved. | Acquire a lease after plan, then trim. Skip it. Compare protected datasets, pending operations, preferences, staging and route references before and after. |
| C9 · C7, relevant measurements | A06 targeted work only where live owner counts or rebuild traces justify it. Separate stable indexes and completed result state from heavy hidden views. | Same selection and revision cases, draft-only edits, hidden idle, resume and retry. Demonstrate fewer avoidable builds or retained references without changing semantics. Defer unsupported optimization. |
| C10 · approved scope complete | Integrate, run normal `npm run build` → `dist`, record focused results, unresolved risks and exact candidate. | No release metadata, QA configuration or schema drift. Engineering review decides whether Neon can start. A build alone cannot clear HOLD. |

## Qualification still required

- **Engineering.** Run deterministic failure cases above in disposable contexts. Exercise active, paused and waiting transitions with cancellation and confirmation, mid-read peer edits, concurrent rollback, rejected persistence, fresh and ambiguous Book origins, command-free Forward and pressure with active leases. Reuse the CP ledger and earlier safety evidence within their limits.
- **Platform.** Actual Android gesture and hardware Back, keyboard and native dialog interaction, standalone PWA launch/resume and background kill, desktop Back/Forward and restored tabs, focus and assistive technology, touch/zoom, MediaSession and lock screen. Test real provider interruption and fallback separately. No synthetic result qualifies a physical device.
- **R2.** Rehearse compatible recovery build after protected B3 writes with sealed Table Staging, verified archive, rollback/reopen and exact authored IDs, recipes, preferences, receipts, RF and bytes. Reuse Stage 1 fixture evidence without extrapolating. Qualify realistic-library pressure, restart and long-session resource release using representative Stage 2 shapes. Confirm no hidden transfer cancellation or leak before making performance claims.
- **Product.** After engineering clearance and Neon, CP-10 integrated verification then combined Owner UAT for application, adaptive Reader including Focus/Segment, runtime/playback and P08. R2 sign-off and fresh matched source proof precede separately authorized R3.

## Resume instructions

1. Inspect Git status and log on the original v6-beta checkout. Compare the runtime with d48d416, and check the final documentation commit with git log -1 -- docs/current/engineering-closure. No open EC-C batch remains.
2. Independently review [scope and evidence](implementation.md), particularly skipped traversal, multi-owner veto, recording authority, incomplete storage and residual R2 risks. Use disposable profiles and synthetic fixtures. Do not reopen the earlier audits or inspect Owner archives.
3. Record an independent decision before taking further action. P02, P04, crash-atomic redesign and destructive retention remain unresolved.
4. **Neon handoff after clearance only.** Consume validated descriptors and snapshot DTOs. Own P01–P03 presentation, approved P04 state only, P05 Table harmonization, P06–P07 status/sidebar grouping, G5, U1–U5, Focus/Segment polish and accessible monitor presentation. Preserve 288 px, compact two-row player, precise actual playback, keyboard/touch, density and virtualization. Show measurement basis, last updated time, incomplete/stale reasons, in-use bytes and protected categories. No direct history calls, IDB enumeration, cache deletion, hidden owner remount, new engine or unapproved Starter content. Coordinate shared files serially.
