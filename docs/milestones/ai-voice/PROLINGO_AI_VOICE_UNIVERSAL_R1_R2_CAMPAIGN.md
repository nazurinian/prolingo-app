# Universal AI Voice Research campaign and R3 Owner handoff

- **Date** 13 December 2026 (Asia/Jakarta)
- **Workspace** `prolingo-ai`, `feature/ai-voice`
- **Authority** [Universal Research Contract v2.1](PROLINGO_AI_VOICE_UNIVERSAL_RESEARCH_CONTRACT_v2.md), especially Section 12
- **Accepted engineering baseline** `bf896b999b87448ee221616809704db7eb0b9c7c`
- **Contract baseline** `dc91b6ffce3fa9abb274110c48f7af81a19bdf9e`

## Owner evaluation

Open the [Voice Testing Studio](http://127.0.0.1:5221/ai-voice-studio.html). Start it from the repository with `node research/voice/server.mjs` if needed. Node 24 and the repository's installed dependencies are required. FFmpeg on PATH validates the original Edge MP3 and handles sample-rate conversion during composition. The Studio binds only to loopback. Its default storage is `%LOCALAPPDATA%\Codex\ProLingo\UniversalVoiceResearch`. An independent test or restore can set `PROLINGO_VOICE_RESEARCH_DATA` and `PROLINGO_VOICE_RESEARCH_PORT` to a new directory and local port before launch.

1. In **Acceptance Center**, choose a lead and select an authored London target. Compare the available originals at the same listening volume. Rate overall quality, pronunciation and accent, naturalness, and clarity. Note stress, missing speech, wrong pronunciations and any role mismatch. The same form accepts concern or failure.
2. In **Research Library**, filter by campaign and language. Play an existing byte-for-byte original or create an ordered unit, card or workspace WAV from complete saved sources. The composition stores its source clip IDs, voice and role order, and 120/240 ms pause policy.
3. In **Statistics & leaderboard**, choose British English or Indonesian and switch between split segments and full units. Compare p50/p95, generation-to-audio duration, resource fields, coverage and listener scores. Edge uses its own network-time cohort. Weights affect the ranking only. A full local ranking requires comparable coverage, scored Owner listening, accepted voices and measurements for the chosen dimensions. Mobile suitability is a desktop proxy pending physical evidence.
4. In **Voice Testing Studio**, choose supported configurations, a fixture scope and representation, then optionally map the four authored roles to voices. Use **Review plan** to inspect cache, prerequisites and unsupported targets. The executor runs one item at a time. A normal run reuses validated originals. Retry Failed, Resume Missing, and explicit Regenerate preserve previous attempts.

## Recovery and ownership

The quota interruption left implementation files and usable records on disk. The resumed campaign inspected branch and index, recovered the isolated Studio from the existing worktree, reused B1-A originals and the extant London runs, and kept the failed FP16 timeline. The foundation is `1407a564a2e0aaf169909bda68a5949acf4c0830` and the expanded campaign is `d82f904fa403997f3024424b590ada0002130e85`. The final Studio runtime is `82d06f2b51487f1a5be2e52849f498b5da8ea1e6`. The snapshot preserves the source fingerprint used for the final ledger read. Original B0 recovery and all 25 pre-sync research commits remain documented in the [Track B master handoff](PROLINGO_AI_VOICE_TRACK_B_MASTER_HANDOFF.md).

Track A is the separate `prolingo-app` worktree on `v6-beta` at `e1070f872620e8602d438a03c406728c3a38d1f4`. All campaign sources are in the standalone entry `ai-voice-studio.html`, `research/voice/` and Track B documentation. Production provider wiring, audio gateway, player, Staging, and release work stay in their own track. No paid inference was used.

## R3 gate status

**GO for Owner listening and comparison.** The R1 workflows were exercised with actual browser Kokoro, local native engines and the online Edge reference. R2 accounted for all 35 contract leads, Edge and the Windows control. Sixteen leads produced London audio, including both controls. Across 18 registered configurations there are 18 complete model–language pairs, plus partial or diagnostic coverage in the snapshot. Twenty-one leads remain catalogued without a runnable Studio configuration. Their exact rights, voice, runtime or sequencing conditions are in the ledger-derived [candidate inventory](universal-r1-r2-summary.json).

The idle ledger contains 62 campaigns, 913 London originals, 126 distinct historical B1-A clips and four saved compositions. The 1,058 attempt records preserve 1,041 successful validations and 17 failures. Failures include the historical Kokoro FP16 path, the first MMS and Sherpa loader approaches, and truncated Edge streams. The corrected MMS and Kitten configurations subsequently completed their intended benchmark coverage. The four compositions came from saved originals. The two workspace WAVs use 37 sources each, with three Kokoro voices for English and two Arbo Small voices for Indonesian.

Owner listening scores and decisions remain empty. Windows desktop inference has measured evidence for the listed configurations. Comparative GPU resource telemetry for the latest London run, export clearance for Edge and Hazel, remaining registry preflights and physical device qualification are open. Final selection and any move to R4 require Owner review.

## Architecture and reproduction

| Component | Evidence and entry point |
| --- | --- |
| Four Studio surfaces | [Studio](../../../research/voice/ui/Studio.jsx), [statistics](../../../research/voice/ui/statistics.js), [browser executor](../../../research/voice/ui/runner.js). The isolated Browser Worker executes the two pinned Kokoro profiles through the B1-A benchmark session. Browser caches are bound to an origin and profile. Saved audio uses the ledger. |
| Registry and loading | [Catalog](../../../research/voice/catalog.mjs), [hosts](../../../research/voice/hosts.mjs). Known assets are checked against size and SHA-256. Install requires explicit confirmation. Managed downloads maintain a 20 GiB free-space reserve. Executable runtime provenance and model installation are separate. Unloading or removing weights preserves saved audio and reviews. |
| Local hosts | The [Python worker](../../../research/voice/py-worker.py) serves Piper, Supertonic, Sherpa and OmniVoice. Dedicated paths run [Arbo ONNX](../../../research/voice/arbo-worker.mjs), [MMS VITS](../../../research/voice/mms-worker.mjs), [Laras](../../../research/voice/laras-worker.mjs), installed SAPI and the isolated Edge stream. Native hosts run in child processes. Use `powershell -NoProfile -File research/voice/prepare-runtimes.ps1 -Runtime <piper-1.9.1\|supertonic-1.3.1\|sherpa-2.0.4\|omnivoice-0.2.1>` for the pinned Python environments. Use `powershell -NoProfile -File research/voice/prepare-laras.ps1` for the local MSVC build. |
| Ledger and queue | [SQLite ledger](../../../research/voice/ledger.mjs), [queue](../../../research/voice/queue.mjs), [server](../../../research/voice/server.mjs). Each completed inference links the exact authored target, request identity, attempt, timings, SHA-256 and immutable BLOB. Expired leases become interrupted. SQLite transactions keep linked results and logs consistent. |
| Corpus and comparison | [London fixture](../../../scripts/fixtures/uat4/journey-to-london.js), [plan](../../../research/voice/london.mjs), [compositions](../../../research/voice/composition.mjs). Revision `08921cd667cd967cfb54e7abb4f58360b205c45ea42380a947999d657a6db82b`. Each language has 37 authored split segments and 11 Full Units. Units join the exact authored segments with one space. Engine-level chunking and saved compositions have separate provenance. |
| Evidence transport | [ZIP codec and B1-A import](../../../research/voice/evidence.mjs). Standard ZIP exports cleared originals. Private Owner ZIP adds eligible research-only originals for local review. Edge and Windows originals remain playable in the Studio, with export clearance pending. Imports verify fixture, recorded identities, codecs, length and SHA-256 before commit. Imported judgments remain review evidence. |

The SQLite file `voice-research.sqlite` is the authoritative local evidence store. The tracked [compact snapshot](universal-r1-r2-summary.json) derives candidate coverage, exact run IDs, terminal outcomes, timings and reasons from it. Recreate the snapshot with `node research/voice/report.mjs` against an idle server. The database and portable packages hold the original audio. Use a standard SQLite online backup or copy the database after clean server shutdown, preserving the WAL too if present. Keep backup copies in a separate directory.

## Verified portable evidence

The review directory is `%LOCALAPPDATA%\Codex\ProLingo\UniversalVoiceResearch\R3-Owner-Review-20261213`. Keep the private package there. Each ZIP contains a versioned manifest, measured attempts in CSV and original clips with export clearance. Extract a ZIP and open `listen.html`. The report uses relative media paths. Scope by configuration or campaign for re-import. The Studio permits uploads up to 95 MiB per archive. The whole campaign package is available for offline listening and audit.

| File | Contents and verification |
| --- | --- |
| `campaign-private-all.zip` | Whole-campaign review archive, 295,656,420 bytes. SHA-256 `4d16c07d73bffd87cb4d4c212889928b38ff9305b3929f2f60d2a1ffc6564ffa`. Includes attempt history and all currently exportable audio. |
| `kokoro-portable.zip` | Kokoro WebGPU originals and saved workspace, card and unit compositions, 32,522,401 bytes. SHA-256 `10752aa217a5531d4a4ac1ca7df159888226b55198bcec6b006d6cd397b8868a`. |
| `indonesian-portable.zip` | Laras originals and metrics, 18,777,407 bytes. SHA-256 `3b796d342b11580176156dff62b8278122398ff4180df15451fb67409fa1a053`. Private Owner review. |
| `voice-research-checkpoint.sqlite` | Reopenable SQLite checkpoint with 1,037 distinct audio blobs, including Edge and Hazel. SQLite `quick_check` returned `ok`. To restore, copy this file as `voice-research.sqlite` into a new research data directory and start the loopback server against that directory. |

On a disposable port and fresh database, the English Kokoro export added 343 records and 108 blobs. The second import added zero records or conflicts. The private Indonesian MMS export added 160 records and 48 blobs. The second import added zero records or conflicts. A fetched original for each passed its retained digest. Headless Edge then played an English clip and an Indonesian clip from their extracted HTML. Both audio playheads advanced while port 5221 had no listener. Those tests used `kokoro-roundtrip-actual.zip` (SHA-256 `9016bdac7dfdd74df60e92246719d35199fdf6b7a57ffe9b18eab37ce9609498`) and `mms-offline-proof.zip` (SHA-256 `88bb7baa9b22b67096df5bb85925fae33d640338ecc96842f8be0d5a85795fc1`).

The refreshed listener bound to `127.0.0.1:5221`. The Vite middleware WebSocket was explicitly disabled after a second local instance exposed its default auxiliary port. Checks confirmed the auxiliary port was closed and conflicting Host and Origin requests received HTTP 403. The served entry and stylesheet omit Vite's hot-reload client. Edge rendered all four surfaces at a 1440 × 1000 viewport and Acceptance Center at 360 × 800, with no page errors or horizontal overflow. The final Kokoro and Laras packages both played with the generation port closed. Screenshots and playback results are in the review directory. The application build from the foundation matched the B0 reference in all ten output files. Campaign changes since that verification touch only the isolated research entry and documentation.

Focused checks covered all 96 London positions, cache identity, explicit regenerate preflight, lease recovery, cancellation, format validation, scoped ZIP round trips, duplicate and corrupt imports, and unknown ranking metrics. A disposable Piper teardown verified that unload ended both the Windows virtual environment launcher and its interpreter. The test had no campaign records. Scoped lint and Python and PowerShell parsing also passed.

## Measurement interpretation

The benchmark host was Windows 10 x64 build 19045 with an i5-10400 (12 logical CPUs), about 32 GiB system RAM and RTX 3070 8 GiB. Browser runs used Edge 158.0.4370.61 and the existing pinned Kokoro browser assets. Native paths use the exact versions in the catalog and run rows. CPU time and RSS are worker/process measurements where reported. RSS is sampled at completed targets and can miss spikes. Edge measures online round-trip generation. Browser worker compute and local process timings have different attribution boundaries. Raw measurement and acquisition periods are available in the ledger. The report's batch wall time includes queue orchestration and any pause between attempts. A cache hit contributes its original measurement to a like-for-like coverage view. Full Card and workspace WAVs are composed from saved outputs. The direct inference benchmark ends at Full Unit.

Numeric validation confirms a complete supported WAV or decodable MP3, nonempty audible PCM, and the recorded duration, peak and clipping count where available. Intelligibility, accent, language and audible text completeness belong to listening review. The registered local voice mappings are explicit. Single-voice candidates retain authored role identity.

The recovered B1-A Table corpus was kept separately from London. B1-A has historical host-GPU telemetry and failure evidence. Comparable attributable GPU/VRAM and browser CPU/RSS are unknown for the London browser runs. Physical mobile, first install with network disconnected, storage-constrained devices, and personal PC-server access are later R4 tests.

Piper, the Arbo ONNX worker, MMS, Supertonic and Sherpa keep their native sessions warm within a run. Laras v0.2.1 launches its pinned CLI per target. The ledger retains the CLI's synthesis and fixed-prompt conditioning times and the observed child wall time, which includes graph loading and WAV creation. The Windows build used the upstream Cargo lock and Rust 1.92.0. Its runtime binary measured 23,440,384 bytes. Toolchain, build cache and source together used about 1.58 GB during provisioning. The measured runtime-plus-model footprint excludes those build tools. OmniVoice uses local Torch CPU with four threads, FP32, 16 decoding steps, a fixed seed and designed voice instructions. Identify it as a particular desktop configuration when interpreting speed, memory and listening results.

### Observed split-segment comparisons

These local rows each cover all 37 authored segments. Inference times exclude initial model loading. RTF divides the sum of inference times by the sum of audio durations. The table is an engineering sample. The [snapshot](universal-r1-r2-summary.json) carries both representations, the separate online cohort and all raw comparison values.

| Language | Configuration | p50 | p95 | RTF |
| --- | --- | ---: | ---: | ---: |
| EN | Piper Cori | 148 ms | 258 ms | 0.043 |
| EN | Kokoro WebGPU FP32 | 559 ms | 1,147 ms | 0.126 |
| EN | Kokoro WASM Q8 | 13,061 ms | 16,358 ms | 2.679 |
| EN | Pocket Sherpa INT8, English diagnostic | 1,473 ms | 2,705 ms | 0.570 |
| EN | OmniVoice CPU FP32, British instruction | 18,098 ms | 24,855 ms | 4.764 |
| ID | Arbo Small v2.1 | 175 ms | 259 ms | 0.053 |
| ID | Arbo Paradee INT8 | 438 ms | 586 ms | 0.075 |
| ID | Arbo Nina INT8 | 1,112 ms | 1,473 ms | 0.242 |
| ID | Supertonic 3 CPU | 1,380 ms | 1,717 ms | 0.229 |
| ID | Laras CLI INT8 | 2,350 ms | 2,970 ms | 0.417 |
| ID | MMS CPU Q8 | 7,497 ms | 12,756 ms | 1.319 |

Piper is a useful speed comparison against the multi-voice Kokoro profiles. Arbo Small and Paradee provide low-resource Indonesian comparisons. Supertonic, Laras, MMS and OmniVoice offer different front ends and voice designs for a listening comparison. The first OmniVoice English Full Unit used 88.2 seconds of CPU inference for 20.5 seconds of output. That cost matters for a batch workflow if the Owner prefers its audio. Sampled memory and the model-plus-runtime footprint are also available. The current OmniVoice installation with its pinned CPU runtime measured 7.36 GB.

## Upstream distinctions and remaining research

- **Edge service reliability.** The single targeted retry recovered both missing Indonesian segments and five missing Full Units. Indonesian coverage is 37/37 split and 8/11 Full Units. `C1_T4`, `C2_T2` and `C2_T4` each closed before `turn.end` on the retry. The incomplete streams were rejected and the original failures remain in history. British English has complete Edge coverage. This is an online reference, with its network timing reported separately.
- **British English.** Compare Kokoro, Piper Cori, Edge and the installed Hazel control before choosing finalists. Pocket's fixed, authorised Alba reference and Kitten's Sherpa voice IDs provide English diagnostics outside British ranking eligibility. The Kitten path uses the pinned EN-US lexicon. The Coqui VCTK conversion is on disk and fingerprinted, with its speaker mapping and British eligibility unresolved. [Kyutai voice permissions](https://huggingface.co/kyutai/tts-voices), [Sherpa Kitten models](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/kitten.html), [Sherpa 2.x phonemizer migration](https://k2-fsa.github.io/sherpa/onnx/faqs/update-v1.x-to-v2.x-espeak-ng.html), [Coqui speaker mapping issue](https://github.com/coqui-ai/TTS/issues/2258).
- **Indonesian.** Compare the two established small Arbo voices, the multi-voice Small release, Supertonic, Meta MMS, Laras and OmniVoice. Arbo uses a tracked approximate Indonesian front end, so pronunciation is a specific Owner review point. MMS uses a community Q8 conversion of Meta's noncommercial voice. Laras and the independent Pocket Indonesian runtimes share a checkpoint family and have separate qualification. Supertonic also produced four generic English diagnostics. Its British accent provenance remains open. [Arbo releases](https://github.com/ARBO-TEAM/arboTTS/releases), [Meta MMS Indonesian](https://huggingface.co/facebook/mms-tts-ind), [Laras source](https://github.com/Urdemonlord/laras-tts/tree/abf3b850e5004f7a551bd3577dfed8ee3ff42dad), [Pocket Indonesian checkpoint](https://huggingface.co/anak10thn/pocket-tts-indonesian/tree/382fe85ca848546efb04bf1b7fdba78c6396e2ce).
- **Unattempted candidates.** Each registry entry and the snapshot carry the upstream source, available rights and the condition required to resume. Relevant comparisons include Melo EN-BR after its frontend and speaker mapping are pinned, a separate Pocket Indonesian runtime, and a pinned VoxCPM2 trial after voice setup and Windows memory fit are verified. [Melo upstream](https://github.com/myshell-ai/MeloTTS), [VoxCPM2](https://openbmb.cn/docs/en/guides/voxcpm/voxcpm-2).

Owner quality, production eligibility and final candidate selection are pending R3. A configuration can be an eligible desktop comparison while mobile, accessibility, product packaging, licensing or transfer remain open.
