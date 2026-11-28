// Pure helpers for source monitoring (no server-only imports, unit-testable).
import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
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

// Non-public address ranges (RFC 6890 special-purpose registries plus multicast/reserved).
const BLOCKED_V4: [string, number][] = [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local (cloud metadata)
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay anycast
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
];
const BLOCKED_V6: [string, number][] = [
  ["::", 96], // unspecified, loopback (::1) and deprecated IPv4-compatible (::a.b.c.d)
  ["64:ff9b::", 96], // NAT64 (can reach internal IPv4)
  ["64:ff9b:1::", 48], // local-use NAT64
  ["100::", 64], // discard
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4 (embeds IPv4)
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["fec0::", 10], // deprecated site-local
  ["ff00::", 8], // multicast
];
const blockList = new BlockList();
for (const [net, prefix] of BLOCKED_V4) blockList.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of BLOCKED_V6) blockList.addSubnet(net, prefix, "ipv6");

/** Expands an IPv6 address (optionally with a dotted IPv4 tail) to 8 hextets. Null if malformed. */
function ipv6Hextets(ip: string): number[] | null {
  let v = ip.toLowerCase().split("%")[0];
  const dotted = /(\d+\.\d+\.\d+\.\d+)$/.exec(v);
  if (dotted) {
    const parts = dotted[1].split(".").map(Number);
    if (parts.some((p) => !(p >= 0 && p <= 255))) return null;
    v = v.slice(0, -dotted[1].length) + ((parts[0] << 8) | parts[1]).toString(16) + ":" + ((parts[2] << 8) | parts[3]).toString(16);
  }
  const halves = v.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const all = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  const nums = all.map((h) => (/^[0-9a-f]{1,4}$/.test(h) ? parseInt(h, 16) : NaN));
  return nums.some(Number.isNaN) ? null : nums;
}

/** True for any address a server-side fetch must not reach. Fails closed on unparseable input. */
export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return blockList.check(ip, "ipv4");
  if (kind !== 6) return true;
  const h = ipv6Hextets(ip);
  if (!h) return true;
  // IPv4-mapped (::ffff:a.b.c.d): judge the embedded IPv4 address.
  if (h.slice(0, 5).every((x) => x === 0) && h[5] === 0xffff) {
    return isPrivateAddress(`${h[6] >> 8}.${h[6] & 255}.${h[7] >> 8}.${h[7] & 255}`);
  }
  return blockList.check(h.map((x) => x.toString(16)).join(":"), "ipv6");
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
