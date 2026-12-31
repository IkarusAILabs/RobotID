import "server-only";
import {
  CODE_FAILED_MESSAGE,
  SERVICE_ERROR_MESSAGE,
  TOO_MANY_CODES_MESSAGE,
  type MfaEnrolState,
  type VerifyCodeState,
} from "./form-state";
import { giveBackAuthenticatorCode, takeAuthenticatorCode } from "./limits";
import { formatTotpSecret, qrCodeToDataUri, summariseFactors } from "./mfa";
import { sanitizeNextPath } from "./redirect";
import type { SessionContext } from "./session";
import { parseOtpCode } from "./validation";

/*
 * Authenticator apps (AUTH-07): TOTP only. Supabase Auth stores the factor; the app never stores
 * the secret. Used by the Studio and the company workspace, whose server actions first check that
 * the caller belongs there.
 */
type SignedIn = Extract<SessionContext, { kind: "signed_in" }>;

/** Starts TOTP enrolment: removes abandoned (unverified) factors, then enrols a new one. */
export async function enrolAuthenticator({ supabase }: SignedIn): Promise<MfaEnrolState> {
  try {
    const { data: listed } = await supabase.auth.mfa.listFactors();
    const existing = summariseFactors(listed);
    if (existing.some((f) => f.factorType === "totp" && f.status === "verified")) {
      return { status: "error", message: "An authenticator app is already set up. Reload the page to enter a code." };
    }
    for (const f of existing) {
      if (f.status !== "verified") {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Authenticator app ${new Date().toISOString()}`,
    });
    if (error || !data) return { status: "error", message: SERVICE_ERROR_MESSAGE };

    const enrolled = data as unknown as { id?: unknown; totp?: { qr_code?: unknown; secret?: unknown } };
    if (typeof enrolled.id !== "string" || typeof enrolled.totp?.secret !== "string") {
      return { status: "error", message: SERVICE_ERROR_MESSAGE };
    }
    return {
      status: "enrolling",
      factorId: enrolled.id,
      qrDataUri: qrCodeToDataUri(enrolled.totp.qr_code),
      secret: formatTotpSecret(enrolled.totp.secret),
    };
  } catch {
    return { status: "error", message: SERVICE_ERROR_MESSAGE };
  }
}

/** Verifies a TOTP code (the first one completes enrolment) and raises the session to aal2. */
export async function checkAuthenticatorCode(
  session: SignedIn | null,
  formData: FormData,
  options: { fallback: string; refusal: string },
): Promise<VerifyCodeState> {
  const factorId = formData.get("factorId");
  const code = parseOtpCode(formData.get("code"));
  if (typeof factorId !== "string" || factorId.length === 0) {
    return { status: "error", formError: "Something went wrong with this form. Reload the page." };
  }
  if (!code.ok) return { status: "invalid", fieldErrors: { code: code.message } };
  if (!session) return { status: "error", formError: options.refusal };
  if (!takeAuthenticatorCode(session.userId)) return { status: "error", formError: TOO_MANY_CODES_MESSAGE };

  let failed = false;
  try {
    const { error } = await session.supabase.auth.mfa.challengeAndVerify({ factorId, code: code.code });
    failed = Boolean(error);
  } catch {
    return { status: "error", formError: SERVICE_ERROR_MESSAGE };
  }
  if (failed) return { status: "invalid", fieldErrors: { code: CODE_FAILED_MESSAGE } };
  giveBackAuthenticatorCode(session.userId);

  // Full page load on the client (see VerifyCodeState), so proxy.ts re-checks the new aal2 session.
  return { status: "signed_in", to: sanitizeNextPath(formData.get("next"), options.fallback) };
}
