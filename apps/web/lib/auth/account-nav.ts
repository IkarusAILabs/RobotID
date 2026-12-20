import type { NavItem } from "@platform/ui";

/**
 * Account links in the site header. Most pages are static, so the header can't read the
 * session on the server. Instead the browser decides:
 *
 * 1. At once, from whether a Supabase session cookie exists (@supabase/ssr cookies are
 *    readable by the page; their value is never read here, only their name).
 * 2. Then, only when that cookie exists, from GET /auth/status, which checks the session with
 *    the auth server and says whether the account has a staff role. Its answer wins, so an
 *    expired cookie falls back to the signed-out links.
 */
export interface AccountStatus {
  signedIn: boolean;
  staff: boolean;
}

/** `sb-<project>-auth-token`, possibly split into `.0`, `.1` … chunks. */
const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;\s]+-auth-token(?:\.\d+)?=[^;]/;

export function hasSessionCookie(cookieHeader: string): boolean {
  return SESSION_COOKIE.test(cookieHeader);
}

export function parseAccountStatus(raw: unknown): AccountStatus | null {
  if (!raw || typeof raw !== "object") return null;
  const { signedIn, staff } = raw as Record<string, unknown>;
  if (typeof signedIn !== "boolean" || typeof staff !== "boolean") return null;
  return { signedIn, staff: signedIn && staff };
}

export const SIGNED_OUT_ACTIONS: readonly NavItem[] = [
  { href: "/auth/sign-in", label: "Sign in" },
  { href: "/auth/sign-up", label: "Create account" },
];

export function accountActions(status: AccountStatus): readonly NavItem[] {
  if (!status.signedIn) return SIGNED_OUT_ACTIONS;
  return [
    ...(status.staff ? [{ href: "/studio", label: "Studio" }] : []),
    { href: "/profile", label: "Your profile" },
  ];
}
