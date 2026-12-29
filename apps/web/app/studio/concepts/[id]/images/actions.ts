"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "../../../../../lib/auth/form-state";
import { getSessionContext } from "../../../../../lib/auth/session";
import { IMAGE_CONTENT_TYPE, imageKind } from "../../../../../lib/models/glb";
import {
  checkConceptImage,
  checkImageReview,
  CONCEPT_IMAGE_BUCKET,
  MAX_CONCEPT_IMAGE_BYTES,
} from "../../../../../lib/studio/concept-images";
import { UUID_PATTERN } from "../../../../../lib/studio/parse";
import { studioErrorMessage } from "../../../../../lib/studio/vocab";

/* STU-10: the images of a concept. The database checks who may do what, and writes the caption. */

const NOT_FOUND: ActionResult = { status: "error", message: "The concept or image could not be found. Reload the page." };
const SESSION_ENDED: ActionResult = { status: "error", message: "Your session has ended. Sign in again." };

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function finish(conceptId: string, code: string): never {
  revalidatePath(`/studio/concepts/${conceptId}`, "layout");
  redirect(`/studio/concepts/${conceptId}/images?done=${code}`);
}

export async function addImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  if (!UUID_PATTERN.test(conceptId)) return NOT_FOUND;
  const { fields, errors } = checkConceptImage((name) => text(formData, name));
  const chosen = formData.get("file");
  const file = chosen instanceof File && chosen.size > 0 ? chosen : null;
  let bytes: Uint8Array | null = null;
  if (file && file.size > MAX_CONCEPT_IMAGE_BYTES) errors["image-file"] = "The image is over 5 MB.";
  else if (file) bytes = new Uint8Array(await file.arrayBuffer());
  const kind = bytes ? imageKind(bytes) : null;
  if (!kind && !errors["image-file"]) errors["image-file"] = "Choose a PNG, WebP or JPEG image.";
  if (Object.keys(errors).length > 0 || !bytes || !kind) return { status: "invalid", fieldErrors: errors };

  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  // The file is stored as it is: marks that a generator put in it stay.
  const path = `images/${createHash("sha256").update(bytes).digest("hex")}.${kind}`;
  const stored = await session.supabase.storage
    .from(CONCEPT_IMAGE_BUCKET)
    .upload(path, bytes, { contentType: IMAGE_CONTENT_TYPE[kind], upsert: false });
  // A file that is already there is the same file.
  if (stored.error && !/already exists/i.test(stored.error.message)) {
    return { status: "error", message: "The image could not be stored. Try again, or tell the developers." };
  }
  const { error } = await session.supabase.rpc("studio_add_concept_image", {
    p_concept_id: conceptId,
    p_fields: { ...fields, path },
  });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "image-added");
}

export async function reviewImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const imageId = text(formData, "imageId");
  if (!UUID_PATTERN.test(conceptId) || !UUID_PATTERN.test(imageId)) return NOT_FOUND;
  const { fields, errors } = checkImageReview(imageId, (name) => text(formData, name));
  if (Object.keys(errors).length > 0) return { status: "invalid", fieldErrors: errors };
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { data, error } = await session.supabase.rpc("studio_review_concept_image", { p_fields: fields, p_id: imageId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, data === "approved" ? "image-approved" : "image-rejected");
}

export async function setMainImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const imageId = text(formData, "imageId");
  if (!UUID_PATTERN.test(conceptId) || !UUID_PATTERN.test(imageId)) return NOT_FOUND;
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_set_concept_main_image", { p_id: imageId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "main-image");
}

export async function removeImage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const conceptId = text(formData, "conceptId");
  const imageId = text(formData, "imageId");
  if (!UUID_PATTERN.test(conceptId) || !UUID_PATTERN.test(imageId)) return NOT_FOUND;
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return SESSION_ENDED;
  const { error } = await session.supabase.rpc("studio_remove_concept_image", { p_id: imageId });
  if (error) return { status: "error", message: studioErrorMessage(error) };
  finish(conceptId, "image-removed");
}
