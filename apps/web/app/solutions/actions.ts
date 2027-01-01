"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../lib/marketplace/action";
import { parseEnquiryForm } from "../../lib/marketplace/enquiries";
import { parseReport } from "../../lib/marketplace/reports";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugOf = (v: unknown): string | null => (typeof v === "string" && v.length <= 90 && SLUG.test(v) ? v : null);

/**
 * Reports a listing, or something inside the person's own company. The database decides whether they
 * may read what they report, and limits how many they send.
 */
export async function sendReport(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const slug = slugOf(formData.get("slug"));
  if ((company === null) === (slug === null)) return BAD_FORM;
  const input = parseReport(formData.get("reason"), formData.get("details"));
  if (!input.ok) return { status: "invalid", fieldErrors: { ...input.fieldErrors } };
  const r = await run((db) =>
    db.rpc("report_marketplace", {
      // One of them is null. The generated types do not know that the function accepts it.
      p_slug: slug as string,
      p_company_id: company as string,
      p_reason: input.reason,
      p_details: input.details,
    }),
  );
  if (!r.ok) return r.result;
  const path = company ? `/workspace/${company}/report` : `/solutions/${slug}/report`;
  revalidatePath(path);
  redirect(`${path}?done=sent`);
}

/**
 * Sends an enquiry to the company of a listing (ADR-028). The database takes the reply address from the
 * session, never from the form, and refuses if the listing names another company than the form did.
 */
export async function sendEnquiry(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const slug = slugOf(formData.get("slug"));
  const company = formData.get("company");
  const consent = formData.get("consent");
  if (!slug || typeof company !== "string") return BAD_FORM;
  const input = parseEnquiryForm((name) => formData.get(name), new Date().toISOString().slice(0, 10));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("send_enquiry", { p_slug: slug, p_company: company, p_consent: String(consent), p_fields: input.value }),
  );
  if (!r.ok) return r.result;
  revalidatePath("/profile/enquiries");
  redirect("/profile/enquiries?done=sent");
}

/** Takes an enquiry back. Only the person who sent it can. */
export async function withdrawEnquiry(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const enquiry = idOf(formData, "enquiry");
  if (!enquiry) return BAD_FORM;
  const r = await run((db) => db.rpc("withdraw_enquiry", { p_enquiry_id: enquiry }));
  if (!r.ok) return r.result;
  revalidatePath("/profile/enquiries");
  redirect("/profile/enquiries?done=taken-back");
}
