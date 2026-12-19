"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { todayIso } from "../../../lib/profile/reverification";
import { preparedProfile } from "../../../lib/studio/prepared-profiles";
import {
  buildImportDoc,
  CHECKED_ON_FIELD,
  FILE_FIELD,
  parseProfileFile,
  sourceTextField,
  sourceTitleField,
  splitImportError,
  type ProfileFile,
} from "../../../lib/studio/profile-import";
import { studioErrorMessage } from "../../../lib/studio/vocab";

/*
 * Imports a prepared profile as a draft (public.studio_import_entity_draft). The database
 * applies every Studio rule in one transaction: a failed quote saves nothing. The importing
 * editor becomes the author, so another editor reviews every claim.
 */

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function importProfile(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  let file: ProfileFile | undefined;
  const prepared = text(formData, "prepared");
  if (prepared) {
    file = preparedProfile(prepared);
    if (!file)
      return {
        status: "error",
        message: "That prepared profile could not be found. Go back and choose again.",
      };
  } else {
    const parsed = parseProfileFile(text(formData, "file"));
    if (!parsed.ok) {
      const errors: FieldErrors = { [FILE_FIELD]: parsed.problems.join(" ") };
      return { status: "invalid", fieldErrors: errors };
    }
    file = parsed.file;
  }

  const texts: Record<string, string> = {};
  const titles: Record<string, string> = {};
  for (const s of file.sources) {
    const pasted = text(formData, sourceTextField(s.key));
    if (pasted) texts[s.key] = pasted;
    const title = text(formData, sourceTitleField(s.key));
    if (title) titles[s.key] = title;
  }
  const built = buildImportDoc(file, {
    texts,
    titles,
    checkedOn: text(formData, CHECKED_ON_FIELD),
    today: todayIso(),
  });
  if (!built.ok) {
    // A pasted file has no text or title fields on the page: name the problems on the file field.
    if (!prepared) {
      return {
        status: "invalid",
        fieldErrors: { [FILE_FIELD]: Object.values(built.errors).join(" ") },
      };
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
