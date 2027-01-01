import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CommercialNumbers } from "../../../../../../components/marketplace/CommercialParts";
import { SolutionFrame, SolutionTarget } from "../../../../../../components/marketplace/SolutionFrame";
import { WorkspaceUnavailable } from "../../../../../../components/marketplace/WorkspaceChrome";
import { StudioForm } from "../../../../../../components/studio/StudioForm";
import { CheckboxField, SelectField, TextArea, TextField } from "../../../../../../components/studio/fields";
import { notice } from "../../../../../../components/ui-classes";
import {
  CURRENCIES,
  NUMBER_ANSWERS,
  OUTPUT_ANSWERS,
  PERIODS,
  PRICE_ANSWERS,
  PRICING_MODELS,
  REGIONS,
  TERM_FIELDS,
  type Commercial,
  type OutputKind,
} from "../../../../../../lib/marketplace/commercial";
import { countryOptions } from "../../../../../../lib/marketplace/countries";
import { requireSolution } from "../../../../../../lib/marketplace/session";
import { saveOffer, saveProduction, saveTerms } from "../../actions";

export const metadata: Metadata = { title: "Solution price and terms", robots: { index: false, follow: false } };

const DONE: Record<string, string> = {
  offer: "Price and delivery are saved, with today’s date.",
  production: "Production capacity is saved, with today’s date.",
  terms: "The terms are saved in the draft.",
};
const options = (list: Record<string, string>) => Object.entries(list).map(([value, label]) => ({ value, label }));
const text = (n: number | null | undefined): string => (n === null || n === undefined ? "" : String(n));

const OUTPUT_FORM: { kind: OutputKind; legend: string; hint: string; date?: { label: string; hint: string } }[] = [
  { kind: "current", legend: "Possible now", hint: "What you could make today, for all customers together." },
  {
    kind: "demonstrated",
    legend: "Highest output reached",
    hint: "The most you have really made in one week, month or year. Not an estimate.",
    date: { label: "Highest output: the day it was reached", hint: "The last day of that week, month or year." },
  },
  {
    kind: "planned",
    legend: "Planned",
    hint: "What you expect to reach later. Readers see that it is not possible yet.",
    date: { label: "Planned: from which day", hint: "After today." },
  },
];

/** /workspace/[company]/solutions/[solution]/commercial: numbers that count at once, and terms in the draft. */
export default async function CommercialPage({
  params,
  searchParams,
}: {
  params: Promise<{ company: string; solution: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const ctx = await requireSolution(params, "commercial");
  if (ctx.kind !== "ok") return <WorkspaceUnavailable kind={ctx.kind} title="Price and terms" />;
  const { solution: s, company } = ctx;
  const { commercial: c } = s;
  const terms = s.document.commercialTerms;
  const last = c.production.length > 0 ? Math.max(...c.production.map((p) => p.id)) : null;
  const target = <SolutionTarget company={company.id} solution={s.id} revision={s.revision} />;
  return (
    <SolutionFrame ctx={ctx} page="commercial" title="Price and terms" done={typeof query.done === "string" ? DONE[query.done] : undefined}>
      <div className="mb-6 max-w-prose">
        <p>
          None of this is required. What you leave empty is shown as not provided. Buyers see that the numbers are indications, not an
          offer and not a promise.
        </p>
      </div>

      <section aria-labelledby="numbers-title" className="mb-12">
        <h3 id="numbers-title" className="mb-2 text-xl font-semibold">
          Numbers you can change at any time
        </h3>
        <p className={`${notice} max-w-prose`} data-testid="numbers-notice">
          {s.listing.published
            ? "This solution is published. When you save these numbers, buyers see them at once. "
            : "Buyers see these numbers once the solution is published, and every later change at once. "}
          We do not check them first. Each has the date of the last save, so save them again when they are still right.
        </p>
        {s.canSubmit ? (
          <>
            <OfferForm key={`offer-${c.offer?.id ?? 0}`} commercial={c} target={target} />
            <ProductionForm key={`production-${last ?? 0}`} commercial={c} last={last} target={target} />
          </>
        ) : (
          <div className="max-w-prose" data-testid="numbers-read-only">
            <p>An admin or owner of {company.name} changes these.</p>
            <CommercialNumbers commercial={c} stage={s.document.stage} />
          </div>
        )}
      </section>

      <section aria-labelledby="terms-title">
        <h3 id="terms-title" className="mb-2 text-xl font-semibold">
          Terms in the draft
        </h3>
        <p className="mb-4 max-w-prose">These are published with the next version you submit, after we have read them.</p>
        <StudioForm key={s.revision} action={saveTerms} submitLabel="Save the terms" testId="solution-terms-form">
          {target}
          {TERM_FIELDS.slice(0, 6).map((f) => (
            <TextArea key={f.name} id={f.name} name={f.name} label={f.label} {...("hint" in f ? { hint: f.hint } : {})} rows={3} defaultValue={terms?.texts[f.name]} />
          ))}
          <SelectField
            id="manufacturing_country"
            name="manufacturing_country"
            label="Country where it is made"
            hint="Where the final product is put together."
            options={countryOptions()}
            placeholder="Not provided"
            defaultValue={terms?.country}
          />
          {TERM_FIELDS.slice(6, 7).map((f) => (
            <TextField key={f.name} id={f.name} name={f.name} label={f.label} {...("hint" in f ? { hint: f.hint } : {})} defaultValue={terms?.texts[f.name]} />
          ))}
          <fieldset id="sales_regions" tabIndex={-1} className="mb-6">
            <legend className="mb-2 font-semibold">Where you sell it</legend>
            {Object.entries(REGIONS).map(([code, label]) => (
              <CheckboxField key={code} id={`region_${code}`} name="regions" value={code} label={label} defaultChecked={terms?.regions.includes(code)} />
            ))}
          </fieldset>
          {TERM_FIELDS.slice(7).map((f) => (
            <TextField
              key={f.name}
              id={f.name}
              name={f.name}
              label={f.label}
              {...("hint" in f ? { hint: f.hint } : {})}
              type={f.kind === "url" ? "url" : "text"}
              defaultValue={terms?.texts[f.name]}
            />
          ))}
        </StudioForm>
      </section>
    </SolutionFrame>
  );
}

function OfferForm({ commercial: { offer: o }, target }: { commercial: Commercial; target: ReactNode }) {
  return (
    <StudioForm action={saveOffer} submitLabel="Save price and delivery" testId="solution-offer-form" className="mb-10">
      {target}
      <input type="hidden" name="last" value={o?.id ?? ""} />
      <h4 className="mb-2 text-lg font-semibold">Price and delivery</h4>
      <SelectField
        id="pricing_model"
        name="pricing_model"
        label="How it is sold"
        hint="Choose the usual way. Describe others under “What the price covers”."
        options={Object.entries(PRICING_MODELS).map(([value, m]) => ({ value, label: m.label }))}
        placeholder="Not provided"
        defaultValue={o?.model}
      />
      <SelectField id="price_answer" name="price_answer" label="Price" options={options(PRICE_ANSWERS)} placeholder="Not provided" defaultValue={o?.priceAnswer} />
      <SelectField
        id="currency"
        name="currency"
        label="Currency"
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        placeholder="Choose a currency"
        defaultValue={o?.currency}
      />
      <TextField id="price_min" name="price_min" label="Indicative price, without tax" hint="For example 12500. The lowest, if it depends." defaultValue={text(o?.priceMin)} />
      <TextField id="price_max" name="price_max" label="Up to (if it depends)" defaultValue={text(o?.priceMax)} />
      <SelectField
        id="min_order_answer"
        name="min_order_answer"
        label="Smallest order"
        options={options(NUMBER_ANSWERS)}
        placeholder="Not provided"
        defaultValue={o?.orderAnswer}
      />
      <TextField id="min_order" name="min_order" label="Smallest order in units" defaultValue={text(o?.order)} />
      <SelectField
        id="lead_time_answer"
        name="lead_time_answer"
        label="Delivery time"
        hint="From the order until the customer has it."
        options={options(NUMBER_ANSWERS)}
        placeholder="Not provided"
        defaultValue={o?.leadAnswer}
      />
      <TextField id="lead_weeks_min" name="lead_weeks_min" label="Usual delivery time in weeks" hint="0 means less than a week." defaultValue={text(o?.leadMin)} />
      <TextField id="lead_weeks_max" name="lead_weeks_max" label="Up to this many weeks (if it depends)" defaultValue={text(o?.leadMax)} />
    </StudioForm>
  );
}

function ProductionForm({ commercial: { production }, last, target }: { commercial: Commercial; last: number | null; target: ReactNode }) {
  return (
    <StudioForm action={saveProduction} submitLabel="Save production capacity" testId="solution-production-form">
      {target}
      <input type="hidden" name="last" value={last ?? ""} />
      <h4 className="mb-2 text-lg font-semibold">Production capacity</h4>
      {OUTPUT_FORM.map(({ kind, legend, hint, date }) => {
        const p = production.find((x) => x.kind === kind);
        return (
          <fieldset key={kind} className="mb-6">
            <legend className="font-semibold">{legend}</legend>
            <p className="mb-2 text-sm text-ink-secondary">{hint}</p>
            <SelectField
              id={`${kind}_answer`}
              name={`${kind}_answer`}
              label={`${legend}: your answer`}
              options={options(OUTPUT_ANSWERS)}
              placeholder="Not provided"
              defaultValue={p?.answer}
            />
            <TextField id={`${kind}_units`} name={`${kind}_units`} label={`${legend}: units`} defaultValue={text(p?.units)} />
            <SelectField
              id={`${kind}_per`}
              name={`${kind}_per`}
              label={`${legend}: in which time`}
              options={options(PERIODS)}
              placeholder="Choose"
              defaultValue={p?.per}
            />
            {date ? (
              <TextField id={`${kind}_on_date`} name={`${kind}_on_date`} label={date.label} hint={date.hint} type="date" defaultValue={p?.onDate} />
            ) : null}
          </fieldset>
        );
      })}
    </StudioForm>
  );
}
