"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { checkProposal, isHazard } from "../../../lib/studio/concepts";
import { UUID_PATTERN } from "../../../lib/studio/parse";
import { studioErrorMessage } from "../../../lib/studio/vocab";

/* STU-08: concept proposals and the editorial lead's decision (the database checks who may). */

const PAGE = "/studio/concepts";
const NOT_FOUND: ActionResult = { status: "error", message: "The proposal could not be found. Reload the page." };
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** A new proposal, or a revision of one that waits or was rejected. Field ids start with `key`. */
export async function proposeConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (id && !UUID_PATTERN.test(id)) return NOT_FOUND;
  const key = id || "new";
  const { fields, errors } = checkProposal({
    code_name: text(formData, "code_name"),
    premise: text(formData, "premise"),
    hazard: text(formData, "hazard"),
    rationale: text(formData, "rationale"),
  });
  if (Object.keys(errors).length > 0) {
    return {
      status: "invalid",
      fieldErrors: Object.fromEntries(Object.entries(errors).map(([field, message]) => [`${key}-${field}`, message])),
    };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_propose_concept", { p_fields: fields, ...(id ? { p_id: id } : {}) });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=proposed`);
}

export async function decideConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return NOT_FOUND;
  const decision = text(formData, "decision");
  const hazard = text(formData, "hazard");
  const notes = text(formData, "notes");
  const errors: FieldErrors = {};
  if (!["accept", "reject"].includes(decision)) errors[`${id}-decision`] = "Choose a decision.";
  if (!isHazard(hazard)) errors[`${id}-decided-hazard`] = "Choose how sensitive it is.";
  if (notes.length < 10 || notes.length > 1000) errors[`${id}-notes`] = "Say why, in 10 to 1,000 characters.";
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_decide_concept", {
    p_decision: decision,
    p_hazard: hazard,
    p_id: id,
    p_notes: notes,
    p_version: text(formData, "version"),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=${decision === "accept" ? "approved" : "rejected"}`);
}
