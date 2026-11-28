"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser, rateLimit } from "@/lib/auth";
import { answerQuestion } from "@/lib/assistant";

export async function ask(formData: FormData): Promise<void> {
  const user = await requireUser();
  const question = String(formData.get("question") ?? "").trim().slice(0, 2000);
  let conversationId = String(formData.get("conversationId") ?? "") || null;
  if (!question) redirect(conversationId ? `/assistant?c=${conversationId}` : "/assistant");
  if (!rateLimit(`ask:${user.id}`, 30, 60 * 60 * 1000)) redirect(`/assistant?${conversationId ? `c=${conversationId}&` : ""}error=rate`);

  if (conversationId) {
    const owned = await db.conversation.findFirst({ where: { id: conversationId, userId: user.id } });
    if (!owned) conversationId = null;
  }
  if (!conversationId) {
    const c = await db.conversation.create({ data: { userId: user.id, title: question.slice(0, 80) } });
    conversationId = c.id;
  }
  const history = await db.message.findMany({ where: { conversationId }, orderBy: { createdAt: "asc" }, select: { role: true, content: true } });
  await db.message.create({ data: { conversationId, role: "user", content: question } });
  const reply = await answerQuestion(
    user.id,
    question,
    history.map((h) => ({ role: h.role === "assistant" ? "assistant" : "user", content: h.content })),
  );
  await db.message.create({
    data: {
      conversationId,
      role: "assistant",
      content: reply.notice ? `> ${reply.notice}\n\n${reply.content}` : reply.content,
      sources: JSON.stringify(reply.sources),
      mode: reply.mode,
    },
  });
  revalidatePath("/assistant");
  redirect(`/assistant?c=${conversationId}#latest`);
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
