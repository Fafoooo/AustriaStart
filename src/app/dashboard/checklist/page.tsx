import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2, Circle, ExternalLink, RefreshCw } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseJson } from "@/lib/json";
import { regenerateChecklist, toggleTask, saveTaskNote } from "@/app/actions/student";
import { Card, EmptyState, KIND_META, btn, formatDate } from "@/components/ui";
import { Meter } from "@/components/charts";

export const metadata: Metadata = { title: "My checklist" };

const PRIORITY: Record<string, string> = { HIGH: "text-danger", MEDIUM: "text-warn", LOW: "text-muted" };

export default async function ChecklistPage() {
  const user = await requireUser();
  const tasks = await db.checklistTask.findMany({ where: { userId: user.id } });
  const order = { HIGH: 0, MEDIUM: 1, LOW: 2 } as Record<string, number>;
  tasks.sort((a, b) => (a.status === b.status ? order[a.priority] - order[b.priority] || (a.dueDate?.getTime() ?? 9e15) - (b.dueDate?.getTime() ?? 9e15) : a.status === "OPEN" ? -1 : 1));
  const done = tasks.filter((t) => t.status === "DONE").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">My checklist</h1>
          <p className="mt-1 text-sm text-muted">Generated from your profile. Update your profile and regenerate when your situation changes.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/profile" className={btn.small}>Update my information</Link>
          <form action={regenerateChecklist}><button className={btn.small}><RefreshCw size={14} aria-hidden /> Regenerate</button></form>
        </div>
      </div>
      <Meter value={done} max={tasks.length} label={`${done} of ${tasks.length} completed`} />

      {tasks.length === 0 ? (
        <EmptyState title="No tasks yet" action={{ href: "/onboarding", label: "Complete your profile" }} />
      ) : (
        <ul className="space-y-3">
          {tasks.map((t) => {
            const meta = t.deadlineKind ? KIND_META[t.deadlineKind as keyof typeof KIND_META] : null;
            const docs = parseJson<string[]>(t.documentSlugs, []);
            const isDone = t.status === "DONE";
            return (
              <li key={t.id}>
                <Card className={isDone ? "opacity-70" : ""}>
                  <div className="flex gap-3">
                    <form action={toggleTask}>
                      <input type="hidden" name="id" value={t.id} />
                      <button aria-label={isDone ? `Reopen: ${t.title}` : `Mark done: ${t.title}`} className="mt-0.5 text-ok">
                        {isDone ? <CheckCircle2 size={24} aria-hidden /> : <Circle size={24} className="text-muted" aria-hidden />}
                      </button>
                    </form>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className={`font-sans text-base font-semibold ${isDone ? "line-through" : ""}`}>{t.title}</h2>
                        <span className={`text-xs font-bold uppercase ${PRIORITY[t.priority]}`}>{t.priority.toLowerCase()} priority</span>
                      </div>
                      <p className="mt-1 text-sm text-muted">{t.description}</p>
                      {meta && t.deadlineText && (
                        <div className={`mt-3 rounded-xl border p-3 text-sm ${meta.cls}`}>
                          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide"><meta.Icon size={13} aria-hidden /> {meta.label}</p>
                          <p className="mt-1 text-ink/85">{t.deadlineText}</p>
                          {t.dueDate && <p className="mt-1 font-semibold text-ink">Your date: {formatDate(t.dueDate)}</p>}
                        </div>
                      )}
                      {!t.deadlineText && <p className="mt-2 text-xs text-muted">No verified deadline recorded for this task.</p>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {t.guideSlug && <Link href={`/guides/${t.guideSlug}`} className={btn.small}>Open guide</Link>}
                        {docs.map((d) => (
                          <Link key={d} href={`/documents/${d}`} className={btn.small}>{d.replace(/-/g, " ")}</Link>
                        ))}
                        {t.sourceUrl && (
                          <a href={t.sourceUrl} target="_blank" rel="noopener noreferrer" className={btn.small}>Official source <ExternalLink size={12} aria-hidden /></a>
                        )}
                      </div>
                      <details className="mt-3">
                        <summary className="cursor-pointer text-xs font-semibold text-muted">{t.notes ? "Your note" : "Add a note"}</summary>
                        <form action={saveTaskNote} className="mt-2 flex flex-col gap-2 sm:flex-row">
                          <input type="hidden" name="id" value={t.id} />
                          <label htmlFor={`note-${t.id}`} className="sr-only">Note</label>
                          <textarea id={`note-${t.id}`} name="notes" defaultValue={t.notes ?? ""} rows={2} maxLength={2000} className="field" />
                          <button className={`${btn.small} self-start`}>Save</button>
                        </form>
                      </details>
                      {isDone && t.completedAt && <p className="mt-2 text-xs text-ok">Completed {formatDate(t.completedAt)}</p>}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
