import { signOut } from "../../app/auth/sign-out/actions";
import { secondaryButton } from "../ui-classes";

/** A POST form (server action). Works without JavaScript. */
export function SignOutButton({ className = secondaryButton }: { className?: string }) {
  return (
    <form action={signOut}>
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
