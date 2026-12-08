# A4-Core1 API handoff

For Neon, Core2 and Core3. These APIs run on the authorized isolated Book QA connection and the existing Text settings state. Keep the connection and selection that opened the editor until Apply finishes.

## Native commands

Use `connection.session.dispatch(command, { expectedRevision })`. Read the revision from `connection.session.getState().revision` when opening or rebasing a draft. Capture the native owner IDs and UIDs from that same state. The selection must name the Workspace. A selection narrowed to a Card, Unit or Sentence must agree with any corresponding command owner. Navigate to the intended scope before capturing a revision. Each channel uses `text` for EN or `meaning` for ID.

| Native command | Payload beside `id` | Applicable changes |
| --- | --- | --- |
| `block.update` | `cardAudioProfile: { workspaceUid, cardUid, changes }` | Each change names a channel, optional Conversation-only `speakerId`, and either `values` or `reset: true`. Fields are `browserVoice`, `edgeVoice`, `localProfile`, `playbackPriority` and `playbackRate`. |
| `segment.update` | `segmentAudioProfile: { workspaceUid, cardUid, unitUid, segmentUid, changes }` | Each change names a channel and either `values` or `reset: true`. Fields are `browserVoice` and `edgeVoice`. |
| `document.update` | `bodyAudioProfile: { workspaceUid, kind, speakerId?, channel, values }` or the same scope with `reset: true` | `kind` is `paragraph` or `conversation`, compatible with the Workspace. Conversation requires a registered Speaker. Paragraph prohibits `speakerId`. Fields are the Card fields plus compatibility field `localVoice`. |
| `document.update` | `speakerSync: { workspaceUid, changes }` | Each change is `{ kind: 'voice' or 'rate', channel, enabled: boolean }`. Set the selected flags to `false` to reset them. |

Whole Card Apply can contain multiple channel and Card-Speaker changes in one transaction. Each scope/channel can occur once. There are at most 128 entries per Card Apply, two per Sentence Apply and four per Speaker Sync Apply. A Sentence has its own transaction. Typed audio commands accept `id` and one setting payload. P15 rejects combined text edits and arbitrary metadata replacement. A Card-Speaker target must be registered in that Workspace and must belong to a Conversation Card scope.

`values` contains only changed fields. Omitted fields keep their saved state. `null` clears the named override. For a recorded pin, clearing `localProfile` also clears the corresponding voice-only pin at that scope. For a priority list, use `null` to inherit. A list holds between one and 64 distinct exact Edge descriptors. An exact profile uses all nine fields below. The language must match the Workspace channel. Voice strings are trimmed and limited to 128 characters. Listening Speed is numeric, 0.5 through 2.0 in 0.1 increments.

```js
const { revision } = connection.session.getState()
const result = await connection.session.dispatch({
  type: 'block.update',
  payload: {
    id: card.id,
    cardAudioProfile: {
      workspaceUid: workspace.uid,
      cardUid: card.uid,
      changes: [
        { channel: 'text', values: { localProfile: anaDescriptor, playbackPriority: [soniaFast, soniaDefault] } },
        { channel: 'meaning', values: { playbackRate: 0.9 } }
      ]
    }
  }
}, { expectedRevision: revision })
```

Pick `anaDescriptor`, `soniaFast` and `soniaDefault` from `catalog.profiles[].profile`. The result contains `ok: true`, an accepted `snapshot`, native `result` (such as `{ entity: 'block', action: 'update', id, documentId }`), and the P15 receipt fields `snapshotFingerprint` and `metaRecords`. Re-read the projected state and revision for subsequent commands.

If the second change instead uses `channel: 'id'`, the whole Apply returns `ok: false` with `error.code === 'INVALID_BOOK_AUDIO_PROFILE'`. A mismatching Card UID or a Conversation Card-Speaker ID outside the Workspace returns `OUT_OF_SCOPE`. Generic metadata injection is rejected by P15. A stale captured revision returns `STALE_RESULT` before dispatch. Concurrent persistence changes can return `STALE_RESULT` with `reloadRequired: true`. A valid transaction whose receipt falls outside the active selection can return `committed: true, reloadRequired: true`. Preserve the user's draft, call the existing Refresh action, inspect the authoritative result, and rebase the draft before another Apply. An active write may return `BUSY` or `AUDIO_BUSY`. Observe `session.getState().pending` during Apply. Treat `REFRESH_REQUIRED` as a readback or reconciliation state.

## Effective settings and Reset

- `resolveBookBodyEffectiveAudio(document, card, sentenceOrNull, channel, options, representation)` returns the configured Browser voice and origin, generation target and origin, Listening Speed and origin, and recorded selection. Supply `representation: 'full'` and `sentenceOrNull: null` for Paragraph Full. Browser playback still uses the existing browser/device voice resolver to report the actual voice if the configured name is unavailable. Keep derived Conversation Full playback on its existing ordered Split composition path.
- `resolveBookBodyRecordedPreferences(...)` returns `{ mode, pin, priority, selected }`. A pin exposes its exact/legacy flag, origin, profile and compatibility status. Priority exposes its origin, explicit flag and entries in preference order. The returned `selected` is specific to the active source mode. Use `globalPlaybackOrder`, `globalRecordedPins`, `audioSourceMode`, `browserVoiceName`, `globalRate` and generation `preferences` from the same App state as playback.
- `isBookCardOwnAudioDirty(card, { channel?, document?, speakerId? })` checks the Card's generic scope by default. With a registered Speaker and owner document, it checks that individual Card-Speaker scope. `isBookSegmentAudioDirty(sentence, { channel? })` checks supported Sentence fields. `isBookWorkspaceAudioDirty(document, { kind, channel?, speakerId? })` checks that Narrator or Speaker profile. `isBookSpeakerSyncDirty(document, { kind?, channel? })` checks the selected flags. Channel omitted means inspect both channels at the named scope. These selectors count an explicit value equal to the parent as dirty.
- Use `reset: true` for one channel at the captured scope. For both channels, include both changes in the same Card or Sentence Apply, or issue one Workspace command per channel. Card Reset leaves Card-Speakers and child Sentences alone. Sentence Reset leaves the Card alone. Reset for an individual Card-Speaker stays on its channel and Speaker.
- `applyBookGlobalAudioChange({ playback, generation }, { field, channel?, value })` and `isBookGlobalAudioDirty({ playback, generation }, { field?, channel? })` use the existing in-memory preferences. Supported fields are `source`, `render` (`{ rate, pitch }`), `browserVoice`, `edgeVoice`, `playbackRate`, `localProfile` and `playbackPriority`. Pass `reset: true` in place of `value`. For a bilingual group, omitting the channel on Reset selects both. A Listening Speed Reset retains the other channel's effective speed when a linked rate must become independent. Publish the returned `{ playback, generation }` through the existing Book App state setters. Pass `playback.bookRecordedPins` as `options.globalRecordedPins`. Ordinary Text preference persistence strips the optional Book pin field.

Playback precedence by field is recorded in the implementation report. In particular, native Conversation Browser/Edge ordering places the Workspace Speaker before generic Card voice settings. Native speed and legacy unsynced pin ordering place the generic Card before the Workspace Speaker. Speaker Sync uses the first Conversation Speaker in Workspace authored order on each enabled channel. Voice sync covers Browser voice and the legacy voice-only local-pin resolver. An existing Follow Player generation mode can still map the resolved Browser voice to an Edge voice. Explicit Edge voices, exact pins and recorded priority lists keep their own authority. Speed sync uses the master's resolved speed. Turning sync off restores ordinary resolution from the saved assignments.

## Verified recording catalog

```js
const revision = connection.session.getState().revision
const requestKey = currentCatalogKey()
const result = await connection.audio.verifyProfileCatalog({
  expectedRevision: revision,
  isCurrent: () => currentCatalogKey() === requestKey,
  signal: controller.signal,
  scope: { workspaceId: workspace.id, workspaceUid: workspace.uid, cardId: card.id, cardUid: card.uid, channels: ['text'] },
  optionsByChannel: { text: bookAudioOptionsForChannel('text') }
})
```

Required scope is one Book Workspace ID and UID. Card ID and UID are paired. A Sentence ID and UID must be paired and supplied with that Card. To scope a Workspace to its narrator use `kind: 'paragraph'`. To scope a Workspace or Conversation Card to a Speaker, use the registered `speakerId` and optionally `kind: 'conversation'`. Speaker and Sentence scopes return Split slots. Unfiltered Workspace/Card scopes also offer authored Full Card slots. Channels default to both. The caller's `isCurrent` must fence its active view, Workspace, scope, channel and session preference epoch. Abort the previous request on navigation or option changes. The service also checks the P15 revision, audio coverage revision, connection lifetime and durable snapshot before publishing a result.

- `slots[]` describes each audible owner/channel/representation. `effective` contains profile origins for Split and Paragraph Full. Derived Conversation Full has an ordered composite authority. It has no single Edge profile. `generation` describes the current exact generation target and its status. `preferred` is the first requested recording. `permittedAlternates` are subsequent candidates allowed by the same playback policy. `stored` describes available and unavailable bindings independently from the policy. `representationStatus` is `ready`, `fallback`, `unavailable`, or `tts-only`.
- `profiles[]` lists verified exact Edge profiles with a matching `key` and `readySlots[]` naming verified owner UIDs, representations and channels. A profile appearing once only establishes readiness for those slots. Use this value as the input to saved pin/priority settings. The same key can be used for an exact Listening ZIP export. A recording profile is `{ engine, voiceId, language, rate, pitch, rendererVersion, codecProfile, schemaVersion, derivationVersion }`. Split uses `derivationVersion: null`. Rendered Full has its native derivation version and a separate identity.
- A verified read returns `ready`. Other statuses include `missing`, `other-profile`, `metadata-only`, `corrupt`, `stale`, `legacy-unverified`, `invalid-profile` and `incompatible-profile`. An empty `preferred` is normal for Browser TTS Only and Custom Local without a pin. Existing coverage APIs continue to serve Heading and generation coverage and retain the Listening ZIP 1× eligibility checks.
- Keep pending status in the caller while the Promise is active. `AUDIO_CANCELLED` or `STALE_RESULT` discards the result. `OUT_OF_SCOPE` indicates invalid ownership. `AUDIO_BUSY`, `REFRESH_REQUIRED`, a closed connection or an invalid stored proof can reject the request. After a successful result the caller can compare `revision` and `coverageRevision` to its current values before rendering it. Run the catalog on demand. HF1 automatically checks generation-target Split readiness for the active Workspace through its existing hook.

## Deferred interfaces

Sentence speed, pin and priority remain unavailable. There is no atomic combined Card-and-Sentences Apply. Core2 owns Full Unit planning, runtime composition and lifecycle. Core3 owns any additional generation planner work. The Audio Studio, Card editor, new Quick Audio surfaces and visual integration belong to A4-UI. Existing recording generation, Heading controls, playback, repair and transfer keep their current entry points.
