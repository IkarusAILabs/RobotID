import { formatWhen } from "../../lib/learning/checks";
import type { Report } from "../../lib/marketplace/reports";
import { StudioForm } from "../studio/StudioForm";
import { card } from "../ui-classes";
import { sendReport } from "../../app/solutions/actions";
import { ReportFields, ReportState } from "./ReportFields";
import { VisitorReportForm } from "./VisitorReports";

/** Reports a listing (slug) or something inside the person's own company (company). */
export function ReportForm({ slug, company }: { slug?: string; company?: string }) {
  return (
    <>
      <p className="mb-4">
        One of our moderators reads it, never one who belongs to the company. They do not see who you are, and we do not
        tell the company that someone reported it. Do not put your name or other people&apos;s details in the text unless
        we need them.
      </p>
      <Danger />
      <StudioForm action={sendReport} submitLabel="Send the report" testId="report-form">
        {slug ? <input type="hidden" name="slug" value={slug} /> : null}
        {company ? <input type="hidden" name="company" value={company} /> : null}
        <ReportFields />
      </StudioForm>
    </>
  );
}

/** The same for somebody without an account, who gets a number to read the answer with (ADR-030). */
export function ReportWithoutAccount({ slug }: { slug: string }) {
  return (
    <>
      <p className="mb-4">
        One of our moderators reads it. We do not ask who you are, and we do not tell the company that someone reported it. Do not put
        your name or other people&apos;s details in the text unless we need them. You get a number with which you can read our answer.
      </p>
      <Danger />
      <VisitorReportForm slug={slug} />
    </>
  );
}

function Danger() {
  return (
    <p className="mb-4">
      If someone is in danger now, call the emergency services first. We do not read reports around the clock.
    </p>
  );
}

/** What a person has reported, with our answers. */
export function MyReports({ reports }: { reports: readonly Report[] }) {
  return (
    <section aria-labelledby="my-reports-title" className="mt-10 max-w-prose" data-testid="my-reports">
      <h2 id="my-reports-title" className="mb-2 text-2xl font-semibold">
        Your reports
      </h2>
      <p className="mb-4">We answer here. The site does not write to you.</p>
      <ul className="grid gap-4">
        {reports.map((r) => (
          <li key={r.id} className={card}>
            <ReportState report={r} sent={formatWhen(r.at)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
