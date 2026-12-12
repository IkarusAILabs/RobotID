"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "../../lib/auth/form-state";
import { SERVICE_ERROR_MESSAGE } from "../../lib/auth/form-state";
import { isTicked } from "../../lib/auth/validation";
import { createSupabaseServerClient } from "../../lib/supabase/server";

/** S-24 settings: analytics opt-out (#DL163). RLS and the RPC restrict it to the caller. */
export async function saveAnalyticsOptOut(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const optOut = isTicked(formData.get("analytics_opt_out"));
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) return { status: "error", message: "Your session has ended. Sign in again." };

  const { error } = await supabase.rpc("set_analytics_opt_out", { p_opt_out: optOut });
  if (error) return { status: "error", message: SERVICE_ERROR_MESSAGE };

  revalidatePath("/profile");
  return {
    status: "saved",
    message: optOut
      ? "Saved. You are opted out of statistics."
      : "Saved. Your visits may be counted in aggregate statistics.",
  };
}
