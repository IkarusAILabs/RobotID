"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AgeScreenForm } from "../../app/auth/sign-up/AgeScreenForm";
import { CodeEntryForm } from "./CodeEntryForm";
import { SignUpAccountForm } from "./SignUpAccountForm";

export type SignUpStep = "dob" | "account" | "code";

const STEP_NUMBER: Record<SignUpStep, number> = { dob: 1, account: 2, code: 3 };

/**
 * S-26 sign-up, steps 1 to 3, on one page. The step lives in client state; the only thing
 * carried between steps on the server is the passed age screen's id, in an HttpOnly cookie.
 * Focus moves to each new step's heading so screen-reader and keyboard users know the
 * page changed.
 */
export function SignUpFlow({
  initialStep,
  byInvitation = false,
}: {
  initialStep: "dob" | "account";
  /** Accounts are by invitation: the code step must not say whether an email was sent. */
  byInvitation?: boolean;
}) {
  const [step, setStep] = useState<SignUpStep>(initialStep);
  const [email, setEmail] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const onPassed = useCallback(() => setStep("account"), []);
  const onSent = useCallback((sentTo: string) => {
    setEmail(sentTo);
    setStep("code");
  }, []);
  const onChangeEmail = useCallback(() => setStep("account"), []);

  return (
    <div data-testid={`signup-step-${step}`}>
      <p className="text-sm text-ink-muted mb-2">Step {STEP_NUMBER[step]} of 3</p>
      {step === "dob" ? (
        <AgeScreenForm onPassed={onPassed} />
      ) : step === "account" ? (
        <>
          <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold mb-4">
            Your email address
          </h2>
          <SignUpAccountForm onSent={onSent} />
        </>
      ) : (
        <>
          <h2 ref={headingRef} tabIndex={-1} className="text-xl font-semibold mb-4">
            Enter the code from your email
          </h2>
          <CodeEntryForm
            email={email}
            next="/profile"
            submitLabel="Create account"
            onChangeEmail={onChangeEmail}
            byInvitation={byInvitation}
          />
        </>
      )}
    </div>
  );
}
