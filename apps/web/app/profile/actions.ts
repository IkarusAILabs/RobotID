"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../lib/auth/form-state";
import { SERVICE_ERROR_MESSAGE } from "../../lib/auth/form-state";
import { getSessionContext } from "../../lib/auth/session";
import { isTicked } from "../../lib/auth/validation";
import {
  deleteFailureMessage,
  exportFilename,
  isDeleteConfirmed,
  parseReference,
  type DeleteResult,
  type ExportResult,
} from "../../lib/privacy/rights";
import { isTextSize, type DisplayPreferences } from "../../lib/preferences";
import { createSupabaseServerClient } from "../../lib/supabase/server";

/** PRF-04: everything the account holds, as a JSON file the browser saves. Logged; one per hour. */
export async function exportMyData(): Promise<ExportResult> {
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { status: "not_configured" };
  if (session.kind === "signed_out") return { status: "signed_out" };
  const { data, error } = await session.supabase.rpc("export_my_data");
  if (error) return { status: /rate_limited/.test(error.message) ? "rate_limited" : "error" };
  if (!data || typeof data !== "object") return { status: "error" };
  return { status: "ok", filename: exportFilename(new Date()), json: JSON.stringify(data, null, 2) };
}

/** PRF-05 (#DL165): an explicit erasure request, completed by an admin within one month. */
export async function requestErasure(): Promise<{ status: "ok"; reference: string } | { status: "error" }> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error" };
  const { data, error } = await session.supabase.rpc("request_erasure");
  const reference = parseReference(data);
  return error || !reference ? { status: "error" } : { status: "ok", reference };
}

/**
 * PRF-05: self-service deletion with the 14-day grace window (account.delete_my_account, #DL123).
 * The database revokes every session; this also clears this browser's cookies.
 */
export async function deleteMyAccount(_previous: DeleteResult, formData: FormData): Promise<DeleteResult> {
  if (!isDeleteConfirmed(formData.get("confirm"))) {
    return { status: "invalid", fieldErrors: { "delete-confirm": "Type DELETE to confirm." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("delete_my_account", { p_confirmation: "DELETE" });
  if (error) return { status: "error", message: deleteFailureMessage(error) };
  try {
    await session.supabase.auth.signOut({ scope: "local" });
  } catch {
    // The sessions are already revoked in the database.
  }
  redirect("/auth/deleted");
}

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

export interface PreferencesResult extends ActionResult {
  preferences?: DisplayPreferences;
}

/** PRF-03: display, motion and content-note preferences. Returns the stored values so the page can apply them. */
export async function savePreferences(_previous: PreferencesResult, formData: FormData): Promise<PreferencesResult> {
  const textSize = formData.get("text_size");
  if (!isTextSize(textSize)) return { status: "invalid", message: "Choose a text size." };
  const wanted = {
    p_reduced_motion: isTicked(formData.get("reduced_motion")),
    p_prefer_2d: isTicked(formData.get("prefer_2d")),
    p_text_size: textSize,
    p_show_content_notes: isTicked(formData.get("show_content_notes")),
  };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  const { data: userData } = await supabase.auth.getUser();
  if (!userData?.user) return { status: "error", message: "Your session has ended. Sign in again." };

  const { data, error } = await supabase.rpc("set_my_preferences", wanted);
  const row = Array.isArray(data) ? data[0] : null;
  if (error || !row || !isTextSize(row.text_size)) return { status: "error", message: SERVICE_ERROR_MESSAGE };

  revalidatePath("/profile");
  return {
    status: "saved",
    message: "Saved. These settings now apply on this device, and on others after you open your profile there.",
    preferences: {
      reducedMotion: row.reduced_motion,
      prefer2d: row.prefer_2d,
      textSize: row.text_size,
      showContentNotes: row.show_content_notes,
    },
  };
}
