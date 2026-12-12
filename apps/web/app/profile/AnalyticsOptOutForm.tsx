"use client";

import { ErrorSummary } from "@platform/ui";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { primaryButton } from "../../components/ui-classes";
import { initialActionResult } from "../../lib/auth/form-state";
import { saveAnalyticsOptOut } from "./actions";

/** Analytics opt-out (#DL163): a plain checkbox and a save button; the result is announced. */
export function AnalyticsOptOutForm({ initialOptOut }: { initialOptOut: boolean }) {
  const [state, formAction, isPending] = useActionState(saveAnalyticsOptOut, initialActionResult);
  const [optOut, setOptOut] = useState(initialOptOut);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state.status === "error") summaryRef.current?.focus();
  }, [state]);

  return (
    <form
      action={formAction}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
    >
      {state.status === "error" ? <ErrorSummary ref={summaryRef} title="Not saved" message={state.message} /> : null}
      <div className="flex items-start gap-3 mb-4">
        <input
          id="analytics-opt-out"
          name="analytics_opt_out"
          type="checkbox"
          value="yes"
          checked={optOut}
          onChange={(event) => setOptOut(event.target.checked)}
          aria-describedby="analytics-opt-out-hint"
          className="mt-1 h-6 w-6 shrink-0 accent-accent"
        />
        <div>
          <label htmlFor="analytics-opt-out" className="font-medium">
            Opt out of statistics
          </label>
          <p id="analytics-opt-out-hint" className="text-sm text-ink-secondary">
            When ticked, your visits are not counted, even in aggregate.
          </p>
        </div>
      </div>
      <button type="submit" disabled={isPending} className={primaryButton}>
        {isPending ? "Saving…" : "Save statistics setting"}
      </button>
      <p role="status" className="mt-3 text-success" data-testid="analytics-status">
        {state.status === "saved" ? state.message : ""}
      </p>
    </form>
  );
}
