import { REASONS } from "../../lib/marketplace/submission";
import { CheckboxField, TextArea } from "../studio/fields";

/** The reasons and the note that a moderator has to give. */
export function RefusalFields() {
  return (
    <>
      <fieldset id="reasons" tabIndex={-1} className="mb-4">
        <legend className="mb-2 font-medium">What is wrong</legend>
        {Object.entries(REASONS).map(([code, label]) => (
          <CheckboxField key={code} id={`reason_${code}`} name="reasons" value={code} label={label} />
        ))}
      </fieldset>
      <TextArea
        id="note"
        name="note"
        label="Message to the company"
        hint="Say what has to change, and where. Everyone in the company can read it. 10 to 1,000 characters."
        rows={5}
      />
    </>
  );
}
