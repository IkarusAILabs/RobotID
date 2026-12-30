import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand, ClassificationTierChip, ContentNote, FICTION_LABEL, FictionBanner, formatLongDate } from "@platform/ui";
import {
  conceptCardAlt,
  conceptCardPath,
  conceptPath,
  imageSrc,
  plainPremise,
  projectedFrom,
  shorten,
  sourceUnderReview,
  webUrl,
  type PublishedConcept,
  type PublishedElement,
  type PublishedImage,
  type WithdrawnConcept,
} from "../../../../lib/dreams/concepts";
import { SourceUnderReview } from "../../../../components/dreams/SourceUnderReview";
import { TierLegend } from "../../../../components/TierLegend";
import { FOUNDATIONS_PATH } from "../../../../lib/dreams/foundations";
import { LABEL_GUIDE_PATH } from "../../../../lib/dreams/labels";
import { SAFEGUARDS_PATH } from "../../../../lib/dreams/safeguards";
import { loadConcept, loadWithdrawnConcept } from "../../../../lib/dreams/load";
import { pageMetadata } from "../../../../lib/seo/site";
import type { ConceptSafeguard } from "../../../../lib/studio/concept-elements";
import { PERSPECTIVES, SAFEGUARD_TYPE_OPTIONS, type PerspectiveDefinition } from "../../../../lib/studio/concept-perspectives";

/** Static with periodic regeneration; publishing also revalidates this path. */
export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const c = await loadConcept(slug);
  if (!c) {
    const withdrawn = await loadWithdrawnConcept(slug);
    return withdrawn
      ? { title: `${withdrawn.code_name}: withdrawn`, robots: { index: false, follow: true } }
      : { title: "Concept not found" };
  }
  return pageMetadata({
    title: `${c.code_name}: a fictional concept`,
    description: `${FICTION_LABEL}. ${shorten(plainPremise(c.premise), 180)}`,
    path: conceptPath(c.slug),
    siteName: brand.productName,
    type: "article",
    image: { url: conceptCardPath(c), alt: conceptCardAlt(c), width: 1200, height: 630 },
  });
}

/** DNM-03: one published concept, from its approved copy. */
export default async function ConceptPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await loadConcept(slug);
  if (!c) {
    const withdrawn = await loadWithdrawnConcept(slug);
    if (withdrawn) return <WithdrawnNotice concept={withdrawn} />;
    notFound();
  }
  const [main, ...others] = c.images;
  return (
    <article>
      <FictionBanner conceptName={c.code_name} labelPolicyHref={LABEL_GUIDE_PATH} />
      <p className="mt-6">
        <Link href="/dreams-nightmares">{brand.dnModuleName}</Link>
      </p>
      <h1 className="ds-title mb-3 text-4xl">{c.code_name}</h1>
      <p className="ds-lede">{c.premise}</p>
      {main ? <Figure image={main} /> : null}

      <nav aria-label="On this page" className="my-6">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <a href="#real">What is real</a>
          </li>
          {PERSPECTIVES.map((p) => (
            <li key={p.value}>
              <a href={`#${p.value}`}>{p.label}</a>
            </li>
          ))}
          <li>
            <a href="#safeguards">Safeguards</a>
          </li>
          <li>
            <a href="#science">The science</a>
          </li>
        </ul>
      </nav>

      <section aria-labelledby="real" className="ds-section ds-section--rule">
        <h2 id="real" className="ds-title scroll-mt-24 text-2xl">
          What is real, and what is invented
        </h2>
        <TierLegend />
        <ul className="grid max-w-3xl gap-4" data-testid="concept-elements">
          {c.elements.map((e) => (
            <ElementItem key={e.id} element={e} all={c.elements} underReview={sourceUnderReview(c, e)} />
          ))}
        </ul>
        <p className="mt-4">
          <Link href={`${FOUNDATIONS_PATH}#${c.slug}`}>See only the real technology behind it</Link>
        </p>
      </section>

      {PERSPECTIVES.map((p) => (
        <Perspective key={p.value} definition={p} concept={c} />
      ))}

      <section aria-labelledby="science" className="ds-section ds-section--rule">
        <h2 id="science" className="ds-title scroll-mt-24 text-2xl">
          Where the real science stops
        </h2>
        {c.panels.map((n) => (
          <div key={n.id} className="mb-6 max-w-prose">
            <h3 className="mb-2 text-xl font-semibold">{n.topic}</h3>
            <p className="mb-2 whitespace-pre-line">{n.body}</p>
            <p className="mb-2">
              <strong>What would have to be true:</strong> {n.would_need}
            </p>
            <p className="text-sm font-medium">Rests on:</p>
            <ul className="list-disc pl-6 text-sm">
              {c.elements
                .filter((e) => n.elements.includes(e.id))
                .map((e) => (
                  <li key={e.id}>
                    {e.body} <ClassificationTierChip tier={e.tier} />
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>

      {others.length > 0 ? (
        <section aria-labelledby="images" className="ds-section ds-section--rule">
          <h2 id="images" className="ds-title text-2xl">
            More illustrations
          </h2>
          {others.map((i) => (
            <Figure key={i.path} image={i} />
          ))}
        </section>
      ) : null}

      <p className="my-6 text-sm text-ink-secondary">
        Version {c.version_no}, published {formatLongDate(c.published_on) ?? c.published_on}. This is fiction, not evidence. For
        real robots, see the <Link href="/universe">Robotics Universe</Link>.
      </p>
    </article>
  );
}

function Figure({ image }: { image: PublishedImage }) {
  return (
    <figure className="my-6 max-w-3xl">
      {/* eslint-disable-next-line @next/next/no-img-element -- served unchanged, so marks inside the file stay */}
      <img src={imageSrc(image)} alt={image.alt_text} className="max-w-full rounded" />
      <figcaption className="mt-2 text-sm">{image.caption}</figcaption>
    </figure>
  );
}

function ElementItem({
  element: e,
  all,
  underReview,
}: {
  element: PublishedElement;
  all: readonly PublishedElement[];
  underReview: boolean;
}) {
  const from = projectedFrom(e, all);
  const url = webUrl(e.source_url);
  return (
    <li className="ds-card">
      <p className="mb-2">{e.body}</p>
      <p className="mb-1">
        <ClassificationTierChip tier={e.tier} {...(from ? { projectedFrom: from } : {})} />
      </p>
      {e.target ? <p className="text-sm">A stated goal, not something shown to work.</p> : null}
      {e.source_title ? (
        <p className="text-sm">
          Source:{" "}
          {url ? (
            <a href={url} rel="noopener noreferrer">
              {e.source_title}
            </a>
          ) : (
            e.source_title
          )}
          {e.publisher ? `, ${e.publisher}` : ""}
        </p>
      ) : null}
      {underReview ? <SourceUnderReview /> : null}
    </li>
  );
}

function Perspective({ definition: d, concept: c }: { definition: PerspectiveDefinition; concept: PublishedConcept }) {
  const p = c.perspectives.find((x) => x.perspective === d.value);
  if (!p) return null;
  const extras: Record<string, string | null | undefined> = {
    companion: p.companion,
    who_benefits: p.who_benefits,
    who_bears_risk: p.who_bears_risk,
  };
  const parts = [
    ...d.sections.map((s) => ({ ...s, text: p.sections[s.key] })),
    // The content note opens the section, where a reader can still skip it.
    ...d.extras.filter((s) => s.key !== "content_note").map((s) => ({ ...s, text: extras[s.key] })),
  ].filter((s) => s.text);
  return (
    <section aria-labelledby={d.value} className="ds-section ds-section--rule" data-testid={`concept-${d.value}`}>
      <h2 id={d.value} className="ds-title scroll-mt-24 text-2xl">
        {d.label}
      </h2>
      {p.content_note ? (
        <ContentNote title="Before you read this part" topic={p.content_note} headingLevel={3}>
          <a href="#safeguards">Skip to the safeguards</a>
        </ContentNote>
      ) : null}
      {parts.map((s) => (
        <div key={s.key} className="mb-4 max-w-prose">
          <h3 className="mb-1 text-lg font-semibold">{s.label}</h3>
          <p className="whitespace-pre-line">{s.text}</p>
        </div>
      ))}
      {/* A harmful scenario always sits beside what can be done about it. */}
      {d.value === "nightmare" ? <Safeguards items={c.safeguards} /> : null}
    </section>
  );
}

function Safeguards({ items }: { items: readonly ConceptSafeguard[] }) {
  return (
    <>
      <h3 id="safeguards" className="mb-2 scroll-mt-24 text-xl font-semibold">
        Safeguards, and who acts
      </h3>
      <ul className="grid max-w-3xl gap-4">
        {items.map((m) => (
          <li key={m.id} className="ds-card">
            <p className="mb-1 font-medium">{m.response}</p>
            <p className="text-sm">Who acts: {m.actor}</p>
            <p className="text-sm">{SAFEGUARD_TYPE_OPTIONS.find((o) => o.value === m.type)?.label ?? m.type}</p>
            <p className="text-sm">
              {m.exists_today ? "It exists today" : "A design proposal for the fictional machine"}
              {m.reference ? `: ${m.reference}` : ""}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-4">
        <Link href={SAFEGUARDS_PATH}>See the safeguards of every concept</Link>
      </p>
    </>
  );
}

/** Someone who kept the link learns that it was fiction and that it is gone (STU-12). */
function WithdrawnNotice({ concept: c }: { concept: WithdrawnConcept }) {
  return (
    <article data-testid="concept-withdrawn">
      <FictionBanner conceptName={c.code_name} labelPolicyHref={LABEL_GUIDE_PATH} />
      <h1 className="ds-title mb-3 mt-6 text-4xl">{c.code_name} has been withdrawn</h1>
      <p className="mb-2 max-w-prose">
        We took this fictional concept off the site on {formatLongDate(c.withdrawn_on) ?? c.withdrawn_on}. It never described a
        real device.
      </p>
      <p className="max-w-prose">
        See the concepts that are published in <Link href="/dreams-nightmares">{brand.dnModuleName}</Link>.
      </p>
    </article>
  );
}
