"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "../../../../lib/auth/cookies";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../../../lib/marketplace/action";
import { parseOffer, parseOpenness, parseProduction, parseTermsForm } from "../../../../lib/marketplace/commercial";
import { IMAGE_TOO_LARGE, MAX_IMAGE_BYTES, removeImageMetadata, type ImageRefusal } from "../../../../lib/marketplace/image-metadata";
import { MEDIA_BUCKET } from "../../../../lib/marketplace/session";
import {
  MAX_SPECIFICATIONS,
  parseCapabilities,
  parseDetails,
  parseImageText,
  parseSpecifications,
} from "../../../../lib/marketplace/solutions";
import { IMAGE_CONTENT_TYPE, imageKind } from "../../../../lib/models/glb";
import type { AppSupabaseClient } from "../../../../lib/supabase/types";
import { refreshPublicPages } from "../../../../lib/marketplace/open";

/*
 * Solutions and their images. As in ../../actions.ts, the database decides who may do what; the IDs
 * in a form only say what is meant.
 */

const REFUSED: Record<ImageRefusal, string> = {
  rotated: "This photo is stored on its side. Open it, turn it the right way up, save it and choose it again.",
  animated: "Moving pictures cannot be used here. Save one picture from it, or link to a video.",
  damaged: "This image is damaged, or of a kind we cannot read. Save it again and choose the new file.",
};

function done(path: string, code: string): never {
  revalidatePath("/workspace", "layout");
  redirect(`${path}?done=${code}`);
}

/** The company, the solution and the version of it that a form was loaded with. */
function target(formData: FormData) {
  const company = idOf(formData, "company");
  const solution = idOf(formData, "solution");
  const revision = Number(formData.get("revision"));
  if (!company || !solution || !Number.isInteger(revision) || revision < 1) return null;
  return { company, solution, revision, path: `/workspace/${company}/solutions/${solution}` };
}

/**
 * Deletes files that no solution uses any more. The store's own rules refuse a file that is in use.
 * When this fails, an admin sees the file in the Studio a day later.
 */
async function removeFiles(supabase: AppSupabaseClient, paths: unknown): Promise<void> {
  const names = Array.isArray(paths) ? paths.filter((p): p is string => typeof p === "string") : [];
  if (names.length === 0) return;
  try {
    await supabase.storage.from(MEDIA_BUCKET).remove(names);
  } catch {
    // See above.
  }
}

export async function createSolution(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  if (!company) return BAD_FORM;
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 120)
    return { status: "invalid", fieldErrors: { name: "Enter the name of the solution, 2 to 120 characters" } };
  const r = await run((db) => db.rpc("create_solution", { p_company_id: company, p_name: name }));
  if (!r.ok) return r.result;
  done(`/workspace/${company}/solutions${isUuid(r.data) ? `/${r.data}` : ""}`, "created");
}

export async function saveDetails(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const input = parseDetails((name) => formData.get(name));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const terms = formData.getAll("terms").filter((x): x is string => typeof x === "string");
  const r = await run((db) =>
    db.rpc("update_solution", { p_solution_id: t.solution, p_revision: t.revision, p_fields: input.value, p_terms: terms }),
  );
  if (!r.ok) return r.result;
  done(t.path, "saved");
}

export async function saveCapabilities(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const topics = formData.getAll("topic").filter((x): x is string => typeof x === "string");
  const input = parseCapabilities((name) => formData.get(name), topics);
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("update_solution_capabilities", { p_solution_id: t.solution, p_revision: t.revision, p_answers: input.value }),
  );
  if (!r.ok) return r.result;
  done(`${t.path}/capabilities`, "saved");
}

export async function saveSpecifications(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const input = parseSpecifications((name) => formData.get(name), MAX_SPECIFICATIONS);
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("update_solution_specifications", { p_solution_id: t.solution, p_revision: t.revision, p_rows: input.value }),
  );
  if (!r.ok) return r.result;
  done(`${t.path}/specifications`, "saved");
}

/** The newest row a form was loaded with, or null when there was none. False when the form is broken. */
function lastOf(formData: FormData): number | null | false {
  const value = formData.get("last");
  if (value === "") return null;
  return typeof value === "string" && /^\d{1,15}$/.test(value) ? Number(value) : false;
}
const today = (): string => new Date().toISOString().slice(0, 10);

/** Price, smallest order and delivery time: on the published page at once. */
export async function saveOffer(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  const last = lastOf(formData);
  if (!t || last === false) return BAD_FORM;
  const input = parseOffer((name) => formData.get(name));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    // The database takes null for "there was none". The generated type does not say so.
    db.rpc("set_commercial_offer", { p_solution_id: t.solution, p_last: last as number, p_fields: input.value }),
  );
  if (!r.ok) return r.result;
  revalidatePath("/solutions", "layout");
  done(`${t.path}/commercial`, "offer");
}

/** Output now, reached and planned: on the published page at once. */
export async function saveProduction(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  const last = lastOf(formData);
  if (!t || last === false) return BAD_FORM;
  const input = parseProduction((name) => formData.get(name), today());
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("set_production", { p_solution_id: t.solution, p_last: last as number, p_fields: input.value }),
  );
  if (!r.ok) return r.result;
  revalidatePath("/solutions", "layout");
  done(`${t.path}/commercial`, "production");
}

/** Warranty, support and sales: part of the draft. */
export async function saveTerms(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const input = parseTermsForm((name) => formData.get(name), formData.getAll("regions"));
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("update_solution_terms", {
      p_solution_id: t.solution,
      p_revision: t.revision,
      p_fields: input.value.fields,
      p_regions: input.value.regions,
    }),
  );
  if (!r.ok) return r.result;
  done(`${t.path}/commercial`, "terms");
}

export async function saveOpenness(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const input = parseOpenness((name) => formData.get(name), today());
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("update_solution_openness", { p_solution_id: t.solution, p_revision: t.revision, p_parts: input.value }),
  );
  if (!r.ok) return r.result;
  done(`${t.path}/openness`, "saved");
}

export async function deleteSolution(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const name = formData.get("confirmName");
  if (typeof name !== "string" || !name.trim())
    return { status: "invalid", fieldErrors: { confirmName: "Type the name of the solution to confirm" } };
  const r = await run(async (db) => {
    const answer = await db.rpc("delete_solution", { p_solution_id: t.solution, p_name: name });
    if (!answer.error) await removeFiles(db, answer.data);
    return answer;
  });
  if (!r.ok) return r.result;
  done(`/workspace/${t.company}/solutions`, "deleted");
}

/** Submits what the person has just read: the database compares the hash of it. */
export async function submitSolution(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  const hash = formData.get("hash");
  if (!t || typeof hash !== "string") return BAD_FORM;
  if (formData.get("confirm") !== "yes")
    return { status: "invalid", fieldErrors: { confirm: "Confirm the statement before you submit" } };
  const r = await run((db) =>
    db.rpc("submit_solution", { p_solution_id: t.solution, p_content_hash: hash, p_confirmed: true }),
  );
  if (!r.ok) return r.result;
  done(`${t.path}/publish`, "submitted");
}

export async function cancelSubmission(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  const version = idOf(formData, "version");
  if (!t || !version) return BAD_FORM;
  const r = await run(async (db) => {
    const answer = await db.rpc("cancel_submission", { p_version_id: version });
    if (!answer.error) await removeFiles(db, answer.data);
    return answer;
  });
  if (!r.ok) return r.result;
  done(`${t.path}/publish`, "cancelled");
}

export async function withdrawSolution(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const r = await run(async (db) => {
    const answer = await db.rpc("withdraw_solution", { p_solution_id: t.solution });
    if (!answer.error) await removeFiles(db, answer.data);
    return answer;
  });
  if (!r.ok) return r.result;
  refreshPublicPages();
  done(`${t.path}/publish`, "withdrawn");
}

export async function addImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  if (!t) return BAD_FORM;
  const input = parseImageText((name) => formData.get(name));
  const errors: Record<string, string> = input.ok ? {} : { ...input.fieldErrors };
  const chosen = formData.get("file");
  let bytes: Uint8Array | null = null;
  if (chosen instanceof File && chosen.size > MAX_IMAGE_BYTES) errors.file = IMAGE_TOO_LARGE;
  else if (chosen instanceof File && chosen.size > 0) bytes = new Uint8Array(await chosen.arrayBuffer());
  const kind = bytes ? imageKind(bytes) : null;
  if (!kind && !errors.file) errors.file = "Choose a PNG, WebP or JPEG image.";
  let clean: Uint8Array | null = null;
  if (bytes && kind) {
    const r = removeImageMetadata(bytes, kind);
    if (r.ok) clean = r.bytes;
    else errors.file = REFUSED[r.reason];
  }
  if (!input.ok || !clean || !kind || Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const file = clean;
  const path = `${t.company}/${createHash("sha256").update(file).digest("hex")}.${kind}`;
  const r = await run(async (db) => {
    const upload = await db.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: IMAGE_CONTENT_TYPE[kind], upsert: false });
    // A file that is already there is the same file.
    if (upload.error && !/already exists/i.test(upload.error.message)) return { error: { message: "image_not_stored" } };
    const answer = await db.rpc("add_solution_image", {
      p_solution_id: t.solution,
      p_path: path,
      p_alt_text: input.value,
      p_rights_confirmed: true,
    });
    // Do not keep a file that was refused. The store keeps it if another solution uses it.
    if (answer.error) await removeFiles(db, [path]);
    return answer;
  });
  if (!r.ok) return r.result;
  done(`${t.path}/images`, "added");
}

export async function setMainImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  const image = idOf(formData, "image");
  if (!t || !image) return BAD_FORM;
  const r = await run((db) => db.rpc("set_main_solution_image", { p_image_id: image }));
  if (!r.ok) return r.result;
  done(`${t.path}/images`, "main");
}

export async function removeImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const t = target(formData);
  const image = idOf(formData, "image");
  if (!t || !image) return BAD_FORM;
  const r = await run(async (db) => {
    const answer = await db.rpc("remove_solution_image", { p_image_id: image });
    if (!answer.error) await removeFiles(db, [answer.data]);
    return answer;
  });
  if (!r.ok) return r.result;
  done(`${t.path}/images`, "removed");
}
