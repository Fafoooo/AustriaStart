import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { Container, PageHeader, StatusBadge, KIND_META, CONDITION_META, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "How we verify information" };

export default async function SourcesPage() {
  const [sources, g, d, b] = await Promise.all([
    db.monitoredSource.findMany({ where: { isDemo: false }, orderBy: { organization: "asc" } }),
    db.guide.groupBy({ by: ["verificationStatus"], _count: true, where: { isDemo: false } }),
    db.document.groupBy({ by: ["verificationStatus"], _count: true }),
    db.benefit.groupBy({ by: ["verificationStatus"], _count: true }),
  ]);
  const count = (arr: { verificationStatus: string; _count: number }[], s: string) => arr.find((x) => x.verificationStatus === s)?._count ?? 0;
  return (
    <>
      <PageHeader
        eyebrow="Trust"
        title="How AustriaStart verifies information"
        lead="Every rule, deadline, fee and amount must be traceable to an official source. When we cannot verify something, we say so."
      />
      <Container className="space-y-10 py-10">
        <section className="grid gap-6 md:grid-cols-3">
          {[
            ["1. Official sources first", "Legal texts (RIS), federal portals (oesterreich.gv.at, BMI, BMF, migration.gv.at), regional authorities, public agencies (ÖGK, AMS, OeAD) and official university pages. Semi-official sources such as ÖH or the Arbeiterkammer are labelled."],
            ["2. Status on every item", "VERIFIED means confirmed on a fetched official page with the date we checked it. NEEDS VERIFICATION and CONFLICTING SOURCES are shown openly — including what conflicts."],
            ["3. Monitoring with human review", "Registered official pages are re-checked and compared with previous snapshots. Detected changes are analysed and queued for an editor. Legal, immigration, financial and academic changes are never published automatically."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-line bg-surface p-5"><h2 className="font-sans text-base font-semibold">{t}</h2><p className="mt-2 text-sm text-muted">{d}</p></div>
          ))}
        </section>

        <section>
          <h2 className="text-2xl font-semibold">Labels you will see</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {Object.values(KIND_META).map((k) => <span key={k.label} className={`rounded-full border px-3 py-1 text-xs font-bold ${k.cls}`}>{k.label}</span>)}
            {Object.values(CONDITION_META).map((k) => <span key={k.label} className={`rounded-full px-3 py-1 text-xs font-bold ${k.cls}`}>{k.label}</span>)}
            <StatusBadge status="VERIFIED" /><StatusBadge status="NEEDS_VERIFICATION" /><StatusBadge status="CONFLICTING_SOURCES" />
            <span className="rounded-full border border-demo bg-demo-soft px-3 py-1 text-xs font-bold text-demo">DEMO DATA</span>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold">Current verification status</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[480px] rounded-2xl border border-line bg-surface text-sm">
              <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="p-3">Content</th><th className="p-3">Verified</th><th className="p-3">Needs verification</th><th className="p-3">Conflicting sources</th></tr></thead>
              <tbody>
                {([["Guides", g], ["Documents", d], ["Benefits", b]] as const).map(([name, arr]) => (
                  <tr key={name} className="border-b border-line last:border-0"><td className="p-3 font-semibold">{name}</td><td className="p-3">{count(arr, "VERIFIED")}</td><td className="p-3">{count(arr, "NEEDS_VERIFICATION")}</td><td className="p-3">{count(arr, "CONFLICTING_SOURCES")}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-semibold">Monitored official sources</h2>
          <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
            {sources.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div className="min-w-0">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-legal hover:underline">{s.name} <ExternalLink size={13} aria-hidden /></a>
                  <p className="text-xs text-muted">{s.organization} · {s.category}</p>
                </div>
                <p className="text-xs text-muted">Last successful check: {formatDate(s.lastSuccessAt)}</p>
              </li>
            ))}
          </ul>
        </section>
      </Container>
    </>
  );
}
