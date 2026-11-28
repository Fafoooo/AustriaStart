// Small in-memory rate limiter (per process). Pure module so it can be unit-tested.
// TODO(prod): a multi-instance deployment needs a shared store (e.g. Redis/Upstash);
// counters here are per process and reset on restart.

type Entry = { count: number; resetAt: number };

const PRUNE_EVERY_MS = 60 * 1000;
const MAX_KEYS = 50_000;

export class RateLimiter {
  private entries = new Map<string, Entry>();
  private lastPrune = 0;

  constructor(private now: () => number = Date.now) {}

  /** Drops expired windows; also caps memory if many distinct keys arrive at once. */
  prune(): void {
    const now = this.now();
    for (const [key, e] of this.entries) if (e.resetAt <= now) this.entries.delete(key);
    if (this.entries.size > MAX_KEYS) {
      // Oldest windows first (Map keeps insertion order).
      const excess = this.entries.size - MAX_KEYS;
      let i = 0;
      for (const key of this.entries.keys()) {
        if (i++ >= excess) break;
        this.entries.delete(key);
      }
    }
    this.lastPrune = now;
  }

  private maybePrune(): void {
    if (this.now() - this.lastPrune >= PRUNE_EVERY_MS) this.prune();
  }

  private current(key: string): Entry | undefined {
    const e = this.entries.get(key);
    if (e && e.resetAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return e;
  }

  /** True while `key` has fewer than `limit` recorded hits in its window. Does not record a hit. */
  check(key: string, limit: number): boolean {
    this.maybePrune();
    return (this.current(key)?.count ?? 0) < limit;
  }

  /** Records one hit (for example, one failed sign-in). */
  hit(key: string, windowMs: number): void {
    this.maybePrune();
    const e = this.current(key);
    if (e) e.count += 1;
    else this.entries.set(key, { count: 1, resetAt: this.now() + windowMs });
  }

  /** Records a hit and returns whether the caller is still within the limit. */
  consume(key: string, limit: number, windowMs: number): boolean {
    this.hit(key, windowMs);
    return (this.current(key)?.count ?? 0) <= limit;
  }

  /** Current hit count in the key's window. */
  count(key: string): number {
    return this.current(key)?.count ?? 0;
  }

  /** Gives back one hit (for example, a reserved attempt that turned out to be a success). */
  release(key: string): void {
    const e = this.current(key);
    if (!e) return;
    if (e.count <= 1) this.entries.delete(key);
    else e.count -= 1;
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  get size(): number {
    return this.entries.size;
  }
}

/**
 * Picks the client IP from X-Forwarded-For using a configured number of trusted proxy hops.
 * The leftmost entries are client-controlled, so with hops = N we take the Nth entry from the
 * right (the address our own outermost proxy saw). With hops = 0, forwarding headers are not
 * trusted at all and the IP is unknown (null). Pure helper for unit tests.
 */
export function pickClientIp(forwardedFor: string | null, trustedHops: number): string | null {
  if (!forwardedFor || !Number.isInteger(trustedHops) || trustedHops < 1) return null;
  const parts = forwardedFor.split(",").map((p) => p.trim()).filter(Boolean);
  const ip = parts[parts.length - trustedHops];
  return ip ? ip.slice(0, 64) : null;
}

/** Progressive delay for repeated failures on one account: none for the first few, then up to maxMs. */
export function failureDelayMs(failures: number, freeFailures = 5, stepMs = 500, maxMs = 5000): number {
  return Math.min(Math.max(0, failures - freeFailures) * stepMs, maxMs);
}

/**
 * Runs async work one at a time per key, with a bounded queue. Used so that parallel sign-in
 * attempts for one email cannot bypass the progressive delay by running concurrently.
 * Returns { ok: false } without running `fn` when `maxPending` attempts are already queued.
 */
export class KeyedSerializer {
  private tails = new Map<string, { tail: Promise<unknown>; pending: number }>();

  async run<T>(key: string, maxPending: number, fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
    const slot = this.tails.get(key) ?? { tail: Promise.resolve(), pending: 0 };
    if (slot.pending >= maxPending) return { ok: false };
    slot.pending += 1;
    this.tails.set(key, slot);
    const result = slot.tail.then(fn);
    slot.tail = result.catch(() => undefined).finally(() => {
      slot.pending -= 1;
      if (slot.pending === 0 && this.tails.get(key) === slot) this.tails.delete(key);
    });
    return { ok: true, value: await result };
  }

  pending(key: string): number {
    return this.tails.get(key)?.pending ?? 0;
  }
}
