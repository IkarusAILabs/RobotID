import { REPORT_REASONS, REPORT_STATES, reportSubject, type Report } from "../../lib/marketplace/reports";
import { SelectField, TextArea } from "../studio/fields";

/** What everybody who reports is asked, with an account or without. */
export function ReportFields() {
  return (
    <>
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
    </>
  );
}

/** One report, with our answer. "sent": when, in words. The code for that is too large for the browser. */
export function ReportState({ report: r, sent }: { report: Report; sent: string }) {
  return (
    <>
      <p className="break-words font-medium">{reportSubject(r)}</p>
      <p className="text-sm text-ink-secondary">
        {r.reason}. Sent {sent}. {REPORT_STATES[r.status] ?? "Answered"}.
      </p>
      {r.answer ? <p className="mt-2 whitespace-pre-line break-words">{r.answer}</p> : null}
    </>
  );
}
