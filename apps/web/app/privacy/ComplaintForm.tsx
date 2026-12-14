"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { primaryButton, textInput } from "../../components/ui-classes";
import type { ComplaintState } from "../../lib/privacy/rights";
import { submitComplaint } from "./actions";

const initial: ComplaintState = { status: "idle" };
const area = "w-full max-w-2xl rounded border-2 border-control bg-surface p-2 text-ink";

/** PRF-07: works without an account; the reference is the acknowledgement of receipt. */
export function ComplaintForm() {
  const [state, formAction, isPending] = useActionState(submitComplaint, initial);
  const summaryRef = useRef<HTMLDivElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
    if (state.status === "sent") sentRef.current?.focus();
  }, [state]);

  if (state.status === "sent") {
    return (
      <div ref={sentRef} tabIndex={-1} role="status" className="rounded-lg border border-subtle p-4" data-testid="complaint-sent">
        <p className="mb-2 font-semibold">
          We have received your complaint. Your reference is <span data-testid="complaint-reference">{state.reference}</span>.
        </p>
        <p>
          Keep this reference: it is our acknowledgement of receipt. We will look into your complaint and reply without
          undue delay. If you gave an email address, we will reply there.
        </p>
      </div>
    );
  }

  const errors = state.status === "invalid" ? state.fieldErrors : {};
  const detailsError = errors["complaint-details"];
  const emailError = errors["complaint-email"];
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      noValidate
      data-testid="complaint-form"
      aria-busy={isPending || undefined}
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          title="Complaint not sent"
          message={state.status === "error" ? state.message : undefined}
          errors={Object.entries(errors)
            .filter((e): e is [string, string] => typeof e[1] === "string")
            .map(([field, message]) => ({ href: `#${field}`, message }))}
        />
      ) : null}
      <div className="mb-4 flex flex-col">
        <label htmlFor="complaint-details" className="mb-1 font-medium">
          Your complaint
        </label>
        <p id="complaint-details-hint" className="mb-1 text-sm text-ink-secondary">
          What happened, and what you would like us to do. Please do not include more personal details than we need.
        </p>
        <textarea
          id="complaint-details"
          name="details"
          rows={6}
          maxLength={4000}
          aria-describedby={detailsError ? "complaint-details-hint complaint-details-error" : "complaint-details-hint"}
          aria-invalid={detailsError ? true : undefined}
          className={area}
        />
        {detailsError ? (
          <p id="complaint-details-error" className="mt-1 font-semibold text-error">
            {detailsError}
          </p>
        ) : null}
      </div>
      <div className="mb-4 flex flex-col">
        <label htmlFor="complaint-email" className="mb-1 font-medium">
          Email address for our reply (optional)
        </label>
        <p id="complaint-email-hint" className="mb-1 text-sm text-ink-secondary">
          Leave it empty if you do not want a reply by email.
        </p>
        <input
          id="complaint-email"
          name="email"
          type="email"
          autoComplete="email"
          aria-describedby={emailError ? "complaint-email-hint complaint-email-error" : "complaint-email-hint"}
          aria-invalid={emailError ? true : undefined}
          className={textInput}
        />
        {emailError ? (
          <p id="complaint-email-error" className="mt-1 font-semibold text-error">
            {emailError}
          </p>
        ) : null}
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="complaint-website">Leave this empty</label>
        <input id="complaint-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Sending…" : "Send my complaint"}
      </button>
    </form>
  );
}
