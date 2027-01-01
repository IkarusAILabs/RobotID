"use server";

import { headers } from "next/headers";
import { allowReport, visitorKey } from "../../lib/report-limit";
import {
  REQUEST_KINDS,
  complaintFailure,
  parseReference,
  rightsRequestFailure,
  validateComplaint,
  validateRightsRequest,
  type ComplaintState,
} from "../../lib/privacy/rights";
import { createSupabasePublicClient } from "../../lib/supabase/public";
import { createSupabaseServerClient } from "../../lib/supabase/server";

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

/**
 * PRF-07 data-protection complaint (DUAA s.103 / DPA 2018 s.164A). No account needed; a signed-in
 * complaint is linked to the account. The reference shown on submit is the acknowledgement of
 * receipt. The free text goes only to the database, never to logs.
 */
export async function submitComplaint(_previous: ComplaintState, formData: FormData): Promise<ComplaintState> {
  const details = text(formData, "details").trim();
  const contactEmail = text(formData, "email").trim();
  // A field people never see: anything in it means a bot.
  if (text(formData, "website")) return { status: "error", message: "We couldn't send your complaint. Please try again later." };

  const fieldErrors = validateComplaint({ details, contactEmail });
  if (Object.keys(fieldErrors).length > 0) return { status: "invalid", fieldErrors };

  const h = await headers();
  if (!allowReport(`complaint:${visitorKey(h.get("x-forwarded-for"), h.get("x-real-ip"))}`)) {
    return { status: "error", message: "You have sent several messages just now. Please wait ten minutes, then try again." };
  }

  const args = { p_details: details, ...(contactEmail ? { p_contact_email: contactEmail } : {}) };
  const signedIn = await createSupabaseServerClient();
  if (!signedIn) return { status: "error", message: "Complaints cannot be sent from this copy of the site." };
  let result = await signedIn.rpc("submit_dp_complaint", args);
  // An expired sign-in must not stop a complaint: send it without the account link.
  if (result.error && /PGRST30|JWT/i.test(`${result.error.code ?? ""} ${result.error.message}`)) {
    const anon = createSupabasePublicClient();
    if (anon) result = await anon.rpc("submit_dp_complaint", args);
  }
  if (result.error) return complaintFailure(result.error);
  const reference = parseReference(result.data);
  return reference ? { status: "sent", reference } : { status: "error", message: "We couldn't send your complaint just now. Please try again later." };
}

/** Any other data-protection request. Signed in or not; a visitor has to leave an address for the answer. */
export async function submitRightsRequest(_previous: ComplaintState, formData: FormData): Promise<ComplaintState> {
  const kind = text(formData, "kind");
  const contactEmail = text(formData, "email").trim();
  // Text typed before another kind was chosen is not sent.
  const details = REQUEST_KINDS.some((k) => k.kind === kind && k.needs) ? text(formData, "details").trim() : "";
  if (text(formData, "website")) return { status: "error", message: "We couldn't send your request. Please try again later." };

  const fieldErrors = validateRightsRequest({ kind, details, contactEmail });
  if (Object.keys(fieldErrors).length > 0) return { status: "invalid", fieldErrors };

  const h = await headers();
  if (!allowReport(`rights:${visitorKey(h.get("x-forwarded-for"), h.get("x-real-ip"))}`)) {
    return { status: "error", message: "You have sent several messages just now. Please wait ten minutes, then try again." };
  }
  const args = { p_kind: kind, ...(details ? { p_details: details } : {}), ...(contactEmail ? { p_contact_email: contactEmail } : {}) };
  const signedIn = await createSupabaseServerClient();
  if (!signedIn) return { status: "error", message: "Requests cannot be sent from this copy of the site." };
  let result = await signedIn.rpc("submit_rights_request", args);
  // An expired sign-in must not stop a request: send it without the account link.
  if (result.error && /PGRST30|JWT/i.test(`${result.error.code ?? ""} ${result.error.message}`)) {
    const anon = createSupabasePublicClient();
    if (anon) result = await anon.rpc("submit_rights_request", args);
  }
  if (result.error) return rightsRequestFailure(result.error);
  const reference = parseReference(result.data);
  return reference ? { status: "sent", reference } : rightsRequestFailure(null);
}
