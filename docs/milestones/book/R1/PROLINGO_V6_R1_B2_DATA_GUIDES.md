# ProLingo V6 R1-B2 data guides and Owner UAT

**Closed with Owner UAT PASS 5/5** at `57a85f4dd2107331589fb24b39693cdb21475b32`. The Owner approved pushing the accepted checkpoint to `v6-beta` and starting local R1-B3. R1-B is closed with Owner PASS 5/5. [R1-B acceptance](PROLINGO_V6_R1_B_DATABASE_MANAGEMENT.md)

## Delivered

- **Table → Data** on desktop and **Table → Controls → Data** on mobile now offer Data Format & Templates. **Book Data → Information** offers the same controls for Book material. Legacy explains its reserved role and coming-soon status.
- Book Information reads the current route under the existing writer authority. It counts Workspaces, Cards, Units, Sentences, recording bindings, presets and saved preference records. It reports actual audio blob bytes, serialized record bytes, previous-library and retained Legacy status, and separate browser usage and quota estimates. Backup verification remains in Backup & Restore.
- The app previews, copies and downloads the same source files linked in the user guides. The user collection covers Table, Book, audio, transfer selection, full backup and rollback, AI-assisted creation and troubleshooting. The examples and screenshots use original synthetic learning material. Starter Books remain optional for pre-Stable polish after content and distribution approval. [User guides](../../../user/README.md)

## Focused verification

- The normal Table import persisted the simple and complete flat decks and a representative AI-style CSV with quoted punctuation. **Load Full Pack (Auto)** loaded MAIN, SENTENCE, and EXP1–EXP5, joining two vocabulary rows with zero duplicate or orphan IDs. The sparse example layers reported the expected single missing row.
- The normal Book JSON Transfer imported all six Workspace samples as separate copies. Together they contained 11 Cards, 18 Units and 20 Sentences. A separate JSON derived from a synthetic conversation-page transcript imported both translated speaker Turns and preserved the existing examples. The Information view then matched the stored totals of 7 Workspaces, 12 Cards, 20 Units and 22 Sentences.
- Disposable Edge verified template downloads, clipboard copy, the photo prompt, refreshed Book counts and guide layouts at 360 px. The normal build passed. Scoped lint passed for the new modules and covered components apart from the existing `set-state-in-effect` report in `MobileDataControls.jsx`, reproduced at the baseline. No live account or provider upload was needed for the synthetic photo workflow.
- Counts report the stored inventory. Browsers may omit quota estimates, and the page neither hashes audio nor represents the latest backup as verified. The previously accepted R1-B recovery matrix was reused.

## Owner acceptance

The Mixed example produced exactly **5 Workspaces, 15 Cards, 35 Units and 98 Sentences** while preserving **187 recording bindings, 8 presets and the existing audio bytes**. The Owner accepted Table CSV import, AI prompt copying, template downloads, narrow-width accessibility and the user guide collection. The four presentation follow-ups are in the Neon backlog. [Pre-Stable Release Contract](../../../current/PROLINGO_V6_PRE_STABLE_RELEASE_CONTRACT.md#r1-b2-presentation-backlog)

## Original Owner UAT checklist

1. In a disposable profile at `http://127.0.0.1:5194/`, open **Table → Data → Data Format & Templates**. Preview and download a CSV, then import it with a unique filename. Confirm English and Indonesian appear in the expected columns.
2. Open **Book Data → Information**, note the counts, and download a Conversation or Mixed example. Import it from **JSON Transfer**, verify the expected Card types and speaker turns, and check that Information reflects the new copy. Review the photo prompt in the same guide.
3. At a narrow width, open both guides and verify the preview, copy and download controls are reachable. Legacy should still show its coming-soon status.
