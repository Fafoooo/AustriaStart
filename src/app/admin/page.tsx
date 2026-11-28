import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { aiProviderLabel, FRESHNESS_DAYS } from "@/lib/config";
import { daysAgo } from "@/lib/time";
import { Card, DemoBadge, btn, formatDate } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const staleBefore = daysAgo(FRESHNESS_DAYS);
  const [pending, sources, errors, unverifiedGuides, unverifiedDocs, unverifiedBenefits, stale, flagged, recent] = await Promise.all([
    db.detectedChange.findMany({ where: { status: { in: ["PENDING", "NEEDS_VERIFICATION"] } }, include: { source: true }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.monitoredSource.count(),
    db.monitoredSource.count({ where: { status: "ERROR" } }),
    db.guide.count({ where: { verificationStatus: { not: "VERIFIED" } } }),
    db.document.count({ where: { verificationStatus: { not: "VERIFIED" } } }),
    db.benefit.count({ where: { verificationStatus: { not: "VERIFIED" } } }),
    db.guide.count({ where: { OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: staleBefore } }] } }),
    db.message.count({ where: { flagged: true } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const stat = (label: string, value: number | string, href: string, tone = "") => (
    <Link href={href} className="rounded-2xl border border-line bg-surface p-4 hover:border-ink/30">
      <p className="text-xs text-muted">{label}</p>
      <p className={`font-display text-3xl font-semibold ${tone}`}>{value}</p>
    </Link>
  );
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Admin overview</h1>
      <p className="text-sm text-muted">AI analysis: {aiProviderLabel() ? `enabled (${aiProviderLabel()})` : "heuristic only (no AI provider key configured)"} · Legal, immigration, financial and academic changes are never published without review.</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat("Changes awaiting review", pending.length, "/admin/changes", pending.length ? "text-danger" : "")}
        {stat("Sources monitored", sources, "/admin/sources")}
        {stat("Source errors", errors, "/admin/sources", errors ? "text-warn" : "")}
        {stat("Flagged AI answers", flagged, "/admin/answers", flagged ? "text-warn" : "")}
        {stat("Guides not verified", unverifiedGuides, "/admin/content")}
        {stat("Documents not verified", unverifiedDocs, "/admin/content?type=DOCUMENT")}
        {stat("Benefits not verified", unverifiedBenefits, "/admin/content?type=BENEFIT")}
        {stat(`Guides not checked in ${FRESHNESS_DAYS} days`, stale, "/admin/content")}
      </div>
      <Card>
        <div className="flex items-center justify-between"><h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Pending changes</h2><Link href="/admin/changes" className={btn.ghost}>All</Link></div>
        {pending.length === 0 ? <p className="mt-3 text-sm text-muted">Nothing to review.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {pending.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm font-semibold">{c.source.name}</p>
                  <p className="text-xs text-muted">{c.significance} · {formatDate(c.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">{c.isDemo && <DemoBadge />}<Link href={`/admin/changes/${c.id}`} className={btn.small}>Review</Link></div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Recent activity</h2>
        <ul className="mt-3 space-y-1.5 text-sm">
          {recent.map((a) => (
            <li key={a.id} className="flex flex-wrap gap-x-3"><span className="text-muted">{formatDate(a.createdAt)}</span><span className="font-mono text-xs">{a.action}</span><span className="text-muted">{a.entityType}</span></li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
