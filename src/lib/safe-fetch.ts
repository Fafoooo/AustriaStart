// SSRF-hardened HTTP GET for the source monitor (no server-only imports, unit-testable).
//
// - Redirects are followed manually; every hop goes through assertSafeUrl (https only,
//   official-domain allow-list, no IP literals, DNS pre-check), at most MAX_REDIRECTS hops.
// - The TCP connection is pinned to an address validated at connect time (custom `lookup`),
//   so DNS rebinding between the check and the request cannot reach a private address.
// - The body is streamed with a byte cap and an overall timeout; only text/HTML is accepted.
import https from "node:https";
import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from "node:dns";
import type { LookupFunction } from "node:net";
import { assertSafeUrl, isPrivateAddress } from "./monitor-core";

export const MAX_REDIRECTS = 5;
export const MAX_BODY_BYTES = 2_000_000;
const ALLOWED_CONTENT_TYPES = /^(text\/html|application\/xhtml\+xml|text\/plain)\b/i;

export type HopResponse = { status: number; location: string | null; contentType: string | null; body: () => Promise<Buffer>; discard: () => void };
export type FetchHop = (url: URL, opts: { headers: Record<string, string>; signal: AbortSignal; maxBytes: number }) => Promise<HopResponse>;
export type SafeFetchResult = { status: number; url: string; text: string };

/** DNS lookup that refuses private/reserved addresses; used as the socket's `lookup`. */
export const pinnedLookup: LookupFunction = (hostname, options, callback) => {
  const opts = (typeof options === "object" && options ? options : {}) as LookupOptions;
  dnsLookup(hostname, { ...opts, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as LookupAddress[];
    if (list.length === 0 || list.some((a) => isPrivateAddress(a.address))) {
      const e = Object.assign(new Error("Resolves to a private address"), { code: "EPRIVATEADDR" });
      return callback(e, "", 4);
    }
    if (opts.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

/** One GET over https with a pinned, validated address and a streaming byte cap. */
export const httpsHop: FetchHop = (url, { headers, signal, maxBytes }) =>
  new Promise((resolve, reject) => {
    const req = https.request(url, { method: "GET", headers, lookup: pinnedLookup, signal }, (res) => {
      const status = res.statusCode ?? 0;
      resolve({
        status,
        location: typeof res.headers.location === "string" ? res.headers.location : null,
        contentType: typeof res.headers["content-type"] === "string" ? res.headers["content-type"] : null,
        discard: () => res.destroy(),
        body: () =>
          new Promise<Buffer>((ok, fail) => {
            const declared = Number(res.headers["content-length"] ?? 0);
            if (declared > maxBytes) {
              res.destroy();
              return fail(new Error(`Response is larger than ${maxBytes} bytes`));
            }
            const chunks: Buffer[] = [];
            let size = 0;
            res.on("data", (c: Buffer) => {
              size += c.length;
              if (size > maxBytes) {
                res.destroy();
                fail(new Error(`Response is larger than ${maxBytes} bytes`));
              } else chunks.push(c);
            });
            res.on("end", () => ok(Buffer.concat(chunks)));
            res.on("error", fail);
          }),
      });
    });
    req.on("error", reject);
    req.end();
  });

/** Fetches an allow-listed https page as text, validating every redirect hop. */
export async function safeFetchText(
  raw: string,
  opts: { headers?: Record<string, string>; timeoutMs?: number; maxBytes?: number } = {},
  deps: { hop?: FetchHop; check?: (u: string) => Promise<URL> } = {},
): Promise<SafeFetchResult> {
  const hop = deps.hop ?? httpsHop;
  const check = deps.check ?? assertSafeUrl;
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 15_000);
  const maxBytes = opts.maxBytes ?? MAX_BODY_BYTES;
  let current = raw;
  for (let redirects = 0; ; redirects++) {
    const url = await check(current);
    const res = await hop(url, { headers: opts.headers ?? {}, signal, maxBytes });
    if (res.status >= 300 && res.status < 400 && res.location) {
      res.discard();
      if (redirects >= MAX_REDIRECTS) throw new Error(`Too many redirects (more than ${MAX_REDIRECTS})`);
      current = new URL(res.location, url).toString();
      continue;
    }
    if (res.status < 200 || res.status >= 300) {
      res.discard();
      throw new Error(`HTTP ${res.status}`);
    }
    if (res.contentType && !ALLOWED_CONTENT_TYPES.test(res.contentType)) {
      res.discard();
      throw new Error(`Unsupported content type ${res.contentType.split(";")[0]}`);
    }
    const text = (await res.body()).toString("utf8");
    return { status: res.status, url: url.toString(), text };
  }
}
