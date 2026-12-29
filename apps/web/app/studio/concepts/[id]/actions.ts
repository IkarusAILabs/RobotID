"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../lib/auth/session";
import { checkElement } from "../../../../lib/studio/concept-elements";
import { UUID_PATTERN } from "../../../../lib/studio/parse";
import { studioErrorMessage } from "../../../../lib/studio/vocab";

/* STU-09: the elements of an approved concept. */

const NOT_FOUND: ActionResult = { status: "error", message: "The concept or element could not be found. Reload the page." };
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** Adds an element, or saves changes to one. Field ids start with the element's id, or `new`. */
export async function saveElement(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const elementId = text(formData, "elementId");
  if (!UUID_PATTERN.test(conceptId) || (elementId && !UUID_PATTERN.test(elementId))) return NOT_FOUND;
  const { fields, errors } = checkElement({
    type: text(formData, "type"),
    body: text(formData, "body"),
    tier: text(formData, "tier"),
    perspective: text(formData, "perspective"),
    target: text(formData, "target") === "yes",
    snapshotId: text(formData, "snapshotId"),
    quote: text(formData, "quote"),
    basis: formData.getAll("basis").filter((v): v is string => typeof v === "string" && UUID_PATTERN.test(v)),
  });
  if (Object.keys(errors).length > 0) {
    const key = elementId || "new";
    return {
      status: "invalid",
      fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, message]) => [`${key}-${field}`, message])),
    };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_save_concept_element", {
    p_concept_id: conceptId,
    p_fields: fields,
    ...(elementId ? { p_element_id: elementId } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(`/studio/concepts/${conceptId}`);
  redirect(`/studio/concepts/${conceptId}?done=element-saved`);
}

export async function deleteElement(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const elementId = text(formData, "elementId");
  if (!UUID_PATTERN.test(conceptId) || !UUID_PATTERN.test(elementId)) return NOT_FOUND;
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_delete_concept_element", { p_element_id: elementId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(`/studio/concepts/${conceptId}`);
  redirect(`/studio/concepts/${conceptId}?done=element-deleted`);
}
