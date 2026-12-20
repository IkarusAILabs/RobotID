import { BODY_FORMS } from "../../lib/universe/body-forms";
import { CATEGORIES } from "../../lib/universe/categories";
import { SelectField } from "./fields";

/** Universe categories (checkboxes) and body form (list) for one profile. */
export function PlacementFields({
  categories,
  bodyForm,
  disabled = false,
}: {
  categories: readonly string[];
  bodyForm: string | null;
  disabled?: boolean;
}) {
  const chosen = new Set(categories);
  return (
    <>
      <fieldset id="placement-categories" className="mb-4" tabIndex={-1} disabled={disabled}>
        <legend className="mb-1 font-medium">Categories in the Robotics Universe</legend>
        <p id="placement-categories-hint" className="mb-2 text-sm text-ink-secondary">
          Choose every category this robot belongs in. Humanoids are placed under Humanoid robots by their body form.
        </p>
        {CATEGORIES.map((c) => (
          <div key={c.code} className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              id={`placement-category-${c.code}`}
              name="category"
              value={c.code}
              defaultChecked={chosen.has(c.code)}
              className="h-5 w-5"
            />
            <label htmlFor={`placement-category-${c.code}`}>{c.name}</label>
          </div>
        ))}
      </fieldset>
      <SelectField
        id="placement-body-form"
        name="body_form"
        label="Body form"
        hint="The robot's general body plan. It picks the illustrative 3D model linked from the profile, which is never shown as the robot itself."
        placeholder="Not set"
        options={BODY_FORMS.map((f) => ({ value: f.code, label: f.name }))}
        defaultValue={bodyForm}
        disabled={disabled}
      />
    </>
  );
}
