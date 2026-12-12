# Troubleshooting

| What you see | What to check |
| --- | --- |
| Table row missing | Ensure `WORDS` is present, the header matches the template, and CSV quotes are paired. |
| Layer missing, orphan or duplicate rows | Load MAIN first or include it in the full pack. Compare normalized `VOCAB_ID` values and remove duplicate IDs within each file. |
| Book JSON will not preview | Remove Markdown fences. Check the package version, JSON syntax, and 16 MiB limit. Use the appropriate sample for the Workspace type. |
| Book reports a broken identity or scope | Check the Workspace root ID and unique IDs/UIDs. All Card, Unit and Sentence parent references must resolve. Check Turn and speaker registry references. |
| File was previewed but import is unavailable | If the library changed, select the file again and review the destination against the updated catalog. |
| Imported Book has no playable recordings | JSON brings content and reference metadata. Review compatibility and import matching Portable Audio, or configure voice and generate new recordings. |
| Saved voice unavailable | Check the selected system and installed or available voices. Review the target's fallback and recording profile. |
| Full restore rejects a backup | Choose the full Book ZIP, check browser space, and verify a current-library safety ZIP made with preferences included. A modified or incomplete archive is refused. |
| Book was interrupted during restore | Reopen Book and check the active library and previous-library review. Keep both saved ZIPs until you confirm the result. |
