# ProLingo V6 A4-Core2 implementation report

29 November 2026 · `nazurinian/prolingo-app` · `test/text-v2-uat` · `prolingo-p12-integration-qa`

Starting HEAD was `76667dab0edf5748f0e1a4aff4cf932629e9e289`. The worktree was clean and tracked `origin/test/text-v2-uat`. This is the owner-authorized Core1 checkpoint following accepted HF1 `4fa64ea64539cc19c1c05f3d7321691b658b8940`. Core1 is accepted for its independently reviewed isolated scope. The A4 design and Owner Visual Acceptance remain accepted.

The source audit used A4 Final Architecture and UX Contract v1.0 from the Gemini artifact directory, the Core1 report and API handoff, the living roadmap and capability ledger, and the repository's A3-G, A3G-HF1 and A2-HF2 playback evidence. D05 and S4–S7 governed scoped runtime composition, truthful fallback and lease handling.

## Source audit

| Existing authority | Core2 integration |
| --- | --- |
| [Book scope and plan](src/domain/text/bookPlaybackDomain.js), [shared executor](src/services/playback/textStructuredPlaybackSessionService.js) | The planner already owned bounded authored scope and Card Full selection. It now represents complete Sections and Turns as `full-unit` steps. The shared executor consumes the steps, expands failed Units in place, and retains the last actual step for transport. |
| [Core1 Body requests](src/domain/text/bookQaBodyAudioDomain.js), [Book binding and byte service](src/services/bookQaAudioSessionService.js), [staging digest verification](src/services/persistence/bookQaAudioStagingService.js) | Full Unit uses the same permitted ordered Split requests. Every selected input has matching native owner identity, committed binding and independently verified readable bytes. Cached output reuse also rechecks the inputs. |
| [Existing WAV authority](src/services/audio/textStructuredFullAudioExportService.js), [audio validation](src/services/audio/bookQaAudioBytes.js), [Listening ZIP selector](src/services/audio/bookNormalAudioService.js) | The existing Wave API accepts an optional mono runtime output mode. The accepted ZIP selector and persisted Full WAV paths retain their existing behavior. A duration projection from verified MP3 frames screens runtime inputs before decoding. |
| [Runtime media execution](src/services/playback/textStructuredAudioRuntimeService.js), [Now Playing](src/domain/playback/nowPlayingDomain.js), [Media Session](src/services/playback/mediaSessionLifecycleService.js) | The same HTML media player receives a leased object URL and applies the uniform rate. Unit source, actual timeline and registered Turn Speaker are reported from the playing runtime. Reader and player consume Unit-level precision. |
| [Heading planner](src/domain/text/bookQaHeadingAudioDomain.js) | Historical Custom Local allowed Global priority when no exact pin existed. The accepted Heading contract keeps the Global audio authority and contains no exemption from A4 source policy. The narrow Book correction makes Custom Local require the Global exact pin. Local First still uses Global priority and default-follow. TTS Only still bypasses playback requests. A focused regression covers all three modes. |

## Scope and fallback

| Full request | Planned behavior |
| --- | --- |
| Workspace or complete Card | Existing Full Card with its existing Full Card fallback. |
| Complete Section or Turn | One Full Unit per audible channel. |
| Direct Sentence, including one-shot EN/ID | Existing Split. |
| From Here at a complete starting Card with Card or Workspace boundary | Full Card. |
| From Here at a complete Unit within a partial Card or Unit boundary | Full Unit. |
| From Here partway through the starting Unit | Split for the selected suffix. Later complete Units within the partial Card use Full Unit. Later complete Cards use Full Card. |
| Requested Split | Existing authored Split queue and order. |

Blank channels are skipped according to authored content. Reader View does not enter the choice. For a Full Unit, Local First tries each applicable exact recording in priority order and uses compatible later entries when a preferred candidate is unreadable. Custom Local requires its exact pin at the applicable scope. Browser TTS Only bypasses composition and recorded playback. If any required input is unavailable, incompatible, corrupt, too large, or its Listening Speed differs, the current Unit/channel expands to Split. Each Sentence keeps the existing permitted local-to-Browser fallback. No Full Card-to-Full Unit cascade was added.

## Runtime bounds and cache

- One active Full Unit preparation per connection. Each candidate Unit uses at most 32 audible Split inputs, 16 MiB of encoded inputs, and 120 seconds of verified MP3 frames. The browser decoder rechecks decoded duration. Runtime output is 48 kHz mono PCM16 with an 11,520,044-byte maximum WAV reservation. Stereo runtime inputs are downmixed. The existing Listening ZIP selector still uses the stored 1× rule and its accepted output behavior.
- The runtime cache retains up to eight WAVs and 32 MiB per connection, counting retained Blobs, retired leased entries and in-flight output reservations. Decoding also uses temporary browser-managed memory within the input and duration fences. Eviction goes from least recently used unleased entries. If capacity is unavailable, the current session can use Split.
- The cache key is the algorithm marker `book-unit-mono-pcm16-48000-v1`, Workspace/Card/Unit UIDs, channel and ordered Sentence UIDs, RFs and binary proofs. Exact content and compatibility enter via the existing RFs. Listening Speed stays outside the key. A speed-only edit can reuse the WAV when all selected input proofs still match.
- The media owner acquires a lease immediately before playback. Pause retains the lease. Natural settlement, Stop, replacement or failure releases it. At the last release the object URL is revoked. An invalidated active or paused asset still counts toward the cache budget until its lease settles. No blob or key is persisted.

## Authority and transport

Stop and navigation abort the pending Unit work. The same playback token, current view stamp and owner settings must still match when a Unit begins or uses fallback. The read path fences the native snapshot, committed-byte coverage revision and connection lifetime before and after asynchronous work. Refresh invalidates pending/retained cache entries while protecting media leases. A settings or Workspace change during pending work discards that result. An already started Unit retains its audible owner through passive browsing. Before a subsequent Unit attempt, the executor rechecks the session's captured settings. Superseded results cannot start local or Browser fallback.

Continue replays the retained actual Unit/channel/pass under the approved step semantics. After a Split fallback, it resumes the actual Sentence suffix. Restart returns to the original plan start. Next/Previous navigate the existing logical playback groups. They do not invent Sentence navigation inside the WAV. Repeat and frozen Card shuffle use the existing plan. Unit fallback consumes the planned entry edge once and then applies ordinary Split edges. Same-Unit bilingual transitions use channel delay, while Unit and Card changes use their established precedence. There are no inserted Sentence delays inside a composed WAV.

Actual Unit playback publishes `precision: 'unit'`, `actualRepresentation: 'full-unit'`, `source: 'unit-composition'`, the real channel, duration and rate, and authored Workspace/Card/Unit identity. A Turn includes its registered Speaker. Composite profile evidence retains the distinct exact input profiles. When more than one profile is present, the player displays a composite source instead of assigning a single actual voice. Readers receive Unit scope with a null Segment cursor. The same WAV drives the media timeline and native Media Session metadata.

## Verification

The recovered build on final source passed the focused Node matrix and the actual Core2 browser run. The browser read a 55,340-byte PCM16 WAV with one channel at 48 kHz, measured its duration at 0.576 seconds, and played it at 0.9× with Unit precision. It observed four input decodes and zero new decodes after the saved speed changed to 1.2×. The ID channel played at 1×. Paused ownership held the URL through Refresh, Stop released it, and the committed audio and Full Card metadata snapshot stayed identical. The delayed native decoder checks covered Stop, replacement, a profile change, a Workspace switch, and Refresh. The current-session forced decode failure played Split. Gated Legacy started without the paused Unit's player or Media Session.

Final commands, test counts, exit codes, identities and digest evidence are recorded in the [machine-readable evidence](artifacts/a4-core2-book-qa-evidence.json). The runtime probe uses deterministic MP3 fixture audio and controlled Browser TTS. It exercises actual browser decode, PCM output, HTML media playback and the isolated persistence boundary. Live Edge and physical-device acceptance are not confirmed.

| Command | Result | Exit |
| --- | --- | --- |
| `node --test` across Core2, Core1, Body, Heading, Portable, HF1 session, A3, A3-G, P15 data management and native Reset audits | 55 runner entries passed, including ten Core2 tests. | 0 |
| `node scripts/audit-book-qa-a1a-browser.mjs` with `BOOK_QA_A4_CORE2_AUDIT=1` | 16 named groups passed, including seven Core2 groups. 18 input RFs were checked against the committed fixture digests. | 0 |
| Same browser harness on port 5173 with Body, Heading, Portable, A3, A3-G and Core1 flags | 59 named groups passed. Includes Full Paragraph and Full Conversation, HF1 automatic coverage, prior Core1, JSON recovery, Portable v3 and Listening ZIP, gated Legacy, Table and normal-app Legacy playback, and canonical v1 isolation. | 0 |
| `npm.cmd run build` followed by `npm.cmd run build:uat` with `VITE_ENABLE_TEXT_UAT=true` for UAT | Both final bundles built sequentially. Existing browser-data, Swiper CSS nesting and chunk-size warnings remain. | 0 / 0 |
| `node scripts/audit-text-uat-release.mjs` | Two release-audit groups passed. | 0 |
| `git diff --check` and scoped ESLint comparison against starting HEAD | Diff clean. Seventeen application files checked. Both versions had 126 errors and 64 warnings with zero new diagnostics. | 0 / 0 |

## Recovery disposition

The interrupted run left the implementation, probes and draft reports in the worktree. The remaining work was to verify the surviving fixes and finish the gate records. One probe previously stopped because an unmatched priority entry hid a later bound-byte `corrupt` result. The surviving selector correction gives the failed byte proof precedence when reporting unavailable inputs. The combined regression had also counted earlier Table storage events against a later Book scope. The surviving harness correction measures the Book interval and still checks canonical sentinels, storage authority, deletion and provider access. Final builds and tests were rerun on the recovered source. [Recovery checkpoint](A4_Core2_Recovery_Checkpoint.md)

## Changed-file manifest

| Area | Exact paths |
| --- | --- |
| Planner and playback authority | `src/domain/text/bookPlaybackDomain.js`, `src/domain/text/bookQaHeadingAudioDomain.js`, `src/services/playback/textStructuredPlaybackSessionService.js`, `src/App.jsx`, `src/services/audio/audioPlaybackSideEffectService.js` |
| Verification, WAV and cache | `src/services/bookQaAudioSessionService.js`, `src/services/bookQaSessionService.js`, `src/services/audio/bookQaAudioBytes.js`, `src/services/audio/bookQaUnitCompositionCache.js`, `src/services/audio/bookQaUnitPlaybackService.js`, `src/services/audio/textStructuredFullAudioExportService.js` |
| Now Playing, Media Session and Reader | `src/domain/playback/nowPlayingDomain.js`, `src/domain/playback/globalPlayerPresentationDomain.js`, `src/services/playback/mediaSessionLifecycleService.js`, `src/domain/text/textCardPresentationCursorDomain.js`, `src/components/text/TextStructuredPlayer.jsx`, `src/components/text/presentation/SharedParagraphCardReader.jsx` |
| Focused audits | `scripts/audit-book-qa-a1a-browser.mjs`, `scripts/audit-book-qa-a3g.mjs`, `scripts/audit-book-qa-a4-core2.mjs`, `scripts/fixtures/book-qa/a4-core2-browser-probe.js`, `scripts/fixtures/book-qa/check-a4-core2-browser.mjs` |
| Reports and evidence | `A4_Core2_Full_Unit_Runtime_Playback_Report.md`, `A4_Core2_Runtime_API_Handoff.md`, `A4_Core2_Recovery_Checkpoint.md`, `artifacts/a4-core2-book-qa-evidence.json` |
| Living records | `A1a_Book_QA_Persistence_Capability_Ledger.md`, `ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md` |

## Protected boundaries and next gate

Schema v1 canonical Text, isolated schema v2 Book QA, existing store layout, RF/FULL algorithms, Portable v3 paths, trusted Full Conversation, and committed binary proofs remain in place. The Unit path adds no persistent recording, schema upgrade, transfer asset, write authority, automatic synthesis, deletion, or dependency. Tests use disposable databases. Table, normal-app Legacy and gated live Legacy retain their existing boundaries. The worktree remains uncommitted for owner-controlled review.

The [runtime API handoff](A4_Core2_Runtime_API_Handoff.md) documents scoped runtime eligibility and the existing ZIP projection. A conditional Core3 is still useful for a shared Generate Missing plan spanning EN/ID, Headings and ordered Conversation Full prerequisites. The runtime eligibility API itself needs no second implementation. Core3 requires separate authorization. A4-UI remains unstarted. Core2 independent review is **NOT CONFIRMED**. Canonical v2 and production remain **NO-GO**.

**GO for independent Core2 review.** Core2 engineering is **PASS** in isolated Book QA. Integrated owner acceptance remains pending.
