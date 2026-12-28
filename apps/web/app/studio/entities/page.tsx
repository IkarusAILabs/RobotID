import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { notice, primaryButton, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { WORKFLOW_STATUS_LABELS } from "../../../lib/studio/vocab";
import { PROFILE_FILTERS, rowNextStep } from "../../../lib/studio/workflow";

export const metadata: Metadata = { title: "Profiles · Studio", robots: { index: false, follow: false } };

interface Row {
  id: string;
  kind: string;
  canonical_name: string;
  slug: string;
  status: string;
  updated_at: string;
  claim_count: number;
  pending_claims: number;
}

/** ST-03 entity list. Staff at aal2 only. */
export default async function EntitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const imported = params.done === "imported-all" && typeof params.n === "string" ? Number(params.n) : NaN;
  const ctx = await requireStudio("/studio/entities");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Profiles" />;

  const { data, error } = await ctx.supabase.rpc("studio_entities");
  const all: Row[] = Array.isArray(data) ? (data as Row[]) : [];
  const filter = PROFILE_FILTERS.find((f) => f.code === params.show) ?? PROFILE_FILTERS[0];
  const rows = filter ? all.filter(filter.test) : all;

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/entities">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Profiles</h1>
        <div className="flex flex-wrap gap-3">
          <Link href="/studio/import" className={secondaryButton}>
            Import a profile
          </Link>
          <Link href="/studio/entities/new" className={primaryButton}>
            New profile
          </Link>
        </div>
      </div>
      {Number.isInteger(imported) && imported > 0 ? (
        <p role="status" className={notice} data-testid="done-message">
          Imported {imported} {imported === 1 ? "profile" : "profiles"} as drafts, each with its source and claims; every quote
          was checked against a copy of the maker’s page. Another editor now reviews each profile’s claims.
        </p>
      ) : null}
      {error ? <p className={notice}>The profiles could not be loaded. Reload the page to try again.</p> : null}
      {!error && all.length === 0 ? (
        <p className={notice}>No profiles yet. Start with “New profile”, then add the sources you read.</p>
      ) : null}
      {all.length > 0 ? (
        <nav aria-label="Filter profiles" className="mb-6" data-testid="profile-filters">
          <ul className="flex flex-wrap gap-4">
            {PROFILE_FILTERS.map((f) => (
              <li key={f.code}>
                <Link
                  href={f.code === "all" ? "/studio/entities" : `/studio/entities?show=${f.code}`}
                  aria-current={f === filter ? "page" : undefined}
                  className={f === filter ? "font-semibold" : undefined}
                >
                  {f.label} ({all.filter(f.test).length})
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {all.length > 0 && rows.length === 0 ? <p className={notice}>No profile is in this state now.</p> : null}
      {rows.length > 0 ? (
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Evidence profiles, most recently changed first</caption>
          <thead>
            <tr className="border-b border-subtle">
              <th scope="col" className="py-2 pr-4">Name</th>
              <th scope="col" className="py-2 pr-4">Kind</th>
              <th scope="col" className="py-2 pr-4">Status</th>
              <th scope="col" className="py-2 pr-4">Next step</th>
              <th scope="col" className="py-2 pr-4">Claims</th>
              <th scope="col" className="py-2">Last changed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-subtle">
                <td className="py-2 pr-4">
                  <Link href={`/studio/entities/${r.id}`}>{r.canonical_name}</Link>
                </td>
                <td className="py-2 pr-4">{r.kind === "organisation" ? "Organisation" : "Robot"}</td>
                <td className="py-2 pr-4">{WORKFLOW_STATUS_LABELS[r.status] ?? r.status}</td>
                <td className="py-2 pr-4">{rowNextStep(r)}</td>
                <td className="py-2 pr-4">
                  {r.claim_count}
                  {r.pending_claims > 0 ? ` (${r.pending_claims} waiting for review)` : ""}
                </td>
                <td className="py-2">{r.updated_at.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </StudioChrome>
  );
}
