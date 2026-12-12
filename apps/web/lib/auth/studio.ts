import "server-only";
import { redirect } from "next/navigation";
import type { AppSupabaseClient } from "../supabase/types";
import { NON_STAFF_STUDIO_REDIRECT, type Aal } from "./gate";
import { mfaPathFor, signInPathFor } from "./redirect";
import { currentAal, getSessionContext, loadStaffGrants } from "./session";
import { highestRole, isAdmin, type StaffGrant, type StaffRole } from "./staff";

export type StudioContext =
  | { kind: "not_configured" }
  | {
      kind: "ok";
      supabase: AppSupabaseClient;
      email: string | null;
      grants: StaffGrant[];
      role: StaffRole;
      admin: boolean;
      aal: Aal | null;
    };

/**
 * Page-level Studio guard (defence in depth behind proxy.ts). Redirects instead of
 * returning when the visitor may not see the page.
 */
export async function requireStudio(
  path: string,
  options: { aal2?: boolean; admin?: boolean } = {},
): Promise<StudioContext> {
  const { aal2 = true, admin = false } = options;
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { kind: "not_configured" };
  if (session.kind === "signed_out") redirect(signInPathFor(path));

  const grants = await loadStaffGrants(session.supabase);
  const role = highestRole(grants);
  if (!role) redirect(NON_STAFF_STUDIO_REDIRECT);

  const aal = await currentAal(session.supabase);
  if (aal2 && aal !== "aal2") redirect(mfaPathFor(path));
  if (admin && !isAdmin(grants)) redirect("/studio");

  return {
    kind: "ok",
    supabase: session.supabase,
    email: session.email,
    grants,
    role,
    admin: isAdmin(grants),
    aal,
  };
}
