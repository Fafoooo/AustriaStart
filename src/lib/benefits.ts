// Personalised benefit discovery. This never decides eligibility: it only
// flags potential relevance from what the student told us, and applies
// exclusions that are explicitly sourced in the research data.

import { parseJson, type BenefitExclusion, type BenefitTriggers } from "./json";

export type RelevanceLabel =
  | "POTENTIALLY_RELEVANT"
  | "CHECK_ELIGIBILITY"
  | "NOT_ELIGIBLE_CONFIRMED"
  | "NEEDS_VERIFICATION";

export const RELEVANCE_TEXT: Record<RelevanceLabel, string> = {
  POTENTIALLY_RELEVANT: "Potentially relevant",
  CHECK_ELIGIBILITY: "Check eligibility",
  NOT_ELIGIBLE_CONFIRMED: "Not eligible based on confirmed information",
  NEEDS_VERIFICATION: "Needs verification",
};

export type ProfileFacts = {
  citizenshipGroup: string;
  employment: string;
  financialDifficulty: boolean;
  consideringFreelance: boolean;
  residenceStatus: string;
};

const EMPLOYMENT_TEXT: Record<string, string> = {
  MARGINAL: "you have a marginal (geringfügig) job",
  PART_TIME: "you work part-time",
  FULL_TIME: "you work full-time",
  FREELANCE: "you work freelance / self-employed",
  REMOTE_FOREIGN: "you work remotely for a foreign employer",
  NONE: "you are not currently working",
};

export type BenefitLike = {
  slug: string;
  verificationStatus: string;
  triggers: string;
  exclusions: string;
};

export function evaluateBenefit(
  b: BenefitLike,
  p: ProfileFacts | null,
): { label: RelevanceLabel; reasons: string[]; matched: boolean } {
  const triggers = parseJson<BenefitTriggers>(b.triggers, {});
  const exclusions = parseJson<BenefitExclusion[]>(b.exclusions, []);
  const reasons: string[] = [];

  if (!p) {
    return {
      label: b.verificationStatus === "VERIFIED" ? "CHECK_ELIGIBILITY" : "NEEDS_VERIFICATION",
      reasons: ["Sign in and complete your profile to see whether this may apply to you."],
      matched: false,
    };
  }

  for (const ex of exclusions) {
    const value = (p as Record<string, unknown>)[ex.field];
    if (typeof value === "string" && ex.values.includes(value) && ex.sourceUrl) {
      return { label: "NOT_ELIGIBLE_CONFIRMED", reasons: [ex.reason], matched: false };
    }
  }

  let matched = false;
  if (triggers.employment?.includes(p.employment)) {
    matched = true;
    reasons.push(`You told us ${EMPLOYMENT_TEXT[p.employment] ?? "about your employment"}.`);
  }
  if (triggers.citizenship?.includes(p.citizenshipGroup)) {
    matched = true;
    reasons.push(
      p.citizenshipGroup === "UKRAINE"
        ? "It includes provisions for people from Ukraine."
        : p.citizenshipGroup === "EU"
          ? "It applies to EU/EEA citizens."
          : "It applies to third-country students.",
    );
  }
  if (triggers.financialDifficulty && p.financialDifficulty) {
    matched = true;
    reasons.push("You indicated you could use financial support.");
  }
  if (triggers.consideringFreelance && (p.consideringFreelance || p.employment === "FREELANCE")) {
    matched = true;
    reasons.push("You are considering or doing freelance work.");
  }

  const hasTriggers = Object.keys(triggers).length > 0;
  if (b.verificationStatus !== "VERIFIED") {
    return {
      label: "NEEDS_VERIFICATION",
      reasons: [...reasons, "Our information for this item still needs verification."],
      matched,
    };
  }
  if (matched) return { label: "POTENTIALLY_RELEVANT", reasons, matched };
  return {
    label: "CHECK_ELIGIBILITY",
    reasons: hasTriggers ? ["Nothing in your profile points to this yet — check the conditions."] : [],
    matched: false,
  };
}
