import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ExternalLink, Flag, Plus, Trash2 } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiEnabled } from "@/lib/config";
import { parseJson } from "@/lib/json";
import type { CitedSource } from "@/lib/assistant";
import { ask, flagMessage, deleteConversation } from "@/app/actions/assistant";
import { Container, Notice, StatusBadge, btn } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { SubmitButton } from "@/components/submit-button";

export const metadata: Metadata = { title: "AI administrative assistant" };

const EXAMPLES = [
  "I am an international student in Klagenfurt. What should I do after arriving?",
  "How can I renew my student residence permit?",
  "Can I get a tax refund if I work part-time?",
  "How many ECTS do I need?",
  "Can I work remotely for a foreign company while living in Austria?",
  "Where can I register my address?",
  "What financial benefits might I be eligible for?",
];

export default async function AssistantPage(props: PageProps<"/assistant">) {
  const user = await getCurrentUser();
  const sp = await props.searchParams;
  const prefill = typeof sp.q === "string" ? sp.q.slice(0, 500) : "";
  if (!user) redirect(`/login`);
  if (!user.emailVerifiedAt) redirect("/verify");

  const conversations = await db.conversation.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 });
  const activeId = typeof sp.c === "string" ? sp.c : null;
  const active = activeId ? await db.conversation.findFirst({ where: { id: activeId, userId: user.id }, include: { messages: { orderBy: { createdAt: "asc" } } } }) : null;
  const ai = aiEnabled();

  return (
    <Container className="grid gap-6 py-8 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="min-w-0 space-y-3">
        <Link href="/assistant" className={`${btn.secondary} w-full`}><Plus size={16} aria-hidden /> New question</Link>
        <nav aria-label="Conversations" className="space-y-1">
          {conversations.map((c) => (
            <Link key={c.id} href={`/assistant?c=${c.id}`} className={`block truncate rounded-lg px-3 py-2 text-sm ${c.id === activeId ? "bg-surface font-semibold" : "text-muted hover:bg-surface"}`}>
              {c.title}
            </Link>
          ))}
        </nav>
      </aside>

      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">Administrative assistant</h1>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${ai ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn"}`}>
            {ai ? "AI answers with official sources" : "Retrieval-only mode (no AI key configured)"}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted">Answers use AustriaStart’s verified knowledge base and your profile. Information, not legal advice.</p>
        {sp.error === "rate" && <div className="mt-4"><Notice>You’ve asked a lot of questions in the last hour. Please try again later.</Notice></div>}

        <div className="mt-6 space-y-5">
          {!active && (
            <div className="rounded-2xl border border-line bg-surface p-6">
              <p className="font-semibold">Try asking</p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {EXAMPLES.map((e) => (
                  <li key={e}>
                    <Link href={`/assistant?q=${encodeURIComponent(e)}`} className="block rounded-full border border-line px-3 py-1.5 text-sm hover:bg-surface-2">{e}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {active?.messages.map((m, idx) => {
            const isLast = idx === active.messages.length - 1;
            if (m.role === "user")
              return (
                <p key={m.id} className="ml-auto w-fit max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-sm bg-ink px-4 py-3 text-paper">{m.content}</p>
              );
            const sources = parseJson<CitedSource[]>(m.sources, []);
            return (
              <article key={m.id} id={isLast ? "latest" : undefined} className="max-w-full scroll-mt-24 rounded-2xl rounded-bl-sm border border-line bg-surface p-5">
                {m.mode === "RETRIEVAL_ONLY" && <p className="mb-3 text-xs font-bold uppercase tracking-wide text-warn">Retrieval-only answer — matching verified content</p>}
                <Markdown text={m.content} citeHref={(id) => (sources.some((s) => s.id === id) ? `#src-${m.id}-${id}` : null)} />
                {sources.length > 0 && (
                  <div className="mt-5 border-t border-line pt-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">Official sources</p>
                    <ol className="mt-2 space-y-2.5">
                      {sources.map((s) => (
                        <li key={s.id} id={`src-${m.id}-${s.id}`} className="flex gap-3 text-sm">
                          <span className="mt-0.5 h-fit rounded bg-legal-soft px-1.5 text-[11px] font-bold text-legal">{s.id}</span>
                          <div className="min-w-0">
                            <Link href={s.internalUrl} className="font-semibold hover:underline">{s.title}</Link>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                              <StatusBadge status={s.verificationStatus} />
                              <span>{s.publisher}</span>
                              {s.lastChecked && <span>checked {s.lastChecked}</span>}
                              {s.url && (
                                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 break-all font-semibold text-legal underline">
                                  official page <ExternalLink size={11} aria-hidden />
                                </a>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                <div className="mt-4 flex justify-end">
                  {m.flagged ? (
                    <span className="text-xs text-muted">Reported for review — thank you.</span>
                  ) : (
                    <form action={flagMessage} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="reason" value="User reported a problem with this answer" />
                      <button className={btn.ghost}><Flag size={13} aria-hidden /> Report a problem</button>
                    </form>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <form action={ask} className="sticky bottom-4 mt-6 rounded-2xl border border-line bg-surface p-3 shadow-lg">
          {active && <input type="hidden" name="conversationId" value={active.id} />}
          <label htmlFor="question" className="sr-only">Your question</label>
          <textarea id="question" name="question" required maxLength={2000} rows={2} defaultValue={prefill} placeholder="Ask about permits, registration, ECTS, work, taxes, benefits…" className="w-full resize-none bg-transparent px-2 py-1.5 text-[0.95rem] outline-none" />
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-xs text-muted">Don’t share passport numbers or other ID numbers.</p>
            <SubmitButton className={btn.primary} pendingText="Checking sources…">Ask</SubmitButton>
          </div>
        </form>
        {active && (
          <form action={deleteConversation} className="mt-3 text-right">
            <input type="hidden" name="id" value={active.id} />
            <button className={btn.ghost}><Trash2 size={13} aria-hidden /> Delete conversation</button>
          </form>
        )}
      </section>
    </Container>
  );
}
