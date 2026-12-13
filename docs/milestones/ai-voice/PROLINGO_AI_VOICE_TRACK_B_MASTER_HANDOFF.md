# ProLingo AI Voice Track B Master Handoff

## Current research checkpoint

Permanent research storage is documented in the [R3-ST storage handoff](PROLINGO_AI_VOICE_R3_ST_STORAGE.md). The Studio's default root is now `voice-data/` in the Track B checkout.

The [Universal AI Voice Research Contract v2.1](PROLINGO_AI_VOICE_UNIVERSAL_RESEARCH_CONTRACT_v2.md) governs current work. It was committed at `dc91b6ffce3fa9abb274110c48f7af81a19bdf9e`. The Owner accepted B1-A as an engineering checkpoint at `bf896b999b87448ee221616809704db7eb0b9c7c`. Its original measurements and known FP16 failure remain [available](b1-a-evidence/measurements.json).

For the Universal Voice Studio, start with the [R1/R2 campaign and R3 Owner handoff](PROLINGO_AI_VOICE_UNIVERSAL_R1_R2_CAMPAIGN.md) and the [ledger-derived campaign snapshot](universal-r1-r2-summary.json). That handoff records the active adapter inventory, actual London evidence, candidate disposition, launch and recovery instructions. Run `node research/voice/server.mjs` from `prolingo-ai` and open [Voice Testing Studio](http://127.0.0.1:5221/ai-voice-studio.html).

Track B is at the R3 evaluation gate. The Owner owns listening acceptance and final selection. Track A still owns the Beta and release schedule. Device qualification and product integration have separate gates.

## Historical B0 checkpoint

**Checkpoint date:** 2026-12-12 (Asia/Jakarta)
**Research worktree:** `prolingo-ai`, branch `feature/ai-voice`
**Application baseline:** ProLingo `6.0.3-beta.10-rc.1`, `v6-beta` at `e1070f872620e8602d438a03c406728c3a38d1f4`
**B0 scope:** Baseline synchronisation, isolated lab verification and research handoff. Owner review is the B0 acceptance gate.

## Research objective and boundaries

Track B investigates whether optional neural speech can become a reusable, validated audio asset for bilingual learning. The November working model is **Generate Once → Cache & Reuse**: a compatible saved asset plays through the existing player; an explicit, supported generation request can produce missing bytes; first-play and batch share the same identity; model storage and generated audio storage have separate lifecycles. The current Lab generates and plays in memory. Persistent caching, exact profile mapping, reliable offline installation, production playback and export are research targets.

Track A owns the application, its release schedule and acceptance. Its checkpoint is N0-A completed and awaiting Neon. Beta flows one way into Track B. Track B owns standalone research and retains a local candidate for review. Production provider activation, storage changes, integration and release follow separate Owner decisions.

## Baseline and recovery

B0 merged Beta into the research line on `integration/ai-voice-b0-20261212` in the sibling `prolingo-ai-b0-candidate` worktree. The merge retains the original research tip `fc8e0350c2d911381b47d14e973132e2b42d7f93` and Beta as parents. The original fork point is `0f6d03100bc398f274a4ead073617f6a6dbaec3d`. All 25 research commits retain their original identities. The synchronised runtime baseline is `b6b6a7f02853005ed6bf86b14ecf4ee328817284`. The commit containing this handoff adds the B0 documentation on top of that baseline.

The annotated tag `checkpoint/ai-voice-b0-pre-sync-20261212` names the pre-B0 research tip. The self-contained Git bundle and SHA-256 file live under `%LOCALAPPDATA%/Codex/ProLingo/B0-20261212/`. The bundle contains the tag and both original branch refs. Verification used `git bundle verify`, a separate bare restore, `git fsck --full`, the original ref IDs and the 25-commit count. The SHA-256 for `prolingo-ai-b0-pre-sync.bundle` is `1d04cc36a350b78440262242856988c34ad5ddb32876442cce4b45b6a1ea663a`. Recover into a new directory with `git clone --branch feature/ai-voice <bundle> <new-directory>` and compare HEAD with the recorded pre-B0 research tip. This checkpoint covers Git history and tracked files.

Beta supplied [AGENTS.md](../../../AGENTS.md), [UI design](../../../.agents/skills/prolingo-ui-design/SKILL.md), [visual verification](../../../.agents/skills/prolingo-visual-verification/SKILL.md), and the [architecture guide](../../current/PROLINGO_V6_ARCHITECTURE_AND_DEV_GUIDE.md). Keep release work in `prolingo-app` on `v6-beta` and dedicated UAT in `prolingo-p12-integration-qa` on `test/text-v2-uat`. Use `prolingo-ai` for Track B. The [release contract](../../current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md), [master roadmap](../../current/PROLINGO_V6_MASTER_ROADMAP.md) and [release handoff](../../current/PROLINGO_V6_MASTER_HANDOFF.md) govern the release schedule and approved activation scope.

## Recovered research

| Checkpoint | Completed work and evidence |
| --- | --- |
| v0.1, 2026-11-09 | Engine registry, Browser/Device TTS bridge, available-engine resolution and fallback. The browser bridge delegates to the existing callback as direct speech. The offline audit verifies registry, bridge, fallback and a mocked streamed-chunk provider. [v0.1 record](../../ai-voice-web-adapter-v0.1.md) |
| v0.2, 2026-11-09 | Standalone Vite page, isolated module Worker and Kokoro adapter. WASM Q8 runs off the UI thread. One-shot and closed-splitter streaming feed transferable Float32 PCM to the standalone Web Audio scheduler. Includes British voice selection, explicit load, Stop and mock worker checks. [v0.2 record](../../ai-voice-web-kokoro-v0.2.md) |
| v0.2.1, 2026-11-09 | WASM/Q8 (~92 MB model) and WebGPU/FP32 (~326 MB model) profiles, profile switching, 1–3 chunk initial buffer, first-chunk timing, per-chunk synthesis duration and audio duration, and estimated scheduler underruns. Generation/audio ratios describe inference throughput. First chunk timing marks receipt and may precede playback. [v0.2.1 record](../../ai-voice-web-kokoro-v0.2.1.md) |
| v0.2.2, 2026-11-09 | Download-free WebGPU preflight checks secure context, the page GPU API and the inference worker adapter. Reports shader-f16 and maximum buffer limit when available. WebGPU model loading runs the same worker probe first. The checkpoint records a PC WebGPU/FP32 benchmark and a failed phone FP32 download/load. A research commit also allows the existing Tailscale host through the Vite dev server. [v0.2.2 record](../../ai-voice-web-kokoro-v0.2.2-mobile-webgpu.md) |
| Track B v1 decision, 2026-11-13 | Adopted **Generate Once → Cache & Reuse**. The streaming lab remains valuable for device diagnostics. The v1 proposal separates synthesis, persistent generated audio and ordinary playback. [Track B v1 roadmap](../../AI_VOICE_TRACK_B_ROADMAP_v1_GENERATE_ONCE_CACHE_REUSE.md) |

The historical PC benchmark measured **12 chunks, 4,589 ms generation and 31,875 ms audio**, a **0.144× generation/audio ratio** (~6.95× realtime generation throughput) for WebGPU FP32 on the tested PC. Keep the recorded checkpoint attached to that profile and device class. The historical Android record ends at FP32 download/load failure, before inference. The source reports neither the exact cause of that failure nor a successful Android benchmark.

### Complete pre-B0 commit inventory

The order below is the original research history. All 25 entries are reachable from the recovery tag. To inspect the full diffs, run `git log --reverse --stat 0f6d031..checkpoint/ai-voice-b0-pre-sync-20261212`.

| Commit | Contribution |
| --- | --- |
| `3323e6a` | Add engine registry |
| `655f8b0` | Add Browser/Device TTS callback adapter |
| `32f6140` | Add v0.1 offline adapter audit |
| `778014a` | Document the v0.1 experiment |
| `0caae37` | Add the experimental Kokoro WASM worker |
| `52fc991` | Add the async Kokoro browser adapter |
| `dff26b8` | Add the isolated PCM scheduler |
| `1f62771` | Add standalone lab styles |
| `0b47dd1` | Add the separate HTML entry point |
| `bbb6c80` | Add the Generate and Stream comparison UI |
| `4974585` | Add the mock worker contract audit |
| `213b3e6` | Document the isolated v0.2 setup and acceptance plan |
| `67a1126` | Lock the Kokoro package dependency |
| `10e713e` | Add v0.2.1 worker profile and timing changes |
| `465c177` | Add v0.2.1 adapter profile and timing changes |
| `3ae3b90` | Add v0.2.1 PCM scheduler timing |
| `f05bb92` | Add the profile comparison and initial buffer to the lab |
| `3e7e9fa` | Document the v0.2.1 latency and buffer procedure |
| `09ccebd` | Add the download-free worker GPU probe |
| `560e07c` | Expose the probe through the adapter |
| `f88c008` | Add the probe controls and result to the standalone lab |
| `feb22f8` | Exercise preflight messages in the mock audit |
| `4b9a0e9` | Record PC timing and the Android load checkpoint |
| `00fea26` | Allow the research Tailscale hostname in Vite dev |
| `fc8e035` | Adopt the Generate Once → Cache & Reuse roadmap |

## Architecture and integration boundary

- **Lab path:** [Standalone HTML](../../../ai-voice-lab.html) → [React entry](../../../src/ai-voice-lab/main.jsx) and [lab component](../../../src/ai-voice-lab/Lab.jsx) → [registry](../../../src/services/audio/voiceEngines/voiceEngineRegistry.js) and [Kokoro adapter](../../../src/services/audio/voiceEngines/kokoroWebAdapter.js) → [inference worker](../../../src/services/audio/voiceEngines/kokoroVoice.worker.js) → [lab PCM scheduler](../../../src/ai-voice-lab/pcmLabPlayer.js). The separate [browser bridge](../../../src/services/audio/voiceEngines/browserVoiceAdapter.js) is a v0.1 adapter prototype. The worker lazily loads `onnx-community/Kokoro-82M-v1.0-ONNX`. Model assets are fetched on explicit load. The one-shot output is PCM in memory. Streaming returns ordered chunks and uses the worker queue and the web audio scheduler. Stop cancels the current lab session and shuts down scheduled playback. The inference currently computing a chunk may take time to settle.
- **Provider boundary:** The application [gateway domain](../../../src/domain/audio/audioProviderGatewayDomain.js) and [gateway service](../../../src/services/audio/audioProviderGatewayService.js) own production capabilities. Browser TTS is direct speech and has no staged Blob. Edge is the established online synthesis / Blob route. Kokoro and Piper IDs are reserved and inactive. Keep provider capability and provenance truthful. The lab registry has no application caller.
- **Identity boundary:** The application [render descriptor and RF](../../../src/domain/text/textStructuredAudioRenderFingerprintDomain.js) include canonical text/channel identity, language, engine, voice, rate, pitch, renderer and codec profile. Book also resolves [exact recorded profiles](../../../src/domain/text/bookQaRecordedProfileDomain.js). A Track B candidate needs explicit model/version and sound-affecting settings, a defined text transform and segmentation policy, and a deliberate mapping to exact RF rules. Preserve existing Edge keys. Keep source and encoded artifact identities distinct where needed, and use the same key for cache lookup, first-play generation and batch.
- **Publication boundary:** Book [Staging](../../../src/services/persistence/bookQaAudioStagingService.js) is library-scoped and writes bytes, binary metadata and job records transactionally before verified readback and Text binding. Respect generation-checked routing, writer leases, receipts and protected preferences. Keep Table Staging and retained Legacy storage independent. Use a disposable mock Staging store for B3 and compare behavior against the [Book Data and Audio Contract](../../current/PROLINGO_V6_BOOK_DATA_AND_AUDIO_CONTRACT.md) and [R1-C storage boundaries](../book/R1/PROLINGO_V6_R1_C_MIGRATION_CLOSURE.md#storage-and-writer-boundaries).
- **Playback and transfer boundary:** Reuse the existing playback owner. Preserve Split Sentence audio at Sentence/Unit/Card grouping, Full Unit and Full Card, actual channel/voice/source/precision and ordered composition inputs across Paragraph, Conversation and Mixed. Playback uses validated saved bytes under the existing fallback policy. [Portable and Package audio](../../../src/services/audio/bookPortableAudioService.js) keep references, binary proof, codec and path aligned. [Listening ZIP](../../../src/services/audio/bookNormalAudioService.js) follows its own scope and composition rules. Full Book recovery archives have their own contract. Preserve the [R1-B3 playback contract](../../current/PROLINGO_V6_R1_B3_PLAYBACK_ADAPTIVE_READING_CONTRACT.md) and [transfer rules](../../user/transfers.md).

### Engine, language and execution inventory

| Path | Capability and status |
| --- | --- |
| Browser/Device TTS adapter | Reusable callback contract prototype. Accepts a native voice object and delegates transport to the existing owner. Available speech and offline behavior depend on installed or browser-provided voices. The v0.1 audit uses callbacks and a mock. The normal Table smoke showed English and Indonesian voice choices. |
| Kokoro Web Adapter and Lab | Experimental and runnable. Eight `en-GB` voices, default Emma, and a 450-character input limit. Load/progress, generate, stream, buffer, Stop and retry are implemented. The default WASM/Q8 profile supplies the CPU path. WebGPU/FP32 requires a compatible worker adapter and sufficient memory. The browser fallback bridge is a separate prototype. |
| Worker and model lifecycle | Reusable worker messaging and async queue pattern. Load requests share the model promise. A profile switch disposes the old worker and requires explicit load. Cancellation suppresses stale output while an individual inference may still finish. The browser-managed caches, fetched runtime files and upstream model revision need qualification for a versioned offline install. |
| Audio output and playback | Generate produces a single PCM chunk and Stream produces ordered chunks. The Lab scheduler plays with Web Audio and holds diagnostic timing. It has no persistent export/cache workflow. Application playback, Staging and transfers already handle their own exact assets and are reference contracts for future work. |
| Indonesian and other English varieties | Beta can select EN and ID Browser/Device voices and defines EN and ID Edge voice IDs. The Lab's Indonesian interface and bilingual app data provide no evidence of Indonesian Kokoro synthesis. The Lab exposes British English only. Other accents, Indonesian model coverage and bilingual pronunciation need independent tests. |
| Piper, Kitten and other routes | Piper was proposed as a lighter runtime/model comparison and has a reserved gateway ID. Kitten appeared as an exploratory proposal. Neither has a Track B implementation or measurements. Gemini paid synthesis and downloadable Edge models were excluded from the v1 offline plan. Native Android TTS, dedicated app file storage and Capacitor were deferred. |

The old streaming-first delivery plan and the idea of an alternate production scheduler were superseded by the November decision. The closed-splitter implementation remains in use. The worker notes that passing a raw string directly to Kokoro streaming could wait indefinitely for more text. The historical P9-era gate, worktree setup and remote commands under the original experiment documents are retained as context. Use the release contract and the local procedure below for current work.

## B0 verification

- Candidate and clean Beta reference both passed `npm ci` and `npm run build` with Node 24.11.1 and npm 11.6.2. The 10 files under normal `dist` matched byte for byte, including the standard manifest entry. There is no lab entry, worker/model asset or isolated UAT manifest in that output. The UAT guard rejected `build:uat` on the candidate with `VITE_ENABLE_TEXT_UAT=true`. Lock comparison retained all 389 Beta package versions, resolved URLs and integrities and all 77 research-only package identities. The Kokoro lock is 1.2.1.
- The existing v0.1 and v0.2 audits passed. The application Provider Gateway `4/4`, persistent Reader fixtures and synthetic fresh Book provision/reopen check passed. The latter reported zero V1 opens using the candidate on a disposable loopback origin. Scoped ESLint passed on the lab, voice-engine files and Vite config.
- B0 fixed a cold development startup failure where first worker import hit Vite's outdated optimized dependency URL. Vite now pre-bundles the locked JS runtime for development. The model still loads on explicit user action. B0 also separates the self-mounting React entry from its component for Fast Refresh lint and gives the standalone page the existing ProLingo favicon. [Vite dependency pre-bundling](https://vite.dev/guide/dep-pre-bundling)
- The normal production preview started on loopback. A disposable Windows Edge 158 profile opened the landing page, Table demo, canonical empty Book library and Legacy placeholder. The Global Player rendered in Table and Book. The auth status endpoints returned errors with the local backend deliberately absent. These checks cover navigation and rendering. Live provider and release acceptance remain outside B0.
- The separate Lab opened at 1440 × 900 and 360 × 800 in disposable Edge. The real worker preflight returned secure context, a WebGPU adapter, shader-f16 capability and a 2,048 MB buffer limit. The page and preflight initiated no model requests. After explicit Load, the WASM/Q8 model downloaded and became ready. Generate returned one PCM chunk and completed scheduled playback. Stream returned three chunks and completed playback with two-chunk initial buffering. Stop returned the lab to its stopped state. The first immediate replay completed after the automated wait exceeded 45 seconds. A focused retry with a short utterance passed Stop and immediate replay within the test window. Cancellation latency and resource contention remain open.
- Current B0 telemetry for the 105-character built-in English sample with Emma (`bf_emma`), Windows Edge and WASM/Q8: the three streamed chunks recorded 6,545 / 12,040 / 11,612 ms of synthesis and 1,675 / 3,225 / 3,650 ms of audio (30,197 ms for 8,550 ms, ~3.53× generation/audio). First chunk arrived at 6,548 ms. The scheduler estimated 6,663 ms of underrun. The post-Stop one-shot recorded 21,496 ms for 6,900 ms of PCM. These are single-run lab measurements. Pronunciation, audible continuity, cold/warm performance ranges, hardware playback, Indonesian neural output, physical Android and offline inference were unqualified.
- The inherited Staging/Portable ZIP audit passed 21 checks and the export/ZIP remediation audit passed 11. The failure-path fixtures deliberately injected rollback errors. Build output retained Beta's existing large-chunk and browser-data warnings.
- Reproducible checks: [v0.1 adapter audit](../../../scripts/audit-ai-voice-adapter-v0.1.mjs), [v0.2 mock worker audit](../../../scripts/audit-ai-voice-kokoro-v0.2.mjs), [Provider Gateway audit](../../../scripts/audit-v603-p11-provider-gateway.mjs), [Reader audit](../../../scripts/audit-v603-p15-r1-reader.mjs), [fresh Book fixture](../../../scripts/fixtures/book-qa/check-a41-c2-browser.mjs) with `--r1-production-fresh`, [Staging/ZIP audit](../../../scripts/audit-v603-beta8-p4-staging-zip.mjs) and [ZIP remediation audit](../../../scripts/audit-v603-p10-h5-export-zip-remediation.mjs). B0 screenshots are alongside the local recovery checkpoint, including `app-table.png`, `app-book.png`, `lab-desktop-preflight.png`, `lab-360-preflight.png` and `lab-wasm-stream.png`.

## Open research questions

- Establish a repeatable one-shot validation harness with actual bytes, playable WAV, header/MIME/codec checks, duration, non-silent output, cold/warm timing and repeatability. Check short text, punctuation and longer material, exact voice/model coverage and voice quality. The British-voice prototype leaves Indonesian voice suitability open.
- Qualify physical Android WASM and a separately chosen Piper runtime/voice. Record runtime and model versions, source and licence, storage size, memory pressure, timing and device limits. Treat WebGPU preflight as a capability probe and the PC FP32 benchmark as historical evidence.
- Establish a versioned model installation and integrity procedure and prove fresh synthesis with the network disabled after installation. Browser cache lifetime, quota, interrupted downloads and eviction remain open. Model availability and saved audio playability have separate lifecycles. Capacitor and app-owned file storage are future design work.
- Verify model release and cancellation under concurrent or interrupted jobs. Capture stale callbacks, duplicate synthesis, partial failures, resource release and cache reuse after restart in the lab. Streaming timing remains a diagnostic and does not supply word alignment.
- Establish the provider-neutral output contract, capability discovery and cache semantics. Confirm real WAV output and only offer MP3 when it has been encoded. Verify byte proof and import/export round trips before proposing adoption into existing Staging. Review runtime/model/voice licensing and distribution and any proposed online service permissions before product integration.

## Candidate research milestones

The milestone sequence below carries forward the November proposal as a starting point for review. B0 makes no final engine, runtime or product roadmap selection. Engine choice depends on measured language quality, device viability, storage behavior, licensing and verified integration fit.

| Milestone | Outcome |
| --- | --- |
| **B1 · Desktop one-shot feasibility** | Establish the benchmark and verified PCM-to-WAV output for Kokoro WASM/Q8 first. Compare WebGPU where feasible and evaluate Piper independently. Capture cold and warm load, first and total generation, audio duration/ratio, bytes, memory where available, role/channel and pronunciation. Record exact device, model, voice, configuration and any unsupported combinations. |
| **B2 · Physical Android and offline feasibility** | Test CPU/WASM with short and paragraph samples, account for secure context and memory, and exercise Piper independently. Prove a fresh utterance can be generated with network disabled after explicit model installation. Document storage and cache eviction behavior. |
| **B3 · Isolated generation and Staging lab** | Exercise a shared fingerprint and verified Blob for first-play and batch; test single-flight, invalid bytes, cancel/retry, bounded batch scope, cache reopen, manifest round-trip and reuse without inference. Keep model assets outside the audio store and the mock Staging store isolated from real libraries. |
| **B4 · Cross-track contract review** | Align with the current gateway, exact RF, canonical Book writers, Table/Legacy, Conversation/Mixed, playback and transfer contracts. Resolve the outstanding B0 mapping questions from B1–B3 evidence. |
| **B5 · Separately approved integration** | Propose a narrow, disabled-by-default integration after the release-track gate and explicit Owner approval. Agree on regressions, recovery and Owner acceptance before any activation or release action. |

## B0 acceptance

**GO for independent B0 handoff review.** The integration candidate passed the scoped baseline and lab checks. The release branch and its worktree stayed at N0-A. Remaining research blockers concern portable one-shot output, Indonesian neural speech, physical Android, offline model/runtime installation and the staged audio contract. Owner acceptance is pending. B1 remains open.

## Resume Track B locally

From `prolingo-ai` on `feature/ai-voice`:

```powershell
npm ci
node scripts/audit-ai-voice-adapter-v0.1.mjs
node scripts/audit-ai-voice-kokoro-v0.2.mjs
npm run build
npm run dev -- --host 127.0.0.1 --port 5174
```

Use `http://127.0.0.1:5174/ai-voice-lab.html` and a disposable profile, separate from any normal Beta, UAT or production origin. Probe WebGPU before considering the larger profile. For B0 and future local lab work, use this procedure in place of historical install, pull and push instructions. Normal `npm run build` produces the application in `dist`; the lab is served by the standalone development entry. B0 stops at the Owner review gate. B1 remains open.
