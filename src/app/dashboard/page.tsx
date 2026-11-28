import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRight, CalendarClock, ShieldCheck, Sparkles, MessageSquareText, Link2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { computeStats, currentAcademicYear, semesterLabel } from "@/lib/academic";
import { evaluateBenefit } from "@/lib/benefits";
import { daysUntil } from "@/lib/time";
import { Card, DemoBanner, KIND_META, btn, formatDate } from "@/components/ui";
import { ProgressRing, Meter } from "@/components/charts";
import { RelevanceBadge } from "@/components/benefit-label";

export const metadata: Metadata = { title: "Dashboard" };

const RESIDENCE_LABEL: Record<string, string> = {
  EU_REGISTRATION: "EU citizen",
  STUDENT_PERMIT: "Student residence permit",
  PERMIT_PENDING: "Permit applied for",
  TEMPORARY_PROTECTION: "Temporary protection",
  OTHER: "Other residence title",
  UNKNOWN: "Not specified",
};

export default async function DashboardPage() {
  const user = await requireUser();
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id }, include: { university: true, program: true } });
  if (!profile?.onboardingCompleted) redirect("/onboarding");
  const [courses, tasks, benefits, connection] = await Promise.all([
    db.course.findMany({ where: { userId: user.id } }),
    db.checklistTask.findMany({ where: { userId: user.id }, orderBy: [{ status: "asc" }, { dueDate: "asc" }] }),
    db.benefit.findMany(),
    db.universityConnection.findUnique({ where: { userId: user.id } }),
  ]);
  const stats = computeStats(courses);
  const thisYear = stats.byAcademicYear.find((y) => y.year === currentAcademicYear());
  const open = tasks.filter((t) => t.status === "OPEN");
  const done = tasks.length - open.length;
  const upcoming = open.filter((t) => t.dueDate).sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime()).slice(0, 3);
  const highPriority = open.filter((t) => t.priority === "HIGH" && !t.dueDate).slice(0, 3);
  const relevant = benefits
    .map((b) => ({ b, ev: evaluateBenefit(b, profile) }))
    .filter((x) => x.ev.matched && x.ev.label !== "NOT_ELIGIBLE_CONFIRMED")
    .slice(0, 3);
  const daysToExpiry = profile.permitExpiry ? daysUntil(profile.permitExpiry) : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">{profile.university?.name ?? "Your university"}{profile.program ? ` · ${profile.program.name}` : ""}</p>
        <h1 className="mt-1 text-3xl font-semibold">Hello, {user.name.split(" ")[0]}</h1>
      </div>

      {(user.isDemo || stats.hasDemoData) && (
        <DemoBanner>
          You are viewing a fictional profile and/or simulated academic records. They are not real University of Klagenfurt records and not an official assessment.
        </DemoBanner>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">Academic progress</h2>
            <Link href="/dashboard/academic" className={btn.ghost}>ECTS tracker <ArrowRight size={14} aria-hidden /></Link>
          </div>
          {courses.length === 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface-2 p-5">
              <p className="text-sm">No academic records yet. Import your transcript or add courses manually.</p>
              <Link href="/dashboard/connect" className={btn.small}>
                <Link2 size={14} aria-hidden /> Connect academic data
              </Link>
            </div>
          ) : (
            <div className="mt-4 grid items-center gap-6 sm:grid-cols-[auto_1fr]">
              <ProgressRing value={stats.completedEcts} total={profile.program?.ectsTotal ?? null} label="ECTS completed" />
              <dl className="grid grid-cols-2 gap-4">
                <div><dt className="text-xs text-muted">This academic year ({currentAcademicYear()})</dt><dd className="font-display text-2xl font-semibold">{thisYear?.completed ?? 0} ECTS</dd></div>
                <div><dt className="text-xs text-muted">In progress</dt><dd className="font-display text-2xl font-semibold">{stats.inProgressEcts} ECTS</dd></div>
                <div><dt className="text-xs text-muted">Courses completed</dt><dd className="font-display text-2xl font-semibold">{stats.completedCourses}</dd></div>
                <div><dt className="text-xs text-muted">Weighted average</dt><dd className="font-display text-2xl font-semibold">{stats.weightedAverage ?? "—"}</dd></div>
              </dl>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wide text-muted"><ShieldCheck size={15} aria-hidden /> Residence status</h2>
          <p className="mt-3 font-display text-xl font-semibold">{RESIDENCE_LABEL[profile.residenceStatus]}</p>
          {profile.permitExpiry ? (
            <p className={`mt-1 text-sm ${daysToExpiry !== null && daysToExpiry < 100 ? "font-semibold text-danger" : "text-muted"}`}>
              Expires {formatDate(profile.permitExpiry)}{daysToExpiry !== null ? ` · ${daysToExpiry > 0 ? `in ${daysToExpiry} days` : "expired"}` : ""}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted">No expiry date provided.</p>
          )}
          {profile.residenceStatus === "STUDENT_PERMIT" && (
            <Link href="/guides/residence-permit-renewal" className={`${btn.small} mt-4`}>Renewal guide</Link>
          )}
          {profile.residenceStatus === "TEMPORARY_PROTECTION" && (
            <Link href="/ukraine/ua-temporary-protection" className={`${btn.small} mt-4`}>Temporary protection guide</Link>
          )}
          <div className="mt-5 space-y-2 text-sm">
            {[
              ["Meldezettel", profile.hasMeldezettel],
              ["Health insurance", profile.hasHealthInsurance],
              ["Bank account", profile.hasBankAccount],
            ].map(([k, v]) => (
              <p key={String(k)} className="flex justify-between"><span className="text-muted">{k}</span><span className={v ? "font-semibold text-ok" : "font-semibold text-warn"}>{v ? "Done" : "Open"}</span></p>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wide text-muted"><CalendarClock size={15} aria-hidden /> Next steps</h2>
            <Link href="/dashboard/checklist" className={btn.ghost}>Checklist <ArrowRight size={14} aria-hidden /></Link>
          </div>
          <div className="mt-3"><Meter value={done} max={tasks.length} label={`${done} of ${tasks.length} tasks done`} /></div>
          <ul className="mt-4 space-y-2.5">
            {[...upcoming, ...highPriority].slice(0, 5).map((t) => {
              const meta = t.deadlineKind ? KIND_META[t.deadlineKind as keyof typeof KIND_META] : null;
              return (
                <li key={t.id} className="rounded-xl border border-line p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{t.title}</p>
                    {meta && <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.cls}`}>{meta.label}</span>}
                  </div>
                  {t.dueDate && <p className="mt-1 text-xs font-semibold text-danger">Due {formatDate(t.dueDate)}</p>}
                  {t.deadlineText && !t.dueDate && <p className="mt-1 line-clamp-2 text-xs text-muted">{t.deadlineText}</p>}
                </li>
              );
            })}
            {open.length === 0 && <li className="text-sm text-muted">All tasks are done. 🎉</li>}
          </ul>
        </Card>

        <Card className="bg-recommend-soft">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-sans text-sm font-bold uppercase tracking-wide text-recommend"><Sparkles size={15} aria-hidden /> Opportunities for you</h2>
            <Link href="/benefits" className={btn.ghost}>All <ArrowRight size={14} aria-hidden /></Link>
          </div>
          {relevant.length === 0 ? (
            <p className="mt-4 text-sm text-ink/75">Nothing specific matched yet. Update your work and finance details in your profile.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {relevant.map(({ b, ev }) => (
                <li key={b.slug}>
                  <Link href={`/benefits/${b.slug}`} className="block rounded-xl bg-surface p-3.5 hover:opacity-90">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{b.name}</p>
                      <RelevanceBadge label={ev.label} />
                    </div>
                    <p className="mt-1 text-xs text-muted">{ev.reasons[0]}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
        <form action="/assistant" className="flex flex-wrap items-center gap-3 rounded-2xl bg-ink p-5 text-paper">
          <MessageSquareText size={20} aria-hidden />
          <label htmlFor="dash-q" className="sr-only">Ask the assistant</label>
          <input id="dash-q" name="q" placeholder="Ask anything — e.g. “Can I get a tax refund for my student job?”" className="min-w-0 flex-1 rounded-full bg-paper/10 px-4 py-2.5 text-sm text-paper placeholder:text-paper/60 focus:outline-2" />
          <button className="rounded-full bg-paper px-4 py-2 text-sm font-semibold text-ink">Ask</button>
        </form>
        <Link href="/dashboard/connect" className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-5 text-sm">
          <Link2 size={18} className="text-muted" aria-hidden />
          <span>
            University data: <strong>{({ NOT_CONNECTED: "not connected", DEMO: "demo data", TRANSCRIPT: "transcript import", MANUAL: "manual entry", OFFICIAL: "official" } as Record<string, string>)[connection?.mode ?? "NOT_CONNECTED"]}</strong>
          </span>
        </Link>
      </div>
      {stats.bySemester.length > 0 && (
        <p className="text-xs text-muted">Latest semester on record: {semesterLabel(stats.bySemester[stats.bySemester.length - 1].semester)}</p>
      )}
    </div>
  );
}
