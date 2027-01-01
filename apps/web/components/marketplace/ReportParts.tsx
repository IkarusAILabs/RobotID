import { formatWhen } from "../../lib/learning/checks";
import { REPORT_REASONS, REPORT_STATES, type Report } from "../../lib/marketplace/reports";
import { StudioForm } from "../studio/StudioForm";
import { SelectField, TextArea } from "../studio/fields";
import { card } from "../ui-classes";
import { sendReport } from "../../app/solutions/actions";

/** Reports a listing (slug) or something inside the person's own company (company). */
export function ReportForm({ slug, company }: { slug?: string; company?: string }) {
  return (
    <>
      <p className="mb-4">
        One of our moderators reads it, never one who belongs to the company. They do not see who you are, and we do not
        tell the company that someone reported it. Do not put your name or other people&apos;s details in the text unless
        we need them.
      </p>
      <p className="mb-4">
        If someone is in danger now, call the emergency services first. We do not read reports around the clock.
      </p>
      <StudioForm action={sendReport} submitLabel="Send the report" testId="report-form">
        {slug ? <input type="hidden" name="slug" value={slug} /> : null}
        {company ? <input type="hidden" name="company" value={company} /> : null}
        <SelectField
          id="reason"
          name="reason"
          label="What is wrong"
          options={Object.entries(REPORT_REASONS).map(([value, label]) => ({ value, label }))}
          placeholder="Choose one"
        />
        <TextArea
          id="details"
          name="details"
          label="Describe the problem"
          hint="Say where it is and what is wrong with it. 10 to 2,000 characters."
          rows={6}
        />
      </StudioForm>
    </>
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
            <p className="break-words font-medium">{r.solution ? `${r.solution}, ${r.company}` : `Inside ${r.company}`}</p>
            <p className="text-sm text-ink-secondary">
              {r.reason}. Sent {formatWhen(r.at)}. {REPORT_STATES[r.status] ?? "Answered"}.
            </p>
            {r.answer ? <p className="mt-2 whitespace-pre-line break-words">{r.answer}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
