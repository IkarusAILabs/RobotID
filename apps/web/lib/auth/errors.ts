/**
 * Supabase refused to send another email. For sign-in it says so only when the address has an
 * account, so the visitor must not see a difference.
 */
export function isEmailCooldown(error: unknown): boolean {
  return Boolean(error) && typeof error === "object" && (error as { code?: unknown }).code === "over_email_send_rate_limit";
}

/** Classifies Supabase Auth errors without echoing their text to the browser. */
export function isRateLimited(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { status?: unknown; code?: unknown };
  return e.status === 429 || (typeof e.code === "string" && e.code.startsWith("over_"));
}
