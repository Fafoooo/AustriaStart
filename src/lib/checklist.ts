// No "server-only" here: the seed script also generates checklists.
import type { PrismaClient } from "@prisma/client";
import { db } from "./db";
import { parseJson, type Deadline, type SourceRef } from "./json";

type Profile = NonNullable<Awaited<ReturnType<typeof db.studentProfile.findUnique>>>;

type Template = {
  key: string;
  title: string;
  description: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  guideSlug?: string;
  documentSlugs?: string[];
  applies: (p: Profile) => boolean;
  /** Computes a due date only from verified, mechanical rules. */
  dueDate?: (p: Profile, legal: Deadline | undefined, verified: boolean) => Date | null;
};

const isThirdCountry = (p: Profile) => p.citizenshipGroup === "THIRD_COUNTRY";

const TEMPLATES: Template[] = [
  {
    key: "register-address",
    title: "Register your address (Meldezettel)",
    description: "Register your residence at the registration office of your municipality.",
    priority: "HIGH",
    guideSlug: "meldezettel",
    documentSlugs: ["meldezettel-form", "passport"],
    applies: (p) => !p.hasMeldezettel,
    dueDate: (p, legal, verified) => {
      if (!p.arrivedAt || !legal || !verified) return null;
      const m = /(\d+)\s*(days|day|Tage|Tagen)/i.exec(`${legal.label} ${legal.detail}`);
      if (!m) return null;
      return new Date(p.arrivedAt.getTime() + Number(m[1]) * 24 * 3600 * 1000);
    },
  },
  {
    key: "health-insurance",
    title: "Arrange health insurance",
    description: "Make sure you are covered by Austrian health insurance (or a recognised EU card).",
    priority: "HIGH",
    guideSlug: "health-insurance",
    documentSlugs: ["e-card", "proof-of-health-insurance"],
    applies: (p) => !p.hasHealthInsurance,
  },
  {
    key: "permit-card",
    title: "Collect your residence permit card",
    description: "Your application is in progress — follow the steps to collect the card once it is ready.",
    priority: "HIGH",
    guideSlug: "residence-permit-card-collection",
    documentSlugs: ["residence-permit-card", "passport"],
    applies: (p) => p.residenceStatus === "PERMIT_PENDING",
  },
  {
    key: "permit-renewal",
    title: "Prepare your residence permit renewal",
    description: "Student residence permits must be extended on time. Prepare proof of study success and other documents.",
    priority: "HIGH",
    guideSlug: "residence-permit-renewal",
    documentSlugs: ["proof-of-study-success", "enrolment-confirmation", "proof-of-financial-means", "proof-of-health-insurance"],
    applies: (p) => isThirdCountry(p) && p.residenceStatus === "STUDENT_PERMIT",
    dueDate: (p, legal, verified) => (legal && verified && p.permitExpiry ? p.permitExpiry : null),
  },
  {
    key: "ua-protection",
    title: "Check your temporary protection status",
    description: "Confirm your Ausweis für Vertriebene is valid and know what applies to you.",
    priority: "HIGH",
    guideSlug: "ua-temporary-protection",
    documentSlugs: ["ausweis-fuer-vertriebene"],
    applies: (p) => p.citizenshipGroup === "UKRAINE" && p.residenceStatus === "TEMPORARY_PROTECTION",
  },
  {
    key: "university-reregistration",
    title: "Re-register for the next semester",
    description: "Pay the ÖH fee (and tuition fee if applicable) within the university deadline to stay enrolled.",
    priority: "HIGH",
    guideSlug: "university-registration",
    documentSlugs: ["enrolment-confirmation"],
    applies: () => true,
  },
  {
    key: "course-registration",
    title: "Register for courses and exams",
    description: "Register for courses and exams in the university system within the registration periods.",
    priority: "MEDIUM",
    guideSlug: "course-registration",
    applies: () => true,
  },
  {
    key: "bank-account",
    title: "Open a bank account",
    description: "An Austrian account (IBAN) makes salary, rent and refunds easier.",
    priority: "MEDIUM",
    guideSlug: "bank-account",
    applies: (p) => !p.hasBankAccount,
  },
  {
    key: "work-rules",
    title: "Check student employment rules",
    description: "Students from third countries need to follow specific rules before starting a job.",
    priority: "HIGH",
    guideSlug: "working-while-studying",
    applies: (p) => isThirdCountry(p) && p.employment !== "NONE",
  },
  {
    key: "tax-review",
    title: "Review your tax situation (Arbeitnehmerveranlagung)",
    description: "If you worked in Austria, you may be able to get a tax or social insurance refund. Check the conditions.",
    priority: "MEDIUM",
    guideSlug: "tax-returns",
    documentSlugs: ["lohnzettel-l16"],
    applies: (p) => ["MARGINAL", "PART_TIME", "FULL_TIME"].includes(p.employment),
  },
  {
    key: "self-employment",
    title: "Understand self-employment obligations",
    description: "Registration, tax and social insurance obligations apply before you start freelancing.",
    priority: "MEDIUM",
    guideSlug: "self-employment-basics",
    applies: (p) => p.employment === "FREELANCE" || p.consideringFreelance,
  },
  {
    key: "scholarships",
    title: "Check scholarship and support options",
    description: "Look at grants and support funds you might qualify for.",
    priority: "LOW",
    guideSlug: "scholarships-at-aau",
    applies: () => true,
  },
  {
    key: "finanzonline",
    title: "Set up FinanzOnline access",
    description: "Needed for tax assessments and refunds.",
    priority: "LOW",
    guideSlug: "finanzonline-tax-id",
    applies: (p) => p.employment !== "NONE",
  },
];

function pickDeadline(deadlines: Deadline[]): Deadline | undefined {
  return (
    deadlines.find((d) => d.kind === "LEGAL") ??
    deadlines.find((d) => d.kind === "UNIVERSITY") ??
    deadlines.find((d) => d.kind === "RECOMMENDED")
  );
}

/**
 * (Re)generates the checklist. Keeps the status and notes of existing tasks,
 * removes open tasks that no longer apply, never deletes completed ones.
 */
export async function generateChecklist(userId: string, client: PrismaClient = db): Promise<void> {
  const db = client;
  const profile = await db.studentProfile.findUnique({ where: { userId } });
  if (!profile) return;

  const guides = await db.guide.findMany({
    where: { slug: { in: TEMPLATES.map((t) => t.guideSlug).filter(Boolean) as string[] } },
  });
  const bySlug = new Map(guides.map((g) => [g.slug, g]));
  const applicable = TEMPLATES.filter((t) => t.applies(profile));

  for (const t of applicable) {
    const guide = t.guideSlug ? bySlug.get(t.guideSlug) : undefined;
    const deadlines = guide ? parseJson<Deadline[]>(guide.deadlines, []) : [];
    const chosen = pickDeadline(deadlines);
    const legal = deadlines.find((d) => d.kind === "LEGAL");
    const verified = guide?.verificationStatus === "VERIFIED";
    const sources = guide ? parseJson<SourceRef[]>(guide.sources, []) : [];
    const due = t.dueDate ? t.dueDate(profile, legal, verified) : null;

    const data = {
      title: t.title,
      description: t.description,
      priority: t.priority,
      guideSlug: guide ? t.guideSlug : null,
      documentSlugs: JSON.stringify(t.documentSlugs ?? []),
      deadlineKind: chosen?.kind ?? null,
      deadlineText: chosen ? `${chosen.label}: ${chosen.detail}` : null,
      dueDate: due,
      sourceUrl: chosen?.sourceUrl ?? sources[0]?.url ?? null,
    };
    await db.checklistTask.upsert({
      where: { userId_key: { userId, key: t.key } },
      create: { userId, key: t.key, ...data },
      update: data,
    });
  }

  await db.checklistTask.deleteMany({
    where: { userId, status: "OPEN", key: { notIn: applicable.map((t) => t.key) } },
  });
}
