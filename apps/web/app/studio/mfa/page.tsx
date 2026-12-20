import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "../../../components/auth/SignOutButton";
import { StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { summariseFactors, verifiedTotpFactor } from "../../../lib/auth/mfa";
import { sanitizeNextPath } from "../../../lib/auth/redirect";
import { requireStudio } from "../../../lib/auth/studio";
import { TotpCodeForm, TotpEnrolment } from "./MfaForms";

export const metadata: Metadata = {
  title: "Two-step verification",
  robots: { index: false, follow: false },
};

/**
 * /studio/mfa (AUTH-07): staff must reach aal2 before any other Studio page. First visit
 * enrols a TOTP factor; later visits ask for a code. Recovery: an admin removes the factor
 * (documented in apps/web/README.md); there are no recovery codes in this slice.
 */
export default async function StudioMfaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = sanitizeNextPath(typeof params.next === "string" ? params.next : undefined, "/studio");

  const ctx = await requireStudio("/studio/mfa", { aal2: false });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Two-step verification" />;
  if (ctx.aal === "aal2") redirect(next);

  let factorId: string | null = null;
  try {
    const { data } = await ctx.supabase.auth.mfa.listFactors();
    factorId = verifiedTotpFactor(summariseFactors(data))?.id ?? null;
  } catch {
    factorId = null;
  }

  return (
    <div className="max-w-prose">
      <h1 className="text-3xl font-semibold mb-2">Two-step verification</h1>
      <p className="mb-6 text-ink-secondary">
        The Studio can change what is published, so staff accounts need a second step: a code
        from an authenticator app, as well as the email code.
      </p>
      <p className="mb-6" data-testid="mfa-guide-link">
        New to the Studio? The <Link href="/studio/guide">staff guide</Link> walks you through
        this step and everything after it.
      </p>
      {factorId ? (
        <section aria-labelledby="totp-verify-title" data-testid="totp-verify">
          <h2 id="totp-verify-title" className="text-xl font-semibold mb-4">
            Enter your authenticator code
          </h2>
          <TotpCodeForm factorId={factorId} next={next} submitLabel="Verify" />
          <p className="mt-6 text-sm text-ink-secondary">
            Lost your authenticator app? Ask an admin to reset your two-step verification.
          </p>
        </section>
      ) : (
        <TotpEnrolment next={next} />
      )}
      <div className="mt-10">
        <SignOutButton />
      </div>
    </div>
  );
}
