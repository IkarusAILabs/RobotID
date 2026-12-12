import type { Metadata } from "next";
import Link from "next/link";
import { SignOutButton } from "../../../components/auth/SignOutButton";
import { primaryButton } from "../../../components/ui-classes";

export const metadata: Metadata = {
  title: "Sign out",
  robots: { index: false },
};

/**
 * GET /auth/sign-out shows a confirmation button; only the POST (server action) signs out.
 */
export default function SignOutPage() {
  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-4">Sign out</h1>
      <p className="mb-6">Sign out of your account on this device?</p>
      <SignOutButton className={primaryButton} />
      <p className="mt-6">
        <Link href="/">Go to the home page</Link>
      </p>
    </div>
  );
}
