import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parseJson } from "@/lib/json";
import type { CitedSource } from "@/lib/assistant";
import { resolveFlag } from "@/app/actions/admin";
import { Card, EmptyState, StatusBadge, btn, formatDate } from "@/components/ui";
import { Markdown } from "@/components/markdown";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "AI answers & source issues" };

export default async function AnswersAdmin() {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const [flagged, weak, unavailable] = await Promise.all([
    db.message.findMany({ where: { flagged: true }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.message.findMany({ where: { role: "assistant", mode: "RETRIEVAL_ONLY" }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, createdAt: true, content: true } }),
    db.message.count({ where: { role: "assistant", sources: "[]" } }),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">AI answers &amp; source issues</h1>
      <p className="text-sm text-muted">Answers reported by students, and answers without sources (a sign of gaps in the knowledge base). Questions are shown without user identity.</p>
      <p className="text-sm">Answers with no matching source: <strong>{unavailable}</strong> · Retrieval-only answers (recent): <strong>{weak.length}</strong></p>
      {flagged.length === 0 ? (
        <EmptyState title="No reported answers" />
      ) : (
        <ul className="space-y-4">
          {flagged.map((m) => {
            const sources = parseJson<CitedSource[]>(m.sources, []);
            return (
              <li key={m.id}>
                <Card>
                  <p className="text-xs text-muted">{formatDate(m.createdAt)} · {m.flagReason}</p>
                  <div className="mt-3 max-h-72 overflow-auto rounded-xl bg-paper p-4"><Markdown text={m.content} /></div>
                  <div className="mt-3 flex flex-wrap gap-2">{sources.map((s) => <span key={s.id} className="flex items-center gap-1 text-xs">{s.id} {s.title} <StatusBadge status={s.verificationStatus} /></span>)}</div>
                  <form action={resolveFlag} className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input type="hidden" name="id" value={m.id} />
                    <label htmlFor={`n-${m.id}`} className="sr-only">Resolution note</label>
                    <input id={`n-${m.id}`} name="note" className="field" placeholder="What was fixed (e.g. guide updated)?" />
                    <button className={btn.small}>Mark resolved</button>
                  </form>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
