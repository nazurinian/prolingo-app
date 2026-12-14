# FPM-05G · Core correction handoff

**GO for Neon targeted retest and FPM-05H.** Owner audible identity is open. Start `3cdfe66e8dd7bcc0bad940aea4b6a60c63627301`, protected candidate `9d22bc79939c8f81056b3c4555ff9788dee9c356`. See [05R evidence and original coverage](PROLINGO_V6_FPM05R_INDEPENDENT_ASSESSMENT.md). The documentation SHA is the commit adding this file.

| Stage | Local SHA | Disposition |
|---|---|---|
| G1 U09 | `f4fde38de073b25a57efcb3dc4d7adde555ebebb` | Corrected stale Table voice objects, name-only selection and ID borrowing EN. Audible symptom requires affected-device evidence. |
| G2 U04/U05/U10 | `d9b95d083f3eb0116379ea5c6918fe058abbac2f` | Guarded visits own Settings collapse, including Home. Editor remains beneath confirmation. The existing top-layer check limits focus handling. Card and Repeat coordinate before opening. Open and Demo return success only on actual load. |
| G3 U01/U06/U07 | `de6c4d4558ff13a0f278ce519c1db11112be4951` | Mount manager only when open. Audio tab joins staging IDs to scoped playable inventory and compares current render intent once per scoped part. Selection holds reviewed metadata objects, clears on page evidence changes and clamps after shrink. |
| G4 U02/U03 | `9d09db393b6bd86213f51460d26304a2c1b5b950` | Shared Card/Batch telemetry and floor percentage. Closed Card panels unsubscribe. Reopen matches row ID plus target speech hashes. Stop checks session and ownership. |
| Final runtime | `da4be9508403dec18ae99223bd42abbda8d36063` | Manual editor launch focus fallback and Table requested versus actual voice/fallback details. |

## Voice contract and device diagnostic

Automatic Table EN/ID keeps browser-specific ranking. The selector uses URI, name and language for explicit intent. Inventory updates rebind objects, keep missing requests visible and clean up listeners. At dispatch and replay, resolve against current compatible inventory. Missing or ambiguous explicit requests fail closed. Automatic native fallback supplies the channel language when no compatible name resolves. Native output depends on the device. No preference migration. The Table source path is shared by independent and sequential playback. Details use start evidence, show Automatic or requested name and distinguish browser default, failed local lookup and unknown recording voice.

Book ordinary single, narrator/speaker/card selection, Local permissions, Combination, Preset and temporary overrides retain their authoritative paths (05R U09). Book already re-resolves named voices before dispatch. Both assessment passes remain. An Edge generated recording and a browser voice named Sonia are separate sources.

**Affected-device procedure.** Use a disposable phrase in both Table and Book, with the same browser/profile and volume. Note browser/OS, selected system, role, requested EN/ID, representation and Quick Audio before playback. Disable generation. To observe actual calls, install this temporary local DevTools snippet after loading. It does not log text, intercept recordings or change voice selection.

```js
(() => {
  window.stopVoiceTrace?.()
  const synth = speechSynthesis
  const speak = synth.speak
  const describe = v => v ? [v.name, v.voiceURI, v.lang, v.default] : 'native default'
  const inventory = () => console.table(synth.getVoices().map(describe))
  inventory()
  synth.addEventListener('voiceschanged', inventory)
  synth.speak = function (u) {
    console.log('dispatch', describe(u.voice), u.lang, synth.getVoices().includes(u.voice))
    for (const event of ['start', 'end', 'error']) {
      u.addEventListener(event, e => console.log(event, describe(u.voice), e.error), {once:true})
    }
    return speak.call(this, u)
  }
  window.stopVoiceTrace = () => {
    synth.speak = speak
    synth.removeEventListener('voiceschanged', inventory)
    delete window.stopVoiceTrace
  }
})()
```

Compare the same phrase by ear against the browser's own voice sample. Record dispatch identity, membership, player Source, Voice and fallback reason, and event results. For recorded Local hits expect media and no speech dispatch. Repeat after voices arrive, a manual change, ENV return and refresh (reinstall trace). Test ID separately. Stop with `stopVoiceTrace()` or reload. A matching submitted object does not establish acoustic identity. Report the first mismatch and any provider errors without credentials or private text.

## Neon contract and evidence

- Keep `tableData.reviewRecordings()` lazy. Generated compatible, exact, other and attached legacy labels derive from existing speech authority. Missing binaries disappear when released metadata is observed. Known active/interrupted references are nonselectable. Media protection stays transactional. Visibility is no promise of deletability. No changes to reviewed-release locks, publication IDs, Book storage or external files.
- Use `getTableBatchTelemetrySnapshot` and its subscription. Origin, sessionId, card targets, currentLabel/display, generated, skippedReady, failed, cancelled, inFlight, unstarted, remaining and percent come from one runner. Remaining includes unsettled/cancelled targets. Processing 100 can include failures. Coverage and ZIP dispatch are separate. Only packing is active ZIP work. The last job snapshot is transient. Durable sessions retain origin for new retries. Older sessions without origin use Batch.
- Executed a controlled lifecycle fixture for delayed/replaced/removed inventories, duplicate exact identity, ID isolation and listener cleanup. Node exercised the App projection body with overlapping NO, changed speech, foreign scope, alternate synthesis and active job protection. 299/300 gave 99 and 300/300 gave 100. Disposable Edge with real IndexedDB and stub generation observed Card A settle one target, then Batch skip it with ZIP not requested.
- One production build passed at G4 (2,145 modules, existing browser data and chunk warnings). Disposable Edge verified Legacy Settings → Back → Forward, Home, editor depths 1/2, Back preserving input, Forward without discard replay, Escape cancel, confirmed discard and manager Audio → Back. Initial discard lost focus. After integration, development Edge verified focus returned to Add Manual. No repeat production build. No paid requests.
- Retest rendered stale release consent, refused/failed deck commands, competing menus, job Stop/reopen and failure recovery, and final player attribution. Prior FPM-04F transaction evidence reused. No new destructive storage rehearsal, acoustic test, broad mobile or Book regression.

## FPM-06 ledger amendment

| IDs | Acceptance addition | Platform / owner |
|---|---|---|
| V02, V04–05, V12, V25 | Guard refusal preserves Settings. Legacy/Home work. Nested discard retains draft, focus and parent. Repeat and Card exclude each other. | Desktop/mobile, both |
| V10, V13–15 | Blocked Open/Demo preserves tab and draft. Changed speech is other, alternate synthesis remains playable. Refresh invalidates stale release selection and page shrink stays reachable. | Desktop/mobile, both |
| V16–17 | Dismiss and reopen correct Card, distinguish other job, Stop only intended session, verify failed and remaining counts, no early 100 or phantom ZIP. | Desktop/mobile, both |
| V21–24 | Trace named, missing, replaced, local and native voices per channel and verify by listening across scopes. | Affected device and desktop, Owner plus engineering |

Neon retains U08/U11/U12. R07 accepted. Book orphan inspection and safe cleanup plus optional combined content/audio deletion for both environments remain outstanding before Functional Freeze. Physical mobile, R2, final Book qualification, formal Owner UAT and release are separate.
