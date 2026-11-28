// Typed helpers for JSON-string columns, plus the shared content types.

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export type VerificationStatus =
  | "VERIFIED"
  | "NEEDS_VERIFICATION"
  | "CONFLICTING_SOURCES"
  | "UNAVAILABLE";

export type SourceRef = {
  url: string;
  title: string;
  publisher: string;
  accessed?: string;
};

export type DeadlineKind = "LEGAL" | "UNIVERSITY" | "RECOMMENDED" | "PROCESSING";

export type Deadline = {
  kind: DeadlineKind;
  label: string;
  detail: string;
  sourceUrl?: string | null;
};

export type ConditionKind = "LEGAL_REQUIREMENT" | "OFFICIAL_GUIDANCE" | "RECOMMENDATION";

export type Condition = {
  kind: ConditionKind;
  text: string;
  sourceUrl?: string | null;
};

export type Audience = "ALL" | "EU" | "THIRD_COUNTRY" | "UKRAINE";

export type BenefitTriggers = {
  employment?: string[];
  citizenship?: string[];
  financialDifficulty?: boolean;
  consideringFreelance?: boolean;
};

export type BenefitExclusion = {
  field: string;
  values: string[];
  reason: string;
  sourceUrl?: string;
};
