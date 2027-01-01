"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../lib/auth/session";
import { parsePeriods, parseReason, retentionErrorMessage } from "../../../../lib/ops/retention";

/*
 * How long data is kept. The database is the authority: every function checks admin + aal2, refuses
 * to switch on without an approval, and logs the change. These actions validate and translate.
 */

const PAGE = "/studio/admin/retention";
const SIGNED_OUT: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

export async function savePeriods(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parsePeriods((name) => formData.get(name));
  const reason = parseReason(formData.get("periods_reason"));
  if (!parsed.ok || !reason.ok)
    return {
      status: "invalid",
      fieldErrors: { ...(parsed.ok ? {} : parsed.fieldErrors), ...(reason.ok ? {} : { periods_reason: reason.message }) },
    };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_set_retention_periods", {
    p_periods: parsed.periods,
    p_reason: reason.reason,
  });
  if (error) return { status: "error", message: retentionErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=periods`);
}

export async function approvePeriods(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const raw = formData.get("approver");
  const approver = typeof raw === "string" ? raw.trim() : "";
  const reason = parseReason(formData.get("approve_reason"));
  const named = approver.length >= 3 && approver.length <= 120;
  if (!named || !reason.ok)
    return {
      status: "invalid",
      fieldErrors: {
        ...(named ? {} : { approver: "Say who approved the periods" }),
        ...(reason.ok ? {} : { approve_reason: reason.message }),
      },
    };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_approve_retention", { p_approver: approver, p_reason: reason.reason });
  if (error) return { status: "error", message: retentionErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=approved`);
}

export async function switchCleanUp(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const enable = formData.get("enable");
  if (enable !== "on" && enable !== "off") return { status: "error", message: retentionErrorMessage(null) };
  const reason = parseReason(formData.get("switch_reason"));
  if (!reason.ok) return { status: "invalid", fieldErrors: { switch_reason: reason.message } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_set_retention_enabled", {
    p_enabled: enable === "on",
    p_reason: reason.reason,
  });
  if (error) return { status: "error", message: retentionErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=${enable}`);
}
