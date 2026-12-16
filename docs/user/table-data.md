# Table data

## Start with a deck

Open **Table → Data**. Create a named deck with **Create Only** or **Create & Add Card**. You can also choose **Standard Demo** or **Full + EXP Demo**. Select any saved deck in the top bar or Deck Library. **Multi** means at least one EXP pair has content. The sentence count covers main sentence pairs, and the EXP count covers additional pairs.

1. Use **Add Card** or edit a card. ProLingo autosaves the working draft on this browser. Wait for **Draft saved** before closing.
2. Use **Review** to compare against the last saved deck or revert individual changes. **Save Changes** updates the deck in this browser. **Undo** after saving creates another draft. Undo history belongs to the current editing session.
3. **Export CSV** downloads all saved cards, including those outside the current filter or queue. A filename such as `Travel_2026-12-16_143025.csv` uses local time. Save first to include draft edits. Use **Table Data → Import & Export → Export Study Queue** for just the queued cards in the saved deck.

Use **Table Data → Library** for **Rename**, **Duplicate Deck**, **Clear View** and **Delete**. Duplicate opens an independent saved copy including the original draft. The original retains its own draft. Clear View closes the deck. Delete removes the deck and draft. Local recordings remain subject to the same matching and attachment rules.

## Learning history

Mastery, Study Tracking and the Study Queue belong to each deck. Renaming keeps them. Duplicates and new imports start fresh. Switching decks and reopening the app preserve queued cards until you remove them or clear the queue. A deleted card is hidden from the queue and can return on Undo.

**Table → System → Progress Backup & Restore** exports one JSON file for all decks, including queues, unassigned records and history from deleted decks. The file contains no vocabulary data. Keep a CSV copy of each deck too. To restore, open the destination deck, choose the file, choose the source and preview the merge or replacement. A replacement overwrites that deck's progress and queue. Merge retains higher mastery, larger counts, earliest and latest study dates and the combined queue.

When upgrading, only IDs unique to one existing deck are mapped automatically. For shared or missing IDs, open the desired deck and go to **System → Review Legacy Progress**. Choose **Unassigned**, select matching IDs, preview and confirm the merge. Unmatched IDs remain available for later. Older progress JSON uses the same selection flow. You can also recover the retained history of a deleted deck from this section.

## Import a vocabulary deck

Choose **Import CSV** and select a UTF-8 file. ProLingo stores a copy in this browser. It never overwrites the original file. For a name collision, the suggested name creates a separate deck. Choose **Review replacing** only to replace the existing deck and its draft. Replacement preserves the deck's learning history and queue by vocabulary ID.

Download the [simple deck](examples/table-simple.csv) or [complete deck](examples/table-complete.csv). Use the following column order.

```csv
VOCAB_ID,NO,WORDS,PART OF SPEECH,MEANING,INFO,EN,IDN,EXP1_EN,EXP1_IDN,EXP2_EN,EXP2_IDN,EXP3_EN,EXP3_IDN,EXP4_EN,EXP4_IDN,EXP5_EN,EXP5_IDN
```

- **WORDS** is the English vocabulary entry. Rows without a word are skipped. Supply a stable, distinct **VOCAB_ID**, a distinct positive **NO**, and the Indonesian **MEANING**. Older flat CSV can infer IDs and numbers. Keep explicit values for new decks, especially for audio, progress and layer joins.
- **PART OF SPEECH** and **INFO** are optional. **EN** and **IDN** form the main sentence pair. **EXP1_EN/EXP1_IDN** through **EXP5_EN/EXP5_IDN** are up to five additional pairs. Keep empty cells for unused columns.
- UTF-8 comma-separated CSV is recommended. The importer also detects tab- and semicolon-separated files and accepts `.csv`, `.tsv` and `.txt`. Quote a value that contains a delimiter, line break or quote. Write an internal quote twice. Retain the sample header to distinguish the Indonesian word gloss from the sentence translation.

## Source Manager

Use **Table Data → Import & Export → Load Full Pack** to choose the source files together, or load MAIN first and then each optional layer. Keep the role names in the filenames for automatic detection. MAIN supplies the vocabulary, gloss, **VOCAB_ID** and **NO**. SENTENCE replaces the existing main sentence pair for matching IDs. EXP1–EXP5 supply the corresponding extra pairs. Layers join by **VOCAB_ID**, can cover a subset of MAIN, and cannot introduce new vocabulary.

| File | Header and purpose |
| --- | --- |
| [GUIDE_MAIN.csv](examples/GUIDE_MAIN.csv) | `VOCAB_ID,NO,WORDS,PART OF SPEECH,MEANING,INFO,EN,IDN`. EN and IDN can be blank when SENTENCE supplies them. |
| [GUIDE_SENTENCE.csv](examples/GUIDE_SENTENCE.csv) | `VOCAB_ID,EN,IDN`. Main sentence and translation. |
| [EXP1](examples/GUIDE_EXP1.csv), [EXP2](examples/GUIDE_EXP2.csv), [EXP3](examples/GUIDE_EXP3.csv), [EXP4](examples/GUIDE_EXP4.csv), [EXP5](examples/GUIDE_EXP5.csv) | `VOCAB_ID,EN,IDN`. Individual paired example layers. |

Resolve duplicate IDs in a layer or MAIN before loading the pack. An orphan ID exists only in the layer. A missing ID is a MAIN row without an entry in the layer. **Save Changes** updates all affected layers together. **Export CSV** produces a flat copy. Use **Export saved layer** for an individual source.

![Table data format guide](images/table-data-format.jpg)
