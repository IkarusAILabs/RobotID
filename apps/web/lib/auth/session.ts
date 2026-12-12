import "server-only";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "../supabase/server";
import type { AppSupabaseClient } from "../supabase/types";
import type { Aal } from "./gate";
import { CALLBACK_PATH, resolveOrigin } from "./origin";
import { parseStaffRoles, type StaffGrant } from "./staff";

/**
 * Server-side session helpers. Pages call these even though proxy.ts already gates the
 * routes: the proxy is the first check, not the only one.
 */
export type SessionContext =
  | { kind: "not_configured" }
  | { kind: "signed_out"; supabase: AppSupabaseClient }
  | { kind: "signed_in"; supabase: AppSupabaseClient; userId: string; email: string | null };

export async function getSessionContext(): Promise<SessionContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { kind: "not_configured" };
  const { data, error } = await supabase.auth.getUser();
  const user = data?.user;
  if (error || !user) return { kind: "signed_out", supabase };
  return { kind: "signed_in", supabase, userId: user.id, email: user.email ?? null };
}

export async function loadStaffGrants(supabase: AppSupabaseClient): Promise<StaffGrant[]> {
  try {
    const { data, error } = await supabase.rpc("my_staff_roles");
    if (error) return [];
    return parseStaffRoles(data as unknown);
  } catch {
    return [];
  }
}

export async function currentAal(supabase: AppSupabaseClient): Promise<Aal | null> {
  try {
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) return null;
    const level: unknown = data.currentLevel;
    return level === "aal1" || level === "aal2" ? level : null;
  } catch {
    return null;
  }
}

/** `<origin>/auth/callback` for magic links, or undefined to fall back to Supabase's site_url. */
export async function callbackUrl(): Promise<string | undefined> {
  const h = await headers();
  const origin = resolveOrigin({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    host: h.get("host"),
    forwardedHost: h.get("x-forwarded-host"),
    forwardedProto: h.get("x-forwarded-proto"),
  });
  return origin ? `${origin}${CALLBACK_PATH}` : undefined;
}

/**
 * Runs after any successful sign-in: signing in during the deletion grace window cancels
 * the deletion request (supabase/migrations …0010). Failures are ignored on purpose: the
 * sign-in itself has succeeded.
 */
export async function afterSignIn(supabase: AppSupabaseClient): Promise<void> {
  try {
    await supabase.rpc("cancel_pending_deletion");
  } catch {
    // ignore
  }
}
