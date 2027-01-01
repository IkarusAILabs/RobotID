import { CURRENCIES, PRICING_MODELS, REGIONS } from "../../lib/marketplace/commercial";
import { EVIDENCE_LEVELS, type Found, type Search } from "../../lib/marketplace/search";
import { STAGE_LABELS } from "../../lib/marketplace/solutions";
import { CheckboxField, SelectField, TextField } from "../studio/fields";
import { card, secondaryButton } from "../ui-classes";

const options = (list: Record<string, string>) => Object.entries(list).map(([value, label]) => ({ value, label }));

/** The filters inside the search form. Without JavaScript too: they are ordinary fields of a GET form. */
export function SearchFilters({ search: { form, used, ignored }, found }: { search: Search; found: Found }) {
  const of = (kind: string) =>
    found.choices
      .filter((c) => c.kind === kind)
      .map((c) => ({ value: c.code, label: kind === "measure" ? `${c.name}${c.unit ? ` (${c.unit})` : ""}` : `${c.name} (${c.listings})` }));
  return (
    <details className={card} open={used > 0 || ignored.length > 0} data-testid="filters">
      <summary className="cursor-pointer font-semibold">{used > 0 ? `Filters (${used} in use)` : "Filters"}</summary>
      <p className="my-4 max-w-prose text-sm text-ink-secondary">
        A solution that says no to a filter is left out. One that does not say is counted, and you can show it as well.
      </p>
      <div className="grid gap-x-8 md:grid-cols-2">
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">What it is for</legend>
          <SelectField id="problem" name="problem" label="Kind of problem" options={of("problem")} placeholder="Any" defaultValue={form.problem} />
          <SelectField id="industry" name="industry" label="Industry" options={of("industry")} placeholder="Any" defaultValue={form.industry} />
          <SelectField id="type" name="type" label="Type of robot" options={of("robot_type")} placeholder="Any" defaultValue={form.type} />
        </fieldset>
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">Development stage</legend>
          {Object.entries(STAGE_LABELS).map(([value, label]) => (
            <CheckboxField key={value} id={`stage-${value}`} name="stage" value={value} label={label} defaultChecked={form.stage.includes(value)} />
          ))}
        </fieldset>
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">Capabilities the company describes</legend>
          {found.choices
            .filter((c) => c.kind === "capability")
            .map((c) => (
              <CheckboxField key={c.code} id={`topic-${c.code}`} name="topic" value={c.code} label={c.name} defaultChecked={form.topic.includes(c.code)} />
            ))}
        </fieldset>
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">Measured value</legend>
          <p className="mb-2 text-sm text-ink-secondary">Targets that nobody has measured do not count.</p>
          <SelectField id="measure" name="measure" label="What was measured" options={of("measure")} placeholder="Any" defaultValue={form.measure} />
          <TextField id="least" name="least" label="At least" defaultValue={form.least} />
          <TextField id="most" name="most" label="At most" defaultValue={form.most} />
        </fieldset>
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">Standards and evidence</legend>
          <SelectField
            id="standard"
            name="standard"
            label="Standard or law the company makes a statement about"
            options={found.frameworks.map((f) => ({ value: f.code, label: f.name }))}
            placeholder="Any"
            defaultValue={form.standard}
          />
          <SelectField
            id="evidence"
            name="evidence"
            label="How far it is checked"
            hint="For the standard above, or for at least one if you chose none. We never test products."
            options={options(EVIDENCE_LEVELS)}
            placeholder="Any"
            defaultValue={form.evidence}
          />
        </fieldset>
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">Price</legend>
          <p className="mb-2 text-sm text-ink-secondary">Fill in all three. We do not convert currencies.</p>
          <TextField id="price" name="price" label="Starts at no more than, without tax" defaultValue={form.price} />
          <SelectField
            id="currency"
            name="currency"
            label="Currency"
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            placeholder="Choose a currency"
            defaultValue={form.currency}
          />
          <SelectField
            id="model"
            name="model"
            label="How it is sold"
            options={Object.entries(PRICING_MODELS).map(([value, m]) => ({ value, label: m.label }))}
            placeholder="Choose"
            defaultValue={form.model}
          />
        </fieldset>
        <fieldset className="mb-4">
          <legend className="mb-2 font-semibold">Availability</legend>
          <SelectField id="region" name="region" label="Sold in" options={options(REGIONS)} placeholder="Any" defaultValue={form.region} />
          <TextField id="weeks" name="weeks" label="Delivered within this many weeks" defaultValue={form.weeks} />
          <TextField
            id="output"
            name="output"
            label="Units the company can make a month"
            hint="What is possible now. Plans do not count."
            defaultValue={form.output}
          />
        </fieldset>
        <div className="mb-4 self-end">
          <CheckboxField
            id="unstated"
            name="unstated"
            label="Also show solutions that do not say whether they fit"
            defaultChecked={form.unstated}
          />
        </div>
      </div>
      <button type="submit" className={secondaryButton}>
        Use the filters
      </button>
    </details>
  );
}
