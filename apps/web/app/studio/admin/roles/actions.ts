"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SERVICE_ERROR_MESSAGE, type ActionResult } from "../../../../lib/auth/form-state";
import { isUuid } from "../../../../lib/auth/cookies";
import { getSessionContext } from "../../../../lib/auth/session";
import { parseGrantInput, staffAdminErrorMessage } from "../../../../lib/auth/staff";

/*
 * AUTH-04 role administration. The database is the authority: grant_staff_role and
 * revoke_staff_role check admin + aal2, refuse self-changes and keep one admin. These
 * actions only validate input and translate errors.
 */

const PAGE = "/studio/admin/roles";

export async function grantRole(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseGrantInput({
    email: formData.get("email"),
    role: formData.get("role"),
    capabilities: formData.getAll("capabilities"),
  });
  if (!parsed.ok) return { status: "invalid", fieldErrors: parsed.fieldErrors };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { supabase } = session;

  const found = await supabase.rpc("find_account_by_email", { p_email: parsed.email });
  if (found.error) return { status: "error", message: staffAdminErrorMessage(found.error) };
  const userId: unknown = found.data;
  if (!isUuid(userId)) {
    return { status: "invalid", fieldErrors: { email: "No account uses that email address. They must sign up first." } };
  }

  const { error } = await supabase.rpc("grant_staff_role", {
    p_user_id: userId,
    p_role: parsed.role,
    p_capabilities: parsed.capabilities,
  });
  if (error) return { status: "error", message: staffAdminErrorMessage(error) };

  revalidatePath(PAGE);
  redirect(`${PAGE}?done=granted`);
}

export async function revokeRole(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const userId = formData.get("userId");
  if (!isUuid(userId)) return { status: "error", message: SERVICE_ERROR_MESSAGE };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };

  const { error } = await session.supabase.rpc("revoke_staff_role", { p_user_id: userId });
  if (error) return { status: "error", message: staffAdminErrorMessage(error) };

  revalidatePath(PAGE);
  redirect(`${PAGE}?done=revoked`);
}
