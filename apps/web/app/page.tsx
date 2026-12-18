import type { Metadata } from "next";
import Link from "next/link";
import { brand, evidenceClassText, FICTION_LABEL } from "@platform/ui";
import { CategoryArt } from "../components/art/CategoryArt";
import { HeroStage } from "../components/home/HeroStage";
import { ProfileCard } from "../components/universe/ProfileCard";
import { loadPublishedProfiles } from "../lib/published-profiles";
import { BAND_TEXT, BANDS } from "../lib/readiness/bands";
import { allMissions, PATHWAYS } from "../lib/readiness/pathways";
import { siteUrl } from "../lib/seo/site";
import { CATEGORIES } from "../lib/universe/categories";

const HOME_TITLE = `${brand.productName}: ${brand.tagline}`;
const HOME_DESCRIPTION = `${brand.tagline} ${brand.productName} helps adults get ready for the changes robots and physical AI are bringing to their work, their homes and their safety. Every claim is sourced, dated and checked by a second editor.`;

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: brand.productName, locale: "en_GB", title: HOME_TITLE, description: HOME_DESCRIPTION, url: "/" },
};

/** Static with periodic regeneration, for the featured robots. */
export const revalidate = 300;

/** schema.org description of the site and its publisher, for search engines. */
function structuredData(): string {
  const base = siteUrl().origin;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: `${base}/`,
        name: brand.productName,
        description: HOME_DESCRIPTION,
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
 * fallback; featured robots are only ever real published profiles.
 */
export default async function HomePage() {
  const loaded = await loadPublishedProfiles();
  const featured = loaded.kind === "ok" ? loaded.profiles.slice(0, 3) : [];
  const missions = allMissions();

  return (
    <div className="home">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData() }} />

      {/* 1. Cinematic hero */}
      <section aria-labelledby="hero-title" className="ds-bleed ds-space hero">
        <HeroStage />
        <div className="ds-bleed__inner hero__inner">
          <div className="hero__copy">
            <p className="ds-eyebrow ds-rise">
              {brand.productName} · {brand.tagline}
            </p>
            <h1 id="hero-title" className="ds-display">
              <span className="ds-display__line ds-rise ds-rise--visible ds-rise--2">The world is changing.</span>{" "}
              <span className="ds-display__line ds-display__accent ds-rise ds-rise--visible ds-rise--3">Are you ready?</span>
            </h1>
            <p className="ds-lede hero__lede ds-rise ds-rise--visible ds-rise--3">
              Discover intelligent machines. Understand their impact. Prepare for tomorrow.
            </p>
            <div className="hero__actions ds-rise ds-rise--4">
              <Link href="/universe" className="ds-btn ds-btn--primary">
                Enter the Robotics Universe
              </Link>
              <Link href="/ready" className="ds-btn ds-btn--ghost">
                Start your readiness journey
              </Link>
            </div>
            <p className="hero__fidelity">
              <span className="ds-tag">Illustrative model</span> The robot shown is drawn for this site. It is not a real product.
            </p>
          </div>
        </div>
      </section>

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
              Every person deserves to understand the world they are entering. {brand.productName} exists to make that possible.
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

      {/* 3. Featured robots */}
      <section aria-labelledby="featured-title" className="ds-section ds-section--rule" data-testid="home-featured">
        <p className="ds-eyebrow">Real robots, real evidence</p>
        <h2 id="featured-title" className="ds-title">
          Featured robots
        </h2>
        {featured.length > 0 ? (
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
        <p className="mt-4">
          <Link href="/ready/demo-or-deployment" className="ds-btn ds-btn--amber">
            Try Demo or deployment?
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
      </section>

      {/* 7. DREAMS & NIGHTMARES */}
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

      {/* 9. Start your journey */}
      <section aria-labelledby="start-title" className="ds-bleed start-band">
        <div className="ds-bleed__inner ds-section text-center">
          <h2 id="start-title" className="ds-title">
            Start your journey
          </h2>
          <p className="ds-lede mx-auto">{brand.tagline} Reading never needs an account.</p>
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
