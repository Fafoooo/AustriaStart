"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getCurrentUser, requireUser, rateLimit } from "@/lib/auth";
import { answerQuestion, type CitedSource } from "@/lib/assistant";

const ASK_LIMIT_PER_HOUR = 30;

type AskOutcome =
  | { ok: true; conversationId: string; messageId: string; content: string; sources: CitedSource[]; mode: string }
  | { ok: false; conversationId: string | null; error: "empty" | "rate" };

/** Shared by the /assistant page and the floating widget: same quota, ownership check and storage. */
async function runAsk(userId: string, rawQuestion: string, rawConversationId: string | null): Promise<AskOutcome> {
  const question = rawQuestion.trim().slice(0, 2000);
  let conversationId = rawConversationId || null;
  if (!question) return { ok: false, conversationId, error: "empty" };
  if (!rateLimit(`ask:${userId}`, ASK_LIMIT_PER_HOUR, 60 * 60 * 1000)) return { ok: false, conversationId, error: "rate" };

  if (conversationId) {
    const owned = await db.conversation.findFirst({ where: { id: conversationId, userId } });
    if (!owned) conversationId = null;
  }
  if (!conversationId) {
    const c = await db.conversation.create({ data: { userId, title: question.slice(0, 80) } });
    conversationId = c.id;
  }
  const history = await db.message.findMany({ where: { conversationId }, orderBy: { createdAt: "asc" }, select: { role: true, content: true } });
  await db.message.create({ data: { conversationId, role: "user", content: question } });
  const reply = await answerQuestion(
    userId,
    question,
    history.map((h) => ({ role: h.role === "assistant" ? "assistant" : "user", content: h.content })),
  );
  const content = reply.notice ? `> ${reply.notice}

${reply.content}` : reply.content;
  const msg = await db.message.create({
    data: { conversationId, role: "assistant", content, sources: JSON.stringify(reply.sources), mode: reply.mode },
  });
  return { ok: true, conversationId, messageId: msg.id, content, sources: reply.sources, mode: reply.mode };
}

export async function ask(formData: FormData): Promise<void> {
  const user = await requireUser();
  const out = await runAsk(user.id, String(formData.get("question") ?? ""), String(formData.get("conversationId") ?? "") || null);
  if (!out.ok) {
    const c = out.conversationId;
    if (out.error === "empty") redirect(c ? `/assistant?c=${c}` : "/assistant");
    redirect(`/assistant?${c ? `c=${c}&` : ""}error=rate`);
  }
  revalidatePath("/assistant");
  redirect(`/assistant?c=${out.conversationId}#latest`);
}

export type WidgetAskResult =
  | { ok: true; conversationId: string; messageId: string; content: string; sources: CitedSource[]; mode: string }
  | { ok: false; error: "signin" | "verify" | "empty" | "rate" | "failed"; conversationId?: string | null };

/** Floating assistant: returns the answer as data instead of redirecting. */
export async function askWidget(question: string, conversationId: string | null): Promise<WidgetAskResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "signin" };
  if (!user.emailVerifiedAt) return { ok: false, error: "verify" };
  if (typeof question !== "string" || (conversationId !== null && typeof conversationId !== "string")) return { ok: false, error: "empty" };
  try {
    const out = await runAsk(user.id, question, conversationId);
    if (!out.ok) return { ok: false, error: out.error, conversationId: out.conversationId };
    revalidatePath("/assistant");
    return out;
  } catch {
    return { ok: false, error: "failed", conversationId };
  }
}

export async function flagMessage(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const reason = String(formData.get("reason") ?? "Reported by user").slice(0, 300);
  const msg = await db.message.findFirst({ where: { id, conversation: { userId: user.id } } });
  if (!msg) return;
  await db.message.update({ where: { id }, data: { flagged: true, flagReason: reason } });
  revalidatePath("/assistant");
}

export async function deleteConversation(formData: FormData): Promise<void> {
  const user = await requireUser();
  await db.conversation.deleteMany({ where: { id: String(formData.get("id") ?? ""), userId: user.id } });
  redirect("/assistant");
}
