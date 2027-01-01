import { formatDay } from "../../lib/learning/academy";
import type { SolutionStage } from "@platform/content-schema";
import {
  leadText,
  OPENNESS,
  orderText,
  outputText,
  PARTS,
  priceText,
  PRICING_MODELS,
  REGIONS,
  TERM_FIELDS,
  UPKEEP,
  type Commercial,
  type OpenPart,
  type Output,
  type OutputKind,
  type Part,
  type TermField,
  type Terms,
} from "../../lib/marketplace/commercial";
import { countryName } from "../../lib/marketplace/countries";
import { Address, Fact } from "./Facts";

/** What the stage means for somebody who wants to buy. The stages are not commercially equal. */
const STAGE_NOTES: Partial<Record<SolutionStage, string>> = {
  concept: "This is a concept. It cannot be ordered yet, and any price or date is an expectation.",
  prototype: "This is a prototype. It cannot be ordered yet, and any price or date is an expectation.",
  pilot: "The first customers are trying this. Price and delivery can still change a lot.",
  discontinued: "This is no longer sold.",
};

function Given({ dated }: { dated: { at: string; old: boolean } }) {
  return (
    <p className="mb-3 text-sm text-ink-secondary">
      The company last updated this on {formatDay(dated.at)}.
      {dated.old ? <strong> That is more than a year ago. Ask whether it still holds.</strong> : null}
    </p>
  );
}

/** The numbers of today, each group with its date. Not part of the copy we check. */
export function CommercialNumbers({ commercial: { offer, production }, stage }: { commercial: Commercial; stage: SolutionStage | null }) {
  const of = (kind: OutputKind): Output | undefined => production.find((p) => p.kind === kind);
  const [now, reached, planned] = [of("current"), of("demonstrated"), of("planned")];
  return (
    <>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Price and delivery</h3>
      <div data-testid="solution-offer">
        <p className="mb-3">
          {stage && STAGE_NOTES[stage] ? <strong>{STAGE_NOTES[stage]} </strong> : null}
          These are the company’s own indications, not an offer and not a promise of delivery. We have not checked them.
        </p>
        {offer ? <Given dated={offer} /> : null}
        <dl>
          <Fact label="Indicative price">{priceText(offer)}</Fact>
          <Fact label="How it is sold">{offer ? (PRICING_MODELS[offer.model]?.label ?? "") : ""}</Fact>
          <Fact label="Smallest order">{orderText(offer)}</Fact>
          <Fact label="Delivery time">{leadText(offer)}</Fact>
        </dl>
      </div>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Production capacity</h3>
      <div data-testid="solution-production">
        <p className="mb-3">
          {stage === "concept" || stage === "prototype" ? (
            <strong>This is a {stage}. It is not in regular production, and any output is an expectation. </strong>
          ) : null}
          What the company says it can make, for all customers together. We have not checked it.
        </p>
        {production[0] ? <Given dated={production[0]} /> : null}
        <dl>
          <Fact label="Possible now">{outputText(now)}</Fact>
          <Fact label="Highest output it has reached">
            {outputText(reached)}
            {reached?.onDate ? `, reached on ${formatDay(reached.onDate)}` : ""}
          </Fact>
          <Fact label={planned?.passed ? "Planned" : "Planned, not possible yet"}>
            {outputText(planned)}
            {!planned?.onDate
              ? ""
              : planned.passed
                ? `, planned from ${formatDay(planned.onDate)}. That day is over, and the company has not said whether it was reached.`
                : `, planned from ${formatDay(planned.onDate)}`}
          </Fact>
        </dl>
      </div>
    </>
  );
}

const LABEL = Object.fromEntries(TERM_FIELDS.map((f) => [f.name, f.label])) as Record<TermField, string>;

/** The terms that need words: part of the copy. */
export function TermsText({ terms }: { terms: Terms | null }) {
  return (
    <>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Warranty, support and sales</h3>
      <div data-testid="solution-terms">
        {!terms ? (
          <p>This was submitted before we asked about these.</p>
        ) : (
          <dl>
            {(["price_covers", "customisation", "warranty", "maintenance", "spare_parts", "support"] as const).map((f) => (
              <Fact key={f} label={LABEL[f]}>
                {terms.texts[f]}
              </Fact>
            ))}
            <Fact label="Made in">
              {[terms.texts.manufacturing_place, terms.country ? countryName(terms.country) : ""].filter(Boolean).join(", ")}
            </Fact>
            <Fact label="Sold in">{terms.regions.map((r) => REGIONS[r]).join(", ")}</Fact>
            {terms.texts.sales_notes ? <Fact label={LABEL.sales_notes}>{terms.texts.sales_notes}</Fact> : null}
            <Fact label={LABEL.sales_url}>
              <Address url={terms.texts.sales_url} />
            </Fact>
          </dl>
        )}
      </div>
    </>
  );
}

/** How open the design is: part of the copy. */
export function OpennessText({ parts }: { parts: readonly OpenPart[] | null }) {
  return (
    <>
      <h3 className="mb-2 mt-8 text-xl font-semibold">Openness</h3>
      <div data-testid="solution-openness">
        {!parts ? (
          <p>This was submitted before we asked about openness.</p>
        ) : (
          <>
            <p className="mb-3">
              Stated by the company. We have not checked the licence or what is behind an address. Open does not mean safer or better.
              What the company says about the list of software components is under Cybersecurity.
            </p>
            <dl>
              {(Object.keys(PARTS) as Part[]).map((part) => {
                const p = parts.find((x) => x.part === part);
                return (
                  <div key={part} className="mb-4">
                    <dt className="font-medium">{PARTS[part]}</dt>
                    <dd className="m-0">{p ? <OpenPartText part={p} /> : "Not provided"}</dd>
                  </div>
                );
              })}
            </dl>
          </>
        )}
      </div>
    </>
  );
}

const READ: Record<string, string> = { not_disclosed: "Not disclosed", not_applicable: "Not applicable" };

function OpenPartText({ part: p }: { part: OpenPart }) {
  const open = p.openness === "open" || p.openness === "partly";
  const release = [p.lastRelease, p.lastReleaseOn ? formatDay(p.lastReleaseOn) : ""].filter(Boolean).join(", ");
  return (
    <>
      <p>{READ[p.openness] ?? OPENNESS[p.openness]}</p>
      {p.detail ? <p className="whitespace-pre-line break-words">{p.detail}</p> : null}
      {open ? (
        <ul className="list-disc pl-5">
          <li className="break-words">Licence: {p.licence || "not provided"}</li>
          <li>Source: {p.repositoryUrl ? <Address url={p.repositoryUrl} /> : "not provided"}</li>
          <li>Upkeep: {UPKEEP[p.upkeep]?.toLowerCase() ?? "not provided"}</li>
          <li className="break-words">Last release when this was written: {release || "not provided"}</li>
        </ul>
      ) : null}
    </>
  );
}
