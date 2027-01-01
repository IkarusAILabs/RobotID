import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { loadPublishedProfiles } from "../../lib/published-profiles";
import { HomeSafetyQuestion } from "../../components/safety/HomeSafetyQuestion";
import { pageMetadata } from "../../lib/seo/site";
import { BAND_TEXT, BANDS, bandCounts } from "../../lib/readiness/bands";
import { PATHWAYS } from "../../lib/readiness/pathways";
import { AWARDS_PROVISIONAL, COMPETENCIES, RANK_DISCLAIMER, RANKS } from "../../lib/journey/ranks";

export const metadata: Metadata = pageMetadata({
  title: "Readiness Academy",
  description:
    "Get ready for what robots and physical AI bring to your work, your home and your safety: what is deployed today, what is only demonstrated, and what you can do.",
  path: "/ready",
  siteName: brand.productName,
});

/** Static with periodic regeneration; publishing a profile also revalidates this path. */
export const revalidate = 300;


/** RDY-01 Be ready hub (decision_log.md #DL171), presented as the Readiness Academy (immersive_redesign.md §3). */
export default async function ReadyPage() {
  const loaded = await loadPublishedProfiles();
  const counts = loaded.kind === "ok" ? bandCounts(loaded.profiles) : null;
  const total = counts ? BANDS.reduce((n, b) => n + counts[b], 0) : 0;

  return (
    <div className="space-y-14">
      <header className="ds-bleed ds-space page-head">
        <div className="ds-bleed__inner">
          <p className="ds-eyebrow ds-eyebrow--amber">Be ready</p>
          <h1 id="ready-title" className="ds-title">
            Readiness Academy
          </h1>
          <p className="ds-lede">
            {brand.academyTagline} Robots and physical AI are already changing work, homes and conflicts. Being ready starts with knowing
            what is real today, then knowing what you can do about it. Choose a pathway.
          </p>
        </div>
      </header>

      {counts && total > 0 ? (
        <section aria-labelledby="today-title" className="max-w-prose rounded-lg border border-subtle bg-surface p-5" data-testid="ready-today">
          <h2 id="today-title" className="mb-2 text-2xl font-semibold">
            How close is it?
          </h2>
          <p className="mb-3">
            Of the {total} {total === 1 ? "robot" : "robots"} we have published so far:
          </p>
          <ul className="mb-3 list-disc space-y-1 pl-6">
            {BANDS.map((b) => (
              <li key={b}>
                <strong>{counts[b]}</strong> {BAND_TEXT[b].name.toLowerCase()}: {BAND_TEXT[b].meaning.toLowerCase()}
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-secondary">
            Each robot&apos;s status was evidenced by one editor and checked by another.{" "}
            <Link href="/universe">See the robots</Link>.
          </p>
        </section>
      ) : null}

      <section aria-labelledby="dod-title" className="max-w-prose rounded-lg border-2 border-subtle p-5" data-testid="ready-dod">
        <h2 id="dod-title" className="mb-2 text-2xl font-semibold">
          Try it: Demo or deployment?
        </h2>
        <p className="mb-3">
          Robot videos look convincing. Practise telling a demonstration from real use, then see
          the evidence for each robot.
        </p>
        <Link href="/ready/demo-or-deployment" className="font-semibold">
          Start Demo or deployment?
        </Link>
      </section>

      <HomeSafetyQuestion id="home-safety-question-title" eyebrow="Before you bring a robot home" />

      <section aria-labelledby="areas-title">
        <h2 id="areas-title" className="ds-title text-2xl">
          Three readiness pathways
        </h2>
        <ul className="grid gap-6" data-testid="ready-areas">
          {PATHWAYS.map((p) => (
            <li key={p.letter} id={p.area} className="ds-card ds-card--amber pathway">
              <div className="pathway__head">
                <p className="ds-card__meta">
                  Path {p.letter} · {p.areaName}
                </p>
                <h3 className="ds-card__title text-2xl">{p.title}</h3>
                <p className="font-medium">{p.question}</p>
                <p className="ds-card__body">{p.promise}</p>
                <p className="mt-2">
                  {p.status === "open" ? <span className="ds-tag ds-tag--live">Open now</span> : <span className="ds-tag ds-tag--soon">Early access while reviews finish</span>}
                </p>
                <ul className="pathway__topics" aria-label={`Topics in path ${p.letter}`}>
                  {p.topics.map((t) => (
                    <li key={t} className="ds-tag">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="mb-2 font-semibold">Missions</h4>
                <ol className="pathway__missions">
                  {p.missions.map((m, i) => (
                    <li key={m.href + m.title}>
                      <span className="ds-step text-amber" aria-hidden="true">
                        {i + 1}
                      </span>
                      <div>
                        <p className="ds-card__meta">{m.kind}</p>
                        <Link href={m.href} className="font-semibold">
                          {m.title}
                        </Link>
                        <p className="text-sm text-ink-secondary">{m.outcome}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                {p.area === "work" ? (
                  <p className="mt-3 text-sm">
                    <Link href="/ready/work" className="font-semibold">
                      See kinds of work
                    </Link>
                    , take the <Link href="/ready/work/path">five-lesson learning path</Link>, practise with{" "}
                    <Link href="/ready/cases">readiness cases</Link> and try <Link href="/ready/demo-or-deployment">Demo or deployment?</Link>.
                  </p>
                ) : (
                  <p className="mt-3 text-sm">
                    <Link href="/ready/members" className="font-semibold">
                      Early access for signed-in readers
                    </Link>
                    , while the reviews are finished.
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ranks-title" data-testid="rank-catalogue">
        <h2 id="ranks-title" className="ds-title text-2xl">
          Learning milestones
        </h2>
        <p className="max-w-prose text-ink-secondary">
          Progress is recognised for what you can show, never for time spent or pages read. Milestones are private to you
          and are awarded only after your answers are checked on our servers.{" "}
          <Link href="/academy" className="font-semibold">
            How levels, ranks and badges work
          </Link>
          .
        </p>
        <p className="mt-2 max-w-prose font-semibold">{RANK_DISCLAIMER}</p>
        <p className="max-w-prose text-sm text-ink-secondary" data-testid="awards-provisional">{AWARDS_PROVISIONAL}</p>
        <ol className="mt-4 grid gap-3 md:grid-cols-5">
          {RANKS.map((r) => (
            <li key={r.rank} className="ds-card">
              <h3 className="text-base font-semibold">{r.name}</h3>
              <p className="text-sm text-ink-secondary">{r.criteria}</p>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-ink-secondary">
          The five competencies: {COMPETENCIES.map((c) => c.name.toLowerCase()).join(", ")}. Criteria are provisional until the
          learning-design review calibrates them. <Link href="/journey">See your journey</Link>.
        </p>
      </section>

      <section aria-labelledby="never-title" className="max-w-prose">
        <h2 id="never-title" className="mb-2 text-2xl font-semibold">
          What being ready means here
        </h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Understanding what is real, protecting yourself, and knowing what to do and whom to call.</li>
          <li>No threat ratings, no robot rankings and no risk scores for people or jobs.</li>
          <li>
            No instructions for disabling, jamming or attacking robots or drones. In many countries,
            including the UK, interfering with them can be a crime.
          </li>
        </ul>
      </section>
    </div>
  );
}
