"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { todayIso } from "../../../lib/profile/reverification";
import { copySourcePage } from "../../../lib/studio/fetch-source";
import { preparedProfile } from "../../../lib/studio/prepared-profiles";
import {
  buildImportDoc,
  CHECKED_ON_FIELD,
  CONFIRM_FIELD,
  FILE_FIELD,
  parseProfileFile,
  quotesFrom,
  sourceTextField,
  sourceTitleField,
  splitImportError,
  type CapturedSource,
  type ProfileFile,
} from "../../../lib/studio/profile-import";
import { studioErrorMessage } from "../../../lib/studio/vocab";

/*
 * Imports a prepared profile as a draft (public.studio_import_entity_draft). The editor
 * confirms opening each source and checking its quotes; the server copies each prepared page
 * so every quote is still checked word for word against a stored copy. Lines the editor
 * pastes are used only when a site refuses the copy. The database applies every Studio rule
 * in one transaction, and the importing editor becomes the author, so another editor
 * reviews every claim.
 */

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function importProfile(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const prepared = text(formData, "prepared");
  const confirmed = formData.get(CONFIRM_FIELD) === "yes";
  const checkedOn = text(formData, CHECKED_ON_FIELD);
  const sources: Record<string, CapturedSource> = {};
  let file: ProfileFile;

  if (prepared) {
    const found = preparedProfile(prepared);
    if (!found)
      return {
        status: "error",
        message: "That prepared profile could not be found. Go back and choose again.",
      };
    file = found;
    if (!confirmed) {
      return {
        status: "invalid",
        fieldErrors: {
          [CONFIRM_FIELD]:
            "Confirm that you opened each page and found every quote in the table on it.",
        },
      };
    }
    const copyFailures: Record<string, string> = {};
    for (const s of file.sources) {
      const pasted = text(formData, sourceTextField(s.key));
      const typedTitle = text(formData, sourceTitleField(s.key));
      if (pasted) {
        sources[s.key] = { text: pasted, capture: "editor_paste", title: typedTitle };
        continue;
      }
      const copy = await copySourcePage(s.url);
      if (copy.ok) {
        sources[s.key] = {
          text: copy.text,
          capture: "server_copy",
          title: typedTitle || copy.title,
        };
      } else {
        copyFailures[sourceTextField(s.key)] =
          `The Studio could not copy ${s.url}: ${copy.reason}. Paste the lines that contain these quotes: ` +
          quotesFrom(file, s.key)
            .map((q) => `“${q}”`)
            .join("; ") +
          ".";
      }
    }
    if (Object.keys(copyFailures).length > 0)
      return { status: "invalid", fieldErrors: copyFailures };
  } else {
    const parsed = parseProfileFile(text(formData, "file"));
    if (!parsed.ok)
      return { status: "invalid", fieldErrors: { [FILE_FIELD]: parsed.problems.join(" ") } };
    file = parsed.file;
    for (const s of file.sources) sources[s.key] = { text: s.text ?? "", capture: "editor_paste" };
  }

  const built = buildImportDoc(file, { sources, confirmed, checkedOn, today: todayIso() });
  if (!built.ok) {
    if (!prepared) {
      // A pasted file has no per-source fields on the page: name the problems on the file field.
      const { [CHECKED_ON_FIELD]: date, [CONFIRM_FIELD]: confirm, ...rest } = built.errors;
      const fieldErrors: Record<string, string> = {};
      if (date) fieldErrors[CHECKED_ON_FIELD] = date;
      if (confirm) fieldErrors[`${CONFIRM_FIELD}-file`] = confirm;
      if (Object.keys(rest).length > 0) fieldErrors[FILE_FIELD] = Object.values(rest).join(" ");
      return { status: "invalid", fieldErrors };
    }
    return { status: "invalid", fieldErrors: built.errors };
  }

  const session = await getSessionContext();
  if (session.kind !== "signed_in")
    return { status: "error", message: "Your session has ended. Sign in again." };
  const { data, error } = await session.supabase.rpc("studio_import_entity_draft", {
    p_doc: built.doc as never,
  });
  if (error) {
    const { item, cause } = splitImportError(error.message ?? "");
    const reason = studioErrorMessage({ ...error, message: cause });
    return {
      status: "error",
      message: `Nothing was saved. ${item ? `Problem with ${item}: ` : ""}${reason}`,
    };
  }
  revalidatePath("/studio/entities");
  redirect(`/studio/entities/${String(data)}?done=imported`);
}
