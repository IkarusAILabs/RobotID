/** Classifies Supabase Auth errors without echoing their text to the browser. */
export function isRateLimited(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { status?: unknown; code?: unknown };
  return e.status === 429 || (typeof e.code === "string" && e.code.startsWith("over_"));
}
