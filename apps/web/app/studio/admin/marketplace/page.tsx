import type { Metadata } from "next";
import Link from "next/link";
import { OpenObjections } from "../../../../components/marketplace/ObjectionParts";
import { StudioChrome, StudioNotConfigured } from "../../../../components/studio/StudioChrome";
import { card, notice } from "../../../../components/ui-classes";
import { requireStudio } from "../../../../lib/auth/studio";
import { formatWhen } from "../../../../lib/learning/checks";
import { MODE_LABELS, parseMarketplaceAdmin, SCOPE_LABELS, type MarketplaceAdmin } from "../../../../lib/marketplace/mode";
import { parseOpenObjections, type OpenObjection } from "../../../../lib/marketplace/objections";
import { parseCompaniesAdmin, type CompaniesAdmin } from "../../../../lib/marketplace/reports";
import { parseCompanyInvitesAdmin, type CompanyInvitesAdmin } from "../../../../lib/marketplace/workspace";
import {
  DeleteUnusedMedia,
  InviteCompanyForm,
  MarketplaceModeForm,
  RestoreCompany,
  SuspendCompany,
  WithdrawCompanyInvite,
} from "./MarketplaceForms";

export const metadata: Metadata = { title: "Marketplace · Studio", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  mode: "Saved. The new setting applies now.",
  invited: "Invited. The site does not write to them, so tell them yourself. They have 14 days, and need an account with that email address.",
  withdrawn: "The invitation is withdrawn and the address is deleted.",
  media: "The unused files are deleted.",
  suspended: "The company is suspended. Its members see your message in their workspace. The site does not write to them.",
  restored: "The company is restored.",
  objection: "Your answer is saved. If you agreed, the suspension is over. Its members see the answer in their workspace.",
};

/**
 * /studio/admin/marketplace: admins at aal2 switch the marketplace between off and preview (ADR-018)
 * and invite people to set up a company. Opening the preview needs a recorded decision, and a company
 * can be suspended (ADR-023) and object to it (ADR-024).
 */
export default async function MarketplaceAdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ctx = await requireStudio("/studio/admin/marketplace", { admin: true });
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Marketplace" />;

  let info: MarketplaceAdmin | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_marketplace");
    if (!error) info = parseMarketplaceAdmin(data);
  } catch {
    info = null;
  }
  let companies: CompanyInvitesAdmin | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_company_invites");
    if (!error) companies = parseCompanyInvitesAdmin(data);
  } catch {
    companies = null;
  }
  let unused: string[] | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_unused_media");
    // The documents of companies are in a store of their own.
    const evidence = await ctx.supabase.rpc("admin_unused_evidence");
    if (!error) unused = [...data, ...(evidence.data ?? [])];
  } catch {
    unused = null;
  }
  let all: CompaniesAdmin | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("admin_companies");
    if (!error) all = parseCompaniesAdmin(data);
  } catch {
    all = null;
  }
  let objections: OpenObjection[] | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_objections");
    if (!error) objections = parseOpenObjections(data)?.filter((o) => o.kind === "suspension") ?? null;
  } catch {
    objections = null;
  }
  const done = typeof params.done === "string" ? DONE[params.done] : undefined;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/admin/marketplace">
      <h1 className="mb-2 text-3xl font-semibold">Marketplace</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        The marketplace is being built. This decides who can use the parts that exist. The database enforces it for every
        request, including ones that do not come from this website.
      </p>
      <p className="mb-4 max-w-prose">
        <Link href="/studio/marketplace">Listings waiting to be checked</Link> are for staff with the right “Marketplace
        moderation”, which you give under <Link href="/studio/admin/roles">Staff roles</Link>.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="marketplace-done">
          {done}
        </p>
      ) : null}
      {!info ? (
        <p role="alert">The setting could not be loaded. Reload the page to try again.</p>
      ) : (
        <section aria-labelledby="mode-title" className="mb-10 max-w-prose">
          <h2 id="mode-title" className="mb-2 text-2xl font-semibold">
            Current setting
          </h2>
          <p className="mb-1 font-medium" data-testid="marketplace-current">
            {MODE_LABELS[info.mode]}
          </p>
          <p className="mb-4 text-sm text-ink-secondary">
            {info.changedAt ? `Set ${formatWhen(info.changedAt)}. ` : ""}
            Reason: {info.reason}
          </p>
          {info.mode === "preview" && info.decision ? (
            <p className="mb-4 text-sm text-ink-secondary" data-testid="preview-decision">
              {SCOPE_LABELS[info.decision.scope]}. Decided {formatWhen(info.decision.at)}.
              {info.decision.reference ? ` ${info.decision.reference}` : ""}
            </p>
          ) : null}
          <MarketplaceModeForm current={info.mode} />
          <p className="mt-4 text-sm text-ink-secondary">
            It cannot be opened to everyone yet. Opening it for people outside the team needs every assessment in decision
            record ADR-018.
          </p>
          {info.opening ? (
            <div className="mt-6" data-testid="opening-steps">
              <h3 className="mb-2 text-xl font-semibold">Before it can open to everyone</h3>
              <ul className="mb-2 list-disc pl-5">
                {info.opening.map((s) => (
                  <li key={s.label}>
                    {s.label}: {s.has}. Needed: {s.needs}. {s.done ? "Done." : "Not done."}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-ink-secondary">
                This is only what can be counted. Decision record ADR-029 has the whole list, with the advice and decisions that it
                needs. Opening it then takes a change to the site, so nobody can do it here by mistake.
              </p>
            </div>
          ) : null}
        </section>
      )}
      {info && companies ? (
        <section aria-labelledby="company-invites-title" className="max-w-prose">
          <h2 id="company-invites-title" className="mb-2 text-2xl font-semibold">
            Invite someone to set up a company
          </h2>
          <p className="mb-4">
            Companies so far: {companies.companies}. Only invite adults who know you are entering their address. While
            registration is by invitation, invite them there as well if they have no account.
          </p>
          {info.mode === "off" ? <p className="mb-4">Open the preview to invite someone.</p> : <InviteCompanyForm />}
          <h3 className="mb-2 mt-8 text-xl font-semibold">Open invitations ({companies.invites.length})</h3>
          {companies.invites.length === 0 ? <p>None at the moment.</p> : null}
          <ul className="grid gap-4" data-testid="company-invites">
            {companies.invites.map((i) => (
              <li key={i.id} className={card}>
                <p className="break-all font-medium">{i.email}</p>
                <p className="text-sm text-ink-secondary">
                  {i.expired ? "Expired" : "Valid until"} {formatWhen(i.expiresAt)}
                </p>
                <WithdrawCompanyInvite id={i.id} email={i.email} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <OpenObjections
        objections={objections}
        hint="A company objects to being suspended. An admin who did not suspend it answers. With one admin only, nobody can: restore the company below, or give a second person the role."
      />
      {all ? (
        <section aria-labelledby="companies-title" className="mt-10 max-w-prose" data-testid="admin-companies">
          <h2 id="companies-title" className="mb-2 text-2xl font-semibold">
            Companies ({all.companies.length})
          </h2>
          <p className="mb-4" data-testid="open-reports">
            Open reports: {all.openReports}. Open objections: {all.openObjections}. Moderators answer reports, and objections about
            a listing, under Listings. If one stays open, it may be about a company the moderator belongs to or a decision they
            made: give another person the right.
          </p>
          <ul className="grid gap-4">
            {all.companies.map((c) => (
              <li key={c.id} className={card}>
                <h3 className="break-words text-xl font-semibold">{c.name}</h3>
                <p className="text-sm text-ink-secondary">
                  {c.status === "suspended" ? "Suspended" : c.status === "no_owner" ? "Closed, without an owner" : "Active"}.{" "}
                  {c.members === 1 ? "1 member" : `${c.members} members`}. Set up {formatWhen(c.createdAt)}.
                </p>
                {c.status === "suspended" ? <p className="my-2 whitespace-pre-line break-words">{c.note}</p> : null}
                {c.mine ? (
                  <p className="mt-2 text-sm">You belong to this company, so another admin decides about it.</p>
                ) : c.status === "active" ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer py-2">Suspend this company</summary>
                    <SuspendCompany id={c.id} name={c.name} />
                  </details>
                ) : c.status === "suspended" ? (
                  <RestoreCompany id={c.id} name={c.name} />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {unused ? (
        <section aria-labelledby="media-title" className="mt-10 max-w-prose" data-testid="unused-media">
          <h2 id="media-title" className="mb-2 text-2xl font-semibold">
            Files left behind
          </h2>
          <p className="mb-4">
            When a company or an account is deleted, its images and documents stay in the store until you delete them here. Files that
            nothing has used for a day: {unused.length >= 100 ? "100 or more" : unused.length}.
          </p>
          {unused.length > 0 ? <DeleteUnusedMedia /> : null}
        </section>
      ) : null}
    </StudioChrome>
  );
}
