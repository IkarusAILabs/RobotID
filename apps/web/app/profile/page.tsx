import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "../../components/auth/SignOutButton";
import { notice } from "../../components/ui-classes";
import { getSessionContext, loadStaffGrants } from "../../lib/auth/session";
import { ROLE_LABELS, highestRole } from "../../lib/auth/staff";
import { signInPathFor } from "../../lib/auth/redirect";
import { hasEnquiries, loadWorkspace } from "../../lib/marketplace/session";
import { DEFAULT_PREFERENCES, isTextSize, type DisplayPreferences } from "../../lib/preferences";
import { AnalyticsOptOutForm } from "./AnalyticsOptOutForm";
import { DisplayPreferencesForm } from "./DisplayPreferencesForm";
import { DeleteMyAccount, ExportMyData, RequestErasure } from "./DataRights";

/** editorial.policy_parameters account_deletion_grace_days (#DL123). */
const DELETION_GRACE_DAYS = 14;

export const metadata: Metadata = {
  title: "Your profile",
  robots: { index: false },
};

/** Where the company workspace sends people who may no longer be able to open it. */
const DONE: Record<string, string> = {
  "company-left": "You have left the company.",
  "company-deleted": "The company is deleted.",
  "invitation-declined": "You declined the invitation, and your address is deleted from it.",
};

/**
 * S-24 Profile (minimal slice): signed-in email, analytics opt-out, sign out, privacy rights.
 * Private to its owner: there is no public profile, display name or username (AUTH-06).
 * Dynamic and never cached (proxy.ts sets Cache-Control: private, no-store).
 */
export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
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
  // Staff only: readers without a role are never told the Studio exists.
  const staffRole = highestRole(await loadStaffGrants(supabase));
  // Nothing while the marketplace is closed to this person (ADR-018).
  const marketplace = await loadWorkspace(supabase);
  const workspace = marketplace.kind === "open" ? marketplace.workspace : null;
  const enquiries = await hasEnquiries(supabase);
  const ownedAlone = workspace?.companies.filter((c) => c.active && c.onlyOwner) ?? [];
  const done = typeof params.done === "string" ? DONE[params.done] : undefined;
  let optOut = false;
  let preferences: DisplayPreferences = DEFAULT_PREFERENCES;
  try {
    const { data } = await supabase
      .from("my_settings")
      .select("analytics_opt_out, reduced_motion, prefer_2d, text_size, show_content_notes")
      .maybeSingle();
    optOut = data?.analytics_opt_out === true;
    if (data) {
      preferences = {
        reducedMotion: data.reduced_motion === true,
        prefer2d: data.prefer_2d === true,
        textSize: isTextSize(data.text_size) ? data.text_size : "default",
        showContentNotes: data.show_content_notes !== false,
      };
    }
  } catch {
    optOut = false;
  }

  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-2">Your profile</h1>
      <p className="mb-8 text-ink-secondary">
        Only you can see this page. There is no public profile, display name or username.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="profile-done">
          {done}
        </p>
      ) : null}

      <section aria-labelledby="account-title" className="mb-10">
        <h2 id="account-title" className="text-2xl font-semibold mb-2">
          Account
        </h2>
        <p className="mb-4">
          Signed in as <strong data-testid="profile-email">{email ?? "an account without an email address"}</strong>
        </p>
        <SignOutButton />
      </section>

      {staffRole ? (
        <section aria-labelledby="staff-title" className="mb-10" data-testid="profile-staff">
          <h2 id="staff-title" className="text-2xl font-semibold mb-2">
            Studio
          </h2>
          <p className="mb-3">
            You are on the editorial team. Your role: {ROLE_LABELS[staffRole]}.
          </p>
          <ul className="list-disc pl-6 space-y-1">
            <li>
              <Link href="/studio/guide">Staff guide</Link>: your steps, from two-step verification to your first
              reviewed profile.
            </li>
            <li>
              <Link href="/studio">Open the Studio</Link>
            </li>
          </ul>
        </section>
      ) : null}

      {workspace ? (
        <section aria-labelledby="companies-title" className="mb-10" data-testid="profile-companies">
          <h2 id="companies-title" className="text-2xl font-semibold mb-2">
            Companies
          </h2>
          <p>
            {workspace.invites.length > 0 ? "A company has invited you. " : ""}
            <Link href="/workspace">Open the company workspace</Link>
          </p>
        </section>
      ) : null}

      {enquiries ? (
        <section aria-labelledby="enquiries-title" className="mb-10" data-testid="profile-enquiries">
          <h2 id="enquiries-title" className="text-2xl font-semibold mb-2">
            Enquiries
          </h2>
          <p>
            <Link href="/profile/enquiries">Read or take back what you wrote to companies</Link>
          </p>
        </section>
      ) : null}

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

      <section aria-labelledby="display-title" className="mb-10">
        <h2 id="display-title" className="text-2xl font-semibold mb-2">
          Display, motion and content notes
        </h2>
        <p className="mb-4">Saved to your account and kept on this device, so pages look right before you sign in.</p>
        <DisplayPreferencesForm initialPreferences={preferences} />
      </section>

      <section aria-labelledby="rights-title" className="mb-10">
        <h2 id="rights-title" className="text-2xl font-semibold mb-2">
          Your data and your rights
        </h2>
        <h3 className="mt-4 mb-1 text-lg font-semibold">Download your data</h3>
        <p className="mb-3">
          A file with everything your account holds: your account details, settings and choices, the lesson
          answers you saved, your assessed checks, levels and milestones, your reports and requests{workspace ? ", the companies you belong to" : ""}{enquiries ? ", what you wrote to companies" : ""}. You can download it once an hour.
        </p>
        <ExportMyData />

        <h3 className="mt-6 mb-1 text-lg font-semibold">Delete your account</h3>
        <p className="mb-2">
          You are signed out everywhere at once. Your account, your saved answers, your progress and your
          reflections are erased {DELETION_GRACE_DAYS} days later. <Link href="/privacy#rights">What is kept</Link>.
          Changed your mind? Sign in again before then and the deletion is cancelled.
        </p>
        {ownedAlone.length > 0 ? (
          <p className={notice} data-testid="only-owner-warning">
            You are the only owner of {ownedAlone.map((c) => c.name).join(", ")}. If your account is erased, a company
            with other members closes, and one without is deleted. To keep it, make someone else an owner first.
          </p>
        ) : null}
        <DeleteMyAccount />

        <h3 className="mt-6 mb-1 text-lg font-semibold">Ask us to erase your data</h3>
        <p className="mb-2">
          A formal request under data-protection law. We erase your account, answers, progress and reflections within one
          month and tell you when it is done. Signing in again does not cancel it.
        </p>
        <RequestErasure />
        <h3 className="mt-6 mb-1 text-lg font-semibold">More</h3>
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
