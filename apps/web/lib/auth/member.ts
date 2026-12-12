import "server-only";
import { redirect } from "next/navigation";
import type { AppSupabaseClient } from "../supabase/types";
import { signInPathFor } from "./redirect";
import { getSessionContext } from "./session";

/**
 * Page-level guard for /ready/members/** (defence in depth behind proxy.ts): any signed-in
 * account. Redirects signed-out visitors to sign in and back.
 */
export async function requireMember(
  path: string,
): Promise<{ kind: "not_configured" } | { kind: "ok"; supabase: AppSupabaseClient }> {
  const session = await getSessionContext();
  if (session.kind === "not_configured") return { kind: "not_configured" };
  if (session.kind === "signed_out") redirect(signInPathFor(path));
  return { kind: "ok", supabase: session.supabase };
}
