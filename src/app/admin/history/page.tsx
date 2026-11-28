import type { Metadata } from "next";
import { db } from "@/lib/db";
import { Card, formatDate } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Update history" };

export default async function HistoryAdmin() {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const [revisions, logs] = await Promise.all([
    db.contentRevision.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Update history</h1>
      <Card className="!p-0">
        <h2 className="border-b border-line p-4 font-sans text-sm font-bold uppercase tracking-wide text-muted">Content revisions</h2>
        {revisions.length === 0 ? <p className="p-4 text-sm text-muted">No revisions yet.</p> : (
          <ul className="divide-y divide-line">
            {revisions.map((r) => (
              <li key={r.id} className="p-4 text-sm">
                <p><span className="font-semibold">{r.contentType.toLowerCase()} {r.slug}</span> · {r.field} · {formatDate(r.createdAt)}{r.changeId ? " · from detected change" : ""}</p>
                {r.note && <p className="text-xs text-muted">{r.note}</p>}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <pre className="overflow-auto whitespace-pre-wrap rounded bg-danger-soft p-2 text-xs">{r.before ?? "—"}</pre>
                  <pre className="overflow-auto whitespace-pre-wrap rounded bg-ok-soft p-2 text-xs">{r.after ?? "—"}</pre>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="!p-0">
        <h2 className="border-b border-line p-4 font-sans text-sm font-bold uppercase tracking-wide text-muted">Audit log</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-line last:border-0">
                  <td className="p-3 text-muted">{l.createdAt.toISOString().replace("T", " ").slice(0, 16)}</td>
                  <td className="p-3 font-mono text-xs">{l.action}</td>
                  <td className="p-3">{l.entityType}</td>
                  <td className="p-3 text-xs text-muted">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
