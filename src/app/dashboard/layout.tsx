import Link from "next/link";
import { LayoutDashboard, GraduationCap, ListChecks, Link2, UserRound, MessageSquareText, LogOut } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { Container, DemoBadge } from "@/components/ui";

const NAV = [
  { href: "/dashboard", label: "Overview", Icon: LayoutDashboard },
  { href: "/dashboard/academic", label: "Academic & ECTS", Icon: GraduationCap },
  { href: "/dashboard/checklist", label: "My checklist", Icon: ListChecks },
  { href: "/dashboard/connect", label: "University account", Icon: Link2 },
  { href: "/dashboard/profile", label: "Profile & privacy", Icon: UserRound },
  { href: "/assistant", label: "Assistant", Icon: MessageSquareText },
];

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  return (
    <Container className="grid gap-8 py-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="mb-4 hidden lg:block">
          <p className="truncate font-semibold">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
          {user.isDemo && <div className="mt-2"><DemoBadge label="DEMO ACCOUNT" /></div>}
        </div>
        <nav aria-label="Dashboard" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:px-0">
          {NAV.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-surface hover:text-ink">
              <Icon size={17} aria-hidden /> {label}
            </Link>
          ))}
          <form action={logout} className="shrink-0">
            <button className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-surface hover:text-ink">
              <LogOut size={17} aria-hidden /> Sign out
            </button>
          </form>
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </Container>
  );
}
