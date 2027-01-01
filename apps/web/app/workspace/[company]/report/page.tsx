import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MyReports, ReportForm } from "../../../../components/marketplace/ReportParts";
import { WorkspaceChrome, WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../../components/ui-classes";
import { loadMyReports, requireWorkspace } from "../../../../lib/marketplace/session";

export const metadata: Metadata = { title: "Report a problem", robots: { index: false, follow: false } };

/** /workspace/[company]/report: a member reports something inside their own company (ADR-023). */
export default async function ReportCompanyPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { company: id } = await params;
  const query = await searchParams;
  const ctx = await requireWorkspace(`/workspace/${encodeURIComponent(id)}/report`);
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Report a problem" />;
  const link = ctx.workspace.companies.find((c) => c.id === id && c.active);
  if (!link) notFound();
  const reports = await loadMyReports(ctx.supabase);
  return (
    <WorkspaceChrome email={ctx.email} companies={ctx.workspace.companies} company={link} page="report">
      <div className="max-w-prose">
        <h1 className="mb-4 text-3xl font-semibold">Report a problem</h1>
        {query.done === "sent" ? (
          <p role="status" className={notice} data-testid="report-sent">
            Thank you. We have your report.
          </p>
        ) : (
          <>
            <p className="mb-4">
              For something in the workspace of {link.name} that should not be there, such as a text or an image. Our staff
              cannot open drafts, so describe it well enough to understand without seeing it.
            </p>
            <ReportForm company={link.id} />
          </>
        )}
        {reports.length > 0 ? <MyReports reports={reports} /> : null}
      </div>
    </WorkspaceChrome>
  );
}
