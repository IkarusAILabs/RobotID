import { buildReport, cachedHealth, probeDatabase, probeMaintenance } from "../../lib/ops/health";
import { getSupabaseEnv } from "../../lib/supabase/env";

/**
 * OBS-02: uptime and database reachability for the live-site check. 200 when healthy or when
 * no database is configured, 503 when the database cannot be read. Never cached by clients.
 */
export const dynamic = "force-dynamic";

const health = cachedHealth(async () => {
  const env = getSupabaseEnv();
  const [database, maintenance] = await Promise.all([probeDatabase(env), probeMaintenance(env)]);
  return buildReport(database, maintenance, process.env.BUILD_COMMIT ?? "unknown", new Date());
});

export async function GET(): Promise<Response> {
  const report = await health();
  return Response.json(report, {
    status: report.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
