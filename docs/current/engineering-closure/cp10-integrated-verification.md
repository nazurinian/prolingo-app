# CP10 integrated engineering verification

14 December 2026 · v6-beta · Reviewed runtime and HEAD `35022e97ae7249009d107fa473a20813d883dce8`

**GO to close CP01–10 and begin separate Owner product evaluation.** No blocking integration defect reproduced in the exercised paths. Normal use preserved the selected Workspace, playback authority, protected recording and progress boundaries. Abrupt browser termination remains a durability risk. This decision grants no UAT, recovery, R2 or release acceptance.

## New evidence on this candidate

Headless Edge on loopback with a disposable profile, demo Table and mixed Book JSON. Reused the candidate production build. Compared both served asset hashes against local dist. Local provider responses used a real MP3 tone, including one injected HTTP 503. Browser speech events and voices were simulated. Inspected desktop and 360 × 800 dark playback screenshots. No uncaught page exceptions reported in the completed journeys.

| Journey | Result |
|---|---|
| Fresh launch and active work | Landing → empty Book → direct JSON import as a new copy. Back from download review retained configuration. Closed Audio Control Center during request one, visited Table and returned to View Download Progress. Seven requests including retry produced six Split variants and a result. Six variants remained on reopen. |
| Navigation V2 | Focus survived Home → Book. Back with a pending JSON preview opened the discard dialog. A second Back cancelled dismissal and retained the preview. Paused Details closed on Back and reopened on Forward at the same seek position. Rejecting Table departure kept playback paused with one lease. Accepting departure in a separate run left the player idle with zero leases. |
| Actual recording | Selected verified Ryan EN and played stored Split audio. Compact time reached 0:01 / 0:06. Paused, sought to 3.5 s using the Details range input and verified the restored slider value. Resume reached 0:04. Desktop compact height stayed 58 px. |
| Combination and adaptive reading | Configured Local Voice Combination with narrator EN recorded and explicit ordinary Combination ID fallback for unassigned roles. EN-only display with EN → ID Sentence playback persisted. At 360 × 800 the first EN recording showed time, the ID Browser TTS step removed it, and the next EN sentence restarted its own clock. Reader and player identified the ID step while the paired EN sentence stayed visible. Mobile compact height was 96 px. |
| Leases and monitor | Paused 47 KB recording showed one in use and no eligible URL. After Stop, Active DB agreed across Sidebar and Information. Releasing one idle URL in Information returned all mounted views to Summary with zero cache entries. Serialized Book session snapshot and localStorage were identical across release. The same recording replayed from storage. |
| Table and Startup | Vocabulary ID search isolated MASTER_0002. Mastery and filter survived Home. A separate MASTER_0003 edit survived same-tab reload and graceful restart. Two tabs then changed different rows concurrently. Both saw the same three Learning entries, retained on next launch. Choosing Book in Table System appeared in Book System and opened Book in a new tab and after graceful restart. |
| Focused automated checks | `node scripts/check-engineering-closure.mjs` passed all ten reported groups, including writer rollback, pause/revalidation, cancellation, traversal, denied and partial storage, trim ownership and absent-store protection. |

Disposable evidence is under `%TEMP%/prolingo-cp10-35022e9`. See `result-audio-*.json` for download, timed, trim, dual, table, persistence, reload, peer and guard runs. Screens include `real.png`, `combo.png` and `speech.png`. The dual source sequence was also observed in live harness output. No private library or recovery archive was used.

## Reused evidence and limits

- [Correction contract](../PROLINGO_V6_FINAL_CORRECTION_CONTRACT.md), [EC-C evidence](implementation.md) and [HF1 review](independent-readiness-review.md) cover compatibility, sealed staging, stale peer rejection, route authority, protected preferences and operation vetoes. Compared with 4671313, services are unchanged and the only domain diff is idle Card expansion. No fresh archive migration or rollback claim.
- [CP07–09 review](cp07-09-independent-review.md) and the five refinement commits through the reviewed HEAD supply the build, seven adaptive checks, six expansion assertions, keyboard warning, carousel stability, responsive Table and Reader evidence. CP10 concentrated on integrated transitions and actual media. The exported target fixture alone is not counted as a browser pass.

## Remaining priorities

1. **P2 reliability follow-up before R2.** In separate early runs, the harness killed Edge shortly after writes. A recent mastery change and later a Startup change were visible in-session but absent on subsequent launches. Normal reload and orderly browser closure retained changes. The test cannot distinguish browser flush timing from application persistence under process loss. Rehearse abrupt termination at controlled intervals with disposable data before promising crash durability. No ordinary reload loss reproduced.
2. **Owner evaluation.** Check extended reading comfort, long voice and target labels, warning discovery, and actual source changes by ear. Compact mobile status still truncates long ordinary metadata. Check Details for full context. P02 reload precedence, P04 starter policy and D5 retention remain separate decisions.
3. **Later qualification.** Physical Android, background MediaSession, PWA, assistive technology, real voices and providers, actual Full and Unit media transitions, extended large-library pressure, rapid native traversal, older clients, concurrent restore and full protected-preference rollback remain open. Retain the [release gates](../PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md).

Documentation only. No implementation, release metadata, push, deployment or Stable change.
