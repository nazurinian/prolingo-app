# ProLingo V6 A4-Core1 implementation report

29 November 2026 · `nazurinian/prolingo-app` · `test/text-v2-uat` · `prolingo-p12-integration-qa`

Preflight matched the owner's accepted starting HEAD `4fa64ea64539cc19c1c05f3d7321691b658b8940`. `git status --short --branch` showed a clean worktree tracking `origin/test/text-v2-uat`. The owner accepted Round 2, Refined Alternative 1, and the final A4 contract within the recorded visual gate. The approved execution scope was Core1. The existing Book data and audio contract retained precedence for storage, identities, transfer and release safety. The worktree remains available for owner-controlled commit.

## Source audit and implementation map

| Authority reviewed | Finding and Core1 implementation |
| --- | --- |
| [Render descriptor and RF](src/domain/text/textStructuredAudioRenderFingerprintDomain.js#L36), [Full identity](src/domain/text/textStructuredSplitFullDomain.js#L98), [Book audio targets and proofs](src/domain/text/bookQaAudioDomain.js#L67), [Portable v3 validation](src/domain/text/bookPortableAudioManifestDomain.js#L27) | Split RF includes language, render parameters and compatibility versions. Full owns a distinct descriptor, including derivation. Book committed references and v3 validate the current Edge renderer, codec and schema. Core1 retains unsupported tuples and reports them as incompatible. Support for physically ingesting another renderer, codec, schema or derivation would require a separately authorized storage and transfer contract. |
| [Legacy playback order](src/domain/text/textStructuredAudioPlaybackOrderDomain.js#L16), [legacy voice-only pin](src/domain/text/textStructuredLocalAudioProfileDomain.js#L51), [Book playback planning](src/domain/text/bookQaBodyAudioDomain.js#L69) | The shared priority normalizer discarded compatibility fields. Book's original Custom Local rebuilt a profile from string voice and current render parameters. Core1 retains exact tuples and builds the requests through the established identity functions. App passes legal candidates through the same verified Book runtime path. |
| [Native P15 command validation](src/domain/text/textDataManagementDomain.js#L150), [authoritative write](src/services/persistence/textDataManagementPersistenceService.js#L681), [coordinator receipt handling](src/domain/text/textMixedEditorDomain.js#L135) | A command runs in a single transaction with selection and content fingerprints checked again against durable state. Typed audio commands are validated before invoking that same authority. Existing generic patch protections still apply. An accepted receipt gives the authoritative snapshot. If a committed response becomes stale, Refresh reconciles it before retry. |
| [Native Browser resolution](src/domain/text/textStructuredVoiceAssignmentDomain.js#L146), [Edge generation selection](src/domain/text/textStructuredAudioDownloadProfileDomain.js#L149), [native Listening Speed](src/domain/text/textStructuredPlaybackRateProfileDomain.js#L64), [Speaker Sync flags](src/domain/text/textStructuredAudioSyncProfileDomain.js#L1) | Field precedence differs across native resolvers. Core1 writes existing voice/download/rate scopes for Card and Sentence and calls existing resolution. Sync uses native voice and speed flags and keeps authored values. |
| [Scoped Reset](src/domain/text/bookQaAudioOverrideDomain.js#L111), [legacy dirty selector](src/domain/text/textStructuredResetPresentationDomain.js#L144), [existing Workspace panel](src/components/text/BookQaBodyAudioPanel.jsx#L94) | Legacy Card dirtiness included child Sentences. Book uses separate Card, Card-Speaker, Sentence, Workspace and sync selectors. The existing Workspace Reset button now uses that selector and the typed channel reset. Native historical null clears can suppress a shared Mixed Workspace legacy value. Core1 retains the smallest necessary Paragraph null mask so Conversation inheritance stays intact. |
| [HF1 automatic coverage](src/hooks/useBookQaBodyCoverage.js#L11), [catalog projection](src/services/audio/bookQaAudioCoverageService.js#L122), [session fences](src/services/bookQaAudioSessionService.js#L391) | Automatic Reader coverage continues to answer the active Workspace generation-target Split question. The on-demand catalog answers which exact playback preference is ready, which later candidates are allowed and which representation is eligible. Both use committed native bindings and durable byte readback. |
| [Book JSON transfer](src/domain/text/bookQaTransferDomain.js#L80), [Text Pack metadata and identity remap](src/domain/text/textPackJsonDomain.js#L285), [Portable collection and matching](src/domain/text/bookPortableAudioDomain.js#L84), [Listening ZIP key](src/services/audio/bookNormalAudioService.js#L24) | JSON carries optional scope metadata and detaches live-bound audio. Stable local Speaker IDs still identify profiles after additive import allocates new global UIDs. Portable v3 continues to recover exact physical and logical references. The catalog and Listening ZIP share a profile key. |

The A4 final contract's stored visual status was still pending at its creation. The owner's later instruction supersedes that status. The source-required implementation choices are the bounded current compatibility set, the explicit Split derivation marker in preference metadata, and narrowly retained legacy Mixed null masks. The approved contract files were read in place and left untouched.

## Metadata and compatibility

- Workspace continues to use `bookBodyAudioProfilesV1.paragraph[channel]` and `bookBodyAudioProfilesV1.speakers[speakerId][channel]`. Its `localProfile` is an optional sibling of legacy `localVoice`. At Card scope, exact recorded settings use `bookBodyAudioProfilesV1.card[channel]` and `bookBodyAudioProfilesV1.speakers[speakerId][channel]` on the block. Browser, Edge and Listening Speed continue using the native override keys there. Sentence writes use native Browser and Edge keys. Speaker Sync continues under `audioPlaybackSyncProfileV1`.
- A scoped channel's `audioPlaybackOrderV1` member is an ordered array of profiles. Existing top-level `audioPlaybackOrderV1.channels[channel]` and the existing global order keep their shape and accept optional compatibility fields. Global exact pins are optional members of the existing in-memory Book playback preferences. Canonical preference loading and persistence strip that Book-only field.
- A complete descriptor records `engine`, `voiceId`, `language`, `rate`, `pitch`, `rendererVersion`, `codecProfile`, `schemaVersion` and `derivationVersion`. Split's `derivationVersion: null` denotes the absence of that field from the RF descriptor. Paragraph Full uses its native derivation version. A Split pin may fall back when requesting Full, and a Full pin does not authorize a Split variant. Conversation Full still requires the existing trusted ordered composition and verified Split dependencies.
- Legacy priority can omit compatibility fields. At request time these expand to the Workspace channel language and native renderer, codec, schema and representation derivation. Historical missing render rate/pitch use session Edge render defaults, as they did before. A historical string pin fixes voice and uses those legacy defaults. A complete exact pin/list stays independent of generation changes. Malformed exact data or explicitly incompatible versions remain unavailable. A following compatible priority member may still be used. A non-null exact pin takes precedence over a legacy voice in its own scope even when unavailable. Legacy writes preserve an already-authored exact pin. Explicit pin Reset clears both encodings at its scope.
- Scoped Reset removes only applicable overrides in the selected scope. Cleared fields and emptied maps are pruned. A Mixed Workspace legacy channel entry can serve both Paragraph and Conversation. Resetting only the Paragraph Narrator keeps a null mask if deleting it would expose that shared legacy setting again. Unrelated legacy metadata, Card-Speaker settings, child Sentences, references and authored text remain intact.
- A reader predating Core1 can ignore new optional keys or treat an exact priority as a legacy priority. It cannot guarantee exact pin or complete tuple semantics. JSON data alone cannot establish byte readiness. Eligible archives still use Portable Manifest v3.

## Effective precedence

| Setting | Paragraph | Conversation |
| --- | --- | --- |
| Browser voice | Split Sentence → Card → Workspace Narrator → Global/browser fallback. Full bypasses Sentence. | Sentence → Card-Speaker → Workspace Speaker → generic Card → legacy document channel → Global/browser fallback. Speaker Voice Sync uses the first encountered Conversation Speaker in authored Workspace order and ignores Sentence voice while on. |
| Edge recording voice | Split Sentence → Card → Workspace Narrator → Global. Full bypasses Sentence. | Sentence → Card-Speaker → Workspace Speaker → generic Card → document channel → Global. Stable Speaker IDs precede label aliases. Existing Follow Player mode can map synced Browser voice. Direct Edge voice settings are independent of sync. |
| Local First order | Card scope and legacy Card order → Workspace Narrator order → Global order → legacy document order → generation target. | Card-Speaker → generic Card scope and legacy Card order → Workspace Speaker order → Global order → legacy document order → generation target. Existing eligible priority entries are attempted in order after proof verification. |
| Custom Local pin | Card → Workspace Narrator → Global. | Card-Speaker → generic Card → Workspace Speaker → legacy document channel → Global. Existing Voice Sync applies to legacy voice-only pins through the master's Card-Speaker → Workspace Speaker → generic Card → legacy document channel ordering. Exact pins and priority lists keep their independent ownership. |
| Listening Speed | Card → Workspace Narrator → Global. | Card-Speaker → generic Card → Workspace Speaker → legacy document channel → Global. Rate Sync evaluates that chain for the master on the enabled channel only. |
| Title and Headings | Global authority for Browser voice, recording, recorded source/order or global pin, and Listening Speed. | Same Global authority. |

Browser TTS Only bypasses committed media. Custom Local with no readable exact match uses the accepted Browser fallback. The runtime reports the actual voice and applies Listening Speed to playback. Render Rate and Pitch affect generation identity. Listening Speed does not enter the RF or modify any committed recording.

## Typed ownership and transaction contracts

| Operation | Native contract |
| --- | --- |
| Atomic Card Apply | `block.update { id, cardAudioProfile: { workspaceUid, cardUid, changes } }`. Validates all requested generic/Card-Speaker channels and their fields before applying one native diff. |
| Independent Split Sentence Apply | `segment.update { id, segmentAudioProfile: { workspaceUid, cardUid, unitUid, segmentUid, changes } }`. Accepts Browser and Edge voice. The group cannot modify Card settings, text, ownership or different Sentences. |
| Workspace Audio | `document.update { id, bodyAudioProfile: { workspaceUid, kind, speakerId?, channel, values or reset } }`. Exact additions and typed Reset require a captured revision. The existing legacy Workspace value patch remains compatible. |
| Speaker Sync | `document.update { id, speakerSync: { workspaceUid, changes } }`. One boolean per selected EN/ID Voice or Speed flag. Turning a flag off restores ordinary resolution from the saved assignments. |

The authorized connection takes `expectedRevision` alongside the typed command. Permission, revision, field and owner failures leave the transaction unapplied. `STALE_RESULT` with `reloadRequired`, or `committed: true` after a receipt fence, requires reconciliation. The [Core API handoff](A4_Core1_Core_API_Handoff.md) provides exact selectors, shapes, scopes and examples.

## Verification

| Command or audit | Result | Exit |
| --- | --- | --- |
| `node --test` with the focused Core1 test and eight existing audits | 45 runner entries passed, including nine focused Core1 tests. The existing audits exercised Book Body, Headings, Portable, HF1 session, A3/A3-G, P15 and historical native Reset. | 0 |
| `node scripts/audit-book-qa-a1a-browser.mjs` with `BOOK_QA_A4_CORE1_AUDIT=1` | 16 named groups passed, including seven Core1 groups. Six committed fixture references recovered and a repeat import committed zero new references. | 0 |
| Same browser harness with `BOOK_QA_BODY_AUDIO_AUDIT=1` and `BOOK_QA_HEADING_AUDIO_AUDIT=1` | 23 named groups passed. Includes actual Split and Full Card playback, Heading transport, controlled synthesis, reconnect and exact-byte recovery. | 0 |
| Same browser harness with `BOOK_QA_PORTABLE_AUDIO_AUDIT=1`, `BOOK_QA_A3_AUDIT=1` and `BOOK_QA_A3G_AUDIT=1` | 38 named groups passed. Includes HF1 automatic active-Workspace Coverage with Body Audio closed, v3 transfer and readback, Table and gated Legacy separation, and production Table and normal Legacy playback. | 0 |
| `npm.cmd run build`, then `npm.cmd run build:uat` with `VITE_ENABLE_TEXT_UAT=true` for the latter | Normal production and isolated UAT bundles built sequentially from final application source. | 0 / 0 |
| `node scripts/audit-text-uat-release.mjs` | Two groups passed for release guard, config, manifests and API method handling. | 0 |
| `git diff --check` and ESLint comparison against starting HEAD | Clean diff. Sixteen application source files checked. Both baseline and candidate had 108 errors and 59 warnings with zero new diagnostics. | 0 / 0 |

One historical Heading harness assertion timed out identically on the accepted baseline and the Core1 candidate. Its setup enabled Read Paragraph Heading, but the assertion expected the first Next action after Main Title to land on the first Sentence. The corrected harness verifies the enabled Paragraph Heading on the first Next and the recorded Sentence on the second Next. Application transport stayed unchanged. The historical Body audit now makes the second Workspace profile dirty before resetting it and checks the Reset button on both sides of the change. The [machine-readable evidence](artifacts/a4-core1-book-qa-evidence.json) contains the commands, browser checks and digest results.

All Core1 recordings are deterministic fixture MP3 assets. Their RF identity and committed SHA-256 bytes are verified independently. Headless Edge exercises the existing HTML media path and controlled Browser TTS fallback. Provider or physical-device acceptance remains open. The builds retain the existing browser-data, Swiper CSS nesting and large-chunk warnings.

## Protected invariants and deferred work

- The change uses isolated Book QA schema v2 and its existing hashed companion database. Canonical Text uses schema v1. The native command revision and receipt fences, Web Locks, audio journal, independent byte proofs, reference and identity contracts, and Portable v3 paths remain authoritative. No DB version, store layout, dependency, package version or release configuration changed.
- Reset and settings writes leave recording bytes alone. No migration, regeneration, deletion or garbage collection was added. The engineering tests run in fresh headless browser profiles against disposable fixtures. The owner's London, Airport and other manual testing libraries are outside the test scopes.
- Sentence priority, exact Sentence pin, Sentence Listening Speed and cross-entity atomic Apply remain unsupported. Full Unit composition, the staged Generate Missing planner, and A4-UI's sidebar, Audio Studio, Card Manager and Heading bridge remain deferred. A5, A6, live Legacy activation, canonical v2 and production release remain outside this gate.

## Changed-file manifest

| Area | Paths |
| --- | --- |
| Book settings, identity selection and routing | `src/App.jsx`, `src/components/text/BookQaBodyAudioPanel.jsx`, `src/domain/text/bookQaAudioOverrideDomain.js`, `src/domain/text/bookQaBodyAudioDomain.js`, `src/domain/text/bookQaGlobalAudioDomain.js`, `src/domain/text/bookQaHeadingAudioDomain.js`, `src/domain/text/bookQaRecordedProfileDomain.js` |
| Native profile and command authority | `src/domain/text/textDataManagementDomain.js`, `src/domain/text/textStructuredAudioPlaybackOrderDomain.js`, `src/domain/text/textStructuredPlaybackPreferenceDomain.js`, `src/domain/text/textStructuredPlaybackRateProfileDomain.js`, `src/services/bookQaSessionService.js`, `src/services/persistence/textStructuredPreferenceService.js` |
| Verified catalog and existing profile key consumer | `src/services/audio/bookNormalAudioService.js`, `src/services/audio/bookQaAudioCoverageService.js`, `src/services/bookQaAudioSessionService.js` |
| Focused test and isolated browser probes | `scripts/audit-book-qa-a4-core1.mjs`, `scripts/audit-book-qa-a1a-browser.mjs`, `scripts/fixtures/a1b-1b/check-body-audio.mjs`, `scripts/fixtures/a1b-1c/check-heading-audio.mjs`, `scripts/fixtures/book-qa/a4-core1-browser-probe.js`, `scripts/fixtures/book-qa/check-a4-core1-browser.mjs` |
| Evidence and living records | `A4_Core1_Exact_Profile_and_Scoped_Override_Report.md`, `A4_Core1_Core_API_Handoff.md`, `artifacts/a4-core1-book-qa-evidence.json`, `A1a_Book_QA_Persistence_Capability_Ledger.md`, `ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md` |

## Exit gate

| Gate | Status |
| --- | --- |
| A4 design | **ACCEPTED** |
| Owner Visual Acceptance | **PASS** |
| Core1 engineering | **PASS** for the verified isolated scope |
| Core1 independent review | **NOT CONFIRMED** |
| Core2 | Pending separate authorization |
| A4-UI | Unstarted |
| Canonical v2 activation | **NO-GO** |
| Production release | **NO-GO** |

Recommendation **GO** for independent Core1 review at this checkpoint.
