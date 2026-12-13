# ProLingo AI Voice — R3-UX Refinement Addendum

Date: 2026-12-13
Workspace: prolingo-ai
Branch: feature/ai-voice
Baseline: a00c439c05cea7a21222efd79d3a6c6b6ec99596
Authority: Universal Research Contract v2.1 and R1/R2 Campaign Report.

## 1. Goal and execution

One focused implementation batch before manual R3 Owner evaluation. Make the existing Universal Voice Studio understandable to a human user without losing research capabilities. This addendum governs UI/UX refinement only; the original research contract, evidence and candidate dispositions remain authoritative. Do not reopen R1/R2 or expand research scope. Use the existing implementation and data, not a new app, mock-only UI or parallel Simple/Research modes. The implementer owns component layout, responsive styling and internal sequencing. No separate planning/audit milestone. Start implementation directly after a focused inspection of the affected surfaces.

Core design principle: hierarchical configuration from basic choices at the top to results at the bottom, with progressive disclosure of technical detail. Human-readable provider/model/voice labels first; exact identifiers remain accessible in details. Compact summaries, clear selection state, truthful status labels, consistent spacing, readable units and accessible keyboard focus. Retain the existing theme where practical. Do not spend the batch on decorative redesign.

## 2. Voice Testing Studio — authoritative hierarchy

Use one vertical workflow, in this order:
1. Provider — choose the AI voice product/family, not a raw configuration ID.
2. Model & Language — one level, two related selectors. Model options depend on provider; supported languages depend on model. The combination determines eligible voice options. Keep model version and necessary runtime/precision distinction visible; use existing catalog metadata and do not invent product/model names.
3. Voice — available voices from the chosen model/language, with role mapping when relevant. Use human-readable labels; optional preview plays already available matching audio, never silently triggers inference.
4. Generation Settings — compatible runtime/precision and supported parameters, cache reuse/regenerate policy, model install/load/unload controls and truthful prerequisite status as applicable. Fold advanced technical settings; preserve access and explicit installation consent. If runtime changes available voices, reconcile the selection safely before generating.
5. Testing Material — existing canonical A Journey to London fixture, scope, Split/Full representation and target selection. Do not change text or benchmark semantics.
6. Generate — review exact plan, execute, cancel, resume missing, retry failed and explicitly regenerate through existing controls. Preserve multi-configuration campaigns with a clearly accessible batch selection/summary; the ordinary single-provider flow must not remove batch functionality. Keep active progress visible; collapse historical queue by default. Invalidate stale review plans when relevant selections change.
7. Results — actual current run audio and measured benchmark summary at the bottom, linked to the saved run in Research Library. Show coverage, successful/failed/cached targets and unknown metrics honestly. Provide playback, review and applicable existing export access; no invented metrics or duplicate evidence storage.

Compatible downstream selections may be preserved; incompatible selections must be visibly reset/reselected. Never silently run an unintended provider, language, voice or stale plan. No fake controls or generation on selection/playback. Do not force every existing configuration into an identical capability set.

## 3. Research Library

Use a navigable hierarchy: Provider → Model & Language → Voice → Test History → Audio & Benchmark. Model/language share a level; preserve exact configuration/run and role identities. Keep multi-voice compositions and mixed-role runs accessible without falsely assigning them to a single voice. Provide clear back/breadcrumb navigation, compact counts and search/filter shortcuts. Do not render every audio or the full workspace transcript at once. Compact player rows; short text preview with expand/detail; paginate or progressively reveal lists. Retain originals, composition, saved sequence playback, existing import/export scopes, rights checks, metadata, attempt history and links into listening review. Do not change underlying identity, source bytes or storage. Research Library and Testing results must read the same authoritative ledger.

## 4. Acceptance Center

Provider-grouped candidate/model overview, with clear counts and statuses for registered, runnable, engineering coverage, pending listening, accepted/rejected/deferred/blocked. Show all existing leads, including the 21 without runnable configurations and their recorded reasons; distinguish engineering validation, installation readiness, owner judgments and disposition. Group/collapse secondary filters and provenance/hash/log details. Do not infer acceptance from audio validation.

Make listening comparison a direct workflow: select language and one existing authored target/representation, then show matching saved audio across comparable candidates, with provider/model/voice labels, compact playback and existing review form/notes. Reuse the current comparison and judgment functions, preserve exact clip/target/voice attribution and role context, and avoid requiring navigation through unrelated candidate detail to hear another matching clip. Retain existing candidate disposition and usage-scope controls. No automated subjective acceptance.

## 5. Statistics & Leaderboard — presentation plus narrow ranking correction

Present scope (language, representation, local versus online cohort), then criterion, compact summary/leaderboard, comparison charts, detailed metrics/weights and individual model details as needed. Language-first filters are appropriate here because this is cross-provider comparison, not provider configuration. Use actual measured data from the ledger. Human-readable names and units, concise explanations of p50/p95/RTF and unknown values. Keep system voice controls and online reference distinguishable from local neural candidates.

Correct the current single-metric ranking gate in research/voice/ui/statistics.js: a measured speed ranking must not depend on subjective Owner Acceptance. For objective metric rankings, use finite measured values and existing comparable cohort/coverage boundaries; clearly label incomplete/unknown/noncomparable rows and exclude them from ranked complete results. Preserve environment/timing attribution rules, including local vs online and CPU/RSS host comparability. Do not fabricate missing metrics, convert unknown into zero, or rank cached read time as inference. Keep quality/listening and overall weighted qualification gates distinct; do not weaken the existing accepted-voice and coverage requirements for a final qualified overall ranking. A provisional engineering ranking is explicitly not final model acceptance; mobile suitability remains unqualified until physical-device evidence. Keep raw metrics, adjustable weights and existing qualified scoring. Do not alter benchmark measurements or rewrite historical results.

## 6. Protected scope and efficient verification

Prefer changes in research/voice/ui/ (Studio.jsx, statistics.js, existing styles and narrowly related UI components/helpers). Reuse existing runner/server APIs; preserve provider adapters, inference, runtime provisioning, SQLite schema and records, queue execution, fixture, fingerprints, original audio, validated import/export, licenses, and all research evidence. No new engines/models, downloads, reruns of research benchmarks, server redesign, Track A changes, production integration, deployment, paid calls or destructive cleanup. If a necessary UI feature cannot be achieved with current APIs, report the specific blocker instead of broadening the backend scope.

Perform only focused checks for the changed workflow: desktop and narrow viewport navigation/layout/focus; provider→model+language→voice dependency and stale plan safety; actual saved results/queue access; grouped library playback and existing export/review entry points; same-target listening and exact attribution; speed ranking before owner ratings, unknown/incomplete/comparison separation, and unchanged final qualification behavior. Use existing saved evidence and lightweight focused fixtures; if a live generation smoke is indispensable, use only a small already-installed target in an isolated test context and preserve evidence. No full benchmark, broad audit, dependency churn or unrelated full-project work. Verify changed-file scope and do not modify real acceptance judgments during automated checks.

One scoped local implementation commit after relevant verification. Report exact SHA, changed files, what works, focused verification results and any real blockers; provide the existing launch command and a short owner test path. Stop for Owner UI UAT and listening evaluation. No push without separate Owner authorization. No final selection or R4 activation.
