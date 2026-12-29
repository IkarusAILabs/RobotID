import type { Metadata } from "next";
import Link from "next/link";
import {
  brand,
  CLASSIFICATION_TIERS,
  ClassificationTierChip,
  FICTION_LABEL,
  FictionBanner,
} from "@platform/ui";
import { conceptPath, imageSrc, plainPremise, type ConceptCard } from "../../lib/dreams/concepts";
import { FOUNDATIONS_PATH } from "../../lib/dreams/foundations";
import { LABEL_GUIDE_PATH, TIER_GUIDE } from "../../lib/dreams/labels";
import { SAFEGUARDS_PATH } from "../../lib/dreams/safeguards";
import { loadConceptCards } from "../../lib/dreams/load";
import { pageMetadata } from "../../lib/seo/site";

/** Static with periodic regeneration; publishing a concept also revalidates this path. */
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: brand.dnModuleName,
  description: `${brand.dnTagline}. Beneficial and harmful robotics futures, clearly labelled as fiction, kept apart from the evidence record, and always paired with safeguards.`,
  path: "/dreams-nightmares",
  siteName: brand.productName,
});

type Valence = "dream" | "nightmare" | "mixed" | "safeguard";

const ZONES: readonly { valence: Valence; name: string; metaphor: string; body: string }[] = [
  {
    valence: "dream",
    name: "Dreams",
    metaphor: "Dawn",
    body: "Futures worth working towards: robots that extend care, make dangerous work safer and give people time back. Each one shows what would have to be true for it to happen.",
  },
  {
    valence: "nightmare",
    name: "Nightmares",
    metaphor: "Dusk",
    body: "Futures worth preparing for: misuse, social and economic harm, and ethical failures. Every one sits beside its mitigations and names who can act. Nothing here is a description of real technology.",
  },
  {
    valence: "mixed",
    name: "Dual use",
    metaphor: "Twilight",
    body: "The same capability seen in morning and evening light: how one design can help or harm depending on who uses it and under what rules.",
  },
  {
    valence: "safeguard",
    name: "Human safeguards",
    metaphor: "Who acts",
    body: "The laws, standards, design choices and personal actions that keep people in control, with the organisations responsible for each.",
  },
];

const RULES = [
  "Every page carries the label “SPECULATIVE CONCEPT — FICTIONAL”, including screenshots and share images.",
  "Every element of a concept is tagged with how real it is, from real technology to pure fiction, and anything not fictional links to its source.",
  "Every harmful scenario sits beside its mitigations and the people and organisations who can act.",
  "No points, badges or rewards for reading harmful scenarios, and no depictions of harm being carried out.",
  "Concepts are original designs. They never imitate a real product, and they are approved by two editors before publication.",
] as const;

/**
 * S-07 D&N hub (screen_map.md §4.3). It lists the published concepts, and until there is one it
 * explains the zone and its rules only: nothing here has skipped the concept review (ADR-012). Dawn and dusk, never red and green (design_system §3.5.5).
 */
export default async function DreamsNightmaresPage() {
  const concepts = await loadConceptCards();
  return (
    <div>
      <div className="ds-bleed dn-hub">
        <div className="ds-bleed__inner">
          <FictionBanner labelPolicyHref={LABEL_GUIDE_PATH} />
          <header className="dn-hub__head">
            <p className="ds-eyebrow ds-eyebrow--amber">{brand.dnTagline}</p>
            <h1 className="ds-title dn-hub__title">{brand.dnModuleName}</h1>
            <p className="ds-lede">
              Dawn and dusk over the same machines. Explore the futures robotics could bring, the
              hopeful and the harmful, and the human choices that decide between them. Everything
              here is speculative, and always kept apart from the evidence on real robots.
            </p>
          </header>
        </div>
      </div>

      {concepts.length > 0 ? <Concepts concepts={concepts} /> : null}

      <section aria-labelledby="zones-title" className="ds-section">
        <h2 id="zones-title" className="ds-title text-2xl">
          Four ways in
        </h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {ZONES.map((z) => (
            <li key={z.name} className={`ds-card dn-zone dn-zone--${z.valence}`}>
              <ValenceGlyph valence={z.valence} />
              <p className="ds-card__meta">{z.metaphor}</p>
              <h3 className="ds-card__title">
                {z.valence === "safeguard" ? <Link href={SAFEGUARDS_PATH}>{z.name}</Link> : z.name}
              </h3>
              <p className="ds-card__body">{z.body}</p>
              {concepts.length === 0 ? (
                <p className="ds-card__cta">
                  <span className="ds-tag ds-tag--soon">In editorial review</span>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
        {concepts.length === 0 ? (
          <p className="mt-4 max-w-prose text-sm text-ink-secondary">
            The first concepts are being written and reviewed. They appear here only after two editors
            have approved them, with every label in place.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="tiers-title" className="ds-section ds-section--rule">
        <h2 id="tiers-title" className="ds-title text-2xl">
          How every element is labelled
        </h2>
        <p className="ds-lede">Each part of a concept says how close it is to real technology.</p>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {CLASSIFICATION_TIERS.map((t) => (
            <li key={t} className="ds-card">
              <ClassificationTierChip tier={t} />
              <p className="ds-card__body text-sm">{TIER_GUIDE[t].meaning}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4">
          <a href={LABEL_GUIDE_PATH}>How we label futures and fiction</a>
        </p>
        <p className="mt-2">
          <Link href={FOUNDATIONS_PATH}>Technology foundations: the real research behind the fiction</Link>
        </p>
      </section>

      <section aria-labelledby="rules-title" className="ds-section ds-section--rule">
        <h2 id="rules-title" className="ds-title text-2xl">
          The rules of this zone
        </h2>
        <ul className="grid max-w-3xl gap-3">
          {RULES.map((r) => (
            <li key={r} className="flex gap-3">
              <span aria-hidden="true" className="text-amber">
                ◆
              </span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="real-title"
        className="featured-empty mb-8 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="max-w-2xl">
          <h2 id="real-title" className="mb-1 text-xl font-semibold">
            Looking for what is real today?
          </h2>
          <p className="text-ink-secondary">
            Evidence profiles of real robots, every claim sourced and checked by a second editor.
          </p>
        </div>
        <Link href="/universe" className="ds-btn ds-btn--primary">
          Go to the Robotics Universe
        </Link>
      </section>
    </div>
  );
}

/** Each card says it is fiction, because a card can be read on its own. */
function Concepts({ concepts }: { concepts: readonly ConceptCard[] }) {
  return (
    <section aria-labelledby="concepts-title" className="ds-section">
      <h2 id="concepts-title" className="ds-title text-2xl">
        Concepts
      </h2>
      <ul className="grid gap-4 md:grid-cols-2" data-testid="published-concepts">
        {concepts.map((c) => (
          <li key={c.slug} className="ds-card">
            {c.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- served unchanged, so marks inside the file stay
              <img src={imageSrc(c.image)} alt={c.image.alt_text} className="mb-3 max-h-64 max-w-full rounded" loading="lazy" />
            ) : null}
            <p className="ds-card__meta">{FICTION_LABEL}</p>
            <h3 className="ds-card__title">
              <Link href={conceptPath(c.slug)}>{c.code_name}</Link>
            </h3>
            <p className="ds-card__body">{plainPremise(c.premise)}</p>
            {c.image ? <p className="text-sm text-ink-secondary">{c.image.caption}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sunrise, crescent, split disc and an open hand: distinct silhouettes, never colour alone. */
function ValenceGlyph({ valence }: { valence: Valence }) {
  return (
    <svg
      viewBox="0 0 48 32"
      width="48"
      height="32"
      aria-hidden="true"
      focusable="false"
      className="dn-zone__glyph"
    >
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <line x1="4" y1="26" x2="44" y2="26" />
        {valence === "dream" ? (
          <>
            <path d="M14 26 A10 10 0 0 1 34 26" />
            <path d="M24 10 V6 M12 14 L9 11 M36 14 L39 11" />
          </>
        ) : null}
        {valence === "nightmare" ? <path d="M28 8 A10 10 0 1 0 34 24 A8 8 0 1 1 28 8 Z" /> : null}
        {valence === "mixed" ? (
          <>
            <circle cx="24" cy="16" r="9" />
            <path d="M24 7 V25" />
          </>
        ) : null}
        {valence === "safeguard" ? (
          <path d="M12 22 Q12 12 18 12 V20 M18 12 Q18 8 22 8 V20 M22 10 Q26 8 26 12 V20 M26 13 Q30 12 30 16 V22 Q30 26 24 26 H18" />
        ) : null}
      </g>
    </svg>
  );
}
