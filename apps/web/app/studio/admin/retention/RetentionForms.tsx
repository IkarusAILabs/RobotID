"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef } from "react";
import { FieldError, summaryItems } from "../../../../components/auth/FieldError";
import { ConfirmForm } from "../../../../components/studio/ConfirmForm";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { dangerButton, secondaryButton, textInput } from "../../../../components/ui-classes";
import { initialActionResult } from "../../../../lib/auth/form-state";
import { REASON_MAX, type RetentionKind } from "../../../../lib/ops/retention";
import { approvePeriods, savePeriods, switchCleanUp } from "./actions";

function Reason({ id, label }: { id: string; label: string }) {
  return (
    <div className="mb-4 flex flex-col">
      <label htmlFor={id} className="mb-1 font-medium">
        {label}
      </label>
      <input id={id} name={id} type="text" maxLength={REASON_MAX} autoComplete="off" className={textInput} />
    </div>
  );
}

export function PeriodsForm({ kinds }: { kinds: RetentionKind[] }) {
  return (
    <StudioForm action={savePeriods} submitLabel="Save these periods" submitClassName={secondaryButton} testId="periods-form">
      {kinds.map((k) => (
        <div key={k.kind} className="mb-4 flex flex-col">
          <label htmlFor={k.kind} className="mb-1 font-medium">
            {k.label} ({k.unit})
          </label>
          <span id={`${k.kind}-hint`} className="mb-1 text-sm text-ink-secondary">
            {k.min} to {k.max} {k.unit}.{" "}
            {k.waiting === null ? "What is past this period could not be counted." : `Past the saved period now: ${k.waiting}.`}
          </span>
          <input id={k.kind} name={k.kind} type="text" inputMode="numeric" autoComplete="off" defaultValue={k.period}
            aria-describedby={`${k.kind}-hint`} className={textInput} />
        </div>
      ))}
      <Reason id="periods_reason" label="Reason for these periods" />
    </StudioForm>
  );
}

export function ApproveForm() {
  return (
    <StudioForm action={approvePeriods} submitLabel="Record the approval" submitClassName={secondaryButton} testId="approve-form">
      <div className="mb-4 flex flex-col">
        <label htmlFor="approver" className="mb-1 font-medium">
          Who approved the periods (name and role)
        </label>
        <input id="approver" name="approver" type="text" maxLength={120} autoComplete="off" className={textInput} />
      </div>
      <Reason id="approve_reason" label="Where the approval is recorded" />
    </StudioForm>
  );
}

export function SwitchOffForm() {
  return (
    <StudioForm action={switchCleanUp} submitLabel="Switch the clean-up off" submitClassName={secondaryButton} testId="switch-form">
      <input type="hidden" name="enable" value="off" />
      <Reason id="switch_reason" label="Reason for switching it off" />
    </StudioForm>
  );
}

/** Deletion cannot be undone, so switching it on is confirmed in a dialog. */
export function SwitchOnForm({ waiting }: { waiting: number }) {
  const [state, formAction, isPending] = useActionState(switchCleanUp, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);
  const error = state.fieldErrors?.switch_reason;
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Switch the clean-up on?"
      confirmBody={() => (
        <p>
          The next daily run, at 04:17 UTC, will remove data past its period: {waiting} records as of now. This cannot be
          undone.
        </p>
      )}
      confirmLabel="Yes, switch it on"
      submitLabel={isPending ? "Saving…" : "Switch the clean-up on"}
      submitClassName={dangerButton}
      submitDisabled={isPending}
      testId="switch-form"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary ref={summaryRef} message={state.message} errors={summaryItems(state.fieldErrors, ["switch_reason"])} />
      ) : null}
      <input type="hidden" name="enable" value="on" />
      {error ? <FieldError id="switch-reason-error" message={error} /> : null}
      <Reason id="switch_reason" label="Reason for switching it on" />
    </ConfirmForm>
  );
}
