import type { Metadata } from "next";
import Link from "next/link";
import { EndorsementLockup } from "@platform/ui";
import { SignInFlow } from "../../../components/auth/SignInFlow";
import { sanitizeNextPath } from "../../../lib/auth/redirect";
import { isSupabaseConfigured } from "../../../lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

const CALLBACK_ERRORS: Record<string, string> = {
  link: "That sign-in link has expired or has been used already. Send yourself a new code.",
};

/**
 * S-25 Sign in (#DL98: email one-time code or magic link; no passwords, no reset page).
 * Dynamic because it reads search params.
 */
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = sanitizeNextPath(typeof params.next === "string" ? params.next : undefined);
  const errorKey = typeof params.error === "string" ? params.error : undefined;
  const callbackError = errorKey ? CALLBACK_ERRORS[errorKey] : undefined;
  const configured = isSupabaseConfigured();

  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-6">Sign in</h1>

      {!configured ? (
        <p className="mb-6 rounded-lg border border-subtle bg-sunken p-3 text-sm" data-testid="service-not-configured">
          <strong>Service not configured.</strong> This environment has no account service, so
          nobody can sign in here.
        </p>
      ) : null}

      {callbackError ? (
        <p role="alert" className="mb-6 rounded-lg border-2 border-error bg-error-bg p-3" data-testid="callback-error">
          <span aria-hidden="true">✕ </span>
          {callbackError}
        </p>
      ) : null}

      <SignInFlow next={next} />

      <p className="mt-8 text-sm text-ink-secondary">
        New here? <Link href="/auth/sign-up">Create an account</Link>.
      </p>
      <EndorsementLockup />
    </div>
  );
}
