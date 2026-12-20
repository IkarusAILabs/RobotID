import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { brand } from "@platform/ui";
import { OnboardingFlow } from "../../../components/studio/OnboardingFlow";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { notice } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import {
  GUIDE_FIXES,
  GUIDE_PERMISSIONS,
  GUIDE_ROLES,
  GUIDE_ROLE_LABELS,
  GUIDE_RULES,
  PERMISSION_LABELS,
  guideRoleFor,
  knownDoneSteps,
  type Permission,
} from "../../../lib/studio/onboarding";

export const metadata: Metadata = {
  title: "Staff guide",
  robots: { index: false, follow: false },
};

const PERMISSION_CLASS: Record<Permission, string> = {
  yes: "font-semibold text-success",
  no: "text-ink-secondary",
  not_own: "font-semibold",
  capability: "font-semibold",
};

/**
 * /studio/guide: onboarding for staff, one path per role. Open to staff at any assurance
 * level (proxy area "studio_mfa"), because new staff read it before setting up two-step
 * verification. Non-staff never see it.
 */
export default async function StudioGuidePage() {
  const ctx = await requireStudio("/studio/guide", { aal2: false });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Staff guide" />;

  const aal2 = ctx.aal === "aal2";
  const body = (
    <>
      <h1 className="mb-2 text-3xl font-semibold">Welcome to the {brand.productName} Studio</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Follow the steps for your role, in order. Steps the Studio can already see are ticked for
        you; tick the rest as you go. Your progress stays in this browser.
      </p>
      {aal2 ? null : (
        <p className={notice} data-testid="guide-mfa-next">
          <strong>Next: </strong>
          <Link href="/studio/mfa?next=%2Fstudio%2Fguide">set up two-step verification</Link> to open the rest of the
          Studio.
        </p>
      )}
      <OnboardingFlow initialRole={guideRoleFor(ctx.role)} knownDone={knownDoneSteps(aal2)} />
      <Reference />
    </>
  );

  if (!aal2) return <div>{body}</div>;
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/guide">
      {body}
    </StudioChrome>
  );
}

function Reference(): ReactNode {
  return (
    <section aria-labelledby="guide-reference" className="mt-14 border-t border-subtle pt-8" id="reference">
      <h2 id="guide-reference" className="mb-2 text-2xl font-semibold">
        Keep for later
      </h2>
      <p className="mb-6 max-w-prose text-ink-secondary">
        For when you are unsure whether you may do something, or sign-in goes wrong.
      </p>
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-xl font-semibold">Who can do what</h3>
          <div className="overflow-x-auto rounded-lg border border-subtle">
            <table className="w-full border-collapse text-sm" data-testid="guide-permissions">
              <thead className="bg-sunken">
                <tr>
                  <th scope="col" className="p-2 text-left">
                    Task
                  </th>
                  {GUIDE_ROLES.map((r) => (
                    <th key={r} scope="col" className="p-2 text-left">
                      {GUIDE_ROLE_LABELS[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GUIDE_PERMISSIONS.map((p) => (
                  <tr key={p.task} className="border-t border-subtle">
                    <th scope="row" className="p-2 text-left font-normal">
                      {p.task}
                    </th>
                    {GUIDE_ROLES.map((r) => (
                      <td key={r} className={`p-2 ${PERMISSION_CLASS[p[r]]}`}>
                        {PERMISSION_LABELS[p[r]]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-ink-secondary">
            &ldquo;Not own&rdquo; means not on work you wrote or last edited. &ldquo;With capability&rdquo; means the
            person also holds the capability named in brackets. The database checks every one of these.
          </p>
        </div>
        <div>
          <h3 className="mb-2 text-xl font-semibold">If something goes wrong</h3>
          {GUIDE_FIXES.map((f) => (
            <details key={f.problem} className="mb-2 rounded-lg border border-subtle bg-surface px-4">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">{f.problem}</summary>
              <p className="pb-3">{f.fix}</p>
            </details>
          ))}
        </div>
      </div>
      <h3 className="mb-3 mt-10 text-xl font-semibold">The rules behind every approval</h3>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {GUIDE_RULES.map((r) => (
          <li key={r.title} className="rounded-lg bg-accent-subtle p-4">
            <strong className="block">{r.title}</strong>
            {r.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
