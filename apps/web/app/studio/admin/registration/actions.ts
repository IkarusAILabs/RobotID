"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "../../../../lib/auth/cookies";
import { SERVICE_ERROR_MESSAGE, type ActionResult } from "../../../../lib/auth/form-state";
import { parseModeInput, registrationErrorMessage } from "../../../../lib/auth/registration";
import { getSessionContext } from "../../../../lib/auth/session";
import { parseEmail } from "../../../../lib/auth/validation";

/*
 * Who can open an account. The database is the authority: every function checks admin + aal2 and
 * logs the change. These actions only validate input and translate errors.
 */

const PAGE = "/studio/admin/registration";
const SIGNED_OUT: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

export async function setRegistrationMode(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseModeInput({ mode: formData.get("mode"), reason: formData.get("reason") });
  if (!parsed.ok) return { status: "invalid", fieldErrors: { ...parsed.fieldErrors } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_set_registration_mode", {
    p_mode: parsed.mode,
    p_reason: parsed.reason,
  });
  if (error) return { status: "error", message: registrationErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=mode`);
}

export async function inviteReader(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseEmail(formData.get("email"));
  if (!parsed.ok) return { status: "invalid", fieldErrors: { email: parsed.message } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_invite_reader", { p_email: parsed.email });
  if (error) return { status: "error", message: registrationErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=invited`);
}

export async function withdrawInvite(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = formData.get("id");
  if (!isUuid(id)) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_withdraw_invite", { p_id: id });
  if (error) return { status: "error", message: registrationErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=withdrawn`);
}
