// Lightweight, accessible SVG charts (no client JS). Colours come from tokens.

export function ProgressRing({ value, total, label, size = 132 }: { value: number; total: number | null; label: string; size?: number }) {
  const pct = total ? Math.min(value / total, 1) : 0;
  const C = 2 * Math.PI * 15.5;
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" role="img" aria-label={`${value}${total ? ` of ${total}` : ""} ${label}`}>
      <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--surface-2)" strokeWidth="3.2" />
      {total ? (
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--accent)" strokeWidth="3.2" strokeDasharray={`${pct * C} ${C}`} strokeLinecap="round" transform="rotate(-90 18 18)" />
      ) : null}
      <text x="18" y="18" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="var(--ink)">{value}</text>
      <text x="18" y="23.5" textAnchor="middle" fontSize="3.1" fill="var(--muted)">{total ? `of ${total} ECTS` : "ECTS"}</text>
    </svg>
  );
}

export function SemesterBars({
  data,
}: {
  data: { label: string; completed: number; inProgress: number }[];
}) {
  if (data.length === 0) return <p className="text-sm text-muted">No semester data yet.</p>;
  const max = Math.max(30, ...data.map((d) => d.completed + d.inProgress));
  return (
    <figure>
      <div className="flex h-48 items-end gap-3 border-b border-line pb-1" role="img" aria-label="ECTS per semester">
        {data.map((d) => {
          const h1 = (d.completed / max) * 100;
          const h2 = (d.inProgress / max) * 100;
          return (
            <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end">
              <span className="mb-1 text-xs font-semibold">{d.completed + d.inProgress}</span>
              <div className="flex w-full max-w-12 flex-col justify-end overflow-hidden rounded-t-md" style={{ height: `${h1 + h2}%` }}>
                {d.inProgress > 0 && (
                  <div className="w-full" style={{ height: `${(h2 / (h1 + h2)) * 100}%`, background: "repeating-linear-gradient(45deg,var(--uni-soft),var(--uni-soft) 4px,var(--surface-2) 4px,var(--surface-2) 8px)", borderTop: "2px solid var(--uni)" }} />
                )}
                {d.completed > 0 && <div className="w-full flex-1 bg-ink" />}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-[11px] text-muted">{d.label}</span>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-ink" aria-hidden /> Completed</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm border-t-2 border-uni bg-uni-soft" aria-hidden /> In progress</span>
      </figcaption>
    </figure>
  );
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-muted"><span>{label}</span><span>{pct}%</span></div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full bg-ok" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
