import { RELEVANCE_TEXT, type RelevanceLabel } from "@/lib/benefits";

const CLS: Record<RelevanceLabel, string> = {
  POTENTIALLY_RELEVANT: "bg-recommend-soft text-recommend border-recommend/30",
  CHECK_ELIGIBILITY: "bg-surface-2 text-ink border-line",
  NOT_ELIGIBLE_CONFIRMED: "bg-danger-soft text-danger border-danger/30",
  NEEDS_VERIFICATION: "bg-warn-soft text-warn border-warn/30",
};

export function RelevanceBadge({ label }: { label: RelevanceLabel }) {
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${CLS[label]}`}>{RELEVANCE_TEXT[label]}</span>;
}
