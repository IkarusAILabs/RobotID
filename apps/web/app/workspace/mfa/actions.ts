"use server";

import type { MfaEnrolState, VerifyCodeState } from "../../../lib/auth/form-state";
import { getSessionContext } from "../../../lib/auth/session";
import { checkAuthenticatorCode, enrolAuthenticator } from "../../../lib/auth/totp";
import { loadWorkspace } from "../../../lib/marketplace/session";

/* Authenticator apps for company members. Every action re-checks that the caller belongs to a company. */

async function memberSession() {
  const session = await getSessionContext();
  if (session.kind !== "signed_in") return null;
  const result = await loadWorkspace(session.supabase);
  return result.kind === "open" && result.workspace.companies.length > 0 ? session : null;
}

const REFUSAL = "Only members of a company can do this. Sign in again.";

export async function startMemberEnrolment(_previous: MfaEnrolState): Promise<MfaEnrolState> {
  const session = await memberSession();
  return session ? enrolAuthenticator(session) : { status: "error", message: REFUSAL };
}

export async function verifyMemberCode(_previous: VerifyCodeState, formData: FormData): Promise<VerifyCodeState> {
  return checkAuthenticatorCode(await memberSession(), formData, { fallback: "/workspace", refusal: REFUSAL });
}
