"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { assertSafeUrl, checkSource, recordSnapshot, applyApprovedChange, clearReviewFlagsIfResolved } from "@/lib/monitor";
import { DEMO_CHANGED_TEXT, DEMO_PROPOSED_EDITS, DEMO_SOURCE_URL, resetDemoMonitoring } from "@/lib/demo-setup";
import { generateChecklist } from "@/lib/checklist";
import { demoCourses } from "@/lib/demo-data";
import { DEMO_MODE } from "@/lib/config";

// ── Sources ──

const SourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  url: z.string().trim().url().max(500),
  organization: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  linked: z.string().max(500).optional(),
});

export async function addSource(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = SourceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`/admin/sources?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Invalid source")}`);
  try {
    await assertSafeUrl(parsed.data.url);
  } catch (e) {
    redirect(`/admin/sources?error=${encodeURIComponent(e instanceof Error ? e.message : "URL not allowed")}`);
  }
  // linked: "GUIDE:meldezettel, DOCUMENT:passport"
  const linked = (parsed.data.linked ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [type, slug] = s.split(":");
      return { type: type?.toUpperCase(), slug };
    })
    .filter((l) => ["GUIDE", "DOCUMENT", "BENEFIT"].includes(l.type ?? "") && l.slug);
  const exists = await db.monitoredSource.findUnique({ where: { url: parsed.data.url } });
  if (exists) redirect("/admin/sources?error=This%20URL%20is%20already%20registered");
  const s = await db.monitoredSource.create({
    data: { name: parsed.data.name, url: parsed.data.url, organization: parsed.data.organization, category: parsed.data.category, linkedContent: JSON.stringify(linked) },
  });
  await audit(admin.id, "SOURCE_ADDED", "MonitoredSource", s.id);
  redirect("/admin/sources?ok=added");
}

export async function checkSourceNow(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const source = await db.monitoredSource.findUnique({ where: { id } });
  if (!source) redirect("/admin/sources");
  if (source.isDemo) redirect("/admin/sources?error=Demo%20sources%20are%20simulated%20%E2%80%94%20use%20%22Simulate%20change%22");
  const result = await checkSource(id, admin.id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/sources?${result.ok ? "ok" : "error"}=${encodeURIComponent(result.message)}`);
}

export async function togglePause(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const s = await db.monitoredSource.findUnique({ where: { id } });
  if (!s) return;
  await db.monitoredSource.update({ where: { id }, data: { status: s.status === "PAUSED" ? "ACTIVE" : "PAUSED" } });
  await audit(admin.id, s.status === "PAUSED" ? "SOURCE_RESUMED" : "SOURCE_PAUSED", "MonitoredSource", id);
  revalidatePath("/admin/sources");
}

export async function simulateDemoChange(): Promise<void> {
  const admin = await requireAdmin();
  if (!DEMO_MODE) redirect("/admin/sources");
  const source = await db.monitoredSource.findUnique({ where: { url: DEMO_SOURCE_URL } });
  if (!source) redirect("/admin/demo?error=Reset%20the%20demo%20first");
  const result = await recordSnapshot(source.id, DEMO_CHANGED_TEXT, 200, true);
  if (!result.changeId) redirect("/admin/changes?error=Simulated%20change%20already%20recorded%20%E2%80%94%20reset%20the%20demo%20to%20run%20it%20again");
  const change = await db.detectedChange.findUniqueOrThrow({ where: { id: result.changeId } });
  if (change.proposedEdits === "[]") {
    await db.detectedChange.update({ where: { id: change.id }, data: { proposedEdits: JSON.stringify(DEMO_PROPOSED_EDITS) } });
  }
  await audit(admin.id, "DEMO_CHANGE_SIMULATED", "DetectedChange", change.id);
  redirect(`/admin/changes/${change.id}`);
}

// ── Review ──

export async function reviewChange(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 1000) || null;
  const change = await db.detectedChange.findUnique({ where: { id } });
  if (!change || !["APPROVED", "REJECTED", "NEEDS_VERIFICATION"].includes(decision)) redirect("/admin/changes");
  if (change.status === "APPROVED" || change.status === "REJECTED") redirect(`/admin/changes/${id}?error=Already%20reviewed`);
  if (decision === "APPROVED") await applyApprovedChange(id, admin.id);
  await db.detectedChange.update({ where: { id }, data: { status: decision, reviewerId: admin.id, reviewNote: note ?? change.reviewNote, reviewedAt: new Date() } });
  if (decision === "REJECTED") await clearReviewFlagsIfResolved(id);
  await audit(admin.id, `CHANGE_${decision}`, "DetectedChange", id, note ?? undefined);
  revalidatePath("/", "layout");
  redirect(`/admin/changes/${id}?ok=${decision}`);
}

// ── Content verification ──

const TYPES = ["GUIDE", "DOCUMENT", "BENEFIT", "PLACE"] as const;

export async function setVerification(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const type = String(formData.get("type") ?? "") as (typeof TYPES)[number];
  const slug = String(formData.get("slug") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!TYPES.includes(type) || !["VERIFIED", "NEEDS_VERIFICATION", "CONFLICTING_SOURCES", "UNAVAILABLE"].includes(status)) return;
  const data = { verificationStatus: status, ...(status === "VERIFIED" ? { lastVerifiedAt: new Date() } : {}) };
  const model = { GUIDE: db.guide, DOCUMENT: db.document, BENEFIT: db.benefit, PLACE: db.place }[type] as unknown as {
    updateMany: (args: { where: { slug: string }; data: Record<string, unknown> }) => Promise<unknown>;
  };
  await model.updateMany({ where: { slug }, data });
  await db.contentRevision.create({ data: { contentType: type, slug, field: "verificationStatus", after: status, actorId: admin.id } });
  await audit(admin.id, "VERIFICATION_SET", type, slug, status);
  revalidatePath("/", "layout");
}

const GuideEditSchema = z.object({
  slug: z.string(),
  summary: z.string().trim().min(5).max(600),
  whereToApply: z.string().trim().max(600),
  costs: z.string().trim().max(400),
  processingTime: z.string().trim().max(400),
  note: z.string().trim().max(300).optional(),
});

export async function editGuide(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = GuideEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`/admin/content?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Invalid")}`);
  const g = await db.guide.findUnique({ where: { slug: parsed.data.slug } });
  if (!g) redirect("/admin/content");
  const fields = ["summary", "whereToApply", "costs", "processingTime"] as const;
  const update: Record<string, string | null> = {};
  for (const f of fields) {
    const v = parsed.data[f] || null;
    if ((g[f] ?? null) !== v) {
      update[f] = v;
      await db.contentRevision.create({ data: { contentType: "GUIDE", slug: g.slug, field: f, before: g[f], after: v, actorId: admin.id, note: parsed.data.note || null } });
    }
  }
  if (Object.keys(update).length) await db.guide.update({ where: { slug: g.slug }, data: update });
  await audit(admin.id, "GUIDE_EDITED", "Guide", g.slug, Object.keys(update).join(","));
  revalidatePath("/", "layout");
  redirect(`/admin/content?ok=${encodeURIComponent(`Saved ${g.title}`)}`);
}

// ── AI answer review ──

export async function resolveFlag(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  await db.message.updateMany({ where: { id }, data: { flagged: false, flagReason: `Resolved by admin: ${String(formData.get("note") ?? "").slice(0, 200)}` } });
  await audit(admin.id, "ANSWER_FLAG_RESOLVED", "Message", id);
  revalidatePath("/admin/answers");
}

// ── Demo data ──

export async function resetDemo(): Promise<void> {
  const admin = await requireAdmin();
  if (!DEMO_MODE) redirect("/admin");
  await resetDemoMonitoring(db);
  const student = await db.user.findFirst({ where: { isDemo: true, role: "STUDENT" } });
  if (student) {
    await db.course.deleteMany({ where: { userId: student.id } });
    await db.course.createMany({ data: demoCourses().map((c) => ({ ...c, userId: student.id })) });
    await db.checklistTask.deleteMany({ where: { userId: student.id } });
    await db.conversation.deleteMany({ where: { userId: student.id } });
    await generateChecklist(student.id);
  }
  await audit(admin.id, "DEMO_RESET", "Demo", null);
  revalidatePath("/", "layout");
  redirect("/admin/demo?ok=1");
}
