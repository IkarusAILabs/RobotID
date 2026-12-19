import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { loggingFetch } from "../ops/supabase-fetch";
import { getSupabaseEnv } from "./env";
import type { AppSupabaseClient, Database } from "./types";

/**
 * Cookie-aware Supabase client for Server Components, Server Actions and Route Handlers.
 * Returns null when Supabase is not configured. `cookies()` is async in Next 15+.
 * Use only on dynamic routes: reading cookies opts the route out of static rendering.
 */
export async function createSupabaseServerClient(): Promise<AppSupabaseClient | null> {
  const env = getSupabaseEnv();
  if (!env) return null;
  const cookieStore = await cookies();
  const requestId = (await headers()).get("x-request-id");
  return createServerClient<Database>(env.url, env.anonKey, {
    // OBS-01: failed calls are logged once, scrubbed, with the request ID.
    global: { fetch: loggingFetch(requestId) },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read-only. proxy.ts refreshes
          // the session on every /auth, /profile and /studio request, so this is safe.
        }
      },
    },
  });
}
