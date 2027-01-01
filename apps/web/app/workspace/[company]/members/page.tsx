import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConfirmAction } from "../../../../components/marketplace/ConfirmAction";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { SelectField, TextField } from "../../../../components/studio/fields";
import { card, dangerButton, notice, secondaryButton } from "../../../../components/ui-classes";
import { workspaceMfaPathFor } from "../../../../lib/auth/redirect";
import { formatWhen } from "../../../../lib/learning/checks";
import { loadCompany, requireWorkspace } from "../../../../lib/marketplace/session";
import { COMPANY_ROLES, ROLE_HELP, ROLE_LABELS, type CompanyMember } from "../../../../lib/marketplace/workspace";
import { changeRole, deleteCompany, inviteMember, removeMember, withdrawInvite } from "../../actions";

export const metadata: Metadata = { title: "Company members", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  invited:
    "Invited. The site does not write to them, so tell them yourself. They have 14 days, and need an account with that email address.",
  withdrawn: "The invitation is withdrawn and the address is deleted.",
  role: "The role is changed.",
  removed: "They are no longer a member.",
};

/** /workspace/[company]/members: who belongs to the company, invitations, roles and history. */
export default async function CompanyMembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id } = await params;
  const query = await searchParams;
  const path = `/workspace/${encodeURIComponent(id)}/members`;
  const ctx = await requireWorkspace(path);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Company members" />;
  const link = ctx.workspace.companies.find((c) => c.id === id && c.active);
  if (!link) notFound();
  const data = await loadCompany(ctx.supabase, id);
  if (!data) return <WorkspaceUnavailable kind="failed" title="Company members" />;
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;

  const manages = data.role !== "contributor";
  // What gives or takes away admin and owner rights needs the authenticator app, in the database too.
  const owner = data.role === "owner" && ctx.aal === "aal2";
  // The database's answer: an owner who is suspended or leaving for good does not count.
  const onlyOwner = link.onlyOwner;
  const canLeave = !onlyOwner && (owner || data.role !== "owner");
  const canRemove = (m: CompanyMember) => !m.me && (owner || (manages && m.role === "contributor"));

  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={link} page="members">
      <h1 className="mb-2 break-words text-3xl font-semibold">Members of {data.company.name}</h1>
      <ul className="mb-6 max-w-prose list-disc pl-6">
        {COMPANY_ROLES.map((r) => (
          <li key={r}>
            <strong>{ROLE_LABELS[r]}</strong> {ROLE_HELP[r]}.
          </li>
        ))}
      </ul>
      {done ? (
        <p role="status" className={notice} data-testid="members-done">
          {done}
        </p>
      ) : null}
      {data.role === "owner" && !owner ? (
        <p className={notice} data-testid="owner-mfa">
          To change roles, manage admins, leave or delete the company,{" "}
          <Link href={workspaceMfaPathFor(path)}>use an authenticator app first</Link>.
        </p>
      ) : null}

      <section aria-labelledby="members-title" className="mb-10 max-w-prose">
        <h2 id="members-title" className="mb-2 text-2xl font-semibold">
          Members ({data.members.length})
        </h2>
        <ul className="grid gap-4" data-testid="members">
          {data.members.map((m) => (
            <li key={m.userId} className={card}>
              <p className="break-all font-medium">
                {m.email || "An account without an email address"}
                {m.me ? " (you)" : ""}
              </p>
              <p className="text-sm text-ink-secondary">{ROLE_LABELS[m.role]}</p>
              {owner && !(m.me && onlyOwner) ? (
                <ConfirmAction
                  action={changeRole}
                  title={m.me ? "Change your own role?" : "Change this role?"}
                  body={
                    m.me
                      ? "You lose your owner rights at once, and only another owner can give them back."
                      : `The new role applies to ${m.email} at once. An owner has the same rights as you, including over your own role.`
                  }
                  confirmLabel="Yes, change it"
                  submitLabel="Change role"
                >
                  <input type="hidden" name="company" value={id} />
                  <input type="hidden" name="member" value={m.userId} />
                  <div className="mt-3">
                    <SelectField
                      id={`role-${m.userId}`}
                      name="role"
                      label={m.me ? "Your role" : `Role of ${m.email}`}
                      options={COMPANY_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
                      defaultValue={m.role}
                    />
                  </div>
                </ConfirmAction>
              ) : null}
              {canRemove(m) ? (
                <div className="mt-3">
                  <ConfirmAction
                    action={removeMember}
                    title="Remove this person?"
                    body={`${m.email} loses access to the company at once.`}
                    confirmLabel="Yes, remove them"
                    submitLabel={`Remove ${m.email}`}
                  >
                    <input type="hidden" name="company" value={id} />
                    <input type="hidden" name="member" value={m.userId} />
                  </ConfirmAction>
                </div>
              ) : null}
              {m.me && canLeave ? (
                <div className="mt-3">
                  <ConfirmAction
                    action={removeMember}
                    title="Leave this company?"
                    body="You lose access at once. Someone has to invite you again if you change your mind."
                    confirmLabel="Yes, leave"
                    submitLabel="Leave the company"
                  >
                    <input type="hidden" name="company" value={id} />
                    <input type="hidden" name="member" value={m.userId} />
                    <input type="hidden" name="leaving" value="yes" />
                  </ConfirmAction>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {onlyOwner ? (
          <p className="mt-4 text-sm text-ink-secondary">
            A company needs an owner who can sign in, and you are the only one. To hand it over, make someone else an owner, then change your own role.
          </p>
        ) : null}
      </section>

      {data.invites ? (
        <section aria-labelledby="invite-title" className="mb-10 max-w-prose">
          <h2 id="invite-title" className="mb-2 text-2xl font-semibold">
            Invite someone
          </h2>
          <p className="mb-4">
            Only invite adults who know you are entering their address. We delete it when they answer or you withdraw it.
          </p>
          <StudioForm action={inviteMember} submitLabel="Invite" testId="invite-member">
            <input type="hidden" name="company" value={id} />
            <TextField id="email" name="email" type="email" label="Email address" />
            {owner ? (
              <SelectField
                id="invite-role"
                name="role"
                label="Role"
                options={[
                  { value: "contributor", label: ROLE_LABELS.contributor },
                  { value: "admin", label: ROLE_LABELS.admin },
                ]}
                defaultValue="contributor"
              />
            ) : (
              <p className="text-sm text-ink-secondary">They will be a contributor.</p>
            )}
          </StudioForm>
          <h3 className="mb-2 mt-8 text-xl font-semibold">Open invitations ({data.invites.length})</h3>
          {data.invites.length === 0 ? <p>None at the moment.</p> : null}
          <ul className="grid gap-4" data-testid="sent-invites">
            {data.invites.map((i) => (
              <li key={i.id} className={card}>
                <p className="break-all font-medium">{i.email}</p>
                <p className="text-sm text-ink-secondary">
                  {ROLE_LABELS[i.role]}. {i.expired ? "Expired" : "Valid until"} {formatWhen(i.expiresAt)}
                </p>
                {owner || i.role === "contributor" ? (
                  <StudioForm
                    action={withdrawInvite}
                    submitLabel={`Withdraw the invitation for ${i.email}`}
                    submitClassName={secondaryButton}
                  >
                    <input type="hidden" name="company" value={id} />
                    <input type="hidden" name="invite" value={i.id} />
                  </StudioForm>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.history ? (
        <section aria-labelledby="history-title" className="mb-10 max-w-prose">
          <h2 id="history-title" className="mb-2 text-2xl font-semibold">
            History
          </h2>
          <p className="mb-4 text-sm text-ink-secondary">The last 50 changes. Only admins and owners see this.</p>
          <ul className="list-disc pl-6" data-testid="company-history">
            {data.history.map((h) => (
              <li key={h.id} className="break-words">
                {formatWhen(h.at)}: {h.text}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {owner ? (
        <section aria-labelledby="delete-title" className="max-w-prose">
          <h2 id="delete-title" className="mb-2 text-2xl font-semibold">
            Delete the company
          </h2>
          <p className="mb-4">This removes the profile, the solutions and their published pages, all members and all invitations for good. Images of solutions stay in a private store, where nobody in the company can open them, until our staff delete them. To have them deleted at once, delete the solutions first.</p>
          <ConfirmAction
            action={deleteCompany}
            title="Delete the company for good?"
            body={`${data.company.name}, its solutions, its members and its invitations are deleted. This cannot be undone.`}
            confirmLabel="Yes, delete it"
            submitLabel="Delete the company"
            submitClassName={dangerButton}
            fields={["confirmName"]}
            testId="delete-company"
          >
            <input type="hidden" name="company" value={id} />
            <TextField id="confirmName" name="confirmName" label="Type the company name to confirm" />
          </ConfirmAction>
        </section>
      ) : null}
    </WorkspaceChrome>
  );
}
