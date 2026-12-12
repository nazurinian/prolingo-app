# ProLingo V6 R1-B3 Playback Granularity and Adaptive Reading

**GO for one combined Owner UAT.** Local application work begins at the accepted R1-B2 checkpoint `47774f6745801cd67d80f519a581644dd21540af`. R1-B and R1-B2 both passed Owner UAT 5/5. R1-B3 publication and R1-C remain gated. Worktree consolidation stays with R1-D.

## Implementation

- The Book planner resolves five combinations. Split retains individual Sentence sources at every level. Full Unit reuses the A4-Core2 verified Split-to-WAV runtime with its existing scope, byte checks, source priority, caps and URL leases. Full Card continues to use the existing Card resolver and artifacts. The command target and selected level are separate. Next and Previous use logical boundaries and respect the captured plan during fallback.
- One optional reading record travels with each Workspace's existing protected playback preferences and full Book backups. Existing preference envelopes and recordings remain readable without regeneration or a database version change. Fresh choices start at Split Sentence with Full Unit remembered. A legacy Full choice without a level maps to Full Card.
- Quick Audio exposes representation and level. Reader Player Settings and Audio Control Center share the same choices. Playback Language governs automatic sequences, while explicit EN or ID actions retain their one-channel scope. Per-action repeat, timing, shuffle and heading policies remain available. The existing Reader views and Full Structured and Full Clear controls remain in place.
- Display Language, Reading Style and Translation Visibility are independent of the running audio. Full Card groups the complete primary Card before its secondary version, and Full Unit groups both languages within each Unit. Contextual Full lookup and Active visibility stay independent. The Reader marks actual Card, Unit or Sentence precision, and Global Player labels the actual recording or fallback. Mid-session navigation and display edits do not replace the captured owner.

## Evidence

- The focused Node matrix checked all five modes, four playback choices and four display choices on authored Mixed Paragraph and Conversation content. It also checked control guards, group-aligned starts, transport, legacy and invalid preferences, and active translation scopes through pause and waiting. Selected A4-Core2 and preset tests passed for source priority, bad or unavailable bytes, cache bounds, fallback delay and cancellation.
- Disposable Edge used the normal production entry at `http://127.0.0.1:5195/`. In a three-Turn Conversation, English-first display stayed fixed while Browser TTS listed Indonesian first. Full Card kept the Indonesian group together, and Full Unit fallback used ID/EN per Turn. Contextual inspection kept the owned playback running. Pause and resume were observed with deterministic speech.
- The normal Book writer installed two synthetic verified Split bindings. Actual local playback composed them through A4-Core2, displayed the Full Section with English audio during Indonesian-only display, and stayed owned by the original Book during passive cross-Book navigation. A full backup and replacement preserved the reading preference, both bindings and 57,600 recording bytes. Portable export emitted two physical assets and two logical bindings. The narrow Reader and settings fit a 360 px viewport. The normal build, scoped lint and whitespace checks passed.
- The focused run reused accepted transfer and recovery evidence for unmodified paths. Browser speech was deterministic. Physical-device, external provider and background-media qualification remain with R2. Native Full Card assets lack verified intra-Card timing, so the Reader shows Card precision for that playback.

## Combined Owner UAT

Use a disposable profile at `http://127.0.0.1:5195/`. Use a multi-Section Paragraph and a Conversation with multiple speaker Turns. An existing approved copy or a disposable restore with recorded audio can exercise the local path.

1. Compare Split Sentence, Split Unit and Split Card with EN → ID. Confirm the expected language grouping and Previous and Next boundaries. Check that Unit and Sentence controls follow the selected level.
2. Compare Full Unit and Full Card on both authored types. Check Separated grouping, speaker and source labels, and actual Full or Split fallback. Confirm native Full Card audio highlights the Card without claiming precise Unit timing.
3. Cross EN-first display with ID-first playback. Try Hidden, Active Sentence, Active Unit, Active Card and Always Show where available. Listen while the audible language is hidden, pause between steps, and switch Books briefly to confirm the scope and owner stay correct.
4. In Full Contextual, inspect an individual translation during playback. Confirm the session continues and audio stays on the same target. On narrow width, check Quick Audio and the Reader Player Settings remain reachable.
5. Reopen the Book and confirm the choices persist. Keep existing recording and transfer workflows in place. [Updated Book audio guide](../../../user/book-audio.md)

## R1-B3-HF1

**Technical GO for R1-C after Owner authorization.** Full Owner UAT remains scheduled for R2 after Neon. The original UAT checklist above records the pre-HF1 baseline. Use the current contract for Contextual, visibility and compatible Reader views.

HF1 keeps Split Sentence Contextual in the original stream and reveals the audible Sentence's translation automatically. Its temporary visibility lock preserves the saved choice. Grouped Split follows the actual Sentence in both directions. Grouped Full supports manual lookup from either language. Text lookup in grouped Contextual leaves playback running. Suppressed translation blocks do not render. Older Hidden values keep loading and resolve to Always Show in bilingual display.

Existing blue EN and purple ID treatments show the playback cursor's actual precision. Unit grouping emphasizes the rail and visible label. Card grouping emphasizes the Card's Unit rails. Full Unit uses the existing label and rail instead of a second highlight box. Choosing Full while in Segment gives Focus the same per-Card selection and makes Segment available again on return to Split.

### Focused evidence

- Adaptive-reading checks passed 6/6, including the 80 display and playback combinations, control guards, legacy preferences, translation scopes and the Full view fallback. The normal build, scoped lint and whitespace checks passed.
- Disposable Edge exercised Split Sentence automatic reveal and same-Sentence toggle, including replacement by another Sentence. It verified Split Unit and Split Card lookup during the language pass, grouped lookup without a playback restart, and the saved visibility returning after the lock.
- Full Card showed channel-wide rendering with Card precision and manual lookup in both directions. Full Unit played two verified synthetic recordings as a Local Audio Full Section, with an emphasized Section label and no outline box.
- Segment auto-revealed translation without a separate Study Box translation block. Focus followed actual ID and EN audio using the existing Speaker label and rail. The Segment to Full to Split transition preserved the selected Conversation Turn. Full Structured and Full Clear both retained the spoken highlight and collapsed inactive translation. Full Clear fit a 360 px viewport.
- Browser speech used a deterministic adapter. The Local route used actual playback of a synthetic recording fixture. Earlier transfer, recovery and preset evidence was reused for those unchanged paths. Full Owner UAT, physical devices and live provider checks remain with R2. [Current design contract](../../../current/PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md)

## R1-B3-HF2

Split Contextual now uses one shared lookup target across the Reader. It follows actual audio while playing, allows manual lookup while idle or paused, and returns to the audible Sentence on Resume. Stop clears the automatic lookup. Repeating a tap on the same text closes its manual lookup. Tap to Play retains its direct Sentence behavior when enabled. Split Unit and Split Card keep both language blocks with their Unit while retaining distinct playback grouping. Full lookup stays optional and manual during playback and fallback.

Focused verification used synthetic Mixed content and deterministic Browser TTS in disposable Edge. Card, Focus, Segment, Full Structured and Full Clear were exercised. Checks covered both language directions, same-tap dismissal, Split Sentence Tap to Play, active/paused/resumed/stopped lookup, per-Turn placement, and manual Full Card and Full Unit lookup during playback. The adaptive-reading checks passed 7/7, and the production build and scoped lint passed.

Consolidate remaining Owner findings after R1-C. Full Owner UAT remains with R2 after Neon. [Current design contract](../../../current/PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md)
