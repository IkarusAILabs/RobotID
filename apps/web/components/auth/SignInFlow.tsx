"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { sendSignInCode } from "../../app/auth/actions";
import {
  NEUTRAL_SENT_MESSAGE,
  RATE_LIMIT_MESSAGE,
  initialSendCodeState,
  type SendCodeState,
} from "../../lib/auth/form-state";
import { primaryButton, textInput } from "../ui-classes";
import { CodeEntryForm } from "./CodeEntryForm";
import { FieldError, summaryItems } from "./FieldError";

/**
 * S-25 sign-in: email → one-time code (or the link in the same email). The response after
 * sending is identical whether or not the address has an account (no enumeration).
 */
export function SignInFlow({ next }: { next: string }) {
  const [state, formAction, isPending] = useActionState(sendSignInCode, initialSendCodeState);
  const [email, setEmail] = useState("");
  // The state object whose code step the visitor left via "Use a different email address".
  const [dismissed, setDismissed] = useState<SendCodeState | null>(null);
  const showCode = state.status === "sent" && Boolean(state.email) && dismissed !== state;
  const summaryRef = useRef<HTMLDivElement>(null);
  const codeHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.status === "invalid" || state.status === "rate_limited") {
      summaryRef.current?.focus();
    }
  }, [state]);

  useEffect(() => {
    if (showCode) codeHeadingRef.current?.focus();
  }, [showCode]);

  if (state.status === "not_configured") {
    return <p role="status">The account service is not configured in this environment.</p>;
  }

  if (showCode && state.email) {
    return (
      <section aria-labelledby="signin-code-title">
        <h2 id="signin-code-title" ref={codeHeadingRef} tabIndex={-1} className="text-xl font-semibold mb-2">
          Check your email
        </h2>
        <p className="mb-4" data-testid="signin-sent">
          {NEUTRAL_SENT_MESSAGE}
        </p>
        <CodeEntryForm
          email={state.email}
          next={next}
          submitLabel="Sign in"
          onChangeEmail={() => setDismissed(state)}
        />
      </section>
    );
  }

  const fieldErrors = state.fieldErrors;
  const hasErrors = state.status === "invalid" || state.status === "rate_limited";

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
          message={state.status === "rate_limited" ? (state.formError ?? RATE_LIMIT_MESSAGE) : undefined}
          errors={summaryItems(fieldErrors, ["email"], "signin-")}
        />
      ) : null}
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col mb-6">
        <label htmlFor="signin-email" className="font-medium mb-1">
          Email address
        </label>
        <p id="signin-email-hint" className="text-ink-secondary text-sm mb-1">
          We will email you a 6-digit code and a sign-in link. There is no password.
        </p>
        {fieldErrors?.email ? <FieldError id="signin-email-error" message={fieldErrors.email} /> : null}
        <input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={fieldErrors?.email ? true : undefined}
          aria-describedby={fieldErrors?.email ? "signin-email-hint signin-email-error" : "signin-email-hint"}
          className={textInput}
        />
      </div>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Please wait…" : "Email me a code"}
      </button>
    </form>
  );
}
