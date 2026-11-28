import Link from "next/link";
import type { Metadata } from "next";
import { ExternalLink, Lock, FileUp, PencilLine, FlaskConical, KeyRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiEnabled, DEMO_MODE } from "@/lib/config";
import { parseJson } from "@/lib/json";
import { uploadTranscript, extractTranscript, importExtracted, deleteTranscript, loadDemoAcademicData } from "@/app/actions/student";
import { Card, Notice, StatusBadge, btn, formatDate } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export const metadata: Metadata = { title: "Connect your university account" };

type Extracted = { courses: { title: string; code: string | null; ects: number; grade: number | null; semester: string | null; recognized: boolean }[]; notes: string };

export default async function ConnectPage(props: PageProps<"/dashboard/connect">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const [profile, connection, uploads] = await Promise.all([
    db.studentProfile.findUnique({ where: { userId: user.id }, include: { university: true } }),
    db.universityConnection.findUnique({ where: { userId: user.id } }),
    db.transcriptUpload.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const uni = profile?.university;
  const ai = aiEnabled();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Connect your university account</h1>
        <p className="mt-1 text-sm text-muted">
          Bring your academic information into AustriaStart — only through methods that are authorised and under your control.
        </p>
      </div>

      {typeof sp.error === "string" && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      {sp.uploaded && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">Transcript uploaded and stored privately.</p>}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex gap-3">
            <KeyRound size={22} className="mt-0.5 text-muted" aria-hidden />
            <div>
              <h2 className="font-sans text-lg font-semibold">Direct connection with {uni?.shortName ?? "your university"}</h2>
              <p className="mt-1 text-sm text-muted">Live sync of courses, grades and exams through an official API or single sign-on.</p>
            </div>
          </div>
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-bold text-muted">
            {uni?.integrationStatus === "VERIFIED" ? "Available" : "Not available yet"}
          </span>
        </div>
        <div className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">
          <p>
            <strong>Status:</strong>{" "}
            {uni?.integrationNotes ??
              "No authorised data-sharing interface between AustriaStart and the university exists. We will not build one without the university’s approval."}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-muted"><Lock size={14} aria-hidden /> AustriaStart never asks for your university password and never signs in to university portals on your behalf.</p>
        </div>
        <button disabled className={`${btn.secondary} mt-4 cursor-not-allowed`} aria-describedby="sso-note">Connect via university login</button>
        <p id="sso-note" className="hint">Disabled — this button only becomes active once an authorised integration exists.</p>
        {uni?.portalUrl && (
          <a href={uni.portalUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-legal underline">
            Open {uni.portalName ?? "the university portal"} to download your transcript <ExternalLink size={13} aria-hidden />
          </a>
        )}
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <FileUp size={22} className="text-accent" aria-hidden />
          <h2 className="mt-2 font-sans text-lg font-semibold">Upload your Transcript of Records</h2>
          <p className="mt-1 text-sm text-muted">
            Download your transcript (PDF) from the university portal and upload it here. It is stored privately and only visible to you.{" "}
            {ai ? "AI extraction suggests course rows for you to check before importing." : "AI extraction is off (no API key) — add courses manually after uploading."}
          </p>
          <form action={uploadTranscript} className="mt-4 space-y-3">
            <label htmlFor="file" className="label">PDF, max 5 MB</label>
            <input id="file" name="file" type="file" accept="application/pdf,.pdf" required className="field text-sm" />
            <p className="hint">You are sharing personal academic information. You can delete the file at any time.</p>
            <SubmitButton className={btn.primary} pendingText="Uploading…">Upload transcript</SubmitButton>
          </form>
        </Card>
        <Card>
          <PencilLine size={22} className="text-accent" aria-hidden />
          <h2 className="mt-2 font-sans text-lg font-semibold">Enter results manually</h2>
          <p className="mt-1 text-sm text-muted">Add courses, ECTS and grades yourself in the academic dashboard.</p>
          <Link href="/dashboard/academic#add-course" className={`${btn.secondary} mt-4`}>Add courses</Link>
          {DEMO_MODE && (
            <div className="mt-6 border-t border-line pt-5">
              <p className="flex items-center gap-2 font-semibold text-demo"><FlaskConical size={16} aria-hidden /> Demo mode</p>
              <p className="mt-1 text-sm text-muted">Load clearly labelled DEMO academic data to explore the dashboard.</p>
              <form action={loadDemoAcademicData} className="mt-3"><button className={btn.small}>Load DEMO data</button></form>
            </div>
          )}
        </Card>
      </div>

      <p className="text-sm text-muted">
        Current source of your academic data: <strong className="text-ink">{({ NOT_CONNECTED: "none", DEMO: "DEMO DATA", TRANSCRIPT: "transcript upload", MANUAL: "manual entry", OFFICIAL: "official integration" } as Record<string, string>)[connection?.mode ?? "NOT_CONNECTED"]}</strong>
        {connection?.connectedAt ? ` · since ${formatDate(connection.connectedAt)}` : ""}
      </p>

      {uploads.length > 0 && (
        <section aria-labelledby="uploads">
          <h2 id="uploads" className="text-xl font-semibold">Your transcripts</h2>
          <ul className="mt-4 space-y-4">
            {uploads.map((u) => {
              const ex = parseJson<Extracted | null>(u.extracted, null);
              return (
                <li key={u.id}>
                  <Card>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold">{u.filename}</p>
                        <p className="text-xs text-muted">{Math.round(u.size / 1024)} KB · uploaded {formatDate(u.createdAt)} · {u.status.toLowerCase()}</p>
                      </div>
                      <div className="flex gap-2">
                        {ai && u.status === "UPLOADED" && (
                          <form action={extractTranscript}>
                            <input type="hidden" name="id" value={u.id} />
                            <SubmitButton className={btn.small} pendingText="Reading transcript…">Extract courses with AI</SubmitButton>
                          </form>
                        )}
                        <form action={deleteTranscript}>
                          <input type="hidden" name="id" value={u.id} />
                          <button className={btn.danger}>Delete file</button>
                        </form>
                      </div>
                    </div>
                    {ex && u.status === "EXTRACTED" && (
                      <form action={importExtracted} className="mt-4">
                        <input type="hidden" name="id" value={u.id} />
                        <Notice tone="info">Check every row against your transcript. Only selected rows are imported. AI extraction can make mistakes.</Notice>
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full min-w-[560px] text-sm">
                            <thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2">Import</th><th>Course</th><th>ECTS</th><th>Grade</th><th>Semester</th></tr></thead>
                            <tbody>
                              {ex.courses.map((c, i) => (
                                <tr key={i} className="border-b border-line">
                                  <td className="py-2"><input type="checkbox" name="row" value={i} defaultChecked aria-label={`Import ${c.title}`} className="h-4 w-4" /></td>
                                  <td>{c.title}{c.recognized ? " (recognised)" : ""}</td>
                                  <td>{c.ects}</td>
                                  <td>{c.grade ?? "—"}</td>
                                  <td><input name={`semester-${i}`} defaultValue={c.semester ?? ""} placeholder="2025W" aria-label={`Semester for ${c.title}`} className="field !w-24 !py-1" /></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {ex.notes && <p className="mt-2 text-xs text-muted">Extraction note: {ex.notes}</p>}
                        <SubmitButton className={`${btn.primary} mt-4`} pendingText="Importing…">Import selected courses</SubmitButton>
                      </form>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Card>
        <h2 className="font-sans text-sm font-bold uppercase tracking-wide text-muted">University integration research</h2>
        <p className="mt-2 text-sm">We documented which integration routes exist and which are not available. </p>
        <div className="mt-3 flex items-center gap-2"><StatusBadge status={uni?.integrationStatus === "VERIFIED" ? "VERIFIED" : "NEEDS_VERIFICATION"} /><span className="text-xs text-muted">Official integration status</span></div>
      </Card>
    </div>
  );
}
