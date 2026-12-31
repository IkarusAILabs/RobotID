"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult, FieldErrors } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import {
  GLB_REASON_TEXT,
  IMAGE_CONTENT_TYPE,
  imageKind,
  inspectGlb,
  MAX_FALLBACK_BYTES,
  MAX_MODEL_BYTES,
} from "../../../lib/models/glb";
import { licenceTextFromForm } from "../../../lib/models/licence-text";
import { SHA256_PATTERN, SPDX_ALLOWED, STORAGE_BUCKET } from "../../../lib/models/records";
import { LICENCES_PATH, licenceRecordAnchor, modelAnchor, MODELS_PATH } from "../../../lib/studio/model-queue";
import { studioErrorMessage } from "../../../lib/studio/vocab";
import type { AppSupabaseClient } from "../../../lib/supabase/types";

/*
 * Licensed 3D models (migration 20261229000001). Every rule that matters is enforced by the
 * database: who may review, four eyes, the licence hash, the budget ceiling, the fallback and
 * a published profile. These actions measure uploads and show plain-language errors.
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function file(formData: FormData, key: string): File | null {
  const v = formData.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

async function supabaseOrNull(): Promise<AppSupabaseClient | null> {
  const session = await getSessionContext();
  return session.kind === "signed_in" ? session.supabase : null;
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Uploads a content-addressed file. A file that is already there is the same file. */
async function upload(supabase: AppSupabaseClient, path: string, bytes: Uint8Array, contentType: string): Promise<boolean> {
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, bytes, { contentType, upsert: false });
  if (!error) return true;
  const status = (error as { statusCode?: unknown; status?: unknown }).statusCode ?? (error as { status?: unknown }).status;
  return String(status) === "409" || /already exists/i.test(error.message);
}

/** Back to the page the work was on, with the model or record it was about still open. */
function done(code: string, page: string, item?: string): never {
  revalidatePath(MODELS_PATH);
  revalidatePath(LICENCES_PATH);
  redirect(`${page}?done=${code}${item ? `&item=${item}` : ""}`);
}

export async function saveLicence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "licenceId");
  const errors: FieldErrors = {};
  const spdx = text(formData, "spdx_id");
  let licenceText = licenceTextFromForm(formData.get("licence_text"));
  let hash = text(formData, "licence_file_sha256").toLowerCase();
  const licenceFile = file(formData, "licence_file");
  const k = id || "new";
  if (id && !UUID_PATTERN.test(id)) return { status: "error", message: "The licence record could not be found. Reload the page." };
  if (licenceFile) {
    if (licenceFile.size > 200_000) errors[`licence-file-${k}`] = "A licence file is at most 200 KB.";
    else {
      const bytes = new Uint8Array(await licenceFile.arrayBuffer());
      const fileHash = sha256(bytes);
      if (hash && hash !== fileHash) {
        errors[`licence-sha-${k}`] = "The hash you gave does not match the file you chose. Check that it is the pinned version's file.";
      }
      hash = fileHash;
      licenceText = new TextDecoder().decode(bytes);
    }
  }
  if (!/^https:\/\/\S+$/.test(text(formData, "source_repo"))) {
    errors[`licence-source-${k}`] = "Give the source's full address, starting with https://.";
  }
  if (!text(formData, "pinned_version")) errors[`licence-pinned-${k}`] = "Give the exact commit or release the files come from.";
  if (spdx && !(SPDX_ALLOWED as readonly string[]).includes(spdx)) errors[`licence-spdx-${k}`] = "Choose a licence from the list.";
  if (hash && !SHA256_PATTERN.test(hash)) errors[`licence-sha-${k}`] = "Give the 64-character SHA-256 of the licence file.";
  if (licenceText.length > 100_000) errors[`licence-text-${k}`] = "The licence text is too long.";
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { data: savedId, error } = await supabase.rpc("studio_save_asset_licence", {
    ...(id ? { p_id: id } : {}),
    p_fields: {
      source_repo: text(formData, "source_repo"),
      pinned_version: text(formData, "pinned_version"),
      spdx_id: spdx,
      licence_file_sha256: hash,
      licence_text: licenceText,
      attribution: text(formData, "attribution"),
      notice_text: text(formData, "notice_text"),
      statement_of_changes: text(formData, "statement_of_changes"),
      trademark_notes: text(formData, "trademark_notes"),
      logo_removed: text(formData, "logo_removed"),
      rights_holder: text(formData, "rights_holder"),
    },
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  done("licence-saved", LICENCES_PATH, licenceRecordAnchor(savedId));
}

export async function reviewLicence(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "licenceId");
  const decision = text(formData, "decision");
  if (!UUID_PATTERN.test(id) || !["complete", "rejected"].includes(decision)) {
    return { status: "error", message: "The licence record could not be found. Reload the page." };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_review_asset_licence", { p_id: id, p_decision: decision });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  done(decision === "complete" ? "licence-complete" : "licence-rejected", LICENCES_PATH, licenceRecordAnchor(id));
}

export async function uploadModel(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const entityId = text(formData, "entityId");
  const licenceId = text(formData, "licenceId");
  const fidelity = text(formData, "fidelity_label");
  const glb = file(formData, "model_file");
  const errors: FieldErrors = {};
  if (!UUID_PATTERN.test(entityId)) errors["model-entity"] = "Choose the profile this model shows.";
  if (!UUID_PATTERN.test(licenceId)) errors["model-licence"] = "Choose the licence record for this file.";
  if (!["genuine_model", "derived_from_open_model"].includes(fidelity)) errors["model-fidelity"] = "Choose where the model comes from.";
  if (!glb) errors["model-file"] = "Choose a .glb file.";
  else if (glb.size > MAX_MODEL_BYTES) errors["model-file"] = GLB_REASON_TEXT.too_large;
  if (Object.keys(errors).length > 0 || !glb) return { status: "invalid", fieldErrors: errors };

  const bytes = new Uint8Array(await glb.arrayBuffer());
  const inspected = inspectGlb(bytes);
  if (!inspected.ok) {
    return { status: "invalid", fieldErrors: { "model-file": GLB_REASON_TEXT[inspected.reason] ?? GLB_REASON_TEXT.not_glb } };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const path = `models/${sha256(bytes)}.glb`;
  if (!(await upload(supabase, path, bytes, "model/gltf-binary"))) {
    return { status: "error", message: "The file could not be stored. Try again, or tell the developers." };
  }
  const { stats } = inspected;
  const { data: modelId, error } = await supabase.rpc("studio_add_model", {
    p_fields: {
      entity_id: entityId,
      asset_licence_id: licenceId,
      storage_path: path,
      fidelity_label: fidelity,
      fidelity_note: text(formData, "fidelity_note"),
      triangle_count: stats.triangles,
      draw_calls: stats.drawCalls,
      file_size_bytes: stats.bytes,
      named_nodes: stats.namedNodes,
    },
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  done("model-added", MODELS_PATH, modelAnchor(modelId));
}

export async function uploadFallback(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "modelId");
  const alt = text(formData, "alt_text");
  const image = file(formData, "fallback_file");
  const errors: FieldErrors = {};
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The model could not be found. Reload the page." };
  if (alt.length < 10 || alt.length > 500) errors[`fallback-alt-${id}`] = "Describe the image in 10 to 500 characters.";
  if (!image) errors[`fallback-file-${id}`] = "Choose a PNG, WebP or JPEG image.";
  else if (image.size > MAX_FALLBACK_BYTES) errors[`fallback-file-${id}`] = "The image is over 2 MB.";
  if (Object.keys(errors).length > 0 || !image) return { status: "invalid", fieldErrors: errors };
  const bytes = new Uint8Array(await image.arrayBuffer());
  const kind = imageKind(bytes);
  if (!kind) return { status: "invalid", fieldErrors: { [`fallback-file-${id}`]: "Choose a PNG, WebP or JPEG image." } };

  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const path = `fallbacks/${sha256(bytes)}.${kind}`;
  if (!(await upload(supabase, path, bytes, IMAGE_CONTENT_TYPE[kind]))) {
    return { status: "error", message: "The image could not be stored. Try again, or tell the developers." };
  }
  const { error } = await supabase.rpc("studio_set_model_fallback", { p_id: id, p_storage_path: path, p_alt_text: alt });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  done("fallback-saved", MODELS_PATH, modelAnchor(id));
}

export async function saveModelChecks(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "modelId");
  const budget = text(formData, "device_budget");
  const policy = text(formData, "content_policy");
  const valid = ["pending", "pass", "fail"];
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The model could not be found. Reload the page." };
  if (!valid.includes(budget) || !valid.includes(policy)) {
    return { status: "invalid", fieldErrors: { [`checks-budget-${id}`]: "Choose a result for each check." } };
  }
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_set_model_checks", {
    p_id: id,
    p_device_budget: budget,
    p_content_policy: policy,
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  done("checks-saved", MODELS_PATH, modelAnchor(id));
}

export async function publishModel(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "modelId");
  const slug = text(formData, "slug");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The model could not be found. Reload the page." };
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_publish_model", { p_id: id });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) revalidatePath(`/universe/${slug}`);
  revalidatePath("/licences");
  done("model-published", MODELS_PATH, modelAnchor(id));
}

export async function archiveModel(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = text(formData, "modelId");
  const slug = text(formData, "slug");
  if (!UUID_PATTERN.test(id)) return { status: "error", message: "The model could not be found. Reload the page." };
  const supabase = await supabaseOrNull();
  if (!supabase) return SESSION_ENDED;
  const { error } = await supabase.rpc("studio_archive_model", { p_id: id });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) revalidatePath(`/universe/${slug}`);
  revalidatePath("/licences");
  done("model-archived", MODELS_PATH);
}
