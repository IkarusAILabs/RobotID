"use client";

import Link from "next/link";
import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { restartSignUp, sendSignUpCode } from "../../app/auth/actions";
import { RATE_LIMIT_MESSAGE, initialSendCodeState } from "../../lib/auth/form-state";
import { primaryButton, secondaryButton, textInput } from "../ui-classes";
import { FieldError, summaryItems } from "./FieldError";

/**
 * Sign-up step 2 (S-26 `?step=account`): email, the required terms-and-privacy agreement
 * (unticked by default) and the analytics notice with its opt-out (#DL163). The analytics
 * notice is information, not a consent box.
 */
export function SignUpAccountForm({ onSent }: { onSent: (email: string) => void }) {
  const [state, formAction, isPending] = useActionState(sendSignUpCode, initialSendCodeState);
  const [email, setEmail] = useState("");
  const [terms, setTerms] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "sent" && state.email) {
      onSent(state.email);
    } else if (state.status === "invalid" || state.status === "error" || state.status === "rate_limited") {
      summaryRef.current?.focus();
    }
  }, [state, onSent]);

  if (state.status === "expired") {
    return (
      <section aria-labelledby="signup-expired-title" data-testid="signup-expired">
        <h2 id="signup-expired-title" tabIndex={-1} className="text-xl font-semibold mb-2" ref={(el) => el?.focus()}>
          Start again
        </h2>
        <p className="mb-4">
          We couldn&apos;t create the account from this page. The first step may have timed out
          or been used already.
        </p>
        <form action={restartSignUp}>
          <button type="submit" className={primaryButton}>
            Start again
          </button>
        </form>
      </section>
    );
  }

  if (state.status === "not_configured") {
    return <p role="status">The account service is not configured in this environment.</p>;
  }

  const fieldErrors = state.fieldErrors;
  const hasErrors = state.status === "invalid" || state.status === "error" || state.status === "rate_limited";
  const formError =
    state.status === "rate_limited" ? (state.formError ?? RATE_LIMIT_MESSAGE) : state.status === "error" ? state.formError : undefined;

  return (
    <>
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
          message={formError}
          errors={summaryItems(fieldErrors, ["email", "terms"], "signup-")}
        />
      ) : null}

      <div className="flex flex-col mb-6">
        <label htmlFor="signup-email" className="font-medium mb-1">
          Email address
        </label>
        <p id="signup-email-hint" className="text-ink-secondary text-sm mb-1">
          We will send a 6-digit code to this address. It is the only personal detail we ask for.
        </p>
        {fieldErrors?.email ? <FieldError id="signup-email-error" message={fieldErrors.email} /> : null}
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={fieldErrors?.email ? true : undefined}
          aria-describedby={fieldErrors?.email ? "signup-email-hint signup-email-error" : "signup-email-hint"}
          className={textInput}
        />
      </div>

      <fieldset className="border-0 p-0 m-0 mb-6">
        <legend className="font-medium mb-2">Terms and privacy</legend>
        {fieldErrors?.terms ? <FieldError id="signup-terms-error" message={fieldErrors.terms} /> : null}
        <div className="flex items-start gap-3">
          <input
            id="signup-terms"
            name="terms"
            type="checkbox"
            value="yes"
            checked={terms}
            onChange={(event) => setTerms(event.target.checked)}
            aria-invalid={fieldErrors?.terms ? true : undefined}
            aria-describedby={fieldErrors?.terms ? "signup-terms-error" : undefined}
            className="mt-1 h-6 w-6 shrink-0 accent-accent"
          />
          <label htmlFor="signup-terms">
            I am an adult and I agree to the <Link href="/terms">terms</Link> and the{" "}
            <Link href="/privacy">privacy notice</Link>.
          </label>
        </div>
      </fieldset>

      <section aria-labelledby="analytics-notice-title" className="mb-6 rounded-lg border border-subtle bg-sunken p-4 text-sm">
        <h3 id="analytics-notice-title" className="font-semibold mb-1 text-base">
          Statistics
        </h3>
        <p className="mb-1">
          We may count how pages are used, in aggregate and for statistics only. There is no
          advertising, no tracking across sites and no profile of you.
        </p>
        <p>
          You can <Link href="/privacy#analytics">opt out of statistics</Link> at any time, and
          later from your profile.
        </p>
      </section>

      <div className="flex flex-wrap gap-4">
        <button type="submit" disabled={isPending} className={primaryButton}>
          {isPending ? "Please wait…" : "Send my code"}
        </button>
      </div>
    </form>
    <form action={restartSignUp} className="mt-6">
      <button type="submit" className={secondaryButton}>
        Start again
      </button>
    </form>
    </>
  );
}
