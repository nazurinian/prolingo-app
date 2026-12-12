# ProLingo V6 Book ENV — Closing Corrections handoff

**GO for UI Freeze readiness in isolated Book ENV.** Owner Acceptance PASS 15/15 remains the accepted baseline. The Closing Audit and the Owner’s scope correction govern this batch.

Baseline `3a8bdc08016ca08fdd0f5ccab2037bc034c4bdc0`. Implementation `e9496981342f0906bf9d8db3293d585b4cb926ba`. Branch `test/text-v2-uat`.

## Corrections

- **Coverage and playback.** Classic Reader and the active Workspace card show the scope of their Split recording counts. Local uses the selected exact profiles. Browser shows recording coverage for the download profiles. Preset uses the saved recipe. Exact ready proofs can be reused within the active Book and audio coverage revision. A read in progress uses a stable, neutral Checking state. Preset readiness can use a proven Live path while Local inventory is pending or has failed. Preset revision and playback ownership checks still apply.
- **Download ownership.** Drafts and verified results belong to the Book and its connected session. Leaving Audio Control Center within the same Book keeps the operation available. Switching Books stops work that lost its approved scope, keeps already verified receipts, and exposes the stopped outcome and a fresh review path in the original Book. A preset already completed can be deselected when reviewing the remainder of a multi-preset batch.
- **Quick Audio and copy.** The Split / Full shortcut has its compact full-width frame and visible track. The toolbar work is confined to Quick Audio. Download drafts use a readable separator and correct batch pluralization. Settled nonempty composition shows the total and 100%.

## Verification

- **PASS** `node scripts/fixtures/book-qa/check-a41-c2-browser.mjs --closing-correction --no-screenshots`. Desktop and 360 px Edge verified exact Local versus download-profile counts, warm proof reuse, captured playback across system changes, a same-height Checking state after Refresh, and exact Live speech during an injected Local inventory failure. It also verified the Split / Full controls, draft scope after a Book round trip, the 100% total and the two-job interruption. One verified recording remained saved, the other was still missing, and a fresh review proposed only the remaining job after the completed preset was removed.
- **PASS** standard and gated Text UAT builds, scoped lint with zero new diagnostics, and `git diff --check`. Existing browser-data and bundle-size warnings remain. The earlier Owner acceptance and Final Batch evidence were reused. [Final Batch handoff](PROLINGO_V6_BOOK_ENV_FINAL_CORRECTION_HANDOFF.md)

The browser runs used a disposable library, fixture speech and an intercepted provider. Physical phone use and live-provider behaviour were outside this pass. Reloading starts a new session for unfinished downloads. The Owner retains UI Freeze and release authority.

## Minimal Owner spot-check

1. On the Owner’s Book, switch Browser → Local → Preset → Browser. Confirm the Reader and Workspace indicators identify their coverage scope and keep their vertical position. At phone width, check that the Quick Audio frame and track are legible and Split and Full still switch.
2. Make a download draft, open another Book, and return. Verify the exact configuration resumes. During one small approved download, leave the original Book and return. Confirm saved receipts remain and remaining work requires review.
