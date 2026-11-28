// Pure helpers for source monitoring (no server-only imports, unit-testable).
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { diffLines } from "diff";

/** Only official / institutional domains may be monitored (SSRF protection). */
export const ALLOWED_DOMAIN_SUFFIXES = [
  "gv.at",
  "oesterreich.gv.at",
  "ris.bka.gv.at",
  "bmi.gv.at",
  "bmf.gv.at",
  "migration.gv.at",
  "ams.at",
  "gesundheitskasse.at",
  "sozialversicherung.at",
  "svs.at",
  "oead.at",
  "grants.at",
  "stipendium.at",
  "arbeiterkammer.at",
  "oeh.ac.at",
  "aau.at",
  "klagenfurt.at",
  "ktn.gv.at",
  "kaernten.gv.at",
  "integrationsfonds.at",
  "wko.at",
  "usp.gv.at",
  "unhcr.org",
];

export function isAllowedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return ALLOWED_DOMAIN_SUFFIXES.some((s) => h === s || h.endsWith(`.${s}`));
}

function isPrivateAddress(ip: string): boolean {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v === "::";
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
  );
}

export async function assertSafeUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid URL");
  }
  if (url.protocol !== "https:") throw new Error("Only https:// sources can be monitored");
  if (isIP(url.hostname)) throw new Error("IP addresses are not allowed");
  if (!isAllowedHost(url.hostname)) throw new Error(`Domain ${url.hostname} is not on the official-source allow-list`);
  const addrs = await lookup(url.hostname, { all: true });
  if (addrs.some((a) => isPrivateAddress(a.address))) throw new Error("Resolves to a private address");
  return url;
}

/** Extracts the meaningful text of an HTML page; drops scripts, navigation and boilerplate. */
export function normalizeHtml(html: string): string {
  let s = html;
  s = s.replace(/<!--[\s\S]*?-->/g, " ");
  s = s.replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, " ");
  const main = /<main[\s\S]*?<\/main>/i.exec(s);
  if (main) s = main[0];
  s = s.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article)[^>]*>/gi, "\n");
  s = s.replace(/<li[^>]*>/gi, "\n• ");
  s = s.replace(/<[^>]+>/g, " ");
  s = s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&euro;/g, "€")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
  return s
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 1)
    // Drop volatile lines that are not content (e.g. "Stand: 12.03.2026", "Letzte Aktualisierung").
    .filter((l) => !/^(stand|letzte aktualisierung|last updated|zuletzt aktualisiert)[:\s]/i.test(l))
    .join("\n");
}

export function hashText(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

export type DiffPart = { type: "added" | "removed"; text: string };

export function computeDiff(before: string, after: string): DiffPart[] {
  return diffLines(before, after)
    .filter((p) => p.added || p.removed)
    .map((p) => ({ type: p.added ? ("added" as const) : ("removed" as const), text: p.value.trim() }))
    .filter((p) => p.text.length > 0);
}

export const MATERIAL_PATTERNS = [
  /\d/, // numbers: amounts, dates, days, ECTS
  /€|eur\b/i,
  /frist|deadline|innerhalb|within|bis spätestens|days|tage/i,
  /ects|studienerfolg|study success/i,
  /dokument|unterlagen|nachweis|document|proof|formular|form/i,
  /gebühr|kosten|fee|cost/i,
  /voraussetzung|anspruch|eligib|berechtigt|requirement/i,
  /antrag|application|einreichen|submit/i,
  /behörde|authority|zuständig|magistrat|bezirkshauptmannschaft/i,
  /telefon|phone|öffnungszeiten|opening hours|adresse|address/i,
];

export function classifySignificance(diff: DiffPart[]): "MATERIAL" | "MINOR" {
  const changed = diff.map((d) => d.text).join(" ");
  return MATERIAL_PATTERNS.some((p) => p.test(changed)) ? "MATERIAL" : "MINOR";
}
