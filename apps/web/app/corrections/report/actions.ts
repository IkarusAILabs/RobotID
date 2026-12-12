"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { allowReport, visitorKey } from "../../../lib/report-limit";
import { SLUG_PATTERN } from "../../../lib/studio/parse";
import { createSupabasePublicClient } from "../../../lib/supabase/public";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

const SENT = "/corrections/report/sent";
const PATH_PATTERN = /^\/[A-Za-z0-9/_.#?=&-]*$/;

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function errorText(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as { message?: unknown; code?: unknown };
    return `${typeof e.code === "string" ? e.code : ""} ${typeof e.message === "string" ? e.message : ""}`;
  }
  return "";
}

/** Sends a report to the editors. Nothing about the reporter is asked for. */
export async function reportError(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  // A field people never see: anything in it means a bot. Pretend it worked.
  if (text(formData, "website")) redirect(SENT);

  const body = text(formData, "body");
  const target = text(formData, "profile");
  const pagePath = text(formData, "page");
  const errors: FieldErrors = {};
  if (body.length < 10) errors["report-body"] = "Describe the error in a sentence or two.";
  else if (body.length > 4000) errors["report-body"] = "Use at most 4,000 characters.";
  if (target && target !== "site" && !SLUG_PATTERN.test(target)) errors["report-profile"] = "Choose a profile from the list.";
  if (pagePath && (!PATH_PATTERN.test(pagePath) || pagePath.length > 200)) {
    errors["report-page"] = "Give the part of the address after the site name, starting with /, e.g. /ready/work.";
  }
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const h = await headers();
  if (!allowReport(visitorKey(h.get("x-forwarded-for"), h.get("x-real-ip")))) {
    return { status: "error", message: "You have sent several reports just now. Please wait ten minutes, then try again." };
  }

  const args = {
    p_body: body,
    ...(target && target !== "site" ? { p_slug: target } : {}),
    ...(pagePath ? { p_page_path: pagePath } : {}),
  };
  const signedIn = await createSupabaseServerClient();
  if (!signedIn) return { status: "error", message: "Reports cannot be sent from this copy of the site." };
  let { error } = await signedIn.rpc("report_error", args);
  // An expired sign-in should not stop a report: send it without the account link.
  if (error && /PGRST30|JWT/i.test(errorText(error))) {
    const anon = createSupabasePublicClient();
    if (anon) ({ error } = await anon.rpc("report_error", args));
  }
  if (error) {
    const t = errorText(error);
    if (/unknown_profile/.test(t)) return { status: "invalid", fieldErrors: { "report-profile": "Choose a profile from the list." } };
    if (/report_too_short|report_too_long/.test(t)) {
      return { status: "invalid", fieldErrors: { "report-body": "Describe the error in 10 to 4,000 characters." } };
    }
    if (/rate_limited/.test(t)) {
      return { status: "error", message: "We are receiving a lot of reports just now. Please try again in an hour." };
    }
    return { status: "error", message: "We couldn't send your report just now. Please try again later." };
  }
  redirect(SENT);
}
