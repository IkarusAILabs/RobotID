"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { UUID_PATTERN } from "../../../lib/studio/parse";
import { studioErrorMessage } from "../../../lib/studio/vocab";

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** Moves an error report on: being looked at, done, or no change needed (with a note). */
export async function setReportStatus(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "reportId");
  const status = text(formData, "status");
  const note = text(formData, "note");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The report could not be found. Reload the page." };
  if (!["triaged", "actioned", "declined"].includes(status)) return { status: "error", message: "Choose what to do with the report." };
  if (status !== "triaged" && !note) {
    return { status: "invalid", fieldErrors: { [`report-note-${id}`]: "Say what was done about the report." } };
  }
  if (note.length > 2000) return { status: "invalid", fieldErrors: { [`report-note-${id}`]: "Use at most 2,000 characters." } };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_set_error_report_status", {
    p_id: id,
    p_status: status,
    ...(note ? { p_note: note } : {}),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/reports");
  redirect("/studio/reports?done=updated");
}
