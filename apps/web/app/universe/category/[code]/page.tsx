import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@platform/ui";
import { CategoryArt } from "../../../../components/art/CategoryArt";
import { ProfileCard } from "../../../../components/universe/ProfileCard";
import { loadPublishedProfiles } from "../../../../lib/published-profiles";
import { workTaskGroupName } from "../../../../lib/readiness/work";
import { pageMetadata } from "../../../../lib/seo/site";
import {
  CATEGORIES,
  categoryByCode,
  isCategoryCode,
  profilesInCategory,
} from "../../../../lib/universe/categories";

/** Static per category, regenerated with the profiles. */
export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ code: c.code }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  if (!isCategoryCode(code)) return { title: "Category not found" };
  const c = categoryByCode(code);
  return pageMetadata({
    title: `${c.name}: Robotics Universe`,
    description: `${c.tagline} ${c.about}`,
    path: `/universe/category/${c.code}`,
    siteName: brand.productName,
  });
}

/** A Robotics Universe category: what this kind of robot is, and its published profiles. */
export default async function CategoryPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isCategoryCode(code)) notFound();
  const c = categoryByCode(code);
  const loaded = await loadPublishedProfiles();
  const profiles = loaded.kind === "ok" ? profilesInCategory(loaded.profiles, c.code) : [];
  const index = CATEGORIES.findIndex((x) => x.code === c.code);
  const prev = CATEGORIES[(index - 1 + CATEGORIES.length) % CATEGORIES.length];
  const next = CATEGORIES[(index + 1) % CATEGORIES.length];

  return (
    <div>
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="crumbs">
              <Link href="/universe">Robotics Universe</Link> / {c.name}
            </p>
            <p className="ds-eyebrow">Category</p>
            <h1 className="ds-title">{c.name}</h1>
            <p className="ds-lede">{c.about}</p>
          </div>
          <div className="text-accent">
            <CategoryArt code={c.code} />
          </div>
        </div>
      </header>

      <div className="mb-12 grid gap-4 md:grid-cols-2">
        <section aria-labelledby="where-title" className="ds-card">
          <h2 id="where-title" className="ds-card__title">
            Where you meet them
          </h2>
          <p className="ds-card__body">{c.whereYouMeetThem}</p>
        </section>
        <section aria-labelledby="ask-title" className="ds-card ds-card--amber">
          <h2 id="ask-title" className="ds-card__title">
            The readiness question
          </h2>
          <p className="ds-card__body">{c.readinessAngle}</p>
          <p className="ds-card__cta">
            <Link href={c.readinessHref}>Continue in the Readiness Academy</Link>
          </p>
        </section>
      </div>

      {c.policy2dOnly ? (
        <p
          className="mb-12 max-w-prose rounded-lg border border-subtle bg-surface p-4"
          data-testid="policy-2d"
        >
          Shown in 2D by policy: {brand.productName} does not present military or security systems
          as interactive models.
        </p>
      ) : null}

      <section aria-labelledby="profiles-title" className="mb-12">
        <h2 id="profiles-title" className="ds-title text-2xl">
          Published profiles
        </h2>
        {profiles.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.map((p) => (
              <li key={p.slug}>
                <ProfileCard profile={p} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="featured-empty max-w-3xl" data-testid="category-empty">
            <p className="mb-2 font-semibold">No published profiles in this category yet.</p>
            <p className="text-ink-secondary">
              {c.taskGroups.length > 0
                ? "Profiles appear here once an editor has reviewed them and a second editor has approved them."
                : "Robots are placed here by their form, which needs a category field in the editorial Studio. Until then, these robots appear under the kind of work they do."}
            </p>
          </div>
        )}
        <p className="mt-4 max-w-prose text-sm text-ink-secondary">
          {c.taskGroups.length > 0
            ? `How robots are placed here: a published profile appears when one of its reviewed claims describes work in ${c.taskGroups.map((t) => workTaskGroupName(t).toLowerCase()).join(", ")}.`
            : "How robots are placed here: by form factor, once the Studio records it."}
        </p>
      </section>

      <nav
        aria-label="Other categories"
        className="flex flex-wrap justify-between gap-3 border-t border-subtle pt-6"
      >
        {prev ? (
          <Link href={`/universe/category/${prev.code}`} className="ds-btn ds-btn--ghost">
            <span aria-hidden="true">←</span> {prev.name}
          </Link>
        ) : null}
        {next ? (
          <Link href={`/universe/category/${next.code}`} className="ds-btn ds-btn--ghost">
            {next.name} <span aria-hidden="true">→</span>
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
