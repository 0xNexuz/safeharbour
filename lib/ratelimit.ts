/**
 * Small sliding-window limiter, per client address.
 * Best effort: on serverless each instance keeps its own counts, so this slows a single abusive
 * client rather than enforcing a global quota. API credits are protected separately by the
 * 24-hour cache, the fixed window and the currency allowlist.
 */
export function createLimiter(max: number, windowMs: number, maxKeys = 5000) {
  const hits = new Map<string, number[]>();
  return function check(key: string, now: number = Date.now()): { ok: boolean; retryAfterSec: number } {
    const fresh = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (fresh.length >= max) {
      hits.set(key, fresh);
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowMs - (now - fresh[0])) / 1000)) };
    }
    fresh.push(now);
    hits.delete(key); // re-insert so the newest key is last
    hits.set(key, fresh);
    if (hits.size > maxKeys) {
      const oldest = hits.keys().next().value;
      if (oldest !== undefined) hits.delete(oldest);
    }
    return { ok: true, retryAfterSec: 0 };
  };
}

/** First address in x-forwarded-for (set by the host), trimmed and length-capped. */
export function clientKey(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") ?? "";
  const first = xff.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  return first.slice(0, 64);
}
