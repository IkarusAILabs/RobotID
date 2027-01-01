"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "../../../../lib/auth/cookies";
import { SERVICE_ERROR_MESSAGE, type ActionResult } from "../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../lib/auth/session";
import { parseEmail } from "../../../../lib/auth/validation";
import { modeErrorMessage, parseModeInput } from "../../../../lib/marketplace/mode";
import { refreshPublicPages } from "../../../../lib/marketplace/open";
import { EVIDENCE_BUCKET, MEDIA_BUCKET } from "../../../../lib/marketplace/session";
import { NOTE_MAX, NOTE_MIN } from "../../../../lib/marketplace/submission";
import { companyErrorMessage } from "../../../../lib/marketplace/workspace";

/*
 * The marketplace switch, inviting people to set up a company, and suspending one. The database is the authority: it
 * checks admin + aal2 and logs each change. These actions only validate input and translate errors.
 */

const PAGE = "/studio/admin/marketplace";
const SIGNED_OUT: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

export async function setMarketplaceMode(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseModeInput({
    mode: formData.get("mode"),
    reason: formData.get("reason"),
    scope: formData.get("scope"),
    confirmed: formData.getAll("confirmed"),
    reference: formData.get("reference"),
  });
  if (!parsed.ok) return { status: "invalid", fieldErrors: { ...parsed.fieldErrors } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_set_marketplace_mode", {
    p_mode: parsed.mode,
    p_reason: parsed.reason,
    ...(parsed.scope ? { p_scope: parsed.scope, p_confirmed: parsed.confirmed, p_reference: parsed.reference } : {}),
  });
  if (error) return { status: "error", message: modeErrorMessage(error) };
  refreshPublicPages();
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=mode`);
}

export async function inviteCompany(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = parseEmail(formData.get("email"));
  if (!parsed.ok) return { status: "invalid", fieldErrors: { email: parsed.message } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_invite_company", { p_email: parsed.email });
  if (error) return { status: "error", message: companyErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=invited`);
}

export async function withdrawCompanyInvite(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = formData.get("id");
  if (!isUuid(id)) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_withdraw_company_invite", { p_invite_id: id });
  if (error) return { status: "error", message: companyErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=withdrawn`);
}

export async function setCompanySuspended(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = formData.get("company");
  const suspend = formData.get("suspend") === "yes";
  if (!isUuid(id)) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  const note = String(formData.get("note") ?? "").replace(/\r\n/g, "\n").trim();
  if (suspend && (note.length < NOTE_MIN || note.length > NOTE_MAX))
    return {
      status: "invalid",
      fieldErrors: { [`note-${id}`]: `Tell the company why, in ${NOTE_MIN} to ${NOTE_MAX.toLocaleString("en-GB")} characters` },
    };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const { error } = await session.supabase.rpc("admin_set_company_suspended", {
    p_company_id: id,
    p_suspended: suspend,
    p_note: note,
  });
  if (error) return { status: "error", message: companyErrorMessage(error) };
  revalidatePath(PAGE);
  refreshPublicPages();
  redirect(`${PAGE}?done=${suspend ? "suspended" : "restored"}`);
}

/**
 * Deletes images and documents that nothing has used for a day, such as those of a deleted company. The
 * lists are read again here, and the stores' own rules refuse a file that is in use.
 */
export async function deleteUnusedMedia(): Promise<ActionResult> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SIGNED_OUT;
  const media = await session.supabase.rpc("admin_unused_media");
  const evidence = await session.supabase.rpc("admin_unused_evidence");
  if (media.error) return { status: "error", message: companyErrorMessage(media.error) };
  // If the other list cannot be read, the images are still deleted, and the page goes on showing what is left.
  for (const [bucket, files] of [[MEDIA_BUCKET, media.data], [EVIDENCE_BUCKET, evidence.data]] as const) {
    if (!files || files.length === 0) continue;
    const removed = await session.supabase.storage.from(bucket).remove(files);
    if (removed.error || removed.data.length < files.length)
      return { status: "error", message: "Not every file could be deleted. Reload the page to see what is left." };
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=media`);
}
