"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "../../../../lib/auth/cookies";
import type { ActionResult } from "../../../../lib/auth/form-state";
import { BAD_FORM, idOf, run } from "../../../../lib/marketplace/action";
import {
  EVIDENCE_CONTENT_TYPE,
  EVIDENCE_TOO_LARGE,
  evidenceKind,
  MAX_DOCUMENTS_PER_CLAIM,
  MAX_EVIDENCE_BYTES,
  parseDocumentInput,
  parseSecurity,
  parseStatement,
} from "../../../../lib/marketplace/assurance";
import { EVIDENCE_BUCKET } from "../../../../lib/marketplace/session";
import type { AppSupabaseClient } from "../../../../lib/supabase/types";

/*
 * What a company states about standards, laws and cybersecurity, and the documents for it. The database
 * decides who may do what, and works out every label; the IDs in a form only say what is meant.
 */

/** The company, the solution if there is one, the version on screen, and the page to go back to. */
function owner(formData: FormData) {
  const company = idOf(formData, "company");
  const solution = idOf(formData, "solution");
  const revision = Number(formData.get("revision"));
  if (!company || (formData.has("solution") && !solution) || !Number.isInteger(revision) || revision < 1) return null;
  const page = formData.get("page") === "security" ? "security" : "standards";
  return {
    company,
    solution,
    revision,
    path: solution ? `/workspace/${company}/solutions/${solution}/${page}` : `/workspace/${company}/evidence`,
  };
}

function done(path: string, code: string): never {
  revalidatePath("/workspace", "layout");
  // Withdrawing a document changes the labels of what is published.
  revalidatePath("/solutions", "layout");
  redirect(`${path}?done=${code}`);
}

/**
 * Deletes a file that no document uses, and says whether it is gone. The store refuses the others; an admin
 * sees what is left a day later.
 */
async function removeFile(supabase: AppSupabaseClient, path: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    return !error && data.length > 0;
  } catch {
    return false;
  }
}

export async function saveStatement(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const o = owner(formData);
  const claim = idOf(formData, "claim");
  if (!o || (formData.has("claim") && !claim)) return BAD_FORM;
  const input = parseStatement((name) => formData.get(name), !claim);
  if (!input.ok) {
    // Each statement has its own form on the page, so its fields carry its ID.
    const errors = Object.entries(input.fieldErrors).map(([field, message]) => [claim ? `${field}-${claim}` : field, message]);
    return { status: "invalid", fieldErrors: Object.fromEntries(errors) as Record<string, string> };
  }
  const r = await run((db) =>
    db.rpc("save_framework_claim", {
      // The database wants exactly one of the two, and no ID for a new statement.
      p_company_id: (o.solution ? null : o.company) as string,
      p_solution_id: o.solution as string,
      p_claim_id: claim as string,
      p_revision: o.revision,
      p_fields: input.value,
    }),
  );
  if (!r.ok) return r.result;
  done(o.path, "saved");
}

export async function removeStatement(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const o = owner(formData);
  const claim = idOf(formData, "claim");
  if (!o || !claim) return BAD_FORM;
  const r = await run((db) => db.rpc("remove_framework_claim", { p_claim_id: claim, p_revision: o.revision }));
  if (!r.ok) return r.result;
  done(o.path, "removed");
}

export async function saveSecurity(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const o = owner(formData);
  const solution = o?.solution;
  if (!o || !solution) return BAD_FORM;
  const topics = formData.getAll("topic").filter((x): x is string => typeof x === "string");
  const input = parseSecurity((name) => formData.get(name), topics);
  if (!input.ok) return { status: "invalid", fieldErrors: input.fieldErrors };
  const r = await run((db) =>
    db.rpc("update_solution_security", { p_solution_id: solution, p_revision: o.revision, p_answers: input.value }),
  );
  if (!r.ok) return r.result;
  done(o.path, "saved");
}

export async function attachEvidence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const o = owner(formData);
  const claim = idOf(formData, "claim");
  if (!o || !claim) return BAD_FORM;
  const documents = formData.getAll("documents").filter((x): x is string => isUuid(x));
  if (documents.length > MAX_DOCUMENTS_PER_CLAIM)
    return { status: "invalid", fieldErrors: { [`documents-${claim}`]: `Choose ${MAX_DOCUMENTS_PER_CLAIM} documents or fewer` } };
  const r = await run((db) => db.rpc("set_claim_evidence", { p_claim_id: claim, p_document_ids: documents }));
  if (!r.ok) return r.result;
  done(o.path, "documents");
}

export async function addEvidence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  if (!company) return BAD_FORM;
  const input = parseDocumentInput((name) => formData.get(name), new Date().toISOString().slice(0, 10));
  const errors: Record<string, string> = input.ok ? {} : { ...input.fieldErrors };
  const chosen = formData.get("file");
  let bytes: Uint8Array | null = null;
  if (chosen instanceof File && chosen.size > MAX_EVIDENCE_BYTES) errors.file = EVIDENCE_TOO_LARGE;
  else if (chosen instanceof File && chosen.size > 0) bytes = new Uint8Array(await chosen.arrayBuffer());
  const kind = bytes ? evidenceKind(bytes) : null;
  if (!kind && !errors.file) errors.file = "Choose a PDF, PNG or JPEG file.";
  if (!input.ok || !bytes || !kind || Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const file = bytes;
  const path = `${company}/${createHash("sha256").update(file).digest("hex")}.${kind}`;
  const r = await run(async (db) => {
    const upload = await db.storage.from(EVIDENCE_BUCKET).upload(path, file, { contentType: EVIDENCE_CONTENT_TYPE[kind], upsert: false });
    // A file that is already there is the same file.
    if (upload.error && !/already exists/i.test(upload.error.message)) return { error: { message: "file_not_stored" } };
    const answer = await db.rpc("add_evidence", {
      p_company_id: company,
      p_path: path,
      p_size: file.byteLength,
      p_fields: input.value,
      p_confirmed: true,
    });
    // Do not keep a file that was refused. The store keeps it if a document uses it.
    if (answer.error) await removeFile(db, path);
    return answer;
  });
  if (!r.ok) return r.result;
  done(`/workspace/${company}/evidence`, "added");
}

export async function withdrawEvidence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const company = idOf(formData, "company");
  const document = idOf(formData, "document");
  if (!company || !document) return BAD_FORM;
  let deleted = false;
  const r = await run(async (db) => {
    const answer = await db.rpc("withdraw_evidence", { p_document_id: document });
    if (!answer.error) deleted = await removeFile(db, answer.data);
    return answer;
  });
  if (!r.ok) return r.result;
  done(`/workspace/${company}/evidence`, deleted ? "withdrawn" : "file_left");
}
