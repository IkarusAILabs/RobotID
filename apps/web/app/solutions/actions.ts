"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../lib/marketplace/action";
import { parseReport } from "../../lib/marketplace/reports";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Reports a listing, or something inside the person's own company. The database decides whether they
 * may read what they report, and limits how many they send.
 */
export async function sendReport(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const given = formData.get("slug");
  const slug = typeof given === "string" && given.length <= 90 && SLUG.test(given) ? given : null;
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
