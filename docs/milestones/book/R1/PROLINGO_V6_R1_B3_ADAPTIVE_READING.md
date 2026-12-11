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
