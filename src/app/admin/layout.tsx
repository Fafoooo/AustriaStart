import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Container, DemoBadge } from "@/components/ui";
import { DEMO_MODE } from "@/lib/config";

const NAV = [
  ["/admin", "Overview"],
  ["/admin/changes", "Detected changes"],
  ["/admin/sources", "Official sources"],
  ["/admin/content", "Content & verification"],
  ["/admin/answers", "AI answers & issues"],
  ["/admin/history", "Update history"],
  ["/admin/demo", "Demo data"],
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await requireAdmin();
  return (
    <Container className="grid gap-8 py-8 lg:grid-cols-[210px_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Administration</p>
        <p className="mt-1 truncate text-sm text-muted">{admin.email}</p>
        {admin.isDemo && <div className="mt-2"><DemoBadge label="DEMO ADMIN" /></div>}
        <nav aria-label="Admin" className="-mx-4 mt-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
          {NAV.filter(([href]) => DEMO_MODE || href !== "/admin/demo").map(([href, label]) => (
            <Link key={href} href={href} className="shrink-0 rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-surface hover:text-ink">{label}</Link>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </Container>
  );
}
