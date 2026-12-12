"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  AUTH_COOKIE_PATH,
  NEXT_COOKIE,
  SIGN_UP_COOKIE,
  expiredCookieOptions,
  nextCookieOptions,
  readAgeScreenId,
} from "../../lib/auth/cookies";
import { isRateLimited } from "../../lib/auth/errors";
import {
  CODE_FAILED_MESSAGE,
  SERVICE_ERROR_MESSAGE,
  type SendCodeState,
  type VerifyCodeState,
} from "../../lib/auth/form-state";
import { sanitizeNextPath } from "../../lib/auth/redirect";
import { afterSignIn, callbackUrl } from "../../lib/auth/session";
import { buildSignUpMetadata, parseEmail, parseOtpCode, parseSignUpDetails } from "../../lib/auth/validation";
import { createSupabaseServerClient } from "../../lib/supabase/server";

/*
 * Email one-time-code actions (#DL98: no passwords). Supabase sends one email with both a
 * 6-digit code and a magic link; the forms use the code, /auth/callback handles the link.
 * Nothing here logs an email address, a code or a Supabase error payload.
 */

/** Sign-up step 2: email + required terms/privacy agreement → code sent. */
export async function sendSignUpCode(_previous: SendCodeState, formData: FormData): Promise<SendCodeState> {
  const parsed = parseSignUpDetails({ email: formData.get("email"), terms: formData.get("terms") });
  if (!parsed.ok) {
    return { status: "invalid", fieldErrors: parsed.fieldErrors };
  }

  const cookieStore = await cookies();
  const ageScreenId = readAgeScreenId(cookieStore.get(SIGN_UP_COOKIE)?.value);
  if (!ageScreenId) {
    return { status: "expired" };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "not_configured" };

  const emailRedirectTo = await callbackUrl();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.email,
    options: {
      shouldCreateUser: true,
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
      data: { ...buildSignUpMetadata(ageScreenId) },
    },
  });

  if (error) {
    if (isRateLimited(error)) {
      return { status: "rate_limited", email: parsed.email };
    }
    // The database refuses sign-up when the age screen is missing, used or older than
    // 30 minutes. The visitor's only way forward is to start again.
    cookieStore.set(SIGN_UP_COOKIE, "", expiredCookieOptions());
    return { status: "expired" };
  }

  // A magic-link click from this sign-up lands on the profile.
  cookieStore.set(NEXT_COOKIE, "/profile", nextCookieOptions());
  return { status: "sent", email: parsed.email };
}

/** Sign-in step 1: email → code sent, if an account exists. The response is the same either way. */
export async function sendSignInCode(_previous: SendCodeState, formData: FormData): Promise<SendCodeState> {
  const email = parseEmail(formData.get("email"));
  if (!email.ok) {
    return { status: "invalid", fieldErrors: { email: email.message } };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "not_configured" };

  const next = sanitizeNextPath(formData.get("next"));
  const emailRedirectTo = await callbackUrl();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.email,
    options: {
      shouldCreateUser: false,
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
    },
  });

  if (error && isRateLimited(error)) {
    return { status: "rate_limited", email: email.email };
  }
  // Any other error (including "no such user") gets the neutral "sent" response so the form
  // never reveals whether an address has an account.
  const cookieStore = await cookies();
  cookieStore.set(NEXT_COOKIE, next, nextCookieOptions());
  return { status: "sent", email: email.email };
}

/** Code entry for both flows. Success redirects to `next` (sanitised); failure is neutral. */
export async function verifyEmailCode(_previous: VerifyCodeState, formData: FormData): Promise<VerifyCodeState> {
  const email = parseEmail(formData.get("email"));
  const code = parseOtpCode(formData.get("code"));
  if (!email.ok) {
    return { status: "error", formError: "Something went wrong with this form. Start again." };
  }
  if (!code.ok) {
    return { status: "invalid", fieldErrors: { code: code.message } };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { status: "not_configured" };

  let failed = false;
  try {
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.email,
      token: code.code,
      type: "email",
    });
    failed = Boolean(error) || !data?.session;
  } catch {
    return { status: "error", formError: SERVICE_ERROR_MESSAGE };
  }
  if (failed) {
    return { status: "invalid", fieldErrors: { code: CODE_FAILED_MESSAGE } };
  }

  await afterSignIn(supabase);

  const cookieStore = await cookies();
  cookieStore.set(SIGN_UP_COOKIE, "", expiredCookieOptions());
  cookieStore.set(NEXT_COOKIE, "", { ...nextCookieOptions(), maxAge: 0, path: AUTH_COOKIE_PATH });

  // Full page load on the client (see VerifyCodeState), so proxy.ts gates the destination.
  return { status: "signed_in", to: sanitizeNextPath(formData.get("next")) };
}

/** "Start again" from sign-up step 2 or 3: forget the age-screen id and return to step 1. */
export async function restartSignUp(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SIGN_UP_COOKIE, "", expiredCookieOptions());
  redirect("/auth/sign-up");
}

