/**
 * Post-sign-in redirect handling. The `next` parameter comes from the URL, a form field or a
 * cookie, so it is untrusted: only same-origin relative paths are accepted (no scheme, no
 * protocol-relative `//host`, no backslash tricks, no control characters), and never an
 * /auth/* path (which could loop or sign the visitor out).
 */
export const DEFAULT_AFTER_SIGN_IN = "/profile";

const PROBE_ORIGIN = "http://next-path.invalid";
const MAX_NEXT_LENGTH = 512;

export function sanitizeNextPath(raw: unknown, fallback: string = DEFAULT_AFTER_SIGN_IN): string {
  if (typeof raw !== "string") return fallback;
  const value = raw.trim();
  if (value.length === 0 || value.length > MAX_NEXT_LENGTH) return fallback;
  if (!value.startsWith("/")) return fallback;
  // Protocol-relative ("//evil.example") and browser-normalised backslash variants ("/\evil").
  if (value.startsWith("//") || value.includes("\\")) return fallback;
  // Control characters (tabs and newlines are stripped by URL parsers, which can turn
  // "/\t/evil.example" into "//evil.example").
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return fallback;
  }
  let url: URL;
  try {
    url = new URL(value, PROBE_ORIGIN);
  } catch {
    return fallback;
  }
  if (url.origin !== PROBE_ORIGIN) return fallback;
  if (url.pathname === "/auth" || url.pathname.startsWith("/auth/")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The sign-in URL that returns the visitor to `pathWithSearch` afterwards. */
export function signInPathFor(pathWithSearch: string): string {
  const next = sanitizeNextPath(pathWithSearch, "");
  return next ? `/auth/sign-in?next=${encodeURIComponent(next)}` : "/auth/sign-in";
}

/** The same step for members of a company, who cannot open the Studio. */
export function workspaceMfaPathFor(path: string): string {
  return `/workspace/mfa?next=${encodeURIComponent(sanitizeNextPath(path, "/workspace"))}`;
}

/** The MFA step-up URL that returns the visitor to `pathWithSearch` afterwards. */
export function mfaPathFor(pathWithSearch: string): string {
  const next = sanitizeNextPath(pathWithSearch, "");
  return next && next !== "/studio/mfa" && !next.startsWith("/studio/mfa?")
    ? `/studio/mfa?next=${encodeURIComponent(next)}`
    : "/studio/mfa";
}
