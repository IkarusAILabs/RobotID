"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SERVICE_ERROR_MESSAGE, type ActionResult } from "../../lib/auth/form-state";
import { formatWhen } from "../../lib/learning/checks";
import { BAD_FORM, idOf, run } from "../../lib/marketplace/action";
import { parseEnquiryForm } from "../../lib/marketplace/enquiries";
import { allowAnswer } from "../../lib/marketplace/limits";
import { parseReport, parseReportNumber, parseVisitorAnswer, type VisitorAnswerState, type VisitorReportState } from "../../lib/marketplace/reports";
import { companyErrorMessage } from "../../lib/marketplace/workspace";
import { allowReport, visitorKey } from "../../lib/report-limit";
import { createSupabasePublicClient } from "../../lib/supabase/public";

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

async function visitorAddress(): Promise<string> {
  const h = await headers();
  return visitorKey(h.get("x-forwarded-for"), h.get("x-real-ip"));
}

/**
 * Reports a listing without an account (ADR-030). Nothing about the person is asked for or sent on. The
 * number goes back in the answer to the form, never in an address, where it would be logged and remembered.
 */
export async function sendVisitorReport(_previous: VisitorReportState, formData: FormData): Promise<VisitorReportState> {
  const slug = slugOf(formData.get("slug"));
  // A field people never see: anything in it means a bot.
  if (!slug || formData.get("website")) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  const input = parseReport(formData.get("reason"), formData.get("details"));
  if (!input.ok) return { status: "invalid", fieldErrors: { ...input.fieldErrors } };
  if (!allowReport(`listing:${await visitorAddress()}`)) {
    return { status: "error", message: "There have been several reports from your network just now. Wait ten minutes, then try again." };
  }
  const supabase = createSupabasePublicClient();
  if (!supabase) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  try {
    const { data, error } = await supabase.rpc("report_listing_as_visitor", { p_slug: slug, p_reason: input.reason, p_details: input.details });
    if (error) return { status: "error", message: companyErrorMessage(error) };
    return typeof data === "string" ? { status: "sent", number: data } : { status: "error", message: SERVICE_ERROR_MESSAGE };
  } catch {
    return { status: "error", message: SERVICE_ERROR_MESSAGE };
  }
}

/** The answer to a report that was sent without an account. Whoever has the number may read it. */
export async function readVisitorAnswer(_previous: VisitorAnswerState, formData: FormData): Promise<VisitorAnswerState> {
  const number = parseReportNumber(formData.get("number"));
  if (!number) return { status: "invalid", fieldErrors: { number: "Enter the whole number: 20 digits and letters from A to F" } };
  if (!allowAnswer(await visitorAddress())) {
    return { status: "error", message: "There have been many tries from your network just now. Wait ten minutes, then try again." };
  }
  const supabase = createSupabasePublicClient();
  if (!supabase) return { status: "error", message: SERVICE_ERROR_MESSAGE };
  try {
    const { data, error } = await supabase.rpc("visitor_report_answer", { p_key: number });
    if (error) return { status: "error", message: SERVICE_ERROR_MESSAGE };
    const report = parseVisitorAnswer(data);
    return report ? { status: "found", report, sent: formatWhen(report.at) } : { status: "invalid", fieldErrors: { number: "We have no report with this number. Check it" } };
  } catch {
    return { status: "error", message: SERVICE_ERROR_MESSAGE };
  }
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
