import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@platform/ui";
import { siteUrl } from "../lib/seo/site";

const HOME_TITLE = `${brand.productName}: ${brand.tagline}`;
const HOME_DESCRIPTION = `${brand.tagline} ${brand.productName} helps adults get ready for the changes robots and physical AI are bringing to their work, their homes and their safety. Every claim is sourced, dated and checked by a second editor.`;

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: brand.productName, locale: "en_GB", title: HOME_TITLE, description: HOME_DESCRIPTION, url: "/" },
};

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

/**
 * S-01 Home (screen_map.md §4.1; Revision 2.8 readiness, #DL169–#DL171). Static. Leads with
 * the three readiness areas, links Be ready and "Demo or deployment?" (HOME-01), and stays
 * honest about what is published.
 */
const READINESS_AREAS = [
  {
    id: "work",
    title: "Work and career",
    question: "Is my work about to change?",
    promise:
      "Which tasks robots and physical AI are already deployed for, which are only piloted or demonstrated, and how to prepare.",
  },
  {
    id: "home",
    title: "Home and personal safety",
    question: "Could a robot, drone or device be used against me?",
    promise:
      "How to secure your own devices, recognise misuse such as surveillance or harassment, and report it.",
  },
  {
    id: "security",
    title: "Conflict and security",
    question: "What do robots mean for war and for my safety?",
    promise:
      "What military and security robots verifiably do, who controls them, how footage is used to mislead, and where official guidance is.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData() }} />
      <section aria-labelledby="hero-title" className="max-w-prose">
        <h1 id="hero-title" className="text-4xl font-semibold tracking-wide mb-3">
          {brand.productName}
        </h1>
        <p className="text-2xl mb-3">{brand.tagline}</p>
        <p className="text-lg text-ink-secondary mb-3">
          Robots and physical AI are no longer a future topic. They are arriving in workplaces,
          homes and conflicts now. {brand.productName} helps you see what is real, where it
          touches your life, and how to be ready.
        </p>
        <p className="text-ink-secondary">
          Every claim shows its source and when it was last checked. We do not rate threats,
          rank robots or score jobs.
        </p>
      </section>

      <section aria-labelledby="ready-title" data-testid="readiness-areas">
        <h2 id="ready-title" className="text-2xl font-semibold mb-3">
          Be ready in three areas
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {READINESS_AREAS.map((area) => (
            <li key={area.id} className="rounded-lg border border-subtle bg-surface p-5">
              <h3 className="text-xl font-semibold mb-1">{area.title}</h3>
              <p className="font-medium mb-2">{area.question}</p>
              <p className="text-ink-secondary">{area.promise}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3">
          <Link href="/ready" className="font-semibold">
            Go to Be ready
          </Link>
        </p>
        <p className="mt-1 text-sm text-ink-secondary">
          The readiness learning paths are not published yet. Work and career already shows which
          kinds of work robots have reached, and the first exercise is ready.
        </p>
      </section>

      <section
        aria-labelledby="dod-title"
        className="max-w-prose rounded-lg border-2 border-subtle p-5"
        data-testid="home-dod"
      >
        <h2 id="dod-title" className="text-2xl font-semibold mb-2">
          Demo or deployment?
        </h2>
        <p className="mb-3">
          A robot on stage is not a robot at work. Practise telling the difference, then see the
          reviewed evidence for each robot.
        </p>
        <Link href="/ready/demo-or-deployment" className="font-semibold">
          Try Demo or deployment?
        </Link>
      </section>

      <section
        aria-labelledby="status-title"
        className="max-w-prose rounded-lg border border-subtle bg-surface p-5"
      >
        <h2 id="status-title" className="text-2xl font-semibold mb-2">
          Where we are
        </h2>
        <p className="mb-2">
          {brand.productName} is in its early build stage. The first robot profiles are going
          through editorial review; each one is published only after a second editor has checked
          every claim against its source.
        </p>
        <p>
          Case studies and the readiness paths come next. Nothing is shown as
          recently verified until it has been.
        </p>
      </section>

      <section aria-labelledby="start-title" className="max-w-prose">
        <h2 id="start-title" className="text-2xl font-semibold mb-3">
          Start here
        </h2>
        <ul className="space-y-2">
          <li>
            <Link href="/universe">Robotics Universe</Link>: published robot profiles
          </li>
          <li>
            <Link href="/methods">How we label maturity, evidence and fiction</Link>
          </li>
          <li>
            <Link href="/about">About the project</Link>
          </li>
        </ul>
      </section>

      <p className="max-w-prose text-sm text-ink-secondary">
        {brand.productName} is for adults. Reading public pages never needs an account.
      </p>
    </div>
  );
}
