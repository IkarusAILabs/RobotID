import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_PATH, NEXT_COOKIE, SIGN_UP_COOKIE, expiredCookieOptions } from "../../../lib/auth/cookies";
import { sanitizeNextPath } from "../../../lib/auth/redirect";
import { afterSignIn } from "../../../lib/auth/session";
import { redirectToPath } from "../../../lib/http/redirect-response";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

/**
 * S-27 /auth/callback: the magic-link landing route. Handles both shapes Supabase can send:
 * `?code=` (PKCE, the @supabase/ssr default) and `?token_hash=&type=` (custom email
 * templates). Success → the sanitised `next` (query, then the auth_next cookie, then
 * /profile). Failure → /auth/sign-in?error=link ("expired or already used").
 */
const EMAIL_OTP_TYPES: readonly EmailOtpType[] = ["email", "magiclink", "signup", "invite", "recovery", "email_change"];

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && (EMAIL_OTP_TYPES as readonly string[]).includes(value);
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl;

  const supabase = await createSupabaseServerClient();
  // Relative redirects only: behind the host proxy url.origin is the internal listen address.
  if (!supabase) return redirectToPath("/auth/sign-in");

  const cookieStore = await cookies();
  const next = sanitizeNextPath(url.searchParams.get("next") ?? cookieStore.get(NEXT_COOKIE)?.value);

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  let ok = false;
  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      ok = !error;
    } else if (tokenHash && isEmailOtpType(type)) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      ok = !error;
    }
  } catch {
    ok = false;
  }

  if (!ok) return redirectToPath("/auth/sign-in?error=link");

  await afterSignIn(supabase);
  cookieStore.set(SIGN_UP_COOKIE, "", expiredCookieOptions());
  cookieStore.set(NEXT_COOKIE, "", { ...expiredCookieOptions(), path: AUTH_COOKIE_PATH });
  return redirectToPath(next);
}
