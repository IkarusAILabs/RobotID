"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../../lib/auth/session";
import { checkSafeguard, findPerspective, readPerspective } from "../../../../../lib/studio/concept-perspectives";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { studioErrorMessage } from "../../../../../lib/studio/vocab";

/* STU-09: the three perspectives of a concept and its safeguards. */

const NOT_FOUND: ActionResult = { status: "error", message: "The concept or safeguard could not be found. Reload the page." };
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** The forms' field ids start with `key`. */
function invalid(key: string, errors: Record<string, string>): ActionResult {
  return {
    status: "invalid",
    fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, message]) => [`${key}-${field}`, message])),
  };
}

function finish(conceptId: string, code: string): never {
  revalidatePath(`/studio/concepts/${conceptId}`, "layout");
  redirect(`/studio/concepts/${conceptId}/perspectives?done=${code}`);
}

export async function savePerspective(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const perspective = findPerspective(text(formData, "perspective"));
  if (!UUID_PATTERN.test(conceptId) || !perspective) return NOT_FOUND;
  const { fields, errors } = readPerspective(perspective, (name) => text(formData, name));
  if (Object.keys(errors).length > 0) return invalid(perspective.value, errors);

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_save_concept_perspective", {
    p_concept_id: conceptId,
    p_fields: fields,
    p_perspective: perspective.value,
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "perspective-saved");
}

export async function saveSafeguard(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const safeguardId = text(formData, "safeguardId");
  if (!UUID_PATTERN.test(conceptId) || (safeguardId && !UUID_PATTERN.test(safeguardId))) return NOT_FOUND;
  const { fields, errors } = checkSafeguard({
    type: text(formData, "type"),
    response: text(formData, "response"),
    actor: text(formData, "actor"),
    state: text(formData, "state"),
    reference: text(formData, "reference"),
  });
  if (Object.keys(errors).length > 0) return invalid(safeguardId || "new", errors as Record<string, string>);

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_save_concept_safeguard", {
    p_concept_id: conceptId,
    p_fields: fields,
    ...(safeguardId ? { p_safeguard_id: safeguardId } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "safeguard-saved");
}

export async function deleteSafeguard(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const safeguardId = text(formData, "safeguardId");
  if (!UUID_PATTERN.test(conceptId) || !UUID_PATTERN.test(safeguardId)) return NOT_FOUND;
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_delete_concept_safeguard", { p_safeguard_id: safeguardId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "safeguard-deleted");
}
