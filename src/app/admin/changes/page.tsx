import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parseJson } from "@/lib/json";
import type { ChangeAnalysis } from "@/lib/monitor";
import { Card, DemoBadge, EmptyState, btn, formatDate } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Detected changes" };

const STATUS_CLS: Record<string, string> = {
  PENDING: "bg-warn-soft text-warn",
  NEEDS_VERIFICATION: "bg-legal-soft text-legal",
  APPROVED: "bg-ok-soft text-ok",
  REJECTED: "bg-surface-2 text-muted",
};

export default async function ChangesPage(props: PageProps<"/admin/changes">) {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const sp = await props.searchParams;
  const changes = await db.detectedChange.findMany({ include: { source: true }, orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Detected changes</h1>
      {typeof sp.error === "string" && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      {changes.length === 0 ? (
        <EmptyState title="No changes detected yet" action={{ href: "/admin/sources", label: "Check sources" }}>Run a source check, or simulate a DEMO change.</EmptyState>
      ) : (
        <Card className="!p-0">
          <ul className="divide-y divide-line">
            {changes.map((c) => {
              const a = parseJson<ChangeAnalysis | null>(c.analysis, null);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{c.source.name}</p>
                      {c.isDemo && <DemoBadge />}
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${c.significance === "MATERIAL" ? "bg-danger-soft text-danger" : "bg-surface-2 text-muted"}`}>{c.significance}</span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-muted">{a?.summary ?? "No analysis"}</p>
                    <p className="text-xs text-muted">{formatDate(c.createdAt)} · analysis: {c.analysisMode?.toLowerCase() ?? "—"}{a ? ` · confidence ${a.confidence.toLowerCase()}` : ""}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLS[c.status]}`}>{c.status.replace("_", " ").toLowerCase()}</span>
                  <Link href={`/admin/changes/${c.id}`} className={btn.small}>Open</Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
