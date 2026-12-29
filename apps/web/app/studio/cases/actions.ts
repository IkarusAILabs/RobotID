"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { parseCaseImport } from "../../../lib/cases/case-import";
import { CASE_SLUG } from "../../../lib/cases/studies";
import { problemSummary } from "../../../lib/learning/check-import";
import { studioErrorMessage } from "../../../lib/studio/vocab";

const MAX_BYTES = 2_000_000;

/** The list here, and the home page, which may feature a case (HOME-04). */
function refreshCasePages() {
  revalidatePath("/studio/cases");
  revalidatePath("/");
}

/**
 * Imports scored case studies from the private content repository's JSON file. The file is checked
 * first; the database validates again and checks the senior-editor role.
 */
export async function importCaseStudies(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const file = formData.get("file");
  const pasted = formData.get("json");
  let text = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { status: "invalid", fieldErrors: { "cases-file": "The file is larger than 2 MB." } };
    text = await file.text();
  } else if (typeof pasted === "string") {
    text = pasted.trim();
  }
  if (!text) return { status: "invalid", fieldErrors: { "cases-file": "Choose the JSON file, or paste its contents." } };
  if (text.length > MAX_BYTES) return { status: "invalid", fieldErrors: { "cases-json": "The text is longer than 2 MB." } };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: "invalid", fieldErrors: { "cases-file": "That is not valid JSON. Use the file from the private content repository." } };
  }
  const parsed = parseCaseImport(raw);
  if (!parsed.ok) return { status: "invalid", fieldErrors: { "cases-file": problemSummary(parsed.problems) } };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_import_case_studies", {
    // The review record stays in the private repository; the database takes the case itself.
    p_import: JSON.parse(JSON.stringify({ cases: parsed.cases }, (key, value) => (key === "review" ? undefined : value))),
  });
  if (error) {
    const missing = /^case_evidence_missing: ([a-z0-9-]+) ([a-z0-9_]+)$/.exec(error.message);
    if (missing) {
      return {
        status: "error",
        message: `Nothing was imported. The profile “${missing[1]}” has no single published claim for “${missing[2]}”. Publish it first, or change the evidence link.`,
      };
    }
    return { status: "error", message: studioErrorMessage(error) };
  }
  refreshCasePages();
  redirect(`/studio/cases?done=imported&n=${parsed.cases.length}`);
}

export async function withdrawCaseStudy(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const slug = formData.get("slug");
  if (typeof slug !== "string" || !CASE_SLUG.test(slug)) return { status: "error", message: "Reload the page and try again." };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_withdraw_case_study", { p_slug: slug });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  refreshCasePages();
  redirect("/studio/cases?done=withdrawn");
}

/** Chooses the case shown on the home page, or stops showing it. The database keeps at most one. */
export async function featureCaseStudy(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const slug = formData.get("slug");
  const featured = formData.get("featured") === "yes";
  if (typeof slug !== "string" || !CASE_SLUG.test(slug)) return { status: "error", message: "Reload the page and try again." };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { error } = await session.supabase.rpc("studio_feature_case_study", { p_slug: slug, p_featured: featured });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  refreshCasePages();
  redirect(`/studio/cases?done=${featured ? "featured" : "unfeatured"}`);
}
