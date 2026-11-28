import Link from "next/link";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import { search, type SearchKind } from "@/lib/search";
import { Container, StatusBadge, EmptyState, DemoBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Search" };

const KINDS: { k: SearchKind; label: string }[] = [
  { k: "guide", label: "Guides & procedures" },
  { k: "document", label: "Documents" },
  { k: "benefit", label: "Benefits" },
  { k: "place", label: "Places" },
];

export default async function SearchPage(props: PageProps<"/search">) {
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  const kind = typeof sp.type === "string" && KINDS.some((x) => x.k === sp.type) ? (sp.type as SearchKind) : null;
  const results = q ? await search(q, { kinds: kind ? [kind] : undefined, limit: 40 }) : [];
  const counts = new Map<SearchKind, number>();
  if (q) (await search(q, { limit: 200 })).forEach((r) => counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1));

  return (
    <Container className="py-10">
      <h1 className="text-3xl font-semibold">Search AustriaStart</h1>
      <form action="/search" role="search" className="mt-5 flex max-w-2xl gap-2">
        <label htmlFor="q" className="sr-only">Search</label>
        <input id="q" name="q" defaultValue={q} autoFocus placeholder="Meldezettel, tax refund, ECTS, e-card, Ausweis für Vertriebene…" className="field !py-3 text-base" />
        {kind && <input type="hidden" name="type" value={kind} />}
        <button className="inline-flex items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-semibold text-paper">
          <Search size={16} aria-hidden /> Search
        </button>
      </form>
      {q && (
        <nav aria-label="Filter results" className="mt-5 flex flex-wrap gap-2">
          <Link href={`/search?q=${encodeURIComponent(q)}`} className={`rounded-full border px-3 py-1 text-sm ${!kind ? "border-ink bg-ink text-paper" : "border-line bg-surface"}`}>
            All ({[...counts.values()].reduce((a, b) => a + b, 0)})
          </Link>
          {KINDS.map((x) => (
            <Link key={x.k} href={`/search?q=${encodeURIComponent(q)}&type=${x.k}`} className={`rounded-full border px-3 py-1 text-sm ${kind === x.k ? "border-ink bg-ink text-paper" : "border-line bg-surface"}`}>
              {x.label} ({counts.get(x.k) ?? 0})
            </Link>
          ))}
        </nav>
      )}
      <div className="mt-8">
        {!q ? (
          <p className="text-sm text-muted">Search across guides, documents, procedures, university resources, benefits and useful places.</p>
        ) : results.length === 0 ? (
          <EmptyState title="No results" action={{ href: `/assistant?q=${encodeURIComponent(q)}`, label: "Ask the assistant instead" }}>
            Try the German term, or ask the assistant in your own words.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {results.map((r) => (
              <li key={`${r.kind}-${r.slug}`}>
                <Link href={r.url} className="block p-5 hover:bg-paper">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    {KINDS.find((k) => k.k === r.kind)?.label}
                    {r.isDemo && <DemoBadge />}
                  </div>
                  <p className="mt-1 font-semibold">{r.title}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{r.snippet}</p>
                  <div className="mt-2"><StatusBadge status={r.verificationStatus} /></div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}
