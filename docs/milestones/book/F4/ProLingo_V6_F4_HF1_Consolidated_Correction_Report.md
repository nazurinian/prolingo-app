# ProLingo V6 F4-HF1 consolidated correction report

8 December 2026 · `test/text-v2-uat` · implementation baseline `3795ad094867111d2c3406468a0ae4e10287bcba`

**Ready for F4-HF1-D independent integration review.** The corrections passed the consolidated regression gate. Owner acceptance on the corrected build and physical-device qualification are pending. This handoff does not advance UI Freeze.

## Owner evidence and diagnosis

The affected Microsoft Edge profile at `http://127.0.0.1:4173` reported an initialized schema and database version 2 Library with four Workspaces, 77 audio variants, 96 staging metadata rows and 96 Blobs. Web Locks were available. Seven Text commit markers and seven committed jobs were present, with zero unresolved jobs in the audit. Initial sample checks matched six recordings to their exact stored byte proofs.

The sampled *A Journey to London* Paragraph EN Split slot used Package revision 2, Local source, Auto policy and no scoped policy override. It requested Ana at 0 rate and 0 pitch. The four sampled EN recordings belonged to Sonia (two rates), Ryan and Libby. No Ana recording, eligible assigned alternate or confirmed Browser pairing was present. The old player accepted playback and had no eligible source, then cleared the unavailable state. Native inventory initialized from zero to 338 entries in about 3 ms, with zero duplicate tuples. Waiting for those voices alone could not supply the absent pairing.

The sampled ID Split slot had a matching Gadis recording and played on the original Library. A different Paragraph Workspace in Standard Mode also played there, and a newly initialized Library played. These checks establish the missing source for the sampled EN slot and explain how that Library could appear silent. The exact causes of every earlier failed action remain unknown. The journal and storage results provide no basis for resetting or migrating the Library, regenerating recordings or changing the saved Package.

## Disposition of the ten findings

| Finding | Correction and boundary |
| --- | --- |
| **01 · False write acknowledgement** | Disposable management snapshots and receipts now order audio variants by IndexedDB primary key. The in-memory receipt and durable readback agree across `TXTAUDIO_999999` → `TXTAUDIO_1000000`. Canonical Text normalization, IDs, authored order and ordered alternatives keep their existing contracts. Recorded byte proofs and persisted operation marker shapes are unchanged. |
| **02 · Failed create-only initialization** | Store creation and first seed run in the same IndexedDB versionchange transaction. Aborting either leaves no database and permits a same-name retry. A database already present remains protected, including an older empty shell whose ownership cannot be proven. |
| **03 · Language edits strand Package metadata** | The Book authoring boundary checks the proposed normalized Workspace languages against stored recipes before accepting the edit. An incompatible change fails with `INCOMPATIBLE_PACKAGE_LANGUAGE`. The owner can retain the language or explicitly remove the relevant Package before editing. For a previously stranded recipe, an edit back to compatible languages is allowed. Existing recipes, RFs, variants and bytes receive no automatic conversion. |
| **04 · Playback coupled to Web Locks** | Verified consumption uses readonly Text and staging operations. Reads do not create a missing staging database. Cold runtime playback checks the durable Text snapshot before serving a bound asset. Audio writes retain their exclusive Web Lock. |
| **05 · Silent accepted playback** | Book execution counts actual starts and missed steps. The Global Player retains a compact, Workspace-scoped explanation for zero-start, intentional skip, partial playback, rejected selection, stale authority or runtime failure. Normal audible completion keeps the ordinary compact presentation. |
| **06 · Missing speech callbacks** | Book speech has a startup and progress-aware terminal watchdog. It excludes paused and suspended time and invalidates its utterance generation before cancelling. Stop, replacement and Android-style suspended replay retain their existing ownership and cleanup paths. |
| **07 · Unrelated unresolved journal blocks healthy playback** | Split, Full Card, Heading, Full Unit inputs, catalog/coverage and read-only audio export use exact committed byte verification. A referenced staged asset with a journal origin requires matching job and Text marker evidence. A reused asset may be proven by a later matching committed operation. Exact-byte restoration rows without an origin job still require the durable Text binding and matching staging proof. Explicit Refresh can publish authoritative Text state, report a journal problem and keep writes gated while unaffected recordings remain readable. Recovery verifies eligible jobs individually and leaves unresolved jobs outstanding. |
| **08 · Collapsed errors and erased terminal status** | Runtime lookup can distinguish stale, corrupt, missing bytes, busy, failed reads and reconciliation-required states. Playback preserves a useful terminal reason while keeping ordered fallback and avoiding per-Sentence alerts. Coverage distinguishes reconciliation-required recordings from Exact Ready. Digests remain byte proofs. Media decode and successful playback remain separate checks. |
| **09 · Cold voice inventory treated as permanent failure** | Package speech waits at most 750 ms for initial voice inventory per playback session, unless paused while preparing to continue. Stop and replacement cancel the wait. Voice resolution distinguishes checking, unavailable, unpaired and ambiguous. The pitch, rate, channel and exact voice policies remain independent. |
| **10 · Custom TTS locale and default behavior** | Package Auto still requires the unique confirmed native tuple. An explicit Custom voice requires a unique exact tuple and a compatible channel language. An inherited named voice may cross regional tags within the same base language when scripts are compatible. Only an unnamed Custom or Browser TTS Only slot can use the browser's language-directed default. An unavailable or ambiguous named choice produces feedback. No arbitrary voice or recording is substituted. |

Package completeness, exact recording availability, and playable fallbacks are separate in the Studio. Package and coverage labels use the same Browser voice decision as runtime. Generate Missing continues to target explicit exact recordings and requires confirmation even when speech or an ordered alternate can play an item. Recipes may remain incomplete. [Book Data and Audio Contract](../../../current/PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md)

## Diagnostic evidence correction

The independent console probe now reads `segment.metadata.speakerIdentityV1` as the trimmed direct value used by production. Its earlier Conversation registration and assignment output is withdrawn. The probe is standalone for use on a disconnected deployed gate, so the accessor is mirrored rather than imported. The verified Paragraph conclusions are unaffected by this field. Read-only journal predictions are point-in-time estimates and cannot exercise transaction lifetime, lock scheduling or every production validation. Sampled Split bytes cannot certify unsampled targets, Full artifacts, composition dependencies, media decoding or a previous playback session. No further broad owner capture is required. [Corrected investigation](ProLingo_V6_F4_HF1_Independent_Live_Database_Investigation.md) · [Corrected probe](inspect-book-qa-runtime-readonly.js)

## Verification

| Gate | Result |
| --- | --- |
| **Disposable Edge persistence and playback** | 39 observations with historical inputs. Exercised current write acceptance across the seven-digit boundary, historical false-receipt readback and explicit reconciliation, atomic initialization retry, populated protection, language validation, historical reopen and exact bytes, checked stale cross-tab Text, verified reads without Web Locks, unresolved journal isolation, and missing Blob detection. Native media exercised EN and ID, Split and Full Card, Standard and Package. |
| **Owner-shaped and simulated fault cases** | Ana-style EN accepted and issued zero native starts with a retained reason. Gadis-style ID used its exact recording with no Browser pairing. Bilingual Card playback recorded four starts and four misses. Intentional Skip was distinct. Ordered alternative lookup skipped unavailable Ryan and played verified Sonia. A deliberately delayed voice inventory subsequently reached native Edge speech and returned `start` and `end`. A simulated missing terminal event timed out after resuming and left the pause budget intact. |
| **Existing Edge regression configurations** | F3-A1, F3-A2, F3-C drafts and preview, A6, A5-D and C2 passed. The runs covered concurrent preference writes, owner survival during Browse and Pause, Full Unit and Heading paths, replacement and stale callbacks, mobile emulation, Portable and Listening ZIP authority, generation confirmation and the accepted Studio layout. Voice inventory, interruption and OS MediaSession behavior in these existing fixtures were simulated where applicable. |
| **Focused follow-up for readonly consumers** | A current Edge rerun confirmed a healthy portable export alongside an unrelated unresolved job. The job stayed outstanding and a write was blocked. A5-D and C2 passed again with the readonly export and coverage paths. |
| **Node, builds and release boundary** | 87/87 Node tests passed, including Heading and Full Unit resolution, profile and locale checks, voice wait cancellation and timeout, and HF3 incomplete-stream protection. Normal and text-uat builds passed in temporary directories, and the release audit passed schema-v1, artifact, PWA and API isolation. Changed JavaScript files introduced zero new lint diagnostics relative to baseline. Existing lint diagnostics, bundle size and browser-data notices remain. |

Browser runs used temporary Windows Edge profiles, fixture MP3s and local-only app routes. No live recording generation or physical Android device was used. All experiments targeted disposable Libraries. The original owner Library, staging databases and preferences were left untouched during implementation.

To reproduce the Edge gate, use the historical archive setup in the [first investigation](ProLingo_V6_F4_HF1_Persistence_Investigation.md), then run:

```powershell
node docs/milestones/book/F4/run-persistence-investigation.mjs $historicalSources --browser-regressions
node docs/milestones/book/F4/run-persistence-investigation.mjs --transfer-regression
```

## Implementation commits

| Commit | Scope |
| --- | --- |
| `caf1799f56a4851197e94d26478d33011715aec0` | Authoritative writes, create-only rollback, and language validation |
| `41aa03265aaba5f8e229e6835b683c4941bc444e` | Readonly recording proof, catalog and export, stale Text checks, and journal isolation |
| `93c1e0bcdf6977e9732b44c2f0b8737f764dd64b` | Playback outcomes, Browser voice contracts, speech recovery, and diagnostic evidence correction |

## Minimal owner retest

On the corrected build at the same `127.0.0.1:4173` origin and Microsoft Edge profile, connect to the original Library using the existing name. Keep the saved Package, source and policy. In *A Journey to London*, try the same sampled Paragraph Sentence in EN Split. With the captured state, the expected result is a persistent no-eligible-source explanation for EN. Then play the same Sentence in ID Split and confirm the Gadis recording plays. Open the previously tested Standard Workspace and confirm a normal playback start there. These three checks are sufficient for the original symptom. Save or regenerate only as part of a separately authorized change to the owner's Library.

Stop at the handoff for independent integration review. Canonical Text remains schema v1 and Book QA remains separately opted in on schema v2.
