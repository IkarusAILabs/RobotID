import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { CategoryArt } from "../../components/art/CategoryArt";
import { ProfileExplorer, ProfileList } from "../../components/universe/ProfileExplorer";
import { RobotSearch } from "../../components/universe/RobotSearch";
import { NewRobots, WhatsChanging } from "../../components/universe/WhatsNew";
import { loadCorrections } from "../../lib/corrections";
import { recentUpkeep } from "../../lib/observatory";
import { loadPublishedChanges } from "../../lib/published-changes";
import { loadPublishedProfiles } from "../../lib/published-profiles";
import { toBrowserProfile } from "../../lib/profile/snapshot";
import { HOME_SAFETY_PATH, HOME_SAFETY_QUESTION } from "../../lib/readiness/home-question";
import { pageMetadata } from "../../lib/seo/site";
import { CATEGORIES, profilesInCategory } from "../../lib/universe/categories";
import { newestRobots } from "../../lib/universe/newest";

export const metadata: Metadata = pageMetadata({
  title: "Robotics Universe",
  description:
    "Explore robots by category: humanoids, industrial, healthcare, domestic, personal transporters, agriculture, drones, space, ocean, in-body, research and security. Every published profile shows what a robot can verifiably do, with sources.",
  path: "/universe",
  siteName: brand.productName,
});

/** Static with periodic regeneration (architecture_overview.md §13). */
export const revalidate = 300;

/** S-02 Browse: the category guide and every published evidence profile. */
export default async function UniversePage() {
  const [result, changes, log] = await Promise.all([loadPublishedProfiles(), loadPublishedChanges(), loadCorrections()]);
  const profiles = result.kind === "ok" ? result.profiles : [];
  const fresh = newestRobots(profiles, changes, 3);
  // Shown only when both lists loaded, so a failure never reads as "nothing changed".
  const changing = changes && log.kind === "ok" ? recentUpkeep(changes, log.entries, 4) : [];
  // Search runs in the browser: send it what the cards and filters use, not the sources.
  const browserProfiles = profiles.map(toBrowserProfile);

  return (
    <div>
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow">Know the machines</p>
          <h1 className="ds-title">Robotics Universe</h1>
          <p className="ds-lede">
            Choose a world to explore. Each category explains a kind of robot; each published profile shows what one robot can
            verifiably do, what is only claimed, and when we last checked.
          </p>
          <RobotSearch className="mt-6 max-w-2xl" />
        </div>
      </header>

      {fresh.length > 0 ? (
        <section aria-labelledby="new-title" className="mb-16" data-testid="universe-new">
          <h2 id="new-title" className="ds-title text-2xl">
            New robots
          </h2>
          <p className="mb-4 text-ink-secondary">The robots we added most recently. New here does not always mean newly launched.</p>
          <NewRobots robots={fresh} />
          {changing.length > 0 ? <WhatsChanging entries={changing} testId="universe-changing" /> : null}
        </section>
      ) : null}

      <section aria-labelledby="categories-title" className="mb-16">
        <h2 id="categories-title" className="ds-title text-2xl">
          Categories
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="universe-categories">
          {CATEGORIES.map((c) => {
            const count = profilesInCategory(profiles, c.code).length;
            return (
              <li key={c.code}>
                <article className="ds-card h-full">
                  <CategoryArt code={c.code} />
                  <h3 className="ds-card__title">
                    <Link className="ds-card__link" href={`/universe/category/${c.code}`}>
                      {c.name}
                    </Link>
                  </h3>
                  <p className="ds-card__body">{c.tagline}</p>
                  <p className="ds-card__cta flex flex-wrap gap-2">
                    <span className="ds-tag">
                      {count} published {count === 1 ? "profile" : "profiles"}
                    </span>
                    {c.policy2dOnly ? <span className="ds-tag">2D only, by policy</span> : null}
                  </p>
                </article>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="profiles-title" className="mb-16">
        <h2 id="profiles-title" className="ds-title scroll-mt-20 text-2xl">
          Published robot profiles
        </h2>
        {profiles.length >= 2 ? (
          <p className="mb-4">
            <Link href="/universe/compare">Compare robots side by side</Link>
          </p>
        ) : null}
        <p className="mb-4">
          <Link href="/universe/connections">See how robots connect through their capabilities</Link>
        </p>
        <p className="mb-4">
          <Link href="/observatory">See what changed, and what we have not covered</Link>
        </p>
        <p className="mb-4">
          <Link href={HOME_SAFETY_PATH}>{HOME_SAFETY_QUESTION}</Link>
        </p>

        {result.kind === "not_configured" ? (
          <div className="featured-empty max-w-3xl" data-testid="universe-empty">
            <h3 className="mb-2 text-xl font-semibold">No profiles to show</h3>
            <p className="mb-2">
              This site is not connected to a data source, so there are no published profiles to list. Nothing has been published
              yet in any case.
            </p>
            <p>
              Read <Link href="/methods">how profiles will be labelled</Link>, or <Link href="/explore">explore an illustrative robot</Link>.
            </p>
          </div>
        ) : null}

        {result.kind === "error" ? (
          <div className="featured-empty max-w-3xl">
            <h3 className="mb-2 text-xl font-semibold">We couldn&apos;t load the profiles</h3>
            <p>Please try again later. The rest of the site still works.</p>
          </div>
        ) : null}

        {result.kind === "ok" && profiles.length === 0 ? (
          <div className="featured-empty max-w-3xl" data-testid="universe-empty">
            <h3 className="mb-2 text-xl font-semibold">No profiles published yet</h3>
            <p>Profiles appear here once they have been reviewed and approved by our editors.</p>
          </div>
        ) : null}

        {profiles.length > 0 ? (
          <Suspense fallback={<ProfileList profiles={[...browserProfiles].sort((a, b) => a.name.localeCompare(b.name, "en-GB"))} />}>
            <ProfileExplorer profiles={browserProfiles} />
          </Suspense>
        ) : null}
      </section>

      <section aria-labelledby="explore-title" className="featured-empty mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="explore-title" className="mb-1 text-xl font-semibold">
            See how robots are built
          </h2>
          <p className="text-ink-secondary">
            Rotate, zoom and open the parts of illustrative robots, from a humanoid to a delivery robot, then learn how to judge the claims
            made about each part.
          </p>
        </div>
        <Link href="/explore" className="ds-btn ds-btn--primary">
          Open the 3D explorer
        </Link>
      </section>
    </div>
  );
}
