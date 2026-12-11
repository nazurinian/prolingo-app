# Table data

## Import a vocabulary deck

1. Open **Table → Data → Import CSV** and choose a UTF-8 file. Use a new file basename when you want a separate saved deck. A flat import saves under that basename and can replace the saved entry with the same name.
2. Check the vocabulary rows and translation fields. Use **Export Copy** or the source save controls to keep an independent copy.

Download the [simple deck](examples/table-simple.csv) or [complete deck](examples/table-complete.csv). The canonical header is:

```csv
VOCAB_ID,NO,WORDS,PART OF SPEECH,MEANING,INFO,EN,IDN,EXP1_EN,EXP1_IDN,EXP2_EN,EXP2_IDN,EXP3_EN,EXP3_IDN,EXP4_EN,EXP4_IDN,EXP5_EN,EXP5_IDN
```

- **WORDS** is the English vocabulary entry. Rows without a word are skipped. Supply a stable, distinct **VOCAB_ID**, a distinct positive **NO**, and the Indonesian **MEANING**. Older flat CSV can infer IDs and numbers. Keep explicit values for new decks, especially for audio, progress and layer joins.
- **PART OF SPEECH** and **INFO** are optional. **EN** and **IDN** form the main sentence pair. **EXP1_EN/EXP1_IDN** through **EXP5_EN/EXP5_IDN** are up to five additional pairs. Keep empty cells for unused columns.
- UTF-8 comma-separated CSV is recommended. The importer also detects tab- and semicolon-separated files and accepts `.csv`, `.tsv` and `.txt`. Quote a value that contains a delimiter, line break or quote. Write an internal quote twice. Retain the sample header to distinguish the Indonesian word gloss from the sentence translation.

## Source Manager

Use **Load Full Pack (Auto)** to choose the source files together, or load MAIN first and then each optional layer. Keep the role names in the filenames for automatic detection. MAIN supplies the vocabulary, gloss, **VOCAB_ID** and **NO**. SENTENCE replaces the existing main sentence pair for matching IDs. EXP1–EXP5 supply the corresponding extra pairs. Layers join by **VOCAB_ID**, can cover a subset of MAIN, and cannot introduce new vocabulary.

| File | Header and purpose |
| --- | --- |
| [GUIDE_MAIN.csv](examples/GUIDE_MAIN.csv) | `VOCAB_ID,NO,WORDS,PART OF SPEECH,MEANING,INFO,EN,IDN`. EN and IDN can be blank when SENTENCE supplies them. |
| [GUIDE_SENTENCE.csv](examples/GUIDE_SENTENCE.csv) | `VOCAB_ID,EN,IDN`. Main sentence and translation. |
| [EXP1](examples/GUIDE_EXP1.csv), [EXP2](examples/GUIDE_EXP2.csv), [EXP3](examples/GUIDE_EXP3.csv), [EXP4](examples/GUIDE_EXP4.csv), [EXP5](examples/GUIDE_EXP5.csv) | `VOCAB_ID,EN,IDN`. Individual paired example layers. |

Resolve duplicate IDs in a layer or MAIN before loading the pack. An orphan ID exists only in the layer. A missing ID is a MAIN row without an entry in the layer. **Export Merged CSV** produces a flat deck.

![Table data format guide](images/table-data-format.jpg)
