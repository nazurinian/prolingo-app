# A4-Core2 runtime API handoff

For Neon and Core3. This applies to the authorized Book QA connection. Core1 authoring, catalog and exact-profile APIs retain their existing contracts.

## Plan and playback

`resolveBookPlaybackIntent` emits a `full-unit` entry for each eligible *scope* and audible channel when Requested Audio is Full. The entry carries `cardId`, `unitId`, `block`, `unit`, `channel`, and the bounded authored `items`. Its transport identity is the Card and Unit pair. Channel changes preserve the existing bilingual ordering and channel delay. Next and Previous choose the neighboring logical playback item under the existing rules. Continue retains the actual Unit/channel/pass. If playback expanded to Split, Continue retains the actual Sentence and the remaining Split suffix.

`connection.audio.prepareFullUnit({ target, channel, options, signal, isCurrent })` is called by the existing playback owner. It verifies current Split references and bytes in authored order using Core1 priority/pin rules. A ready result exposes `rate`, the distinct `profiles`, `isCurrent()`, and `acquire()`. Call `acquire()` immediately before passing the URL to the shared media runtime. Its lease has `{ url, release }`. Release once the media operation settles, including Stop, replacement and error. The cache may retain the WAV Blob for another verified request. A released URL can no longer be used.

Only the still-current playback token and scope can accept an unavailable or failed result and expand it into Split. `discarded`, an aborted signal, or loss of `isCurrent()` ends the attempt. The captured Book view, profile settings, snapshot and connection lifetime guard asynchronous work. A currently playing or paused WAV retains its lease through invalidation. No Unit-specific alternate queue, settings store, or persistent recording type exists.

## Runtime and Listening ZIP eligibility

```js
const { revision } = connection.session.getState()
const scopeKey = currentAudioLibraryScopeKey()
const result = await connection.audio.verifyFullUnitEligibility({
  target: {
    workspaceId: workspace.id,
    workspaceUid: workspace.uid,
    cardId: card.id,
    cardUid: card.uid,
    unitId: unit.id,
    unitUid: unit.uid
  },
  channels: ['text', 'meaning'],
  expectedRevision: revision,
  optionsByChannel: {
    text: bookAudioOptionsForChannel('text'),
    meaning: bookAudioOptionsForChannel('meaning')
  },
  signal: controller.signal,
  isCurrent: () => currentAudioLibraryScopeKey() === scopeKey
})
```

Call this for the requested persistent Unit only. Capture the current authority, Workspace, channel and profile options in the caller's scope key. Abort and discard superseded queries. Hold a pending state until the Promise settles. A stale Text or coverage revision, connection closure, Refresh, or cancelled request invalidates the result. Compare the returned `revision` and `coverageRevision` before publishing if the calling view can change asynchronously.

Each row of `result.rows` contains `{ channel, runtime, listeningZip }`. The runtime status `eligible` means the inputs can be offered as **Eligible for composition**. It includes the uniform effective rate, distinct exact profiles, ordered Sentence-UID/RF/digest proofs, and estimated input duration and size. It neither decodes nor creates a WAV. A browser may still fail decoding during playback, in which case its current owner uses Split. The runtime query also reports:

| Status | Meaning |
| --- | --- |
| `unavailable-recording` | An applicable exact candidate was missing, corrupt, metadata-only, or no effective pin was selected. Inspect the optional reason and affected Sentence ID. |
| `incompatible-recording` | A recorded preference exists but has no compatible candidate for the current channel and representation. |
| `unequal-speed` | The effective Sentence rates cannot be played with a single media rate. |
| `resource-limit` | The Unit exceeds an input or duration limit. Preparation can also return this status when the connection cannot reserve space safely. |
| `unverified` | Stored reference metadata did not pass verification. |
| `source-disabled` | The source policy is Browser TTS Only. |
| `no-content` | The requested channel has no audible content. |

`listeningZip.status` comes from the existing current-generation and stored 1× selector. For example, `runtime.status === 'eligible'` at 0.9× can coexist with `listeningZip.status === 'unsupported-unit-rate'`. Keep HF1 automatic active-Workspace Split coverage and existing verified profile catalog separate in the Audio Library projection. A successful runtime eligibility result does not add a Ready Full recording or a transfer asset.

## Player and Reader consumers

During actual Full Unit playback, `readGlobalPlayer().nowPlaying` presents `precision: 'unit'`, `actualRepresentation: 'full-unit'`, `source: 'unit-composition'`, `unit`, `card`, `workspace`, `channel`, and the real `rate` and media `timeline`. Registered Speaker identity is provided for Turns. `segment` is null. Use `recordingProfiles` for source detail. The single `voice` field is available when all inputs share one exact profile. Otherwise show the composite profile state. Browser, Card Full and Segment playback retain their existing representations. Unit fallback reports `actualRepresentation: 'split'` and `representationFallback: true`.

Use the existing Reader cursor adapter to show Unit-level ownership. Keep Sentence highlights tied to actual Segment precision. Player controls should continue to honor the existing `canPrevious` and `canNext` flags. No per-Sentence times are available for a composed Unit.

## Core3 checkpoint

The Unit API already covers selected-scope runtime eligibility and the Listening ZIP distinction. The broader Audio Library still needs a coordinated missing-audio plan for EN/ID, Headings, and ordered Conversation Full dependencies. A separate Core3 gate can decide whether to reuse and extend the existing scoped generation enumerators or add a narrow planner. Core2 supplies no eager Library scan, automatic generation, or cross-representation cascade.
