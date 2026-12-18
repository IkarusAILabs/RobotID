import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { CompareBody, CompareView } from "../../../components/universe/CompareView";
import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { toBrowserProfile } from "../../../lib/profile/snapshot";
import { pageMetadata } from "../../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "Compare robots",
  description:
    "Compare two or three published robot profiles side by side, fact by fact, with the evidence for each value. No scores.",
  path: "/universe/compare",
  siteName: brand.productName,
});

/** Static; the choice of robots lives in the query string and is read in the browser. */
export const revalidate = 300;

export default async function ComparePage() {
  const result = await loadPublishedProfiles();
  // Compare shows values and evidence classes, never source quotes: send no sources.
  const profiles = result.kind === "ok" ? result.profiles.map(toBrowserProfile) : [];
  return (
    <div>
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="crumbs text-sm">
            <Link href="/universe">Robotics Universe</Link> / Compare
          </p>
          <p className="ds-eyebrow">Side by side</p>
          <h1 className="ds-title">Compare robots</h1>
          <p className="ds-lede">
            Put two or three published robots next to each other and read what each profile records,
            with the evidence for every value. Nothing is added up, and nothing wins.
          </p>
        </div>
      </header>
      {profiles.length < 2 ? (
        <p className="featured-empty max-w-3xl" data-testid="compare-unavailable">
          {result.kind === "error"
            ? "We couldn't load the profiles. Please try again later."
            : "Comparing needs at least two published profiles, and there are not enough yet."}
        </p>
      ) : (
        <Suspense fallback={<CompareBody profiles={profiles} slugs={[]} />}>
          <CompareView profiles={profiles} />
        </Suspense>
      )}
    </div>
  );
}
