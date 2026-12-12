"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { UUID_PATTERN } from "../../../lib/studio/parse";
import { FETCH_MODES, SOURCE_TIERS, studioErrorMessage } from "../../../lib/studio/vocab";

/*
 * ST-05 sources. An editor records the page they read and pastes its text; the database
 * stores an immutable snapshot (with the editor as the provenance agent) that claims quote.
 */

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function addSourceSnapshot(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const errors: FieldErrors = {};
  const url = text(formData, "url");
  if (!/^https?:\/\/\S+\.\S+/.test(url)) errors["source-url"] = "Give the full address, starting with https://.";
  const tier = text(formData, "tier");
  if (!SOURCE_TIERS.some((t) => t.code === tier)) errors["source-tier"] = "Choose the kind of source.";
  const fetchMode = text(formData, "fetch_mode");
  if (!FETCH_MODES.some((m) => m.code === fetchMode)) errors["source-fetch-mode"] = "Say how much of the source you read.";
  const publishedAt = text(formData, "published_at");
  if (publishedAt && !/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)) errors["source-published"] = "Give the date as year-month-day.";
  const body = text(formData, "text");
  if (body.length < 20) errors["source-text"] = "Paste the passage you read (at least 20 characters).";
  if (body.length > 200_000) errors["source-text"] = "Paste at most 200,000 characters.";
  const archived = text(formData, "archived_url");
  if (archived && !/^https?:\/\/\S+\.\S+/.test(archived)) errors["source-archived"] = "Give the archived copy's full address.";
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return { status: "error", message: "Your session has ended. Sign in again." };
  const { data, error } = await session.supabase.rpc("studio_add_source_snapshot", {
    p_url: url,
    p_publisher: text(formData, "publisher"),
    p_title: text(formData, "title"),
    p_tier: tier,
    p_published_at: (publishedAt || null) as unknown as string,
    p_text: body,
    p_fetch_mode: fetchMode,
    p_archived_url: archived,
  });
  if (error || typeof data !== "string") return { status: "error", message: studioErrorMessage(error) };

  revalidatePath("/studio/sources");
  const back = text(formData, "returnTo");
  if (UUID_PATTERN.test(back)) redirect(`/studio/entities/${back}?done=source-added`);
  redirect("/studio/sources?done=added");
}
