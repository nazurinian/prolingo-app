# Create learning material with AI

Use a tool of your choice and inspect its output before loading it into ProLingo. Share material you are allowed to upload and remove private information from the source.

- [Table vocabulary CSV prompt](prompts/table-csv.txt). Fill in the topic, level and row count. Save the plain output as UTF-8 `.csv`, with its header and a unique deck filename.
- [Book Workspace prompt](prompts/book-workspace.txt). Attach the matching [Paragraph, Conversation or Mixed JSON example](book-data.md). For a first use, ask the AI to keep the example structure and replace the lesson text. Save only the JSON as UTF-8 `.json`.
- [Conversation from page photos prompt](prompts/book-photo-conversation.txt). Photograph the page in order, with each speaker label and line visible. Attach the [Conversation template](examples/book-conversation-simple.json) and ask for a transcription first. Check quoted text, speakers, line order and unreadable sections against the page. Approve a corrected transcript before asking for structured JSON. In **Book Data → JSON Transfer**, review and import a copy, then inspect the Cards, Turns and translations.

![Synthetic conversation page used for the transcription example](images/synthetic-conversation-page.jpg)

Remove Markdown fences and explanations from saved files. Use the examples as the format reference when asking the AI to repair a validation error. Check a small import first before creating a large deck or Book.
