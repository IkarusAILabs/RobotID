import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryFacts } from "../../../../../components/marketplace/EnquiryParts";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../components/studio/StudioForm";
import { SelectField, TextArea } from "../../../../../components/studio/fields";
import { notice, secondaryButton } from "../../../../../components/ui-classes";
import { isUuid } from "../../../../../lib/auth/cookies";
import { formatWhen } from "../../../../../lib/learning/checks";
import { ENQUIRY_STATES, parseReceived, type ReceivedEnquiry } from "../../../../../lib/marketplace/enquiries";
import { REPORT_REASONS } from "../../../../../lib/marketplace/reports";
import { requireWorkspace } from "../../../../../lib/marketplace/session";
import { reportEnquiry, saveEnquiryState } from "../actions";

export const metadata: Metadata = { title: "Enquiry", robots: { index: false, follow: false } };

/** /workspace/[company]/enquiries/[enquiry]: one enquiry, what became of it, and reporting it. */
export default async function EnquiryPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; enquiry: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id, enquiry } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(`/workspace/${encodeURIComponent(id)}/enquiries/${encodeURIComponent(enquiry)}`);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Enquiry" />;
  const link = ctx.workspace.companies.find((c) => c.id === id && c.active && c.role !== "contributor");
  if (!link || !isUuid(enquiry)) notFound();
  let item: ReceivedEnquiry | null = null;
  let refused = false;
  try {
    const { data, error } = await ctx.supabase.rpc("company_enquiry", { p_enquiry_id: enquiry });
    refused = error?.code === "42501";
    item = error ? null : parseReceived(data);
  } catch {
    item = null;
  }
  if (refused || (item && item.companyId !== id)) notFound();
  if (!item) return <WorkspaceUnavailable kind="failed" title="Enquiry" />;
  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={link} page="enquiries">
      <div className="max-w-prose">
        <p className="mb-4">
          <Link href={`/workspace/${id}/enquiries`}>All enquiries</Link>
        </p>
        <h1 className="mb-2 break-words text-3xl font-semibold">Enquiry about {item.solution}</h1>
        <p className="mb-6 text-ink-secondary">Sent {formatWhen(item.at)}. We have not checked what it says or who wrote it.</p>
        {query.done === "state" ? (
          <p role="status" className={notice} data-testid="enquiry-done">
            Saved.
          </p>
        ) : null}
        <p className="mb-6">
          Reply from your own email to{" "}
          <a href={`mailto:${encodeURIComponent(item.contactEmail).replace("%40", "@")}`} className="break-all" data-testid="enquiry-address">
            {item.contactEmail}
          </a>
          . There are no messages on this site.
        </p>
        <EnquiryFacts enquiry={item} />

        <section aria-labelledby="state-title" className="mt-10">
          <h2 id="state-title" className="mb-2 text-2xl font-semibold">
            What became of it
          </h2>
          <p className="mb-4">The buyer sees this.</p>
          <StudioForm key={item.status} action={saveEnquiryState} submitLabel="Save" testId="enquiry-state">
            <input type="hidden" name="company" value={id} />
            <input type="hidden" name="enquiry" value={item.id} />
            <input type="hidden" name="from" value={item.status} />
            <SelectField
              id="state"
              name="state"
              label="State"
              defaultValue={item.status}
              options={Object.entries(ENQUIRY_STATES).map(([value, s]) => ({ value, label: s.company }))}
            />
          </StudioForm>
        </section>

        <section aria-labelledby="report-title" className="mt-10">
          <h2 id="report-title" className="mb-2 text-2xl font-semibold">
            Report this enquiry
          </h2>
          {item.reported ? (
            <p data-testid="enquiry-reported">Your company has reported it. The person who did finds our answer under Report a problem.</p>
          ) : (
            <details>
              <summary className="cursor-pointer py-2">If it is abusive, unlawful or unwanted advertising</summary>
              <p className="my-4">
                Our staff cannot read enquiries. If you report this one, a moderator can read it, without the email address, until we
                have answered. We do not tell the buyer.
              </p>
              <StudioForm action={reportEnquiry} submitLabel="Send the report" submitClassName={secondaryButton} testId="report-enquiry">
                <input type="hidden" name="company" value={id} />
                <input type="hidden" name="enquiry" value={item.id} />
                <SelectField
                  id="reason"
                  name="reason"
                  label="What is wrong"
                  options={Object.entries(REPORT_REASONS).map(([value, label]) => ({ value, label }))}
                  placeholder="Choose one"
                />
                <TextArea id="details" name="details" label="Describe the problem" hint="10 to 2,000 characters." />
              </StudioForm>
            </details>
          )}
        </section>
      </div>
    </WorkspaceChrome>
  );
}
