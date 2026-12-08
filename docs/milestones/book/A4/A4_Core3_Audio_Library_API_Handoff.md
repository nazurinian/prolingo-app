# A4-Core3 Audio Library API handoff

For Neon. Both methods are on the authorized isolated Book QA `connection.audio` facade. Use the existing Book audio options for each channel and derive counts and details from the same result at the same scope.

## Preview request

```js
const paneKey = currentGenerationPaneKey()
const controller = new AbortController()
const channels = ['text', 'meaning']
const preview = await connection.audio.previewGenerateMissing({
  scope: {
    workspaceId: workspace.id,
    workspaceUid: workspace.uid,
    cardId: card.id,
    cardUid: card.uid
  },
  channels,
  representations: ['full-conversation', 'scene-heading'],
  optionsByChannel: Object.fromEntries(channels.map(channel => [channel, bookBodyOptionsForChannel(channel)])),
  expectedRevision: connection.session.getState().revision,
  expectedCoverageRevision: connection.audio.getCoverageRevision(),
  isCurrent: () => currentGenerationPaneKey() === paneKey,
  signal: controller.signal
})
```

The caller's key should capture the connection, active Workspace, narrowed owner, selected channels and representations, and current generation and playback settings. Read those values from live caller state. Include the relevant Global source mode, rates, playback order, exact pins and Edge preferences, including Follow Player inputs. Keep the key stable across accepted audio-only publications during execution. The service separately fences Text, coverage, connection lifetime and the authoritative durable snapshot. Abort on navigation, settings changes or closing the pane.

| Scope | Identity fields and representations |
| --- | --- |
| Workspace | Workspace ID and UID. Select any applicable supported representations. Main Title by itself is the individual Title case. |
| Card | Add Card ID and UID. Select its Split and/or its applicable Full and Heading. A Heading by itself is the individual Card Heading case. |
| Sentence | Add Segment ID and UID to the Card scope. Select `split`. |

`text` is EN. `meaning` is ID. Supply one channel or both with no duplicates. Rows use authored target order and EN before ID for a shared slot. Representation keys are `split`, `full-paragraph`, `full-conversation`, `main-title`, `paragraph-heading`, and `scene-heading`. Workspace selections intersect the kinds actually present. Old Title-role Cards retain their existing exclusion. An empty intersection or an owner mismatch returns `OUT_OF_SCOPE`. Blank optional channels appear as `no-content` and are excluded from audio requirements.

`optionsByChannel[channel]` uses the existing `preferences`, `audioSourceMode`, `globalRate`, `globalPlaybackOrder` and `globalRecordedPins`. Pass current App settings. For example, `preferences` carries `edgeTextVoiceId`, `edgeMeaningVoiceId`, `edgeRate`, `edgePitch`, and the existing Edge voice list and playback voice names used for Follow Player. Browser voice objects are outside the captured options. Heading generation uses the existing Global render profile. Paragraph and Split generation use the accepted scoped Body profiles.

## Preview result and confirmation

The immutable preview contains `scope`, `channels`, `representations`, `revision`, `coverageRevision`, `rows` and `summary`. It reads bindings, byte proofs and the existing journal under the audio lock.

| Row field | UI use |
| --- | --- |
| `id`, `representation`, `ownerUid`, `cardId`, `cardUid`, `segmentId`, `channel` | Identify the exact row. An explicit current Split target and a distinct exact Full prerequisite can occupy the same owner and channel. |
| `request`, `fingerprint` | Native target and descriptor and its exact RF/FULL identity, or null when no request can be constructed. Use in the technical inspector and as the target for existing exact repair where applicable. |
| `requested`, `prerequisiteFor`, `dependencies` | Explicit rows have `requested: true`. Cross-reference row IDs for prerequisite links. A Full row lists every input in its exact authored order. |
| `status` | Exact target state. `ready` requires a committed logical binding and verified bytes. Other values include `missing`, `stale`, `other-profile`, `metadata-only`, `corrupt`, `unverified-composition`, `unsupported`, and `no-content`. |
| `otherVerifiedFingerprints` | Other verified stored profiles for the same owner, content and representation. Use the playback APIs below to determine which are allowed under the active policy. |
| `action`, `reason` | `synthesize`, `bind-existing`, `compose`, `blocked` or `none`. Surface reasons such as `exact-byte-repair`, `generation-profile-mismatch`, `blocked-split-prerequisite`, `unsupported-composition-rate`, or `BOOK_MAIN_TITLE_REQUIRED` where relevant. |

Read `summary` for the matching totals. `logicalRequirements` counts the displayed audio obligations including disclosed prerequisites and unsupported rows. `alreadyAvailable` counts exact ready rows. `missingExact` counts missing, stale, alternate-only and unverified exact targets. A damaged exact target can contribute to both `missingExact` and `blocked`. `otherVerified` counts rows with another verified stored recording. `requested` includes display rows for blank channels, and `noContent` identifies those rows. `prerequisites` counts rows with dependency links. `edgeBindings` counts planned logical commits in the Edge phase. `verifiedPhysicalReuse` is its subset with proven existing bytes. `estimatedUniqueEdgeSynthesis` counts distinct RF/FULL identities queued for Edge synthesis. `compositions` counts planned logical local Full compositions. `blocked` records impediments and `skipped` identifies otherwise generatable prerequisites whose only dependent operation is blocked. These dimensions can overlap. Physical reuse across logical owners or batches can affect the final provider count.

Full Conversation uses the existing compatible ordered Split selections at 1× and retains its native ordered identity and trust requirements. A preferred input off the current Edge target is reusable when the exact committed logical Split binding verifies. A missing off-target prerequisite is blocked. The existing TTS Only generation behavior uses the same Local First selection path to build the Full target while playback follows its own source policy. A Full target with a blocked input stays out of the composition phase. Explicitly selected Split requirements can still run independently. A derived Full artifact with unverified trust, an existing Full whose exact input references cannot verify, or a damaged staged asset with unconfirmed ownership remains blocked. Existing conflicting digests require Exact-Byte Repair.

Render a confirmation with the scoped rows, ordered prerequisites, logical counts, estimated physical Edge work, local compositions and blocked/skipped counts. Call execution with the original in-memory object from the same connection, once. The approval lives in the connection closure. A copied or deserialized payload cannot authorize a write.

```js
const outcome = await connection.audio.executeGenerateMissing(preview, {
  signal: controller.signal,
  onProgress: update => renderGenerationProgress(update)
})
if (outcome.stopped?.reloadRequired) renderRefreshRequired(outcome)
else renderGenerationOutcome(outcome)
```

## Execution progress and recovery

- Phases are `confirming`, `edge`, `verify-prerequisites`, `compose` and `complete`. Empty phases are omitted. `onProgress` is awaited at phase transitions and after every accepted batch. Use short callbacks that leave the pane authority stable.
- `committed` counts accepted new logical bindings across phases. `alreadyAvailable` starts with verified preview rows and includes any exact no-op items accepted by the native sequence. `completedCompositions` counts accepted local Full compositions. `remainingPlanned` counts approved operations outside accepted batches. `batches[]` carries phase, native operation ID, logical/committed/already-available counts, and stored/reused physical counts and rendered bytes.
- `stopped` carries `code`, `message`, optional native journal `status` and `operationId`, and `reloadRequired`. Treat the final report as authoritative for a stopped execution. The service preserves accepted committed batches if later work stops. Pressing Cancel aborts the signal. Build a fresh preview from the current connection to resume healthy work.
- `AUDIO_PLAN_STALE` means the captured scope, Text or coverage revision, settings, availability or proof changed. Discard the handle and preview again. `AUDIO_PREREQUISITE_UNAVAILABLE` means an approved committed input failed the fresh barrier. Reinspect the exact row and use the existing repair flow if needed. `AUDIO_CANCELLED` is a cancellation. `INVALID_AUDIO_PLAN` identifies an invalid, consumed or foreign handle. `INVALID_AUDIO_SCOPE` identifies an invalid preview shape. `AUDIO_BUSY`, `AUDIO_CONNECTION_CLOSED` and `AUDIO_LOCK_UNAVAILABLE` retain the existing connection meanings. Invocation or preview errors can reject the Promise.
- When `reloadRequired` is true or the connection returns `REFRESH_REQUIRED`, surface the existing Book Refresh action. A durable mismatch can return `STALE_RESULT`. Native `uncertain` and `committed-unaccepted` receipts are reconciled by Refresh using their original journal and commit marker. After Refresh succeeds, discard pending handles and verify the new preview. Preserve the stopped operation ID for diagnostics and avoid automatic replay.

## Audio Library API map

| Question | Call and interpretation |
| --- | --- |
| Current exact generation target and Generate Missing counts | Use `previewGenerateMissing` and its matching `rows` and `summary` for the chosen scope/options. HF1 `useBookQaBodyCoverage` continues to drive automatic exact Split coverage for the active Workspace. |
| Preferred exact recording and permitted local alternate | Use selected-scope Core1 `verifyProfileCatalog` for Body. Read `slots[].preferred` and `permittedAlternates` separately from `generation` and `stored`. Build profile choices from verified `profiles`. |
| Full Card status and actual fallback | Use Core1 catalog Full slots and their `representationStatus`, with `generation` and the playback candidates as separate fields. The existing Full Card playback path still resolves fallback. |
| Title and Heading playback and repair | Use the existing `planBookAtomicPlayback` for selected Heading candidates and native `readRuntime(entry, { withUrl: false })` for verification. Display generation coverage from the preview. Use `audio.repair(entry, blob)` for exact bytes and observe the coverage revision after repair or Refresh. |
| Full Section or Turn eligibility | Use Core2 `verifyFullUnitEligibility` for the selected Unit. Label an eligible `runtime` result **Eligible for composition**. Only the playback owner calls `prepareFullUnit`. |
| Listening ZIP | Use the same Core2 row's `listeningZip` for its separate 1× Unit eligibility. Use the existing `exportNormal` for serialization and its profile options. |
| Portable ZIP and inventory | Use existing `verifyCoverage` for the chosen transfer scope and `exportPortable` / `importPortable` for Portable Manifest v3. |

Load these queries on demand for the active Workspace, selected Card, Heading or Unit. Keep navigation scoped to the authored Library catalogue. The APIs above serve generation readiness, playback preference, Full representation and transfer eligibility as distinct questions.

Library-wide synthesis, persisted Full Section/Turn generation, arbitrary request submission through this API, off-target synthesis for a missing pin, replacement of protected bytes, and automatic generation on profile selection are outside this contract. The final sidebar, Audio Studio and Audio Library UI remain in the separate A4-UI gate.
