# Deck-first Table and Book sidebar

16 December 2026 · Local Beta verification on `v6-beta` · Baseline `84c2177` · Implementation `888a54c`

The approved change makes the deck the unit of editing and learning. The existing Book Reader, Global Player, floating controls, recording identity rules and Legacy archives remain outside the redesign. This is an engineering checkpoint. Owner acceptance, physical-device verification and release remain separate.

## Visual comparison

The links show matching scenarios in fresh Edge profiles on localhost. Table Desktop used 1440 × 900 light, Book Desktop used 1366 × 768 dark, and mobile used a 360 × 800 dark viewport. The two audio pairs are crops of the same sidebar region at its lower scroll limit.

| Scenario | Before | After |
| --- | --- | --- |
| Start Table | [Unnamed sheet and four wrapping shortcuts](evidence/deck-first/before-table-empty.png) | [Import CSV and Create Deck above the two demos](evidence/deck-first/after-table-empty.png) |
| Full + EXP Demo | [Editable AppBar name, repeated commands, Single badge](evidence/deck-first/before-table-data.png) | [Active selector, Deck Library, Quick Actions, manager](evidence/deck-first/after-table-data.png) |
| Table Data Manager | [Name input and two Rename controls](evidence/deck-first/before-manager.png) | [Create, Rename, Duplicate Deck, Add Card and Clear View](evidence/deck-first/after-manager.png) |
| Mobile Data | [Source layers precede routine editing](evidence/deck-first/before-mobile.png) | [Shared compact library and editing actions](evidence/deck-first/after-mobile.png) |
| Empty Book | [No demo entry](evidence/deck-first/before-book-empty.png) | [Three individual Workspaces and Create All Demos](evidence/deck-first/after-book-empty.png) |
| Start at Preset | [Preset selected](evidence/deck-first/before-preset.png) | [Preset selected](evidence/deck-first/after-preset.png) |
| Switch to Browser TTS | [Selector drops 40 px](evidence/deck-first/before-browser.png) | [Selector stays in place](evidence/deck-first/after-browser.png) |

### Book findings

Switching from a live preset to Browser TTS removed the saved preset picker and changed the speed panel height. At the bottom of the sidebar the browser clamped its scroll position. A temporary empty voice list could also replace the entire playback system group. A transient disabled state dimmed the speed controls.

The sidebar keeps the system summaries and controls mounted, shows status in the heading, reserves room for the usual speed and preset controls and allows longer content to grow. Pending changes still lock input. These layout choices apply to the sidebar and drawer. The Quick Audio popover keeps its existing layout.

| Preset → Browser TTS | Before scrollTop | After scrollTop |
| --- | --- | --- |
| 1440 × 900 light | 225 → 185 | 225 → 225 |
| 1366 × 768 dark | 357 → 317 | 357 → 357 |

The controlled voice-loss and recovery test also held the system selector at the same coordinates. The instrumented run used the London Workspace, a remembered single live preset and three Workspaces. Different font sizes, long voice names and larger preset descriptions may legitimately increase the required height.

The empty Book page and **Book Data → Library → Create Demo Workspaces** use the same authored material and revision-checked import-copy command. The optional all-demos action submits one command. Repeating a demo adds a numbered copy. The production templates omit test audio settings, the stress Workspace and the empty final turn. Two missing translations and the café heading were completed.

| Demo | Workspace | Cards | Units | Bilingual sentences |
| --- | --- | ---: | ---: | ---: |
| Paragraph | A Morning by the River | 2 | 3 | 6 |
| Conversation | At the Information Desk | 2 | 5 | 6 |
| Mixed | A Journey to London | 4 | 11 | 37 |

## Daily Table workflow

- Create a named deck before adding a card. **Create & Add Card** opens the editor immediately. **Create Only** leaves an empty selected deck. The other starting options are file import and independent demo decks.
- The library puts the active deck first, provides search above three decks and counts words, main sentence pairs and additional EXP pairs. Single and Multi refer to actual EXP content. The source manager describes source files separately.
- The sidebar groups editing and status above a dedicated CSV row. Review and Undo remain on the Master Data toolbar for users with the sidebar closed. The five manager tabs retain their responsibilities. Audio, demos and destructive controls stay in the manager.
- The editor applies a change to the draft. Review shows changed fields including EXP and supports individual reverts. Autosave writes the working content after 700 ms. Deck transitions flush pending edits. An explicit empty saved baseline survives reload.
- **Save Changes** updates the saved internal version and source layers together. It preserves the current session's Undo stack. Undo after saving creates a draft against the saved version. Switching decks starts a new editing session.
- **Export CSV** reads the saved version under the Table lock. It ignores filters and the current tab, leaves the deck, draft, baseline and Undo intact and adds a local date and time suffix. **Export Study Queue** and **Export saved layer** are explicit alternatives. File exchange no longer requires Save Updated CSV. Local export metadata retains numbering history for same-browser re-import.
- Import copies file data into local storage. A name collision suggests a new name. Explicit replacement previews added, modified and removed counts and preserves the destination identity. Replacement discards that destination's draft and session Undo after confirmation.
- Multi-Source saves preserve sparse layers, orphan rows and values hidden in MAIN. An edit can introduce a new EXP layer. The merged fields must match the saved cards before publication. A source replacement or removal requires a clean deck and resets session Undo.
- Duplicate Deck copies the complete current working set, including edits outside filters, into a clean new deck and opens it. The original draft and saved version remain separate. Rename keeps the identity. Clear View closes a deck. Delete removes its content and retains its learning record for explicit recovery.

## Data safety and migration

The existing `pronunciation_decks` index stays keyed by name. Each entry gains a durable `deckId`. The active name remains a startup hint. Learning data lives in `prolingo_deck_progress_v2` under the durable ID. Queue membership is stored by normalized vocabulary ID within that deck. Removed cards are hidden from the queue and reappear on restoration. Explicit Clear Queue affects the active deck.

Old global progress has no reliable deck provenance. The first migration checks both working and saved card IDs in the pre-existing decks. Only unambiguous IDs move automatically. Shared, unrecognized and duplicate IDs remain available in **Table → System → Review Legacy Progress**. Open the destination deck, choose Unassigned, select matching IDs and preview the merge. Deleted decks can also be chosen for recovery. Recreating the same name starts fresh.

The two original V1 keys remain unchanged. A failed identity backfill or progress write stops normal startup and allows a retry. Identity assignment is idempotent, and the single V2 progress record is the migration completion marker. New imports and duplicates do not reclassify unassigned IDs. Persisted writes use the shared Web Lock. Stale deck writes are rejected. A stale tab can use Duplicate Deck to rescue its local copy.

Progress JSON contains all saved learning records, queues and unassigned progress. Per-deck restore supports merge or explicit replacement, with a fresh check of the previewed deck and progress. The older JSON format uses explicit ID mapping. Merge takes the higher mastery and count, earliest first study and latest last study. Mastery and Study Tracking resets act on the active deck. CSV and progress JSON are complementary backups. Neither includes recordings.

Recording keys continue to depend on vocabulary identity, slot, part, language, speech and applicable generation settings. The learning UUID never participates in audio matching. Matching verified recordings remain reusable. Explicit legacy attachment keeps its existing scope.

## Verification record

| Check | Observed result |
| --- | --- |
| `node scripts/check-deck-first.mjs` | Passed migration including a simulated quota interruption, invalid V1 input, stale confirmation, V1/V2 backups, rename and retained history, source round-trip, high-water counters, audio matching and repeat demos. Changed slot, vocabulary ID or spoken word rejected reuse. |
| `node scripts/check-engineering-closure.mjs` | Passed the existing C1a, C1b, C2, C3, C4, C5, C8a, C8b, C9 and C10 checks. |
| Edge editing | Created a deck and card, checked an empty saved baseline, compared an edit, reverted it, saved, undid and restored. Read the CSV download and verified it excluded an additional draft card. Loaded MAIN, SENTENCE and EXP1–5 together, saved a new card and checked Undo against the saved MAIN. |
| Edge identities | Exercised duplicate including draft, two identical decks with independent queue memberships, active-only clear, rename and reload, name-collision import, explicit replacement, Clear View, Delete and same-name recreation. A peer write rejected autosave and Duplicate Deck rescued the local draft. |
| Edge migration | Seeded legacy string decks and both V1 progress maps. Verified unique ownership, manual assignment of a shared ID, retention of an unmatched ID, JSON download, active Mastery reset and JSON restoration. |
| Edge Book | Created all demos from empty, repeated Mixed from Book Data, opened Mixed at 360 px, checked Full, Card, Focus and Segment, and measured the sidebar during the system and voice changes above. |
| Local Beta build | `npm run build` succeeded in `dist`. Vite reported the existing large-bundle and browser compatibility data warnings. |
| Player regressions | On the local built app at 1440 × 900 and 360 × 800, Table and Book opened and dismissed Quick Audio, started controlled playback, exposed Return to Playing after scrolling, returned without losing the playing state, paused, resumed and stopped. |

The development server reported a transient missing blob URL at startup in the disposable browser. It did not recur in the built-app playback runs. Speech callbacks were controlled for transport tests. No provider, physical mobile device, native recording transition or Owner profile was used for qualification. No push, deployment, release or historical UAT change is included.

See the [Table guide](../user/table-data.md) and [Book guide](../user/book-data.md).
