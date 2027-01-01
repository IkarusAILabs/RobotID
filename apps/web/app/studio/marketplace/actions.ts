"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { BAD_FORM, idOf, run } from "../../../lib/marketplace/action";
import { parseModerationItem } from "../../../lib/marketplace/listings";
import { parseObjectionAnswer } from "../../../lib/marketplace/objections";
import { refreshPublicPages } from "../../../lib/marketplace/open";
import { parseAnswer } from "../../../lib/marketplace/reports";
import { MEDIA_BUCKET } from "../../../lib/marketplace/session";
import { isCleanStoredImage } from "../../../lib/marketplace/stored-image";
import { parseRefusal } from "../../../lib/marketplace/submission";

/*
 * Moderating listings. The database is the authority: it checks the capability, the authenticator app
 * and that the moderator does not belong to the company, and logs each decision.
 */

const PAGE = "/studio/marketplace";
const ADMIN_PAGE = "/studio/admin/marketplace";

function done(path: string, code: string): never {
  revalidatePath(PAGE, "layout");
  refreshPublicPages();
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

const NOT_READ: ActionResult = {
  status: "error",
  message: "The images could not be checked, so nothing is published. Please try again.",
};

/** Looks at every image of the copy again: a member can put a file in the store without the website. */
async function checkImages(version: string): Promise<ActionResult | null> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  try {
    const { data, error } = await session.supabase.rpc("studio_listing", { p_version_id: version });
    const item = error ? null : parseModerationItem(data);
    if (!item) return NOT_READ;
    for (const [n, image] of item.solution.images.entries()) {
      const file = await session.supabase.storage.from(MEDIA_BUCKET).download(image.path);
      if (file.error) return NOT_READ;
      if (!isCleanStoredImage(new Uint8Array(await file.data.arrayBuffer()), image.path))
        return {
          status: "error",
          message: `Image ${n + 1} was not added through the website and can hold hidden data, such as the place it was taken. Nothing is published. Ask for changes, and for the image to be removed and added again on the page Images.`,
        };
    }
    return null;
  } catch {
    return NOT_READ;
  }
}

export async function publishListing(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const version = idOf(formData, "version");
  if (!version) return BAD_FORM;
  const images = await checkImages(version);
  if (images) return images;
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

/** Answers the person who reported. Removing a listing or suspending a company is done separately. */
export async function answerReport(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = idOf(formData, "report");
  if (!id) return BAD_FORM;
  const input = parseAnswer(formData.get("acted"), formData.get("answer"));
  if (!input.ok) {
    // Each report has its own form on the page, so its fields carry its ID.
    const errors: Record<string, string> = {};
    for (const [field, message] of Object.entries(input.fieldErrors)) if (message) errors[`${field}-${id}`] = message;
    return { status: "invalid", fieldErrors: errors };
  }
  const r = await run((db) =>
    db.rpc("studio_answer_report", { p_report_id: id, p_acted: input.acted, p_answer: input.answer }),
  );
  if (!r.ok) return r.result;
  done(PAGE, "answered");
}

/** Answers an objection of a company. The database refuses the person who made the decision. */
export async function answerObjection(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = idOf(formData, "objection");
  if (!id) return BAD_FORM;
  const input = parseObjectionAnswer(formData.get("upheld"), formData.get("answer"));
  if (!input.ok) {
    const errors: Record<string, string> = {};
    for (const [field, message] of Object.entries(input.fieldErrors)) if (message) errors[`${field}-${id}`] = message;
    return { status: "invalid", fieldErrors: errors };
  }
  const r = await run((db) =>
    db.rpc("studio_answer_objection", { p_objection_id: id, p_upheld: input.upheld, p_answer: input.answer }),
  );
  if (!r.ok) return r.result;
  if (formData.get("kind") === "suspension") {
    revalidatePath(ADMIN_PAGE);
    done(ADMIN_PAGE, "objection");
  }
  done(PAGE, "objection");
}
