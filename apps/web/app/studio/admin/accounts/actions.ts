"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { isUuid } from "../../../../lib/auth/cookies";
import { getSessionContext } from "../../../../lib/auth/session";
import { IDENTITY_LABELS, STATUSES, isUnderageReason, queueErrorMessage, validateLog, type QueueTab } from "../../../../lib/privacy/queue";

/*
 * ST-16 /studio/admin/accounts (AUTH-08, AUTH-05). The database is the authority: every function
 * checks for an admin at aal2 (removal: senior editor or admin) and audits the change. These
 * actions validate input and translate errors.
 */

const PAGE = "/studio/admin/accounts";

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function done(tab: QueueTab, code: string, extra = ""): never {
  revalidatePath(PAGE);
  redirect(`${PAGE}?tab=${tab}&done=${code}${extra}`);
}

function londonToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
}

export async function logRequest(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const input = {
    kind: text(formData, "kind"),
    channel: text(formData, "channel"),
    receivedOn: text(formData, "received_on"),
    details: text(formData, "details"),
    contactEmail: text(formData, "contact_email"),
    accountEmail: text(formData, "account_email"),
  };
  const fieldErrors = validateLog(input, londonToday());
  if (Object.keys(fieldErrors).length > 0) return { status: "invalid", fieldErrors };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { data, error } = await session.supabase.rpc("admin_log_dp_request", {
    p_kind: input.kind,
    p_channel: input.channel,
    p_received_on: input.receivedOn,
    ...(input.details ? { p_details: input.details } : {}),
    ...(input.contactEmail ? { p_contact_email: input.contactEmail } : {}),
    ...(input.accountEmail ? { p_account_email: input.accountEmail } : {}),
  });
  if (error) return { status: "error", message: queueErrorMessage(error) };
  const ref = typeof data === "string" ? data : "";
  done(input.kind === "complaint" ? "complaints" : "requests", "logged", ref ? `&ref=${encodeURIComponent(ref)}` : "");
}

/** Who deals with a request, and the result of the identity check. */
export async function handleRequest(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = formData.get("id");
  const identity = text(formData, "identity");
  const method = text(formData, "method");
  const owner = text(formData, "owner");
  const tab: QueueTab = text(formData, "tab") === "requests" ? "requests" : "complaints";
  if (!isUuid(id)) return { status: "error", message: "That request could not be found. Reload the page." };
  if (!Object.hasOwn(IDENTITY_LABELS, identity)) {
    return { status: "invalid", fieldErrors: { [`identity-${id}`]: "Choose the result of the identity check." } };
  }
  if (identity === "confirmed" && !method) {
    return { status: "invalid", fieldErrors: { [`method-${id}`]: "Say how their identity was confirmed." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("admin_handle_dp_request", {
    p_id: id,
    p_identity: identity,
    ...(identity === "confirmed" ? { p_identity_method: method } : {}),
    ...(owner ? { p_owner: owner } : {}),
  });
  if (error) return { status: "error", message: queueErrorMessage(error) };
  done(tab, "updated");
}

export async function updateRequest(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = formData.get("id");
  const status = text(formData, "status");
  const tab: QueueTab = text(formData, "tab") === "requests" ? "requests" : "complaints";
  if (!isUuid(id)) return { status: "error", message: "That request could not be found. Reload the page." };
  if (!(STATUSES as readonly string[]).includes(status)) {
    return { status: "invalid", fieldErrors: { [`status-${id}`]: "Choose a status." } };
  }
  const outcome = text(formData, "outcome");
  const responseChannel = text(formData, "response_channel");
  const extendedUntil = text(formData, "extended_until");
  const extensionReason = text(formData, "extension_reason");
  if (extendedUntil && !/^\d{4}-\d{2}-\d{2}$/.test(extendedUntil)) {
    return { status: "invalid", fieldErrors: { [`extended-${id}`]: "Give the new deadline as a date." } };
  }
  if (extendedUntil && !extensionReason) {
    return { status: "invalid", fieldErrors: { [`reason-${id}`]: "Give the reason for the extension." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("admin_update_dp_request", {
    p_id: id,
    p_status: status,
    ...(outcome ? { p_outcome_note: outcome } : {}),
    ...(responseChannel ? { p_response_channel: responseChannel } : {}),
    ...(extendedUntil ? { p_extended_until: extendedUntil, p_extension_reason: extensionReason } : {}),
  });
  if (error) return { status: "error", message: queueErrorMessage(error) };
  done(tab, "updated");
}

export async function eraseOnRequest(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = formData.get("id");
  if (!isUuid(id)) return { status: "error", message: "That request could not be found. Reload the page." };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("admin_erase_on_request", { p_request_id: id });
  if (error) return { status: "error", message: queueErrorMessage(error) };
  done("requests", "erased");
}

/** AUTH-05: immediate removal of an account identified as belonging to someone under 18. */
export async function removeUnderage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const email = text(formData, "email");
  const reason = formData.get("reason");
  const fieldErrors: Record<string, string> = {};
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fieldErrors["underage-email"] = "Enter the account's email address.";
  if (!isUnderageReason(reason)) fieldErrors["underage-reason"] = "Choose the reason.";
  if (formData.get("confirm") !== "yes") fieldErrors["underage-confirm"] = "Tick the box to confirm.";
  if (Object.keys(fieldErrors).length > 0) return { status: "invalid", fieldErrors };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const found = await session.supabase.rpc("find_account_by_email", { p_email: email });
  if (found.error) return { status: "error", message: queueErrorMessage(found.error) };
  if (!isUuid(found.data)) return { status: "invalid", fieldErrors: { "underage-email": "No account uses that email address." } };
  const { error } = await session.supabase.rpc("remove_underage_account", { p_user_id: found.data, p_reason_code: String(reason) });
  if (error) return { status: "error", message: queueErrorMessage(error) };
  done("underage", "removed");
}
