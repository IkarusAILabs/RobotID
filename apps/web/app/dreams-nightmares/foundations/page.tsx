import type { Metadata } from "next";
import Link from "next/link";
import { brand, ClassificationTierChip, FictionBanner, MaturityLabel } from "@platform/ui";
import { SourceUnderReview } from "../../../components/dreams/SourceUnderReview";
import { conceptFoundations, FOUNDATIONS_PATH, type ConceptFoundations, type Foundation } from "../../../lib/dreams/foundations";
import { LABEL_GUIDE_PATH } from "../../../lib/dreams/labels";
import { loadConcepts } from "../../../lib/dreams/load";
import { loadPublishedProfiles } from "../../../lib/published-profiles";
import { pageMetadata } from "../../../lib/seo/site";

/** Static with periodic regeneration; publishing a concept also revalidates this path. */
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Technology foundations",
  description: "The real research and robots behind each fictional concept, with a source for each, kept apart from what the concept imagines.",
  path: FOUNDATIONS_PATH,
  siteName: brand.productName,
});

/** S-12, DNM-07: the evidence behind the fiction, from the approved copies only. */
export default async function FoundationsPage() {
  const [concepts, loaded] = await Promise.all([loadConcepts(), loadPublishedProfiles()]);
  const items = conceptFoundations(concepts, loaded.kind === "ok" ? loaded.profiles : []);
  return (
    <div>
      <FictionBanner labelPolicyHref={LABEL_GUIDE_PATH} />
      <p className="mt-6">
        <Link href="/dreams-nightmares">{brand.dnModuleName}</Link>
      </p>
      <h1 className="ds-title mb-3 text-4xl">Technology foundations</h1>
      <p className="ds-lede">
        Every concept is fiction that starts from something real. Here is the real part: what exists or is being researched
        today, how far along it is, and where we read it.
      </p>
      {items.length > 1 ? (
        <nav aria-label="Concepts" className="my-6">
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {items.map((c) => (
              <li key={c.slug}>
                <a href={`#${c.slug}`}>{c.name}</a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {items.length > 0 ? (
        items.map((c) => <Concept key={c.slug} concept={c} />)
      ) : (
        <p className="my-6 max-w-prose">
          There are none to show yet. They appear here when the first concept is published, after its reviews. For real robots
          and their evidence, see the <Link href="/universe">Robotics Universe</Link>.
        </p>
      )}
    </div>
  );
}

function Concept({ concept: c }: { concept: ConceptFoundations }) {
  return (
    <section aria-labelledby={c.slug} className="ds-section ds-section--rule" data-testid="concept-foundations">
      <h2 id={c.slug} className="ds-title scroll-mt-24 text-2xl">
        Behind {c.name}
      </h2>
      <p className="mb-4">
        <Link href={c.href}>Read the fictional concept {c.name}</Link>
      </p>
      {c.foundations.length > 0 ? (
        <ul className="grid max-w-3xl gap-4">
          {c.foundations.map((f) => (
            <FoundationItem key={f.id} foundation={f} />
          ))}
        </ul>
      ) : (
        <p>Everything in this concept is projected or invented.</p>
      )}
    </section>
  );
}

function FoundationItem({ foundation: f }: { foundation: Foundation }) {
  return (
    <li className="ds-card">
      <h3 className="mb-2 font-semibold">{f.body}</h3>
      <p className="mb-1">
        <ClassificationTierChip tier={f.tier} />
      </p>
      {f.target ? <p className="text-sm">A stated goal, not something shown to work.</p> : null}
      {f.source ? (
        <p className="text-sm">
          Source:{" "}
          {f.source.url ? (
            <a href={f.source.url} rel="noopener noreferrer">
              {f.source.title}
            </a>
          ) : (
            f.source.title
          )}
          {f.source.publisher ? `, ${f.source.publisher}` : ""}
        </p>
      ) : null}
      {f.underReview ? <SourceUnderReview /> : null}
      {f.robots.length > 0 ? (
        <div className="mt-2 text-sm">
          <p>Robots whose evidence cites the same page:</p>
          <ul className="list-disc pl-6">
            {f.robots.map((r) => (
              <li key={r.slug}>
                <Link href={`/universe/${r.slug}`}>{r.name}</Link>{" "}
                {r.maturity ? <MaturityLabel maturity={r.maturity} discontinued={r.deploymentStatusDiscontinued} /> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {f.projections.length > 0 ? (
        <div className="mt-3 border-t border-subtle pt-3 text-sm">
          <p>
            What the concept imagines from it <ClassificationTierChip tier="HE" />
          </p>
          <ul className="list-disc pl-6">
            {f.projections.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </li>
  );
}
