import { createServerClient } from "@supabase/ssr";
import { loggingFetch } from "../ops/supabase-fetch";
import { NextResponse, type NextRequest } from "next/server";
import { decideAccess, protectedAreaOf, type Aal } from "../auth/gate";
import { parseStaffRoles } from "../auth/staff";
import { getSupabaseEnv } from "./env";
import type { Database } from "./types";

/**
 * Session refresh and route gating for proxy.ts (the @supabase/ssr pattern).
 *
 * - Without Supabase env vars this is a no-op (CI e2e runs without them).
 * - Cookies refreshed by Supabase are written to both the forwarded request (so Server
 *   Components see the fresh session) and the response (so the browser stores it).
 * - Redirects copy those cookies, so a refresh is never lost on a redirect.
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const env = getSupabaseEnv();
  if (!env) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const extraHeaders: Record<string, string> = {};

  const supabase = createServerClient<Database>(env.url, env.anonKey, {
    global: { fetch: loggingFetch(request.headers.get("x-request-id")) },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers?: Record<string, string>) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        if (headers) {
          for (const [key, value] of Object.entries(headers)) {
            extraHeaders[key] = value;
            response.headers.set(key, value);
          }
        }
      },
    },
  });

  // getUser() validates the session with the Auth server and refreshes it if needed.
  // Nothing may run between createServerClient and this call (supabase/ssr guidance).
  let hasUser = false;
  try {
    const { data } = await supabase.auth.getUser();
    hasUser = Boolean(data?.user);
  } catch {
    hasUser = false;
  }

  const { pathname, search } = request.nextUrl;
  const area = protectedAreaOf(pathname);
  if (area === null) {
    // Open pages matched by proxy.ts (e.g. /journey) may still show a signed-in reader's own data.
    if (hasUser) response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  let staff = false;
  let aal: Aal | null = null;
  if (hasUser && (area === "studio" || area === "studio_mfa")) {
    try {
      const { data, error } = await supabase.rpc("my_staff_roles");
      staff = !error && parseStaffRoles(data as unknown).length > 0;
    } catch {
      staff = false;
    }
    try {
      const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const level: unknown = data?.currentLevel;
      aal = level === "aal1" || level === "aal2" ? level : null;
    } catch {
      aal = null;
    }
  }

  const decision = decideAccess({ pathname, search, hasUser, isStaff: staff, aal });
  if (decision.kind === "allow") {
    // Signed-in pages must never be cached by shared caches.
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  // Absolute here because Next's proxy layer requires it; Next rewrites a same-origin redirect
  // to a relative Location, so the host proxy's internal address never reaches the browser.
  const target = new URL(decision.to, request.url);
  const redirect = NextResponse.redirect(target, 303);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  for (const [key, value] of Object.entries(extraHeaders)) redirect.headers.set(key, value);
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}
