"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../../lib/auth/session";
import { checkConceptReview, isReviewStage } from "../../../../../lib/studio/concept-review";
import { checkExternalReview } from "../../../../../lib/studio/external-review";
import { conceptPath } from "../../../../../lib/dreams/concepts";
import { FOUNDATIONS_PATH } from "../../../../../lib/dreams/foundations";
import { SAFEGUARDS_PATH } from "../../../../../lib/dreams/safeguards";
import { SLUG_PATTERN, UUID_PATTERN } from "../../../../../lib/studio/parse";
import { studioErrorMessage } from "../../../../../lib/studio/vocab";

/* STU-09: submitting, reviewing and taking back a concept. The database checks who may. */

const NOT_FOUND: ActionResult = { status: "error", message: "The concept could not be found. Reload the page." };
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function finish(conceptId: string, code: string): never {
  revalidatePath(`/studio/concepts/${conceptId}`, "layout");
  redirect(`/studio/concepts/${conceptId}/review?done=${code}`);
}

export async function submitConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return NOT_FOUND;
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_submit_concept", { p_id: id });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(id, "submitted");
}

export async function reviewConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  const stage = text(formData, "stage");
  if (!UUID_PATTERN.test(id) || !isReviewStage(stage)) return NOT_FOUND;
  const { fields, errors } = checkConceptReview(stage, (name) => text(formData, name));
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { data, error } = await session.supabase.rpc("studio_review_concept", {
    p_fields: fields,
    p_id: id,
    p_version: text(formData, "version"),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(id, data === "draft" ? "returned" : "reviewed");
}

export async function recordConceptExternalReview(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return NOT_FOUND;
  const { fields, errors } = checkExternalReview((name) => text(formData, name));
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { data, error } = await session.supabase.rpc("studio_record_concept_external_review", {
    p_fields: fields,
    p_id: id,
    p_version: text(formData, "version"),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(id, data === "draft" ? "returned" : "reviewed");
}

export async function reopenConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return NOT_FOUND;
  const reason = text(formData, "reason");
  if (reason.length < 10 || reason.length > 1000) {
    return { status: "invalid", fieldErrors: { "reopen-reason": "Say why, in 10 to 1,000 characters." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_reopen_concept", { p_id: id, p_reason: reason });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(id, "returned");
}

/** DNM-13: the evidence changed, and the concept still holds. The note to readers goes away. */
export async function settleConceptEvidence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  const flag = text(formData, "flagId");
  if (!UUID_PATTERN.test(id) || !UUID_PATTERN.test(flag)) return NOT_FOUND;
  const note = text(formData, "note");
  if (note.length < 10 || note.length > 1000) {
    return { status: "invalid", fieldErrors: { [`evidence-${flag}`]: "Say why, in 10 to 1,000 characters." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_settle_concept_evidence", { p_flag_id: flag, p_note: note });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  refreshSite(text(formData, "slug"));
  finish(id, "settled");
}

/** The pages that show a published concept. The sitemap follows within the hour. */
function refreshSite(slug: string) {
  revalidatePath("/dreams-nightmares");
  revalidatePath(SAFEGUARDS_PATH);
  revalidatePath(FOUNDATIONS_PATH);
  if (!SLUG_PATTERN.test(slug)) return;
  revalidatePath(conceptPath(slug));
  revalidatePath(`${conceptPath(slug)}/card`);
}

export async function publishConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return NOT_FOUND;
  const summary = text(formData, "summary");
  const first = text(formData, "first") === "yes";
  if (summary.length > 500 || (!first && summary.length < 5)) {
    return { status: "invalid", fieldErrors: { "publish-summary": "Say what changed, in 5 to 500 characters." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_publish_concept", {
    p_id: id,
    p_summary: summary,
    p_version: text(formData, "version"),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  refreshSite(text(formData, "slug"));
  finish(id, "published");
}

export async function withdrawConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return NOT_FOUND;
  const reason = text(formData, "reason");
  if (reason.length < 10 || reason.length > 1000) {
    return { status: "invalid", fieldErrors: { "withdraw-reason": "Say why, in 10 to 1,000 characters." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_withdraw_concept", { p_id: id, p_reason: reason });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  refreshSite(text(formData, "slug"));
  finish(id, "withdrawn");
}
