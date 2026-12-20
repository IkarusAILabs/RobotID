import { getSessionContext, loadStaffGrants } from "../../../lib/auth/session";
import { highestRole } from "../../../lib/auth/staff";

/**
 * GET /auth/status: whether this browser's session is valid and has a staff role, for the
 * header's account links (lib/auth/account-nav.ts). Returns two booleans only: no email,
 * user id or role name. Never cached.
 */
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET(): Promise<Response> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return Response.json({ signedIn: false, staff: false }, { headers: HEADERS });
  const staff = highestRole(await loadStaffGrants(session.supabase)) !== null;
  return Response.json({ signedIn: true, staff }, { headers: HEADERS });
}
