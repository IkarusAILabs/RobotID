"use client";

import { signOut } from "../../app/auth/sign-out/actions";
import { clearStoredPreferences } from "../../lib/preferences";
import { GUIDE_PROGRESS_KEY } from "../../lib/studio/guide-storage";
import { secondaryButton } from "../ui-classes";

/**
 * A POST form (server action). Works without JavaScript; with it, signing out also removes this
 * device's copy of the reader's display preferences (PRF-03) and staff guide ticks, so a shared
 * device forgets them.
 */
export function SignOutButton({ className = secondaryButton }: { className?: string }) {
  return (
    <form
      action={signOut}
      onSubmit={() => {
        clearStoredPreferences();
        try {
          window.localStorage.removeItem(GUIDE_PROGRESS_KEY);
        } catch {
          // Storage blocked: nothing was kept.
        }
      }}
    >
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
