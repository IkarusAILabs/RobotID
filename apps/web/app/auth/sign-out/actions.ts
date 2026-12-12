"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

/**
 * Sign out (POST only: a server action, never a GET link, so a cross-site page or a
 * prefetch cannot sign anyone out). Revokes the refresh token for this session ("local"
 * scope) and clears the session cookies, then returns to the home page.
 */
export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Cookies are cleared by the client even if the revoke call fails.
    }
  }
  redirect("/?signed-out=1");
}
