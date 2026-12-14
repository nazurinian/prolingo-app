# FPM-04F · Targeted core closure

Local v6-beta candidate for Neon's independent retest. Start `5174f009d394cd0b49679dc41b106f58adc121cc`, runtime baseline `60b65c593dfbb0f4332b6b676aead317842e5e74`. Reuses [FPM-04](PROLINGO_V6_FPM04_CONSOLIDATED_CORE_IMPLEMENTATION.md) and [Neon's reproductions](PROLINGO_V6_FPM04R_INDEPENDENT_ENGINEERING_REVIEW.md). The following supersedes prior guidance on synthesis matching and reviewed release.

- `80e782fe9896dcc95364da35b77867428999fdaa` scopes recording projection and Card eligibility, separates playback from synthesis and narrows Preset invalidation.
- **Final runtime HEAD** `40ba77705694998a27d4941338cc37ebe0defec1` integrates retained management, release invalidation, attachment and ZIP receipts. The documentation commit is the commit introducing this file.

## Disposition

| Finding | Implementation and retest boundary |
| --- | --- |
| R01 | Data → Retained recordings supports explicit selection and review of up to 30 items on one page. The confirmation identifies individual files and IDs, including superseded, orphan and legacy entries. `releaseReviewedTableAudio` obtains the Table operation and exclusive media locks, then checks mode, key, reviewed metadata, publication where present, binary existence and active or interrupted references inside one transaction. Settled historical links can survive explicit removal. Ordinary session release retains its stricter owner checks. Removing history or learning content never requests this operation. No combined content deletion, external deletion, schema change or implicit collection. |
| R02 | Table cache hits and cold reads check the durable binary key immediately before returning or publishing a URL. After commit, release evicts affected URLs and informs peers. Peers verify the indicated keys and invalidate matching metadata and attachments. Broadcast is optional. Without it presentation can lag until access or refresh. Shared media protection remains in force. |
| R03 | `tableRecording` validates speech and recorded engine/voice independently of current synthesis rate and pitch. Playback keeps its voice priority and newest-source tie break. Card generation, Card export/release and Batch eligibility require exact render identity. A playable voice may still need generation for a different requested render. |
| R04 | Stable NO now indexes candidate lists. Vocabulary and book scope must resolve one row before speech validation or explicit attachment. Ambiguous NO-only attachments are refused. MP3 and selection ZIP deduplicate by render, which includes scoped speech. The duplicate vocabulary validator is unchanged. |
| R05 | `dispatchTableZip` tracks total, available candidates, missing, unreadable, packaged and dispatched counts. Only browser-triggered chunks update staging and delivery history. Library counts use each session's matching dispatched renders. Consolidated ZIP retains the complete-selection preflight. Later failures return partial evidence. Dispatch cannot prove the file was saved. |
| R06 | Shared `tableData` exposes pending folder review, reviewed release and single/group legacy attachment or grouped ZIP. Confirmed staging variants merge before raw inventory so one voice cannot hide another. Group review checks the current playlist and stored entries. Folder and ZIP status use playable projections. Trust is session-only, bound to matching speech and never establishes generation coverage. |
| R08 | The readiness stamp includes ordinary activation only when the remembered workspace/package/revision has temporary overrides. Override revision, catalog, browser configuration, freshness checks and both assessment passes remain. R07 unchanged. R09/R10 remain with FPM-05. |

Book retention used the accepted deletion trace plus inspection of the Book audio session and protected storage boundaries. No conflicting deletion path was identified. No Book cleanup or recovery changes were made. I did not establish a separate per-orphan Book deletion workflow. The legacy Text staging audit is separate from production Book storage.

## Checks and limits

- Disposable Edge service probes with real IndexedDB and Web Locks. Two overlapping NO candidates survived and ambiguous attachment produced none. Shared media blocked release, changed metadata released zero, and a second same-origin iframe released two reviewed records including one linked to settled history. The original warm lookup returned null.
- Synthetic legacy key and two voice variants. Both remained playback-only, changed speech excluded both, explicit legacy release retained metadata and left the generated sibling intact. Rate change preserved playback while differing from the requested render.
- Simulated browser dispatch failure on the second package with four requested, one missing and one unreadable. Two packaged, one dispatched, one history entry, partial status.
- One production build passed with 2,144 modules and existing browser-data and chunk warnings. No paid requests. No independent regression campaign.

**Ready for targeted retest.** Neon should exercise actual separate tabs including late reads, the rendered selection and restored-folder workflow, real Folder/ZIP voice choices, merged Library counters and ordinary/Preset switching with and without overrides. The probes used service fixtures and a same-origin frame, without physical devices, real provider generation, recovery rehearsal, Owner UAT or Stable qualification.
