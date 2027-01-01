import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MyReports, ReportForm } from "../../../../components/marketplace/ReportParts";
import { WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../../components/ui-classes";
import { parseListing } from "../../../../lib/marketplace/listings";
import { loadListings, loadMyReports } from "../../../../lib/marketplace/session";

export const metadata: Metadata = { title: "Report a listing", robots: { index: false, follow: false } };

/** /solutions/[slug]/report: tells us that something is wrong with a listing (ADR-023). */
export default async function ReportListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const ctx = await loadListings(`/solutions/${encodeURIComponent(slug)}/report`, (db) => db.rpc("marketplace_listing", { p_slug: slug }), { account: true });
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Report a listing" />;
  const listing = parseListing(ctx.data);
  if (listing === "none") notFound();
  if (!listing) return <WorkspaceUnavailable kind="failed" title="Report a listing" />;
  const reports = await loadMyReports(ctx.supabase);
  const sent = query.done === "sent";
  return (
    <div className="max-w-prose">
      <p className="mb-4">
        <Link href={`/solutions/${slug}`}>Back to the listing</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">Report a listing</h1>
      {sent ? (
        <p role="status" className={notice} data-testid="report-sent">
          Thank you. We have your report.
        </p>
      ) : listing === "withdrawn" ? (
        <p>This listing is no longer available, so there is nothing to report.</p>
      ) : (
        <>
          <p className="mb-4 break-words font-medium">
            {listing.solution.texts.name}, {listing.company.name}
          </p>
          <ReportForm slug={slug} />
        </>
      )}
      {reports.length > 0 ? <MyReports reports={reports} /> : null}
    </div>
  );
}
