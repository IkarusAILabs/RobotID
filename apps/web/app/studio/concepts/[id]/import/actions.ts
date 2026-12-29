"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../../lib/auth/session";
import { buildConceptImport, mayCopy, parseConceptFile, pasteField, quotesOf, readField } from "../../../../../lib/studio/concept-import";
import { copySourcePage } from "../../../../../lib/studio/fetch-source";
import { missingQuotes } from "../../../../../lib/studio/page-text";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { splitImportError } from "../../../../../lib/studio/profile-import";
import { studioErrorMessage } from "../../../../../lib/studio/vocab";

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Imports a prepared draft into an approved, empty concept (DNX-01). The editor confirms reading
 * each source; the server keeps a copy of each page and checks every quote against it.
 */
export async function importConcept(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "conceptId");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The concept could not be found. Reload the page." };
  const parsed = parseConceptFile(text(formData, "json"));
  if (!parsed.ok) return { status: "error", message: `Nothing was saved. ${parsed.problems.join(" ")}` };
  const { file } = parsed;

  const unread: FieldErrors = {};
  for (const s of file.sources) {
    if (text(formData, readField(s.key)) !== "yes") {
      unread[readField(s.key)] = `Read “${s.title}” and find its quotes, then confirm it.`;
    }
  }
  if (Object.keys(unread).length > 0) return { status: "invalid", fieldErrors: unread };

  // Signed in first: a visitor must not be able to make the server fetch pages.
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { data: concept, error: access } = await session.supabase.rpc("studio_concept", { p_id: id });
  if (access) return { status: "error", message: studioErrorMessage(access) };
  if (!concept) return { status: "error", message: "The concept could not be found. Reload the page." };

  const texts: Record<string, string> = {};
  const problems: FieldErrors = {};
  await Promise.all(
    file.sources.map(async (s) => {
      const field = pasteField(s.key);
      const pasted = text(formData, field);
      if (pasted) texts[s.key] = pasted;
      else if (!mayCopy(s.url)) {
        problems[field] = `The Studio does not copy pages from this site. Paste the text of “${s.title}”.`;
        return;
      } else {
        const copy = await copySourcePage(s.url, mayCopy);
        if (!copy.ok) {
          problems[field] = `The Studio could not copy “${s.title}”: ${copy.reason}. Paste its text.`;
          return;
        }
        texts[s.key] = copy.text;
      }
      const missing = missingQuotes(texts[s.key] ?? "", quotesOf(file, s.key));
      if (missing.length > 0) {
        problems[field] = `These quotes are not word for word in ${pasted ? "the text you pasted" : "the page"} for “${s.title}”: ${missing.map((q) => `“${q}”`).join("; ")}.`;
      }
    }),
  );
  if (Object.keys(problems).length > 0) return { status: "invalid", fieldErrors: problems };

  const { error } = await session.supabase.rpc("studio_import_concept_draft", {
    p_doc: buildConceptImport(file, texts),
    p_id: id,
  });
  if (error) {
    const { item, cause } = splitImportError(error.message ?? "");
    const reason = studioErrorMessage({ ...error, message: cause });
    return { status: "error", message: `Nothing was saved. ${item ? `Problem with ${item}: ` : ""}${reason}` };
  }
  revalidatePath(`/studio/concepts/${id}`);
  redirect(`/studio/concepts/${id}?done=imported`);
}
