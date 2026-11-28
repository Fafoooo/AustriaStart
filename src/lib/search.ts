import "server-only";
import { db } from "./db";
import { parseJson, type Condition, type Deadline, type SourceRef } from "./json";

export type SearchKind = "guide" | "document" | "benefit" | "place";

export type SearchItem = {
  kind: SearchKind;
  slug: string;
  title: string;
  category: string;
  snippet: string;
  url: string;
  verificationStatus: string;
  lastVerifiedAt: Date | null;
  isDemo: boolean;
  sources: SourceRef[];
  /** Full plain-text body used for retrieval (RAG) and scoring. */
  body: string;
};

const SYNONYMS: Record<string, string[]> = {
  meldezettel: ["registration", "address", "meldung", "register"],
  address: ["meldezettel", "registration"],
  residence: ["aufenthaltsbewilligung", "permit", "visa", "nag"],
  permit: ["aufenthaltsbewilligung", "residence"],
  renew: ["renewal", "extension", "verlängerung", "extend"],
  renewal: ["renew", "extension", "verlängerung"],
  tax: ["arbeitnehmerveranlagung", "finanzonline", "refund", "steuer", "lohnsteuer"],
  refund: ["arbeitnehmerveranlagung", "rückerstattung", "tax"],
  insurance: ["ögk", "versicherung", "e-card", "selbstversicherung"],
  health: ["ögk", "insurance", "doctor", "e-card"],
  work: ["job", "employment", "beschäftigung", "arbeit"],
  job: ["work", "employment"],
  ects: ["credits", "study success", "studienerfolg", "progress"],
  grant: ["studienbeihilfe", "scholarship", "stipendium"],
  scholarship: ["grant", "stipendium", "studienbeihilfe"],
  ukraine: ["ukrainian", "vertriebene", "temporary protection", "україна"],
  remote: ["telearbeit", "homeoffice", "home office"],
  freelance: ["self-employment", "selbständig", "gewerbe"],
  bank: ["account", "konto"],
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
}

function tokens(s: string): string[] {
  return normalize(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1);
}

const STOP = new Set(
  "the a an and or of to in for is i my do can how what where when which with on at be are as it me if get have need".split(
    " ",
  ),
);

function expand(query: string): string[] {
  const base = tokens(query).filter((t) => !STOP.has(t));
  const out = new Set(base);
  for (const t of base) {
    for (const [k, syns] of Object.entries(SYNONYMS)) {
      if (normalize(k) === t || t.startsWith(normalize(k))) syns.forEach((s) => tokens(s).forEach((x) => out.add(x)));
    }
  }
  return [...out];
}

export async function loadCorpus(): Promise<SearchItem[]> {
  const [guides, documents, benefits, places] = await Promise.all([
    db.guide.findMany(),
    db.document.findMany(),
    db.benefit.findMany(),
    db.place.findMany(),
  ]);

  const items: SearchItem[] = [];
  for (const g of guides) {
    const steps = parseJson<string[]>(g.steps, []);
    const deadlines = parseJson<Deadline[]>(g.deadlines, []);
    const conditions = parseJson<Condition[]>(g.conditions, []);
    const docs = parseJson<string[]>(g.documents, []);
    items.push({
      kind: "guide",
      slug: g.slug,
      title: g.title,
      category: g.category,
      snippet: g.summary,
      url: g.category === "UKRAINE" ? `/ukraine/${g.slug}` : `/guides/${g.slug}`,
      verificationStatus: g.verificationStatus,
      lastVerifiedAt: g.lastVerifiedAt,
      isDemo: g.isDemo,
      sources: parseJson<SourceRef[]>(g.sources, []),
      body: [
        g.title,
        g.summary,
        `Who needs it: ${g.whoNeedsIt}`,
        `When: ${g.whenToComplete}`,
        steps.length ? `Steps: ${steps.map((s, i) => `${i + 1}. ${s}`).join(" ")}` : "",
        docs.length ? `Required documents: ${docs.join("; ")}` : "",
        g.whereToApply ? `Where to apply: ${g.whereToApply}` : "",
        g.costs ? `Costs: ${g.costs}` : "Costs: not verified",
        g.processingTime ? `Processing time: ${g.processingTime}` : "",
        ...deadlines.map((d) => `Deadline [${d.kind}] ${d.label}: ${d.detail}`),
        ...conditions.map((c) => `[${c.kind}] ${c.text}`),
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }
  for (const d of documents) {
    const deadlines = parseJson<Deadline[]>(d.deadlines, []);
    items.push({
      kind: "document",
      slug: d.slug,
      title: d.name,
      category: "DOCUMENT",
      snippet: d.whatItIs,
      url: `/documents/${d.slug}`,
      verificationStatus: d.verificationStatus,
      lastVerifiedAt: d.lastVerifiedAt,
      isDemo: d.isDemo,
      sources: parseJson<SourceRef[]>(d.sources, []),
      body: [
        d.name,
        d.whatItIs,
        `Why needed: ${d.whyNeeded}`,
        `Who: ${d.whoNeedsIt}`,
        `When: ${d.whenRequired}`,
        `Where to obtain: ${d.whereToObtain}`,
        `How to complete: ${d.howToComplete}`,
        `How to submit: ${d.howToSubmit}`,
        d.authority ? `Authority: ${d.authority}` : "",
        d.costs ? `Costs: ${d.costs}` : "",
        d.processingTime ? `Processing: ${d.processingTime}` : "",
        ...deadlines.map((x) => `Deadline [${x.kind}] ${x.label}: ${x.detail}`),
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }
  for (const b of benefits) {
    const conditions = parseJson<Condition[]>(b.conditions, []);
    items.push({
      kind: "benefit",
      slug: b.slug,
      title: b.name,
      category: b.category,
      snippet: b.provides,
      url: `/benefits/${b.slug}`,
      verificationStatus: b.verificationStatus,
      lastVerifiedAt: b.lastVerifiedAt,
      isDemo: b.isDemo,
      sources: parseJson<SourceRef[]>(b.sources, []),
      body: [
        b.name,
        b.provides,
        `Who may qualify: ${b.whoMayQualify}`,
        b.amounts ? `Amounts: ${b.amounts}` : "",
        `How to apply: ${b.howToApply}`,
        ...conditions.map((c) => `[${c.kind}] ${c.text}`),
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }
  for (const p of places) {
    items.push({
      kind: "place",
      slug: p.slug,
      title: p.name,
      category: p.category,
      snippet: parseJson<string[]>(p.services, []).slice(0, 3).join(" · ") || p.category,
      url: `/places#${p.slug}`,
      verificationStatus: p.verificationStatus,
      lastVerifiedAt: p.lastVerifiedAt,
      isDemo: p.isDemo,
      sources: p.sourceUrl ? [{ url: p.sourceUrl, title: p.name, publisher: p.name }] : [],
      body: [
        p.name,
        p.address ? `Address: ${p.address}` : "",
        p.phone ? `Phone: ${p.phone}` : "",
        p.website ? `Website: ${p.website}` : "",
        p.openingHours ? `Opening hours: ${p.openingHours}` : "",
        `Services: ${parseJson<string[]>(p.services, []).join(", ")}`,
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }
  return items;
}

export async function search(
  query: string,
  opts: { kinds?: SearchKind[]; limit?: number } = {},
): Promise<(SearchItem & { score: number })[]> {
  const q = expand(query);
  if (q.length === 0) return [];
  const corpus = await loadCorpus();
  const rawQuery = normalize(query.trim());
  const results = corpus
    .filter((it) => !opts.kinds || opts.kinds.includes(it.kind))
    .map((it) => {
      const title = normalize(it.title);
      const body = normalize(it.body);
      let score = 0;
      for (const t of q) {
        if (title.includes(t)) score += 6;
        const matches = body.split(t).length - 1;
        score += Math.min(matches, 5);
      }
      if (rawQuery.length > 3 && title.includes(rawQuery)) score += 10;
      if (it.isDemo) score -= 2;
      return { ...it, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  return results.slice(0, opts.limit ?? 30);
}
