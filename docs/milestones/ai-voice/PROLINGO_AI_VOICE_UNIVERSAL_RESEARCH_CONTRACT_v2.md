# ProLingo AI Voice — Universal Research Contract v2.1

**Date:** 2026-12-12  
**Revision:** v2.1 — mandatory per-configuration acceptance centre and persistent campaign ledger  
**Track:** B — Independent AI Voice Research  
**Workspace:** `prolingo-ai`  
**Branch:** `feature/ai-voice`  
**Status:** Owner-directed research contract; implementation subject to the boundaries and acceptance gates below.  
**Baseline:** B1-A `bf896b999b87448ee221616809704db7eb0b9c7c`

## 1. Authority, transition and purpose

This contract supersedes the future execution sequence of the November Track B roadmap and the previously proposed B1-B instructions. It does not erase historical evidence, rewrite accepted commits or change Track A's release contract. B0 and B1-A remain completed engineering checkpoints. The B1-A listening assessment remains pending and can be performed in the new Studio using the preserved audio evidence. Neither B1-A nor this contract qualifies any engine for production.

The Owner wants to discover the most sensible free local TTS solutions for ProLingo: convincing British English and Indonesian pronunciation, natural and clear speech, acceptable batch throughput, low resource use and practical deployment. Rather than build a separate application for each engine or prescribe a long chain of implementation milestones, build one reusable research platform, qualify a broad catalog through it and use the evidence to select finalists. No fixed winner is assumed.

Read this contract, the canonical Track B Master Handoff, B1-A research report, existing Lab and research artifacts, repository AGENTS.md and applicable development contracts before planning. Preserve valid earlier evidence and avoid repeating completed work unless required for a meaningful controlled comparison.

### Accepted research facts

B1-A measured on Windows 10 Pro, Intel Core i5-10400, approximately 32 GB RAM and RTX 3070 8 GiB, with Edge 158 and the locked Kokoro JS runtime. WebGPU/FP32 produced 50/50 valid WAVs in 10.911 s, p95 305 ms; WASM/Q8 produced 50/50 in 129.205 s, p95 3.793 s. Each used one session. Sampled browser private memory maxima during the batches were 2,756 and 818 MiB respectively (not exclusive model RAM). Both yielded 64 valid WAVs overall. WebGPU/FP16 loaded but returned non-finite PCM on the first utterance; no valid audio was published. Treat this exact combination as failed, not all FP16 implementations as impossible. The 10 normal dist files matched B0 byte for byte according to the report. Pronunciation listening, Android, offline synthesis and Indonesian neural speech are still unqualified. Do not treat these results as quality acceptance or redo this benchmark without a specific reason.

## 2. Non-negotiable product direction

- AI Voice is a local **audio generation provider**, alongside the established online Edge TTS provider. No live neural playback, generation-on-Play, or mandatory neural streaming is required or authorised for this product direction. Historical streaming experiments may remain isolated diagnostics.
- Explicit generation, preferably batch; validate, save and reuse audio. Ordinary playback must never invoke model inference or require installed weights. A model may be unloaded or removed while its valid audio remains playable.
- No paid inference API, subscription, credits, or mandatory cloud inference for local candidates. Local API calls to the user's own PC are allowed. Initial downloads may require internet. Edge is a separately labelled online reference; its existing availability, terms and access constraints are not overridden by this contract. Do not bypass quotas, access restrictions or use undocumented premium credentials.
- British English (not generic English mislabeled as British) and natural Indonesian are the target languages. Evaluate them independently. A good EN-only model and a good ID-only model may both be selected.
- Desktop Windows PC is the initial research and qualification target. Mobile native/browser synthesis is a later feasibility question, not a condition for accepting a useful PC generator.
- Preserve the possibility of (a) directly supported local generation on qualified devices, (b) explicit batch generation on a personal PC server, (c) imported audio packs on playback-only devices. Recognising a provider/model/voice on a device does not imply it can install, load or generate it. Keep compatibility, installation, session readiness, generation readiness and audio readiness separate.
- All 35 initial candidates are to be investigated; no requirement to force every model to work. A candidate may legitimately be unsupported, unavailable, unsuitable, license-restricted, too resource-intensive, or redundant. Record concrete evidence instead of quietly dropping it. Expand the catalog when a relevant free local model is found.

## 3. Protected boundaries and delegated authority

Track B only. Do not modify Track A, production server, main application playback, Global Player, Book/Table/Text production behavior, canonical data stores, production Audio Staging, release versions or deployment configuration. Research artifacts and runtime dependencies must be isolated. Preserve the normal production build boundary; demonstrate that changes do not activate research code or model downloads in normal use. No push, deployment, production integration or activation without explicit Owner authorisation. No automatic changes to system drivers, security settings, global Python packages or privileged system configuration. No unapproved paid services or large downloads beyond an explicit Owner-approved disk/download budget.

Codex owns technical research, implementation planning, internal milestone names and sequencing, interface component choices, server stack, adapter architecture, storage layout, benchmark harness design and scoped tests. Choose a simple maintainable implementation. Reuse existing code when beneficial. No obligation to implement abstractions or future features prematurely. Make meaningful atomic local commits and document decisions, evidence and SHA. One active writer; preserve existing work and check actual HEAD/working tree before starting. If interrupted, inspect progress and resume only incomplete work. Do not create a new branch/worktree or reset existing changes unless justified and authorised as needed. Owner owns budget approval, subjective listening acceptance, final engine selection, mobile/device access and any production adoption.

## 4. Deliverable A — Universal Voice Benchmark Studio

One standalone research interface, usable on the Owner's PC. Reuse the current standalone Lab and B1-A capabilities where appropriate. It must support the following functional surfaces, not necessarily separate pages:

| Surface | Required outcome |
|---|---|
| Models | Search/filter catalog; engine family, model variant, exact source/version, languages, British voice evidence, runtime compatibility, license, download and installed footprint, install/load/unload/remove and real status. |
| Generate | Select one or multiple configurations, roles/voices, language, London scope and Split/Full representation. Preview eligible/unsupported/cached targets and download requirements. Explicit run, progress, cancel, retry and reuse. |
| Compare | Play the same target across configurations without regenerating; individual segments, units, cards and workspace compositions; A/B comparison, listening scores and notes. |
| Results | Persistent sortable metrics, source/provenance, hardware, runtime, logs, failures, coverage and status. Separate EN and ID results; show raw measurements as well as summaries. |
| Export/import | Original playable audio and metadata, benchmark CSV/JSON, portable HTML listening report, ZIP package; reopen/import for review without loading models. |

Prioritise research usability over production UI polish. Do not use fake readiness, generated audio, waveform, benchmark or quality values. A fixed engine adapter should not require a separate UI or duplicate batch, playback and export systems. The Owner should be able to prepare and run a multi-engine campaign from this one interface, rather than manually operate a terminal for each synthesis.

## 5. Deliverable B — Universal loader and isolated local voice server

Use a common provider-neutral generation contract, not one forced runtime for every model. Support Browser Host (existing Worker/WebGPU/WASM where viable) and Local Native Host (CPU/GPU, ONNX, Python, Rust or other appropriate upstream runtime). The Studio can use both; all results use the same validated research format and provenance.

Build a dedicated PC-local Universal Voice Server or equivalent isolated local host, including an Edge reference adapter. Inspect the existing ProLingo Edge implementation, reuse/copy only relevant authorised logic and contract, and keep production untouched. A complete production server clone is unnecessary unless demonstrably justified. Use independent port, configuration, working directory, logs, storage and credentials. Default to loopback; a browser on the same PC can use the local research interface. Future access from the Owner's phone may use an explicitly approved authenticated private connection; no public endpoint or unauthenticated remote generation. No arbitrary commands exposed through the interface. Use fixed, reviewed adapters, input validation, bounded resources, and isolated dependency environments; do not execute unreviewed downloads. Keep secrets out of logs/exports. Do not override service limits or retry excessively.

Common operations should cover discovery, capabilities, explicit install and verification, load/session state, generation, cancel, unload, result retrieval and errors. The exact interface and server technology are delegated to Codex. Version/pin runtime and model artifacts wherever feasible; record verified checksums and disclose when exact bytes/revisions cannot be verified. Keep model assets separate from generated audio and dependency environments. One heavyweight inference session at a time by default; reuse it for a complete batch; release it before the next incompatible/heavy session. Retain valid completed outputs if a run is cancelled or interrupted. Cancel must stop publication of unfinished outputs; disclose limitations of native cancellation. No model download or load during saved audio playback. No automatic installation of the full catalog.

A native process crash, unavailable GPU or dependency failure must not invalidate previously completed results or the rest of the catalog. Isolate engine-specific failure handling. Keep resource budgets, download sizes and disk usage visible; let the Owner approve substantial new downloads and dependencies. Prefer safe reproducible upstream installation procedures. Avoid committing weights, virtual environments, huge audio artifacts or secrets to Git; maintain durable local evidence and a compact tracked manifest.

## 6. Initial model catalog (35 candidate configurations, plus reference)

These are research leads, not verified compatibility or licensing claims. Resolve exact names and variants against current upstream documentation before installing. Group related runtimes, forks and quantisations by family; record duplicates and alternatives, retaining traceability to the original entries. If a listed name/version cannot be substantiated, mark it explicitly; do not invent an implementation. Additional Kokoro dtype configurations are eligible where useful and supported, but B1-A FP16 failure remains on record. Use official upstream packages when available.

| # | Candidate | Primary research interest / starting reference |
|---:|---|---|
| 1 | Kokoro 82M | British EN baseline; https://huggingface.co/hexgrad/Kokoro-82M |
| 2 | Piper TTS | Lightweight ONNX, named UK voices; https://github.com/OHF-Voice/piper1-gpl |
| 3 | Kitten TTS 0.8 Nano | Compact CPU; https://github.com/KittenML/KittenTTS |
| 4 | Kitten TTS 0.8 Micro | CPU quality/size tradeoff |
| 5 | Kitten TTS 0.8 Mini | CPU quality/size tradeoff |
| 6 | Kitten TTS 2 | Resolve exact available model |
| 7 | Kitten TTS 2 Nano/Pico | Resolve actual variants; no assumed availability |
| 8 | Pocket TTS | CPU; https://github.com/kyutai-labs/pocket-tts |
| 9 | Supertonic 2 | Lightweight ONNX, verify release |
| 10 | Supertonic 3 | EN/ID candidate; https://huggingface.co/Supertone/supertonic-3 |
| 11 | MeloTTS | British EN candidate; https://github.com/myshell-ai/MeloTTS |
| 12 | MOSS-TTS-Nano | Lightweight candidate; https://github.com/OpenMOSS/MOSS-TTS-Nano |
| 13 | Chatterbox Nano | Verify official release and runtime; https://github.com/resemble-ai/chatterbox |
| 14 | Coqui VITS VCTK | UK accent candidate; verify weights and voices |
| 15 | Phonon | Resolve exact upstream project, availability and license |
| 16 | ArboTTS Standard | ID; https://github.com/ARBO-TEAM/arboTTS |
| 17 | ArboTTS Small | ID lightweight candidate |
| 18 | ArboTTS Paradee-8M | Verify exact model and runtime |
| 19 | ArboTTS Piperlite | Verify exact model and runtime |
| 20 | ArboTTS Nina | Verify model/voice identity and license |
| 21 | LarasTTS | ID CPU; https://github.com/Urdemonlord/laras-tts |
| 22 | Pocket TTS Indonesian | Community fine-tune; verify exact source, lineage and license |
| 23 | Wikidepia Indonesian TTS | ID; https://github.com/Wikidepia/indonesian-tts |
| 24 | Meta MMS TTS Indonesian | Research reference; https://huggingface.co/facebook/mms-tts-ind |
| 25 | F5-TTS Indo V2 | ID community model; verify base and weight license |
| 26 | Qwen3-TTS Indonesian | Community fine-tune; verify exact artifact and license |
| 27 | VoxCPM2 | Higher-resource EN/ID candidate; https://github.com/OpenBMB/VoxCPM |
| 28 | Qwen3-TTS 0.6B | EN; https://github.com/QwenLM/Qwen3-TTS |
| 29 | Qwen3-TTS 1.7B | Higher-resource EN |
| 30 | Chatterbox Turbo | EN quality |
| 31 | Chatterbox Multilingual | Verify language coverage |
| 32 | OmniVoice | Verify exact source/languages/weights license; https://github.com/k2-fsa/OmniVoice |
| 33 | MOSS-TTS | Higher-resource quality comparator |
| 34 | Parler-TTS | Voice control; verify distribution terms |
| 35 | StyleTTS2 | English naturalness; verify checkpoint/voice rights |
| Ref | Edge TTS | Existing ProLingo EN/ID reference; online, separate latency and availability category |

Prioritise Kokoro, UK Piper voices, MeloTTS, Kitten, Pocket, Supertonic, ArboTTS and LarasTTS early for diversity and product relevance, but Codex may reorder based on verified feasibility. Investigate native Kokoro/Sherpa-ONNX and other relevant local models if worthwhile. A model that lacks British English may still be a diagnostic comparator, but cannot win the British category without listening and accent evidence. Noncommercial research licenses and distribution rights are distinct; inspect code, weights, voices, dependencies, datasets/reference permissions and output redistribution terms as applicable. Research-only models may only be run/exported within permitted rights. Unclear licenses block distribution and may block installation/use. Use provided or authorised voice samples only, no need to build cloning features.

## 7. Canonical benchmark material and comparison contract

Use the complete existing `A Journey to London` canonical Mixed fixture from `scripts/fixtures/uat4/journey-to-london.js` at the accepted baseline; pin its version/content hash. It contains four Cards (P1 Preparing for the Journey, C1 Buying a Train Ticket, P2 On the Train, C2 Meeting Another Passenger), 11 Units (3 paragraph sections and 8 conversation turns), 37 bilingual Segment pairs and speaker identities James, Ticket Officer and Emma, with narration. Do not invent, simplify or rewrite its text. Preserve authored text, translations, punctuation, role and ordering. Isolated fixture only; no canonical data import. The authored Segment is the comparison unit even when it contains more than one sentence. If a sentence subdivision is supported, it is a separate declared derived test with explicit boundaries.

Support quick representative segment/turn/section cases chosen from the same material; selectable full card, conversation-only, paragraph-only and entire Mixed workspace; language EN and ID independently; Split Segment and Full Unit independently. The full Split plan is 37 per language (74 for both); the full Unit plan is 11 per language (22 for both), giving at most 96 base targets for both representations and languages per eligible configuration, before any optional direct Full Card targets, repetitions, voice variants or deduplication. No claim that every engine supports both languages. Compute actual plan counts from the fixture, exact chosen voices and capabilities.

For longer generation, differentiate native single-request Full Unit/Full Card synthesis from automatic internal chunking and from post-generation composition. For mixed/multi-speaker audio, preserve speaker mappings; compose validated assets in exact order using a recorded pause policy. Do not silently flatten speakers to one voice, truncate text, fabricate alignment or compare composition speed as inference speed. Single-voice engines can be tested for single-voice quality with clear role limitations; multi-speaker coverage is a separate metric. Keep rate/default rendering and text comparable; disclose transforms, lexicon overrides, segmentation and model-specific differences. Assess both role-consistent conversation and narration where supported. Reading as a place name is a useful pronunciation case; document errors, not silent text edits. No new corpus required for this campaign; reuse B1-A 50-word evidence as historical Table feasibility, and defer broader Table qualification to product preparation if needed.

## 8. Deliverable C — Campaign, benchmark and candidate disposition

One campaign can select every eligible installed configuration and run them sequentially (not 35 simultaneous models). Provide a preflight plan with explicit unsupported/unavailable entries, language/voice scope, expected assets, existing results, model/dependency download sizes, resource limits and disk availability. Allow Quick Test for all feasible candidates, then full London runs for those passing validity/resource gates, with Owner control to run any selected viable candidate. For each of the 35 entries and relevant additional discoveries, record upstream verification, installability, tested scope, measurements or concrete disposition. Do not stop after three engines merely because the architecture proof works. Do not spend disproportionate effort rescuing unsuitable candidates; timebox troubleshooting and report evidence. Make blocked items reviewable rather than hidden.

Record exact PC environment, software versions, model/voice identities, settings and corpus identity. Measure cold acquisition and session creation separately where possible; distinguish cold first inference and warm repeated inference, per-target timings, total batch wall time, audio duration, real-time factor (generation duration/audio duration), p50/p95 when samples support them, errors and output coverage. Record install footprint including runtime dependencies, model file size and audio output size; CPU/GPU utilisation and peak sampled RAM/VRAM with sampling interval, baseline and attribution limitations where available; report unavailable metrics honestly. Keep Edge network timings separate from local inference. No invented measurements or broad claims from a single run. Avoid unnecessary repetition; repeat close or inconsistent finalists when it affects selection. Validate audio headers/codec, finite/non-silent samples, duration, decodability and completeness; subjective pronunciation and naturalness remain Owner decisions. Record clipping/truncation concerns and use the same listening volume or clearly marked normalised derivatives.

Use quality and pronunciation as gates before selecting a lightweight winner; do not average away serious mispronunciation. Report Pareto tradeoffs rather than a single mandatory score. Candidate categories include Best British EN, Best ID, Best CPU/low-resource, Best desktop quality and practical PC-only generator. Owner may choose several. Suggested priorities: naturalness, accent/pronunciation and clarity first, then batch throughput, memory, install footprint and reliability. No hard invented latency target; propose practical resource/throughput budgets using measured evidence, and request approval if they affect eligibility. No Live AI qualification required.

## 9. Deliverable D — Research audio library and export/import

Persist completed audio and results independently of active models. One immutable result identity should capture engine/model/version/runtime, voice, exact source text/channel/role, sound-affecting settings, segmentation and actual artifact encoding; validate references and checksums. Cache lookup must not silently conflate variants. Support skip validated existing outputs, force regenerate as a distinct explicit attempt, retry failed items, and interrupted-run resume without repeating accepted outputs. Keep historical runs traceable. Research storage is separate from application Staging.

Actual playable audio is a first-class deliverable. Store original bytes and codec; Edge MP3 remains MP3, native WAV remains WAV; no extension-only format change. Any converted or loudness-normalised listening copy is separately identified, leaving original bytes untouched. Enable immediate and later playback, A/B switching on the same target, individual target playback and full ordered compositions without inference. Preserve and import existing B1-A listening artifacts where available without rerunning inference. Save listening judgments and notes per language/configuration/target. Audio stored only on a server is not playable while that server is unavailable unless copied/exported to the client or otherwise accessible; prove independent playback using an accessible local export/import.

Export selected clips, configuration, whole campaign or all research as appropriate: original audio, optional derived previews, CSV/JSON raw metrics and summaries, versioned manifest, hashes, fixture/role mapping, license/provenance, logs with secrets excluded, and Owner notes. Portable HTML listening report should use relative paths and playable assets without an inference service. ZIP includes the selected allowed audio and evidence, not weights or runtimes by default. Import and validate before making results playable, preserve identities, handle duplicate/corrupt items safely and never execute imported content. Exports must honour model/output redistribution rights. Demonstrate round trip and playback after unload/when the generation server is stopped using imported/exported files. Provide the Owner paths to actual evidence and how to launch the Studio locally.

## 10. Execution strategy — outcome-based, not a rigid milestone chain

The former B1-B/B1-C/B1-D sequence is replaced by one research campaign with the following outcomes. Codex may sequence or combine internal packets and make scoped decisions without seeking permission for every ordinary change. Do not confuse freedom of execution with authority to exceed the protected boundaries.

| Outcome | Acceptance evidence |
|---|---|
| R1 — Universal foundation | Real generation through existing Kokoro browser, isolated Edge reference path if available and at least one independently implemented native engine; shared UI, session switching, output validation, persistence, replay, export/import. Edge outage or access restriction must be recorded, not bypassed. |
| R2 — Catalog expedition | All initial candidates accounted for; verified source/versions/rights and concrete status. Quick tests and full London benchmarks for viable candidates. Single-page multi-engine queue; incremental results and failures preserved. No need to wait for every subjective review before adding another adapter. |
| R3 — Owner comparison & research conclusion | Actual audio evidence and portable report; English/Indonesian listening and resource comparison; shortlisted candidates and documented tradeoffs. Final quality acceptance belongs to Owner. |
| R4 — Finalist qualification (later, separate approval) | Repeat relevant measurements, offline installation/inference, physical mobile where justified, optional personal server access, resource limits and licenses. No blanket requirement for all models on all devices. |
| R5 — Product adoption (later, separate approval) | Align existing gateway, RF, Staging, voice presets, transfer, Table vocabulary packs (50-word default proposal, individual addressable audio), Book scopes and Text. Track A Stable gate and Owner authorisation required; no production implementation in this research contract. |

Proceed through R1 and R2 as a single scoped research campaign, preserving checkpoints and evidence. R1 is an internal verification checkpoint, not a mandatory Owner stop unless a budget/permission/blocker requires a decision. A short preliminary report with catalog and download/resource budget may be required before large acquisitions; present a concrete plan and proceed with already authorised low-cost work. Do not block unrelated viable candidates on one failed engine. At R3, provide results for Owner listening and stop before final selection, device qualification or integration. Do not claim every candidate has generated audio when some are still blocked. If resource/time limits prevent full coverage, report the exact remaining work and resume plan rather than mislabeling the campaign complete.

## 11. Required evidence and final handoff

Keep a living campaign ledger under `docs/milestones/ai-voice/` with exact commit SHA(s), actual worktree/branch state, changed scope, source references, candidate statuses (discovered, verified, installed, smoke passed/failed, full benchmark completed, blocked, listening pending/accepted), reason codes, resource budgets, artifact locations, commands to launch/reproduce/import, raw metrics, results and unresolved questions. Preserve the B0 and B1-A reports as historical records. Update the canonical Track B Master Handoff to point to this contract and current campaign status, without rewriting history or claiming future stages complete.

At closure report: what is implemented vs only catalogued; candidate counts and disposition for every initial entry; actual successful generation/validation counts, unsupported languages/voices and errors; measured resource tradeoffs; where actual audio and portable reports live; listening acceptance pending or Owner-supplied; independent playback and import/export proof; isolation evidence for normal application and production server; exact commits and clean/dirty state; blockers, recommendations and next gate. Do not push. Stop for Owner review and selection. No integration with Track A.

**Research success is a defensible decision supported by audio and measurements, not a requirement that every model works or that all 35 are shipped.**

## 12. Mandatory acceptance system — Owner amendment v2.1

This section strengthens the R1/R2 foundation and R3 acceptance gate. Build the acceptance workflow into the same Universal Studio before the catalog expedition scales up. The platform is intended to be reused for future engines, model releases and runtime variants, not discarded after this campaign.

### 12.1 Single authoritative candidate registry and acceptance ledger

Register every one of the 35 numbered research leads in section 6 plus Edge TTS as the online reference, retaining stable IDs even when upstream verification corrects a name, merges duplicate leads or rules one out. Expand each verified lead into actual engine/model/version/runtime/precision configurations, supported languages and named voice profiles. Maintain a traceable parent-child relationship; do not pretend that 35 leads equal 35 executable configurations. Never silently remove a failed or rejected candidate. Newly discovered models use the same registry and acceptance flow.

Use one authoritative machine-readable research ledger consumed by the Studio and export/report pipeline. Avoid duplicate manually maintained status tables. The tracked compact catalog/summary must reconcile with the persistent local evidence store. Each candidate detail view must expose, independently:

- Upstream source, exact revision, model/voice identity, license and research/distribution eligibility.
- Available runtime and host, supported language/voice combinations, installation footprint, resource prerequisites and actual installed/loaded state.
- Engineering test state: not tested, preflight pending, blocked, queued, running, interrupted, smoke passed/failed, full benchmark pending/partial/completed, output validation passed/failed.
- Actual scope coverage: EN/ID separately; Segment, Full Unit (Turn/Section), Card and workspace composition; planned/eligible/completed/valid/failed/skipped counts and reasons. A passed quick test must not be presented as full qualification.
- Per-attempt timestamps, fixture revision, exact configuration, code/adapter version, raw timings, errors, resource telemetry, artifact paths and hashes. Preserve historical attempts, including failed tests and superseded model versions; never overwrite a failed result with a later success without keeping history.
- Owner listening state: pending, pass, concern, fail, or not applicable with reason; per-language, voice and scope judgments with notes and evidence. Automated validity is not subjective acceptance.
- Independent disposition: unreviewed, shortlisted, accepted for a stated usage scope, rejected, deferred or blocked with reason. A research PASS is not production approval.

An engine family must show aggregate child coverage and drill-down into each model/runtime/voice qualification. A model version, runtime or sound-affecting configuration change creates a new traceable qualification target; it must not inherit unrelated PASS results automatically. Installation changes must not erase benchmark evidence or Owner ratings. Keep B1-A evidence explicitly identified as historical: FP32 and Q8 passed the B1-A corpus, not yet the new London benchmark; FP16 failed on the recorded combination. Import retained playable evidence where available instead of rerunning B1-A.

### 12.2 Acceptance centre and campaign controls

Provide a dedicated Acceptance surface within the universal research interface, with live reconciled counts and filters by family/model, language, runtime/host, test state, coverage, license eligibility, Owner judgment and disposition. It must support one candidate at a time for manual inspection and a selected/all-eligible sequential campaign. One click can queue a reviewed batch; it must not launch all models concurrently, silently install unapproved downloads or run unsupported configurations. Present actual planned targets and blockers before confirmation. Show current target, progress, completed/remaining counts, elapsed time, failure reasons and results as they become available. Preserve completed results on interruption and offer Resume Missing, Retry Failed and explicitly requested Regenerate. Reopen the Studio after restart and recover ledger, queue state and audio references; accurately mark interrupted jobs rather than falsely reporting continued execution.

The detail panel should give the Owner the ability to listen to matching original or separately identified normalised clips, compare Edge TTS and other models on the same London target, inspect metrics, record acceptance notes, and export the selected evidence. Support a whole-campaign dashboard that makes it immediately apparent which entries have never been tested, which have valid clips but incomplete coverage, which failed, which await Owner review and which are accepted/rejected. No fake statuses, results or playable controls. Missing or corrupt audio must be flagged and cannot count as valid. Export and re-import must preserve acceptance records, attempt history and exact audio identities; duplicate imports are idempotent and conflicting records are reviewable, not silently overwritten.

### 12.3 Gate criteria and execution authority

R1 foundation is successful only when a real browser adapter, a real native adapter and the isolated Edge reference path (where service access permits) exercise the same ledger, queue, evidence and acceptance flow. Verify honest blocked/failed states, reopen/resume, distinct model variants, replay without inference, and export/import before scaling out. The first few adapters are proof of the foundation, not the end of the campaign. R2 must account for every catalog entry and actually attempt each verified, eligible, resource-approved configuration on the PC; quick gates first, then full London runs for viable candidates. Explicitly document reasons for any unattempted/blocked/deferred entries and the condition required to resume. No obligation to force every model to work or install every possible voice/variant; select representative British EN and ID voices and expose the exact tested coverage. Keep the platform capable of running remaining/new variants later without bespoke UI. Request Owner approval for large acquisitions or other actions outside the granted budget, continue unaffected eligible work, and report any incomplete coverage honestly. R3 is the joint Owner acceptance gate; Codex cannot mark subjective quality accepted without Owner-supplied evidence.

### 12.4 Usage recommendation and promotion gates

After listening and performance review, classify candidates by actual qualified capability, with separate flags rather than one misleading global readiness badge: PC local generation; potential direct mobile generation (unqualified until R4 physical-device evidence); potential personal PC-server generation for a mobile client (unqualified until R4 approved connectivity/security/reliability tests); imported saved-audio playback independent of inference; research-only/not selected. A successful but heavy model may remain a useful PC-only generator. A lightweight model may later be included alongside Edge TTS if device feasibility, licensing, audio quality and integration gates pass. A phone may recognise every supported provider/model/voice identity and play imported assets even if local inference is unsupported. Remote requests are explicit batch generation only; no live inference on Play, no paid inference service, no public exposure. The server must not be required for already-imported audio. These are selection recommendations and later product paths, not permission to implement mobile networking or production integration now.

Codex may decide technical design, order, internal checkpoints and scoped verification within the contract. The Owner reviews actual audio quality, resource tradeoffs, candidate selection and deployment scopes. Preserve every candidate's research disposition for future retesting; reject unsuitable models without discarding the evidence. No Track A changes, production activation or agent push. Stop at R3 with a working Studio, honest acceptance dashboard, complete candidate disposition ledger, playable audio and exportable research evidence.
