import type { Metadata } from "next";
import Link from "next/link";
import { brand, FictionBanner } from "@platform/ui";
import { SafeguardIndex } from "../../../components/dreams/SafeguardIndex";
import { LABEL_GUIDE_PATH } from "../../../lib/dreams/labels";
import { loadConcepts } from "../../../lib/dreams/load";
import { SAFEGUARD_KINDS } from "../../../lib/dreams/safeguard-filter";
import { indexSafeguards, SAFEGUARDS_PATH } from "../../../lib/dreams/safeguards";
import { pageMetadata } from "../../../lib/seo/site";

/** Static with periodic regeneration; publishing a concept also revalidates this path. */
export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: "Human safeguards",
  description: "What keeps people in control of robots, and who acts: the safeguards of every fictional concept, with the ones that exist today marked.",
  path: SAFEGUARDS_PATH,
  siteName: brand.productName,
});

/** S-13, DNM-08: every safeguard of the published concepts, so preparation is as visible as risk. */
export default async function SafeguardsPage() {
  const items = indexSafeguards(await loadConcepts());
  return (
    <div>
      <FictionBanner labelPolicyHref={LABEL_GUIDE_PATH} />
      <p className="mt-6">
        <Link href="/dreams-nightmares">{brand.dnModuleName}</Link>
      </p>
      <h1 className="ds-title mb-3 text-4xl">Human safeguards</h1>
      <p className="ds-lede">
        What can be done about the harm our fictional concepts describe, and who does it. The concepts are invented. Some of
        the safeguards are not: those marked “Exists today” name a real law, standard or guidance.
      </p>

      <section aria-labelledby="kinds-title" className="ds-section ds-section--rule">
        <h2 id="kinds-title" className="ds-title text-2xl">
          Four kinds of safeguard
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          {SAFEGUARD_KINDS.map((k) => (
            <div key={k.value} className="ds-card">
              <dt className="font-semibold">{k.label}</dt>
              <dd>{k.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="index-title" className="ds-section ds-section--rule">
        <h2 id="index-title" className="ds-title text-2xl">
          Safeguards, and who acts
        </h2>
        {items.length > 0 ? (
          <SafeguardIndex items={items} />
        ) : (
          <p className="max-w-prose">
            There are none to show yet. They appear here when the first concept is published, after its reviews. For what you
            can do around the robots of today, see <Link href="/ready">the Readiness Academy</Link>.
          </p>
        )}
      </section>
    </div>
  );
}
