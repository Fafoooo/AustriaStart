import Link from "next/link";
import { ExternalLink, Clock3, ShieldAlert } from "lucide-react";
import type { Condition, Deadline, DeadlineKind, SourceRef } from "@/lib/json";
import { FRESHNESS_DAYS } from "@/lib/config";
import { isStale } from "@/lib/time";
import { CONDITION_META, KIND_META, Notice, StatusBadge, formatDate } from "./ui";

const KIND_ORDER: DeadlineKind[] = ["LEGAL", "UNIVERSITY", "RECOMMENDED", "PROCESSING"];

/** "How much time do you have?" — the four deadline categories are never mixed. */
export function TimeSection({ deadlines, processingTime }: { deadlines: Deadline[]; processingTime?: string | null }) {
  const all = [...deadlines];
  if (processingTime && !all.some((d) => d.kind === "PROCESSING")) {
    all.push({ kind: "PROCESSING", label: "Processing time", detail: processingTime });
  }
  return (
    <section aria-labelledby="time-heading" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 id="time-heading" className="flex items-center gap-2 text-xl font-semibold">
        <Clock3 size={20} className="text-accent" aria-hidden /> How much time do you have?
      </h2>
      {all.length === 0 ? (
        <p className="mt-3 text-sm text-muted">
          No verified deadline is recorded for this procedure. Deadlines may depend on your situation — check with the responsible authority.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {KIND_ORDER.flatMap((kind) =>
            all
              .filter((d) => d.kind === kind)
              .map((d, i) => {
                const meta = KIND_META[kind];
                return (
                  <li key={`${kind}-${i}`} className={`rounded-xl border p-4 ${meta.cls}`}>
                    <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                      <meta.Icon size={14} aria-hidden /> {meta.label}
                    </p>
                    <p className="mt-1 font-semibold text-ink">{d.label}</p>
                    <p className="mt-1 text-sm text-ink/80">{d.detail}</p>
                    {d.sourceUrl && (
                      <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline">
                        Source <ExternalLink size={12} aria-hidden />
                      </a>
                    )}
                  </li>
                );
              }),
          )}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">
        Legal deadlines come from law or the competent authority. University deadlines are set by the university. Recommended timeframes are practical advice. Processing
        times are estimates, not guarantees.
      </p>
    </section>
  );
}

export function ConditionList({ conditions }: { conditions: Condition[] }) {
  if (conditions.length === 0) return null;
  return (
    <ul className="space-y-2.5">
      {conditions.map((c, i) => {
        const meta = CONDITION_META[c.kind] ?? CONDITION_META.OFFICIAL_GUIDANCE;
        return (
          <li key={i} className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-3.5 sm:flex-row sm:items-start sm:gap-3">
            <span className={`w-fit shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${meta.cls}`}>{meta.label}</span>
            <span className="text-sm">
              {c.text}
              {c.sourceUrl && (
                <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-legal underline">
                  source <ExternalLink size={11} aria-hidden />
                </a>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function SourcesBlock({
  sources,
  status,
  lastVerifiedAt,
}: {
  sources: SourceRef[];
  status: string;
  lastVerifiedAt: Date | null;
}) {
  return (
    <section aria-labelledby="sources-heading" className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sources-heading" className="text-xl font-semibold">
          Official sources
        </h2>
        <StatusBadge status={status} />
      </div>
      <p className="mt-1 text-sm text-muted">Last verified: {formatDate(lastVerifiedAt)}</p>
      {sources.length === 0 ? (
        <p className="mt-3 text-sm text-warn">No official source has been recorded yet. Treat this information as unverified.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {sources.map((s, i) => (
            <li key={i} className="py-3">
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-start gap-1.5 font-semibold text-legal hover:underline">
                {s.title} <ExternalLink size={14} className="mt-1 shrink-0" aria-hidden />
              </a>
              <p className="text-xs text-muted">
                {s.publisher} · <span className="break-all">{s.url}</span>
                {s.accessed ? ` · checked ${formatDate(s.accessed)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function FreshnessNotice({ lastVerifiedAt, needsReview }: { lastVerifiedAt: Date | null; needsReview: boolean }) {
  const stale = isStale(lastVerifiedAt);
  if (needsReview) {
    return (
      <div role="alert" className="flex items-start gap-3 rounded-xl border border-danger/40 bg-danger-soft p-4 text-sm">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden />
        <div>
          <strong className="text-danger">Requires review.</strong> A change was detected on an official source this page relies on. Until an editor has reviewed it,
          confirm the details on the official website.
        </div>
      </div>
    );
  }
  if (stale) {
    return (
      <Notice>
        <strong>Not checked recently.</strong> This information has not been verified in the last {FRESHNESS_DAYS} days. Confirm it with the official source.
      </Notice>
    );
  }
  return null;
}

export function RelatedLinks({ items }: { items: { href: string; title: string }[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.href}>
          <Link href={it.href} className="text-sm font-semibold text-legal hover:underline">
            {it.title} →
          </Link>
        </li>
      ))}
    </ul>
  );
}
