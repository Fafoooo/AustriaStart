# Security self-review: voice input and documents in the assistant chat (2026-11-28)

- **Scope:** branch `chat-voice-docs`.
  - New files: `src/app/actions/documents.ts`, `src/lib/documents-core.ts`, `src/lib/chat-documents.ts`, `src/lib/demo-letters.ts`, `src/components/document-card.tsx`, `src/components/use-speech-input.ts`.
  - Changed: the `ChatDocument` model, the `Message.documentId` field, the assistant widget, account deletion, data export and `Permissions-Policy`.
- **Reviewer:** the implementing session, as a focused self-review. A full `security-auditor` review is still required before a public launch (CLAUDE.md rule 5).
- **Verdict:** APPROVED WITH FOLLOW-UPS for the demo.

## Findings

| # | Severity | Finding | Status |
|---|---|---|---|
| D1 | High | During implementation, helper functions that took a `userId` (`removeChatDocumentFiles`, `readChatDocument`) were exported from the `"use server"` file. Every export of such a file is callable from the browser, so anyone could have deleted or read another user's files. | **Fixed before commit.** They moved to `src/lib/chat-documents.ts` (`server-only`); the action file exports only the three actions. |
| D2 | Medium | Uploaded letters are personal data. The Gemini **free** tier may use them to improve Google products. | **Mitigated for the demo:** a warning in the attach panel, DEMO letters offered, and a README note. A paid tier or another provider is needed before real users. |
| D3 | Low | Deleting a document removes the file and its record but keeps the explanation text in the chat. | **Accepted.** The student can delete the conversation; the account deletion and export paths cover it. |
| D4 | Low | Voice input sends speech to the browser vendor's recognition service (Google or Apple). | **Mitigated:** the microphone starts only on click, a note is shown under the input, and `Permissions-Policy` allows `microphone=(self)` only. |

## Checked and fine
- **Authentication and ownership:**
  - Each action (`attachDocument`, `addDocumentTask`, `deleteChatDocument`) requires a signed-in user with a verified email.
  - Each action looks up the document with `{ id, userId }`.
  - A `conversationId` is used only if the conversation belongs to the user.
  - The e2e test checks that another student sees neither the document (export) nor the task (checklist).
- **Upload:**
  - The 5 MB limit is enforced in the action and by `serverActions.bodySizeLimit`.
  - The type is detected from magic bytes (PDF, JPEG, PNG), never from the client's MIME type or file name.
  - Files are stored under a random name in `storage/chat-documents/`, outside `public/`, and no route serves them.
  - The original filename is sanitised and used for display only.
  - Demo letters are chosen by an allow-listed key and generated on the server.
- **Quotas:** at most 20 stored documents per user, 10 uploads per hour and 10 AI explanations per hour.
- **Prompt injection:**
  - The system prompt marks the document as data, and no tools are configured.
  - The output is validated by a zod schema, then sanitised: markdown links, images and URLs are removed and the length is capped.
  - Only guide slugs we already have are kept.
  - A deadline is kept only if it is a valid calendar date with a quoted sentence from the document.
  - The card renders plain text; the stored message uses the existing safe markdown renderer.
- **Tasks:** the student confirms or edits the title and date before saving. The task is marked `deadlineKind: DOCUMENT`, shown as "From your document (check the original)".
- **Calendar file:** generated in the browser from the already-validated analysis, with escaped text and folded lines.
- **Account deletion and export:** deletion removes the files from disk (the rows cascade). The export includes document metadata and the explanation, but not the file.
- **Audit log:** entries contain IDs only, no content.
