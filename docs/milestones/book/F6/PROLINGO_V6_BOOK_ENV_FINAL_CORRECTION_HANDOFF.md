# ProLingo V6 Book ENV — Final Batch Correction handoff

**10 December 2026 · GO for Final Owner Acceptance in isolated Book ENV**

Branch `test/text-v2-uat`. Accepted HF4-D baseline `7945e7cbc69f8db3b3896887a1a5c71b6d33768b`, Combined Audit `e01e480494112d002654a58aebbfdf4052c1fbef`, implementation `f079359985bd3897a3063fea68ff954849c95baf`. Owner HF4-D result remains PASS 8/8. [Combined Final Audit](PROLINGO_V6_BOOK_ENV_COMBINED_FINAL_AUDIT_ABC.md)

## Delivered

- **A1–A3 · Presets and fallback.** Quick Audio, Player Settings and Reader resolve the current saved recipe for the remembered ID. Reconnect and next Play recheck that recipe and current resources, while an ongoing run retains its captured authority. Voice and render edits preserve compatible fallback fields and expose a cleared Browser pairing when it no longer matches the new recording voice. The editor saves an explicit None, shows inherited behaviour for existing recipes and explains when Full can play through Split. Temporary Override and both ordinary Local Audio fallback controls retain their existing playback rules.
- **B1–B2 · Composition and approvals.** One target projection supplies the four-way composition, rounded to 100% when recording verification settles. It counts applicable authored targets by language and format, including ordered Full Conversations, and distinguishes complete Book composition from narrower download scope, recorded coverage and effective playback paths. Configure Download uses a shallow, wrapping list with independent EN and ID selections. Counts, voices, eligibility and reasons are visible. Select All and Clear All affect the displayed language. Approval validates the complete batch, allows enabled languages with zero eligible targets, and uses the existing revision, exact requirement and receipt safeguards.
- **C1–C6 · Connected workflows.** The sidebar representation choice is quieter and remains one row. Stage changes focus the new heading. Reset actions align right. Full and Part keep the same role field. Verified presets with zero eligible work have no actionable download link. The Audio Download tab opens the library, and contextual links open validated configurations. Edits create resumable session drafts with Resume and Discard, including access from the title bar. Reverting a configuration clears its draft status. Preset and download drafts use independent state. Running work can be revisited when switching Control Center tabs.
- **Connected defects.** Unconfigured groups no longer inherit a Ready badge from disabled children. An available sample is described as sample availability. A recorded voice missing from the current provider catalogue keeps its saved identity in the editor.

## Verification

| Check | Result |
|---|---|
| Integrated Edge Book fixture, desktop and 320 px emulation | **PASS.** Active and inactive remembered presets after reconnect, restored Reader recording, explicit None, fallback preservation, composition, contextual entry, draft resume/discard and return to baseline, independent language selection, one enabled language with no work, approval focus, exact EN/ID jobs, and verified completion after navigating away and back. |
| Existing HF4-C transition regression | **PASS.** 18 idle, playing and paused transitions. Captured playback, review focus and stable layout verified. |
| Existing HF2-C download regression | **PASS.** Batch scope, stale approval rejection, exact jobs, verified progress and receipts. |
| Preference and mixed-version suite | **PASS 8/8.** Storage locking, rollback, malformed data, scoped authority and exact unavailable identity. |
| Build and boundary checks | **PASS.** Standard and gated UAT builds, artifact/configuration checks and API health and method guard. Scoped lint added no diagnostics, and `git diff --check` passed. Existing package-size and browser-data build warnings remain. |

The test library was disposable. Browser voices and recording provider responses were fixtures. Physical phone layout and touch, native voice and provider behaviour, representative large libraries, and the Owner’s persisted Aku Laa book still require direct acceptance. Unfinished download work is held in the current Book connection. Reloading the page starts a new session. Canonical storage, migration, release work and UI Freeze remain gated.

## Focused Owner acceptance

1. With Aku Laa active, refresh and reconnect. Confirm the preset remains active and plays the expected recording. Repeat with Browser or Local active, then use the remembered Preset shortcut.
2. Edit a preset’s voice or render choice. Confirm its existing fallback stays intact. Check an unavailable voice and an explicit None in Single Voice and Voice Combination, including what Full plays through Split.
3. Compare Active Preset, Saved Presets, Editor, Configure Download and activation review. Reconcile the four composition counts with EN/ID and split/full scope, then confirm a fully recorded scoped preset cannot open download configuration.
4. Select named EN and ID targets. Clear one language and verify the other selection survives. Check an enabled language with no work, exact voices at approval, and receipts after changing tabs during a small download.
5. On desktop and phone, compare Reset to Default, the stable Full/Part role field, and the quieter Representation control. Open and leave a contextual route without edits. Create a genuine download draft, check landing and title-bar Resume, then revert or discard it. Keep a preset draft open during the same check.
