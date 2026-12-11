# ProLingo V6 — R1-B3 Playback Granularity & Adaptive Reading

**Owner design decision:** 2026-12-11  
**Branch:** `v6-beta`  
**Reference implementation:** `e45f5f71d52333813c0c61875463436027d8cac4` (R1-B)  
**Status:** DESIGN LOCKED; implementation not started. Complete outstanding R1-B Owner UAT before proceeding through R1-B2 and R1-B3. This is a narrowly authorized design exception to the Book UI Freeze, not a general redesign or an authorization to deploy/release. Execute milestones only at their applicable gates.

## 1. Why R1 was interrupted

During R1-B restore UAT, Owner successfully played Split and Full recordings from the recovered A Journey to London / Aku Laa library (R1B-03 PASS). Full Card ID playback highlighted multiple Sections simultaneously, while the Reader still presented each Section with its own translation. The audio order was whole Card EN then whole Card ID, but the visible bilingual grouping suggested EN Section 1 / ID Section 1 / EN Section 2 / ID Section 2. That mismatch made following playback confusing.

The established Split Sentence experience is accepted. Earlier Book work concentrated on Split, while Full capabilities were mostly selected implicitly by the action scope. The Owner wants both representations to be equally coherent, with explicit levels and independent language display, playback and translation visibility. Discussion intentionally interrupted R1-B rollback UAT; it does not invalidate accepted recovery or playback results. R1B-04 and R1B-05 remain open.

## 2. Source evidence and technical starting point

The existing implementation is not starting from zero. See [A4-Core2 Full Unit Runtime Playback Report](../milestones/book/A4/A4_Core2_Full_Unit_Runtime_Playback_Report.md), [planner](../../src/domain/text/bookPlaybackDomain.js), [Unit runtime composition](../../src/services/audio/bookQaUnitPlaybackService.js), [cache](../../src/services/audio/bookQaUnitCompositionCache.js) and [WAV authority](../../src/services/audio/textStructuredFullAudioExportService.js).

At the reference revision:
- The planner builds Full Card steps for complete document/card scope, Full Unit steps for complete selected Sections/Turns in unit/from-here scope, and Split for incomplete starting units/direct Sentence requests. Full Unit therefore already exists; the principal gap is explicit level selection across Play All, Play Card and other permitted actions.
- Full Unit runtime selects authorized, verified Split recordings in authored order, with actual binding/byte proofs, applicable voice and rate policies and preset priority. It composes a temporary 48 kHz mono PCM16 WAV, with input/duration/resource checks, a connection-local cache, leased object URLs, cancellation and ownership safeguards. No Unit blob/cache key is persisted. Existing Card recordings and Listening ZIP selection retain their own contracts.
- Existing runtime bounds: at most 32 audible Split inputs per Unit per A4 report, 16 MiB encoded input, 120 seconds, approximately 11.52 MB maximum output reservation; cache up to 8 WAVs/32 MiB per connection. Confirm effective current constants when implementing, rather than silently raising limits.
- A4 report documents actual Unit identity/precision, channel, registered Turn speaker, actual/composite voice provenance, MediaSession, resume and truthful fallback. Unequal rates, missing/incompatible/corrupt audio, policy precedence or resource limits can prevent composition; existing fallback expands to Split, subject to source policy. Browser TTS-only bypasses local composition.
- Earlier browser/Node verification used deterministic fixture audio, not proof of all current production-path, provider, physical-device or newly proposed level combinations. Reverify narrowly against current integration, especially preset and fallback paths.
- Do not infer native Full Unit files, continuous provider prosody, accurate intra-Card timing, or readiness merely from a Full request. Do not silently downgrade fidelity or mislabel actual audio. A native Full Card recording without verified Unit timestamps cannot safely produce Unit-accurate highlight.

**Architecture preference:** reuse the accepted composition/recording services and actual audio identity. No demonstrated need for new persistent audio type or DB schema migration. Codex must determine the least invasive implementation and report any real schema/persistent-storage requirement before undertaking it. Preserve all existing bytes, IDs, revisions, profiles, ownership and recovery semantics.

## 3. Shared vocabulary and independent settings

Hierarchy: Book (FULL VIEW) > Card (Paragraph or Conversation) > Unit (Section for Paragraph, Turn for Conversation) > Sentence/Segment. Mixed resolves Unit by actual Card type. Reader FULL/CARD/FOCUS/SEGMENT and Full Structured/Full Clear are existing navigation/presentation views, not audio representations. No whole-Book atomic Full playback level. Play All sequences permitted groups.

User-facing settings should follow three tiers, with a single canonical state shared by complete settings and Quick Audio/Reader shortcuts:

1. **Language:** independent Display Language and Playback Language, each EN / ID / EN→ID / ID→EN. Preserve existing cross-language behavior: EN display with ID audio, bilingual display with EN-only audio, or monolingual display with bilingual audio are valid. Display order determines primary/secondary visible language; audio order does not automatically swap layout. Selecting display language must never silently change audio language, or vice versa.
2. **Representation & Playback Level:** Split or Full, with level-dependent playback grouping, controls and truthful highlight. Defaults: application Split; Split Sentence; Full Unit. Preserve a valid saved choice and existing legacy Full semantics (Full Card) when mapping old preferences, unless Owner explicitly selects otherwise.
3. **Translation Presentation:** Reading Style and Translation Visibility for bilingual display. Hidden / Active scope / Always Show govern visibility of the secondary language only, not whether translated audio plays. Monolingual display has no automatic bilingual presentation; preserve saved bilingual settings when temporarily switching to single-language display. Keep the existing accepted primary-language ordering/heading controls and other Reader behaviors.

Do not add another redundant Show Translation toggle, Translation Level selector, new representation names, or a new Reader View. Existing settings may be reorganized into a coherent panel; existing Workspace, Data, Audio Control Center and Reader surfaces must not be broadly redesigned. UI placement/compactness and responsive details are implementation/design work, not permission to change unrelated workflows.

## 4. Representation and level: five valid combinations

| Representation | Playback Level | Audio granularity | Bilingual channel grouping (EN→ID example) |
| --- | --- | --- | --- |
| Split | Sentence (default) | Individual Sentence | EN S1, ID S1, EN S2, ID S2 ... |
| Split | Unit | Individual Sentence | All EN Sentences of Unit 1, all ID Sentences of Unit 1, then Unit 2 |
| Split | Card | Individual Sentence | All EN Sentences of Card, then all ID Sentences of Card |
| Full | Unit (default) | Complete Section or Turn per channel | Full EN Unit 1, Full ID Unit 1, then Full EN/ID Unit 2 |
| Full | Card | Complete Paragraph/Conversation Card per channel | Full EN Card (all Units), then Full ID Card (all Units) |

ID→EN reverses channel order at the selected level, not authored content order. EN/ID-only use only the selected audio channel; Split levels ordinarily have the same Sentence sequence in single-language playback, but different logical controls/group boundaries. Full Unit vs Full Card can differ even with one language when multiple Units exist. A single-Unit Card may have the same coverage at both Full levels; do not assume identical audio bytes, pauses, profiles or prosody. Multi-Turn Conversation is a useful discriminator; do not impose new content-validation restrictions on single-Turn data.

Example with two Sections containing two Sentences each:
- Split Sentence: EN 1.1 → ID 1.1 → EN 1.2 → ID 1.2 → EN 2.1 → ID 2.1 → EN 2.2 → ID 2.2.
- Split Unit: EN 1.1 → EN 1.2 → ID 1.1 → ID 1.2 → EN 2.1 → EN 2.2 → ID 2.1 → ID 2.2.
- Split Card: EN 1.1 → EN 1.2 → EN 2.1 → EN 2.2 → ID 1.1 → ID 1.2 → ID 2.1 → ID 2.2.
- Full Unit: EN [1.1+1.2] → ID [1.1+1.2] → EN [2.1+2.2] → ID [2.1+2.2].
- Full Card: EN [1.1+1.2+2.1+2.2] → ID [1.1+1.2+2.1+2.2].

Split audio stays granular even in Unit/Card grouping. Full Unit serves coherent understanding with translations between Units; Full Card serves uninterrupted story/dialogue listening before its translation, preserving actual speaker assignments. Full is not a replacement for Split. Both remain useful for future Memory Mode (not in scope).

## 5. Controls and runtime state

| Control | Split Sentence | Split Unit | Split Card | Full Unit | Full Card |
| --- | --- | --- | --- | --- | --- |
| Play All | Yes | Yes | Yes | Yes | Yes |
| Play Card | Yes | Yes | Yes | Yes | Yes |
| Play Unit | Yes | Yes | Disabled | Yes | Disabled |
| Play Selected Sentence | Yes | Disabled | Disabled | Disabled | Disabled |
| Tap to Play | Sentence | Unit | Disabled | Unit* | Disabled |
| Logical Next/Previous | Sentence | Unit | Card | Unit | Card |
| Actual highlight precision | Sentence | Sentence | Sentence | Unit | Card** |

* Full Contextual Sentence tap is lookup only, never playback. Explicit permitted Unit/Card controls remain. Split Contextual retains its accepted lookup behavior subject to the level-specific playback locks.
** Card may expose verified intra-Card Unit timing only when trustworthy; otherwise truthful Card-level highlight. No duration guessing or fabricated Sentence/Unit cursor.

A button's target scope is separate from the configured grouping. Play Card in Full Unit means sequence all eligible Units within that Card, not silently revert to Full Card. Play All uses configured level across Cards. Disabled interactions must be genuinely guarded, not just visually grey. Apply equivalent rules to shortcuts, Start From Here, transport, selection/focus and native MediaSession where applicable; map existing semantics before changing them. Do not silently invent a partial Full Card from a Sentence. Preserve applicable headings, Title/Heading Read/Show policies, blank-channel skipping, repeat/custom count, delay, rate, shuffle, pause/resume, seeking, interruption, ownership across navigation and late-callback protections. Logical navigation/repeat grouping must be consistent with selected level; preserve existing accepted default behavior and confirm any ambiguous existing repeat semantics with evidence.

Playback progress and actual precision come from actual runtime, not UI preferences. For fallback, honor authorized profile/source priority, preserve selected channel-group order and show actual Split/Full, target, voice/source and precision. No hidden reordering of the bilingual sequence during a Unit fallback. Global Player and Reader agree on real Card/Unit/Sentence and speaker, including when audible language is hidden. Keep displayed primary/secondary order stable; use structural active marker when actual audible text is not visible rather than falsely highlight a different-language text as spoken.

## 6. Reading Style compatibility and behavior

| Reading Style | Split Sentence | Split Unit | Split Card | Full Unit | Full Card |
| --- | --- | --- | --- | --- | --- |
| Separated | Existing | Existing | Existing | Unit grouping | Card grouping |
| Interlinear | Existing | Existing | Existing | Unavailable | Unavailable |
| Notebook | Existing | Existing | Existing | Supported | Unavailable |
| Contextual | Existing | Existing | Existing | Mixed Unit | Mixed Card |

**Owner correction:** Notebook is appropriate for Full Unit, not Full Card. Interlinear is Split-only. Earlier contradictory draft proposals are superseded.

Split styles retain accepted designs and behavior regardless of language grouping; only level-dependent controls and visibility adapt. Full Unit Separated places primary Unit followed by corresponding secondary Unit; Full Card Separated places all primary Units of a Card together, followed by all secondary Units of that Card, preserving Section/Turn labels and speaker identity. Do not place individual translations between primary Units in Full Card. No concatenation of whole Book EN followed by whole Book ID.

Full Contextual is the only deliberately custom style: Separated (Unit or Card according to level) plus existing Sentence-level contextual lookup. The UI can keep the name Contextual, not a fifth style. Tap a Sentence to inspect its corresponding meaning in the contextual surface without starting/restarting/stopping playback, changing the owner/target, or permanently altering visibility. The actual Full audio remains continuous. This lookup is manual, not automatic Active Sentence visibility. Existing Contextual Split is not replaced; preserve its accepted interaction semantics subject to playback locks. Full Contextual is proposed default for new Full settings; Split retains established default. Unsupported choices are unavailable and resolve to a valid remembered/default choice; do not permanently lose preferences when changing modes.

## 7. Translation Visibility

| Option | Any Split level | Full Unit | Full Card |
| --- | --- | --- | --- |
| Hidden | Yes | Yes | Yes |
| Active Sentence | Yes | No | No |
| Active Unit | Yes | Yes | No in initial contract |
| Active Card | Yes | Yes | Yes |
| Always Show (default) | Yes | Yes | Yes |

Visibility governs how much secondary-language text is automatically shown, NOT grouping of playback, audio source, channel order, or primary text. All Split levels can follow Sentence/Unit/Card because actual Sentence identity is available. Full Unit follows Unit, Full Card follows Card; do not enable narrower automatic scope based on guessed timing. A future verified Unit timing capability can be proposed separately, not silently expand this matrix. Manual contextual lookup is independent, including Hidden in bilingual Contextual mode.

- Hidden: no automatic secondary text, even during ID audio with EN→ID playback. Audio remains audible as configured.
- Active Sentence: only secondary text for current Sentence; not allowed for Full even if Split fallback occurs.
- Active Unit: show all secondary text in active Section/Turn, retaining it across its Sentence/channel steps.
- Active Card: show all secondary text in active Card, retaining it across its Units and both channels.
- Always Show: all translations in the visible Reader scope from the outset, respecting Reading Style and representation grouping; NOT a fourth hierarchy level or a whole-Book bilingual block.
- Example: Split Card + Active Sentence plays all EN Sentences then all ID Sentences while secondary text follows the actual active Sentence. Keep layout order fixed to Display Language, even when playback order differs.
- Proposed state rule accepted in design review: Idle/Stop no automatic active-only translation; Pause retains last scope; Waiting/delay retains relevant scope without flicker; Playing tracks actual identity. Always Show remains visible, Hidden remains hidden; manual lookup is independent. Verify no disruptive reflow/scroll jump or incorrect cross-Book reveal.

## 8. Implementation scope, sequence and preservation

R1-B3-A: map existing planner, actual execution, preferences, control routing, repeat/navigation and fallback. Implement five combinations with shared state and tests, reusing current Unit/Card audio services. Preserve old semantics for Split Sentence and old saved Full Card.
R1-B3-B: adaptive settings and Reader presentation, compatibility matrix, visibility and Contextual Full. Codex owns logic/state; Neon may refine the settings UI and scoped visuals during authorized polish. No redesign of established Reader toolbar/views, Workspace management, unrelated Audio Control Center, database tools or Table/Legacy.
R1-B3-C: integrated source/preset/coverage/persistence/transfer compatibility and focused verification, including Global Player and real runtime ownership. Prefer a single combined Owner UAT rather than repeated full audits/hotfix cycles.

Protect existing Voice Profiles, Local First, Custom Local, Browser TTS-only, applicable preset/Combination and fallback policies; download/generation and coverage semantics, verified recordings and Full Card artifacts; Portable/Package/Listening ZIP; exact Book backup/restore and rollback; original data and preference envelopes. New preference fields should be backward-compatible and participate in established scoped backup semantics where appropriate. No forced download/regeneration, no new provider calls merely to migrate settings, no schema bump or persistent Full Unit files without demonstrated necessity and separate approval. Inspect export/coverage semantics and describe supported behavior truthfully, not silently relabeling stored audio. Preserve Table and Legacy boundaries, release version, canonical routing and safety archives. No new AI engine, Memory Mode or Legacy development.

## 9. Acceptance evidence (targeted, not exhaustive manual repetition)

Automate the compatibility/ordering matrix for five combinations and four independent display/audio language choices (including crossed choices), permitted and prohibited controls, each compatible style and visibility, invalid/legacy preference normalization and persistence. Use authored Paragraph with one Section and another with multiple Sections; multi-Turn multi-Speaker Conversation; Mixed; blank channels; multiple Cards for Active Card vs Always. Verify both language directions and single-language playback. Exercise Full Unit composition and source policy with eligible/missing/corrupt/incompatible recordings, cache limits, truthful fallback and cancellation. Verify voice/speaker metadata, actual precision, hidden audio, manual lookup without playback disturbance, navigation/repeat/delay/pause/stop, passive browsing, cross-Book identity, mobile scroll/layout, and compatibility with representative backup/restore and transfers. Reuse earlier evidence where applicable; do not rerun unrelated audits. Test with existing recordings or deterministic fixtures; no unnecessary paid synthesis. Physical-device/provider/large-library qualification remains R2 unless a specific blocker demands earlier verification.

Owner combined UAT: compare Split Sentence vs Split Unit/Card with bilingual channels; Full Unit vs Full Card on multi-Unit Paragraph and multi-Turn Conversation; crossed display/playback and hidden translation audio; Active Sentence/Unit/Card/Always; Contextual Full lookup while playing; control locks and actual Global Player/Reader highlight. No new data or recording loss. Report exact commit, changed scope, evidence, remaining limitations and GO/NO-GO. Implementation and release require their respective gates; design documentation alone is not functional verification.
