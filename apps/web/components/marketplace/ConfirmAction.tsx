"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { summaryItems } from "../auth/FieldError";
import { ConfirmForm } from "../studio/ConfirmForm";
import { secondaryButton } from "../ui-classes";
import { initialActionResult, type ActionResult } from "../../lib/auth/form-state";

/** A server action that asks for confirmation first and shows a refusal above the form. */
export function ConfirmAction({
  action,
  title,
  body,
  confirmLabel,
  submitLabel,
  submitClassName = secondaryButton,
  fields = [],
  children,
  testId,
}: {
  action: (previous: ActionResult, formData: FormData) => Promise<ActionResult>;
  title: string;
  body: string;
  confirmLabel: string;
  submitLabel: string;
  submitClassName?: string;
  /** IDs of the visible fields, in order, so that errors link to them. */
  fields?: readonly string[];
  children?: ReactNode;
  testId?: string;
}) {
  const [state, formAction, isPending] = useActionState(action, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle={title}
      confirmBody={() => <p>{body}</p>}
      confirmLabel={confirmLabel}
      submitLabel={isPending ? "Please wait…" : submitLabel}
      submitClassName={submitClassName}
      submitDisabled={isPending}
      testId={testId}
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary ref={summaryRef} message={state.message} errors={summaryItems(state.fieldErrors, fields)} />
      ) : null}
      {children}
    </ConfirmForm>
  );
}
