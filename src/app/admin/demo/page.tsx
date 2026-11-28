import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { DEMO_MODE } from "@/lib/config";
import { resetDemo, simulateDemoChange } from "@/app/actions/admin";
import { Card, DemoBanner, btn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Demo data" };

export default async function DemoAdmin(props: PageProps<"/admin/demo">) {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  if (!DEMO_MODE) notFound();
  const sp = await props.searchParams;
  const [users, courses, sources, changes, guides] = await Promise.all([
    db.user.count({ where: { isDemo: true } }),
    db.course.count({ where: { isDemo: true } }),
    db.monitoredSource.count({ where: { isDemo: true } }),
    db.detectedChange.count({ where: { isDemo: true } }),
    db.guide.count({ where: { isDemo: true } }),
  ]);
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Demo data</h1>
      <DemoBanner>Everything listed here is simulated and labelled DEMO DATA in the interface. It is kept separate from real content via the isDemo flag.</DemoBanner>
      {sp.ok && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">Demo data reset.</p>}
      {typeof sp.error === "string" && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      <Card>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
          <div><dt className="text-muted">Demo users</dt><dd className="font-display text-2xl font-semibold">{users}</dd></div>
          <div><dt className="text-muted">Demo courses</dt><dd className="font-display text-2xl font-semibold">{courses}</dd></div>
          <div><dt className="text-muted">Demo guides</dt><dd className="font-display text-2xl font-semibold">{guides}</dd></div>
          <div><dt className="text-muted">Demo sources</dt><dd className="font-display text-2xl font-semibold">{sources}</dd></div>
          <div><dt className="text-muted">Demo changes</dt><dd className="font-display text-2xl font-semibold">{changes}</dd></div>
        </dl>
      </Card>
      <Card>
        <h2 className="text-xl font-semibold">Hackathon scenarios</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li><strong>A — Student journey:</strong> sign in as the demo student → dashboard → checklist → residence permit guide → assistant → benefits.</li>
          <li><strong>B — Financial opportunities:</strong> the demo student works part-time → Benefits shows Arbeitnehmerveranlagung, SV-Rückerstattung and related items.</li>
          <li><strong>C — AI monitoring:</strong> simulate a change → review the diff and analysis → approve → see the updated DEMO guide.</li>
          <li><strong>D — Ukrainian newcomer:</strong> open <Link href="/ukraine" className="underline">For Ukrainians</Link>; set a profile to Ukraine for personalised tasks.</li>
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          <form action={simulateDemoChange}><SubmitButton className={btn.primary} pendingText="Analysing…">Run scenario C</SubmitButton></form>
          <form action={resetDemo}><SubmitButton className={btn.secondary} pendingText="Resetting…">Reset all demo data</SubmitButton></form>
        </div>
      </Card>
    </div>
  );
}
