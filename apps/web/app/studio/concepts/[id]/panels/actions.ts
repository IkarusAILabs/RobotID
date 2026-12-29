"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../../lib/auth/session";
import { checkPanel } from "../../../../../lib/studio/concept-panels";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { studioErrorMessage } from "../../../../../lib/studio/vocab";

/* STU-09: the science panels of a concept. */

const NOT_FOUND: ActionResult = { status: "error", message: "The concept or panel could not be found. Reload the page." };
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function finish(conceptId: string, code: string): never {
  revalidatePath(`/studio/concepts/${conceptId}`, "layout");
  redirect(`/studio/concepts/${conceptId}/panels?done=${code}`);
}

/** Adds a panel, or saves changes to one. Field ids start with the panel's id, or `new`. */
export async function savePanel(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const panelId = text(formData, "panelId");
  if (!UUID_PATTERN.test(conceptId) || (panelId && !UUID_PATTERN.test(panelId))) return NOT_FOUND;
  const fields = {
    topic: text(formData, "topic"),
    body: text(formData, "body"),
    would_need: text(formData, "would_need"),
    elements: formData.getAll("elements").filter((v): v is string => typeof v === "string" && UUID_PATTERN.test(v)),
  };
  const errors = Object.entries(checkPanel(fields));
  if (errors.length > 0) {
    return {
      status: "invalid",
      fieldErrors: Object.fromEntries(errors.map(([field, message]) => [`${panelId || "new"}-${field}`, message])),
    };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_save_concept_panel", {
    p_concept_id: conceptId,
    p_fields: fields,
    ...(panelId ? { p_panel_id: panelId } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "panel-saved");
}

export async function deletePanel(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const panelId = text(formData, "panelId");
  if (!UUID_PATTERN.test(conceptId) || !UUID_PATTERN.test(panelId)) return NOT_FOUND;
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_delete_concept_panel", { p_panel_id: panelId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "panel-deleted");
}
