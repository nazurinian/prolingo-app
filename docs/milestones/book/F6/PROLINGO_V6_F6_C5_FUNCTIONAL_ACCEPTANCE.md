# ProLingo V6 F6-C5 Independent Functional Acceptance

**Decision: CONDITIONAL GO for F6-D.** The scoped fixture checks cover the integration risks and the corrected regressions. Owner UAT and R2 qualification remain open. This decision does not grant UI Freeze, deployment or release approval.

The review started from `05a501ecc6d00c0c73d46dad156291c00bc02193` on `test/text-v2-uat`. It used loopback Text UAT, headless Microsoft Edge, disposable Book QA libraries, local MP3 fixtures, stubbed speech voices and mocked synthesis. Recorded samples and Reader recordings played through real browser `HTMLAudioElement` instances. No owner storage or live provider was involved.

## Checkpoint and corrections

The interrupted checkpoint had the pinned HEAD, zero staged files, three edited runtime files, two new C5 fixtures and two existing fixture edits. There was no C5 commit or report. The sample fixture and C2/C3-B-HF1 regressions had already passed. The four-cast browser fixture had reached completed retry and saved the selected-holder preset. Its next assertion looked for a `mode` field where the recipe schema uses the presence of `selected`. The resumed check verifies the stored representations and exact selected owner UIDs directly.

| Severity | Failure and trigger | Correction |
| --- | --- | --- |
| High | Hold Reader’s 120 ms launch handoff, start a verified stored sample and release the handoff. The sample’s native media kept playing when Reader speech started. | The sample host declines audition while Reader has a pending owner and requires a completed pause before playing alongside an existing owner. An audition of an already paused Reader never supplies its own Resume Reader action. Global transport, Book change and disposed connection clear stale audition ownership. |
| High | Configure four bilingual casts, start Review Download, hold the returned plan, edit a holder’s pitch and then release the original plan. Confirm reappeared for the earlier intent. | Reviews are tied to the editor revision and the selected Book. A changed holder, method, contextual route or Book invalidates the earlier review. The UI ignores that response and the canonical confirm path retains its freshness checks. |
| Medium | Deliver a media `error` while the sample’s `play()` promise is pending, then settle the earlier promise. At the original code path, the terminal callback detached the audio without invalidating the pending completion. | Terminal media callbacks invalidate the audition token before detaching the element. The focused fixture also covers a rejected play, natural-end handling, Stop while loading, rapid replacement and explicit resume of the captured Reader. |

## Fresh evidence

Browser switches below run via `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs`. The tests preserve the existing C3-B and C4 screenshots.

| Check | Verified behavior |
| --- | --- |
| `--f6-c5-sample` | Distinct pitch variants use distinct exact runtime fingerprints. Deferred Reader launch refuses audition. Mock speech transport and native Local Split and stored Full playback yield to one native sample. Resume preserves the captured recorded position, source, representation and session. Already-paused Reader, Global Player Start/Resume/Stop during audition, held reads and media errors, play rejection, end events, area/modal exit, Book switch and connection disposal were exercised. |
| `--f6-c5-batch` | Actual B7 controls save four independent bilingual Combination holders and pass 48 jobs to one plan. Exact per-owner, per-channel tuples verify role pairing, render variants and a selected bilingual Split Sentence. Reverse duplicates and the delayed stale approval were challenged. Cancel after verified commit, explicit retry, zero remaining work and visible EN/ID inventory were checked. The selected-holder preset retains only the authorized sentence scope. Player Settings updates, duplicates, explicitly activates and deletes the active preset while preserving the copy. |
| `--f6-c4 --no-screenshots` and `--f6-c3-b --no-screenshots` | Browser activation, Player and TTS navigation with return focus, one dirty draft and leave guards, generated EN and imported ID inventory, sample availability, eight-preset UI fence and width checks. Three Single holders exercised mixed EN/ID choices and independent scopes. Ready and Batch labels, pitch/full unlock, partial cast setup, combined confirmation and the Save as Preset entry were exercised. |
| `--f6-c1` and the C1 preference/HF1 Node suites | 7 Node tests passed. Browser refresh, second-tab lock/conflict, independent ordinary banks, exact local identities, fallback, coverage status and Reader resolution. The accepted pre-C1 writer isolation and legacy rollback rule still apply. |
| `--f6-c2-a`, `--f6-c2-b` and `--f6-c2-c` | Legacy retention and one draft authority, atomic publication and stale rejection, actual Reader live/mixed source resolution, scoped override and expiry, explicit activation and non-destructive deletion. Multi-preset physical deduplication, distinct owner bindings, exclusion of Live-only work, cancellation, missing-only retry and stale service confirmation. |
| `--f6-c2-d` and `--f6-c2-hf1` | V1 archives, V2 Live-only metadata and Mixed companion round trips. Lossless recipe remapping, verified byte reuse, inactive import, malformed/unsupported rejection and truthful Listening omissions. Independent channels, contextual composition, hierarchical preset drafts and atomic role overrides. |
| `--f6-c3-b-hf1` | Four Single holders and 55 bilingual cast jobs through the canonical service. Exact deduplication and owner bindings, stale review rejection, resource ceilings, committed cancellation, missing-only retry and inventory growth. Authored-order Full Conversation, scoped Preset versus All, and Portable Package remapping of saved scope. |
| `--f3-a2` | Browsing another Book retains the captured owner, including pending Full work. Explicit replacement, stale speech callbacks, hidden recipe/source invalidation and connection disposal were challenged. |
| Scoped ESLint and `git diff --check` | No lint findings added relative to the accepted starting point. The existing lint counts were 167 in `App.jsx` and one each in the Download area and sample service. The patch passed whitespace validation. |

The Default holder limits remain four holders, 2,048 expanded jobs and 16,384 captured targets/inputs or planned rows. The canonical executor retains 32-item and 64 MiB commit limits. The Preset route continues to enforce its eight-preset limit. A saved V2 recipe with HF1 heading intent or the optional `downloadScope` field needs an aware reader. Historical V1 remains readable. Protected ordinary preferences continue to use the HF1 authority and its existing rollback isolation.

## Acceptance ledger

**Fresh** marks specific independently exercised behavior. **Reused** identifies accepted evidence for an unchanged behavior, with its source. **Owner** marks a manual acceptance item. **R2** marks device or live-provider qualification. Where a row has multiple statuses, the evidence is limited to the stated checks.

| Case | Disposition and evidence |
| --- | --- |
| O01 | Fresh — C3-B expanded Player system boxes independently. C4 routed between Player and Audio TTS. The C5 Local flow required an explicit activation. |
| O02 | Fresh — C4 contextual TTS route opens the intended editor and restores focus. C1 verifies EN/ID ordinary intent. Owner — assess the many-role editing flow. |
| O03 | Fresh — C1 reads separate ordinary arrangement banks after refresh and exercises second-tab conflict. The HF1 Node checks cover unrelated preference preservation. |
| O04 | Fresh — C2-B strict Auto and C2-D preservation of unavailable voice identities with fixture voices. R2 — compare actual Edge, Chrome and device voice catalog/source labels. |
| O05 | Fresh — C1 and C4 verified exact Local availability, unavailable and ready statuses. C3-B exercised partial coverage and missing work eligibility. |
| O06 | Fresh — C1 ordinary Combination and Single resolution and C2-HF1 role scope. C5 rechecked Local activation and Reader playback against exact stored profiles. |
| O07 | Fresh — C4 Local and Preset contextual navigation, return focus and guarded transitions. C2-HF1 verifies the exact contextual requirement. |
| O08 | Fresh — C3-B Single and partial Combination through the shared editor. C5 compares all selected Split tuples against the four configured casts and authored roles. |
| O09 | Fresh — C3-B-HF1 verified reuse and deduplication. C5 captures rate/pitch per holder and retries verified missing work. |
| O10 | Fresh — C3-B first Save as Preset, and C2-A empty/incomplete draft and explicit publication. C5 checks selected-holder save keeps the prior playback selection. |
| O11 | Fresh — C2-A source types, C2-B live Reader playback and C2-C Live-only exclusions. R2 — playback on actual device voices and non-downloadable voices. |
| O12 | Fresh — C2-A publishes incomplete valid intent and C4 presents separate contextual Download. Owner — assess missing-recording guidance during normal use. |
| O13 | Fresh — C2-B actual mixed Reader resolution. C2-C excludes live primaries, and C2-D transfers Mixed recipes. |
| O14 | Fresh — C2-A Save As and discard, C5 Player Settings Update and Duplicate, and C2-HF1 scoped override without preferred/recording intent mutation. |
| O15 | Fresh — C2-B scoped override expiry and fresh-start resolution. C5 download completion leaves playback selection unchanged and refreshes saved coverage. |
| O16 | Fresh — C2-C one physical synthesis shared across distinct owners and preset references. C4 enforces the Preset selection entry bound. |
| O17 | Fresh — C2-C excludes live-only slots from recordings. Reused — the C2 handoff documents explicit Save As/review for changing source intent. |
| O18 | Fresh — C1 coverage classifications and C2-B strict Auto versus explicit fallback and missing voice. C4 checks unavailable exact sample controls. |
| O19 | Fresh — C5 full four-cast plan and exact Split tuples. C3-B-HF1 additionally verifies authored Full Conversation input order, Full storage and exact scoped preset. |
| O20 | Fresh — C1 refresh/cross-tab, C2-A stale drafts, C2-B active revision, C5 explicit preset activation and active deletion, C2-D rejected imports and F3-A2 captured-owner invalidation. |
| O21 | Fresh — C5 asserts native Local media pause/resume together with captured Global Player source, representation and session. F3-A2 verifies captured context through navigation. R2 — system media metadata, position and lock-screen controls. |
| O22 | Fresh — C2-D V1, Live-only and Mixed archive round trip, inactive import and unchanged active selection. C3-B-HF1 verifies scoped recipe owner remapping. |
| O23 | Fresh — C3-B and C4 emulated mobile and desktop width/focus checks. Owner/R2 — physical touch, full keyboard traversal and real file picker. |
| O24 | Reused — B6/C2 model separates exact live identity, recorded engine/render identity and actual runtime source. Fresh — C1 identity and C5 pitch-specific fingerprint. No additional engine implementation required. |
| O25 | Fresh — C2-C explicit assignment and disambiguation. C2-HF1 applies base choices only with eligible evidence, otherwise exact exceptions. C5 saves exact selected scope. |
| O26 | Fresh — C3-B empty landing, actions and explicit Download editor. C4 import navigation. Reused — C1 verified coverage and repair distinctions. |
| O27 | Fresh — C3-B and C4 landing and exact contextual action. C2-HF1 single catalog projection and independent channels. C5 EN/ID inventory after retry. |
| O28 | Fresh — C3-B and C4 responsive layouts and focus return on fixture-sized Books. Owner — long populated library and many-role navigation on desktop and phone. |
| O29 | Fresh — C4 one-editor/dirty navigation guards, C2-A publication/staleness, C2-B empty activation and explicit fallback policy. Owner — walk through each contextual entry. |
| O30 | Fresh — exact verified sample identity, exclusive media ownership, stopped callback or media failure, and non-destructive recipe deletion. Reader handoff and terminal callback fixes are included. R2 — native voices and audio focus. |
| O31 | Fresh — C2-D V1/Live-only/Mixed portability, unsupported metadata rejection and Listening omissions. R2 — portability across real native browser installations. |
| O32 | Fresh — C3-B/C4 four-area layout and designated landing. Owner — unassisted find, download, import, play and change-one-voice walkthrough. |
| B7-01 | Fresh — C3-B empty Available Local Audio landing with separate Download and Import entry. C4 preserves read-only EN/ID inspection. |
| B7-02 | Fresh — C3-B blank initial holder, count and shared editor. C5 saved four distinct holder rows in one summary. |
| B7-03 | Fresh — C3-B mixed per-holder languages, C2-HF1 independent channels and C5 four bilingual casts. Reused — C3-B holder draft persistence through language toggles. |
| B7-04 | Fresh — C3-B saved holder switching and C4 leave guards. C5 reverse editing and delayed review discard. Owner — natural-use assessment of dirty/reduction prompts. |
| B7-05 | Fresh — C3-B three Single holders and one combined operation, and C3-B-HF1 four Single holders through the canonical service. |
| B7-06 | Fresh — C5 four actual bilingual casts, exact role pairing and independent scopes. No Cartesian voice combinations appeared. |
| B7-07 | Fresh — C3-B target hierarchy and C5 independent All versus exactly one EN/ID Split Sentence. C3-B-HF1 verifies authored Full prerequisites and scoped Preset planning. |
| B7-08 | Fresh — C3-B compact dropdown, Ready and Batch labels, and C5 reverse `Batch 4` conflict. Owner — picker readability during normal use. |
| B7-09 | Fresh — C3-B same-role protection and pitch variants, C5 reverse edit plus independent pitch/rate values. |
| B7-10 | Fresh — C3-B Ready/partial eligibility and C3-B-HF1 reuse. C5 completion leaves zero missing work in the same approval scope. |
| B7-11 | Fresh — C3-B Full/pitch unlock, C3-B-HF1 Full prerequisites, and independent language coverage. |
| B7-12 | Fresh — C3-B partial eligible Combination and required-role handling. C5 verifies the boundary on an exact saved Split Sentence. |
| B7-13 | Fresh — C5 one summary, no synthesis until confirmation, exact expanded jobs and correction of stale asynchronous approval. C2-C and C3-B-HF1 also verify canonical service staleness and resource bounds. |
| B7-14 | Fresh — C2-C multi-preset deduplication and Live-only exclusion, C2-HF1 hierarchical scope and C5 selected-holder Save as Preset. C4 enforces eight selected presets. |
| B7-15 | Fresh — C5 UI cancel after committed work, missing-only reapproval, completed retry and refreshed bilingual inventory with untouched playback selection. C3-B-HF1 verifies partial receipt and resource limits. |
| B7-16 | Fresh — C3-B/C4 emulated desktop/mobile layout and focus. Owner — natural-use assessment, accessible picker and navigation on desktop and phone. |

## Remaining acceptance

- **Owner UAT.** Use one empty Book and one populated Book. Walk through the four areas, partial and complete recordings, a bilingual cast with exact Selected scope, sample Stop and explicit Reader resume, contextual editing, and Import/Export. Confirm keyboard/touch operation, long-library navigation, the real file picker and scope/status wording.
- **R2.** Exercise physical Android Chrome audio focus, Bluetooth/output changes as applicable, background/lock-screen and operating-system MediaSession controls. Validate actual Browser TTS voice catalogs, interruption/resume and real provider behavior in its authorized environment. The desktop fixture checks native recorded media and simulated speech, with no evidence of physical audio switching or live synthesis quality.
