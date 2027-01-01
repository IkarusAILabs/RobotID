import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { brand } from "@platform/ui";
import { CompanyText } from "../../../components/marketplace/CompanyText";
import { SolutionView } from "../../../components/marketplace/SolutionView";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../components/ui-classes";
import { formatWhen } from "../../../lib/learning/checks";
import { parseListing } from "../../../lib/marketplace/listings";
import { isOpenNow } from "../../../lib/marketplace/open";
import { listingData, scriptJson, short } from "../../../lib/marketplace/seo";
import { imageLinks, loadListings } from "../../../lib/marketplace/session";
import { pageMetadata, siteUrl } from "../../../lib/seo/site";

/** Read once for the page and its title. */
const load = cache((slug: string) => loadListings(`/solutions/${encodeURIComponent(slug)}`, (db) => db.rpc("marketplace_listing", { p_slug: slug })));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const ctx = await load(slug);
  const listing = ctx.kind === "ok" ? parseListing(ctx.data) : null;
  // The name of a listing is not in the title while it is a preview.
  if (!listing || typeof listing === "string" || !(await isOpenNow())) return { title: "Robotics solution", robots: { index: false, follow: false } };
  const { name, summary } = listing.solution.texts;
  return pageMetadata({
    title: `${short(name, 80)}, ${short(listing.company.name, 60)}`,
    description: short(summary) || "A robotics solution, described by the company that offers it.",
    path: `/solutions/${slug}`,
    siteName: brand.productName,
    image: { url: `/solutions/${slug}/card`, alt: `${name}, ${listing.company.name}. Stated by the company, not certified by us.`, width: 1200, height: 630 },
  });
}

/** /solutions/[slug]: the locked copy that a moderator published. */
export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await load(slug);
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
  const [links, open] = await Promise.all([imageLinks(ctx.supabase, solution.images.map((i) => i.path)), isOpenNow()]);
  return (
    <div>
      {open ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(listingData(siteUrl(), slug, listing)) }} /> : null}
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
        <p className="mb-2">
          The company can change price, delivery time and production capacity at any time, without asking us. Each has its date.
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
        commercial={listing.commercial}
        links={links}
      />
      <section aria-labelledby="company-title" className="mt-10">
        <h2 id="company-title" className="mb-4 text-2xl font-semibold">
          The company
        </h2>
        <CompanyText company={company} assurance={listing.assurance} />
      </section>
      <section aria-labelledby="enquire-title" className="mt-10 max-w-prose">
        <h2 id="enquire-title" className="mb-2 text-2xl font-semibold">
          Interested?
        </h2>
        <p>
          <Link href={`/solutions/${slug}/enquire`}>Write to {company.name}</Link> about the problem you want to solve. It replies to you
          by email.
        </p>
      </section>
      <p className="mt-10">
        <Link href={`/solutions?s=${encodeURIComponent(slug)}`}>Compare this with another solution</Link>
      </p>
      <p className="mt-4">
        <Link href={`/solutions/${slug}/report`}>Report this listing</Link> if something in it is unlawful, harmful or wrong.
      </p>
    </div>
  );
}
