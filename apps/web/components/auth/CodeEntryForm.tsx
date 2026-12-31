"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { verifyEmailCode } from "../../app/auth/actions";
import { initialVerifyCodeState } from "../../lib/auth/form-state";
import { primaryButton, secondaryButton } from "../ui-classes";
import { FieldError, summaryItems } from "./FieldError";

/**
 * One-time-code entry (sign-up step 3 and sign-in step 2). Success redirects on the server;
 * failure shows one neutral message whatever the cause.
 */
export function CodeEntryForm({
  email,
  next,
  submitLabel,
  onChangeEmail,
  byInvitation = false,
}: {
  email: string;
  next: string;
  submitLabel: string;
  onChangeEmail: () => void;
  byInvitation?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(verifyEmailCode, initialVerifyCodeState);
  const [code, setCode] = useState("");
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "signed_in") {
      // Full page load (not client routing) so proxy.ts checks the destination.
      if (state.to) window.location.assign(state.to);
      return;
    }
    if (state.status !== "idle") summaryRef.current?.focus();
  }, [state]);

  const codeError = state.fieldErrors?.code;
  const hasErrors = state.status === "invalid" || state.status === "error";

  if (state.status === "not_configured") {
    return <p role="status">The account service is not configured in this environment.</p>;
  }

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      noValidate
      className="max-w-prose"
    >
      {hasErrors ? (
        <ErrorSummary
          ref={summaryRef}
          message={state.formError}
          errors={summaryItems(state.fieldErrors, ["code"], "otp-")}
        />
      ) : null}

      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="next" value={next} />

      <div className="flex flex-col mb-4">
        <label htmlFor="otp-code" className="font-medium mb-1">
          6-digit code
        </label>
        <p id="otp-code-hint" className="text-ink-secondary text-sm mb-1">
          {byInvitation ? (
            <>
              If <strong>{email}</strong> has been invited or already has an account, we have sent it a code.
            </>
          ) : (
            <>
              We sent it to <strong>{email}</strong>.
            </>
          )}{" "}
          It works once and for a limited time.
        </p>
        {codeError ? <FieldError id="otp-code-error" message={codeError} /> : null}
        <input
          id="otp-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          aria-invalid={codeError ? true : undefined}
          aria-describedby={codeError ? "otp-code-hint otp-code-error" : "otp-code-hint"}
          className="w-36 h-11 rounded border-2 border-control bg-surface px-2 text-ink font-mono tracking-widest"
        />
      </div>

      <div className="flex flex-wrap gap-4">
        <button type="submit" disabled={isPending} className={primaryButton}>
          {isPending ? "Please wait…" : submitLabel}
        </button>
        <button type="button" onClick={onChangeEmail} className={secondaryButton}>
          Use a different email address
        </button>
      </div>
      <p className="mt-4 text-sm text-ink-secondary">
        No email? Check your spam folder. You can also ask for a new code by entering your email
        address again. The email also contains a sign-in link, which works instead of the code.
      </p>
    </form>
  );
}
