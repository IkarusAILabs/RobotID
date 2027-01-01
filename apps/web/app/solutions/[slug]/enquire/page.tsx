import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryForm } from "../../../../components/marketplace/EnquiryParts";
import { WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../../components/ui-classes";
import { getSessionContext } from "../../../../lib/auth/session";
import { parseListing } from "../../../../lib/marketplace/listings";
import { loadListings } from "../../../../lib/marketplace/session";

export const metadata: Metadata = { title: "Write to the company", robots: { index: false, follow: false } };

/** /solutions/[slug]/enquire: a signed-in buyer writes to the company of one listing (ADR-028). */
export default async function EnquirePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await loadListings(`/solutions/${encodeURIComponent(slug)}/enquire`, (db) => db.rpc("marketplace_listing", { p_slug: slug }), { account: true });
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Write to the company" />;
  const listing = parseListing(ctx.data);
  if (listing === "none") notFound();
  if (!listing) return <WorkspaceUnavailable kind="failed" title="Write to the company" />;
  const session = await getSessionContext();
  return (
    <div className="max-w-prose">
      <p className="mb-4">
        <Link href={`/solutions/${slug}`}>Back to the listing</Link>
      </p>
      <h1 className="mb-4 text-3xl font-semibold">Write to the company</h1>
      {listing === "withdrawn" ? (
        <p>This listing is no longer available, so you cannot write to the company about it.</p>
      ) : (
        <>
          <p className="mb-4 break-words font-medium">
            {listing.solution.texts.name}, {listing.company.name}
          </p>
          <div className={notice}>
            <p className="mb-2">
              We pass on what you write and nothing more. We do not check it, take part in what you agree, or handle money. Sending
              this orders nothing.
            </p>
            <p className="mb-2">
              The company finds it in its workspace on this site. We do not email it yet, so a reply can take a while.
            </p>
            <p className="mb-2">
              Leave out what the company does not need, such as other people&apos;s details and trade secrets.
            </p>
            <p>
              You can read what you sent and take it back under <Link href="/profile/enquiries">your enquiries</Link>.
            </p>
          </div>
          <EnquiryForm slug={slug} company={listing.company.name} email={session.kind === "signed_in" ? session.email : null} />
        </>
      )}
    </div>
  );
}
