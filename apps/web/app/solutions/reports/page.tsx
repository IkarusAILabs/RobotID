import type { Metadata } from "next";
import Link from "next/link";
import { VisitorAnswerForm } from "../../../components/marketplace/VisitorReports";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { isOpenNow } from "../../../lib/marketplace/open";
import { closedMetadata, loadListings } from "../../../lib/marketplace/session";

const TITLE = "Our answer to your report";

export async function generateMetadata(): Promise<Metadata> {
  return (await isOpenNow()) ? { title: TITLE, robots: { index: false, follow: true } } : closedMetadata(TITLE);
}

/** /solutions/reports: somebody who reported a listing without an account reads our answer (ADR-030). */
export default async function VisitorAnswerPage() {
  // No listing is needed. Whoever may not read listings gets no page here either.
  const ctx = await loadListings("/solutions/reports", (db) => db.rpc("marketplace_listing", { p_slug: "-" }));
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title={TITLE} />;
  return (
    <div className="max-w-prose">
      <p className="mb-4">
        <Link href="/solutions">All solutions</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">{TITLE}</h1>
      <p className="mb-4">
        This is for reports that were sent without an account. If you were signed in when you sent yours, our answer is at the end of
        the page <Link href={ctx.signedIn ? "/solutions" : "/auth/sign-in?next=%2Fsolutions"}>Robotics solutions</Link>
        {ctx.signedIn ? "." : ", once you have signed in."}
      </p>
      <VisitorAnswerForm />
      <p className="mt-6 text-sm text-ink-secondary">
        If you have lost the number, we cannot find your report for you, but a moderator still reads it. You can also send another one.
      </p>
    </div>
  );
}
