import type { NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/proxy-session";

/**
 * Next 16 proxy (formerly middleware.ts; runs on the Node.js runtime).
 * Refreshes the Supabase session cookies and gates /profile/**, /ready/members/** and /studio/** (see
 * lib/auth/gate.ts). /journey is matched for the session refresh only: it is open to everyone but
 * shows a signed-in reader their private practice record. A no-op when Supabase is not configured.
 *
 * Other public pages are deliberately not matched: they stay static, need no session, and so
 * cost no Auth round trip.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/auth/:path*", "/profile/:path*", "/ready/members", "/ready/members/:path*", "/studio/:path*", "/journey", "/ready/checks", "/ready/checks/:path*"],
};
