# Book data

## Demo Workspaces

On the empty Book page or in **Book Data → Library → Create Demo Workspaces**, choose **Paragraph** for *A Morning by the River*, **Conversation** for *At the Information Desk* or **Mixed** for *A Journey to London*. **Create All Demos** adds all three together. Each is an editable Workspace with English and Indonesian text. Repeating a demo creates a separate copy with a numbered name.

## JSON transfer

In **Book Data → JSON Transfer**, choose a UTF-8 `.json` file up to 16 MiB. Review the number of Workspaces and Collections, choose a destination and select **Import as new copy**. Names can repeat, and fresh local identities keep the copies independent. Use the scope controls on the same page to export Workspace, Custom Collection, Root or Full Library JSON.

| Workspace | Small example | Complete example |
| --- | --- | --- |
| Paragraph | [One Section](examples/book-paragraph-simple.json) | [Multiple Cards and bilingual Sentences](examples/book-paragraph-complete.json) |
| Conversation | [Two speaker Turns](examples/book-conversation-simple.json) | [Recurring speakers across Cards](examples/book-conversation-complete.json) |
| Mixed | [Paragraph and Conversation Cards](examples/book-mixed-simple.json) | [Multiple Cards with both Unit types](examples/book-mixed-complete.json) |

A Workspace is a `document` in the file. Cards are `blocks`, Sections and Turns are `contentUnits`, and Sentences are `segments`. Paragraph Cards use Section Units with `kind: "paragraph"`. Conversation Cards use `kind: "turn"`. A Mixed Workspace can contain either Card type. English goes in `text` and Indonesian goes in `meaning`. When translating existing content, keep each sentence paired with its own translation.

When editing a template, keep `packageType: "prolingo-text-pack"`, `packageVersion: 1`, `textSchemaVersion: 2`, `audioBinaryIncluded: false`, a nonempty `packageId`, and `editorModel: "structured-v1"`. Keep the one standalone document, empty `collections`, and `scope.rootId` matching the document ID. Retain the IDs, UIDs, order, timestamps, parent references and empty `audioVariants` in the template. For additional items, use unique IDs and globally unique typed UIDs, and reference existing parents. A Conversation speaker appears once in the Workspace speaker registry. A Turn's `speakerId` and its Sentences' `metadata.speakerIdentityV1` link to that entry. A name change should stay consistent wherever that speaker appears.

In **Book Data → Information**, check the active V2 library counts and whether a previous library is available. Recording bindings count stored references. Book audio bytes sum stored blobs, and record bytes measure the UTF-8 serialization. Browser usage and quota estimates cover the whole site. Use **Backup & Restore** to verify an archive.

![Book Database Information and template guide](images/book-data-information.jpg)
