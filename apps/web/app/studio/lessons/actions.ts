"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { buildPracticeImport } from "../../../lib/learning/practice";
import { WORK_PATH } from "../../../lib/readiness/work-path";
import { studioErrorMessage } from "../../../lib/studio/vocab";

/**
 * Publishes the lesson checks exactly as they stand in the site's lesson code (senior editor or
 * admin; the database checks the role). Readers can save answers only to a published version.
 */
export async function publishLessonChecks(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  if (formData.get("confirm") !== "yes") {
    return { status: "invalid", fieldErrors: { "confirm-publish": "Tick the box to confirm." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_import_practice_quizzes", {
    p_import: JSON.parse(JSON.stringify(buildPracticeImport(WORK_PATH))),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/lessons");
  redirect("/studio/lessons?done=published");
}
