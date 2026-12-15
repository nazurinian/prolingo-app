# FPM-06 correction record ? before and after

> **Current update, 16 December 2026.** See [Targeted Owner correction](#targeted-owner-correction). Older Neon assignments and toolbar policies below are historical.

**Codex checkpoint, 15 December 2026. GO for Neon CB-E/F.** F06-03 and all final presentation qualification remain pending. This record supplements [the original Owner checklist](PROLINGO_V6_FPM06_OWNER_UAT_CHECKLIST.md). It does not change any V01?V25 result or confer Stable approval.

- **Before** ? accepted runtime `95fd597abef4cd279119f54e75528a4037cf5bf0`. Starting HEAD `5a0ffd7b61a4c8ea92e17531fece502445f344d9` differs only by the checklist.
- **Authorization** ? [correction contract](PROLINGO_V6_FPM06_CORRECTION_CONTRACT.md), `5b8a00d89cf2f659614161f7e314beec38f3d0ca`.
- **After** ? integrated runtime `77475d63f7dc5b0297671531137dcdd8b809f49a`. See checkpoint manifest below for exact file scope. The documentation commit containing this record follows runtime.
- **Evidence key** ? **Edge** means a disposable desktop Edge browser, including emulated viewport sizes. **Logic** means executed controlled assertions. **Source** means an implementation trace or expected consequence, without an equivalent device observation. **Pending** means no final claim. Before behavior draws on the accepted evidence and prior independent research unless indicated. Comparisons describe the same task on each side. Only the linked Table pair is a newly captured matched visual comparison.

## F06-01 ? Quick Audio and floating controls ? V20.7

**Before and findings.** Book had its circular trigger and coordinated popover. Table exposed source, voice and rate controls through its control surfaces. A learner adjusting speed from the Table had to leave the immediate reading flow. Tying both floating buttons to toolbar visibility would also strand a browsing learner.

**Proposed solution and rationale.** Reuse the existing Table controls in a compact overlay with the Book trigger convention. A second settings model would risk inconsistent preferences. Keep Return independent of Quick visibility and reserve the existing player clearance.

**Implementation.** CB-D moved the Table source and playback control JSX into reusable slots in `MainAppShellView.jsx`. `FloatingPlaybackControls.jsx` owns the floating arrangement, Table panel, overlay coordination, navigation registration and focus return. Book retains its existing popover and settings authority. The Quick panel deliberately has modal ownership while open.

| Same task | Before | After and evidence |
|---|---|---|
| Open populated Master | No Table Quick circle | Icon-only Quick above Global Player, **Edge** |
| Adjust playback from Table | Open Controls / sidebar | Quick exposes existing source, EN/ID controls and rate, **Edge** for opening and contents. No voice identity testing |
| Keyboard open and dismiss | No Table Quick route | Enter opened the dialog, Escape restored Quick focus, **Edge** |
| Scroll down while reviewing another Card | Toolbar could hide, no independent floating return | Quick follows Master toolbar translation, Return remains available, **Edge** |
| Short list, keyboard focus or open panel | No floating Table control | Visibility exceptions keep Quick reachable, **Source** |
| Expand player | Book Quick hidden | Quick suppressed in both environments, Return still eligible above measured player, **Source** |

**Matched evidence.** Standard demo, Master, initial scroll, light, 390 ? 800, reduced motion. Screenshots use only disposable data.

| Before | After |
|---|---|
| ![Original Table](evidence/fpm06/table-before.png) | ![Table with Quick Audio](evidence/fpm06/table-after.png) |

[Table Quick open](evidence/fpm06/table-quick.png) ? [Browsing at the end with Return available](evidence/fpm06/table-return.png)

**Adjustment reference.** Codex owns eligibility, guarded overlay behavior and measured clearance. Neon owns visual refinement in CB-E. The buttons are 44 px, separated by 8 px. Bottom placement uses `--prolingo-player-height` plus 10 px mobile or 14 px desktop. The Master toolbar reveals near the top or after 12 px upward movement and hides after 16 px downward. Quick uses the toolbar transform when overflow exceeds 50 px. Study has no Master toolbar. Inspect right-edge text and menu overlap on narrow screens. The captured end-of-list Return floats over part of a translation. Refine clearance without forcing artificial Table tail space.

## F06-02 ? Persistent Global Player ? V24.7

**Before and findings.** The player already had an active drawer height, a timeline slot and owned-media seeking. Table could drop its started evidence between steps. Book's next attempted target could displace its last actual source in the presentation. Temporary empty rows and technical disclosure changes could shift reading position in Details.

**Proposed solution and rationale.** Keep one coherent snapshot of the last started target, channel and source within the logical session. Holding a live recording, interpolating speech timing or combining the next text with the prior voice would misrepresent playback. Clear on loss of ownership.

**Implementation.** CB-A established continuity in the playback services, `nowPlayingDomain.js`, `App.jsx` and `BottomPlayerBar.jsx`. CB-D integrated terminal/session visibility and a separately labeled last clock. Table transport carries the presentation ID across internal restarts. The owned runtime still decides live timeline and seek eligibility. The drawer reserves text and timing space, disables browser scroll anchoring there and keeps technical disclosure mounted during active sessions. Actual text can still wrap.

| Same task | Before | After and evidence |
|---|---|---|
| Word ? delay ? sentence | Possible loss of spoken item/source during gap | Word remained through the sampled delay, then sentence replaced it. Expanded bar stayed 443 px and timeline 76 px at all three samples, **Edge** |
| Local recording ? waiting ? speech | Live timing disappears on settlement | Last valid elapsed/duration retained as historical, no range control or stale seek. Speech has no inherited clock, **Logic** |
| Book source/channel change with internal restart | Attempt and retained evidence could differ | Old Card and channel stay paired until the new start. New voice, channel and Card replace them together. Late publication rejected, **Logic** |
| Pause, resume, Previous/Next | Existing transport controls | Same controls, retained session state and updated destinations, **Edge** with controlled speech |
| Stop or terminal loss of owner | Existing cleanup | Ready/idle presentation restored and Return removed, **Edge** for Stop and **Logic** for loss of owner. Natural completion and terminal error UI **Source** |

**Adjustment reference.** Codex owns evidence publication, logical ID, current recording and stale callback checks. Neon may refine `BottomPlayerBar.jsx` spacing and wrapping while retaining truthful status. Active drawer height remains min(44dvh, 21rem) on mobile and min(43dvh, 22rem) on desktop. Verify long text, deep drawer scroll, rapid real recording boundaries, repeat and real Combination arrangements during later qualification. The tests exercised mixed-source evidence directly, not a complete configured Combination playlist.

## F06-03 ? Reader hierarchy ? V19.6 ? PENDING NEON

**Before and findings.** The accepted Full presentation is protected. The checklist identifies insufficient distinction between Header, Body and Focus surfaces in Card, Focus and Segment. This is an Owner presentation concern. No new visual defect count is inferred.

**Proposed solution and rationale.** Neon should adjust hierarchy, section separation and EN blue / ID purple emphasis in the existing surfaces. Preserve Paragraph, Conversation and Mixed content, selection and playback semantics. Replacing the Reader or restyling Full is outside this correction.

**Implementation and after.** No CB-A?D hierarchy redesign or visual acceptance. CB-C/D change positioning and functional integration only. A populated Card, Focus or Segment before and after this engineering batch still awaits the same hierarchy work. Full remains the visual reference.

**Verification and adjustment reference.** Reader navigation observations below are functional evidence only. Neon CB-E/F should append exact commits, matched light/dark comparisons, hierarchy observations, shared token/component locations and remaining limits here. Owner retains V19.6 acceptance.

## F06-D01 ? Playback navigation, adaptive focus and immersive recovery

**Before and findings.** The mobile header tested single-event deltas and did not restore itself on playback ending. Table measurement and delayed following could both reposition a row with different toolbar offsets. Book's short manual grace and progression effect could yield control to playback again. Existing contextual Return actions were not always reachable. Fixed Reader margins could disagree with a visible player. Earlier V07 acceptance remains historical evidence of working ordinary Table behavior.

**Proposed solution and rationale.** Keep distinct Table and Book movement policies. A global centering engine would break Table parking. A longer timeout cannot establish durable reading intent. Session intent is independent of audible identity and of whether the current target happens to be visible. Preserve the existing application shell and native browser scrolling instead of forcing fullscreen or manipulating browser chrome.

**Implementation.** CB-B adds `usePlaybackViewport.js`, separates session commands and protects browsing. CB-C moves active Table positioning to `useTableViewport.js` and extends the existing Book reveal path. CB-D joins the eligibility and geometry checks to both control surfaces, respects temporary Card reveals and freezes the expansion anchor while browsing. No new persisted preference.

### Same-task comparisons

| Scenario | Before | After and verification |
|---|---|---|
| Play on a long mobile page | Application header could hide | Retains immersion and exposes Show application controls in the player, **Edge** |
| Pause | No dedicated reliable recovery on pause | Header recovered to 88 px in Table, playback retained, **Edge** |
| Resume | Progression could reclaim browsing | Existing intent preserved. Desktop Table stayed at 532 px through pause/resume, **Edge** |
| Stop | Hidden header could stay hidden | Ready state, recovered application controls and no Return, **Edge** |
| Natural completion or terminal failure | Same header recovery gap | Terminal ownership loss clears intent and restores controls, **Logic/Source**. Full terminal paths not forced |
| Slow movement and short pages | Five-pixel increments did not reveal, short content could strand controls | Accumulated direction and short-content exception, **Logic**. Header focus and independent recovery also available |
| Manual wheel, touch, scrollbar or keyboard | Grace or another positioning writer could override browsing | Deliberate navigation suspends passive movement. **Edge** wheel, **Source** touch, scrollbar and scroll keys |
| Automatic advances while browsing | Book stamp changes could clear suspension | London SG1 ? SG2 ? SG3 stayed at 1,278 px with changing player context, **Edge** |
| Return manually into view | Visibility and intent could be conflated | FAB may hide, Browsing persists. Player Details offers explicit Return for an eligible browsing session, **Source** |
| Explicit Previous/Next | Multiple paths and possible grace conflict | A new started target drives reveal. With Follow off, Next revealed SG2 at 431 px, automatic SG3 stayed at 431 px, Previous returned to SG2 at 407 px. Checkbox remained off, **Edge** |
| Table Card already visible | Accepted top parking, multiple writers | Preserved parking. First and second row origins both 10 px below viewport top after Start/Next, **Edge** |
| Table first, final and short lists | Natural ends and player clearance already important | Mounted row origin plus stride, bounded to real scroll range. Synthetic final destination clamped to 700 px, **Logic**. No extra rows. Prior V07 last-row checks reused |
| Filter or change workspace | Separate restoration formulas | Filter excluding active item suppressed Return without clearing search. Study ? Return restored playing Master row, **Edge**. No automatic cross-ENV departure |
| Virtualized list and resize | Offscreen corrections could reclaim viewport | 120-row CSV, first row unmounted after scrolling. 390 ? 428 px width changed stride, preserved zero-based row 63 and 122 px intra-row offset. Return remounted first row, **Edge** |
| Book short and medium entry | Nearest/start heuristics | Center and upper-center respectively, **Logic**. Full sentence reveal observed in **Edge** |
| Large and oversized entry | Fixed safety estimates | Safe top, clamped. Further precise targets reveal progressively, **Logic/Source** |
| Forward and backward within long content | Nearest movement without the new context policy | Visible target stays fixed. Controlled forward/back offsets +700 / ?700 px for a 200 px target in a 1,000 px zone, **Logic** |
| Full | Shared nearest reveal | Controlled Full browsing and paused Return moved 1,278 ? 304 px on SG3 without advancing it, **Edge** |
| Card | Card/flow fallback | Return moved 1,056 ? 182 px and hid, **Edge**. Temporary expansion supported without saving a preference |
| Focus Vertical | Nested viewport and coarse outer heuristic | Return moved 882 ? 372 px and hid, **Edge** |
| Focus Horizontal | Internal presentation could diverge from outer position | Selected Horizontal, Return moved 372 ? 324 px and hid, **Edge**. Swiper retains slide ownership. Extreme inner overflow remains unqualified |
| Segment | Precise target where available | Return moved 1,037 ? 216 px and hid, **Edge** |
| Full Audio without sentence timing | Card or Unit precision | Still Card or Unit precision only. No guessed segment, **Logic/Source** |
| Return while clipped, paused or between sources | Contextual controls only | Icon above Quick where actionable, hidden on adequate visibility and removed at termination. Paused Table Return moved 629 ? 290 px without resuming, **Edge** |
| Browser resize, orientation, player expansion | Height changes could trigger independent corrections | Measured visual viewport and player boundaries. Browser resize and expanded drawer sampled, **Edge**. Physical rotation and native toolbar movement **Pending** |
| Sidebar, modal, keyboard and reduced motion | Existing overlay ownership and mixed movement rules | Quick uses existing focus and navigation layer. Escape restores trigger, **Edge**. Reduced-motion emulation used. Nested modal, sidebar and touch combinations require device checks |

### Geometry and adjustment reference

- **Codex, session policy** ? `usePlaybackViewport.js` recognizes a single touch moving at least 6 CSS px. Passive following does not resume on a timer. The older 1,800 ms Reader grace remains for noncontinuous callers. Explicit transport waits for a changed started sample. Book Follow off is never written by reveal.
- **Codex, immersive recovery** ? `appWindowLifecycleService.js`, `scrollViewportService.js` and the mobile player. Direction accumulates past 10 px, hides beyond 50 px from top, reveals near top. Up to 50 px document overflow is treated as short. Focus and the independent player button provide recovery. These rules affect ProLingo controls only. Native address bars and toolbars remain browser-controlled.
- **Codex, Table** ? `useTableViewport.js` and `readingGeometry.js`. Mobile stride 236 below 400 px column width, otherwise 212. Desktop 228 below 660, 208 below 830, otherwise 184. Allow actual header and sticky toolbar overlap, normal 10 px mobile parking inset and measured player clearance. Use real scroll limits.
- **Codex, Book** ? `readingGeometry.js`, `useCardPresentationFollow.js`, `useWorkspaceReaderScroll.js`. Intersect visual viewport including offset, scroll container and overlapping controls, then allow 12 px margins. Entry at ?35% centers, through 80% places center at 43% of usable height where possible, above 80% starts at safe top. Continuing movement uses up to 20% preceding or trailing context and 1 px tolerance. An oversized target already spanning the zone stays still. Focus corrects an overflowing inner segment first with one third of spare height above it. Search retains its separate policy.
- **Codex and Neon, Return** ? `FloatingPlaybackControls.jsx` and `returnNeeded`. Ordinary clipping shows above 6 px and hides at ?2 px. Oversized intersection uses available height as denominator, shows below 35%, hides at ?55% and retains state in between. This prevents impossible containment loops. Position changes of ?2 px at a boundary are ignored. Recheck after 90 ms of scroll/transition settlement to limit flashing. This debounce never changes Following. No effective destination means no automatic filter or Study mutation.
- **Owner** owns behavioral changes after real-world evaluation. Neon can tune visual clearance, icon legibility and motion within the contract. Escalate changes to parking, manual suspension, precision, hysteresis or preference semantics.

## Checkpoint handoff and verification limits

Each list is the exact changed-file scope of that local commit. The first checkpoints have focused checks. Integrated observations include subsequent corrections in CB-D.

### CB-A ? player evidence

`f209a648c5cbf1a51064bf6bcd72cf39853d4409`

Controlled Local ? waiting ? TTS and terminal checks passed, including seek rejection. No physical recording device qualification.

- `scripts/check-f06.mjs`
- `src/App.jsx`
- `src/components/layout/BottomPlayerBar.jsx`
- `src/domain/playback/nowPlayingDomain.js`
- `src/services/playback/globalPlaybackSessionService.js`
- `src/services/playback/playbackInteractionService.js`

### CB-B ? browsing and recovery

`fefef1188b95065f5a9c23421aee9ea5ecf9e3fe`

Slow upward motion, pause, stop and short-document logic passed. Edge rendering smoke passed. Intent behavior was exercised in the integrated checks above. Physical gestures remain pending.

- `scripts/check-f06.mjs`
- `src/App.jsx`
- `src/components/layout/BottomPlayerBar.jsx`
- `src/components/text/TextStructuredPlayer.jsx`
- `src/hooks/usePlaybackViewport.js`
- `src/services/navigation/appWindowLifecycleService.js`
- `src/services/navigation/scrollViewportService.js`

### CB-C ? geometry

`f5c438463fb927e9fe6ac90575f41e5b463f53ce`

Offset, boundary and adaptive tests passed. Edge demonstrated successive top parking. Restrict conclusions to sampled sizes and controlled targets.

- `scripts/check-f06.mjs`
- `src/App.jsx`
- `src/components/table/PlaylistViewport.jsx`
- `src/components/text/TextStructuredPlayer.jsx`
- `src/components/text/presentation/useCardPresentationFollow.js`
- `src/components/text/presentation/useWorkspaceReaderScroll.js`
- `src/hooks/useTableViewport.js`
- `src/services/navigation/readingGeometry.js`
- `src/services/navigation/scrollViewportService.js`
- `src/services/navigation/viewNavigationService.js`

### CB-D ? floating controls and integration

`77475d63f7dc5b0297671531137dcdd8b809f49a`

Integrated Quick, Return, filtering, virtualized remount, transport, mixed-source and hysteresis checks above. Includes final player clock, session and expansion integration. Device collision, native controls and all real provider combinations remain pending.

- `scripts/check-f06.mjs`
- `src/App.jsx`
- `src/components/layout/BottomPlayerBar.jsx`
- `src/components/layout/FloatingPlaybackControls.jsx`
- `src/components/layout/MainAppShellView.jsx`
- `src/components/text/TextStructuredPlayer.jsx`
- `src/components/text/presentation/useCardPresentationFollow.js`
- `src/components/text/presentation/useWorkspaceReaderScroll.js`
- `src/domain/playback/nowPlayingDomain.js`
- `src/hooks/useTableViewport.js`
- `src/services/navigation/readingGeometry.js`
- `src/services/navigation/scrollViewportService.js`
- `src/services/navigation/viewNavigationService.js`

### Consolidated result

- `node scripts/check-f06.mjs` passed. Covers owned recording time and seek rejection, mixed-source evidence and stale callbacks, header recovery, adaptive offsets, natural clamp and both hysteresis bands.
- Controlled browser observations used a disposable loopback origin, isolated Edge contexts, demo Table, generated CSV and an imported Journey to London fixture. Speech starts and ends were controlled callbacks. No audible identity, production-provider or physical-device inference. A local blob request emitted `net::ERR_FILE_NOT_FOUND` on workspace entry in the disposable harness. The tested UI continued to function. Its cause and impact outside this fixture remain unconfirmed.
- One final `npm run build` passed with 2,148 modules transformed. Vite warned about the large JavaScript chunk and stale browser compatibility data. No dependencies changed.
- Existing evidence reused for baseline V07 behavior, historical player contracts and Reader navigation. No repeat of the original checklist. No actual paid audio, live Combination bank qualification, broad recovery or physical-device campaign.
- Neon should append final visual results here, including matched screenshots, the integrated runtime and any geometry changes. Owner should retest V19.6, V20.7, V24.7 and the supplementary D01 behaviors on actual learning sessions. No historical acceptance is changed.

## Targeted Owner correction

16 December 2026. From clean 4c8cf9ae36573280eee8307467f04c7c13cb1c85 to runtime 75a12e447665fc48cb43a9336160d1aed0f1fda1. No intervening CB-E/F changes. Original UAT evidence unchanged. Recommend targeted Owner evaluation only.

### TC-01 ? reopened F06-02

The earlier test settled a recording while its duration remained available. The rendered fixture exposed a missing case. If duration becomes invalid before settlement, sampling only at settlement loses the clock. Source presentation can also change to a generic gap label. The new implementation remembers valid timing by media identity in a WeakMap. Settlement can use that sample without retaining live seek permission. Between steps the compact status includes the last channel and source with a transition indicator. The drawer keeps its content and shows Last recording.

The controlled Edge test exposed the existing runtime publisher in a disposable Vite response, injected a recording-shaped EventTarget at 7 of 12 seconds, invalidated duration, emitted emptied and settled it. It then published speech. This exercises the actual mounted Table player, not a native decoder. The before clock disappeared at settlement. After, the last clock and bar remained, the slider disappeared and EN speech removed historical timing. A controlled sequence then advanced to [ID speech](evidence/fpm06/tc/idFINAL.png). Expanded height stayed 451 px across these four samples, versus 443 px before the control-row adjustment. A separate controlled Once run reached Ready. Inspect the real Owner recording, long text wraps, native buffering, repeat and Combination before closing V24.7. This fixture demonstrates a failure mechanism, without proving it explains every Owner transition.

### TC-02 ? F06-03

The original embedded header blended into the body and the vertical Focus stage reserved substantial edge space. Slate headers now distinguish the unchanged reading body. Focus uses a recessed surround and raised active surface. Segment uses a tinted study region. Paragraph rails are 2 px. Vertical multi-Unit slides use 84% of the bounded stage instead of 78% mobile / 74% desktop. The remaining space preserves neighbor context. Long passages still scroll internally. Full is excluded. Verify comfort, dark contrast, mixed Turn accents, ID and swipe behavior with Owner content. No visual acceptance claimed.

### TC-03 ? Table

Previously the toolbar could translate away while occupying a sticky layout slot. Removed direction listeners, transforms and sticky offsets. The toolbar scrolls naturally. Parking starts from the mounted row container and uses actual header clearance and natural limits. The width-change anchor now uses that same origin. Manual Filters unchanged. In Edge at 390 ? 800, moving to Card 2, browsing to 629 px and returning restored scroll 378 px, with the row at 10 px and the toolbar bottom at ?226 px. No transformed placeholder. A stale listener cleanup reference found during verification was removed before the final checkpoint. Reuse prior virtualized-list checks, with desktop and extreme boundaries still worth Owner review.

### TC-04 ? Quick and Return

Quick previously followed toolbar movement and could cover translations. It now follows sidebar and logical session state, including pending gaps. Expanded Details remains guarded. Buttons share 44 px circles and 220 ms fades, disabled and hidden from accessibility when inactive. Reduced motion omits the transition. Return retains D01 visibility thresholds. A deliberate placement change needs Owner feedback. Mobile and views without 72 px of clear right margin reserve slots in the player row, keeping Play centered on mobile. With a clear desktop margin, the original measured stack remains. This avoids floating over words without adding trailing rows.

Edge showed Quick hidden during active playback, [Return alone while browsing](evidence/fpm06/tc/tcaway.png), both on [Table pause](evidence/fpm06/tc/tcpause.png) and [Book pause](evidence/fpm06/tc/bookpause.png), and [Quick after paused Return](evidence/fpm06/tc/tcreturn.png). Book returned to the same paused sentence. Escape restored Quick focus. [360 px check](evidence/fpm06/tc/narrow.png). Verify desktop sidebar/overlay combinations and ordinary-motion timing separately.

### Matched captures

Disposable Edge, 390 ? 800, reduced motion. Journey to London first paragraph at scroll 280, light and dark. Standard Table demo expanded player with matched source events. PRE is the starting checkout and FINAL includes all four corrections. No live provider or physical-device evidence.

| Scenario | Baseline | Candidate |
|---|---|---|
| cardlight | [Before](evidence/fpm06/tc/cardlightPRE.png) | [After](evidence/fpm06/tc/cardlightFINAL.png) |
| carddark | [Before](evidence/fpm06/tc/carddarkPRE.png) | [After](evidence/fpm06/tc/carddarkFINAL.png) |
| focuslight | [Before](evidence/fpm06/tc/focuslightPRE.png) | [After](evidence/fpm06/tc/focuslightFINAL.png) |
| focusdark | [Before](evidence/fpm06/tc/focusdarkPRE.png) | [After](evidence/fpm06/tc/focusdarkFINAL.png) |
| segmentlight | [Before](evidence/fpm06/tc/segmentlightPRE.png) | [After](evidence/fpm06/tc/segmentlightFINAL.png) |
| segmentdark | [Before](evidence/fpm06/tc/segmentdarkPRE.png) | [After](evidence/fpm06/tc/segmentdarkFINAL.png) |
| live | [Before](evidence/fpm06/tc/livePRE.png) | [After](evidence/fpm06/tc/liveFINAL.png) |
| gap | [Before](evidence/fpm06/tc/gapPRE.png) | [After](evidence/fpm06/tc/gapFINAL.png) |
| speech | [Before](evidence/fpm06/tc/speechPRE.png) | [After](evidence/fpm06/tc/speechFINAL.png) |

### Verification and exact implementation scope

node scripts/check-f06.mjs passed. One integrated production build passed with a large-chunk warning. The previously observed local blob ERR_FILE_NOT_FOUND recurred at disposable startup. Its cause remains unverified. No broad UAT, paid generation or release action.

```
75a12e447665fc48cb43a9336160d1aed0f1fda1 TC-04 Gate Quick Audio by session state and keep circular controls clear of reading text

src/App.jsx
src/components/layout/BottomPlayerBar.jsx
src/components/layout/FloatingPlaybackControls.jsx
src/components/layout/MainAppShellView.jsx
c613036f026bc4cbbda7274310fa541d584677fb TC-03 Keep Master controls in normal flow and measure parking from the real list origin

src/components/table/PlaylistViewport.jsx
src/hooks/useTableViewport.js
src/services/navigation/readingGeometry.js
5516db9974c131d18ed644a6146fe4ce63d1af78 TC-02 Separate embedded Book headers, reading bodies and study surfaces

src/components/text/TextStructuredPlayer.jsx
src/components/text/presentation/sharedFocusCarousel.css
ba4442c8936b5e484db7c83fcf13afb6f2222af4 TC-01 Preserve last valid player timing through metadata loss and distinguish transitions

src/components/layout/BottomPlayerBar.jsx
src/domain/playback/globalPlayerPresentationDomain.js
src/domain/playback/nowPlayingDomain.js
```
