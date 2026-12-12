# B1-A — Controlled Inference Benchmark and Runtime Research

**Date:** 2026-12-12 (Asia/Jakarta)
**Track:** `prolingo-ai` / `feature/ai-voice`
**Accepted B0 baseline:** `481153e5e32857c7bf510e4ff04229f2ab424dad`
**Gate:** B1-A Owner review. Live AI, model selection and production integration remain separate decisions.

## Objective and scope

Local Audio and Generate Once → Cache & Reuse are the foundation. Batch synthesis must work independently of any Live AI decision. The immediate question is which local configurations can generate valid British-English assets with acceptable latency, resource use and listening quality. Indonesian neural synthesis and physical mobile targets require their own evidence. Track A, Global Player, Book, Table, Text, production Staging and storage schemas are outside this experiment. [Accepted B0 handoff](./PROLINGO_AI_VOICE_TRACK_B_MASTER_HANDOFF.md)

This milestone uses Kokoro only. The historical WASM/Q8 and WebGPU/FP32 options remain in the standalone Lab. The research run tried WebGPU/FP16 behind a Worker shader-f16 gate. That trial failed audio validation, and the shared profiles retain the two successful configurations. The runner imports the benchmark module from the standalone Lab on a disposable loopback origin. No engine selection or new dependency is needed to run the application.

## Model and runtime compatibility

Weights are from `onnx-community/Kokoro-82M-v1.0-ONNX` at Hub snapshot `1939ad2a8e416c0acfeecc08a694d14ef25f2231`. Sizes are exact Hub file sizes (decimal MB when rounded). The Kokoro JS loader resolves `main`; the runner checks that the observed Hub SHA is the same before and after. File OIDs are recorded from the Hub tree. The timed web load uses the installed loader and does not independently hash the downloaded weights. [Pinned ONNX files](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231/onnx) · [Transformers.js 3.8.1 dtype guide](https://huggingface.co/docs/transformers.js/v3.8.1/en/guides/dtypes)

| Export | File and bytes | WASM | WebGPU |
| --- | --- | --- | --- |
| FP32 | `model.onnx`, 325,532,232 | Not tested. Useful only as a controlled CPU precision comparison if needed. | Verified on desktop Edge/RTX 3070. Passed short cases, full listening set and 50-word batch. |
| FP16 | `model_fp16.onnx`, 163,234,740 | Not qualified for this graph and WASM runtime. | Session loaded on the same desktop. First inference produced non-finite PCM. Unsupported on the tested combination. |
| Q8 | `model_quantized.onnx`, 92,361,116 | Verified on desktop Edge/CPU. Passed short cases, full listening set and 50-word batch. | Not tested. Selecting WebGPU would still require graph/operator and fallback verification. |
| Q4 | `model_q4.onnx`, 305,215,966 | Not qualified. | Not qualified. About 6% smaller than FP32 on disk, so lower priority than FP16 for this device. |
| Q4F16 | `model_q4f16.onnx`, 154,586,422 | Not qualified. | Not qualified. Mixed precision needs a compatible graph and adapter; about 5% smaller than FP16 here. |
| Q8F16 | `model_q8f16.onnx`, 86,033,585 | Not qualified. | Possible follow-up only if an 86 MB class download would materially improve the target device budget. |

A filename or dtype supported by Transformers.js identifies a graph export, not a guarantee that a particular execution provider can run all operators. INT4 weight quantisation can affect only eligible layers and needs matching kernels. File size also excludes decoded weights, activations, compiled shaders, voice tensors and runtime memory. A WebGPU adapter probe establishes secure-context availability and features. Successful generation and a non-fallback adapter strengthen compatibility evidence, while operation-level GPU/CPU placement still needs a trace. Graph capture has static shape and full WebGPU placement conditions, so it is a tuning experiment for later. [ORT quantisation](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html) · [ORT WebGPU execution provider](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html)

## Environment and controls

- Windows 10 Pro, build `19045`, Intel Core i5-10400 (6 cores / 12 threads), approximately 32 GB visible memory and NVIDIA GeForce RTX 3070 (8192 MiB VRAM, driver 621.24). Actual browser process, UA, reported memory and cross-origin isolation are in [raw timings](./b1-a-evidence/measurements.json).
- Node `24.11.1`, Vite `7.2.6`, disposable Microsoft Edge `158.0.4370.61` with headless mode and ordinary GPU selection. The lock contains Kokoro JS `1.2.1`, Transformers.js `3.8.1`, ONNX Runtime Web `1.22.0-dev.20250409-89f8206ba4`, and phonemizer `1.2.1`. ONNX Runtime Node `1.21.0` is present in the lock transitively and outside the browser inference path. The Lab origin was secure and cross-origin isolation was off. The ORT documentation conditions WASM threading on cross-origin isolation, so this run does not measure a tuned threaded WASM configuration. [ORT environment and session settings](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html)
- [Corpus `prolingo-b1a-en-gb-1`](../../../scripts/fixtures/ai-voice/b1-a-corpus.mjs) fixes the text, voice, order and speed. Uses `bf_emma` for English speech, `bm_george` on two dialogue turns, and Kokoro's default speed `1.0`. The short gate generates “Water” twice, then a question. Results over 30 s for either word are kept but do not proceed to the larger run. This 30 s exploratory bound is separate from the product feasibility thresholds.
- Comparative listening targets include isolated vocabulary, lead/read heteronyms, a sentence, a punctuated question set, a paragraph, and a four-turn two-voice dialogue. Each running profile then generates the same logical 50-item batch at concurrency one. All WAVs have individual target IDs and no concatenated output.
- One new Worker/session per profile for the main run. The first load starts with that model's weights absent from the isolated cache. Secondary profiles may reuse shared runtime/tokenizer assets. Same-session Load is timed as reuse. One fresh Worker after release times actual session recreation with cached weights. First inference may include lazy voice asset loading and compilation. Generate rows record Worker synthesis, request-to-PCM, request-to-complete, decoded WAV readiness and audio duration. First playable means a non-empty, structurally valid WAV decoded in the browser. Speaker onset and listening quality need separate evidence.
- The runner validates finite and non-silent PCM, WAV RIFF/fmt/data declarations, mono signed PCM16 at 24,000 Hz, data length and browser decode frame count. It logs peak, RMS and the count of input samples beyond full scale. A valid signal can still mispronounce a word or omit speech.

## Results

### Timing and output

| Metric | WASM/Q8 | WebGPU/FP32 reference | WebGPU/FP16 trial |
| --- | ---: | ---: | ---: |
| Cold model load (weights absent) | 8.269 s | 18.343 s | 9.663 s |
| Same-session reuse call | <1 ms | <1 ms | <1 ms |
| New Worker/session with cached weights | 1.607 s | 2.063 s | — |
| First “Water” Worker inference / WAV ready | 2.968 / 2.973 s | 4.598 / 4.600 s | Failed validity |
| Same “Water” warm inference / WAV ready | 2.488 / 2.489 s | 0.317 / 0.319 s | — |
| Warm question WAV ready | 6.701 s | 1.005 s | — |
| Paragraph Worker time / WAV ready / audio | 24.927 / 24.935 / 9.050 s | 1.029 / 1.040 / 9.025 s | — |
| Paragraph RTF | 2.754 | 0.114 | — |
| 50-word batch, wall clock | 129.205 s | 10.911 s | Skipped |
| Batch aggregate Worker time / audio time | 128.640 / 48.400 s | 10.292 / 47.900 s | — |
| Batch aggregate RTF | 2.658 | 0.215 | — |
| Batch request-to-WAV p50 / p95 / maximum | 2.381 / 3.793 / 4.283 s | 0.176 / 0.305 / 0.418 s | — |
| Batch model loads / validated WAVs | 1 / 50 | 1 / 50 | No batch |
| Total validated WAVs (probes, listening and pack) | 64 | 64 | 0 |

The FP32 pack was **11.8× faster** by wall clock on the tested desktop. The same profile had a slower first “Water” than Q8. It went from 4.600 s on the first request to 0.319 s on the repeated word. Startup includes lazy frontend and model work that the benchmark does not subdivide. Schedule warm-up off the Play path if a later product experiment needs it. The one-shot question at 1.005 s exceeded the provisional 0.800 s Live target. The reference profile needs representative repeats and audible continuity evidence.

The FP16 test reported an NVIDIA Ampere hardware adapter, shader-f16 support and the same 2,048 MB WebGPU per-buffer limit as FP32. The session loaded, but the first “Water” returned at least one non-finite PCM value. No file was published and the larger test stopped. This is an unsupported profile for the tested model/build/backend combination. The invalid output could originate in the export, an operator or runtime execution. B1-A does not assign a cause or generalise the failure to other FP16 exports. The temporary FP16 profile was removed from the checked-in Lab and runner. Its raw result preserves the experiment.

### Resource and lifecycle evidence

| Batch measurement | WASM/Q8 | WebGPU/FP32 |
| --- | ---: | ---: |
| Edge renderer CPU seconds | 130.08 | 6.58 |
| Edge GPU-process CPU seconds | <0.01 | 7.32 |
| Sum of browser private bytes, maximum sampled during batch | 818 MiB | 2,756 MiB |
| Whole-adapter GPU use, sampled median / maximum during batch | 0% / 60% (254 samples) | 34% / 62% (22 samples) |
| Whole-adapter VRAM, sampled median / maximum during batch | 1,989 / 2,042 MiB | 3,076 / 3,079 MiB |

CPU seconds come from stable Edge process IDs via DevTools, including the CPU used by the GPU process. Renderer time corresponds to roughly one occupied logical CPU across the Q8 batch. The physical adapter and VRAM samples include other desktop processes. The Q8 GPU utilisation spike is therefore unassigned. Private bytes are the sum across processes whose command lines identified the disposable Edge profile. Sampling began during Q8's listening stage and covered both batches. These are observed samples, not peak heap, resident set, exclusive engine VRAM or proof of net device reclamation. FP16's failed phase reached 3,488 MiB sampled browser private bytes and 2,260 MiB sampled adapter VRAM on the separately polled trace, which cannot be compared as a completed batch. [GPU samples](./b1-a-evidence/gpu-adapter-samples.csv) · [Edge process memory samples](./b1-a-evidence/edge-private-memory-samples.csv)

Both viable profiles used one loaded session through their main runs and published no WAV for the separately cancelled paragraph request. The adapter immediately returned an abort outcome. Compute already dispatched to the model may continue until the Worker settles or is terminated. Each profile then released the adapter, and a new session restored from cached weights. Cancel tests cover an in-flight request and no output publication. Crash recovery and batch resumption stay open.

The initial Worker observer filtered on URL and could not see dedicated workers with blank target URLs in Edge. Raw zero-before counts are inconclusive. An independent target event recorded a worker's creation and destruction during the failed FP16 phase. A focused check without downloading weights verified one worker before disposal, zero after, and an unready adapter. The runner now counts dedicated Worker targets by type in its isolated browser profile. Browser/driver allocator reclamation inside the existing GPU process remains unqualified. [Raw timings and release evidence](./b1-a-evidence/measurements.json)

### Candidate classification

| Configuration | Classification |
| --- | --- |
| Desktop WebGPU/FP32 | **Batch generation candidate.** All 50 outputs passed and warm vocabulary latency merits a Live AI feasibility follow-up. Live AI remains unqualified because first-use overhead and the question target exceed the proposal and audible continuity is untested. |
| Desktop WASM/Q8 | **Resource-constrained candidate** for explicit background generation where GPU execution is unavailable. It generated all assets at much lower sampled browser memory. This desktop run missed both proposed batch latency targets and remains too slow for Live AI. |
| Tested WebGPU/FP16 export | **Unsupported** on this combination after invalid PCM. |
| Other dtype/provider pairings, native runtimes, physical mobile and Indonesian | **Not yet qualified.** |

### Focused verification

The updated adapter audit passed with load telemetry, reuse and disposal assertions. Scoped lint and runner syntax checks passed. The final normal application build's 10 distribution files matched the retained B0 reference byte for byte. The raw artifact check verified and hashed 128 saved WAVs and resolved all 122 listening-guide clips. Both manual Lab profiles and the prior streaming flow stay available.

## Native, mobile and smaller-runtime research

| Path | What upstream supports | B1-A recommendation |
| --- | --- | --- |
| Native ORT CPU | Windows/Linux/other CPU providers; native thread-pool and profiling options. A native comparator must retain Kokoro tokenization, phonemes, voice style mapping and exact output validation. [ORT execution providers](https://onnxruntime.ai/docs/execution-providers/) · [ORT Node binding](https://onnxruntime.ai/docs/get-started/with-javascript/node.html) | Justified if CPU performance keeps batch beyond the budget or if browser residency becomes the constraint. Start with the same corpus and graph on one desktop and compare complete request-to-WAV time. |
| Native ORT GPU | Windows DirectML and NVIDIA CUDA are distinct routes. The published Node prebuilt CUDA support is platform-specific. DirectML requires a compatible DirectX GPU; native CUDA requires the ORT/CUDA/cuDNN combination to match. [DirectML EP](https://onnxruntime.ai/docs/execution-providers/DirectML-ExecutionProvider.html) · [CUDA EP](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) | Justified only when Windows browser startup, scheduling or reliability misses an agreed desktop target. Use the same RTX hardware and model to isolate browser overhead. |
| NPU | ORT WebNN can request `npu` where supported. QNN targets compatible Snapdragon systems; OpenVINO supports supported Intel hardware. Each needs a supported driver, graph partition and operator set. A device flag or API probe does not demonstrate accelerator residency. [ORT WebNN](https://onnxruntime.ai/docs/tutorials/web/ep-webnn.html) · [QNN EP](https://onnxruntime.ai/docs/execution-providers/QNN-ExecutionProvider.html) · [OpenVINO EP](https://onnxruntime.ai/docs/execution-providers/OpenVINO-ExecutionProvider.html) | Defer to an identified NPU device and an explicit CPU/GPU control. Require an EP trace, latency including transfers, power and repeatability before counting an NPU benefit. |
| Sherpa-ONNX | Documents native/Android TTS and published Kokoro packages, including v1.0 and v1.1, along with benchmark examples on other hardware. Its packaged graphs and frontend can differ from this Web export. [Sherpa-ONNX TTS](https://k2-fsa.github.io/sherpa/onnx/tts/index.html) · [Project and licence](https://github.com/k2-fsa/sherpa-onnx) | A focused mobile or offline comparator is justified if desktop listening passes and the browser path cannot meet mobile memory, latency or install budgets. Select one exact package and record any quality differences caused by frontend or model changes. |
| Piper and Kitten | Current Piper implementation advertises local synthesis and GPL-3.0; voices have separate licensing. Kitten code and weights have separate licensing. Compact variants merit evaluation only with a named English voice and reproducible package. [Piper](https://github.com/OHF-Voice/piper1-gpl) · [KittenTTS](https://github.com/KittenML/KittenTTS#license) | One lightweight candidate can be useful after the Owner judges the Kokoro reference. Require British-English listening, licence review and smaller measured resource use. Indonesian needs an independently sourced model and native-speaker evaluation. |

Kokoro JS, Transformers.js and the ONNX weights identify Apache-2.0; ORT Web identifies MIT. The `phonemizer` wrapper declares Apache-2.0 and incorporates eSpeak NG, whose upstream carries GPL and component licences. Review the actual redistributed build, corresponding source obligations and model/voice notices before shipping. No weights or runtime packages are added by this milestone. The upstream Kokoro voice inventory identifies Emma and George as British-English voices. It supplies no Indonesian voice for this experiment. [Kokoro ONNX model card](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) · [Kokoro voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) · [Phonemizer](https://github.com/xenova/phonemizer.js) · [eSpeak NG](https://github.com/espeak-ng/espeak-ng)

## Proposed feasibility criteria

| Use | Candidate qualification proposal |
| --- | --- |
| Live AI | For one warmed session on each declared supported device, target p95 ≤ 450 ms from short-text request to playable audio, p95 ≤ 800 ms for short questions/sentences, paragraph/stream RTF ≤ 0.70, and zero audible underruns in an explicitly timed continuous test. Add 20 repeated trials across durations, cancellation/replay under load, and Owner listening acceptance for accent, stress and intelligibility. Cold startup remains measured separately. |
| Batch AI | 50/50 distinct valid outputs using one load per successful batch, p95 ≤ 3 s request-to-decodable WAV per vocabulary item, ≤ 120 s for the pack on a declared desktop or a separately agreed mobile target. Test resumability, cancel with bounded in-flight work, release and repeatable offline generation after explicit installation. Budget peak and post-release memory on each device. Owner listening applies to batch too. |

A single fixed run can nominate candidates against these provisional targets. It cannot meet the repeated-session, audible continuity, native accent acceptance or offline gates on its own.

## Owner listening and next research decision

Open `%LOCALAPPDATA%/Codex/ProLingo/B1-A-20261212/controlled-run/listen.html` and play matching rows at the same volume. Check clarity, naturalness, word stress, intonation, artefacts, truncation, and consistency across Emma/George turns. The included cases exercise British lexical pronunciation (e.g. schedule, bath, class and advertisement), contextual lead/read, punctuation, paragraph pacing and dialogue changes. Rate each case Pass, Concern or Fail and write down the exact word and profile for any issue. The browser checks audio structure and decodability. Subjective quality awaits the Owner.

The representative files and all per-item WAVs are individually named under the profile subdirectories beside `listen.html`. [Raw measurements](./b1-a-evidence/measurements.json) lists each relative WAV path and its source text, voice, timing, duration, size and PCM statistics.

**Recommend B1-B only after Owner listening review.** Keep Local Audio and explicit generation as the working product baseline. If the Owner accepts the reference clips, first qualify FP32 desktop batch and test warmed Live requests separately. Measure a repeated mixed-duration corpus, cancel/replay and actual audible onset or continuity. Verify a supported lower-memory path on a physical target using one explicitly installed model and a network-disabled generation run. Use a threaded WASM or native CPU comparator only if the intended device needs it. Investigate FP16 NaNs in a separate targeted graph/runtime experiment if the roughly 50% model download reduction would change the product decision.

## Reproduce

From the accepted research checkout with the locked packages installed:

```powershell
$b1Evidence = Join-Path $env:LOCALAPPDATA 'Codex/ProLingo/B1-A-20261212/another-run'
node scripts/benchmark-ai-voice-b1-a.mjs $b1Evidence wasm-q8 webgpu-fp32
node scripts/fixtures/ai-voice/b1-a-listening.mjs $b1Evidence
```

The destination must be new. The timed run used an isolated profile with the Lab on loopback port 5173. The runner now uses a dedicated loopback port (5197) and always opens a separate disposable profile. To test one profile, pass only its ID. Reviews use the existing measurements first. Rerun when comparing a specific device, environment, model revision or reproducibility failure. [Runner](../../../scripts/benchmark-ai-voice-b1-a.mjs) · [Benchmarked Lab module](../../../src/ai-voice-lab/benchmarkSession.js) · [Shared profiles](../../../src/services/audio/voiceEngines/kokoroLabProfiles.js)
