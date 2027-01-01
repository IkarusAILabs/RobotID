import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryFacts } from "../../../../../components/marketplace/EnquiryParts";
import { StudioChrome, StudioNotConfigured } from "../../../../../components/studio/StudioChrome";
import { notice } from "../../../../../components/ui-classes";
import { isUuid } from "../../../../../lib/auth/cookies";
import { requireStudio } from "../../../../../lib/auth/studio";
import { formatWhen } from "../../../../../lib/learning/checks";
import { parseEnquiry, type Enquiry } from "../../../../../lib/marketplace/enquiries";

export const metadata: Metadata = { title: "Reported enquiry · Studio", robots: { index: false, follow: false } };

/** /studio/marketplace/enquiry/[report]: a moderator reads an enquiry that its company reported. Logged each time. */
export default async function ReportedEnquiryPage({ params }: { params: Promise<{ report: string }> }) {
  const { report } = await params;
  const ctx = await requireStudio(`/studio/marketplace/enquiry/${encodeURIComponent(report)}`);
  if (ctx.kind === "not_configured") return <StudioNotConfigured title="Reported enquiry" />;
  if (!isUuid(report)) notFound();
  let enquiry: Enquiry | null = null;
  let gone = false;
  try {
    const { data, error } = await ctx.supabase.rpc("studio_enquiry", { p_report_id: report });
    gone = error?.code === "42501" || error?.code === "P0002";
    enquiry = error ? null : parseEnquiry(data);
  } catch {
    enquiry = null;
  }
  if (gone) notFound();
  return (
    <StudioChrome role={ctx.role} admin={ctx.admin} email={ctx.email} current="/studio/marketplace">
      <p className="mb-4">
        <Link href="/studio/marketplace">Back to the reports, to answer</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">Reported enquiry</h1>
      {!enquiry ? (
        <p role="alert">This page could not be loaded. Reload it to try again.</p>
      ) : (
        <>
          <p className={`${notice} max-w-prose`}>
            {enquiry.company} received this and reported it. You can read it until the report is answered, and it is logged that you
            did. Do not copy it or write to the buyer.
          </p>
          <p className="mb-6">
            About {enquiry.solution}, sent {formatWhen(enquiry.at)}.
          </p>
          <EnquiryFacts enquiry={enquiry} />
        </>
      )}
    </StudioChrome>
  );
}
