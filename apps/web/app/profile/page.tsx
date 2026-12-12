import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "../../components/auth/SignOutButton";
import { notice } from "../../components/ui-classes";
import { getSessionContext } from "../../lib/auth/session";
import { signInPathFor } from "../../lib/auth/redirect";
import { AnalyticsOptOutForm } from "./AnalyticsOptOutForm";

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false },
};

/**
 * S-24 Profile (minimal slice): signed-in email, analytics opt-out, sign out, privacy rights.
 * Private to its owner: there is no public profile, display name or username (AUTH-06).
 * Dynamic and never cached (proxy.ts sets Cache-Control: private, no-store).
 */
export default async function ProfilePage() {
  const session = await getSessionContext();

  if (session.kind === "not_configured") {
    return (
      <div className="max-w-prose">
        <h1 className="text-3xl font-semibold mb-4">Your profile</h1>
        <p className={notice} data-testid="service-not-configured">
          <strong>Service not configured.</strong> This environment has no account service, so
          there are no profiles here.
        </p>
      </div>
    );
  }
  if (session.kind === "signed_out") redirect(signInPathFor("/profile"));

  const { supabase, email } = session;
  let optOut = false;
  try {
    const { data } = await supabase.from("my_settings").select("analytics_opt_out").maybeSingle();
    optOut = data?.analytics_opt_out === true;
  } catch {
    optOut = false;
  }

  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-2">Your profile</h1>
      <p className="mb-8 text-ink-secondary">
        Only you can see this page. There is no public profile, display name or username.
      </p>

      <section aria-labelledby="account-title" className="mb-10">
        <h2 id="account-title" className="text-2xl font-semibold mb-2">
          Account
        </h2>
        <p className="mb-4">
          Signed in as <strong data-testid="profile-email">{email ?? "an account without an email address"}</strong>
        </p>
        <SignOutButton />
      </section>

      <section aria-labelledby="statistics-title" className="mb-10">
        <h2 id="statistics-title" className="text-2xl font-semibold mb-2">
          Statistics
        </h2>
        <p className="mb-4">
          We may count page use in aggregate to improve the service, never to track or profile
          you. <Link href="/privacy#analytics">How statistics work</Link>.
        </p>
        <AnalyticsOptOutForm initialOptOut={optOut} />
      </section>

      <section aria-labelledby="rights-title" className="mb-10">
        <h2 id="rights-title" className="text-2xl font-semibold mb-2">
          Your data and your rights
        </h2>
        <p className="mb-2">
          Exporting your data and deleting your account from this page are not built yet.
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <Link href="/privacy#rights">Your rights over your data</Link>
          </li>
          <li>
            <Link href="/privacy#complaint">Make a data-protection complaint</Link>
          </li>
          <li>
            <Link href="/privacy">Privacy notice</Link>
          </li>
        </ul>
      </section>
    </div>
  );
}
