import "server-only";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "./db";

/** Private storage, outside public/: files are never served, only read by the analysis step. */
export const CHAT_DOCUMENT_DIR = path.join(process.cwd(), "storage", "chat-documents");

/** Account deletion: removes all of a user's stored chat documents from disk (rows cascade). */
export async function removeChatDocumentFiles(userId: string): Promise<void> {
  const docs = await db.chatDocument.findMany({ where: { userId }, select: { storedName: true } });
  for (const d of docs) await unlink(path.join(CHAT_DOCUMENT_DIR, d.storedName)).catch(() => undefined);
}
