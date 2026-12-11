# ProLingo V6 R1-B Book Database Management

**Closed. Owner UAT PASS 5/5** on application commit `e45f5f71d52333813c0c61875463436027d8cac4`. This milestone started from `99e1962fc55f78318dedca5a0721b2423585e19a`. R1-A Beta Owner Acceptance remains PASS 4/4 with all 11 checks passed. Beta deployment and R1-C remain separately gated.

## Implementation

- The Owner chose **Book Data → Backup & Restore**. Book owns the archive and restore actions. A central settings hub would add another entry point without providing equivalent cross-environment operations. Table storage and the frozen Reader remain outside this change.
- The full Book ZIP carries exact V2 rows, identities, counters, presets and revisions, recording bytes, Full composition inputs, and audio receipts. Scoped persistent Book playback preferences are included by default and can be omitted. Device voice availability still resolves through the existing playback policy. Workspace JSON, Portable Audio, Package + Audio and Listening ZIP retain their existing transfer paths.
- Restore checks the manifest, bytes, receipt links and storage headroom. The user reviews the incoming file, reselects a saved backup of the current Book library including preferences, and confirms replacement. The writer fence rechecks the saved proof and stages new library, audio and preference records with strict durability. The route changes only after exact readback and normal reader verification. Reopening after an interrupted staging operation keeps the existing route. Switching to the previous library also requires a verified current backup, and the displaced library retains newer writes.
- The active route and generation fence stale Book connections. Open R1-B tabs reconnect on publication. Legacy rows remain in the retained physical source, with its route reference preserved. Table data, Legacy data and existing source archives stay outside the ZIP.

## Verification

- The focused normal-app Edge fixture used the original authorized 39,531,167-byte Book checkpoint in a fresh profile on loopback. It restored 4 Workspaces, 12 Cards, 92 Sentences, 187 recording bindings, 16 committed receipts and Aku Laa at its original preset ID and revision 3. The saved preference reopened with that preset. Before publication the candidate used the normal Book reader path to check ready bindings. The fixture independently sampled native Split, heading and derived Full reads after publication.
- The same flow verified a 360 px panel, real ZIP download and reselection, preference opt-out, corrupt audio payload rejection, simulated low-quota refusal, stale safety-file and stale-writer rejection, switching back with newer edits retained, and startup recovery from an unfinished restore intent. It checked the retained Legacy source and a disposable Table sentinel, with zero canonical V1 opens and zero provider synthesis calls. The authorized original was read from its existing archive. No active Owner profile was used.
- The normal `npm run build`, scoped ESLint, Node syntax validation and `git diff --check` passed. The build retains the existing large-bundle and browser-metadata notices. R0 covers the forced Edge termination and exact preference recovery evidence. The R1-B restart check used a persisted test intent. [Focused fixture](../../../../scripts/fixtures/book-qa/check-r1-book-database-management.mjs) · [R0 Final Safety Gate](../R0/PROLINGO_V6_R0_FINAL_SAFETY_GATE.md)

## Owner acceptance

| Case | Owner result |
| --- | --- |
| R1B-01 | PASS. Backup worked with and without playback preferences. |
| R1B-02 | PASS. The authoritative library restored and persisted across refresh. |
| R1B-03 | PASS. Recorded Split and Full playback worked. |
| R1B-04 | PASS. Two-way rollback between Backup Test and the restored authoritative library recovered A Journey to London and Aku Laa. |
| R1B-05 | PASS. Normal integration and persistence were confirmed. Aku Laa remained selected automatically. |

### Original disposable UAT procedure

1. Use a fresh disposable Edge profile at `http://127.0.0.1:5194/`. Open **Book Data → Backup & Restore**. Use a disposable Book and check that a normal backup downloads. Toggle preferences off and check the archive review reports zero saved preference records.
2. Review the approved full checkpoint, download and reselect the current-library safety ZIP, then explicitly confirm restore. Check the library counts and original preset. Play one recorded Split and one Full sample, and confirm an unavailable voice is reported accurately on the test device.
3. Make a disposable edit, then review and switch to the previous library using a fresh verified safety ZIP. Confirm the previous Book reopens and that a new review still finds the displaced library. Spot-check the Table environment and Legacy placeholder.

## Remaining limits

The current single-file format is bounded at 128 MiB total, 64 MiB per entry, a 4 MiB manifest and 2,048 ZIP entries. An incomplete archive is refused. Retained and unpublished libraries can continue to occupy browser storage. Real disk exhaustion, near-limit memory use, hardware power loss and physical-device voice behavior remain release-hardening checks. Older application tabs should be reloaded for the new route notification. No backup was restored over active Owner data.
