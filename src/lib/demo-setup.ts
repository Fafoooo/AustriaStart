// DEMO DATA for the monitoring scenario. Imported by the seed script and by
// admin demo tools, so it must not import "server-only" modules.
import { createHash } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export const DEMO_GUIDE_SLUG = "demo-reregistration-deadline-example";
// Deliberately on the reserved ".invalid" TLD so it can never be mistaken for (or resolve to) a real page.
export const DEMO_SOURCE_URL = "https://demo-source.austriastart.invalid/simulated-reregistration-notice";

const BASE_DEADLINES = [
  {
    kind: "UNIVERSITY",
    label: "[DEMO] Re-registration period (simulated)",
    detail: "DEMO DATA: In this simulated example, students re-register by paying the ÖH fee by 30 November.",
    sourceUrl: null,
  },
];

export const DEMO_GUIDE = {
  slug: DEMO_GUIDE_SLUG,
  title: "[DEMO] Re-registration deadline — monitoring example",
  category: "UNIVERSITY",
  summary: "DEMO DATA. A simulated guide used to demonstrate how AustriaStart detects and reviews changes on official pages. Not real guidance.",
  whoNeedsIt: "Nobody — demonstration only.",
  audience: JSON.stringify(["ALL"]),
  whenToComplete: "Demonstration only.",
  steps: JSON.stringify(["This is a simulated guide. See the real guide “University registration” for actual information."]),
  documents: JSON.stringify([]),
  whereToApply: "Simulated",
  costs: "DEMO: ÖH fee (simulated amount, not real)",
  processingTime: null,
  deadlines: JSON.stringify(BASE_DEADLINES),
  conditions: JSON.stringify([]),
  commonMistakes: JSON.stringify([]),
  relatedSlugs: JSON.stringify(["university-registration"]),
  sources: JSON.stringify([{ url: DEMO_SOURCE_URL, title: "Simulated re-registration notice (DEMO)", publisher: "DEMO DATA — not a real page", accessed: "2026-11-27" }]),
  verificationStatus: "NEEDS_VERIFICATION",
  isDemo: true,
};

export const DEMO_BASELINE_TEXT = [
  "DEMO DATA — simulated page content",
  "Re-registration for the summer semester",
  "To continue your studies you must re-register each semester.",
  "Re-registration period: until 30 November.",
  "Re-registration is completed by paying the ÖH fee.",
  "Contact: Study Services (simulated)",
].join("\n");

export const DEMO_CHANGED_TEXT = [
  "DEMO DATA — simulated page content",
  "Re-registration for the summer semester",
  "To continue your studies you must re-register each semester.",
  "Re-registration period: until 15 November.",
  "Re-registration is completed by paying the ÖH fee. Late re-registration is possible during the extension period (Nachfrist).",
  "Contact: Study Services (simulated)",
].join("\n");

export const DEMO_PROPOSED_EDITS = [
  {
    contentType: "GUIDE",
    slug: DEMO_GUIDE_SLUG,
    field: "deadlines",
    newValue: JSON.stringify([
      {
        kind: "UNIVERSITY",
        label: "[DEMO] Re-registration period (simulated)",
        detail: "DEMO DATA: In this simulated example, the re-registration period now ends on 15 November; a later extension period (Nachfrist) is mentioned.",
        sourceUrl: DEMO_SOURCE_URL,
      },
    ]),
    rationale: "DEMO: the simulated page changed the end of the re-registration period from 30 November to 15 November.",
  },
];

export async function resetDemoMonitoring(db: PrismaClient): Promise<void> {
  await db.guide.upsert({ where: { slug: DEMO_GUIDE_SLUG }, create: { ...DEMO_GUIDE, lastVerifiedAt: new Date() }, update: { ...DEMO_GUIDE, needsReview: false, lastVerifiedAt: new Date() } });
  await db.contentRevision.deleteMany({ where: { slug: DEMO_GUIDE_SLUG } });
  const existing = await db.monitoredSource.findUnique({ where: { url: DEMO_SOURCE_URL } });
  if (existing) await db.monitoredSource.delete({ where: { id: existing.id } });
  const source = await db.monitoredSource.create({
    data: {
      name: "[DEMO] Simulated re-registration notice",
      url: DEMO_SOURCE_URL,
      organization: "DEMO DATA (simulated page — not a real university website)",
      category: "University requirements",
      sourceType: "HTML",
      linkedContent: JSON.stringify([{ type: "GUIDE", slug: DEMO_GUIDE_SLUG }]),
      status: "ACTIVE",
      isDemo: true,
      lastCheckedAt: new Date(Date.now() - 2 * 86400000),
      lastSuccessAt: new Date(Date.now() - 2 * 86400000),
    },
  });
  await db.sourceSnapshot.create({
    data: {
      sourceId: source.id,
      text: DEMO_BASELINE_TEXT,
      contentHash: createHash("sha256").update(DEMO_BASELINE_TEXT).digest("hex"),
      httpStatus: 200,
      isDemo: true,
      fetchedAt: new Date(Date.now() - 2 * 86400000),
    },
  });
}
