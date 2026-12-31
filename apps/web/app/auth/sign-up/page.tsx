import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { brand, EndorsementLockup } from "@platform/ui";
import { NotAvailableMessage } from "../../../components/NotAvailableMessage";
import { SignUpFlow } from "../../../components/auth/SignUpFlow";
import { AGE_SCREEN_HOLD_COOKIE } from "../../../lib/age-screen-state";
import { SIGN_UP_COOKIE, readAgeScreenId } from "../../../lib/auth/cookies";
import { REGISTRATION_CLOSED_MESSAGE, loadRegistrationMode } from "../../../lib/auth/registration";
import { isSupabaseConfigured } from "../../../lib/supabase/env";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export const metadata: Metadata = {
  title: "Create your account",
  robots: { index: false },
};

/**
 * S-26 Sign up: step 1 neutral date-of-birth age screen (ADR-015), step 2 email + terms,
 * step 3 one-time code. Dynamic: it reads the identifier-free retry-hold cookie and the
 * HttpOnly cookie holding a passed screen's id (never the date of birth). The age screen
 * precedes any session; no session exists until the code is verified.
 */
export default async function SignUpPage() {
  const cookieStore = await cookies();
  const onHold = cookieStore.get(AGE_SCREEN_HOLD_COOKIE)?.value === "1";
  const configured = isSupabaseConfigured();
  const supabase = configured ? await createSupabaseServerClient() : null;
  const mode = supabase ? await loadRegistrationMode(supabase) : "public";
  const passedScreen = configured && readAgeScreenId(cookieStore.get(SIGN_UP_COOKIE)?.value) !== null;

  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-2">Create your account</h1>
      <p className="mb-6">{brand.productName} is for adults.</p>

      {!configured ? (
        <p className="mb-6 rounded-lg border border-subtle bg-sunken p-3 text-sm" data-testid="service-not-configured">
          <strong>Service not configured.</strong> This environment has no account service, so
          accounts cannot be created here. Nothing you enter is stored.
        </p>
      ) : null}

      {mode === "restricted" && !onHold ? (
        <p className="mb-6 rounded-lg border border-subtle bg-sunken p-3" data-testid="registration-restricted">
          <strong>New accounts are by invitation for now.</strong> If we have invited you, use the email address we
          invited. Everything public on this site can be read without an account.
        </p>
      ) : null}

      {mode === "disabled" ? (
        <p className="mb-6 rounded-lg border border-subtle bg-sunken p-3" data-testid="registration-closed">
          {REGISTRATION_CLOSED_MESSAGE}
        </p>
      ) : onHold ? (
        <NotAvailableMessage />
      ) : (
        <SignUpFlow initialStep={passedScreen ? "account" : "dob"} byInvitation={mode === "restricted"} />
      )}

      <p className="mt-8 text-sm text-ink-secondary">
        Already have an account? <Link href="/auth/sign-in">Sign in</Link>.
      </p>
      <p className="mt-2 text-sm text-ink-secondary">
        The date-of-birth step is one part of how we keep the service for adults. It does not
        verify your age. Read the <Link href="/privacy">privacy notice</Link> and the{" "}
        <Link href="/terms">terms</Link>.
      </p>
      <EndorsementLockup />
    </div>
  );
}
