"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../../lib/marketplace/action";
import { parseRefusal } from "../../../lib/marketplace/submission";

/*
 * Moderating listings. The database is the authority: it checks the capability, the authenticator app
 * and that the moderator does not belong to the company, and logs each decision.
 */

const PAGE = "/studio/marketplace";

function done(path: string, code: string): never {
  revalidatePath(PAGE, "layout");
  revalidatePath("/solutions", "layout");
  redirect(`${path}?done=${code}`);
}

/** An empty register takes an earlier check back. */
export async function checkCompany(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const version = idOf(formData, "version");
  const company = idOf(formData, "company");
  const revision = Number(formData.get("revision"));
  const register = formData.get("register");
  if (!version || !company || !Number.isInteger(revision) || typeof register !== "string") return BAD_FORM;
  if (!register.trim() && formData.get("checked") !== "yes")
    return { status: "invalid", fieldErrors: { register: "Name the register where you found the company" } };
  if (register.trim().length === 1 || register.trim().length > 120)
    return { status: "invalid", fieldErrors: { register: "Name the register in 2 to 120 characters" } };
  const r = await run((db) =>
    db.rpc("studio_check_company", { p_company_id: company, p_revision: revision, p_register: register }),
  );
  if (!r.ok) return r.result;
  done(`${PAGE}/${version}`, "company");
}

async function decide(formData: FormData, publish: boolean, reasons: string[], note: string): Promise<ActionResult | null> {
  const version = idOf(formData, "version");
  const hash = formData.get("hash");
  if (!version || typeof hash !== "string") return BAD_FORM;
  const r = await run((db) =>
    db.rpc("studio_decide_listing", {
      p_version_id: version,
      p_content_hash: hash,
      p_publish: publish,
      p_reasons: reasons,
      p_note: note,
    }),
  );
  return r.ok ? null : r.result;
}

export async function publishListing(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const refused = await decide(formData, true, [], "");
  if (refused) return refused;
  done(PAGE, "published");
}

export async function askForChanges(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const input = parseRefusal(formData.getAll("reasons"), formData.get("note"));
  if (!input.ok) return { status: "invalid", fieldErrors: { ...input.fieldErrors } };
  const refused = await decide(formData, false, input.reasons, input.note);
  if (refused) return refused;
  done(PAGE, "changes");
}

export async function removeListing(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const input = parseRefusal(formData.getAll("reasons"), formData.get("note"));
  if (!input.ok) return { status: "invalid", fieldErrors: { ...input.fieldErrors } };
  const version = idOf(formData, "version");
  if (!version) return BAD_FORM;
  const r = await run((db) =>
    db.rpc("studio_remove_listing", { p_version_id: version, p_reasons: input.reasons, p_note: input.note }),
  );
  if (!r.ok) return r.result;
  done(PAGE, "removed");
}
