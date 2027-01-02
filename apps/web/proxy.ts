import type { NextRequest } from "next/server";
import { updateSession } from "./lib/supabase/proxy-session";

/**
 * Next 16 proxy (formerly middleware.ts; runs on the Node.js runtime).
 * Refreshes the Supabase session cookies and gates /profile/**, /workspace/**, the enquiry form of /solutions/**,
 * /ready/members/** and /studio/** (see lib/auth/gate.ts). /solutions, /trust, /journey, /journey/next, /academy, /ready/checks and /case-studies are matched for the session refresh only: they are open
 * to everyone but show a signed-in reader their private record. A no-op when Supabase is not
 * configured.
 *
 * Other public pages are deliberately not matched: they are kept for everybody, need no session, and so
 * cost no Auth round trip.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/auth/:path*", "/profile/:path*", "/workspace/:path*", "/solutions", "/solutions/:path*", "/trust", "/ready/members", "/ready/members/:path*", "/studio/:path*", "/journey", "/journey/next", "/academy", "/ready/checks", "/ready/checks/:path*", "/case-studies", "/case-studies/:path*"],
};
