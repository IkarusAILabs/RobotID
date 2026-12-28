import { brand } from "@platform/ui";
import { DEPLOYMENT_STATUSES, MATURITY_OPTIONS } from "../../lib/studio/vocab";
import { SelectField, TextArea, TextField } from "./fields";

export interface EntityFieldValues {
  canonical_name?: string | null | undefined;
  slug?: string | null | undefined;
  model?: string | null | undefined;
  variant?: string | null | undefined;
  deployment_status_code?: string | null | undefined;
  deployment_status_evidenced_on?: string | null | undefined;
  maturity_label_code?: string | null | undefined;
  maturity_label_derived_code?: string | null | undefined;
  maturity_override_rationale?: string | null | undefined;
  summary?: string | null | undefined;
  non_affiliation_name?: string | null | undefined;
}

/** The header fields of an evidence profile (shared by "New profile" and the workspace). */
export function EntityFields({ values = {}, disabled }: { values?: EntityFieldValues; disabled?: boolean }) {
  const overridden =
    values.maturity_label_code && values.maturity_label_code !== values.maturity_label_derived_code
      ? values.maturity_label_code
      : "";
  return (
    <>
      <TextField id="entity-name" name="canonical_name" label="Name" defaultValue={values.canonical_name} disabled={disabled}
        hint="The name the maker uses, e.g. “Spot” or “Atlas”." />
      <TextField id="entity-slug" name="slug" label="Web address (slug)" defaultValue={values.slug} disabled={disabled}
        hint="Lower-case letters, numbers and hyphens. Leave empty to make one from the name." />
      <TextField id="entity-model" name="model" label="Model (optional)" defaultValue={values.model} disabled={disabled} />
      <TextField id="entity-variant" name="variant" label="Variant (optional)" defaultValue={values.variant} disabled={disabled} />
      <SelectField id="entity-deployment" name="deployment_status_code" label="Deployment status" disabled={disabled}
        hint="Choose only what a source shows. It decides the maturity label shown to readers, except “Status unclear”, which needs a label chosen below."
        defaultValue={values.deployment_status_code}
        placeholder="Not set yet"
        options={DEPLOYMENT_STATUSES.map((d) => ({ value: d.code, label: d.name }))} />
      <TextField id="entity-evidenced-on" name="deployment_status_evidenced_on" type="date" disabled={disabled}
        label="Deployment status evidenced on (optional)" defaultValue={values.deployment_status_evidenced_on} />
      <SelectField id="entity-maturity" name="maturity_label_code" label="Maturity label override (optional)" disabled={disabled}
        hint="Needed when the status is “Status unclear”, or if the label should differ from the one the status gives. Give a reason below."
        defaultValue={overridden}
        placeholder="Follow the deployment status"
        options={MATURITY_OPTIONS.map((m) => ({ value: m.code, label: m.name }))} />
      <TextField id="entity-maturity-reason" name="maturity_override_rationale" label="Reason for the override (optional)"
        defaultValue={values.maturity_override_rationale} disabled={disabled} />
      <TextArea id="entity-summary" name="summary" label="Summary (optional)" defaultValue={values.summary} disabled={disabled}
        hint="Two or three neutral sentences: what it is and who makes it. No marketing language." />
      <TextField id="entity-non-affiliation" name="non_affiliation_name" label="Name for the non-affiliation notice"
        defaultValue={values.non_affiliation_name} disabled={disabled}
        hint={`Usually the maker, e.g. “Boston Dynamics”. Readers see “${brand.productName} is not affiliated with …”.`} />
    </>
  );
}
