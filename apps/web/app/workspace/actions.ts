"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "../../lib/auth/cookies";
import { SERVICE_ERROR_MESSAGE, type ActionResult } from "../../lib/auth/form-state";
import { getSessionContext } from "../../lib/auth/session";
import { parseEmail } from "../../lib/auth/validation";
import {
  COMPANY_ROLES,
  companyErrorMessage,
  parseNewCompany,
  parseProfile,
} from "../../lib/marketplace/workspace";
import type { AppSupabaseClient } from "../../lib/supabase/types";

/*
 * Companies and their members. The database is the authority: every function checks the switch, the
 * caller's role in that company and, for owner actions, the authenticator app. The company ID in a
 * form only says which company is meant; it gives no rights.
 */

const SIGNED_OUT: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };
const BAD_FORM: ActionResult = { status: "error", message: SERVICE_ERROR_MESSAGE };

type Answer = { error: unknown; data?: unknown };

/** Runs one database function as the signed-in person. Returns its data, or what to tell them. */
async function run(
  call: (supabase: AppSupabaseClient) => PromiseLike<Answer>,
): Promise<{ ok: true; data: unknown } | { ok: false; result: ActionResult }> {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { ok: false, result: SIGNED_OUT };
  try {
    const { data, error } = await call(session.supabase);
    if (error) return { ok: false, result: { status: "error", message: companyErrorMessage(error) } };
    return { ok: true, data };
  } catch {
    return { ok: false, result: BAD_FORM };
  }
}

function done(path: string, code: string): never {
  revalidatePath("/workspace", "layout");
  redirect(`${path}?done=${code}`);
}

const idOf = (formData: FormData, name: string): string | null => {
  const value = formData.get(name);
  return isUuid(value) ? value : null;
};

export async function createCompany(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const input = parseNewCompany((name) => formData.get(name));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) => db.rpc("create_company", { p_name: input.name, p_country_code: input.country }));
  if (!r.ok) return r.result;
  done(isUuid(r.data) ? `/workspace/${r.data}` : "/workspace", "created");
}

export async function answerInvite(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const invite = idOf(formData, "invite");
  const answer = formData.get("answer");
  if (!invite || (answer !== "accept" && answer !== "decline")) return BAD_FORM;
  const r = await run((db) => db.rpc("answer_company_invite", { p_invite_id: invite, p_accept: answer === "accept" }));
  if (!r.ok) return r.result;
  if (answer === "decline") {
    // Declining the last invitation closes the workspace to this person, so leave it.
    redirect("/profile?done=invitation-declined");
  }
  done(isUuid(r.data) ? `/workspace/${r.data}` : "/workspace", "joined");
}

export async function saveProfile(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  if (!company) return BAD_FORM;
  const input = parseProfile((name) => formData.get(name));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const p = input.profile;
  const r = await run((db) =>
    db.rpc("update_company", {
      p_company_id: company,
      p_revision: input.revision,
      p_name: p.name,
      p_legal_name: p.legalName,
      p_registration_number: p.registrationNumber,
      p_summary: p.summary,
      p_description: p.description,
      p_website_url: p.websiteUrl,
      p_contact_email: p.contactEmail,
      p_country_code: p.countryCode,
      p_town: p.town,
    }),
  );
  if (!r.ok) return r.result;
  done(`/workspace/${company}`, "saved");
}

export async function inviteMember(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  if (!company) return BAD_FORM;
  const email = parseEmail(formData.get("email"));
  if (!email.ok) return { status: "invalid", fieldErrors: { email: email.message } };
  const role = formData.get("role") === "admin" ? "admin" : "contributor";
  const r = await run((db) =>
    db.rpc("invite_company_member", { p_company_id: company, p_email: email.email, p_role: role }),
  );
  if (!r.ok) return r.result;
  done(`/workspace/${company}/members`, "invited");
}

export async function withdrawInvite(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const invite = idOf(formData, "invite");
  if (!company || !invite) return BAD_FORM;
  const r = await run((db) => db.rpc("withdraw_company_invite", { p_invite_id: invite }));
  if (!r.ok) return r.result;
  done(`/workspace/${company}/members`, "withdrawn");
}

export async function changeRole(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const member = idOf(formData, "member");
  const role = COMPANY_ROLES.find((x) => x === formData.get("role"));
  if (!company || !member || !role) return BAD_FORM;
  const r = await run((db) =>
    db.rpc("change_company_role", { p_company_id: company, p_user_id: member, p_role: role }),
  );
  if (!r.ok) return r.result;
  done(`/workspace/${company}/members`, "role");
}

export async function removeMember(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const member = idOf(formData, "member");
  if (!company || !member) return BAD_FORM;
  const r = await run((db) => db.rpc("remove_company_member", { p_company_id: company, p_user_id: member }));
  if (!r.ok) return r.result;
  // Leaving the last company closes the workspace to this person, so leave it.
  if (formData.get("leaving") === "yes") redirect("/profile?done=company-left");
  done(`/workspace/${company}/members`, "removed");
}

export async function deleteCompany(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const name = formData.get("confirmName");
  if (!company) return BAD_FORM;
  if (typeof name !== "string" || !name.trim())
    return { status: "invalid", fieldErrors: { confirmName: "Type the company name to confirm" } };
  const r = await run((db) => db.rpc("delete_company", { p_company_id: company, p_name: name }));
  if (!r.ok) return r.result;
  redirect("/profile?done=company-deleted");
}
