# Full Book backup, restore and rollback

1. In **Book Data → Backup & Restore**, select **Download Book backup**. Saved Book playback preferences are included by default. Clear the checkbox when you want a content and recording backup without those settings.
2. To restore, choose a full Book backup ZIP and review the counts. Finish unsaved Book edits, including in other tabs. Select **Download current-library backup**, save the ZIP, then reselect it using **Verify saved current-library backup**. This safety file includes saved Book playback preferences.
3. Confirm **Restore and replace Book library**. ProLingo stages and verifies the candidate before switching. If Book data or preferences change after your safety ZIP was made, download and verify a fresh one.
4. To switch back, choose **Review previous library** and verify a fresh safety ZIP of the current library. Confirm the switch. The displaced library retains its newer edits and becomes the previous library.

Keep independent copies of the ZIPs. The current single-file limits are 128 MiB total, 64 MiB per audio entry, 4 MiB for the manifest, and 2,048 ZIP entries. The browser also needs free space for both libraries during restore. Table and Legacy data stay outside the Book ZIP. Browser voice availability is checked again on the device that restores it.
