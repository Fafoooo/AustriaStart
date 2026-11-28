import Link from "next/link";
import type { Metadata } from "next";
import { Trash2, ExternalLink, Info } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseJson, type Condition, type SourceRef } from "@/lib/json";
import { computeStats, academicYearOf, currentAcademicYear, previousAcademicYear, semesterKey, semesterLabel, GRADE_LABELS, currentSemesterCode } from "@/lib/academic";
import { addCourse, deleteCourse, loadDemoAcademicData, clearDemoAcademicData } from "@/app/actions/student";
import { Card, DemoBadge, DemoBanner, EmptyState, Pill, btn } from "@/components/ui";
import { ProgressRing, SemesterBars } from "@/components/charts";
import { SubmitButton } from "@/components/submit-button";
import { DEMO_MODE } from "@/lib/config";

export const metadata: Metadata = { title: "Academic dashboard & ECTS tracker" };

const STATUS_LABEL: Record<string, string> = { COMPLETED: "Completed", IN_PROGRESS: "In progress", PLANNED: "Planned" };

export default async function AcademicPage(props: PageProps<"/dashboard/academic">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const [courses, profile, renewal] = await Promise.all([
    db.course.findMany({ where: { userId: user.id } }),
    db.studentProfile.findUnique({ where: { userId: user.id }, include: { program: true } }),
    db.guide.findUnique({ where: { slug: "residence-permit-renewal" } }),
  ]);
  const stats = computeStats(courses);
  const prev = previousAcademicYear();
  const cur = currentAcademicYear();
  const semesters = [...new Set(courses.map((c) => c.semester))].sort((a, b) => semesterKey(b) - semesterKey(a));
  const studyRules = renewal ? parseJson<Condition[]>(renewal.conditions, []).filter((c) => /ects|study success|studienerfolg|semester hours/i.test(c.text)) : [];
  const renewalSource = renewal ? parseJson<SourceRef[]>(renewal.sources, [])[0] : undefined;
  const showPermitPanel = profile?.citizenshipGroup === "THIRD_COUNTRY";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Academic dashboard</h1>
          <p className="mt-1 text-sm text-muted">ECTS per semester and academic year, grades and courses. Austrian grading: 1 (Sehr gut) to 5 (Nicht genügend).</p>
        </div>
        {stats.hasDemoData && <DemoBadge />}
      </div>

      {typeof sp.error === "string" && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      {sp.imported && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">Imported {String(sp.imported)} courses from your transcript. Please check them below.</p>}
      {stats.hasDemoData && (
        <DemoBanner>
          Courses marked DEMO are simulated and not real university records.{" "}
          <form action={clearDemoAcademicData} className="inline">
            <button className="font-bold underline">Remove demo courses</button>
          </form>
        </DemoBanner>
      )}

      {courses.length === 0 ? (
        <EmptyState title="No academic records yet" action={{ href: "/dashboard/connect", label: "Connect or import academic data" }}>
          Import your Transcript of Records, add courses manually below{DEMO_MODE ? ", or load demo data to explore" : ""}.
          {DEMO_MODE && (
            <form action={loadDemoAcademicData} className="mt-4">
              <button className={btn.small}>Load DEMO academic data</button>
            </form>
          )}
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
            <Card className="flex flex-col items-center justify-center gap-3">
              <ProgressRing value={stats.completedEcts} total={profile?.program?.ectsTotal ?? null} label="ECTS completed" size={150} />
              <p className="text-center text-xs text-muted">{profile?.program ? `${profile.program.name}` : "Set your programme in your profile to see total progress"}</p>
            </Card>
            <Card>
              <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">ECTS per semester</h2>
              <div className="mt-4">
                <SemesterBars data={stats.bySemester.map((s) => ({ label: s.semester, completed: s.completed, inProgress: s.inProgress }))} />
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">By academic year</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th className="py-2 font-semibold">Academic year</th>
                    <th className="py-2 font-semibold">Completed</th>
                    <th className="py-2 font-semibold">of which recognised</th>
                    <th className="py-2 font-semibold">In progress</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.byAcademicYear.map((y) => (
                    <tr key={y.year} className="border-b border-line last:border-0">
                      <td className="py-2.5 font-semibold">
                        {y.year} {y.year === cur && <Pill className="ml-1">current</Pill>}
                        {y.year === prev && <Pill className="ml-1">previous</Pill>}
                      </td>
                      <td className="py-2.5">{y.completed} ECTS</td>
                      <td className="py-2.5">{y.recognized} ECTS</td>
                      <td className="py-2.5">{y.inProgress} ECTS</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted">
              Total: {stats.completedEcts} ECTS completed ({stats.recognizedEcts} recognised), {stats.inProgressEcts} in progress, {stats.plannedEcts} planned. Failed
              courses (grade 5) are not counted. “Recognised” means credited by the university (Anerkennung) as you recorded it.
            </p>
          </Card>
        </>
      )}

      {showPermitPanel && (
        <section aria-labelledby="study-success" className="rounded-2xl border border-legal/30 bg-legal-soft p-5 sm:p-6">
          <h2 id="study-success" className="flex items-center gap-2 text-lg font-semibold text-legal"><Info size={18} aria-hidden /> Study success and residence permit renewal</h2>
          {studyRules.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm">
              {studyRules.map((r, i) => (
                <li key={i}>
                  <span className="font-semibold">{r.kind === "LEGAL_REQUIREMENT" ? "Legal requirement: " : r.kind === "OFFICIAL_GUIDANCE" ? "Official guidance: " : "Recommendation: "}</span>
                  {r.text}
                  {r.sourceUrl && <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-xs font-semibold underline">source <ExternalLink size={11} aria-hidden /></a>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm">The official study-success rule has not been verified in AustriaStart yet.</p>
          )}
          <p className="mt-4 text-sm">
            Your recorded data: <strong>{stats.byAcademicYear.find((y) => y.year === prev)?.completed ?? 0} ECTS</strong> completed in the previous academic year ({prev}) and{" "}
            <strong>{stats.byAcademicYear.find((y) => y.year === cur)?.completed ?? 0} ECTS</strong> so far in the current one ({cur}).
          </p>
          <p className="mt-2 text-sm text-ink/80">
            AustriaStart does <strong>not</strong> decide whether you meet this requirement. Which academic year is checked, which credits count, and whether later
            credits can make up for an earlier shortfall are determined by the authority based on your official university confirmation. Credits in progress do not count
            until they are officially recorded. Ask the residence permit authority or your university’s study services if unsure.
          </p>
          {renewalSource && (
            <Link href="/guides/residence-permit-renewal" className={`${btn.small} mt-4`}>Residence permit renewal guide</Link>
          )}
        </section>
      )}

      {semesters.length > 0 && (
        <section aria-labelledby="courses">
          <h2 id="courses" className="text-xl font-semibold">Courses</h2>
          <div className="mt-4 space-y-5">
            {semesters.map((s) => (
              <Card key={s} className="!p-0">
                <p className="border-b border-line px-5 py-3 text-sm font-semibold">{semesterLabel(s)} <span className="font-normal text-muted">· academic year {academicYearOf(s)}</span></p>
                <ul className="divide-y divide-line">
                  {courses
                    .filter((c) => c.semester === s)
                    .map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{c.title}</p>
                          <p className="text-xs text-muted">
                            {c.code ? `${c.code} · ` : ""}{STATUS_LABEL[c.status]}{c.recognized ? " · recognised" : ""} · source: {c.source.toLowerCase()}
                          </p>
                        </div>
                        {c.isDemo && <DemoBadge label="DEMO" />}
                        <span className="w-16 text-right font-semibold">{c.ects} ECTS</span>
                        <span className={`w-36 text-right text-xs ${c.grade === 5 ? "font-semibold text-danger" : "text-muted"}`}>{c.grade ? GRADE_LABELS[c.grade] : c.status === "COMPLETED" ? "Passed (no grade)" : "—"}</span>
                        <form action={deleteCourse}>
                          <input type="hidden" name="id" value={c.id} />
                          <button className={btn.ghost} aria-label={`Delete ${c.title}`}><Trash2 size={15} aria-hidden /></button>
                        </form>
                      </li>
                    ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="add-course">
        <Card>
          <h2 id="add-course" className="text-xl font-semibold">Add a course manually</h2>
          <form action={addCourse} className="mt-4 grid gap-4 sm:grid-cols-6">
            <div className="sm:col-span-3"><label htmlFor="title" className="label">Course title</label><input id="title" name="title" required maxLength={160} className="field" /></div>
            <div className="sm:col-span-1"><label htmlFor="code" className="label">Code</label><input id="code" name="code" maxLength={30} className="field" /></div>
            <div className="sm:col-span-1"><label htmlFor="ects" className="label">ECTS</label><input id="ects" name="ects" type="number" step="0.5" min="0.5" max="60" required className="field" /></div>
            <div className="sm:col-span-1">
              <label htmlFor="grade" className="label">Grade</label>
              <select id="grade" name="grade" className="field" defaultValue="">
                <option value="">None / pass</option>
                {[1, 2, 3, 4, 5].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="status" className="label">Status</label>
              <select id="status" name="status" className="field"><option value="COMPLETED">Completed</option><option value="IN_PROGRESS">In progress</option><option value="PLANNED">Planned</option></select>
            </div>
            <div className="sm:col-span-2"><label htmlFor="semester" className="label">Semester</label><input id="semester" name="semester" defaultValue={currentSemesterCode()} pattern="\d{4}[WS]" required className="field" /><p className="hint">e.g. 2025W, 2026S</p></div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2 sm:pt-6"><input type="checkbox" name="recognized" className="h-4 w-4" /> Recognised (Anerkennung)</label>
            <div className="sm:col-span-6"><SubmitButton className={btn.primary} pendingText="Adding…">Add course</SubmitButton></div>
          </form>
        </Card>
      </section>
    </div>
  );
}
