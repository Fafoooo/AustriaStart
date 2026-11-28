"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarPlus, CheckCircle2, FileText, ListPlus, Trash2 } from "lucide-react";
import { addDocumentTask, deleteChatDocument } from "@/app/actions/documents";
import { buildIcs, type DocumentAnalysis } from "@/lib/documents-core";

export type ChatDoc = { documentId: string | null; filename: string; analysis: DocumentAnalysis; isDemo: boolean; mode: "AI" | "DEMO" };

/** The assistant's explanation of an attached document, with "add to tasks" and "add to calendar". */
export function DocumentCard({ doc, onNavigate }: { doc: ChatDoc; onNavigate?: () => void }) {
  const a = doc.analysis;
  const [taskOpen, setTaskOpen] = useState(false);
  const [title, setTitle] = useState(a.requiredActions[0] ?? a.documentType);
  const [date, setDate] = useState(a.deadline?.date ?? "");
  const [taskState, setTaskState] = useState<"idle" | "added" | string>("idle");
  const [deleted, setDeleted] = useState(false);
  const [pending, start] = useTransition();

  const downloadIcs = () => {
    if (!date) return;
    const ics = buildIcs({
      uid: `${doc.documentId ?? "doc"}-${date}`,
      title: `${title} (${a.documentType})`,
      date,
      description: [a.summary, ...a.requiredActions.map((x) => `- ${x}`), a.deadline ? `Deadline in the document: "${a.deadline.quote}"` : ""].filter(Boolean).join("\n"),
    });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `deadline-${date}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3" data-testid="document-card">
      <div className="flex items-start gap-2">
        <FileText size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{a.documentType}</p>
          <p className="text-xs text-muted">
            {a.sender ? `${a.sender} · ` : ""}
            {doc.filename}
          </p>
        </div>
      </div>
      {(doc.isDemo || doc.mode === "DEMO") && (
        <p className="rounded-lg bg-demo-soft px-2 py-1 text-xs font-semibold text-demo">
          DEMO DATA{doc.mode === "DEMO" ? " · prepared explanation (AI not configured)" : " · fictional letter"}
        </p>
      )}
      <p>{a.summary}</p>
      {a.requiredActions.length > 0 && (
        <div>
          <p className="text-xs font-bold text-muted">What you need to do</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{a.requiredActions.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
      <div className={`rounded-xl p-2.5 ${a.deadline ? "bg-warn-soft" : "bg-surface-2"}`}>
        <p className="text-xs font-bold text-muted">Deadline</p>
        {a.deadline ? (
          <>
            <p className="font-semibold text-warn">{new Date(`${a.deadline.date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p>
            <p className="mt-0.5 text-xs italic">“{a.deadline.quote}”</p>
          </>
        ) : (
          <p className="text-sm">No explicit deadline in the document.</p>
        )}
      </div>
      {a.nextSteps.length > 0 && (
        <div>
          <p className="text-xs font-bold text-muted">Next steps</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">{a.nextSteps.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </div>
      )}
      {a.relatedGuideSlug && (
        <Link href={`/guides/${a.relatedGuideSlug}`} onClick={onNavigate} className="inline-block text-sm font-semibold text-legal underline">
          Read the guide for this
        </Link>
      )}

      {taskState === "added" ? (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-ok" role="status">
          <CheckCircle2 size={16} aria-hidden /> Added to your tasks.{" "}
          <Link href="/dashboard/checklist" onClick={onNavigate} className="underline">Open my tasks</Link>
        </p>
      ) : taskOpen ? (
        <form
          className="space-y-2 rounded-xl border border-line p-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!doc.documentId) return;
            start(async () => {
              const res = await addDocumentTask(doc.documentId!, title, date || null);
              setTaskState(res.ok ? "added" : (res.error ?? "Could not add the task."));
              if (res.ok) setTaskOpen(false);
            });
          }}
        >
          <p className="text-xs text-muted">Check the title and date against the original document before saving.</p>
          <label className="block text-xs font-semibold" htmlFor={`task-title-${doc.documentId}`}>Task</label>
          <input id={`task-title-${doc.documentId}`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="field !py-1.5 text-sm" />
          <label className="block text-xs font-semibold" htmlFor={`task-date-${doc.documentId}`}>Date (optional)</label>
          <input id={`task-date-${doc.documentId}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field !py-1.5 text-sm" />
          <div className="flex gap-2">
            <button type="submit" disabled={pending || !title.trim()} className="rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink disabled:opacity-50">Save task</button>
            <button type="button" onClick={() => setTaskOpen(false)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">Cancel</button>
          </div>
          {taskState !== "idle" && <p role="alert" className="text-xs text-danger">{taskState}</p>}
        </form>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-line pt-2.5">
        {taskState !== "added" && !taskOpen && doc.documentId && !deleted && (
          <button type="button" onClick={() => setTaskOpen(true)} className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:opacity-90">
            <ListPlus size={14} aria-hidden /> Add to my tasks
          </button>
        )}
        <button
          type="button"
          onClick={downloadIcs}
          disabled={!date}
          title={date ? "Download a calendar file (.ics)" : "No date to add"}
          className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs font-semibold hover:bg-surface-2 disabled:opacity-40"
        >
          <CalendarPlus size={14} aria-hidden /> Add to calendar
        </button>
        {doc.documentId && !deleted && (
          <button
            type="button"
            onClick={() => start(async () => setDeleted((await deleteChatDocument(doc.documentId!)).ok))}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-xs text-muted hover:text-danger"
          >
            <Trash2 size={13} aria-hidden /> Delete file
          </button>
        )}
        {deleted && <span className="ml-auto text-xs text-muted">File deleted.</span>}
      </div>
      <p className="text-[11px] text-muted">Information, not legal advice. Check the original document.</p>
    </div>
  );
}
