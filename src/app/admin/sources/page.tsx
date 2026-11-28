import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { db } from "@/lib/db";
import { DEMO_MODE } from "@/lib/config";
import { ALLOWED_DOMAIN_SUFFIXES } from "@/lib/monitor";
import { parseJson } from "@/lib/json";
import { addSource, checkSourceNow, togglePause, simulateDemoChange } from "@/app/actions/admin";
import { Card, DemoBadge, btn, formatDate } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Official sources" };

const STATUS_CLS: Record<string, string> = { ACTIVE: "bg-ok-soft text-ok", ERROR: "bg-danger-soft text-danger", PAUSED: "bg-surface-2 text-muted" };

export default async function SourcesAdmin(props: PageProps<"/admin/sources">) {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const sp = await props.searchParams;
  const sources = await db.monitoredSource.findMany({ orderBy: [{ isDemo: "desc" }, { organization: "asc" }], include: { _count: { select: { snapshots: true, changes: true } } } });
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Official source registry</h1>
      <p className="text-sm text-muted">Pages AustriaStart content depends on. Checks fetch the page, store a snapshot, and compare it with the previous one. Only allow-listed official domains can be added.</p>
      {typeof sp.ok === "string" && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">{sp.ok === "added" ? "Source added. Run a first check to store a baseline snapshot." : sp.ok}</p>}
      {typeof sp.error === "string" && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}

      {DEMO_MODE && (
        <Card className="border-demo bg-demo-soft">
          <p className="font-semibold text-demo">Scenario C · AI monitoring demo</p>
          <p className="mt-1 text-sm text-ink/80">Creates a new snapshot of the simulated DEMO page with a changed deadline, runs change detection and analysis, then opens the review screen.</p>
          <form action={simulateDemoChange} className="mt-3"><SubmitButton className={btn.small} pendingText="Analysing…">Simulate a DEMO change</SubmitButton></form>
        </Card>
      )}

      <Card className="!p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="p-3">Source</th><th className="p-3">Category</th><th className="p-3">Status</th><th className="p-3">Last checked</th><th className="p-3">Last success</th><th className="p-3">Snapshots</th><th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.id} className="border-b border-line align-top last:border-0">
                  <td className="p-3">
                    <p className="font-semibold">{s.name} {s.isDemo && <DemoBadge />}</p>
                    <p className="text-xs text-muted">{s.organization} · {s.sourceType}</p>
                    {s.isDemo ? <p className="break-all text-xs text-muted">{s.url}</p> : (
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-xs text-legal underline">{s.url} <ExternalLink size={11} aria-hidden /></a>
                    )}
                    <p className="mt-1 text-xs text-muted">Linked: {parseJson<{ slug: string }[]>(s.linkedContent, []).map((l) => l.slug).join(", ") || "—"}</p>
                    {s.lastError && <p className="mt-1 text-xs text-danger">{s.lastError}</p>}
                  </td>
                  <td className="p-3">{s.category}</td>
                  <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_CLS[s.status]}`}>{s.status.toLowerCase()}</span></td>
                  <td className="p-3">{formatDate(s.lastCheckedAt)}</td>
                  <td className="p-3">{formatDate(s.lastSuccessAt)}</td>
                  <td className="p-3">{s._count.snapshots} / {s._count.changes} changes</td>
                  <td className="space-y-1.5 p-3">
                    {!s.isDemo && s.status !== "PAUSED" && (
                      <form action={checkSourceNow}><input type="hidden" name="id" value={s.id} /><SubmitButton className={btn.small} pendingText="Checking…">Check now</SubmitButton></form>
                    )}
                    {!s.isDemo && (
                      <form action={togglePause}><input type="hidden" name="id" value={s.id} /><button className={btn.small}>{s.status === "PAUSED" ? "Resume" : "Pause"}</button></form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold">Register a source</h2>
        <form action={addSource} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="name" className="label">Name</label><input id="name" name="name" required className="field" /></div>
          <div><label htmlFor="organization" className="label">Organisation</label><input id="organization" name="organization" required className="field" placeholder="e.g. BMI, ÖGK, AAU" /></div>
          <div className="sm:col-span-2"><label htmlFor="url" className="label">URL (https)</label><input id="url" name="url" type="url" required className="field" /><p className="hint">Allowed domains: {ALLOWED_DOMAIN_SUFFIXES.join(", ")}</p></div>
          <div><label htmlFor="category" className="label">Category</label><input id="category" name="category" required className="field" placeholder="Residence requirements" /></div>
          <div><label htmlFor="linked" className="label">Linked content</label><input id="linked" name="linked" className="field" placeholder="GUIDE:meldezettel, DOCUMENT:meldezettel-form" /></div>
          <div className="sm:col-span-2"><SubmitButton className={btn.primary} pendingText="Adding…">Add source</SubmitButton></div>
        </form>
      </Card>
    </div>
  );
}
