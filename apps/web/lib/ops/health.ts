import { logEvent } from "./log";

/**
 * OBS-02 health check: can the web server read from the database? One cheap read of the public
 * `evidence_profiles` view (anon key, no session), with a timeout. Answers only ok /
 * unreachable / not_configured, never error details. The result is cached briefly so the
 * endpoint cannot be used to load the database.
 */
export type DatabaseHealth = "ok" | "unreachable" | "not_configured";

export interface HealthReport {
  status: "ok" | "degraded";
  database: DatabaseHealth;
  commit: string;
  checkedAt: string;
}

export const HEALTH_CACHE_MS = 30_000;
export const HEALTH_TIMEOUT_MS = 5_000;

export async function probeDatabase(
  env: { url: string; anonKey: string } | null,
  fetcher: typeof fetch = fetch,
  timeoutMs = HEALTH_TIMEOUT_MS,
): Promise<DatabaseHealth> {
  if (!env) return "not_configured";
  try {
    const res = await fetcher(`${env.url}/rest/v1/evidence_profiles?select=slug&limit=1`, {
      headers: { apikey: env.anonKey, Authorization: `Bearer ${env.anonKey}` },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (res.ok) return "ok";
    logEvent("error", "health_database_failed", { status: res.status });
    return "unreachable";
  } catch (error) {
    logEvent("error", "health_database_failed", { error: error as Error });
    return "unreachable";
  }
}

export function buildReport(database: DatabaseHealth, commit: string, now: Date): HealthReport {
  return {
    status: database === "unreachable" ? "degraded" : "ok",
    database,
    commit,
    checkedAt: now.toISOString(),
  };
}

/** Caches one report for HEALTH_CACHE_MS; concurrent callers share one probe. */
export function cachedHealth(probe: () => Promise<HealthReport>, clock: () => number = Date.now) {
  let last: { at: number; report: Promise<HealthReport> } | null = null;
  return (): Promise<HealthReport> => {
    const now = clock();
    if (!last || now - last.at >= HEALTH_CACHE_MS) last = { at: now, report: probe() };
    return last.report;
  };
}
