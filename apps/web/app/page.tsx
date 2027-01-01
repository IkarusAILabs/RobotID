import type { Metadata } from "next";
import Link from "next/link";
import { brand, EvidenceClassChip, evidenceClassText, FICTION_LABEL } from "@platform/ui";
import { CategoryArt } from "../components/art/CategoryArt";
import { ContinueLearning } from "../components/home/ContinueLearning";
import { HeroStage } from "../components/home/HeroStage";
import { MarketplaceHome } from "../components/marketplace/MarketplaceHome";
import { HomeSafetyQuestion } from "../components/safety/HomeSafetyQuestion";
import { ProfileCard } from "../components/universe/ProfileCard";
import { RobotSearch } from "../components/universe/RobotSearch";
import { NewRobots, WhatsChanging } from "../components/universe/WhatsNew";
import { loadFeaturedCase } from "../lib/cases/featured";
import { DECISION_TYPE_TEXT, type FeaturedCase } from "../lib/cases/studies";
import { loadCorrections } from "../lib/corrections";
import { marketplaceOpen, openMarketplace } from "../lib/marketplace/open";
import { recentUpkeep } from "../lib/observatory";
import { loadPublishedChanges } from "../lib/published-changes";
import { loadPublishedProfiles } from "../lib/published-profiles";
import { BAND_TEXT, BANDS, buildExerciseItems, itemOfTheDay, type ExerciseItem } from "../lib/readiness/bands";
import { allMissions, PATHWAYS } from "../lib/readiness/pathways";
import { siteUrl } from "../lib/seo/site";
import { CATEGORIES } from "../lib/universe/categories";
import { newestRobots } from "../lib/universe/newest";

const HOME_TITLE = `${brand.productName}: ${brand.tagline}`;
const HOME_DESCRIPTION = `${brand.tagline} ${brand.productName} ${brand.summary}`;

// The sentence about sourced claims is true of our own profiles, not of listings.
const MARKET_DESCRIPTION = `${brand.tagline} Companies describe their solutions, and ${brand.productName} says what has been checked and what has not.`;

export async function generateMetadata(): Promise<Metadata> {
  const description = (await marketplaceOpen()) ? MARKET_DESCRIPTION : HOME_DESCRIPTION;
  return {
    title: { absolute: HOME_TITLE },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: brand.productName, locale: "en_GB", title: HOME_TITLE, description, url: "/" },
    twitter: { card: "summary_large_image", title: HOME_TITLE, description },
  };
}

/** Static with periodic regeneration, for the featured robots. */
export const revalidate = 300;

/** schema.org description of the site and its publisher, for search engines. */
function structuredData(description: string): string {
  const base = siteUrl().origin;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: `${base}/`,
        name: brand.productName,
        description,
        inLanguage: "en-GB",
        publisher: { "@id": `${base}/#publisher` },
      },
      {
        "@type": "Organization",
        "@id": `${base}/#publisher`,
        name: brand.endorserName,
        logo: `${base}/brand/ikarus-ai-labs.png`,
      },
    ],
  };
  // Escape "<" so the JSON can never close the script element.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const STORY = [
  "Robots are becoming part of our world.",
  "Some already work alongside us. Others are entering our homes, hospitals, factories and public spaces.",
  "Their capabilities create opportunities, and new responsibilities.",
  "Understanding these machines is no longer only the job of engineers.",
] as const;

const TRUST = [
  { title: "Every claim has a source", body: "Each statement quotes its source word for word, with the date we read it." },
  { title: "A second editor checks it", body: "Nothing is published until someone other than the author has reviewed every claim." },
  { title: "Labels you can read at a glance", body: "Maturity, deployment status and evidence class on every robot, in words and symbols." },
  { title: "No threat scores, no rankings", body: "We describe what robots verifiably do. We never rate threats, rank robots or score jobs." },
] as const;

/**
 * S-01 Home (screen_map.md §4.1), rebuilt as the entrance to the universe
 * (immersive_redesign.md §3). Nine sections; the hero's 3D is decorative and has a drawn
 * fallback; featured robots, the daily question and recent upkeep are only ever real published profiles.
 */
export default async function HomePage() {
  // Once the marketplace is open, the home page is about finding a solution (ADR-029).
  if (await marketplaceOpen()) {
    const { found } = await openMarketplace();
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData(MARKET_DESCRIPTION) }} />
        <MarketplaceHome found={found} />
      </>
    );
  }
  const [loaded, changes, log, featuredCase] = await Promise.all([
    loadPublishedProfiles(),
    loadPublishedChanges(),
    loadCorrections(),
    loadFeaturedCase(),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const daily = loaded.kind === "ok" ? itemOfTheDay(buildExerciseItems(loaded.profiles), today) : null;
  // Shown only when both lists loaded, so a failure never reads as "no corrections".
  const upkeep = changes && log.kind === "ok" ? recentUpkeep(changes, log.entries, 4) : [];
  const fresh = loaded.kind === "ok" ? newestRobots(loaded.profiles, changes, 3) : [];
  // If the publication dates cannot be read, show real robots without calling them new.
  const featured = loaded.kind === "ok" && fresh.length === 0 ? loaded.profiles.slice(0, 3) : [];
  const missions = allMissions();

  return (
    <div className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData(HOME_DESCRIPTION) }} />

      {/* 1. Cinematic hero */}
      <section aria-labelledby="hero-title" className="ds-bleed ds-space hero">
        <HeroStage />
        <div className="ds-bleed__inner hero__inner">
          <div className="hero__copy">
            <p className="ds-eyebrow ds-rise">
              {brand.productName} · Evidence, not certification
            </p>
            <h1 id="hero-title" className="ds-display">
              <span className="ds-display__line ds-rise ds-rise--visible ds-rise--2">Discover robotics solutions.</span>{" "}
              <span className="ds-display__line ds-display__accent ds-rise ds-rise--visible ds-rise--3">Understand their evidence.</span>
            </h1>
            <p className="ds-lede hero__lede ds-rise ds-rise--visible ds-rise--3">
              See what each robot can do, how far it has been deployed, and what evidence supports each claim.
            </p>
            <div className="hero__actions ds-rise ds-rise--4">
              <Link href="/universe" className="ds-btn ds-btn--primary">
                Enter the Robotics Universe
              </Link>
              <Link href="/universe/compare" className="ds-btn ds-btn--ghost">
                Compare robots
              </Link>
            </div>
            <p className="hero__fidelity">
              <span className="ds-tag">Illustrative model</span> The robot shown is drawn for this site. It is not a real product.
            </p>
          </div>
        </div>
      </section>

      <div className="mt-12">
        <RobotSearch className="max-w-2xl" />
      </div>

      {/* Signed-in readers only, added in the browser: this page is cached for everyone. */}
      <ContinueLearning />

      <div className="mt-12">
        <HomeSafetyQuestion id="home-safety-question-title" />
      </div>

      {/* 2. Discover the Robotics Universe */}
      <section aria-labelledby="discover-title" className="ds-section">
        <div className="story">
          <p className="ds-eyebrow">The story</p>
          <h2 id="discover-title" className="ds-title">
            Discover the Robotics Universe
          </h2>
          <ol className="story__lines">
            {STORY.map((line) => (
              <li key={line}>{line}</li>
            ))}
            <li className="story__close">
              Anyone choosing a robot, or working beside one, should be able to see the evidence. {brand.productName} exists to make that possible.
            </li>
          </ol>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Robot categories">
          {CATEGORIES.slice(0, 6).map((c) => (
            <li key={c.code}>
              <article className="ds-card h-full">
                <CategoryArt code={c.code} />
                <h3 className="ds-card__title">
                  <Link className="ds-card__link" href={`/universe/category/${c.code}`}>
                    {c.name}
                  </Link>
                </h3>
                <p className="ds-card__body">{c.tagline}</p>
              </article>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          <Link href="/universe" className="ds-btn ds-btn--ghost">
            See all {CATEGORIES.length} categories
          </Link>
        </p>
      </section>

      {/* 3. New robots, and what changed */}
      <section aria-labelledby="featured-title" className="ds-section ds-section--rule" data-testid="home-featured">
        <p className="ds-eyebrow">Real robots, real evidence</p>
        <h2 id="featured-title" className="ds-title">
          {featured.length > 0 ? "Featured robots" : "New robots"}
        </h2>
        {fresh.length > 0 ? (
          <>
            <p className="ds-lede">The robots we added most recently. New here does not always mean newly launched.</p>
            <NewRobots robots={fresh} />
            <p className="mt-6">
              <Link href="/universe#profiles-title" className="ds-btn ds-btn--ghost">
                See every robot
              </Link>
            </p>
          </>
        ) : featured.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <li key={p.slug}>
                <ProfileCard profile={p} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="featured-empty">
            <div>
              <p className="ds-lede">
                The first robot profiles are in editorial review. Each appears here only after a second editor has checked every
                claim against its source. We will not fill this space with robots we have not checked.
              </p>
              <p className="flex flex-wrap gap-3">
                <Link href="/explore" className="ds-btn ds-btn--primary">
                  Explore an illustrative robot in 3D
                </Link>
                <Link href="/methods" className="ds-btn ds-btn--ghost">
                  How profiles are checked
                </Link>
              </p>
            </div>
          </div>
        )}
        {upkeep.length > 0 ? <WhatsChanging entries={upkeep} testId="home-upkeep" /> : null}
      </section>

      {/* 4. Understand what robots can really do */}
      <section aria-labelledby="real-title" className="ds-section ds-section--rule" data-testid="home-dod">
        <p className="ds-eyebrow">Calibration, not alarm</p>
        <h2 id="real-title" className="ds-title">
          Understand what robots can really do
        </h2>
        <p className="ds-lede">A robot on stage is not a robot at work. Every robot we profile sits on one of three steps.</p>
        <ol className="grid gap-4 md:grid-cols-3" aria-label="How close a robot is to real use">
          {BANDS.map((b, i) => (
            <li key={b} className="ds-card">
              <span className="ds-step text-teal" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="ds-card__title">{BAND_TEXT[b].name}</h3>
              <p className="ds-card__body">{BAND_TEXT[b].meaning}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-prose text-ink-secondary">
          And every claim says how we know: {Object.values(evidenceClassText).map((e) => e.name.toLowerCase()).join(", ")}.
        </p>
        {daily ? <DailyQuestion item={daily} /> : null}
        <p className="mt-4">
          <Link href="/ready/demo-or-deployment" className="ds-btn ds-btn--amber">
            {daily ? "Try it with more robots" : "Try Demo or deployment?"}
          </Link>
        </p>
      </section>

      {/* 5. Three readiness pathways */}
      <section aria-labelledby="ready-title" className="ds-section ds-section--rule" data-testid="readiness-areas">
        <p className="ds-eyebrow ds-eyebrow--amber">Readiness Academy</p>
        <h2 id="ready-title" className="ds-title">
          Explore three readiness pathways
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {PATHWAYS.map((p) => (
            <li key={p.letter}>
              <article className="ds-card ds-card--amber h-full">
                <p className="ds-card__meta">
                  Path {p.letter} · {p.areaName}
                </p>
                <h3 className="ds-card__title">
                  <Link className="ds-card__link" href={`/ready#${p.area}`}>
                    {p.title}
                  </Link>
                </h3>
                <p className="font-medium">{p.question}</p>
                <p className="ds-card__body">{p.promise}</p>
                <p className="ds-card__cta">
                  {p.status === "open" ? <span className="ds-tag ds-tag--live">Open now</span> : <span className="ds-tag ds-tag--soon">Early access</span>}
                </p>
              </article>
            </li>
          ))}
        </ul>
        <p className="mt-6">
          <Link href="/ready" className="ds-btn ds-btn--ghost">
            Go to the Readiness Academy
          </Link>
        </p>
      </section>

      {/* 6. Interactive learning missions */}
      <section aria-labelledby="missions-title" className="ds-section ds-section--rule">
        <p className="ds-eyebrow">Learn by doing</p>
        <h2 id="missions-title" className="ds-title">
          Interactive learning missions
        </h2>
        <p className="ds-lede">Short, practical and private. Missions build judgement, not points.</p>
        <ol className="missions">
          {missions.map((m, i) => (
            <li key={m.href} className="missions__item">
              <span className="ds-step text-amber" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="ds-card__meta">
                  {m.kind} · Path {m.letter}
                </p>
                <h3 className="text-lg font-semibold">
                  <Link href={m.href}>{m.title}</Link>
                </h3>
                <p className="text-ink-secondary">{m.outcome}</p>
              </div>
            </li>
          ))}
        </ol>
        {featuredCase ? <FeaturedCaseCard study={featuredCase} /> : null}
      </section>

      {/* 7. Dreams & Nightmares */}
      <section aria-labelledby="dn-title" className="ds-bleed dn-teaser">
        <div className="ds-bleed__inner ds-section">
          <p className="dn-teaser__label">{FICTION_LABEL}</p>
          <p className="ds-eyebrow ds-eyebrow--amber">{brand.dnTagline}</p>
          <h2 id="dn-title" className="ds-title">
            {brand.dnModuleName}
          </h2>
          <p className="ds-lede">
            Futures worth hoping for, and futures worth preparing for. Every speculative scenario is labelled as fiction, kept apart
            from the evidence record, and paired with the safeguards and the people who can act.
          </p>
          <p>
            <Link href="/dreams-nightmares" className="ds-btn ds-btn--ghost">
              Enter {brand.dnModuleName}
            </Link>
          </p>
        </div>
      </section>

      {/* 8. Evidence, trust and methodology */}
      <section aria-labelledby="trust-title" className="ds-section">
        <p className="ds-eyebrow">Why you can trust it</p>
        <h2 id="trust-title" className="ds-title">
          Evidence, trust and methodology
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t.title} className="ds-card">
              <h3 className="ds-card__title">{t.title}</h3>
              <p className="ds-card__body">{t.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link href="/methods">How we label maturity, evidence and fiction</Link>
          <Link href="/corrections">Corrections log</Link>
          <Link href="/about">About the project</Link>
        </p>
      </section>

      {/* 9. Start with the evidence */}
      <section aria-labelledby="start-title" className="ds-bleed start-band">
        <div className="ds-bleed__inner ds-section text-center">
          <h2 id="start-title" className="ds-title">
            Start with the evidence
          </h2>
          <p className="ds-lede mx-auto">Find a robot, read its claims and check the sources. Reading never needs an account.</p>
          <p className="flex flex-wrap justify-center gap-3">
            <Link href="/universe" className="ds-btn ds-btn--primary">
              Enter the Robotics Universe
            </Link>
            <Link href="/explore" className="ds-btn ds-btn--ghost">
              Explore in 3D
            </Link>
            <Link href="/journey" className="ds-btn ds-btn--ghost">
              See my journey
            </Link>
          </p>
          <p className="mt-6 text-sm text-ink-secondary">{brand.productName} is for adults.</p>
        </div>
      </section>
    </div>
  );
}

/** The case study an editor chose for the home page (HOME-04). */
function FeaturedCaseCard({ study }: { study: FeaturedCase }) {
  return (
    <article className="ds-card ds-card--amber mt-6 max-w-3xl" data-testid="home-featured-case">
      <p className="ds-card__meta">
        Featured case study · {DECISION_TYPE_TEXT[study.decision_type]} · about {study.minutes} minutes
      </p>
      <h3 className="ds-card__title">
        <Link className="ds-card__link" href={`/case-studies/${study.slug}`}>
          {study.title}
        </Link>
      </h3>
      <p className="ds-card__body">{study.summary}</p>
      <p className="text-sm text-ink-secondary">
        A fictionalised case.{study.has_content_note ? " It has a content note, which you can read before you start." : ""}
      </p>
    </article>
  );
}

/** Today's "Demo or deployment?" robot (HOME-01). Plain HTML: nothing to load, store or score. */
function DailyQuestion({ item }: { item: ExerciseItem }) {
  const evidence = item.evidence.find((e) => e.quote !== "");
  return (
    <div className="ds-card mt-6 max-w-3xl" data-testid="home-daily-question">
      <p className="ds-card__meta">Today&rsquo;s robot</p>
      <h3 className="text-xl font-semibold">Demo or deployment: how far has {item.name} got?</h3>
      <p className="mb-3">Decide first: deployed, piloted or only demonstrated?</p>
      <details>
        <summary className="cursor-pointer font-semibold">Show what the evidence says</summary>
        <div className="mt-3 space-y-3">
          <p>
            <strong>{BAND_TEXT[item.band].name}.</strong> {BAND_TEXT[item.band].meaning}
          </p>
          {item.statusName ? <p>Deployment status: {item.statusName}.</p> : null}
          {evidence ? (
            <>
              <blockquote className="border-l-4 border-subtle pl-3 text-ink-secondary">“{evidence.quote}”</blockquote>
              <p className="text-sm">
                <EvidenceClassChip evidenceClass={evidence.evidenceClass} showName />{" "}
                {evidence.sourceTitle ?? evidence.sourcePublisher ?? ""}
              </p>
            </>
          ) : null}
          <p>
            <Link href={`/universe/${item.slug}`}>Read the full profile of {item.name}</Link>
          </p>
        </div>
      </details>
    </div>
  );
}
