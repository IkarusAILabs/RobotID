"use server";

import type { MfaEnrolState, VerifyCodeState } from "../../../lib/auth/form-state";
import { getSessionContext, loadStaffGrants } from "../../../lib/auth/session";
import { checkAuthenticatorCode, enrolAuthenticator } from "../../../lib/auth/totp";

/* Staff MFA (AUTH-07). Every action re-checks that the caller is signed-in staff. */

async function staffSession() {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return null;
  const grants = await loadStaffGrants(session.supabase);
  return grants.length > 0 ? session : null;
}

export async function startTotpEnrolment(_previous: MfaEnrolState): Promise<MfaEnrolState> {
  const session = await staffSession();
  if (!session) return { status: "error", message: "Sign in with a staff account to set up an authenticator app." };
  return enrolAuthenticator(session);
}

export async function verifyTotp(_previous: VerifyCodeState, formData: FormData): Promise<VerifyCodeState> {
  return checkAuthenticatorCode(await staffSession(), formData, {
    fallback: "/studio",
    refusal: "Sign in with a staff account first.",
  });
}
