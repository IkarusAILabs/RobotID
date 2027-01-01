import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmAction } from "../../../components/marketplace/ConfirmAction";
import { EnquiryFacts } from "../../../components/marketplace/EnquiryParts";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { card, notice } from "../../../components/ui-classes";
import { formatWhen } from "../../../lib/learning/checks";
import { ENQUIRY_STATES, parseMyEnquiries } from "../../../lib/marketplace/enquiries";
import { loadListings } from "../../../lib/marketplace/session";
import { withdrawEnquiry } from "../../solutions/actions";

export const metadata: Metadata = { title: "Your enquiries", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  sent: "Sent. The company finds it in its workspace here. We do not email it yet, so a reply can take a while.",
  "taken-back": "Taken back. The company cannot open it here any more.",
};

/** /profile/enquiries: what a buyer has sent to companies, and taking it back (ADR-028). */
export default async function MyEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await loadListings("/profile/enquiries", (db) => db.rpc("my_enquiries"), { account: true });
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Your enquiries" />;
  const enquiries = parseMyEnquiries(ctx.data);
  if (!enquiries) return <WorkspaceUnavailable kind="failed" title="Your enquiries" />;
  const done = typeof query.done === "string" ? DONE[query.done] : undefined;
  return (
    <div className="max-w-prose">
      <p className="mb-4">
        <Link href="/profile">Your profile</Link>
      </p>
      <h1 className="mb-2 text-3xl font-semibold">Your enquiries</h1>
      <p className="mb-6 text-ink-secondary">
        What you have written to companies. They reply to your email address, not here. If you take one back, or delete your account,
        it goes from the company&apos;s page here. What the company has copied stays with the company.
      </p>
      {done ? (
        <p role="status" className={notice} data-testid="enquiries-done">
          {done}
        </p>
      ) : null}
      {enquiries.length === 0 ? <p>You have sent none.</p> : null}
      <ul className="grid gap-4" data-testid="my-enquiries">
        {enquiries.map((e) => (
          <li key={e.id} className={card}>
            <h2 className="break-words text-xl font-semibold">
              {e.solution}, {e.company}
            </h2>
            <p className="mb-3 text-sm text-ink-secondary">
              Sent {formatWhen(e.at)}. {ENQUIRY_STATES[e.status]?.buyer}.{" "}
              {e.slug ? <Link href={`/solutions/${encodeURIComponent(e.slug)}`}>Open the listing</Link> : null}
            </p>
            <details className="mb-3">
              <summary className="cursor-pointer py-2">What you wrote</summary>
              <EnquiryFacts enquiry={e} />
            </details>
            <ConfirmAction
              action={withdrawEnquiry}
              title="Take this enquiry back?"
              body="The company cannot open it any more, but it may have read or copied it already. What you wrote is deleted here at once. If the company has reported it to us, it is deleted when we have answered."
              confirmLabel="Yes, take it back"
              submitLabel={`Take back the enquiry about ${e.solution}`}
            >
              <input type="hidden" name="enquiry" value={e.id} />
            </ConfirmAction>
          </li>
        ))}
      </ul>
    </div>
  );
}
