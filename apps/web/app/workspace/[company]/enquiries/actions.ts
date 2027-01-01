"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../../../lib/marketplace/action";
import { ENQUIRY_STATES } from "../../../../lib/marketplace/enquiries";
import { parseReport } from "../../../../lib/marketplace/reports";

/*
 * What a company does with an enquiry. The database checks that the person is an owner or admin of the
 * company it was sent to; the company ID in the form only says which page to go back to.
 */

const isState = (v: unknown): v is string => typeof v === "string" && Object.hasOwn(ENQUIRY_STATES, v);

export async function saveEnquiryState(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const enquiry = idOf(formData, "enquiry");
  const from = formData.get("from");
  const to = formData.get("state");
  if (!company || !enquiry || !isState(from)) return BAD_FORM;
  if (!isState(to)) return { status: "invalid", fieldErrors: { state: "Choose a state from the list" } };
  const r = await run((db) => db.rpc("set_enquiry_status", { p_enquiry_id: enquiry, p_from: from, p_to: to }));
  if (!r.ok) return r.result;
  revalidatePath("/workspace", "layout");
  redirect(`/workspace/${company}/enquiries/${enquiry}?done=state`);
}

export async function reportEnquiry(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const enquiry = idOf(formData, "enquiry");
  if (!company || !enquiry) return BAD_FORM;
  const input = parseReport(formData.get("reason"), formData.get("details"));
  if (!input.ok) return { status: "invalid", fieldErrors: { ...input.fieldErrors } };
  const r = await run((db) => db.rpc("report_enquiry", { p_enquiry_id: enquiry, p_reason: input.reason, p_details: input.details }));
  if (!r.ok) return r.result;
  revalidatePath("/workspace", "layout");
  redirect(`/workspace/${company}/enquiries?done=reported`);
}
