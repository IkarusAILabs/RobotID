import type { ReactNode } from "react";
import type { Assurance } from "../../lib/marketplace/assurance";
import type { Topic } from "../../lib/marketplace/listings";
import { BASIS_LABELS, formatValue, STAGE_LABELS, type SolutionDocument, type TermKind } from "../../lib/marketplace/solutions";
import { AssuranceSections } from "./ClaimParts";

/** What a reader sees for something the company left out. It is never hidden. */
const MISSING = "Not provided";

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <dt className="font-medium">{label}</dt>
      <dd className="m-0 whitespace-pre-line break-words">{children || MISSING}</dd>
    </div>
  );
}

/** An address the company typed. The database accepts https only. */
export function Address({ url }: { url: string }) {
  return url.startsWith("https://") ? (
    <a href={url} rel="nofollow noopener noreferrer" className="break-all">
      {url}
    </a>
  ) : (
    <>{MISSING}</>
  );
}

/** A solution as text. Everything here is the company's own statement. */
export function SolutionView({
  document: d,
  topics,
  securityTopics,
  assurance,
  links,
}: {
  document: SolutionDocument;
  /** Every capability topic, so that one without an answer is shown as missing. */
  topics: readonly Topic[];
  /** The same for cybersecurity. */
  securityTopics: readonly Topic[];
  /** How far each statement is checked today, by its ID. */
  assurance: Assurance;
  /** Links to the images, by path. */
  links: ReadonlyMap<string, string>;
}) {
  const t = d.texts;
  const named = (kind: TermKind) =>
    d.terms
      .filter((x) => x.kind === kind)
      .map((x) => x.name)
      .join(", ");
  return (
    <article className="max-w-prose" data-testid="solution-view">
      {d.images.length > 0 ? (
        <ul className="mb-6 grid gap-4 sm:grid-cols-2">
          {d.images.map((i) => (
            <li key={i.id}>
              <SolutionPicture image={i} url={links.get(i.path)} />
              <p className="text-sm text-ink-secondary">{i.alt}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-6">Images: {MISSING.toLowerCase()}</p>
      )}
      <dl>
        <Fact label="Summary">{t.summary}</Fact>
        <Fact label="Development stage">{d.stage ? STAGE_LABELS[d.stage] : ""}</Fact>
        <Fact label="Product version">{t.product_version}</Fact>
        {t.made_by ? <Fact label="Made by">{t.made_by}</Fact> : null}
        <Fact label="Type of robot">{named("robot_type")}</Fact>
        <Fact label="Industries">{named("industry")}</Fact>
        <Fact label="Kinds of problem">{named("problem")}</Fact>
        <Fact label="Description">{t.description}</Fact>
      </dl>
      <h3 className="mb-2 mt-8 text-xl font-semibold">The problem and the solution</h3>
      <dl>
        <Fact label="The problem">{t.problem}</Fact>
        <Fact label="How it is done today">{t.current_process}</Fact>
        <Fact label="How the solution works">{t.how_it_solves}</Fact>
        <Fact label="Applications">{t.applications}</Fact>
        <Fact label="Value the company expects for a customer">{t.business_value}</Fact>
        <Fact label="Known limitations">{t.limitations}</Fact>
      </dl>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Capabilities</h3>
      <dl>
        {topics.map((topic) => {
          const c = d.capabilities.find((x) => x.topic === topic.code);
          return (
            <Fact key={topic.code} label={topic.name}>
              {!c ? "" : c.answer === "not_disclosed" ? "Not disclosed" : c.answer === "not_applicable" ? `Not applicable: ${c.detail}` : c.detail}
            </Fact>
          );
        })}
      </dl>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Specifications</h3>
      {d.specifications.length === 0 ? (
        <p>{MISSING}</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Specifications table">
          <table className="w-full text-left">
            <thead>
              <tr>
                {["What", "Value", "Conditions", "How it is known"].map((h) => (
                  <th key={h} scope="col" className="border-b border-subtle p-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.specifications.map((s, i) => (
                <tr key={i}>
                  <th scope="row" className="border-b border-subtle p-2 font-medium">
                    {s.name}
                  </th>
                  <td className="border-b border-subtle p-2">{formatValue(s.value, s.unit)}</td>
                  <td className="border-b border-subtle p-2">{s.conditions || MISSING}</td>
                  <td className="border-b border-subtle p-2">{BASIS_LABELS[s.basis]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AssuranceSections claims={d.claims} version={t.product_version} assurance={assurance} topics={securityTopics} />
      <h3 className="mb-2 mt-8 text-xl font-semibold">Links</h3>
      <dl>
        <Fact label="Product website">
          <Address url={t.website_url} />
        </Fact>
        <Fact label="Documentation">
          <Address url={t.documentation_url} />
        </Fact>
        <Fact label="Demonstration video">
          <Address url={t.video_url} />
        </Fact>
      </dl>
    </article>
  );
}

export function SolutionPicture({ image, url }: { image: { alt: string }; url: string | undefined }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a signed link to a private file, valid for ten minutes
    <img src={url} alt={image.alt} className="max-h-80 w-full rounded border border-subtle object-contain" />
  ) : (
    <p>The image could not be shown. Reload the page.</p>
  );
}
