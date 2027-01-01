import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";
import { loggingFetch } from "../ops/supabase-fetch";

/**
 * Session-free client for reading published content through `public` views with the anon key
 * (architecture_overview.md §6: public reads carry no user JWT and set no cookies), so pages
 * using it can stay static / ISR. Returns null when Supabase is not configured.
 * "expected": error codes that are a normal answer to what you ask, such as a refusal, and are not logged.
 */
export function createSupabasePublicClient({ expected }: { expected?: readonly string[] } = {}) {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    // OBS-01: no request ID here (reading headers would make static pages dynamic).
    global: { fetch: loggingFetch(null, fetch, expected) },
  });
}
