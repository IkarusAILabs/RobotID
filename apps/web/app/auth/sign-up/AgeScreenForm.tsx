"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { NotAvailableMessage } from "../../../components/NotAvailableMessage";
import { initialAgeScreenState } from "../../../lib/age-screen-state";
import { submitAgeScreen } from "./actions";

type Field = "day" | "month" | "year";

const FIELDS: { name: Field; label: string; autoComplete: string; maxLength: number; width: string }[] = [
  { name: "day", label: "Day", autoComplete: "bday-day", maxLength: 2, width: "w-16" },
  { name: "month", label: "Month", autoComplete: "bday-month", maxLength: 2, width: "w-16" },
  { name: "year", label: "Year", autoComplete: "bday-year", maxLength: 4, width: "w-24" },
];

/**
 * Neutral date-of-birth screen (design_system.md §5.24; ADR-015): three labelled numeric
 * fields, nothing pre-filled, no yes/no question, no wording that hints at the answer.
 * The values stay in this component's state and go only to the server action.
 */
export function AgeScreenForm({ onPassed }: { onPassed?: () => void } = {}) {
  const [state, formAction, isPending] = useActionState(submitAgeScreen, initialAgeScreenState);
  const [values, setValues] = useState<Record<Field, string>>({ day: "", month: "", year: "" });
  const summaryRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.status === "recorded" && onPassed) {
      // The passed screen's id is now in an HttpOnly cookie; continue to step 2.
      onPassed();
    } else if (state.status === "invalid" || state.status === "error") {
      summaryRef.current?.focus();
    } else if (state.status !== "idle") {
      resultRef.current?.focus();
    }
  }, [state, onPassed]);

  if (state.status === "not_available") {
    return <NotAvailableMessage headingRef={resultRef} />;
  }

  if (state.status === "not_configured") {
    return (
      <section aria-labelledby="not-configured-title" data-testid="age-screen-not-configured" className="max-w-prose">
        <h2 id="not-configured-title" ref={resultRef} tabIndex={-1} className="text-xl font-semibold mb-2">
          Account creation is not available here yet
        </h2>
        <p className="mb-2">
          The account service is not configured in this environment, so nothing was recorded and no
          account can be created.
        </p>
        <p>You can still read every public page.</p>
      </section>
    );
  }

  if (state.status === "recorded") {
    return (
      <section aria-labelledby="recorded-title" data-testid="age-screen-recorded" className="max-w-prose">
        <h2 id="recorded-title" ref={resultRef} tabIndex={-1} className="text-xl font-semibold mb-2">
          Thank you
        </h2>
        <p>Loading the next step…</p>
      </section>
    );
  }

  const fieldErrors = state.fieldErrors ?? {};
  const hasErrors = state.status === "invalid" || state.status === "error";
  const errorEntries = FIELDS.filter((f) => fieldErrors[f.name]).map((f) => ({
    name: f.name,
    message: fieldErrors[f.name] as string,
  }));

  // With JavaScript, submit through a transition so React does not reset the fields after the
  // action (the visitor keeps what they typed if it needs correcting). Without JavaScript, the
  // form posts to the server action directly.
  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => {
          formAction(formData);
        });
      }}
      noValidate
      className="max-w-prose"
    >
      {hasErrors ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="error-summary-title"
          className="mb-6 rounded-lg border-2 border-error bg-error-bg p-4 text-ink"
        >
          <h2 id="error-summary-title" className="text-lg font-semibold text-error">
            <span aria-hidden="true">✕ </span>There is a problem
          </h2>
          {state.formError ? <p className="mt-1">{state.formError}</p> : null}
          {errorEntries.length > 0 ? (
            <ul className="mt-2 list-disc pl-5">
              {errorEntries.map((e) => (
                <li key={e.name}>
                  <a href={`#dob-${e.name}`}>{e.message}</a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <fieldset aria-describedby="dob-hint" className="border-0 p-0 m-0">
        <legend className="text-xl font-semibold mb-1">What is your date of birth?</legend>
        <p id="dob-hint" className="text-ink-secondary mb-4">
          For example, 27 3 1990. We use it once and do not store it.
        </p>
        <div className="flex flex-wrap gap-4">
          {FIELDS.map((f) => {
            const errorId = `dob-${f.name}-error`;
            const error = fieldErrors[f.name];
            return (
              <div key={f.name} className="flex flex-col">
                <label htmlFor={`dob-${f.name}`} className="font-medium mb-1">
                  {f.label}
                </label>
                {error ? (
                  <p id={errorId} className="text-error text-sm mb-1">
                    <span aria-hidden="true">✕ </span>
                    <span className="sr-only">Error: </span>
                    {error}
                  </p>
                ) : null}
                <input
                  id={`dob-${f.name}`}
                  name={`dob-${f.name}`}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={f.autoComplete}
                  maxLength={f.maxLength}
                  value={values[f.name]}
                  onChange={(event) => {
                    const next = event.target.value;
                    setValues((prev) => ({ ...prev, [f.name]: next }));
                  }}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? errorId : undefined}
                  className={`${f.width} h-11 rounded border-2 border-control bg-surface px-2 text-ink`}
                />
              </div>
            );
          })}
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-accent px-5 font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-70"
      >
        {isPending ? "Please wait…" : "Continue"}
      </button>
    </form>
  );
}
