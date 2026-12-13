import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { COMPETENCIES, RANK_DISCLAIMER, RANKS } from "../../lib/journey/ranks";
import { PATHWAYS } from "../../lib/readiness/pathways";
import { pageMetadata } from "../../lib/seo/site";

export const metadata: Metadata = pageMetadata({
  title: "My Journey",
  description:
    "Your map of the readiness pathways, the missions in each, the learning milestones and what to do next.",
  path: "/journey",
  siteName: brand.productName,
});

/**
 * My Journey (immersive_redesign.md §3). A map, not a scoreboard: pathways, missions and the
 * milestone criteria. Personal progress needs the learning schema and the server-side scoring
 * function (ADR-010), which are not live, so this page records and shows nothing personal.
 */
export default function JourneyPage() {
  const first = PATHWAYS[0]?.missions[0];
  return (
    <div className="space-y-14">
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow ds-eyebrow--amber">Your map</p>
          <h1 className="ds-title">My Journey</h1>
          <p className="ds-lede">
            Where you can go, what each mission builds, and what comes next. Readiness grows from
            what you can show, not from how long you spend.
          </p>
        </div>
      </header>

      <section
        aria-labelledby="status-title"
        className="featured-empty"
        data-testid="journey-status"
      >
        <h2 id="status-title" className="mb-2 text-xl font-semibold">
          Your progress record
        </h2>
        <p className="max-w-prose text-ink-secondary">
          Personal progress will be saved privately to your account once our server-side checking is
          live. Until then nothing about what you read or answer is recorded as progress, and this
          page shows the same map to everyone. Exercises still tell you straight away how you did.
        </p>
        {first ? (
          <p className="mt-4 flex flex-wrap gap-3">
            <Link href={first.href} className="ds-btn ds-btn--amber">
              Start with {first.title}
            </Link>
            <Link href="/profile" className="ds-btn ds-btn--ghost">
              Account and privacy settings
            </Link>
          </p>
        ) : null}
      </section>

      <section aria-labelledby="map-title">
        <h2 id="map-title" className="ds-title text-2xl">
          Pathways and missions
        </h2>
        <ol className="journey-map">
          {PATHWAYS.map((p) => (
            <li key={p.letter} className="journey-map__path">
              <div className="journey-map__marker" aria-hidden="true">
                {p.letter}
              </div>
              <div>
                <p className="ds-card__meta">{p.areaName}</p>
                <h3 className="text-xl font-semibold">
                  <Link href={`/ready#${p.area}`}>
                    Path {p.letter}: {p.title}
                  </Link>
                </h3>
                <p className="mb-3 text-ink-secondary">{p.question}</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {p.missions.map((m) => (
                    <li key={m.href + m.title} className="journey-map__mission">
                      <p className="ds-card__meta">{m.kind}</p>
                      <Link href={m.href} className="font-semibold">
                        {m.title}
                      </Link>
                      <p className="text-sm text-ink-secondary">{m.outcome}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="milestones-title">
        <h2 id="milestones-title" className="ds-title text-2xl">
          Learning milestones
        </h2>
        <p className="max-w-prose font-semibold">{RANK_DISCLAIMER}</p>
        <ol className="mt-4 grid gap-3">
          {RANKS.map((r) => (
            <li
              key={r.rank}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-subtle pb-3"
            >
              <span className="min-w-56 font-semibold">{r.name}</span>
              <span className="text-ink-secondary">{r.criteria}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-ink-secondary">
          Competencies: {COMPETENCIES.map((c) => c.name).join(" · ")}. No leaderboards, no streaks,
          no public profiles.
        </p>
      </section>

      <section aria-labelledby="next-title" className="grid gap-4 md:grid-cols-3">
        <h2 id="next-title" className="ds-sr-only">
          Where to go next
        </h2>
        <article className="ds-card">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/universe">
              Know the machines
            </Link>
          </h3>
          <p className="ds-card__body">Browse robot categories and reviewed profiles.</p>
        </article>
        <article className="ds-card">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/explore">
              See inside a robot
            </Link>
          </h3>
          <p className="ds-card__body">Open the parts of a humanoid and an industrial arm in 3D.</p>
        </article>
        <article className="ds-card ds-card--amber">
          <h3 className="ds-card__title">
            <Link className="ds-card__link" href="/ready/cases">
              Make a decision
            </Link>
          </h3>
          <p className="ds-card__body">Work through a realistic case and read the debrief.</p>
        </article>
      </section>
    </div>
  );
}
