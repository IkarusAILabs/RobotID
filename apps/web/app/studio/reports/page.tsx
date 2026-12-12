import type { Metadata } from "next";
import Link from "next/link";
import { StudioChrome, StudioNotConfigured } from "../../../components/studio/StudioChrome";
import { StudioForm } from "../../../components/studio/StudioForm";
import { TextField } from "../../../components/studio/fields";
import { card, notice, secondaryButton } from "../../../components/ui-classes";
import { requireStudio } from "../../../lib/auth/studio";
import { REPORT_STATUS_LABELS, parseErrorReports, type StudioErrorReport } from "../../../lib/studio/reports";
import { setReportStatus } from "./actions";

export const metadata: Metadata = { title: "Error reports · Studio", robots: { index: false, follow: false } };

/** Error reports from readers (DL38). Private to editors; reporters are never identified here. */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const ctx = await requireStudio("/studio/reports");
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Error reports" />;
  const { done } = await searchParams;
  const { data, error } = await ctx.supabase.rpc("studio_error_reports");
  const reports = parseErrorReports(data);
  const open = reports.filter((r) => r.status === "new" || r.status === "triaged");
  const closed = reports.filter((r) => r.status === "actioned" || r.status === "declined");

  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/reports">
      <h1 className="mb-2 text-3xl font-semibold">Error reports</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Reports from readers. They are private: never quote them publicly or try to identify who sent them. Check
        each one against the sources. If a published profile was wrong, open it, use “Update this profile” with a
        public correction, and publish the corrected version.
      </p>
      {done === "updated" ? (
        <p role="status" className={notice}>
          Report updated.
        </p>
      ) : null}
      {error ? <p className={notice}>The reports could not be loaded. Reload the page to try again.</p> : null}

      <section aria-labelledby="open-reports" className="mb-10">
        <h2 id="open-reports" className="mb-4 text-2xl font-semibold">
          Open ({open.length})
        </h2>
        {open.length === 0 ? <p>No open reports.</p> : null}
        <ul className="grid gap-4">
          {open.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="closed-reports" className="mb-10">
        <h2 id="closed-reports" className="mb-4 text-2xl font-semibold">
          Closed ({closed.length})
        </h2>
        {closed.length === 0 ? <p>No closed reports yet.</p> : null}
        <ul className="grid gap-4">
          {closed.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
        </ul>
      </section>
    </StudioChrome>
  );
}

function ReportCard({ report: r }: { report: StudioErrorReport }) {
  const closed = r.status === "actioned" || r.status === "declined";
  return (
    <li className={card} data-testid="error-report">
      <h3 className="text-lg font-semibold">
        {r.entity_name && r.entity_id ? (
          <Link href={`/studio/entities/${r.entity_id}`}>{r.entity_name}</Link>
        ) : (
          "The site"
        )}
        {r.page_path ? <span className="font-normal"> · {r.page_path}</span> : null}
      </h3>
      <p className="mb-2 text-sm text-ink-secondary">
        Received {r.created_at.slice(0, 10)} · {r.signed_in ? "from a signed-in reader" : "anonymous"} · Status:{" "}
        <strong data-testid="report-status">{REPORT_STATUS_LABELS[r.status] ?? r.status}</strong>
      </p>
      <blockquote className="mb-2 whitespace-pre-wrap border-l-4 border-subtle pl-3">{r.body}</blockquote>
      {r.handled_note ? (
        <p className="text-sm">
          Editor&apos;s note{r.handled_at ? ` (${r.handled_at.slice(0, 10)})` : ""}: {r.handled_note}
        </p>
      ) : null}
      {!closed ? (
        <StudioForm action={setReportStatus} submitLabel="Done" submitName="status" submitValue="actioned"
          className="mt-2 max-w-2xl" testId="report-triage"
          extraButtons={
            <>
              <button type="submit" name="status" value="declined" className={secondaryButton}>
                No change needed
              </button>
              {r.status === "new" ? (
                <button type="submit" name="status" value="triaged" className={secondaryButton}>
                  Mark as being looked at
                </button>
              ) : null}
            </>
          }>
          <input type="hidden" name="reportId" value={r.id} />
          <TextField id={`report-note-${r.id}`} name="note" label="What was done (needed for Done or No change needed)"
            hint="For editors only, e.g. “Corrected in version 2” or “The source confirms the figure”." />
        </StudioForm>
      ) : null}
    </li>
  );
}
