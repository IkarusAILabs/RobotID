import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Account deletion requested", robots: { index: false } };

/** Shown after self-service deletion (PRF-05). Static: the account is already signed out. */
export default function AccountDeletedPage() {
  return (
    <div className="max-w-prose" data-testid="account-deleted">
      <h1 className="mb-4 text-3xl font-semibold">Your account will be deleted</h1>
      <p className="mb-3">
        You are signed out on every device. In 14 days your account, your saved answers, your progress and your
        reflections will be erased. <Link href="/privacy#rights">What is kept</Link>.
      </p>
      <p className="mb-3">
        If you change your mind, <Link href="/auth/sign-in">sign in</Link> again before then and the deletion is
        cancelled.
      </p>
      <p>
        <Link href="/">Back to the home page</Link> · <Link href="/privacy#rights">Your rights over your data</Link>
      </p>
    </div>
  );
}
