import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { brand } from "@platform/ui";
import { ListingCard } from "../../../../components/marketplace/ListingCard";
import { WorkspaceUnavailable } from "../../../../components/marketplace/WorkspaceChrome";
import { parseFound, type Choice, type Found } from "../../../../lib/marketplace/search";
import { isOpenNow } from "../../../../lib/marketplace/open";
import { loadListings } from "../../../../lib/marketplace/session";
import { pageMetadata } from "../../../../lib/seo/site";

const CODE = /^[a-z][a-z0-9_]{1,40}$/;

type Loaded = { kind: "ok"; industry: Choice; found: Found } | { kind: "not_configured" } | { kind: "failed" } | { kind: "busy" };

/** Read once for the page and its title. */
const load = cache(async (code: string): Promise<Loaded> => {
  const known = CODE.test(code);
  const ctx = await loadListings(`/solutions/industries/${encodeURIComponent(code)}`, (db) =>
    db.rpc("search_solutions", { p_query: "", p_filters: known ? { industry: code } : {}, p_page: 1 }),
    { search: true },
  );
  if (ctx.kind !== "ok") return ctx;
  const found = parseFound(ctx.data);
  if (!found) return { kind: "failed" };
  const industry = known ? found.choices.find((c) => c.kind === "industry" && c.code === code) : undefined;
  if (!industry) notFound();
  return { kind: "ok", industry, found };
});

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const loaded = await load(code);
  // Not "noindex": the page is only busy.
  if (loaded.kind === "busy") return { title: "Robotics for an industry" };
  if (loaded.kind !== "ok" || !(await isOpenNow())) return { title: "Robotics for an industry", robots: { index: false, follow: false } };
  const { industry, found } = loaded;
  return {
    ...pageMetadata({
      title: `Robotics solutions: ${industry.name}`,
      description: `${industry.name}: robotics solutions that companies offer, with price, delivery and what has been checked, where they say so.`,
      path: `/solutions/industries/${industry.code}`,
      siteName: brand.productName,
    }),
    // An empty page is of no use in a search result.
    ...(found.total === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

/** /solutions/industries/[code]: what is published for one industry. */
export default async function IndustryPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const loaded = await load(code);
  if (loaded.kind !== "ok") return <WorkspaceUnavailable kind={loaded.kind} title="Robotics for an industry" />;
  const { industry, found } = loaded;
  const search = `/solutions?industry=${industry.code}`;
  return (
    <div>
      <p className="mb-4">
        <Link href="/solutions/industries">All industries</Link>
      </p>
      <h1 className="mb-2 text-3xl font-semibold">{industry.name}</h1>
      <p className="mb-6 max-w-prose text-ink-secondary">
        Solutions that the companies say are for this industry, in alphabetical order. We do not test the products, and nobody can pay
        for a place.
      </p>
      <h2 className="mb-4 text-xl font-semibold">{found.total === 1 ? "1 solution" : `${found.total} solutions`}</h2>
      {found.total === 0 ? <p>None yet.</p> : null}
      <ul className="grid gap-4 md:grid-cols-2" data-testid="industry-listings">
        {found.results.map((l) => (
          <ListingCard key={l.slug} listing={l} />
        ))}
      </ul>
      <p className="mt-6">
        <Link href={search}>{found.pages > 1 ? "See all of them, filter and compare" : "Filter and compare these"}</Link>
      </p>
    </div>
  );
}
