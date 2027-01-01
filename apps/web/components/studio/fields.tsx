import type { ReactNode } from "react";
import { textInput } from "../ui-classes";

/** Labelled Studio form fields. Every field has a visible label and an optional hint. */

const select = "h-11 w-full max-w-md rounded border-2 border-control bg-surface px-2 text-ink";
const area = "w-full max-w-2xl rounded border-2 border-control bg-surface p-2 text-ink";

function Wrap({ id, label, hint, children }: { id: string; label: string; hint?: string | undefined; children: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col">
      <label htmlFor={id} className="mb-1 font-medium">
        {label}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="mb-1 text-sm text-ink-secondary">
          {hint}
        </p>
      ) : null}
      {children}
    </div>
  );
}

export function TextField({
  id,
  name,
  label,
  hint,
  defaultValue,
  type = "text",
  required,
  disabled,
  autoComplete,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null | undefined;
  type?: "text" | "url" | "date" | "email";
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
}) {
  return (
    <Wrap id={id} label={label} hint={hint}>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        autoComplete={autoComplete}
        disabled={disabled}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={textInput}
      />
    </Wrap>
  );
}

export function TextArea({
  id,
  name,
  label,
  hint,
  defaultValue,
  rows = 4,
  disabled,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string | null | undefined;
  rows?: number;
  disabled?: boolean;
}) {
  return (
    <Wrap id={id} label={label} hint={hint}>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ""}
        disabled={disabled}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={area}
      />
    </Wrap>
  );
}

export function SelectField({
  id,
  name,
  label,
  hint,
  options,
  defaultValue,
  placeholder,
  disabled,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  options: readonly { value: string; label: string }[];
  defaultValue?: string | null | undefined;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <Wrap id={id} label={label} hint={hint}>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue ?? ""}
        disabled={disabled}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={select}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  );
}

/** A radio group in a fieldset with a legend. */
export function RadioGroup({
  id,
  name,
  legend,
  options,
}: {
  id: string;
  name: string;
  legend: string;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <fieldset id={id} className="mb-4" tabIndex={-1}>
      <legend className="mb-1 font-medium">{legend}</legend>
      {options.map((o) => (
        <div key={o.value} className="flex items-center gap-2 py-1">
          <input type="radio" id={`${id}-${o.value}`} name={name} value={o.value} className="h-5 w-5" />
          <label htmlFor={`${id}-${o.value}`}>{o.label}</label>
        </div>
      ))}
    </fieldset>
  );
}

/** A single checkbox with its label beside it (a confirmation). */
export function CheckboxField({
  id,
  name,
  label,
  hint,
  value = "yes",
  defaultChecked,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  value?: string;
  defaultChecked?: boolean | undefined;
}) {
  return (
    <div className="mb-4">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          id={id}
          name={name}
          value={value}
          defaultChecked={defaultChecked}
          className="mt-1 h-5 w-5 shrink-0"
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="ml-8 mt-1 text-sm text-ink-secondary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** A file picker. The server measures and checks what is chosen. */
export function FileField({
  id,
  name,
  label,
  hint,
  accept,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  accept?: string;
}) {
  return (
    <Wrap id={id} label={label} hint={hint}>
      <input
        id={id}
        name={name}
        type="file"
        accept={accept}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="max-w-md text-ink"
      />
    </Wrap>
  );
}
