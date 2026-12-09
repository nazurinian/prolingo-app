# F6-C2 Audio Core Extensions and Neon handoff

The B6 contract governs this slice. C2 starts at accepted C1-HF1 `a60b861484eef13a3df4839cd4fd17a4b573688f`. The implementation is for disposable Book QA. The owner and ChatGPT acceptance gate precedes Neon’s C3 prototype and subsequent visual approval.

## Storage and portability

- Initialize a fresh `prolingo_book_d3b_qa_c2_*` library in Book QA. The pinned HF1 adapter rejects that namespace at the same guard used before historical database opens and writes. The current persistence service rejects versioned records in the legacy disposable namespace at transaction, seed and restore boundaries. No IndexedDB version or store changes are required. Preserve the C2 library and its staging store when returning to a historical build. Use the historical library as a separate data history. Use Book Data JSON for text lineage and Portable Package ZIP for recipes and verified audio when transferring supported data.
- `metadata.bookAudioPackagesV1` remains the document authority. The collection envelope becomes schema 2 when a recipe with `recipeVersion: 2` is saved. Existing recipes retain their fields and legacy resolver. Unsupported envelopes and malformed schema-2 collections fail closed for preset commands. Consumer-facing status comes from `presetAudio.read().recipeStatus`.
- HF1 owns the playback preferences. Versioned activation writes a protected preference envelope under the existing Web Lock, preserving both ordinary banks and unrelated preferences. The isolated library scopes both the preference key and recording staging. Use the compatible app for enrolled libraries and protected preferences.
- Portable companion V1 and audio manifest V3 remain supported. A versioned companion uses schema 2 and a V4 manifest if it includes audio. The historical manifest reader rejects V4, and the current audio-only import directs the user to Portable Package Import. A metadata-only archive contains a companion alone. Import revalidates native workspace, card, unit, segment and speaker lineage before binding bytes, assigns new inactive recipe IDs and preserves current preferences. V2 recipes with unresolved owners cannot be partially imported. V1 retains its existing explicitly approved partial-import behavior.
- Listening ZIP uses the existing proof-checked, 1× export and reports live-primary, missing and ineligible portions. A live-only recipe can have no Listening ZIP. Audio bytes may be exported and imported independently through the existing audio-only workflow. Metadata and bytes remain separate from Book Data JSON.

## Commands and projections

These commands are on the authorized Book QA connection. `workspaceId` is the local selection ID and `workspaceUid` the durable Book identity. A preset context is `{ workspaceUid, packageId, revision }`. Use exact IDs and UIDs together on card, unit and sentence targets. Role targets use narrator or registered speaker ID. Channel values are `text` and `meaning`. Native representations are `main-title`, `paragraph-heading`, `scene-heading`, `split`, `full-paragraph` and `full-conversation`.

| Surface | Interface and result |
| --- | --- |
| System, banks and preset list | `presetAudio.read(workspaceUid)` returns `system`, `banks`, `warning`, `recipeStatus` and `presets`. Preset rows expose recipe, arrangement, source type and active state. `ordinaryPlayback.dispatch` and `subscribe` follow the C1 handoff. Use `session.subscribe` for recipe and selection changes. |
| Verified inventory | `presetAudio.verifyCatalog({ scope, optionsByChannel, expectedRevision, isCurrent, signal })` is the existing verified catalog also exposed as `audio.verifyProfileCatalog`. Use `packages.verifyCoverage({ packageId, recipeRevision, ...catalogRequest })` to pin a preset. Catalog slots expose preferred, permitted alternatives, stored coverage, generation and representation status. Available Local Audio is the Audio Download landing projection of this catalog. |
| Shared draft | `presetDrafts.open(uid, packageId?)` returns the current immutable handle. `get(uid)`, `replace(handle, recipe)`, `discard(handle)` and `publish(handle, 'first-save' \| 'update' \| 'save-as')` are the shared commands. Each edit returns a replacement handle. Keep one draft per Book, prompt before leaving it, and surface stale/unsupported results. A failed save leaves the draft for review. |
| Metadata | `presetAudio.mutate({ workspaceUid, action, packageId, expectedRecipeRevision, expectedRevision, recipe?, confirmed? })` handles `rename`, `duplicate`, and `delete`. Rename takes `{ name }`, duplicate takes a new `{ packageId, name }`, and delete takes no recipe. Report a returned warning if preference cleanup needs attention. |
| Playability and activation | `presetPlayback.inspect({ scope, channels, representations, packageContext })` predicts the next explicit start, including the scoped override. `previewActivation` takes the same request and excludes transient overrides. Each row gives native owner evidence, exact slot keys, primary source/status and effective source. `activate(preview)` accepts the original playable review handle once, compares selection and revalidates content, revision and availability. First Save, Save As, duplicate and import leave the new preset inactive. Empty drafts cannot activate. |
| Override and transport evidence | `presetPlayback.setOverride({ target, channel, representation, packageContext, live })` takes one exact native target and returns its slot key. `clearOverride(packageContext, slotKey?)` removes one or all overrides for that revision. They are connection-local. The owner starts with a captured revision and override set. Pause, Resume and seek retain that owner. A used override expires when its transport ends, or when the exact primary plays. Revision, activation changes and disposal also invalidate overrides. The Reader and Global Player already report actual started source and voice. |
| Direct download | `presetDownloads.previewDirect({ arrangement, variants, ...stamp })` uses the existing batch executor. Each variant supplies exact `scope`, `channels`, `representations` and `customProfilesByChannel` with Edge voice, rate and pitch. Combination variants carry an explicit role or passage scope. `draftFromDirect(plan, { name, selections })` opens the shared draft. Each selected slot takes a primary fingerprint and optional ordered alternative fingerprints. Ambiguous slots require an explicit primary. |
| Saved preset download | `presetDownloads.previewPresets({ presets, scope, channels, representations, optionsByChannel, ...stamp })` pins one or more distinct preset IDs and revisions. Confirm the original handle using `presetDownloads.confirm(handle, { signal, onProgress })`. Totals separate logical requirements, verified ready, reusable, missing, unique new synthesis, composable, blocked and live omissions. Save, preview and navigation never generate. After partial success, cancel or stale rejection, obtain a fresh preview and confirm the remaining work. |
| Transfer | `packages.exportPortable`, `previewPortableImport` and `confirmPortableImport` retain their accepted command flow. Use `audio.exportNormal` for Listening ZIP with a revision-pinned `packageContext`. Present omission reasons and distinguish no eligible recorded output from an export failure. |
| Contextual navigation | `presetAudio.describeNavigation({ action, scope, channels?, representations?, packageContext?, profile?, focusOrigin? })` returns an immutable destination. Download maps to `audio-download/default` or `audio-download/preset`. An optional exact single-channel Default profile is validated against the scoped language and representation. Import maps to `audio-import-export/import`. Edit maps to the shared `preset-editor/edit` with the captured revision. Preserve `focusOrigin` on return. The descriptor performs no command. |

`stamp` contains the current connection revision, verified coverage revision, `isCurrent` predicate and optional `AbortSignal`. Capture authoritative scope and inputs before requesting a preview. Use the new ID and revision from a successful save. Dispose handles with the connection. After stale results refresh the existing connection and require a new review.

## F6-C2-HF1 interfaces for C3-B

The [B6 owner amendment](./PROLINGO_V6_F6_B6_FINAL_AUDIO_UX_AND_ENGINEERING_CONTRACT.md#12-owner-amendment-for-f6-c2-hf1-and-c3-b--independent-language-selection) takes precedence over the original single-profile route and batch-to-draft descriptions above.

| Need | Supported interface |
| --- | --- |
| Independent information views | `presetAudio.verifyInventory({ scope, optionsByChannel, expectedRevision, isCurrent, signal })` projects the same verified catalog as `presetAudio.verifyCatalog`. The default request gives both `byChannel.text` and `byChannel.meaning`. Each view has `slots`, `profiles` with channel-specific `readySlots`, `missing` exact requirements, `storedFull` and `compositions`. `scope.channels` optionally limits the verification read. Use `presetAudio.verifyFullUnitEligibility` for exact Unit/Turn runtime and Listening ZIP detail. Full Conversation `verified-inputs` describes the ordered verified Split inputs. Stored Full readiness and actual composition are separate. |
| Independent downloads | Use `channels: ['text']`, `['meaning']` or `['text', 'meaning']` on `previewDirect` and `previewPresets`. Direct variants keep their scoped channel profiles. The top-level selection filters a review and leaves saved settings and excluded profiles intact. Preset reviews pin saved revisions and continue excluding live primary requirements. Bind the checkboxes to workflow state. Informational EN/ID tabs select only the catalog projection. |
| Multi-profile contextual Download (G1) | Call `describeNavigation({ action: 'download', scope, channels, representations, requirements, focusOrigin })`. A requirement is `{ owner?, channel, representation, profile }`. `owner` can specify a role or an exact Card, Unit/Turn, or Sentence within the route’s scope. Omit it to inherit the route scope. Headings use `role: 'heading'` for Card headings or `heading: 'main-title'` for the title. Profiles carry the complete supported recorded identity, including render rate, pitch, renderer, codec and derivation. Each route accepts up to eight requirements. The existing single-channel `profile` route still works. For a Full Conversation choose one Card and supply `inputs: [{ segmentId, segmentUid, profile }]` in authored spoken order in place of `profile`. Each input is a Split profile. |
| Contextual review and confirmation | Call `presetDownloads.previewContext(route, { channels?, optionsByChannel?, arrangement?, ...stamp })` with the immutable descriptor. Contextual Default returns a Direct plan, and contextual Preset returns the normal preset batch preview. The requested channels can be narrowed to a nonempty subset. A Default route without captured profiles opens configuration. Use `confirm` on the returned review, and obtain a new review on a stale result. |
| Batch-to-preset hierarchy (G2) | `draftFromDirect` keeps one explicit primary and ordered alternatives per chosen slot. With full eligible coverage and broad scope evidence it fills main title, heading, narrator Full/Split and speaker Split bases as applicable. A complete uniform Card can become a Card exception. Partial selections stay exact; a Sentence or Unit selection cannot authorize a role-wide default. Reopening the shared draft retains the role rows and exceptions. |
| Role override (G4) | Existing `setOverride` retains the exact-target contract. Use `previewRoleOverride({ target, channel, representation, packageContext, live })` for one narrator, registered speaker or heading role, optionally within one Card. Review `scope`, `channel`, `representation`, the intended `live` identity and the returned exact `rows` before calling `applyRoleOverride(preview)`. The original handle is single-use. The command validates and installs all slots together. A revision change, changed active selection or edited overlapping override rejects stale approval. Unconfigured or ambiguous slots reject the whole request. Expiry and clearing use the existing exact slot keys. Full Conversation has no single override slot. Use exact Split targets for its ordered inputs. |
| Historical controls and UI boundaries | V1 recorded recipes continue using the existing `packages` activation, controls and resolver. Role override requires an active V2 recipe. HF1 introduces no automatic conversion or explicit migration command. The owner accepted C3-A’s direction. Audio TTS and Create Preset routing (G3), language widgets and disclosure are assigned to Neon. Managed audition (G5) remains a C4 gate. |

Single Voice can now save explicit base Heading choices or explicit unassigned headings to preserve a batch’s selected representations. The C2 reader at `564b88b` rejects that extended Single Voice shape and fences recipe edits on a Book containing it. Use the HF1 build for these libraries. Keep older QA builds in a separate library or browser profile when testing rollback. V1 recipes and archives remain supported in HF1.

## Recipe and runtime semantics

- A new editable recipe carries `name`, `recipeVersion: 2`, `arrangement`, `narrator`, `heading`, optional `mainTitle`, `speakers`, `exceptions`, saved `policy` and `unassignedPolicy`. Narrator slots separate Full and Split. Speaker rows retain registered speaker IDs and ordered playback follows authored units. Linked headings may follow the narrator. Exact exceptions pin the owning card and, for a sentence, its unit and segment IDs and UIDs. Single Voice uses one base identity per enabled channel with supported representation variants and explicit scoped exceptions. Combination uses authored role choices.
- A live slot stores `{ source: 'live', live: { identity: { voiceURI, name, lang }, rate?, pitch? } }`. A recorded slot stores `{ source: 'recorded', profile, alternatives?, browser?, policy? }`. The optional `browser` pair uses the existing confirmed exact association for Auto. Configured primaries can also declare `customLive` or `followOrdinary: true` with a policy containing `custom-tts`. An explicit `{ source: 'unassigned' }` masks an inherited assignment. Unassigned behavior defaults to `skip`; `ordinary-combination` requires explicit permission. Live-only, Recorded, Mixed and Empty derive from configured primary assignments.
- Resolve exact primary, then permitted scoped override, then the saved ordered chain. Strict Auto only uses an exact confirmed match for the intended recording. Explicit Custom never writes an ordinary preference or changes a preferred assignment. Unavailable live identity stays saved. Recording render rate and pitch, live speech settings and the recording listening multiplier are independent. Mixed conversations preserve ordered speech and recording by using native Split inputs when a stored Full recording cannot represent the cast.
- Next explicit Play checks that the durable Book snapshot still matches, then captures the current preset revision and ordinary fallback bank. The running plan retains its launch authority. Changes to an active revision use the established stale-stop path when the snapshot can no longer be verified. New recorded availability is evaluated at a fresh start. Removing a preset clears its effective selection and preserves verified recording bytes.

## Verification and remaining gates

- C2-A fixture exercised the pinned historical storage guard, legacy retention, source type inference, empty/incomplete save, Save As and Update, discard, and stale publication.
- C2-B fixture exercised actual Reader playback control with mocked device voices and locally committed tone assets. It covered live pitch/rate, protected activation, scoped fallback and override, strict Auto, alternative recordings, explicit unassigned permission, revision pickup, override expiry and deletion without lost bytes. Accepted F3-A2 checked browse, Pause/Resume, replacement and captured owner invalidation.
- C2-C fixture exercised one mocked synthesis across two exact owner bindings and two saved preset references, live exclusions, exact preview counts, explicit batch-to-draft disambiguation, stale approval, cancellation after a commit and missing-only retry. Accepted F3-C checked draft guards and the original preview/executor.
- C2-D fixture exercised V1 legacy, metadata-only Live-only, Mixed companion/V4 archive, exact byte proof reuse, lineage remapping into a copied Book, preference preservation, inactive imports, unsupported/malformed rejection, navigation and Listening omissions. The existing legacy transfer fixture also checked uncertain receipts and refresh recovery.
- Evidence uses local Edge fixtures, local MP3s, mocked speech and synthesis, and disposable libraries. Native voice catalogs, physical mobile, deployed behavior and live provider qualification remain later gates. No new sample audition surface was implemented in C2. C4 requires the separately accepted managed-media audition behavior from B6.

The next authorized agent step, after C2 acceptance, is the B6-aligned C3 prototype and owner visual review. The versioned commands have no new editor UI in this slice. The existing recorded-only editor remains available for historical recipes and does not edit versioned recipes.

## Changed files

Compared with C1-HF1. A marks added files and M marks modified files.

```text
A  docs/milestones/book/F6/PROLINGO_V6_F6_C2_NEON_HANDOFF.md
M  scripts/fixtures/book-qa/check-a41-c2-browser.mjs
A  scripts/fixtures/book-qa/check-f6-c2-a.mjs
A  scripts/fixtures/book-qa/check-f6-c2-b.mjs
A  scripts/fixtures/book-qa/check-f6-c2-c.mjs
A  scripts/fixtures/book-qa/check-f6-c2-d.mjs
M  src/App.jsx
M  src/components/text/book/BookQaPackageWorkspacePanel.jsx
M  src/components/text/book/BookQaPackagesPanel.jsx
M  src/components/text/management/BookQaHost.jsx
M  src/domain/text/bookPortableAudioDomain.js
M  src/domain/text/bookPortableAudioManifestDomain.js
M  src/domain/text/bookPortablePackageDomain.js
M  src/domain/text/bookQaAudioPackageDomain.js
M  src/domain/text/bookQaBodyAudioDomain.js
A  src/domain/text/bookQaPresetPlaybackDomain.js
M  src/domain/text/bookQaTransferDomain.js
M  src/services/audio/bookNormalAudioService.js
M  src/services/audio/bookPortableAudioService.js
M  src/services/audio/bookQaAudioCoverageService.js
M  src/services/audio/bookQaBodyAudioService.js
M  src/services/audio/bookQaGenerateMissingService.js
M  src/services/audio/bookQaUnitPlaybackService.js
M  src/services/bookQaAudioSessionService.js
A  src/services/bookQaPresetDownloadService.js
A  src/services/bookQaPresetDraftService.js
A  src/services/bookQaPresetNavigationService.js
A  src/services/bookQaPresetPlaybackService.js
M  src/services/bookQaSessionService.js
M  src/services/persistence/bookQaPackagePlaybackPreferences.js
M  src/services/persistence/textContentUnitPersistenceService.js
M  src/services/persistence/textDataManagementPersistenceService.js
M  src/services/playback/textStructuredPlaybackSessionService.js
```
