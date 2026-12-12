# ProLingo V6 — R1-B3 Playback Granularity & Adaptive Reading

**Owner design decision:** 2026-12-11  
**Branch:** `v6-beta`  
**Reference implementation:** `e45f5f71d52333813c0c61875463436027d8cac4` (R1-B)  
**Status:** R1-B3-HF2 refines Contextual interaction before R1-C. Consolidate any remaining Owner findings after R1-C. Full Owner UAT, including Focus and Segment, is scheduled for R2 after Neon. R1-C has closed. The [Pre-Stable Release Contract](PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md) records the active stage. [Implementation evidence and UAT](../milestones/book/R1/PROLINGO_V6_R1_B3_ADAPTIVE_READING.md#r1-b3-hf2)

## 1. Why R1 was interrupted

During R1-B restore UAT, Owner successfully played Split and Full recordings from the recovered A Journey to London / Aku Laa library (R1B-03 PASS). Full Card ID playback highlighted multiple Sections simultaneously, while the Reader still presented each Section with its own translation. The audio order was whole Card EN then whole Card ID, but the visible bilingual grouping suggested EN Section 1 / ID Section 1 / EN Section 2 / ID Section 2. That mismatch made following playback confusing.

The established Split Sentence experience is accepted. Earlier Book work concentrated on Split, while Full capabilities were mostly selected implicitly by the action scope. The Owner wants both representations to be equally coherent, with explicit levels and independent language display, playback and translation visibility. The Owner subsequently passed R1B-04 rollback and R1B-05 integration, closing R1-B with PASS 5/5.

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
3. **Translation Presentation:** Reading Style and Translation Visibility for bilingual display. Active scope and Always Show govern visibility of the secondary language only, not whether translated audio plays. Monolingual display has no automatic bilingual presentation; preserve saved bilingual settings when temporarily switching to single-language display. Keep the existing accepted primary-language ordering/heading controls and other Reader behaviors.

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
| Tap to Play outside Contextual | Sentence | Unit | Disabled | Unit | Disabled |
| Logical Next/Previous | Sentence | Unit | Card | Unit | Card |
| Actual highlight precision | Sentence | Sentence | Sentence | Unit | Card** |

In Contextual, Tap to Play remains available only at Split Sentence. Tapping the same direct Sentence/channel toggles that target, and tapping another Sentence replaces it. Split Contextual text clicks look up translations while idle or paused. Full Contextual text clicks can also look up translations during playback. A second tap on the same text closes a manual lookup. These lookup actions leave the audio owner unchanged. Explicit permitted Unit/Card actions remain.
** Card may expose verified intra-Card Unit timing only when trustworthy; otherwise truthful Card-level highlight. No duration guessing or fabricated Sentence/Unit cursor.

A button's target scope is separate from the configured grouping. Play Card in Full Unit means sequence all eligible Units within that Card, not silently revert to Full Card. Play All uses configured level across Cards. Disabled interactions must be genuinely guarded, not just visually grey. Apply equivalent rules to shortcuts, Start From Here, transport, selection/focus and native MediaSession where applicable; map existing semantics before changing them. Do not silently invent a partial Full Card from a Sentence. Preserve applicable headings, Title/Heading Read/Show policies, blank-channel skipping, repeat/custom count, delay, rate, shuffle, pause/resume, seeking, interruption, ownership across navigation and late-callback protections. Logical navigation/repeat grouping must be consistent with selected level; preserve existing accepted default behavior and confirm any ambiguous existing repeat semantics with evidence.

Playback progress and actual precision come from actual runtime, not UI preferences. For fallback, honor authorized profile/source priority, preserve selected channel-group order and show actual Split/Full, target, voice/source and precision. No hidden reordering of the bilingual sequence during a Unit fallback. Global Player and Reader agree on real Card/Unit/Sentence and speaker, including when audible language is hidden. Keep displayed primary/secondary order stable; use structural active marker when actual audible text is not visible rather than falsely highlight a different-language text as spoken.

## 6. Reading Style compatibility and behavior

| Reading Style | Split Sentence | Split Unit | Split Card | Full Unit | Full Card |
| --- | --- | --- | --- | --- | --- |
| Separated | Existing | Existing | Existing | Unit grouping | Card grouping |
| Interlinear | Existing | Existing | Existing | Unavailable | Unavailable |
| Notebook | Existing | Existing | Existing | Supported | Unavailable |
| Contextual | Original Sentence reveal | Grouped Unit + automatic Sentence lookup | Grouped Unit + automatic Sentence lookup | Grouped Unit + manual lookup | Grouped Card + manual lookup |

**Owner correction:** Notebook is appropriate for Full Unit, not Full Card. Interlinear is Split-only. Earlier contradictory draft proposals are superseded.

Split styles retain accepted designs and behavior regardless of language grouping; only level-dependent controls and visibility adapt. Full Unit Separated places primary Unit followed by corresponding secondary Unit; Full Card Separated places all primary Units of a Card together, followed by all secondary Units of that Card, preserving Section/Turn labels and speaker identity. Do not place individual translations between primary Units in Full Card. No concatenation of whole Book EN followed by whole Book ID.

Split Sentence keeps the original Contextual stream and automatically reveals the current Sentence's translation during bilingual playback. Translation Visibility is temporarily locked to Active Sentence without writing over the saved choice. Split Unit and Split Card both place the primary and secondary text together within each Unit. Their playback grouping stays distinct. All Split Contextual modes use a single lookup target. During playback it follows the actual audible Sentence, including after Resume. Pause allows manual lookup, and Stop clears the automatic lookup. In Split Unit/Card the lookup reverses language when the audible channel changes. Full Unit and Full Card retain their respective Unit and Card layouts and use optional manual lookup from either EN or ID, including during playback and Split fallback. Tapping the same text closes its manual lookup. Tapping the other language looks up the counterpart. Grouped lookups use the existing in-flow callout. The Inline setting places that callout below the Unit to keep the separated language blocks intact. Full Contextual remains the default for new Full settings.

## 7. Translation Visibility

| Option | Any Split level | Full Unit | Full Card |
| --- | --- | --- | --- |
| Active Sentence | Yes | No | No |
| Active Unit | Yes | Yes | No |
| Active Card | Yes | Yes | Yes |
| Always Show (default) | Yes | Yes | Yes |

Visibility governs how much secondary-language text is automatically shown, NOT grouping of playback, audio source, channel order, or primary text. All Split levels can follow Sentence/Unit/Card because actual Sentence identity is available. Full Unit follows Unit, Full Card follows Card; do not enable narrower automatic scope based on guessed timing. A future verified Unit timing capability can be proposed separately, not silently expand this matrix. Manual contextual lookup is independent. Choose monolingual Display Language to read one language. Existing Hidden values still load and resolve to Always Show when bilingual display is selected.

- Suppressed secondary blocks collapse completely, including their margins, padding and separators. Audio remains audible as configured.
- Active Sentence: only secondary text for current Sentence; not allowed for Full even if Split fallback occurs.
- Active Unit: show all secondary text in active Section/Turn, retaining it across its Sentence/channel steps.
- Active Card: show all secondary text in active Card, retaining it across its Units and both channels.
- Always Show: all translations in the visible Reader scope from the outset, respecting Reading Style and representation grouping; NOT a fourth hierarchy level or a whole-Book bilingual block.
- Example: Split Card + Active Sentence plays all EN Sentences then all ID Sentences while secondary text follows the actual active Sentence. Keep layout order fixed to Display Language, even when playback order differs.
- Idle and Stop clear automatic active-only translation. Pause and delays retain the last evidenced scope. Playing follows actual identity. Always Show remains visible, and manual lookup stays independent.

## 8. Structural focus and applicable views

Use the existing blue EN and purple ID text treatments. Unit grouping emphasizes the current Unit rail and its visible title or replacement label. Card grouping emphasizes the Unit rails throughout the active Card without individually emphasizing their labels. Full Unit adds no highlight box. A Full Card render highlights the actual channel at Card precision. Split fallbacks keep their actual Sentence precision.

Segment supports Split only. Selecting Full while in Segment temporarily uses Focus on the same authored Card and Unit. The saved Segment choice is available again on returning to Split. Full, Card and Focus retain their existing layouts.

## 9. Implementation scope, sequence and preservation

R1-B3-A: map existing planner, actual execution, preferences, control routing, repeat/navigation and fallback. Implement five combinations with shared state and tests, reusing current Unit/Card audio services. Preserve old semantics for Split Sentence and old saved Full Card.
R1-B3-B: adaptive settings and Reader presentation, compatibility matrix, visibility and Contextual Full. Codex owns logic/state; Neon may refine the settings UI and scoped visuals during authorized polish. No redesign of established Reader toolbar/views, Workspace management, unrelated Audio Control Center, database tools or Table/Legacy.
R1-B3-C: integrated source/preset/coverage/persistence/transfer compatibility and focused verification, including Global Player and real runtime ownership. Prefer a single combined Owner UAT rather than repeated full audits/hotfix cycles.

Protect existing Voice Profiles, Local First, Custom Local, Browser TTS-only, applicable preset/Combination and fallback policies; download/generation and coverage semantics, verified recordings and Full Card artifacts; Portable/Package/Listening ZIP; exact Book backup/restore and rollback; original data and preference envelopes. New preference fields should be backward-compatible and participate in established scoped backup semantics where appropriate. No forced download/regeneration, no new provider calls merely to migrate settings, no schema bump or persistent Full Unit files without demonstrated necessity and separate approval. Inspect export/coverage semantics and describe supported behavior truthfully, not silently relabeling stored audio. Preserve Table and Legacy boundaries, release version, canonical routing and safety archives. No new AI engine, Memory Mode or Legacy development.

## 10. Acceptance evidence (targeted, not exhaustive manual repetition)

Automate the compatibility/ordering matrix for five combinations and four independent display/audio language choices (including crossed choices), permitted and prohibited controls, each compatible style and visibility, invalid/legacy preference normalization and persistence. Use authored Paragraph with one Section and another with multiple Sections; multi-Turn multi-Speaker Conversation; Mixed; blank channels; multiple Cards for Active Card vs Always. Verify both language directions and single-language playback. Exercise Full Unit composition and source policy with eligible/missing/corrupt/incompatible recordings, cache limits, truthful fallback and cancellation. Verify voice/speaker metadata, actual precision, hidden audio, manual lookup without playback disturbance, navigation/repeat/delay/pause/stop, passive browsing, cross-Book identity, mobile scroll/layout, and compatibility with representative backup/restore and transfers. Reuse earlier evidence where applicable; do not rerun unrelated audits. Test with existing recordings or deterministic fixtures; no unnecessary paid synthesis. Physical-device/provider/large-library qualification remains R2 unless a specific blocker demands earlier verification.

Owner combined UAT in R2 after Neon: compare Split Sentence vs Split Unit/Card with bilingual channels; Full Unit vs Full Card on multi-Unit Paragraph and multi-Turn Conversation; crossed display/playback and hidden translation audio; Active Sentence/Unit/Card/Always; Contextual Full lookup while playing; control locks and actual Global Player/Reader highlight. No new data or recording loss. Report exact commit, changed scope, evidence, remaining limitations and GO/NO-GO. Implementation and release require their respective gates; design documentation alone is not functional verification.
