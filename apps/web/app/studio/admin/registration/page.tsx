import type { Metadata } from "next";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { card, notice } from "../../../../components/ui-classes";
import { MODE_LABELS, parseRegistrationAdmin, type RegistrationAdmin } from "../../../../lib/auth/registration";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatWhen } from "../../../../lib/learning/checks";
import { InviteForm, ModeForm, WithdrawInvite } from "./RegistrationForms";

export const metadata: Metadata = { title: "Registration · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  mode: "Saved. The new setting applies now.",
  invited: "Invited. The site does not write to them, so tell them yourself. They have 14 days to create their account.",
  withdrawn: "The invitation is withdrawn and the address is deleted.",
};

/** /studio/admin/registration: admins at aal2 decide who can open an account, and invite people. */
export default async function RegistrationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ctx = await requireStudio("/studio/admin/registration", { admin: true });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Registration" />;

  let info: RegistrationAdmin | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_registration");
    if (!error) info = parseRegistrationAdmin(data);
  } catch {
    info = null;
  }
  const done = typeof params.done === "string" ? DONE[params.done] : undefined;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/admin/registration">
      <h1 className="mb-2 text-3xl font-semibold">Registration</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        This decides who can open a new account. The database enforces it for every request, including ones that do not
        come from this website. People who already have an account can always sign in.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="registration-done">
          {done}
        </p>
      ) : null}
      {!info ? (
        <p role="alert">The setting could not be loaded. Reload the page to try again.</p>
      ) : (
        <>
          <section aria-labelledby="mode-title" className="mb-10 max-w-prose">
            <h2 id="mode-title" className="mb-2 text-2xl font-semibold">
              Current setting
            </h2>
            <p className="mb-1 font-medium" data-testid="registration-current">
              {MODE_LABELS[info.mode]}
            </p>
            <p className="mb-4 text-sm text-ink-secondary">
              {info.changedAt ? `Set ${formatWhen(info.changedAt)}. ` : ""}
              Reason: {info.reason}
            </p>
            <ModeForm current={info.mode} />
          </section>
          <section aria-labelledby="invite-title" className="mb-10 max-w-prose">
            <h2 id="invite-title" className="mb-2 text-2xl font-semibold">
              Invite someone
            </h2>
            <p className="mb-4">
              Only invite adults who know you are entering their address. They still go through the date-of-birth step and
              the terms. We delete the address from this list once they have an account.
            </p>
            <InviteForm />
          </section>
          <section aria-labelledby="invites-title" className="max-w-prose">
            <h2 id="invites-title" className="mb-2 text-2xl font-semibold">
              Invitations ({info.invites.length})
            </h2>
            {info.invites.length === 0 ? <p>Nobody is invited at the moment.</p> : null}
            <ul className="grid gap-4" data-testid="invites">
              {info.invites.map((i) => (
                <li key={i.id} className={card}>
                  <p className="break-all font-medium">{i.email}</p>
                  <p className="text-sm text-ink-secondary">
                    {i.expired ? "Expired" : "Valid until"} {formatWhen(i.expiresAt)}
                  </p>
                  <WithdrawInvite id={i.id} email={i.email} />
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </StudioChrome>
  );
}
