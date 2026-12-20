"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { CAPABILITY_SLUG_PATTERN } from "../../../lib/studio/capabilities";
import { studioErrorMessage } from "../../../lib/studio/vocab";

/* Adds a capability class or renames one (senior editors; the database checks the role). */

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function saveCapabilityClass(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const slug = text(formData, "slug");
  const name = text(formData, "name");
  const description = text(formData, "description");
  const errors: FieldErrors = {};
  if (!CAPABILITY_SLUG_PATTERN.test(slug) || slug.length > 60) {
    errors["capability-slug"] =
      "Use lower-case letters, numbers and single hyphens (at most 60 characters).";
  }
  if (name.length < 2 || name.length > 80)
    errors["capability-name"] = "Give a name of 2 to 80 characters.";
  if (description.length < 10 || description.length > 300) {
    errors["capability-description"] = "Describe the class in 10 to 300 characters.";
  }
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };
  const session = await getSessionContext();
  if (session.kind !== "signed_in")
    return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_save_capability_node", {
    p_slug: slug,
    p_name: name,
    p_description: description,
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/capabilities");
  redirect("/studio/capabilities?done=saved");
}
