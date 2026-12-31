import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { summariseFactors, verifiedTotpFactor } from "../../../lib/auth/mfa";
import { sanitizeNextPath } from "../../../lib/auth/redirect";
import { requireWorkspace } from "../../../lib/marketplace/session";
import { TotpCodeForm, TotpEnrolment } from "../../studio/mfa/MfaForms";
import { startMemberEnrolment, verifyMemberCode } from "./actions";

export const metadata: Metadata = { title: "Two-step verification", robots: { index: false, follow: false } };

/** /workspace/mfa: company owners verify with an authenticator app before they change roles. */
export default async function WorkspaceMfaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = sanitizeNextPath(typeof params.next === "string" ? params.next : undefined, "/workspace");
  const ctx = await requireWorkspace("/workspace/mfa");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Two-step verification" />;
  if (ctx.aal === "aal2") redirect(next);
  if (ctx.workspace.companies.length === 0) redirect("/workspace");

  let factorId: string | null = null;
  try {
    const { data } = await ctx.supabase.auth.mfa.listFactors();
    factorId = verifiedTotpFactor(summariseFactors(data))?.id ?? null;
  } catch {
    factorId = null;
  }

  return (
    <div className="max-w-prose">
      <h1 className="mb-2 text-3xl font-semibold">Two-step verification</h1>
      <p className="mb-6 text-ink-secondary">
        Owners decide who controls a company, so this needs a second step: a code from an authenticator app, as well as the
        email code.
      </p>
      {factorId ? (
        <section aria-labelledby="totp-verify-title" data-testid="totp-verify">
          <h2 id="totp-verify-title" className="mb-4 text-xl font-semibold">
            Enter your authenticator code
          </h2>
          <TotpCodeForm factorId={factorId} next={next} submitLabel="Verify" verify={verifyMemberCode} />
          <p className="mt-6 text-sm text-ink-secondary">Lost your authenticator app? Contact us to reset it.</p>
        </section>
      ) : (
        <TotpEnrolment next={next} start={startMemberEnrolment} verify={verifyMemberCode} />
      )}
    </div>
  );
}
