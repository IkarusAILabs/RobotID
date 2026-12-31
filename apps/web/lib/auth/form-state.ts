/**
 * States returned by the auth server actions to their forms. They never contain a code, a
 * token or a date of birth. `email` is echoed back only to the person who typed it, so the
 * code-entry step can show where the code went.
 */
export interface FieldErrors {
  [field: string]: string | undefined;
}

/** Step 2 of sign-up and step 1 of sign-in: send a code to an email address. */
export interface SendCodeState {
  status: "idle" | "invalid" | "sent" | "rate_limited" | "expired" | "error" | "not_configured";
  email?: string;
  fieldErrors?: FieldErrors;
  formError?: string;
}

export const initialSendCodeState: SendCodeState = { status: "idle" };

/**
 * Code entry. On success the server returns `signed_in` with a sanitised same-origin path, and
 * the client does a full page load to it. A server-action redirect would render the target
 * page inside the action response, which skips proxy.ts (the Studio MFA gate) for that
 * navigation; a full load always passes through it.
 */
export interface VerifyCodeState {
  status: "idle" | "invalid" | "error" | "not_configured" | "signed_in";
  fieldErrors?: FieldErrors;
  formError?: string;
  /** Set only with status "signed_in": a sanitised, same-origin relative path. */
  to?: string;
}

export const initialVerifyCodeState: VerifyCodeState = { status: "idle" };

/** Generic result for settings and Studio admin forms. */
export interface ActionResult {
  status: "idle" | "saved" | "invalid" | "error";
  message?: string;
  fieldErrors?: FieldErrors;
}

export const initialActionResult: ActionResult = { status: "idle" };

export const NEUTRAL_SENT_MESSAGE =
  "If an account exists for that address, we have sent it a 6-digit code and a sign-in link.";
export const RATE_LIMIT_MESSAGE =
  "You asked for a code for that address recently. Wait a minute, then ask for a new one.";
export const TOO_MANY_REQUESTS_MESSAGE =
  "There have been too many attempts from your network just now. Wait ten minutes, then try again.";
export const TOO_MANY_CODES_MESSAGE = "Too many codes did not work. Wait ten minutes, then try again.";
export const CODE_FAILED_MESSAGE =
  "That code did not work. It may be mistyped, used already or expired. Check it, or ask for a new code.";
export const SERVICE_ERROR_MESSAGE = "We couldn't continue just now. Please try again later.";

/** TOTP enrolment (AUTH-07). The secret is shown to its owner once, for manual entry. */
export interface MfaEnrolState {
  status: "idle" | "enrolling" | "error";
  factorId?: string;
  qrDataUri?: string | null;
  secret?: string;
  message?: string;
}

export const initialMfaEnrolState: MfaEnrolState = { status: "idle" };
