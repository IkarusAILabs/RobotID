"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "../../lib/auth/cookies";
import type { ActionResult } from "../../lib/auth/form-state";
import { parseEmail } from "../../lib/auth/validation";
import { BAD_FORM, idOf, run } from "../../lib/marketplace/action";
import { parseObjectionText } from "../../lib/marketplace/objections";
import { COMPANY_ROLES, parseNewCompany, parseProfile } from "../../lib/marketplace/workspace";
import { refreshPublicPages } from "../../lib/marketplace/open";

/*
 * Companies and their members. The database is the authority: every function checks the switch, the
 * caller's role in that company and, for owner actions, the authenticator app. The company ID in a
 * form only says which company is meant; it gives no rights.
 */

function done(path: string, code: string): never {
  revalidatePath("/workspace", "layout");
  redirect(`${path}?done=${code}`);
}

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
  refreshPublicPages();
  redirect("/profile?done=company-deleted");
}

/** Objects to a decision of ours: about a version of a listing, or a suspension. */
export async function objectToDecision(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const version = idOf(formData, "version");
  const suspension = idOf(formData, "suspension");
  const company = idOf(formData, "company");
  const solution = idOf(formData, "solution");
  const decision = version ?? suspension;
  if (!decision || (version && suspension) || (version && !(company && solution))) return BAD_FORM;
  const input = parseObjectionText(formData.get("details"));
  // Several of these forms can be on one page, so the field carries the ID of the decision.
  if (!input.ok) return { status: "invalid", fieldErrors: { [`objection-${decision}`]: input.message } };
  const r = await run((db) =>
    db.rpc("object_to_decision", {
      // One of them is null. The generated types do not know that the function accepts it.
      p_version_id: version as string,
      p_suspension_id: suspension as string,
      p_details: input.details,
    }),
  );
  if (!r.ok) return r.result;
  done(version ? `/workspace/${company}/solutions/${solution}/publish` : "/workspace", "objected");
}
