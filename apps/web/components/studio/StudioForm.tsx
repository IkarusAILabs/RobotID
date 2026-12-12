"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { initialActionResult, type ActionResult } from "../../lib/auth/form-state";
import { primaryButton } from "../ui-classes";

/**
 * A Studio form backed by a server action. Success redirects on the server; a failure shows
 * an error summary (focused) and keeps what the editor typed, because the submit is run in
 * a transition instead of the native form reset. Several submit buttons may share one form:
 * the clicked button's name/value is sent.
 */
export function StudioForm({
  action,
  submitLabel,
  children,
  className,
  testId,
  extraButtons,
  submitClassName = primaryButton,
  submitName,
  submitValue,
}: {
  action: (previous: ActionResult, formData: FormData) => Promise<ActionResult>;
  submitLabel: string;
  children?: ReactNode;
  className?: string;
  testId?: string;
  /** More submit buttons (each with its own name/value), shown after the main one. */
  extraButtons?: ReactNode;
  submitClassName?: string;
  submitName?: string;
  submitValue?: string;
}) {
  const [state, formAction, isPending] = useActionState(action, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);

  const fieldErrors = Object.entries(state.fieldErrors ?? {}).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter ?? null;
        const formData = new FormData(event.currentTarget, submitter);
        startTransition(() => formAction(formData));
      }}
      noValidate
      className={className}
      data-testid={testId}
      aria-busy={isPending || undefined}
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          message={state.message}
          errors={fieldErrors.map(([field, message]) => ({ href: `#${field}`, message }))}
        />
      ) : null}
      {children}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={isPending}
          className={submitClassName}
          {...(submitName ? { name: submitName, value: submitValue ?? "" } : {})}
        >
          {isPending ? "Please wait…" : submitLabel}
        </button>
        {extraButtons}
      </div>
    </form>
  );
}
