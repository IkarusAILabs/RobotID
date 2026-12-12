import { FETCH_MODES, SOURCE_TIERS } from "../../lib/studio/vocab";
import { RadioGroup, SelectField, TextArea, TextField } from "./fields";

/** Fields for recording a source and the text read from it (ST-05). */
export function SourceFields() {
  return (
    <>
      <TextField id="source-url" name="url" type="url" label="Address of the page you read"
        hint="The full address, starting with https://." />
      <TextField id="source-publisher" name="publisher" label="Publisher" hint="e.g. “Boston Dynamics” or “IEEE Spectrum”." />
      <TextField id="source-title" name="title" label="Title of the page or document" />
      <SelectField id="source-tier" name="tier" label="Kind of source" placeholder="Choose…"
        options={SOURCE_TIERS.map((t) => ({ value: t.code, label: t.name }))} />
      <TextField id="source-published" name="published_at" type="date" label="Date the source was published (optional)" />
      <RadioGroup id="source-fetch-mode" name="fetch_mode" legend="How much of it did you read?"
        options={FETCH_MODES.map((m) => ({ value: m.code, label: m.name }))} />
      <TextArea id="source-text" name="text" rows={10} label="Text of the source"
        hint="Paste the text you read (at least the passages you will quote). Quotes are checked word for word against it." />
      <TextField id="source-archived" name="archived_url" type="url" label="Archived copy (optional)"
        hint="e.g. a Wayback Machine address, in case the page changes." />
    </>
  );
}
