# ProLingo V6 consolidated Owner UAT handoff

A6 automated readiness uses an isolated Book QA library, headless Edge, real HTML audio, simulated Browser TTS and simulated MediaSession actions. It establishes application behavior under those inputs. Physical Android and Desktop, actual Browser voices, live provider calls and lock-screen controls are pending.

## Physical Desktop and Android

- Record device, OS, browser version, connection and QA origin. On Desktop, use Edge and Chrome. On Android, use the installed browser with a real notification and lock screen.
- Play a recorded EN step into ID Browser TTS and back to a recording. Check Workspace, Card, Section or Turn, Speaker or Narrator, channel, voice and source in the app and where the system displays them. Verify Full Card has Card precision and a mixed-speaker composition has no active Speaker or Sentence precision.
- Exercise Pause and Resume in the app, notification and lock screen, foreground and background. Cover screen off, app switches and a recoverable audio interruption. Check that mobile TTS replays the same step once and that Previous, Next and Stop respect the active queue. Verify native Desktop TTS Pause and Resume on available Browser voices.
- Verify elapsed time, duration and seeking on recorded audio. Exercise Pause during an intentional wait and replace the session from a paused state. Check for stale metadata, progress or controls. Check refresh/reconnect on the existing QA library, including actual voice availability and recorded assets.
- Verify reachability and physical touch scrolling, swiping and Tap to Play in the Reader. Review the provisional A5 Reader presentation and Focus visuals on the actual device.

## Latency and original audio

Measure configured inter-step delay, recording leading and trailing silence, provider startup and browser interruption separately. Record a zero-delay run and a configured-delay run for EN and ID. Inspect the silent anchor separately. A looping anchor cannot establish background audio behavior on a physical device.

The bounded waveform check measures edge silence independently of the configured gap. A 1%-of-peak threshold classified deliberately quiet nonzero edges as silence, so a runtime trim remains pending. Original Audio stays the default. Revisit the decision with owner-approved recordings, listening checks for quiet syllables and physical latency results.

## Outstanding A4 and A4.1 checks

- Carry forward accepted A4 Stage 1. Complete the unfinished Stage 2 checks starting with the test 08 family and complete Stage 3. Retest A4-UAT-RF01 with an actual Edge Browser voice.
- Run A4.1 Owner UAT 01–09. Cover package selection, scoped locks, actual missing voices and same-voice fallback, exact coverage versus playability, scoped generation, reload/reconnect, and Portable and Listening ZIP transfer. Confirm the package Unit inspector and Listening ZIP export identify their respective recording inputs.
- Run the authorized live provider smoke and revisit the recorded Packet C Edge timeout. Keep provider failure, native speech failure and actual device playback observations distinct.

Stable acceptance and release decisions follow consolidated UAT and the separate release gates.
