/**
 * Limits on repeated attempts (SEC-11), kept in this server's memory only: nothing is stored or
 * logged, and a restart forgets them. Each server process counts for itself. They stop one
 * visitor from using up what everyone shares; the database and Supabase Auth have their own
 * limits behind them, which also cover calls that do not come through the website.
 */
const MAX_KEYS = 5000;

export interface Limit {
  /** Counts one attempt. False when the key has none left in the window. */
  take(key: string, now?: number): boolean;
  /** Undoes the latest attempt, for example when the code was right. */
  giveBack(key: string): void;
  reset(): void;
}

export function createLimit(limit: number, windowMs: number): Limit {
  const seen = new Map<string, number[]>();
  return {
    take(key, now = Date.now()) {
      const recent = (seen.get(key) ?? []).filter((t) => now - t < windowMs);
      if (recent.length >= limit) {
        seen.set(key, recent);
        return false;
      }
      recent.push(now);
      seen.set(key, recent);
      if (seen.size > MAX_KEYS) {
        for (const [k, times] of seen) {
          if (times.every((t) => now - t >= windowMs)) seen.delete(k);
        }
        if (seen.size > MAX_KEYS) seen.clear();
      }
      return true;
    },
    giveBack(key) {
      const times = seen.get(key);
      if (!times) return;
      times.pop();
      if (times.length === 0) seen.delete(key);
    },
    reset() {
      seen.clear();
    },
  };
}

/**
 * The last address in x-forwarded-for, else the real IP header, else one shared bucket. The proxy of the host adds the
 * address it was called from at the end. What stands before it came with the request, so a visitor can write anything there.
 */
export function visitorKey(forwardedFor: string | null, realIp: string | null): string {
  const last = forwardedFor?.split(",").at(-1)?.trim();
  return last || realIp?.trim() || "unknown";
}

/**
 * The visitor's address, or null when we cannot tell visitors apart: no address at all, or this
 * computer (local development and tests). Limiting those would lock everyone out together.
 */
export function knownVisitor(headers: { get(name: string): string | null }): string | null {
  const key = visitorKey(headers.get("x-forwarded-for"), headers.get("x-real-ip"));
  return key === "unknown" || /^(::ffff:)?127\.|^::1$|^localhost$/.test(key) ? null : key;
}
