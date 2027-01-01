import type { Metadata } from "next";
import Link from "next/link";
import { StudioForm } from "../../components/studio/StudioForm";
import { SelectField, TextField } from "../../components/studio/fields";
import { ConfirmAction } from "../../components/marketplace/ConfirmAction";
import { ObjectionForm, ObjectionText } from "../../components/marketplace/ObjectionParts";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../components/marketplace/WorkspaceChrome";
import { card, notice, secondaryButton } from "../../components/ui-classes";
import { formatWhen } from "../../lib/learning/checks";
import { countryOptions } from "../../lib/marketplace/countries";
import { requireWorkspace } from "../../lib/marketplace/session";
import { ROLE_HELP, ROLE_LABELS } from "../../lib/marketplace/workspace";
import { answerInvite, createCompany, removeMember } from "./actions";

export const metadata: Metadata = { title: "Company workspace", robots: { index: false, follow: false } };

/**
 * /workspace: the companies a person belongs to, invitations waiting for them, and setting up a
 * new one. Answers 404 while the marketplace is closed to them (ADR-018).
 */
export default async function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireWorkspace("/workspace");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} />;
  const { companies, invites, canCreate } = ctx.workspace;

  return (
    <WorkspaceChrome email={ctx.email} companies={companies}>
      <h1 className="mb-2 text-3xl font-semibold">Company workspace</h1>
      <p className="mb-8 max-w-prose text-ink-secondary">
        For companies that will present robotics solutions here. This is an early preview: nothing you enter is published.
      </p>

      {query.done === "objected" ? (
        <p role="status" className={notice} data-testid="workspace-done">
          Your objection is sent. Our answer will appear here.
        </p>
      ) : null}

      {invites.length > 0 ? (
        <section aria-labelledby="invites-title" className="mb-10 max-w-prose">
          <h2 id="invites-title" className="mb-2 text-2xl font-semibold">
            Invitations for you
          </h2>
          <p className="mb-4">If you accept, the other members of the company see your sign-in email address and your role.</p>
          <ul className="grid gap-4" data-testid="my-invites">
            {invites.map((i) => (
              <li key={i.id} className={card}>
                <p className="break-words font-medium">{i.company}</p>
                <p className="text-sm text-ink-secondary">
                  {ROLE_LABELS[i.role]}: {ROLE_HELP[i.role]}. Valid until {formatWhen(i.expiresAt)}.
                </p>
                <StudioForm
                  action={answerInvite}
                  submitLabel="Accept"
                  submitName="answer"
                  submitValue="accept"
                  extraButtons={
                    <button type="submit" name="answer" value="decline" className={secondaryButton}>
                      Decline
                    </button>
                  }
                >
                  <input type="hidden" name="invite" value={i.id} />
                </StudioForm>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="companies-title" className="mb-10 max-w-prose">
        <h2 id="companies-title" className="mb-2 text-2xl font-semibold">
          Your companies
        </h2>
        {companies.length === 0 ? <p>You do not belong to a company yet.</p> : null}
        <ul className="grid gap-4" data-testid="my-companies">
          {companies.map((c) => (
            <li key={c.id} className={card}>
              <p className="break-words font-medium">
                {c.active ? <Link href={`/workspace/${c.id}`}>{c.name}</Link> : c.name}
              </p>
              <p className="text-sm text-ink-secondary">
                {c.active
                  ? ROLE_LABELS[c.role]
                  : c.suspended !== null
                    ? "Suspended by us. Nobody can open it, and its listings are not shown. Nothing has been deleted."
                    : "Closed: its last owner deleted their account. Contact us if the company should continue."}
              </p>
              {c.active && c.newEnquiries ? (
                <p className="mt-2">
                  <Link href={`/workspace/${c.id}/enquiries`}>
                    {c.newEnquiries === 1 ? "1 new enquiry" : `${c.newEnquiries} new enquiries`}
                  </Link>
                </p>
              ) : null}
              {c.suspended ? (
                <p className="mt-2 whitespace-pre-line break-words" data-testid="suspension-note">
                  {c.suspended}
                </p>
              ) : null}
              {c.suspension?.objection ? (
                <ObjectionText objection={c.suspension.objection} about=" to the suspension" />
              ) : c.suspension && c.suspended !== null && c.role !== "contributor" ? (
                <ObjectionForm suspension={c.suspension.id} />
              ) : null}
              {c.active || (c.suspended !== null && c.role === "owner") ? null : (
                <div className="mt-3">
                  <ConfirmAction
                    action={removeMember}
                    title="Leave this company?"
                    body="You cannot come back to it. If you are the last member, the company is deleted."
                    confirmLabel="Yes, leave"
                    submitLabel={`Leave ${c.name}`}
                  >
                    <input type="hidden" name="company" value={c.id} />
                    <input type="hidden" name="member" value={ctx.userId} />
                    <input type="hidden" name="leaving" value="yes" />
                  </ConfirmAction>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      {companies.some((c) => c.active) ? (
        <p className="mb-10 max-w-prose">
          <Link href="/solutions">Published solutions</Link> of all companies in this preview.
        </p>
      ) : null}

      {canCreate ? (
        <section aria-labelledby="new-title" className="max-w-prose">
          <h2 id="new-title" className="mb-2 text-2xl font-semibold">
            Set up a company
          </h2>
          <p className="mb-4">
            Only do this for a company you are allowed to act for. You become its owner, and can invite others and add the
            details afterwards.
          </p>
          <StudioForm action={createCompany} submitLabel="Set up the company" testId="new-company">
            <TextField id="name" name="name" label="Company name" required />
            <SelectField id="country" name="country" label="Country" options={countryOptions()} placeholder="Choose a country" />
          </StudioForm>
        </section>
      ) : null}
    </WorkspaceChrome>
  );
}
