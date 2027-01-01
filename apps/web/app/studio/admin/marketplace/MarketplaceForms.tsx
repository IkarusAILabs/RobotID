"use client";

import { ErrorSummary } from "@platform/ui";
import { useActionState, useEffect, useRef } from "react";
import { FieldError, summaryItems } from "../../../../components/auth/FieldError";
import { ConfirmAction } from "../../../../components/marketplace/ConfirmAction";
import { ConfirmForm } from "../../../../components/studio/ConfirmForm";
import { StudioForm } from "../../../../components/studio/StudioForm";
import { TextField } from "../../../../components/studio/fields";
import { dangerButton, secondaryButton, textInput } from "../../../../components/ui-classes";
import { initialActionResult } from "../../../../lib/auth/form-state";
import { CHOOSABLE_MODES, MODE_LABELS, REASON_MAX, type MarketplaceMode } from "../../../../lib/marketplace/mode";
import { deleteUnusedMedia, inviteCompany, setMarketplaceMode, withdrawCompanyInvite } from "./actions";

function effect(mode: FormDataEntryValue | null): string {
  if (mode === "off") return "The marketplace closes for everyone at once, staff included. Nothing is deleted.";
  if (mode === "preview")
    return "People you have invited will be able to set up a company and enter details about it. Check first that everything ADR-018 lists has been done.";
  return "No option is chosen.";
}

/** Switches the marketplace between off and preview. Confirmed in a dialog that says what will happen. */
export function MarketplaceModeForm({ current }: { current: MarketplaceMode }) {
  const [state, formAction, isPending] = useActionState(setMarketplaceMode, initialActionResult);
  const summaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "invalid" || state.status === "error") summaryRef.current?.focus();
  }, [state]);
  const errors = state.fieldErrors;
  return (
    <ConfirmForm
      action={formAction}
      confirmTitle="Confirm who can use the marketplace"
      confirmBody={(fd) => <p>{effect(fd.get("mode"))} The change and your reason are logged.</p>}
      confirmLabel="Yes, change it"
      submitLabel={isPending ? "Saving…" : "Change the setting"}
      submitDisabled={isPending}
      testId="marketplace-mode-form"
    >
      {state.status === "invalid" || state.status === "error" ? (
        <ErrorSummary
          ref={summaryRef}
          message={state.message}
          errors={summaryItems(errors, ["mode", "reason"], "marketplace-")}
        />
      ) : null}
      <fieldset id="marketplace-mode" tabIndex={-1} className="m-0 mb-4 border-0 p-0">
        <legend className="mb-2 font-medium">Who can use the marketplace</legend>
        {errors?.mode ? <FieldError id="marketplace-mode-error" message={errors.mode} /> : null}
        <div className="space-y-2">
          {CHOOSABLE_MODES.map((m) => (
            <div key={m} className="flex items-center gap-3">
              <input
                id={`marketplace-mode-${m}`}
                type="radio"
                name="mode"
                value={m}
                defaultChecked={m === current}
                className="h-6 w-6 shrink-0 accent-accent"
              />
              <label htmlFor={`marketplace-mode-${m}`}>{MODE_LABELS[m]}</label>
            </div>
          ))}
        </div>
      </fieldset>
      <div className="mb-4 flex flex-col">
        <label htmlFor="marketplace-reason" className="mb-1 font-medium">
          Reason for the change
        </label>
        {errors?.reason ? <FieldError id="marketplace-reason-error" message={errors.reason} /> : null}
        <input
          id="marketplace-reason"
          name="reason"
          type="text"
          maxLength={REASON_MAX}
          autoComplete="off"
          aria-invalid={errors?.reason ? true : undefined}
          aria-describedby={errors?.reason ? "marketplace-reason-error" : undefined}
          className={textInput}
        />
      </div>
    </ConfirmForm>
  );
}

export function InviteCompanyForm() {
  return (
    <StudioForm action={inviteCompany} submitLabel="Invite this address" testId="invite-company-form">
      <TextField id="email" name="email" type="email" label="Email address" />
    </StudioForm>
  );
}

export function WithdrawCompanyInvite({ id, email }: { id: string; email: string }) {
  return (
    <StudioForm
      action={withdrawCompanyInvite}
      submitLabel={`Withdraw the invitation for ${email}`}
      submitClassName={secondaryButton}
    >
      <input type="hidden" name="id" value={id} />
    </StudioForm>
  );
}

export function DeleteUnusedMedia() {
  return (
    <ConfirmAction
      action={deleteUnusedMedia}
      title="Delete these files?"
      body="Files that no solution uses are deleted from the store. This cannot be undone."
      confirmLabel="Yes, delete them"
      submitLabel="Delete the unused files"
      submitClassName={dangerButton}
      testId="delete-unused-media"
    />
  );
}
