"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { todayIso } from "../../../lib/profile/reverification";
import { copySourcePage } from "../../../lib/studio/fetch-source";
import {
  BULK_CHECKED_ON_FIELD,
  BULK_CONFIRM_FIELD,
  BULK_PROFILES_FIELD,
  bulkImportMessage,
  type BulkOutcome,
} from "../../../lib/studio/bulk";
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

/**
 * Imports several prepared profiles at once. The same rules as one at a time: the editor
 * confirms checking every page, the server copies each page, every quote is checked word for
 * word, and each profile is its own transaction. One that fails is reported and does not stop
 * the others.
 */
export async function importAllPrepared(
  _previous: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const files = formData
    .getAll(BULK_PROFILES_FIELD)
    .map((v) => (typeof v === "string" ? preparedProfile(v) : undefined))
    .filter((f): f is ProfileFile => f !== undefined);
  const confirmed = formData.get(BULK_CONFIRM_FIELD) === "yes";
  const checkedOn = text(formData, BULK_CHECKED_ON_FIELD);
  const today = todayIso();

  const fieldErrors: Record<string, string> = {};
  if (files.length === 0) fieldErrors[`${BULK_PROFILES_FIELD}-0`] = "Choose at least one profile.";
  if (!confirmed)
    fieldErrors[BULK_CONFIRM_FIELD] =
      "Confirm that you opened every page and found each quote on it.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkedOn))
    fieldErrors[BULK_CHECKED_ON_FIELD] = "Give the date you checked the pages, as year-month-day.";
  else if (checkedOn > today)
    fieldErrors[BULK_CHECKED_ON_FIELD] = "The date you checked cannot be in the future.";
  if (Object.keys(fieldErrors).length > 0) return { status: "invalid", fieldErrors };

  const session = await getSessionContext();
  if (session.kind !== "signed_in")
    return { status: "error", message: "Your session has ended. Sign in again." };

  // Copy every page once, in parallel: some profiles share a page.
  const urls = [...new Set(files.flatMap((f) => f.sources.map((s) => s.url)))];
  const copies = new Map(await Promise.all(urls.map(async (u) => [u, await copySourcePage(u)] as const)));

  const outcomes: BulkOutcome[] = [];
  for (const file of files) {
    const name = file.entity.canonical_name;
    const sources: Record<string, CapturedSource> = {};
    let failure: string | null = null;
    for (const s of file.sources) {
      const copy = copies.get(s.url);
      if (copy?.ok) sources[s.key] = { text: copy.text, capture: "server_copy", title: copy.title };
      else failure = `the Studio could not copy ${s.url}${copy ? `: ${copy.reason}` : ""}`;
    }
    if (failure) {
      outcomes.push({ name, ok: false, reason: failure });
      continue;
    }
    const built = buildImportDoc(file, { sources, confirmed, checkedOn, today });
    if (!built.ok) {
      outcomes.push({ name, ok: false, reason: Object.values(built.errors).join(" ") });
      continue;
    }
    const { error } = await session.supabase.rpc("studio_import_entity_draft", {
      p_doc: built.doc as never,
    });
    if (error) {
      const { item, cause } = splitImportError(error.message ?? "");
      const reason = studioErrorMessage({ ...error, message: cause });
      outcomes.push({ name, ok: false, reason: item ? `${item}: ${reason}` : reason });
      continue;
    }
    outcomes.push({ name, ok: true });
  }

  revalidatePath("/studio/entities");
  revalidatePath("/studio/import");
  if (outcomes.every((o) => o.ok)) redirect(`/studio/entities?done=imported-all&n=${outcomes.length}`);
  return { status: "error", message: bulkImportMessage(outcomes) };
}
