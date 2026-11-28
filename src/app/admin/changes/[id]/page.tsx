import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { parseJson } from "@/lib/json";
import type { ChangeAnalysis, DiffPart } from "@/lib/monitor";
import { reviewChange } from "@/app/actions/admin";
import { Card, DemoBanner, Notice, StatusBadge, btn, formatDate } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Review change" };

type Edit = { contentType: string; slug: string; field: string; newValue: string; rationale?: string };

export default async function ChangeDetail(props: PageProps<"/admin/changes/[id]">) {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const change = await db.detectedChange.findUnique({ where: { id }, include: { source: true } });
  if (!change) notFound();
  const [prev, next] = await Promise.all([
    change.previousSnapshotId ? db.sourceSnapshot.findUnique({ where: { id: change.previousSnapshotId } }) : null,
    db.sourceSnapshot.findUnique({ where: { id: change.newSnapshotId } }),
  ]);
  const diff = parseJson<DiffPart[]>(change.diff, []);
  const a = parseJson<ChangeAnalysis | null>(change.analysis, null);
  const edits = parseJson<Edit[]>(change.proposedEdits, []);
  const reviewed = change.status === "APPROVED" || change.status === "REJECTED";
  const linked = parseJson<{ type: string; slug: string }[]>(change.source.linkedContent, []);

  return (
    <div className="space-y-6">
      <Link href="/admin/changes" className="text-sm font-semibold text-muted hover:text-ink">← Detected changes</Link>
      <div>
        <h1 className="text-3xl font-semibold">{change.source.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {change.source.organization} · detected {formatDate(change.createdAt)} ·{" "}
          {change.source.isDemo ? <span className="break-all">{change.source.url}</span> : <a href={change.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all underline">{change.source.url} <ExternalLink size={12} aria-hidden /></a>}
        </p>
      </div>
      {change.isDemo && <DemoBanner>This is a simulated change on a simulated page. It was not detected on a real government or university website.</DemoBanner>}
      {sp.ok && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">Decision recorded: {String(sp.ok).toLowerCase().replace("_", " ")}.</p>}
      {typeof sp.error === "string" && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Previous version · {formatDate(prev?.fetchedAt)}</h2>
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-xs leading-relaxed">{prev?.text ?? "—"}</pre>
        </Card>
        <Card>
          <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">New version · {formatDate(next?.fetchedAt)}</h2>
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-xs leading-relaxed">{next?.text ?? "—"}</pre>
        </Card>
      </div>

      <Card>
        <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Differences ({change.significance})</h2>
        <ul className="mt-3 space-y-1.5 font-mono text-xs">
          {diff.map((d, i) => (
            <li key={i} className={`whitespace-pre-wrap rounded px-2 py-1 ${d.type === "added" ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger line-through decoration-1"}`}>
              {d.type === "added" ? "+ " : "− "}{d.text}
            </li>
          ))}
        </ul>
      </Card>

      {a && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">{change.analysisMode === "AI" ? "AI analysis" : "Heuristic analysis (no AI)"}</h2>
            <div className="flex items-center gap-2"><StatusBadge status={a.verificationStatus} /><span className="text-xs text-muted">confidence: {a.confidence.toLowerCase()}</span></div>
          </div>
          <p className="mt-3 text-sm">{a.summary}</p>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-semibold text-muted">Previous information</dt><dd className="mt-1 whitespace-pre-line">{a.previousInformation}</dd></div>
            <div><dt className="text-xs font-semibold text-muted">New information</dt><dd className="mt-1 whitespace-pre-line">{a.newInformation}</dd></div>
            <div><dt className="text-xs font-semibold text-muted">Change categories</dt><dd className="mt-1">{a.changeCategories.join(", ") || "—"}</dd></div>
            <div><dt className="text-xs font-semibold text-muted">Affected user categories</dt><dd className="mt-1">{a.affectedUserCategories.join(", ") || "—"}</dd></div>
            <div><dt className="text-xs font-semibold text-muted">Affected guides / documents</dt><dd className="mt-1">{[...a.affectedGuides, ...a.affectedDocuments].join(", ") || linked.map((l) => l.slug).join(", ") || "—"}</dd></div>
            <div><dt className="text-xs font-semibold text-muted">Publication / effective date</dt><dd className="mt-1">{a.publicationDate ?? "not stated"} / {a.effectiveDate ?? "not confirmed"}</dd></div>
          </dl>
        </Card>
      )}

      <Card>
        <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Proposed content updates</h2>
        {edits.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No automatic edit proposed. Approving only records the review; update content manually if needed.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {edits.map((e, i) => (
              <li key={i} className="rounded-xl border border-line p-3 text-sm">
                <p className="font-semibold">{e.contentType.toLowerCase()} <code>{e.slug}</code> · field <code>{e.field}</code></p>
                {e.rationale && <p className="mt-1 text-muted">{e.rationale}</p>}
                <pre className="mt-2 overflow-auto whitespace-pre-wrap rounded bg-surface-2 p-2 text-xs">{e.field === "deadlines" ? JSON.stringify(parseJson(e.newValue, e.newValue), null, 2) : e.newValue}</pre>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {reviewed ? (
        <Notice tone={change.status === "APPROVED" ? "ok" : "info"}>
          {change.status === "APPROVED" ? "Approved" : "Rejected"} on {formatDate(change.reviewedAt)}{change.reviewNote ? ` — ${change.reviewNote}` : ""}.
          {change.status === "APPROVED" && edits[0] && (
            <> See the updated <Link href={`/guides/${edits[0].slug}`} className="font-semibold underline">content</Link>.</>
          )}
        </Notice>
      ) : (
        <Card>
          <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Your decision</h2>
          <Notice>Approve only after checking the official source yourself. Approval publishes the proposed edits and records a revision.</Notice>
          <form action={reviewChange} className="mt-4 space-y-3">
            <input type="hidden" name="id" value={change.id} />
            <input type="hidden" name="decision" value="APPROVED" />
            <label htmlFor="note" className="label">Review note</label>
            <textarea id="note" name="note" rows={2} maxLength={1000} className="field" placeholder="What did you verify?" />
            <div className="flex flex-wrap gap-2">
              <SubmitButton className={btn.primary} pendingText="Publishing…">Approve &amp; publish</SubmitButton>
            </div>
          </form>
          <div className="mt-2 flex flex-wrap gap-2">
            <form action={reviewChange}><input type="hidden" name="id" value={change.id} /><input type="hidden" name="decision" value="NEEDS_VERIFICATION" /><button className={btn.secondary}>Request additional verification</button></form>
            <form action={reviewChange}><input type="hidden" name="id" value={change.id} /><input type="hidden" name="decision" value="REJECTED" /><button className={btn.secondary}>Reject</button></form>
          </div>
        </Card>
      )}
    </div>
  );
}
