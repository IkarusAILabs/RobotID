"use client";

import type { ReactNode } from "react";
import { addImage } from "../../app/workspace/[company]/solutions/actions";
import type { ActionResult } from "../../lib/auth/form-state";
import { IMAGE_TOO_LARGE, MAX_IMAGE_BYTES } from "../../lib/marketplace/image-metadata";
import { StudioForm } from "../studio/StudioForm";

/** Checks the size before sending: the server cuts off a very large request without an explanation. */
async function send(previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const file = formData.get("file");
  if (file instanceof File && file.size > MAX_IMAGE_BYTES) return { status: "invalid", fieldErrors: { file: IMAGE_TOO_LARGE } };
  return addImage(previous, formData);
}

export function AddImageForm({ children }: { children: ReactNode }) {
  return (
    <StudioForm action={send} submitLabel="Add the image" testId="add-image">
      {children}
    </StudioForm>
  );
}
