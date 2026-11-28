import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { setVerification, editGuide } from "@/app/actions/admin";
import { Card, DemoBadge, StatusBadge, btn, formatDate } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Content & verification" };

const TYPES = ["GUIDE", "DOCUMENT", "BENEFIT", "PLACE"] as const;
type T = (typeof TYPES)[number];

export default async function ContentAdmin(props: PageProps<"/admin/content">) {
  // Layouts do not re-run on client navigation, so every admin page checks the role itself.
  await requireAdmin();
  const sp = await props.searchParams;
  const type: T = TYPES.includes(sp.type as T) ? (sp.type as T) : "GUIDE";
  const edit = typeof sp.edit === "string" ? sp.edit : null;
  const rows: { slug: string; title: string; status: string; last: Date | null; needsReview: boolean; isDemo: boolean; href: string }[] =
    type === "GUIDE"
      ? (await db.guide.findMany({ orderBy: { title: "asc" } })).map((g) => ({ slug: g.slug, title: g.title, status: g.verificationStatus, last: g.lastVerifiedAt, needsReview: g.needsReview, isDemo: g.isDemo, href: g.category === "UKRAINE" ? `/ukraine/${g.slug}` : `/guides/${g.slug}` }))
      : type === "DOCUMENT"
        ? (await db.document.findMany({ orderBy: { name: "asc" } })).map((d) => ({ slug: d.slug, title: d.name, status: d.verificationStatus, last: d.lastVerifiedAt, needsReview: d.needsReview, isDemo: d.isDemo, href: `/documents/${d.slug}` }))
        : type === "BENEFIT"
          ? (await db.benefit.findMany({ orderBy: { name: "asc" } })).map((b) => ({ slug: b.slug, title: b.name, status: b.verificationStatus, last: b.lastVerifiedAt, needsReview: b.needsReview, isDemo: b.isDemo, href: `/benefits/${b.slug}` }))
          : (await db.place.findMany({ orderBy: { name: "asc" } })).map((p) => ({ slug: p.slug, title: p.name, status: p.verificationStatus, last: p.lastVerifiedAt, needsReview: false, isDemo: p.isDemo, href: `/places#${p.slug}` }));
  const editing = type === "GUIDE" && edit ? await db.guide.findUnique({ where: { slug: edit } }) : null;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold">Content &amp; verification</h1>
      {typeof sp.ok === "string" && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">{sp.ok}</p>}
      {typeof sp.error === "string" && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      <nav className="flex flex-wrap gap-2" aria-label="Content types">
        {TYPES.map((t) => (
          <Link key={t} href={`/admin/content?type=${t}`} className={`rounded-full border px-3 py-1 text-sm ${t === type ? "border-ink bg-ink text-paper" : "border-line bg-surface"}`}>{t.toLowerCase()}s</Link>
        ))}
      </nav>

      {editing && (
        <Card>
          <h2 className="text-xl font-semibold">Edit: {editing.title}</h2>
          <form action={editGuide} className="mt-4 space-y-4">
            <input type="hidden" name="slug" value={editing.slug} />
            <div><label htmlFor="summary" className="label">Summary</label><textarea id="summary" name="summary" defaultValue={editing.summary} rows={3} className="field" /></div>
            <div><label htmlFor="whereToApply" className="label">Where to apply</label><textarea id="whereToApply" name="whereToApply" defaultValue={editing.whereToApply ?? ""} rows={2} className="field" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="costs" className="label">Costs (verified only)</label><input id="costs" name="costs" defaultValue={editing.costs ?? ""} className="field" /></div>
              <div><label htmlFor="processingTime" className="label">Processing time (verified only)</label><input id="processingTime" name="processingTime" defaultValue={editing.processingTime ?? ""} className="field" /></div>
            </div>
            <div><label htmlFor="note" className="label">Revision note</label><input id="note" name="note" className="field" placeholder="Source checked, what changed" /></div>
            <div className="flex gap-2"><button className={btn.primary}>Save revision</button><Link href="/admin/content" className={btn.secondary}>Cancel</Link></div>
          </form>
        </Card>
      )}

      <Card className="!p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="p-3">Item</th><th className="p-3">Status</th><th className="p-3">Last verified</th><th className="p-3">Set status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.slug} className="border-b border-line last:border-0">
                  <td className="p-3">
                    <Link href={r.href} className="font-semibold hover:underline">{r.title}</Link> {r.isDemo && <DemoBadge />}
                    {r.needsReview && <span className="ml-2 rounded-full bg-danger-soft px-2 py-0.5 text-xs font-bold text-danger">requires review</span>}
                    <p className="text-xs text-muted">{r.slug}{type === "GUIDE" && <> · <Link href={`/admin/content?type=GUIDE&edit=${r.slug}`} className="underline">edit</Link></>}</p>
                  </td>
                  <td className="p-3"><StatusBadge status={r.status} /></td>
                  <td className="p-3">{formatDate(r.last)}</td>
                  <td className="p-3">
                    <form action={setVerification} className="flex gap-1.5">
                      <input type="hidden" name="type" value={type} /><input type="hidden" name="slug" value={r.slug} />
                      <label htmlFor={`st-${r.slug}`} className="sr-only">Status</label>
                      <select id={`st-${r.slug}`} name="status" defaultValue={r.status} className="field !w-auto !py-1 text-xs">
                        <option value="VERIFIED">Verified (today)</option><option value="NEEDS_VERIFICATION">Needs verification</option><option value="CONFLICTING_SOURCES">Conflicting sources</option><option value="UNAVAILABLE">Unavailable</option>
                      </select>
                      <button className={btn.small}>Set</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
