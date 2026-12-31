"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef } from "react";
import { FieldError, summaryItems } from "../../../../components/auth/FieldError";
import { ConfirmForm } from "../../../../components/studio/ConfirmForm";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { secondaryButton, textInput } from "../../../../components/ui-classes";
import { initialActionResult } from "../../../../lib/auth/form-state";
import { MODE_LABELS, REASON_MAX, REGISTRATION_MODES, isRegistrationMode, type RegistrationMode } from "../../../../lib/auth/registration";
import { inviteReader, setRegistrationMode, withdrawInvite } from "./actions";

const EFFECT: Record<RegistrationMode, string> = {
  disabled: "Nobody will be able to open an account, not even people you have invited.",
  restricted: "Only the addresses listed on this page will be able to open an account.",
  public:
    "Any adult in the world will be able to open an account. Check first that the release gates for public registration are closed and approved.",
};

/** Changes who can open an account. Confirmed in a dialog that says what will happen. */
export function ModeForm({ current }: { current: RegistrationMode }) {
  const [state, formAction, isPending] = useActionState(setRegistrationMode, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);
  const errors = state.fieldErrors;
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Confirm who can open an account"
      confirmBody={(fd) => {
        const mode = fd.get("mode");
        return (
          <p>
            {isRegistrationMode(mode) ? EFFECT[mode] : "No option is chosen."} People who already have an account can
            still sign in. The change and your reason are logged.
          </p>
        );
      }}
      confirmLabel="Yes, change it"
      submitLabel={isPending ? "Saving…" : "Change who can register"}
      submitDisabled={isPending}
      testId="registration-mode-form"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          message={state.message}
          errors={summaryItems(errors, ["mode", "reason"], "registration-")}
        />
      ) : null}
      <fieldset id="registration-mode" tabIndex={-1} className="m-0 mb-4 border-0 p-0">
        <legend className="mb-2 font-medium">Who can open an account</legend>
        {errors?.mode ? <FieldError id="registration-mode-error" message={errors.mode} /> : null}
        <div className="space-y-2">
          {REGISTRATION_MODES.map((m) => (
            <div key={m} className="flex items-center gap-3">
              <input id={`mode-${m}`} type="radio" name="mode" value={m} defaultChecked={m === current}
                className="h-6 w-6 shrink-0 accent-accent" />
              <label htmlFor={`mode-${m}`}>{MODE_LABELS[m]}</label>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="mb-4 flex flex-col">
        <label htmlFor="registration-reason" className="mb-1 font-medium">
          Reason for the change
        </label>
        {errors?.reason ? <FieldError id="registration-reason-error" message={errors.reason} /> : null}
        <input id="registration-reason" name="reason" type="text" maxLength={REASON_MAX} autoComplete="off"
          aria-invalid={errors?.reason ? true : undefined}
          aria-describedby={errors?.reason ? "registration-reason-error" : undefined} className={textInput} />
      </div>
    </ConfirmForm>
  );
}

export function InviteForm() {
  return (
    <StudioForm action={inviteReader} submitLabel="Invite this address" testId="invite-form">
      <label htmlFor="email" className="mb-1 block font-medium">
        Email address
      </label>
      <input id="email" name="email" type="email" autoComplete="off" spellCheck={false} className={textInput} />
    </StudioForm>
  );
}

export function WithdrawInvite({ id, email }: { id: string; email: string }) {
  return (
    <StudioForm action={withdrawInvite} submitLabel={`Withdraw the invitation for ${email}`} submitClassName={secondaryButton}>
      <input type="hidden" name="id" value={id} />
    </StudioForm>
  );
}
