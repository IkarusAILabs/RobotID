"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef } from "react";
import { ConfirmForm } from "../../../../components/studio/ConfirmForm";
import { dangerButton, textInput } from "../../../../components/ui-classes";
import { initialActionResult } from "../../../../lib/auth/form-state";
import { UNDERAGE_REASONS } from "../../../../lib/privacy/queue";
import { eraseOnRequest, removeUnderage } from "./actions";

/** Completes an explicit erasure request at once, after a confirmation dialog. */
export function EraseOnRequestButton({ id, reference }: { id: string; reference: string }) {
  const [state, formAction, isPending] = useActionState(eraseOnRequest, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "error") summaryRef.current?.focus();
  }, [state]);
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Erase this account?"
      confirmBody={() => (
        <p>
          The account linked to <strong>{reference}</strong> and everything in it are erased now. This cannot be undone.
        </p>
      )}
      confirmLabel="Yes, erase now"
      submitLabel={isPending ? "Erasing…" : "Erase the account now"}
      submitClassName={dangerButton}
      submitDisabled={isPending}
      className="mt-3"
      testId={`erase-${reference}`}
    >
      {state.status === "error" ? <ErrorSummary ref={summaryRef} title="Not erased" message={state.message} /> : null}
      <input type="hidden" name="id" value={id} />
    </ConfirmForm>
  );
}

/** AUTH-05: immediate removal, no grace window (#DL165). */
export function UnderageRemovalForm() {
  const [state, formAction, isPending] = useActionState(removeUnderage, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);
  const errors = Object.entries(state.fieldErrors ?? {}).filter((e): e is [string, string] => typeof e[1] === "string");
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Remove this account now?"
      confirmBody={(fd) => (
        <p>
          The account <strong>{String(fd.get("email") ?? "").trim() || "(no email entered)"}</strong> and all its data are
          erased immediately, with no grace window. Only an anonymous count is kept. This cannot be undone.
        </p>
      )}
      confirmLabel="Yes, remove now"
      submitLabel={isPending ? "Removing…" : "Remove the account"}
      submitClassName={dangerButton}
      submitDisabled={isPending}
      testId="underage-form"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          title="Not removed"
          message={state.message}
          errors={errors.map(([field, message]) => ({ href: `#${field}`, message }))}
        />
      ) : null}
      <div className="mb-4 flex flex-col">
        <label htmlFor="underage-email" className="mb-1 font-medium">
          Email address of the account
        </label>
        <input id="underage-email" name="email" type="email" autoComplete="off" spellCheck={false} className={textInput} />
      </div>
      <div className="mb-4 flex flex-col">
        <label htmlFor="underage-reason" className="mb-1 font-medium">
          Why we believe the account holder is under 18
        </label>
        <select id="underage-reason" name="reason" defaultValue="" className={textInput}>
          <option value="" disabled>
            Choose a reason
          </option>
          {UNDERAGE_REASONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.label}
            </option>
          ))}
        </select>
      </div>
      <label htmlFor="underage-confirm" className="mb-4 flex items-center gap-2">
        <input id="underage-confirm" type="checkbox" name="confirm" value="yes" className="h-5 w-5" />
        I have checked the evidence and the account belongs to someone under 18
      </label>
    </ConfirmForm>
  );
}
