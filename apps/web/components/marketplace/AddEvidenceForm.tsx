"use client";

import type { ReactNode } from "react";
import { addEvidence } from "../../app/workspace/[company]/evidence/actions";
import type { ActionResult } from "../../lib/auth/form-state";
import { EVIDENCE_TOO_LARGE, MAX_EVIDENCE_BYTES } from "../../lib/marketplace/assurance";
import { StudioForm } from "../studio/StudioForm";

/** Checks the size before sending: the server cuts off a very large request without an explanation. */
async function send(previous: ActionResult, formData: FormData): Promise<ActionResult> {
  const file = formData.get("file");
  if (file instanceof File && file.size > MAX_EVIDENCE_BYTES) return { status: "invalid", fieldErrors: { file: EVIDENCE_TOO_LARGE } };
  return addEvidence(previous, formData);
}

export function AddEvidenceForm({ children }: { children: ReactNode }) {
  return (
    <StudioForm action={send} submitLabel="Add the document" testId="add-evidence">
      {children}
    </StudioForm>
  );
}
