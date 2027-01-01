import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyText } from "../../../components/marketplace/CompanyText";
import { SolutionView } from "../../../components/marketplace/SolutionView";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../components/ui-classes";
import { formatWhen } from "../../../lib/learning/checks";
import { parseListing } from "../../../lib/marketplace/listings";
import { imageLinks, loadListings } from "../../../lib/marketplace/session";

// The name of a listing is not in the title while it is a preview.
export const metadata: Metadata = { title: "Robotics solution", robots: { index: false, follow: false } };

/** What buyers need and we do not ask companies for yet. Shown, so that nobody takes silence for an answer. */
const NOT_ASKED = [
  "Openness of software and hardware",
  "Price, smallest order and delivery time",
  "Production capacity",
  "Warranty and support",
];

/** /solutions/[slug]: the locked copy that a moderator published. */
export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await loadListings(`/solutions/${encodeURIComponent(slug)}`, (db) => db.rpc("marketplace_listing", { p_slug: slug }));
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Robotics solution" />;
  const listing = parseListing(ctx.data);
  if (listing === "none") notFound();
  if (!listing) return <WorkspaceUnavailable kind="failed" title="Robotics solution" />;
  const back = (
    <p className="mb-4">
      <Link href="/solutions">All solutions</Link>
    </p>
  );
  if (listing === "withdrawn") {
    return (
      <div className="max-w-prose" data-testid="listing-withdrawn">
        {back}
        <h1 className="mb-4 text-3xl font-semibold">This listing is no longer available</h1>
        <p>A solution was listed here. The listing has been withdrawn.</p>
      </div>
    );
  }
  const { solution, company, check } = listing;
  const links = await imageLinks(ctx.supabase, solution.images.map((i) => i.path));
  return (
    <div>
      {back}
      <h1 className="mb-2 break-words text-3xl font-semibold">{solution.texts.name}</h1>
      <p className="mb-4 text-ink-secondary">
        {company.name} · version {listing.version} of this listing, published {formatWhen(listing.publishedAt)}
      </p>
      <div className={`${notice} max-w-prose`} data-testid="listing-status">
        <p className="mb-2">
          <strong>Everything on this page is stated by the company.</strong> We have checked that the required parts are
          filled in and that it is understandable. We have not tested the product or confirmed what it can do.
        </p>
        <p className="mb-2">
          For standards and cybersecurity, a label says how far we have checked a document. It is not a certificate from us.{" "}
          <Link href="/trust">What the labels mean</Link>
        </p>
        <p>
          {check
            ? `We found the company in this register on ${formatWhen(check.at)}: ${check.register}.`
            : "We have no current check of this company in a register."}
        </p>
      </div>
      <h2 className="mb-4 text-2xl font-semibold">The solution</h2>
      <SolutionView
        document={solution}
        topics={listing.topics}
        securityTopics={listing.securityTopics}
        assurance={listing.assurance}
        links={links}
      />
      <section aria-labelledby="missing-title" className="mt-10 max-w-prose" data-testid="listing-not-asked">
        <h2 id="missing-title" className="mb-2 text-2xl font-semibold">
          What this page does not tell you
        </h2>
        <p className="mb-2">We do not ask companies about these yet. That they are missing says nothing about this product. Ask the company.</p>
        <ul className="list-disc pl-5">
          {NOT_ASKED.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="company-title" className="mt-10">
        <h2 id="company-title" className="mb-4 text-2xl font-semibold">
          The company
        </h2>
        <CompanyText company={company} assurance={listing.assurance} />
      </section>
      <p className="mt-10">
        <Link href={`/solutions/${slug}/report`}>Report this listing</Link> if something in it is unlawful, harmful or wrong.
      </p>
    </div>
  );
}
