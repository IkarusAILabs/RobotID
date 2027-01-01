import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { card, notice } from "../../../../components/ui-classes";
import { formatWhen } from "../../../../lib/learning/checks";
import { countryName } from "../../../../lib/marketplace/countries";
import { ENQUIRY_STATES, parseEnquiryList, type EnquiryList } from "../../../../lib/marketplace/enquiries";
import { requireWorkspace } from "../../../../lib/marketplace/session";

export const metadata: Metadata = { title: "Enquiries", robots: { index: false, follow: false } };

const DONE: Record<string, string> = { reported: "Thank you. We have your report. Our answer will appear under Report a problem." };

/** /workspace/[company]/enquiries: what buyers wrote. For owners and admins; for a contributor it does not exist. */
export default async function EnquiriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(`/workspace/${encodeURIComponent(id)}/enquiries`);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Enquiries" />;
  const link = ctx.workspace.companies.find((c) => c.id === id && c.active && c.role !== "contributor");
  if (!link) notFound();
  const page = typeof query.page === "string" && /^[1-9]\d{0,2}$/.test(query.page) ? Number(query.page) : 1;
  let list: EnquiryList | null = null;
  try {
    const { data, error } = await ctx.supabase.rpc("company_enquiries", { p_company_id: id, p_page: page });
    list = error ? null : parseEnquiryList(data);
  } catch {
    list = null;
  }
  if (!list) return <WorkspaceUnavailable kind="failed" title="Enquiries" />;
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;
  const path = `/workspace/${id}/enquiries`;
  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={link} page="enquiries">
      <div className="max-w-prose">
        <h1 className="mb-2 text-3xl font-semibold">Enquiries{list.total > 0 ? ` (${list.total})` : ""}</h1>
        <p className="mb-6 text-ink-secondary">
          From buyers who agreed that {link.name} gets what they wrote. Use it to reply to them about their enquiry, and for nothing
          else. Owners and admins see this page; contributors do not. We do not send you an email when a new one arrives, so look here
          regularly.
        </p>
        {done ? (
          <p role="status" className={notice} data-testid="enquiries-done">
            {done}
          </p>
        ) : null}
        {list.items.length === 0 ? (
          <p>{list.total > 0 ? <Link href={path}>There is nothing on this page. Go to the first one</Link> : "None yet."}</p>
        ) : null}
        <ul className="grid gap-4" data-testid="enquiries">
          {list.items.map((e) => (
            <li key={e.id} className={card}>
              <h2 className="break-words text-xl font-semibold">
                <Link href={`${path}/${e.id}`}>
                  {e.contactName} about {e.solution}
                </Link>
              </h2>
              <p className="break-words">{[e.organisation, e.countryCode ? countryName(e.countryCode) : ""].filter(Boolean).join(", ")}</p>
              <p className="text-sm text-ink-secondary">
                Sent {formatWhen(e.at)}. {ENQUIRY_STATES[e.status]?.company}.
              </p>
            </li>
          ))}
        </ul>
        {list.pages > 1 ? (
          <nav aria-label="Pages" className="mt-6 flex gap-4">
            {list.page > 1 ? <Link href={`${path}?page=${list.page - 1}`}>Newer</Link> : null}
            <span>
              Page {list.page} of {list.pages}
            </span>
            {list.page < list.pages ? <Link href={`${path}?page=${list.page + 1}`}>Older</Link> : null}
          </nav>
        ) : null}
      </div>
    </WorkspaceChrome>
  );
}
