// Data integrity check for seeded content. Run: npx tsx scripts/check-data.ts
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const KINDS = ["LEGAL", "UNIVERSITY", "RECOMMENDED", "PROCESSING"];
const CHECKLIST_GUIDES = [
  "meldezettel", "health-insurance", "residence-permit-card-collection", "residence-permit-renewal", "ua-temporary-protection",
  "university-registration", "course-registration", "bank-account", "working-while-studying", "tax-returns",
  "self-employment-basics", "scholarships-at-aau", "finanzonline-tax-id",
];

(async () => {
  const g = await db.guide.findMany();
  const cats: Record<string, number> = {};
  g.forEach((x) => (cats[`${x.category}/${x.verificationStatus}`] = (cats[`${x.category}/${x.verificationStatus}`] ?? 0) + 1));
  console.log("guides by category/status:", cats);
  const slugs = new Set(g.map((x) => x.slug));
  console.log("missing checklist guides:", CHECKLIST_GUIDES.filter((s) => !slugs.has(s)));
  console.log("broken related links:", g.flatMap((x) => (JSON.parse(x.relatedSlugs) as string[]).filter((s) => !slugs.has(s)).map((s) => `${x.slug}->${s}`)));
  console.log("invalid deadline kinds:", g.flatMap((x) => (JSON.parse(x.deadlines) as { kind: string }[]).filter((d) => !KINDS.includes(d.kind)).map((d) => `${x.slug}:${d.kind}`)));
  const docs = await db.document.findMany();
  console.log("docs with broken guide links:", docs.flatMap((d) => (JSON.parse(d.relatedGuideSlugs) as string[]).filter((s) => !slugs.has(s)).map((s) => `${d.slug}->${s}`)));
  const b = await db.benefit.findMany();
  console.log("benefit categories:", [...new Set(b.map((x) => x.category))]);
  b.forEach((x) => console.log("  benefit", x.slug, x.verificationStatus, x.triggers, x.exclusions.slice(0, 120)));
  const t = await db.checklistTask.findMany({ include: { user: true } });
  t.forEach((x) => console.log("  task", x.user.name, "|", x.key, "|", x.deadlineKind, "|", x.dueDate?.toISOString().slice(0, 10) ?? "-", "|", (x.deadlineText ?? "").slice(0, 80)));
  await db.$disconnect();
})();
