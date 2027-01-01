"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { FieldError, summaryItems } from "../../../components/auth/FieldError";
import { primaryButton } from "../../../components/ui-classes";
import { initialMfaEnrolState, initialVerifyCodeState } from "../../../lib/auth/form-state";
import { startTotpEnrolment, verifyTotp } from "./actions";

/** Code entry for an authenticator app (enrolment confirmation and later sign-ins). */
export function TotpCodeForm({
  factorId,
  next,
  submitLabel,
  verify = verifyTotp,
}: {
  factorId: string;
  next: string;
  submitLabel: string;
  /** The server action that checks the code. The company workspace passes its own. */
  verify?: typeof verifyTotp;
}) {
  const [state, formAction, isPending] = useActionState(verify, initialVerifyCodeState);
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

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      noValidate
    >
      {hasErrors ? (
        <ErrorSummary ref={summaryRef} message={state.formError} errors={summaryItems(state.fieldErrors, ["code"], "totp-")} />
      ) : null}
      <input type="hidden" name="factorId" value={factorId} />
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col mb-4">
        <label htmlFor="totp-code" className="font-medium mb-1">
          6-digit code from your authenticator app
        </label>
        <p id="totp-code-hint" className="text-ink-secondary text-sm mb-1">
          The code changes every 30 seconds. Enter the one showing now.
        </p>
        {codeError ? <FieldError id="totp-code-error" message={codeError} /> : null}
        <input
          id="totp-code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          aria-invalid={codeError ? true : undefined}
          aria-describedby={codeError ? "totp-code-hint totp-code-error" : "totp-code-hint"}
          className="w-36 h-11 rounded border-2 border-control bg-surface px-2 text-ink font-mono tracking-widest"
        />
      </div>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Checking…" : submitLabel}
      </button>
    </form>
  );
}

/** First-time set-up: enrol, show the QR code and the key as text, then confirm with a code. */
export function TotpEnrolment({
  next,
  start = startTotpEnrolment,
  verify = verifyTotp,
}: {
  next: string;
  start?: typeof startTotpEnrolment;
  verify?: typeof verifyTotp;
}) {
  const [state, formAction, isPending] = useActionState(start, initialMfaEnrolState);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "enrolling") headingRef.current?.focus();
    else if (state.status === "error") summaryRef.current?.focus();
  }, [state]);

  if (state.status === "enrolling" && state.factorId && state.secret) {
    return (
      <section aria-labelledby="totp-setup-title" data-testid="totp-setup">
        <h2 id="totp-setup-title" ref={headingRef} tabIndex={-1} className="text-xl font-semibold mb-2">
          Add this account to your authenticator app
        </h2>
        <ol className="list-decimal pl-5 mb-6 space-y-3">
          <li>
            <p className="mb-2">Scan this QR code with the app.</p>
            {state.qrDataUri ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URI from the Auth API; next/image adds nothing here
              <img
                src={state.qrDataUri}
                alt="QR code for adding this account to an authenticator app. The same key is shown as text below."
                width={200}
                height={200}
                className="rounded bg-white p-2"
                data-testid="totp-qr"
              />
            ) : (
              <p>The QR code is not available. Use the key below instead.</p>
            )}
          </li>
          <li>
            <p className="mb-1" id="totp-secret-label">
              Or type this key into the app (time-based, 6 digits):
            </p>
            <code
              className="inline-block rounded bg-sunken px-3 py-2 font-mono text-lg break-all select-all"
              data-testid="totp-secret"
            >
              {state.secret}
            </code>
          </li>
          <li>Enter the 6-digit code the app shows.</li>
        </ol>
        <TotpCodeForm factorId={state.factorId} next={next} submitLabel="Confirm and continue" verify={verify} />
      </section>
    );
  }

  return (
    <form action={formAction}>
      {state.status === "error" ? <ErrorSummary ref={summaryRef} message={state.message} /> : null}
      <p className="mb-4">
        You will need an authenticator app on your phone or computer. Any app that supports
        time-based one-time codes (TOTP) works.
      </p>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Please wait…" : "Set up an authenticator app"}
      </button>
    </form>
  );
}
