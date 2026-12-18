"use client";

import { signOut } from "../../app/auth/sign-out/actions";
import { clearStoredPreferences } from "../../lib/preferences";
import { secondaryButton } from "../ui-classes";

/**
 * A POST form (server action). Works without JavaScript; with it, signing out also removes this
 * device's copy of the reader's display preferences (PRF-03), so a shared device forgets them.
 */
export function SignOutButton({ className = secondaryButton }: { className?: string }) {
  return (
    <form action={signOut} onSubmit={() => clearStoredPreferences()}>
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
