/**
 * Cookies the auth flow sets itself (Supabase's own session cookies are managed by
 * @supabase/ssr). Neither holds a date of birth or an email address.
 *
 * - SIGN_UP_COOKIE: the id of a passed age-screen record (an opaque UUID), so step 2 can pass
 *   it to sign-up. HttpOnly, Secure in production, SameSite=Lax, path /auth, 30 minutes:
 *   the same lifetime as the database's `age_screen_token_minutes` freshness check.
 * - NEXT_COOKIE: where to go after a magic-link sign-in (the link itself carries no `next`,
 *   because Supabase matches redirect URLs exactly). Sanitised on write and on read.
 */
export const SIGN_UP_COOKIE = "signup_age_screen";
export const SIGN_UP_COOKIE_MAX_AGE = 30 * 60;

export const NEXT_COOKIE = "auth_next";
export const NEXT_COOKIE_MAX_AGE = 60 * 60;

export const AUTH_COOKIE_PATH = "/auth";

export interface AuthCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
}

function isProduction(nodeEnv: string | undefined): boolean {
  return nodeEnv === "production";
}

export function signUpCookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV): AuthCookieOptions {
  return {
    httpOnly: true,
    secure: isProduction(nodeEnv),
    sameSite: "lax",
    path: AUTH_COOKIE_PATH,
    maxAge: SIGN_UP_COOKIE_MAX_AGE,
  };
}

export function nextCookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV): AuthCookieOptions {
  return {
    httpOnly: true,
    secure: isProduction(nodeEnv),
    sameSite: "lax",
    path: AUTH_COOKIE_PATH,
    maxAge: NEXT_COOKIE_MAX_AGE,
  };
}

/** Options that delete a cookie set with the options above (same name and path). */
export function expiredCookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV): AuthCookieOptions {
  return { ...signUpCookieOptions(nodeEnv), maxAge: 0 };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/** The age-screen id from the sign-up cookie, or null if absent or malformed. */
export function readAgeScreenId(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const value = raw.trim();
  return isUuid(value) ? value.toLowerCase() : null;
}
