"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { studioErrorMessage } from "../../../lib/studio/vocab";

const MAX_BYTES = 2_000_000;

/**
 * Imports assessed checks (held-out question banks) from the private content repository's JSON
 * file. The database validates every field and checks the senior-editor role.
 */
export async function importAssessedChecks(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const file = formData.get("file");
  const pasted = formData.get("json");
  let text = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { status: "invalid", fieldErrors: { "checks-file": "The file is larger than 2 MB." } };
    text = await file.text();
  } else if (typeof pasted === "string") {
    text = pasted.trim();
  }
  if (!text) return { status: "invalid", fieldErrors: { "checks-file": "Choose the JSON file, or paste its contents." } };
  if (text.length > MAX_BYTES) return { status: "invalid", fieldErrors: { "checks-json": "The text is longer than 2 MB." } };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: "invalid", fieldErrors: { "checks-file": "That is not valid JSON. Use the file from the private content repository." } };
  }
  const checks = (raw as { checks?: unknown } | null)?.checks;
  if (!Array.isArray(checks) || checks.length === 0) {
    return { status: "invalid", fieldErrors: { "checks-file": 'The file must contain {"checks": [...]} with at least one check.' } };
  }

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_import_assessed_checks", {
    p_import: JSON.parse(JSON.stringify({ checks })),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/checks");
  redirect(`/studio/checks?done=imported&n=${checks.length}`);
}
