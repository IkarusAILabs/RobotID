import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { CompareTable } from "../../../components/marketplace/CompareTable";
import { WorkspaceUnavailable } from "../../../components/marketplace/WorkspaceChrome";
import { notice } from "../../../components/ui-classes";
import { compareListings } from "../../../lib/marketplace/compare";
import { isOpenNow } from "../../../lib/marketplace/open";
import { parseListing, type PublishedListing } from "../../../lib/marketplace/listings";
import { chosen, COMPARE_MAX, parseSearch, searchHref, type Params } from "../../../lib/marketplace/search";
import { closedMetadata, loadListings } from "../../../lib/marketplace/session";
import { pageMetadata } from "../../../lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  const title = "Compare solutions";
  if (!(await isOpenNow())) return closedMetadata(title);
  return {
    ...pageMetadata({
      title,
      description: "Up to three robotics solutions side by side, as the companies that offer them describe them.",
      path: "/solutions/compare",
      siteName: brand.productName,
    }),
    // Search engines get the listings, not every possible comparison.
    alternates: {},
    robots: { index: false, follow: true },
  };
}

/** /solutions/compare?s=…&s=…: up to three published listings side by side. No scores and no winner. */
export default async function CompareSolutionsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const asked = chosen(await searchParams);
  const slugs = asked.slice(0, COMPARE_MAX);
  const address = (list: string[]) => `/solutions/compare${list.length > 0 ? `?${new URLSearchParams(list.map((s) => ["s", s])).toString()}` : ""}`;
  // Also without a choice: whoever may not read listings gets no page here either.
  const ctx = await loadListings(address(slugs), async (db) => {
    const answers = await Promise.all((slugs.length > 0 ? slugs : ["-"]).map((slug) => db.rpc("marketplace_listing", { p_slug: slug })));
    return { data: answers.map((a) => a.data), error: answers.find((a) => a.error)?.error ?? null };
  });
  if (ctx.kind !== "ok" || !Array.isArray(ctx.data)) {
    return <WorkspaceUnavailable kind={ctx.kind === "not_configured" ? "not_configured" : "failed"} title="Compare solutions" />;
  }
  const answers = slugs.map((slug, i) => ({ slug, listing: parseListing((ctx.data as unknown[])[i]) }));
  if (answers.some((a) => a.listing === null)) return <WorkspaceUnavailable kind="failed" title="Compare solutions" />;
  const shown = answers.filter((a): a is { slug: string; listing: PublishedListing } => typeof a.listing === "object" && a.listing !== null);
  const left = shown.map((a) => a.slug);
  const more = searchHref({ ...parseSearch({}).form, s: left });
  return (
    <div>
      <p className="mb-4">
        <Link href="/solutions">All solutions</Link>
      </p>
      <h1 className="mb-2 text-3xl font-semibold">Compare solutions</h1>
      <p className="mb-4 max-w-prose text-ink-secondary">
        Everything here is stated by the companies. We have not tested the products. Nothing is added up, and nothing wins.{" "}
        <Link href="/trust">What the labels mean</Link>
      </p>
      {asked.length > COMPARE_MAX ? (
        <p className={`${notice} max-w-prose`} data-testid="compare-too-many">
          You chose {asked.length}. We show the first three, so that the table stays readable.
        </p>
      ) : null}
      {shown.length < slugs.length ? (
        <p className={`${notice} max-w-prose`} data-testid="compare-gone">
          {slugs.length - shown.length === 1 ? "One of the solutions you chose is" : "Some of the solutions you chose are"} no longer listed.
        </p>
      ) : null}
      {shown.length < 2 ? (
        <p data-testid="compare-few">
          {shown.length === 1 ? `You have chosen ${shown[0]!.listing.solution.texts.name}. ` : "You have not chosen any solutions. "}
          <Link href={more}>{shown.length === 1 ? "Choose another one" : "Choose two or three"}</Link>
        </p>
      ) : (
        <>
          <ul className="mb-6 flex flex-wrap gap-x-6 gap-y-2">
            {shown.map((a) => (
              <li key={a.slug}>
                <Link href={address(left.filter((s) => s !== a.slug))}>Remove {a.listing.solution.texts.name}</Link>
              </li>
            ))}
            {shown.length < COMPARE_MAX ? (
              <li>
                <Link href={more}>Add another one</Link>
              </li>
            ) : null}
          </ul>
          <CompareTable
            sections={compareListings(shown.map((a) => a.listing))}
            columns={shown.map((a) => ({ slug: a.slug, name: a.listing.solution.texts.name }))}
          />
        </>
      )}
    </div>
  );
}
