/**
 * Per-visitor limit on error reports, kept in this server's memory only (nothing is stored):
 * at most LIMIT reports per WINDOW from one address. The database adds per-account and
 * site-wide limits behind it.
 */
const LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_KEYS = 5000;

const seen = new Map<string, number[]>();

export function allowReport(key: string, now = Date.now()): boolean {
  const recent = (seen.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    seen.set(key, recent);
    return false;
  }
  recent.push(now);
  seen.set(key, recent);
  if (seen.size > MAX_KEYS) {
    for (const [k, times] of seen) {
      if (times.every((t) => now - t >= WINDOW_MS)) seen.delete(k);
    }
    if (seen.size > MAX_KEYS) seen.clear();
  }
  return true;
}

/** The first address in x-forwarded-for, else the real IP header, else one shared bucket. */
export function visitorKey(forwardedFor: string | null, realIp: string | null): string {
  const first = forwardedFor?.split(",")[0]?.trim();
  return first || realIp?.trim() || "unknown";
}

export function resetReportLimit(): void {
  seen.clear();
}
