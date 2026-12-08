# A4 Core Gate reconciliation

29 November 2026. The worktree started clean on `test/text-v2-uat` at accepted Core3 checkpoint `c5477f545146135117a35d24f12dc51d1de74b95`. Core1, Core2 and Core3 are accepted within their independently reviewed isolated scopes. This check covers the two historical A1b-G assertions from the Core3 report.

## RF01 · Offline retained playback scope

The historical fixture opened **Play Card**, paused and resumed the first recorded Sentence, advanced, pressed Stop, and then used the bottom player's **Start playback**. The browser reported `scope: 'card'` on the second Sentence. The old assertion expected `document` and then attempted cross-Card navigation through the resumed Card session. That expectation came from the older idle-Play behavior, which could rebuild a Workspace queue from a saved Sentence.

The accepted A3-G contract retains the original bounded plan. Continue replays the last actual step and Restart replays the original session start. Stop releases active playback and exposes a Ready target. Cross-Card navigation belongs to a separately initiated Workspace or appropriately bounded From Here command. HF1 preserves the From Here scope and keeps its playback policy across the suffix. [Roadmap §6.3–6.4](ProLingo_V6_Post_A2_UAT_Contract_and_Patch_Roadmap_v1.0.md#64-resume-restartcontinue--revised-definition) · [A3-G ownership contract](A3G_Book_QA_Implementation_Report.md#intent-queue-and-ownership) · [A3G-HF1 corrections](A3G_HF1_Book_QA_Integrated_UAT_Correction_Report.md)

The revised offline audit verifies Card Continue on the second Sentence and Restart on the first. Both keep Card scope and the authored boundary. It checks the exact recorded bytes, uses the actual shared controls and checks disabled navigation at both ends. A separate explicit **Play All** case owns the Workspace queue and checks forward and reverse navigation across the Paragraph and Scene, including the trusted Full Conversation WAV digest. The audit also retains the independent From Here and recorded ID Speaker checks.

## RF02 · Saved Full local-recording fallback

The fixture generated EN Split for a 67-Sentence Paragraph and then generated missing Split for the Workspace. Repeating Workspace generation reused all 71 logical bindings. After the UI selected Saved Full, the first Sentence had these effective options and verified recordings.

| Evidence | Accepted-checkpoint reproduction |
| --- | --- |
| Source mode | `local-first`, EN. No recorded pin or explicit priority. |
| Effective generation and recorded playback | Edge `en-GB-SoniaNeural`, render rate 0, pitch 0. The compatible inherited recorded profile used `prolingo-edge-v1` and `mp3-default-v1`. Listening rate was 1×. |
| Exact requested Split | `rf-sha256-eee30b933bbf4e6b6e93b6db752705e4405420b00eff1e2b5d6cc64a879838fc`. Generation and first eligible playback selected the same RF. |
| Committed and verified Split | Native binding was `bound` and runtime was `ready`, both with SHA-256 `acef3cdcfc22a232abb45ecbe06b7ed113f38bed4742f3df3880e5f4a86f44fe`, 10,368 bytes, MP3, 24 kHz. |
| Full Paragraph decision | Full `full-sha256-b970eafc1377e6cd3c8d1c5f5fc517c67ac320796ecc8f7d1e60d4c2688612b2` had no binding or bytes, so the resolver expanded the Full request to Split and attempted the verified recording. |
| Native media and Now Playing | The headless document had no user activation. Three blob-backed `play()` attempts were rejected with `NotAllowedError` about missing document interaction. The first attempt occurred about 133 ms after the synthetic click. At about 187 ms Now Playing showed actual Split, Card scope, Browser TTS and no media timeline. |

The standalone A1b-G harness used scripted button clicks and omitted the headless autoplay policy enabled by the combined Portable and other media configurations. The native playback failure therefore preceded Browser TTS. The recorded binding and playback profile matched, and Now Playing reported the fallback that actually ran. The correction enables the existing test-only browser policy for standalone Hardening. The revised assertion still requires Generated Split from the eligible profile, a successful native media start, a live timeline and an exact digest match against the blob being played. [Full Paragraph selection](src/services/audio/bookQaBodyAudioService.js#L43) · [Media start and fallback](src/services/playback/textStructuredAudioRuntimeService.js#L52)

With the corrected standalone harness, the 60-second silent anchor and the 2.592-second recorded media both started. The recording started about 200 ms after the click in this sample. Now Playing reported `generated`, Edge Sonia, actual Split at Sentence precision, Card scope and a seekable 2.592-second timeline. The unpaused blob had `readyState: 4` and matched the committed SHA-256 above. These timings describe the headless fixture run.

## Changed files

| File | Change |
| --- | --- |
| [Browser harness](scripts/audit-book-qa-a1a-browser.mjs) | Enable the existing headless autoplay policy for the Hardening configuration. |
| [Offline playback fixture](scripts/fixtures/a1b-g/check-hardening-playback.mjs) | Separate bounded Card Continue and Restart from explicit Workspace navigation. Keep offline media and byte checks. |
| [Hardening checks](scripts/fixtures/a1b-g/check-hardening.mjs) | Require effective RF agreement, verified bytes, recorded start and matching played digest for Saved Full fallback. |
| [Hardening browser probe](scripts/fixtures/a1b-g/hardening-browser-probe.js) | Collect native binding, effective profile, media attempt and Now Playing evidence. |

Application source and build inputs remained at the accepted checkpoint. Verification uses the existing normal and UAT outputs, deterministic loopback provider fixtures, and disposable browser profiles and database names.

## Verification

Browser runs use headless Edge 158 and `node scripts/audit-book-qa-a1a-browser.mjs`. The flags listed below were set to `1`, with the indicated `BOOK_QA_AUDIT_PORT`. Counts are named PASS groups within each run and can overlap.

| Browser run | Flags | Port | Groups passed | Exit |
| --- | --- | ---: | ---: | ---: |
| RF01 reproduction at accepted Core3 | `BOOK_QA_HARDENING_AUDIT`, `BOOK_QA_PORTABLE_AUDIO_AUDIT` | 5173 | 22 before the Card scope assertion | 1 |
| RF02 reproduction at accepted Core3 | `BOOK_QA_HARDENING_AUDIT` | 4173 | 13 before the Generated source assertion | 1 |
| RF02, same reproduction with observation | `BOOK_QA_HARDENING_AUDIT` | 4173 | 13 before the same assertion, with `NotAllowedError` evidence | 1 |
| Final standalone A1b-G | `BOOK_QA_HARDENING_AUDIT` | 4173 | 15 | 0 |
| Final A1b-G with Portable and Listening | `BOOK_QA_HARDENING_AUDIT`, `BOOK_QA_PORTABLE_AUDIO_AUDIT` | 5173 | 31 | 0 |
| Final Core1–Core3, A3 and A3-G/HF1 regression | `BOOK_QA_A4_CORE1_AUDIT`, `BOOK_QA_A4_CORE2_AUDIT`, `BOOK_QA_A4_CORE3_AUDIT`, `BOOK_QA_A3_AUDIT`, `BOOK_QA_A3G_AUDIT` | 4173 | 49 | 0 |

Both final Hardening configurations completed the 32/33/67-entry sequence cases, exact 64 MiB boundary, byte carry into the next batch, uncertain receipt reconciliation, provisional ownership and exact-digest checks. The combined configuration also completed offline Card scope, Workspace navigation, recorded EN/ID and trusted Full playback. The harness checked canonical sentinels, Book QA v2 isolation, and normal-app Table and Legacy playback with zero browser runtime exceptions.

`node --test scripts/audit-book-qa-a4-core1.mjs scripts/audit-book-qa-a4-core2.mjs scripts/audit-book-qa-a4-core3.mjs scripts/audit-book-qa-a3g.mjs scripts/audit-book-qa-body-audio.mjs scripts/audit-book-qa-portable-audio.mjs` passed 52/52, exit 0.

`node scripts/audit-text-uat-release.mjs` passed both release groups, exit 0. Scoped ESLint compared the four modified scripts to `HEAD` and found zero diagnostics in both versions, exit 0. `git diff --check` passed, exit 0. The patch changes only the audit harness and this report, so the browser and release checks reused the existing builds.

## Disposition

**GO for A4-UI authorization.** RF01 is closed as an obsolete playback expectation. RF02 is closed as a headless harness configuration defect. Both complete historical configurations and the requested regression scope passed. Physical devices and live Edge acceptance remain unconfirmed, and canonical v2 activation and production release remain NO-GO. The worktree is uncommitted.
