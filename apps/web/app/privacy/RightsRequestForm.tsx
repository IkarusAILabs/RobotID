"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { FieldError, summaryItems } from "../../components/auth/FieldError";
import { primaryButton, textInput } from "../../components/ui-classes";
import { REQUEST_KINDS, type ComplaintState } from "../../lib/privacy/rights";
import { submitRightsRequest } from "./actions";

const initial: ComplaintState = { status: "idle" };

/** Every data-protection request except a complaint. Asks for words only when they are needed. */
export function RightsRequestForm() {
  const [state, formAction, isPending] = useActionState(submitRightsRequest, initial);
  const [kind, setKind] = useState("");
  const summaryRef = useRef<HTMLDivElement>(null);
  const sentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
    if (state.status === "sent") sentRef.current?.focus();
  }, [state]);

  if (state.status === "sent") {
    return (
      <div ref={sentRef} tabIndex={-1} role="status" className="rounded-lg border border-subtle p-4" data-testid="rights-sent">
        <p className="mb-2 font-semibold">
          We have received your request. Your reference is <span data-testid="rights-reference">{state.reference}</span>.
        </p>
        <p>Keep this reference. If we need to check who you are, we will ask before we do anything.</p>
      </div>
    );
  }

  const errors = state.status === "invalid" ? state.fieldErrors : {};
  const needs = REQUEST_KINDS.find((k) => k.kind === kind)?.needs ?? null;
  const kindError = errors["request-kind"];
  const detailsError = errors["request-details"];
  const emailError = errors["request-email"];
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      noValidate
      data-testid="rights-form"
      aria-busy={isPending || undefined}
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          title="Request not sent"
          message={state.status === "error" ? state.message : undefined}
          errors={summaryItems(errors, ["request-kind", ...(needs ? ["request-details"] : []), "request-email"])}
        />
      ) : null}
      <div className="mb-4 flex flex-col">
        <label htmlFor="request-kind" className="mb-1 font-medium">
          What would you like us to do?
        </label>
        {kindError ? <FieldError id="request-kind-error" message={kindError} /> : null}
        <select
          id="request-kind"
          name="kind"
          value={kind}
          onChange={(event) => setKind(event.target.value)}
          aria-invalid={kindError ? true : undefined}
          aria-describedby={kindError ? "request-kind-error" : undefined}
          className={textInput}
        >
          <option value="">Choose one</option>
          {REQUEST_KINDS.map((k) => (
            <option key={k.kind} value={k.kind}>
              {k.label}
            </option>
          ))}
        </select>
      </div>
      {needs ? (
        <div className="mb-4 flex flex-col">
          <label htmlFor="request-details" className="mb-1 font-medium">
            {needs}
          </label>
          {detailsError ? <FieldError id="request-details-error" message={detailsError} /> : null}
          <textarea
            id="request-details"
            name="details"
            rows={4}
            maxLength={4000}
            aria-invalid={detailsError ? true : undefined}
            aria-describedby={detailsError ? "request-details-error" : undefined}
            className="w-full max-w-2xl rounded border-2 border-control bg-surface p-2 text-ink"
          />
        </div>
      ) : null}
      <div className="mb-4 flex flex-col">
        <label htmlFor="request-email" className="mb-1 font-medium">
          Where should we send our answer?
        </label>
        <p id="request-email-hint" className="mb-1 text-sm text-ink-secondary">
          Your email address. If you are signed in you can leave this empty, and we use the address of your account.
        </p>
        {emailError ? <FieldError id="request-email-error" message={emailError} /> : null}
        <input
          id="request-email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "request-email-hint request-email-error" : "request-email-hint"}
          className={textInput}
        />
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="request-website">Leave this empty</label>
        <input id="request-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Sending…" : "Send my request"}
      </button>
    </form>
  );
}
