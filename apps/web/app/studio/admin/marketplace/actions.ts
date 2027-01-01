"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../lib/auth/session";
import { modeErrorMessage, parseModeInput } from "../../../../lib/marketplace/mode";

/*
 * The marketplace switch. The database is the authority: it checks admin + aal2 and logs the
 * change. This action only validates input and translates errors.
 */

const PAGE = "/studio/admin/marketplace";

export async function setMarketplaceMode(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseModeInput({ mode: formData.get("mode"), reason: formData.get("reason") });
  if (!parsed.ok) return { status: "invalid", fieldErrors: { ...parsed.fieldErrors } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("admin_set_marketplace_mode", {
    p_mode: parsed.mode,
    p_reason: parsed.reason,
  });
  if (error) return { status: "error", message: modeErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=mode`);
}
