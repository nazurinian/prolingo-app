# FPM-05R independent assessment and FPM-06 coverage

**CONDITIONAL — hold FPM-05 acceptance for targeted corrections and retest.** Review of v6-beta runtime `9d22bc79939c8f81056b3c4555ff9788dee9c356`, eight commits from documentation `db2eeb28b535a7eae86dc11a1fb746172a358b5e`, protected runtime `40ba77705694998a27d4941338cc37ebe0defec1`. Documentation only. Prioritize audio attribution and navigation before visual polish. No evidence justifies replacing the Reader or the FPM-04F storage and job services.

## U09 · High, partially confirmed

**Audible cause remains open.** In a fresh disposable Edge profile the native default was Microsoft David. I intercepted speechSynthesis.speak before output using real browser inventory and utterance objects. The populated Book Play All path submitted three Microsoft Sonia Online (Natural) English UK utterances. After reload, switching to Table and starting Standard row playback then independent word translation produced Sonia, Sonia, Microsoft Gadis Online (Natural) Indonesian. Each voice object belonged to the live inventory. Named utterances had empty lang. I simulated start/end only. This proves assignment at dispatch in these cases, neither acoustic identity nor successful online synthesis. Edge backend en-GB-SoniaNeural is a separate generator/recording identity. No live synthesis or paid provider call.

**Baseline comparison and failure mechanism.** The 28-file diff leaves the resolver, voice lifecycle, preference stores and playback services unchanged. App changes cover messages and manager wiring. PlayerBrowserTtsControls selects by name. No demonstrated new shared resolver regression. The Owner symptom still merits a real-device trace.

- Table starts with null channel state in useMainAppPrimaryState:85–89. App:829–855,2001 projects selections to refs and marks manual choices explicit. No durable named Table selection identified in this path. Refresh can rerank defaults. browserTtsVoiceDecisionDomain ranks UK Sonia and Indonesian Gadis outside Chrome, with browser-specific alternatives. Auto selection can change as inventory grows. audioRuntimeLifecycleService:35–84 compares names, ignores empty inventory and leaves onvoiceschanged installed on cleanup.
- Executed controlled lifecycle fixture with David, delayed Sonia/Gadis, new objects with identical names, then David alone. Both channels selected correctly on arrival but retained **old objects** on replacement. Removing both left automatic EN David and stale ID Gadis. Book exact lookup against replacement returned available then unavailable on removal. This demonstrates stale Table state, not that Edge will speak another voice. Explicit name selection also lacks URI disambiguation.
- Table independent and sequence route through the shared part/local decision. Local hits play the selected file. In the missing-ID branch audioSourceRoutingDomain:11 can return null, then audioPlaybackSideEffectService:34 uses overrideVoice or selectedVoiceRef.current. App:2380 supplies English and no language. Thus an absent ID voice can dispatch English, a concrete separate defect. Table captures the object before start. At :112–135 a supplied resolver can reject unavailable voices but Table provides none. onstart reports utterance.voice.name, not provider output.
- Book persisted ordinary system, browser single/combination banks and remembered package differ from Table state. bookQaOrdinaryPlaybackDomain:190–227 selects applicable block/card, segment/speaker or narrator assignment by channel and representation. Unassigned Browser single ranks the current compatible inventory. Explicit identities require one compatible key (bookQaAudioPackageDomain:301). Empty inventory can wait up to 750 ms, first nonempty inventory can still be partial. App:4638–4658 rechecks session and voice before speech, skipping unsupported choices. Local follows configured assigned/unassigned fallback permissions. Preset follows slot order, overrides and ordinary-follow settings, with native default only where allowed (App:4753–4849). Full/Focus/Segment feed representation and targets into these decisions. No distinct visual-mode voice picker regression established.
- Quick Audio showed Sonia/Gadis as defaults. Reader settings describe intent. App:4746 publishes runtime voice to source status and player evidence. A recording, silence, pending voice, native default and named speech need distinct attribution. Do not infer delivery from the Quick summary. Preserve native-default permission, avoid silently relabeling any alternative as Sonia.

**Required next step** — Capture the affected browser/version and channel, selected bank and role, inventory changes, requested URI/name/lang, actual local hit or fallback reason, dispatch object membership and start/error against the same content before and after reload and ENV change. Compare native playback with the same voice in that browser. Rebind current exact objects before Table dispatch, isolate missing ID from EN, retire obsolete listeners, handle ambiguous/removed explicit voices truthfully. If the current Sonia object reaches speak but output differs, investigate browser/provider behavior before changing ranking. No live listening, every-role playback, full fallback combination or physical-device claim.

## Fulfillment across the eight commits

| Checkpoint | Assessment |
|---|---|
| A | Mostly met. Static centered bilingual Home, version, brand, theme and primary entries preserve lightweight startup. Settings keeps secondary actions but breaks a visit from its open layer. |
| B | Mostly met by source. Sidebar surfaces, two-row Learn sequence, Generator/Startup order and direct settings retained. Check pending folder discovery on both layouts and guard navigation. |
| C | Mostly met. MemoizedRow, InlineLearningCarousel and EXP use active versus speaking evidence. Memory controls, filtered ordering, measured strides and toolbar infrastructure retained. Confirm last-row and dirty-editor behavior. |
| D | Partial. Library, Import & Export, Audio, Demo and Information route through tableData. Existing source, restore, export, retry and release commands remain. Classification, dismissal, selection and Card feedback need work. |
| E | Partial. Populated Full is coherent, bilingual layout, appearance storage, independent channels and ACC entry preserved. Focus and inner surfaces remain uneven. |
| F | Mostly met. Shared track distinguishes untimed speech from recording clock, retains current-media seeking, waiting/paused states and five Repeat choices. Fixed track height cannot guarantee whole Details stability with wrapping status, warnings or settings. Verify desktop carryover and narrow contextual closure. |

## Disposition and correction order

| ID | Decision | Evidence, impact and correction |
|---|---|---|
| U09 | High · partial | See above. Confirm device output separately from the proven Table lifecycle and language problems. |
| U10 | High · confirmed Settings regression, page intact | Executed Landing → View status → Legacy Pronunciation → Table. Settings opened at Table depth 1. Legacy click left Table depth 0. Back reached earlier Legacy, Forward returned Table. Separate post-reload attempt showed out-of-sync warning on traversal, absent in clean run. Header:651–664 closes overflow before handleModeSwitch. navigationPath.visit:130–145 requires original path on receipt, so early removal defeats commit. Let guarded visit own collapse, retain layer if refused. Keep secondary access and App:9502 placeholder/returns. Check Home for same ordering. |
| U01 | High · confirmed source | TableDataManagerModal:86–122 accepts same vocabulary after text edit or even foreign vocabulary sharing NO prefix. Active label can mislead cleanup. Use IDs projected by scoped playableInventory, separately mark exact render and unverified attachments. No new identity authority. |
| U04 | High · partial | ManualEditorModal:40 unregisters editor on discard while navigationPath:12–35 appends confirmation to remaining branch. Keep parent registered, suspend only its focus trap. Work/unload guards remain. Repeat and Card share menu, resolvePath keeps one per kind. Enforce mutual exclusion and trigger-specific focus. Simultaneous failure unproven. Manager uses data and Settings overflow. Retest Escape/Back cancel then Forward without command replay, including refused departure and mobile. |
| U05 | Medium · confirmed source | Manager:384,851,867 closes after load/demo even on early guard return or handled failure. Require explicit successful selection/creation outcome. Keep tab, focus, working copy and error on refusal. Successful close remains appropriate. |
| U06 | Medium · partial | IDs reselect live page metadata at :149. Open, page and filter reset selection. Refresh can silently change evidence before review or strand an offset. Invalidate changed selections and clamp page. App confirms listed IDs, releaseReviewedTableAudio snapshots then rechecks metadata, active references and media locks. No demonstrated stale transaction bypass. |
| U02 | Medium · confirmed | AudioDownloadPanel:202,284 exposes Stop/busy but lacks job-scoped settled counters. Shell chip and Batch subscribe to shared telemetry. Expose origin Card identity plus processed, failed, cancelled, remaining and current target on reopen. Keep Stop bound to that job, avoid conflating another Card. No second runner or polling. |
| U03 | Medium · confirmed | BatchPopup:188 and MainAppShellView:617 round 299/300 to 100 in executed arithmetic. Use runner floor and require settled total for 100. Distinguish failure, usable coverage and ZIP. Additional issue at :621 treats not-requested as a ZIP phase during generation. Gate on real packaging phase. |
| U07 | Medium · confirmed | Shell:550 mounts manager in Table. Projections precede closed return. Modeled 2,000 distinct prefixes × 4,000 misses with actual spread/some expression produced 8 million comparisons and 4,000 array copies. Memoization limits repeats to dependency changes. No heap leak proved. Mount costly content only while visible, use scoped ID sets and defer Audio-specific work. |
| U08 | Partial | Inspected circular desktop trigger and 360×640 emulated Segment popover. Close and top controls visible, lower controls require internal scrolling. Shell:585 hides trigger with Details, uses fixed 84/114px offsets. Popover:65–66 uses fixed bottom and dvh cap. No proved clipping across every player height. Measure clearance when needed. Both polish commits suppress container outlines. Focus first actionable control with visible ring, verify return and keyboard scroll. |
| U11 | Confirmed | Both themes show extra Focus Flow row moving content down. SharedBilingualLayoutToolbar:1658 renders separate sub-toolbar. Reuse inline Full slot for labeled Vertical/Horizontal select, preserve orientation state and adaptive constraints. Card/Segment leave slot empty without a blank row. |
| U12 | Confirmed presentation gap | Equivalent populated captures below. Keep mode-specific behavior, refine inner components only. |

## Rendered evidence and boundaries

One candidate build succeeded (2,145 modules, existing size/browser-data warnings). Disposable headless Edge, synthetic A Journey to London via JSON, same first paragraph at 1440×900 in light and dark. Inspected all eight captures and narrow Quick Audio. Local scratch under %TEMP%/fpm05r, grid.png and qa.png. No runtime edits.

Full's continuous page, slim section rule and restrained play controls provide the reference. Card retains useful collapse and per-card audio but adds a contrasting header strip, tiny metadata and detached sentence-list control. Focus stacks orientation, section chips, previous/next and a second focused label above a strongly outlined inset passage after a conspicuous empty band. Segment keeps useful context selection but adds a nested Study Box, pill rows and further dividers. Dark slate panels amplify the steps in elevation. Reuse Full typography, surfaces, spacing and one active accent. Reduce redundant frames and excess Focus spacing without breaking centering, horizontal paging, selection or the Study Box. No evidence for removing every gradient. Preserve Full.

Reused FPM-01 M01–09, FPM-02 causes, FPM-04/04R/04F and independent retest boundaries, Navigation V2 and storage ownership. Reviewed changes across the 28-file delta by source and focused interactions. Prior receipts cover protected release, partial export, deck and playback foundations. No new persistence owner, migration or progress-driven IndexedDB loop found. No repeat recovery, live providers, exhaustive keyboard/device matrix or full Book qualification.

## FPM-06 visible acceptance ledger

D desktop, M mobile, B both platforms. Both means engineering plus Owner manual acceptance. These are pending checks.

| Test | Source | Platform | Expected behavior | Verify |
|---|---|---|---|---|
| V01 | M01/A | B | Centered logo/version, static bilingual example, theme and clear Table/Book launches, correct startup/return | Owner |
| V02 | M02/A U10 | B | Stable title with Sidebar, Settings, Home and both Legacy routes, return and history work | Both |
| V03 | M03/B | B | Consistent Sidebar, direct learning controls, two sequence rows, Generator before Startup, pending Folder visible | Owner |
| V04 | 04E U04 | D | Direct switches retain Sidebar/Details, Back closes child first, explicit closure sticks | Both |
| V05 | 04E U04 | M | Tools and drawers remain contextual, guarded Back and resize preserve work | Both |
| V06 | M04/C | B | Stable active frame, EN blue and ID purple on spoken Word/Sentence/EXP only, Memory masking intact | Both |
| V07 | 04D/C | B | Filtered follow, queue, toolbar reveal, last card clearance and rotation keep content reachable | Both |
| V08 | 04D/B | D | Table and Book widths persist independently without mobile expansion | Both |
| V09 | M05/04E/D | B | Fresh empty, inactive, selected empty, filtered, queue, unavailable and retained-only states offer correct actions | Both |
| V10 | D U05 | B | Library save/open/rename/delete, Standard and Full + EXP recreation avoid overwrite and stay open on refusal | Both |
| V11 | 04A/D | B | Clear detaches, deck deletion retains audio, source imports preserve edits and allocation, queue resets, mastery survives | Both |
| V12 | C U04 | B | Manual add/edit, review, cancel discard, confirm discard and Escape restore correct parent/focus | Both |
| V13 | D U01/U07 | B | Five tabs, CSV/pack export, accurate Information and current versus other speech, responsive closed manager | Both |
| V14 | 04F U06 | B | Individual/group release reviews exact files, stale and playing items protected, history removal keeps files, peers lose released playback | Both |
| V15 | 04F R03–06 | B | Matching legacy voices attach/export together, Folder trust and ZIP work, overlapping NO isolated, rate changes preserve playback only | Both |
| V16 | M06 U02/U03 | B | Card and Batch show accurate settled work, failure, remaining, dismissal/reopen, Stop and guarded departure | Both |
| V17 | 04B/F D | B | Missing-only, regenerate consent, low space, interrupted recovery, retry and partial ZIP report actual dispatch | Both |
| V18 | M07/E U11 | B | Inline Full and Focus choices persist, Card/Segment avoid extra controls, language order and adaptive reading survive | Both |
| V19 | E U12 | B | Equivalent content in four modes, both themes, legible Part controls and preserved selection, paging and study context | Owner |
| V20 | M08/E U08 | B | Circular Quick Audio reachable with variable player and Sidebar, scroll to ACC, visible keyboard focus and return | Both |
| V21 | 04C M08 | B | Local and remembered Preset switching, override refresh, Book Data Information and Storage Monitor remain truthful | Both |
| V22 | U09 Table | B | Listen after fresh start, refresh, delayed voices, manual changes and ENV return, verify sequential and independent EN/ID against actual source | Both |
| V23 | U09 Book | B | Listen by narrator/speaker/card in Full/Focus/Segment, verify Browser, Local hit/miss, Combination and Preset override/fallback attribution | Both |
| V24 | M09/F | B | Steady speech activity, true recorded time, seek, wait/pause/resume, source changes and Details without jumps | Both |
| V25 | F U04 | B | All five Repeat modes, Card menu exclusion, keyboard dismissal and trigger return | Both |

**Outstanding before Functional Freeze** — explicitly decide user-facing Book orphan inspection and safe cleanup, and optional combined content/audio deletion for both environments. Neither fulfilled. R07 remains accepted. Physical mobile, live voice/provider checks, R2 reliability and final Book system UAT remain separate.
