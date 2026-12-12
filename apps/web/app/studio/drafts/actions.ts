"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { ImportSchema } from "../../../lib/readiness/members";
import { studioErrorMessage } from "../../../lib/studio/vocab";

const MAX_BYTES = 1_000_000;

/** Imports early-access documents from the private content repository's JSON file. */
export async function importMemberDocuments(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const file = formData.get("file");
  const pasted = formData.get("json");
  let text = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { status: "invalid", fieldErrors: { "import-file": "The file is larger than 1 MB." } };
    text = await file.text();
  } else if (typeof pasted === "string") {
    text = pasted.trim();
  }
  if (!text) return { status: "invalid", fieldErrors: { "import-file": "Choose the JSON file, or paste its contents." } };
  if (text.length > MAX_BYTES) return { status: "invalid", fieldErrors: { "import-json": "The text is longer than 1 MB." } };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: "invalid", fieldErrors: { "import-file": "That is not valid JSON. Use the file from the private content repository." } };
  }
  const parsed = ImportSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const where = first ? first.path.join(" › ") : "";
    return {
      status: "invalid",
      fieldErrors: { "import-file": `The file does not match the expected format${where ? ` (at ${where})` : ""}.` },
    };
  }

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_import_member_documents", {
    p_docs: JSON.parse(JSON.stringify(parsed.data)),
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/drafts");
  redirect(`/studio/drafts?done=imported&n=${parsed.data.documents.length}`);
}

/** Removes one early-access document. */
export async function deleteMemberDocument(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const slug = formData.get("slug");
  if (typeof slug !== "string" || !/^[a-z0-9][a-z0-9-]{2,79}$/.test(slug)) {
    return { status: "error", message: "The document could not be found. Reload the page." };
  }
  if (formData.get("confirm") !== "yes") {
    return { status: "invalid", fieldErrors: { [`confirm-${slug}`]: "Tick the box to confirm." } };
  }
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_delete_member_document", { p_slug: slug });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  revalidatePath("/studio/drafts");
  redirect("/studio/drafts?done=removed");
}
