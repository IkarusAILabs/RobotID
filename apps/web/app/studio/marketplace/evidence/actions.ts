"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../../../lib/marketplace/action";
import { parseReview } from "../../../../lib/marketplace/assurance";

const PAGE = "/studio/marketplace/evidence";

/**
 * Records what a reviewer found. The database checks the right, the authenticator app, that the reviewer
 * has nothing to do with the company, and that they read what is there now.
 */
export async function reviewEvidence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const version = idOf(formData, "version");
  const claim = idOf(formData, "claim");
  const document = idOf(formData, "document");
  const hash = formData.get("hash");
  if (!version || !claim || !document || typeof hash !== "string") return BAD_FORM;
  const input = parseReview(formData.get("opinion"), formData.getAll("checks"), formData.get("note"));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const { opinion, checks, note } = input.value;
  const r = await run((db) =>
    db.rpc("studio_review_evidence", {
      p_version_id: version,
      p_claim_id: claim,
      p_document_id: document,
      p_review_hash: hash,
      p_opinion: opinion,
      p_checks: opinion === "not_accepted" ? [] : checks,
      p_note: note,
    }),
  );
  if (!r.ok) return r.result;
  revalidatePath("/studio/marketplace", "layout");
  revalidatePath("/solutions", "layout");
  const code = opinion === "not_accepted" ? "refused" : r.data === opinion ? "reviewed" : "second";
  redirect(`${PAGE}?done=${code}`);
}
